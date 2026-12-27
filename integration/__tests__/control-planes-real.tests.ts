/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the control planes on the real project (SPEC-0011, "With the real project",
// `control-planes-real.tests.ts`), a session of the real tier, which the job of the real project of
// test-environment.yaml runs in Freelens dev on each release of the integration tests, and nothing else runs (SPEC-0004,
// P33). It opens the cluster of the real project, whose two workload clusters have a KubeadmControlPlane each
// (TESTING.md, "The real project"), and compares the page of the control planes and the details of those two with what the
// tools of the project read through the scripts:
//
// 1. the row of each against `kubectl get kubeadmcontrolplanes`, with a jsonpath of its counters, its version, its
//    `status.versions`, its initialization and its `Available` alone (`CONTROL_PLANE_PATH`), never the object whole, which
//    holds the kubeadm configuration (`controlPlaneDifferences` of `real-project-checks.ts`);
// 2. the health, the summary and the counters of the details of each against its row of `clusterctl describe cluster`
//    (`describedControlPlaneDifferences`);
// 3. the table of its Members against `status.conditions` of its Machines, type by type, their status and their reason
//    (`memberDifferences`);
// 4. the time in the section Certificates of each member against `status.certificatesExpiryDate` of its Machine
//    (`memberExpiryDifferences`);
// 5. the frame sent no request but a GET, to any group, but the one of the metrics of the host (`writesOfAnyGroup`), which
//    `TEST_PLANT_WRITE`, a label patched on a KubeadmControlPlane from the frame, makes fail.
//
// The objects of the real project change as its controllers write them, so 1 to 4 read both sides again until they
// agree, five minutes at most each. It writes nothing to the cluster but, planted, the label that its end removes, so it
// runs before the sessions that change the project, which are the last of the real tier.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import {
  controlPlaneAddressOf,
  controlPlaneDetailsOf,
  controlPlaneRow,
  openControlPlanesPage,
  readControlPlaneRow,
  readMembers,
} from "./control-planes-page";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  installExtension,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import {
  CONTROL_PLANE_MACHINE_PATH,
  CONTROL_PLANE_PATH,
  controlPlaneDifferences,
  describedControlPlaneDifferences,
  describedTree,
  memberDifferences,
  memberExpiryDifferences,
  printedControlPlanes,
  printedMembers,
  replicaCountersOf,
  TREE_FLAGS,
} from "./real-project-checks";
import { requestLines } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";
import { tooltipLines } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";
import type {
  PrintedControlPlane,
  PrintedMember,
  ShownControlPlane,
  ShownControlPlaneDetails,
} from "./real-project-checks";

// The time within which the view and the tools agree on objects that the controllers still write.
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };
// The poll, five minutes at most, and its last reading.
const caseTimeout = 7 * 60 * 1000;

// The two workload clusters of the real project, in the namespace where `pnpm e2e:cluster:up` makes them.
const NAMESPACE = "default";
const CLUSTERS = ["freelens-capi-md", "freelens-capi-mp"] as const;

// The kinds that the scripts read, each at the version that the views read.
const KIND = "KubeadmControlPlane";
const KUBEADM_CONTROL_PLANE = "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io";
const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
// The labels of the project that name the Cluster of an object, and that a control plane Machine carries
// (cluster-api:api/core/v1beta2/cluster_types.go, machine_types.go).
const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";
const CONTROL_PLANE_LABEL = "cluster.x-k8s.io/control-plane";

// The counters of the section Replicas, by the end of the test id of the row of each.
const COUNTERS = [
  ["Desired", "desired"],
  ["Current", "current"],
  ["Ready", "ready"],
  ["Available", "available"],
  ["Up to date", "up-to-date"],
] as const;

// The label that the planted write gives a KubeadmControlPlane from the frame.
const PLANTED_LABEL = "freelens-capi-planted";

// The real project through the scripts; outside CI the session skips with a warning when it is not up, in CI it fails
// instead.
async function open(): Promise<RealProjectSession | undefined> {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the real project: it cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const project = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(project === undefined)("the control planes of the real project, against kubectl and clusterctl", () => {
  const real = project as RealProjectSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The writes of the session that its end undoes, also when a check failed, by what each is.
  const pending = new Map<string, () => void>();

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) {
      throw new Error("The cluster of the real project is not open");
    }
    return { session, frame };
  }

  // A jsonpath of kubectl on the cluster of the real project, through the scripts: the fields that it names alone.
  function jsonpath(args: readonly string[], path: string): string {
    return real.kubectl([...args, "--namespace", NAMESPACE, "--output", `jsonpath=${path}`]);
  }

  // The one KubeadmControlPlane of a Cluster, as kubectl reads it now.
  function printedPlane(cluster: string): PrintedControlPlane {
    const planes = printedControlPlanes(
      jsonpath(["get", KUBEADM_CONTROL_PLANE, "--selector", `${CLUSTER_NAME_LABEL}=${cluster}`], CONTROL_PLANE_PATH),
    );

    if (planes.length !== 1)
      throw new Error(`kubectl prints ${planes.length} KubeadmControlPlanes of ${cluster}, not one`);
    return planes[0];
  }

  // The control plane Machines of a Cluster, as kubectl reads them now: one at least, or the comparison reads nothing.
  function printedMachines(cluster: string): PrintedMember[] {
    const machines = printedMembers(
      jsonpath(
        ["get", MACHINE, "--selector", `${CLUSTER_NAME_LABEL}=${cluster},${CONTROL_PLANE_LABEL}`],
        CONTROL_PLANE_MACHINE_PATH,
      ),
    );

    if (machines.length === 0) throw new Error(`kubectl prints no control plane Machine of ${cluster}`);
    return machines;
  }

  // The row of a control plane on the page that is open, with no address opened, and the lines of the tooltip of its
  // Replicas. A change between the two reads makes the poll read again.
  async function shownPlane(page: Locator, name: string): Promise<ShownControlPlane> {
    const { session, frame } = opened();
    const row = await readControlPlaneRow(page, name);
    const replicas = (await controlPlaneRow(page, name)).getByTestId("capi-control-plane-replicas");

    return { ...row, replicasLines: await tooltipLines(frame, session.window, replicas) };
  }

  // The details of the control plane of a Cluster, by their address, once they show no spinner.
  async function detailsView(cluster: string): Promise<{ view: Locator; name: string }> {
    const { frame } = opened();
    const { name } = printedPlane(cluster);

    await openControlPlanesPage(frame, {
      details: controlPlaneAddressOf({ kind: KIND, namespace: NAMESPACE, name }),
    });
    return { view: await controlPlaneDetailsOf(frame, { kind: KIND, name }), name };
  }

  // The health, the line of the summary and the counters of the details, each empty when the view does not show it.
  async function shownDetails(view: Locator): Promise<ShownControlPlaneDetails> {
    const textOf = async (found: Locator) =>
      (await found.count()) === 0 ? "" : ((await found.first().textContent()) ?? "").trim();
    const lines: string[] = [];

    for (const [label, id] of COUNTERS) {
      lines.push(`${label}: ${await textOf(view.getByTestId(`capi-control-plane-counter-${id}-value`))}`);
    }
    return {
      health: await textOf(view.getByTestId("capi-details-health")),
      summary: await textOf(view.getByTestId("capi-details-summary").locator(".value > div")),
      counters: replicaCountersOf(lines),
    };
  }

  // The rows of the section Certificates, each the name of a member and what its value reads.
  function shownCertificates(view: Locator): Promise<{ name: string; expiry: string }[]> {
    return view.getByTestId("capi-control-plane-certificates-member").evaluateAll((rows) =>
      rows.map((row) => {
        const text = (part: string) => (row.querySelector(part)?.textContent ?? "").trim();

        return { name: text(".name"), expiry: text(".value") };
      }),
    );
  }

  beforeAll(async () => {
    // clusterctl set up once, so that a setup that fails fails here, at once, and not each wait for its whole time.
    await real.describeCluster(CLUSTERS[0]);
    session = await connectApp();
    // Every request of the renderer from the start of the session, those of the frame of the cluster included, for the
    // check of 5.
    recorder = recordRequests(session.window);
    await installExtension(session);
    frame = await openKindCluster(session);
    await selectNamespaces(frame, [NAMESPACE]);
  }, 240 * 1000);

  afterAll(async () => {
    const failures: unknown[] = [];
    const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
      try {
        return await step();
      } catch (error) {
        failures.push(error);
        return otherwise;
      }
    };
    // The errors stop being collected before the cluster is disconnected: what the app logs while it disconnects says
    // nothing about the extension.
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

    recorder?.stop();
    // The planted write, undone whatever the cases did.
    for (const [what, undo] of pending) {
      console.log(`the end of the session undoes ${what}`);
      await attempt(undo, undefined);
    }
    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => real.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) {
      throw new Error(`${failed.length} checks at the end of the session failed:\n\n${failed.join("\n\n")}`);
    }
  }, 240 * 1000);

  it.each(CLUSTERS)(
    "lists the control plane of %s as kubectl get kubeadmcontrolplanes reads it with a jsonpath: its Cluster, its counters, its versions, its initialization and its Available (1)",
    async (cluster) => {
      const page = await openControlPlanesPage(opened().frame);

      // The view and the tool, each read again until they agree: what differs, empty once they do.
      await expect
        .poll(async () => {
          const printed = printedPlane(cluster);

          return controlPlaneDifferences(printed, await shownPlane(page, printed.name));
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    caseTimeout,
  );

  it.each(CLUSTERS)(
    "gives in the details of the control plane of %s the counters, the Available and a health of its row of clusterctl describe cluster (2; R4.22)",
    async (cluster) => {
      await expect
        .poll(async () => {
          const described = describedTree(await real.describeCluster(cluster, TREE_FLAGS));
          const { view, name } = await detailsView(cluster);

          return describedControlPlaneDifferences(described, name, await shownDetails(view));
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    caseTimeout,
  );

  it.each(CLUSTERS)(
    "shows in the Members of the control plane of %s each condition of its Machines, type by type, with the status and the reason that kubectl reads (3; P10)",
    async (cluster) => {
      await expect
        .poll(async () => {
          const { view } = await detailsView(cluster);

          return memberDifferences(printedMachines(cluster), await readMembers(view));
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    caseTimeout,
  );

  it.each(CLUSTERS)(
    "shows in the section Certificates of the control plane of %s the time of status.certificatesExpiryDate of each of its Machines (4)",
    async (cluster) => {
      await expect
        .poll(async () => {
          const { view } = await detailsView(cluster);

          return memberExpiryDifferences(printedMachines(cluster), await shownCertificates(view));
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    caseTimeout,
  );

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, a label on the control plane of freelens-capi-md, which the check of 5 sees",
    async () => {
      const { name } = printedPlane(CLUSTERS[0]);

      pending.set(`the planted label of ${name}`, () => {
        real.kubectl([
          ...["patch", KUBEADM_CONTROL_PLANE, name, "--namespace", NAMESPACE, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name, label }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) =>
              item.kind === "KubeadmControlPlane" &&
              item.apiVersionWithGroup === "controlplane.cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the KubeadmControlPlanes at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
        },
        { namespace: NAMESPACE, name, label: PLANTED_LABEL },
      );
    },
  );

  it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (5; Safety)", () => {
    const requests = recorder?.requests() ?? [];
    const writes = writesOfAnyGroup(requests);

    console.log(`the check of Safety read ${requests.length} requests`);
    expect(requests.length, "the requests recorded from the start of the session").toBeGreaterThan(0);
    expect(writes.length === 0 ? "" : `The frames sent requests other than a GET:\n${requestLines(writes)}`).toBe("");
  });
});

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the ClusterClasses on the real project (SPEC-0012, "With the real project",
// `cluster-classes-real.tests.ts`), a session of the real tier, which the job of the real project of
// test-environment.yaml runs in Freelens dev on each release of the integration tests, and nothing else runs (SPEC-0004,
// P33). It opens the cluster of the real project, whose two workload clusters use one class, `quick-start` (TESTING.md,
// "The real project"), and compares the page of the ClusterClasses, the details of that class and the section Topology
// of the two Clusters with what the tools of the project read through the scripts:
//
// 1. the row of the class against `kubectl get clusterclasses`: its Condition against the column Variables Ready, and its
//    age (`clusterClassDifferences` of `real-project-checks.ts`);
// 2. the Clusters cell against the class references of every Cluster, read with a jsonpath of `spec.topology.classRef`
//    alone (`clustersOfClass`);
// 3. the names of the tables Variables and Patches of the details against those of the spec of the class, read with a
//    jsonpath of `name` alone, never the object whole (`namesDifferences`);
// 4. the version asked of each Cluster, in its section Topology, against the version on its row of `clusterctl describe
//    cluster` (`describedVersion`);
// 5. each part of the section Topology of each Cluster, its version and, while an upgrade is on, its stage, against the
//    version that its object asks and `status.versions` of it (`partsDifferences`);
// 6. the frame sent no request but a GET, to any group, but the one of the metrics of the host (`writesOfAnyGroup`),
//    which `TEST_PLANT_WRITE`, a label patched on the ClusterClass from the frame, makes fail;
// 7. before that check, the page of the ClusterResourceSets shows the set of the network add-on, `cni-kindnet`, applied to
//    its Cluster, `1 of 1`, and its details the row of that Cluster with the time of the last try, against the
//    `lastAppliedTime` of the binding, read with a jsonpath of that field alone (SPEC-0014, "In Freelens").
//
// The objects of the real project change as its controllers write them, so 1 to 5 and 7 read both sides again until they
// agree, five minutes at most each. It writes nothing to the cluster but, planted, the label that its end removes, so it
// runs before the sessions that change the project, which are the last of the real tier.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import {
  clusterClassDetailsOf,
  clusterClassRow,
  openClusterClassesPage,
  readClassTables,
  readClusterClassRow,
} from "./cluster-classes-page";
import {
  CLUSTER_RESOURCE_SET_DRAWER,
  clusterResourceSetRows,
  openClusterResourceSetsPage,
  readClusterResourceSetDetails,
  readSetTables,
} from "./cluster-resource-sets-page";
import { openClusterDetails, readTopology } from "./cluster-topology-page";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  installExtension,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { LIST_HEAD } from "./list-search";
import {
  ageBounds,
  CLASS_REFERENCES_PATH,
  clusterClassDifferences,
  clustersOfClass,
  describedVersion,
  namesDifferences,
  partPath,
  partsDifferences,
  printedClusterClasses,
  printedNames,
  printedParts,
} from "./real-project-checks";
import { requestLines } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { ReadTopology } from "./cluster-topology-page";
import type { AppSession } from "./extension-helpers";
import type { PrintedPart } from "./real-project-checks";

// The time within which the view and the tools agree on objects that the controllers still write.
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };

// The class of the real project and the two workload clusters that use it, in the namespace where `pnpm e2e:cluster:up`
// makes them.
const NAMESPACE = "default";
const CLASS = "quick-start";
const MD = "freelens-capi-md";
const MP = "freelens-capi-mp";

// The kinds that the scripts read, each at the version that the views read.
const CLUSTER = "clusters.v1beta2.cluster.x-k8s.io";
const CLUSTER_CLASS = "clusterclasses.v1beta2.cluster.x-k8s.io";
const SET_BINDING = "clusterresourcesetbindings.v1beta2.addons.cluster.x-k8s.io";
// The set of the real project, which applies the network add-on of the one workload cluster with its label (TESTING.md,
// "The real project"), and the seconds by which the clocks of the cluster and of the machine of the session may differ.
const NETWORK_ADD_ON = "cni-kindnet";
const CLOCKS_SECONDS = 60;
// The kinds of the parts of a topology, each with the path of the name under which the section Topology shows it, that
// of the object of the control plane and that of the entry of the workers, which the project writes as a label
// (cluster-api:api/core/v1beta2/common_types.go:37, 69), and the path of the version that the object asks.
const topologyLabel = (name: string) => `.metadata.labels.topology\\.cluster\\.x-k8s\\.io/${name}`;
const PARTS = [
  {
    kind: "KubeadmControlPlane",
    resource: "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io",
    path: partPath(".metadata.name", ".spec.version"),
  },
  {
    kind: "MachineDeployment",
    resource: "machinedeployments.v1beta2.cluster.x-k8s.io",
    path: partPath(topologyLabel("deployment-name"), ".spec.template.spec.version"),
  },
  {
    kind: "MachinePool",
    resource: "machinepools.v1beta2.cluster.x-k8s.io",
    path: partPath(topologyLabel("pool-name"), ".spec.template.spec.version"),
  },
] as const;
// The label of the project that names the Cluster of an object (cluster-api:api/core/v1beta2/cluster_types.go).
const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";

// The label that the planted write gives the ClusterClass from the frame.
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

describe.skipIf(project === undefined)("the ClusterClass of the real project, against kubectl and clusterctl", () => {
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
    return real.kubectl([...args, "--output", `jsonpath=${path}`]);
  }

  // The names that a list of the spec of the class holds, `name` alone.
  function namesOf(list: "variables" | "patches"): string[] {
    return printedNames(
      jsonpath(["get", CLUSTER_CLASS, CLASS, "--namespace", NAMESPACE], `{range .spec.${list}[*]}{.name}{"\\n"}{end}`),
    );
  }

  // The parts of the topology of a Cluster as kubectl reads their objects.
  function partsOf(cluster: string): PrintedPart[] {
    return PARTS.flatMap(({ kind, resource, path }) =>
      printedParts(
        kind,
        jsonpath(["get", resource, "--namespace", NAMESPACE, "--selector", `${CLUSTER_NAME_LABEL}=${cluster}`], path),
      ),
    );
  }

  // The age of the row of the class, from the cell under the title Age: that cell is the host's, with no test id. The
  // title of the column that sorts the list holds the icon of its order too.
  async function shownAge(page: Locator): Promise<string> {
    const row = await clusterClassRow(page, NAMESPACE, CLASS);
    const titles = (await page.locator(`${LIST_HEAD} .TableCell`).allTextContents()).map((title) => title.trim());
    const at = titles.findIndex((title) => title.startsWith("Age"));

    if (at === -1) throw new Error(`The list of the ClusterClasses has no column Age: ${titles.join(", ")}`);
    return ((await row.locator(".TableCell").nth(at).textContent()) ?? "").trim();
  }

  // The section Topology of the details of a Cluster, by the address of its details.
  async function topologyOf(cluster: string): Promise<ReadTopology> {
    const topology = await readTopology(await openClusterDetails(opened().frame, NAMESPACE, cluster));

    if (topology === undefined) throw new Error(`The details of the Cluster ${cluster} have no section Topology`);
    return topology;
  }

  beforeAll(async () => {
    // clusterctl set up once, so that a setup that fails fails here, at once, and not each wait for its whole time.
    await real.describeCluster(MD);
    session = await connectApp();
    // Every request of the renderer from the start of the session, those of the frame of the cluster included, for the
    // check of 6.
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

  it(
    "lists quick-start with the Condition that Variables Ready of kubectl get clusterclasses gives it, and with its age (1)",
    async () => {
      const page = await openClusterClassesPage(opened().frame);

      // The view and the tool, each read again until they agree: what differs, empty once they do.
      await expect
        .poll(async () => {
          const printed = printedClusterClasses(real.kubectl(["get", CLUSTER_CLASS, "--namespace", NAMESPACE])).find(
            ({ name }) => name === CLASS,
          );

          if (printed === undefined) return [`kubectl prints no ClusterClass ${CLASS} in ${NAMESPACE}`];

          const { name, health } = await readClusterClassRow(page, NAMESPACE, CLASS);

          return clusterClassDifferences(printed, { name, health, age: await shownAge(page) });
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    // The poll, five minutes at most, and its last reading.
    7 * 60 * 1000,
  );

  it(
    "counts in the Clusters cell the two Clusters whose topology names the class, by a jsonpath of the class references of every Cluster (2)",
    async () => {
      const page = await openClusterClassesPage(opened().frame);

      await expect
        .poll(async () => {
          const references = jsonpath(["get", CLUSTER, "--all-namespaces"], CLASS_REFERENCES_PATH);
          // The page counts the Clusters of the namespaces that its filter selects, the one of the workload clusters
          // alone (SPEC-0012, P4).
          const using = clustersOfClass(references, NAMESPACE, CLASS).filter((cluster) =>
            cluster.startsWith(`${NAMESPACE}/`),
          );
          const { clusters, clustersIsButton } = await readClusterClassRow(page, NAMESPACE, CLASS);

          return [
            ...[MD, MP]
              .filter((name) => !using.includes(`${NAMESPACE}/${name}`))
              .map((name) => `the class reference of ${name} is not ${CLASS}`),
            ...(clusters === String(using.length) ? [] : [`the cell reads "${clusters}", for ${using.join(", ")}`]),
            ...(clustersIsButton ? [] : ["the number is no button"]),
          ];
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    7 * 60 * 1000,
  );

  it(
    "names in the tables Variables and Patches of its details those that a jsonpath of name alone reads in its spec, in their order (3)",
    async () => {
      const { frame } = opened();

      await openClusterClassesPage(frame, { details: `${NAMESPACE}/${CLASS}` });
      await expect
        .poll(async () => {
          const tables = await readClassTables(await clusterClassDetailsOf(frame, CLASS));

          return [
            ...namesDifferences(
              "Variables",
              namesOf("variables"),
              (tables.variables[""] ?? []).map((row) => row.Name),
            ),
            ...namesDifferences(
              "Patches",
              namesOf("patches"),
              tables.patches.map((row) => row.Name),
            ),
          ];
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    7 * 60 * 1000,
  );

  it.each([MD, MP])(
    "says in the section Topology of %s the version on its row of clusterctl describe cluster (4)",
    async (cluster) => {
      await expect
        .poll(async () => {
          const described = describedVersion(await real.describeCluster(cluster), NAMESPACE, cluster);

          if (described === undefined) return `clusterctl prints no version on the row of ${cluster}`;

          const { versionAsked } = await topologyOf(cluster);

          return versionAsked === described ? undefined : `${versionAsked}, and clusterctl prints ${described}`;
        }, settleTimeout)
        .toBeUndefined();
      expect(await opened().session.errors()).toEqual([]);
    },
    7 * 60 * 1000,
  );

  it.each([MD, MP])(
    "shows each part of the topology of %s with the version that its object asks and those of its status.versions (5)",
    async (cluster) => {
      await expect
        .poll(async () => {
          const asked = jsonpath(
            ["get", CLUSTER, cluster, "--namespace", NAMESPACE],
            "{.spec.topology.version}",
          ).trim();
          const printed = partsOf(cluster);

          // A selector that finds nothing prints nothing: the control plane and the workers are both there.
          if (printed.length < 2) return [`kubectl reads ${printed.length} parts of the topology of ${cluster}`];
          return partsDifferences(asked, printed, (await topologyOf(cluster)).parts);
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    7 * 60 * 1000,
  );

  it(
    "shows the ClusterResourceSet of the network add-on applied to its Cluster, 1 of 1, with the time of the last try that a jsonpath of its binding reads (7; SPEC-0014)",
    async () => {
      const { frame } = opened();
      const page = await openClusterResourceSetsPage(frame);

      await expect
        .poll(
          async () =>
            (await clusterResourceSetRows(page)).map(({ name, namespace, clusters }) => [namespace, name, clusters]),
          settleTimeout,
        )
        .toEqual([[NAMESPACE, NETWORK_ADD_ON, "1 of 1"]]);

      await openClusterResourceSetsPage(frame, { details: `${NAMESPACE}/${NETWORK_ADD_ON}` });
      await readClusterResourceSetDetails(frame, NETWORK_ADD_ON);
      await expect
        .poll(async () => {
          const written = jsonpath(
            ["get", SET_BINDING, MD, "--namespace", NAMESPACE],
            `{.spec.bindings[?(@.clusterResourceSetName=="${NETWORK_ADD_ON}")].resources[0].lastAppliedTime}`,
          ).trim();
          const { clusters } = await readSetTables(
            frame.getByTestId(CLUSTER_RESOURCE_SET_DRAWER),
            `the details of the ClusterResourceSet ${NETWORK_ADD_ON}`,
          );
          const since = (Date.now() - Date.parse(written)) / 1000;

          return clusters.map(({ name, reached, applied, lastTry }) => {
            const [from, to] = ageBounds(lastTry) ?? [Number.NaN, Number.NaN];
            const agrees = from - CLOCKS_SECONDS <= since && since < to + CLOCKS_SECONDS;

            return [
              name,
              reached,
              applied,
              agrees ? "" : `Last try is "${lastTry}", and the binding says "${written}"`,
            ];
          });
        }, settleTimeout)
        .toEqual([[MD, "Selected", "1 of 1", ""]]);
      expect(await opened().session.errors()).toEqual([]);
    },
    // The two polls, five minutes at most each, and their last readings.
    12 * 60 * 1000,
  );

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, a label on the ClusterClass quick-start, which the check of 6 sees",
    async () => {
      pending.set(`the planted label of ${CLASS}`, () => {
        real.kubectl([
          ...["patch", CLUSTER_CLASS, CLASS, "--namespace", NAMESPACE, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name, label }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "ClusterClass" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the ClusterClasses at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
        },
        { namespace: NAMESPACE, name: CLASS, label: PLANTED_LABEL },
      );
    },
  );

  it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (6; Safety)", () => {
    const requests = recorder?.requests() ?? [];
    const writes = writesOfAnyGroup(requests);

    console.log(`the check of Safety read ${requests.length} requests`);
    expect(requests.length, "the requests recorded from the start of the session").toBeGreaterThan(0);
    expect(writes.length === 0 ? "" : `The frames sent requests other than a GET:\n${requestLines(writes)}`).toBe("");
  });
});

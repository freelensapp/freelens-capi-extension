/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the Machines on the real project (SPEC-0008, "With the real project", `machines-real.tests.ts`), a
// session of the real tier, which the job of the real project of test-environment.yaml runs in Freelens dev on each
// release of the integration tests, and nothing else runs (SPEC-0004, P33). It opens the cluster of the real project,
// through the copy of the kubeconfig of the scripts that the profile of Freelens dev syncs, and compares the page of the
// Machines and the details of a Machine with what kubectl, the tool of the project, reads through the scripts:
//
// 1. the Machines of `freelens-capi-md` and of `freelens-capi-mp` in the list and in their details are those that
//    `kubectl get machines --output wide` prints, with their Clusters, their Nodes, their addresses, their provider
//    IDs, their OS images, their phases and their versions (`machineDifferences` of `real-project-checks.ts`); and the
//    page with its parameter `cluster` naming `freelens-capi-md` lists the Machines that kubectl prints of that Cluster
//    and none of `freelens-capi-mp`, which shares its namespace: the one place where two Clusters do, so the one check
//    that tells the filter of P2 by Cluster from a filter by namespace (`TEST_PLANT_NO_CLUSTER_FILTER` opens the page
//    with no parameter, and the check fails on the Machines of the other Cluster);
// 2. the row Expiry of the Certificates section of the control plane Machine of each Cluster is the time of the
//    annotation `machine.cluster.x-k8s.io/certificates-expiry` of its KubeadmConfig, which the scripts read with a
//    jsonpath of that annotation alone, never the object, and which that of `freelens-capi-md` must hold; N/A while a
//    KubeadmConfig holds none (fact 8; `certificatesDifference`);
// 3. the deletion of a worker of the MachineDeployment of `freelens-capi-md`, with its details open: held at the
//    pre-drain hook of the scripts, then, once the session removes that hook, the drain done with its start and the wait
//    held at the pre-terminate hook of the scripts, then, once the session removes that hook, the Machine gone, which
//    the details say, and its replacement listed and Running, with the Cluster and its MachineDeployment reporting what
//    they reported before, and then the replacement in the list and in its details; when a check fails once the
//    deletion is sent, the end of the case still waits, within the same ten minutes, until the workers are Running and
//    the Cluster reports what it reported before, so that the session leaves the real project as it found it
//    (`TEST_PLANT_FAILED_STAGE` fails a check with the worker held at its pre-drain hook, and the case logs that wait);
//    and then, in a case of its own, the event `SuccessfulCreate` of that replacement, from `machineset-controller`, in the
//    details of the node of its MachineSet in the tree of the Cluster (SPEC-0017, "With the real project", E7, E8), the
//    one place where a session reads an event that the project wrote (`TEST_PLANT_REPLACEMENT_EVENT` looks for the
//    name of a Machine that nothing created, and the case fails; not for that of the deleted one, whose own event the
//    cluster may still keep);
// 4. the frame sent no request but a GET, to any group, but the one of the metrics of the host
//    (`writesOfAnyGroup`), which `TEST_PLANT_WRITE`, a label patched on a Machine from the frame, makes fail.
//
// The objects of the real project change as its controllers write them, so the comparisons of 1 and 2 read both sides
// again until they agree, five minutes at most each. The hooks make each stage of 3 last until the session has read
// it, so no reading depends on how fast the drain of a Node of kind is: a minute for each reading, three for the
// Machine to go once its last hook is removed, since the controllers then delete its infrastructure machine, its
// bootstrap object and its Node, which no hook holds, ten from the deletion for the replacement, and fifteen for the
// case; the session logs the seconds from the deletion to each reading, which set those limits.
//
// It writes to the cluster of the real project alone, through the scripts, which check the target before every
// request: the two hooks, on the worker that it deletes, which it removes at the end of the case, also when a check
// failed, if the Machine is still there; the deletion of that worker, which leaves a worker of a new name, with its
// infrastructure machine, its bootstrap object and its Node, and nothing else; and, planted, the label that its end
// removes.
//
// The development provider makes each Machine a container of the machine that runs the session, so the deletion of the
// worker and the creation of its replacement each change the network interfaces of that machine, and Chromium then
// aborts the requests that the frame has in flight, its watches, with `net::ERR_NETWORK_CHANGED`; the client of the host
// connects them again. The session leaves those errors out, and only those: a watch of the frame of this cluster that
// Chromium logged from the deletion to the reading of the replacement Running with the Cluster as before
// (`expectNetworkChange` of the session of the app, `isExpectedNetworkChange` of `expected-refusals.ts`). It logs how
// many it left out, none where the network does not change, and reads the list and the details of the replacement
// after that window, when it leaves nothing out. It fails on any other error that either process logs.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import { PRE_DRAIN_HOOK, PRE_TERMINATE_HOOK } from "../../e2e/scripts/states.mts";
import { EVENTS_IDS, readEventsSection } from "./events-page";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  installExtension,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { machineDetailsOf, machineRows, openMachinesPage, readStages } from "./machines-page";
import { certificatesDifference, machineDifferences, wideMachines } from "./real-project-checks";
import { requestLines } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";
import { navigateTreeAnew, titleOf, treeAddress, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";
import type { ReadStage } from "./machines-page";
import type { DetailedMachine, ListedMachine, WideMachine } from "./real-project-checks";

const viewTimeout = { timeout: 60 * 1000 };
// The time within which the view and the tool agree on objects that the controllers still write. The job runs the
// session after the tests of the real tier and the build of Freelens dev, so the objects have long settled by then.
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };
// A reading of a stage of the deletion, which a hook holds until the session has read it.
const stageTimeout = { timeout: 60 * 1000, interval: 1000 };
// The Machine gone once its last hook is removed: its infrastructure machine, its bootstrap object and its Node are
// deleted by the controllers, and no hook holds them.
const GONE_MILLISECONDS = 3 * 60 * 1000;
// The replacement of the deleted worker Running and listed, and the Cluster as it was, from the deletion: the whole real
// project comes up in 2.5 minutes in CI (TESTING.md, "Continuous integration").
const REPLACEMENT_MILLISECONDS = 10 * 60 * 1000;

// The workload clusters of the real project, in the namespace where `pnpm e2e:cluster:up` makes them (TESTING.md, "The
// real project").
const NAMESPACE = "default";
const MD = "freelens-capi-md";
const MP = "freelens-capi-mp";
const CLUSTERS = [MD, MP];

// The kinds that the scripts read, each at the version that the views read, so that the columns of the table of
// kubectl are those of the definition at `v1beta2` (api/core/v1beta2/machine_types.go:801-814).
const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
const MACHINE_DEPLOYMENT = "machinedeployments.v1beta2.cluster.x-k8s.io";
const CLUSTER = "clusters.v1beta2.cluster.x-k8s.io";
const KUBEADM_CONFIG = "kubeadmconfigs.v1beta2.bootstrap.cluster.x-k8s.io";
// The labels of the project that name the Cluster of a Machine, its MachineDeployment, and a control plane Machine.
const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";
const DEPLOYMENT_NAME_LABEL = "cluster.x-k8s.io/deployment-name";
const CONTROL_PLANE_LABEL = "cluster.x-k8s.io/control-plane";
// The annotation of the certificates, with its dots escaped for a jsonpath of kubectl.
const CERTIFICATES_PATH = "{.metadata.annotations.machine\\.cluster\\.x-k8s\\.io/certificates-expiry}";

// An instant as a view writes it, in ISO 8601 with its offset.
const INSTANT = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})/;

// The label that the planted write gives a Machine from the frame.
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

describe.skipIf(project === undefined)("the Machines of the real project, against kubectl", () => {
  const real = project as RealProjectSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The writes of the session that its end undoes, also when a check failed, by what each is.
  const pending = new Map<string, () => void>();
  // The worker that the controllers made in the place of the one that the case of the deletion deleted, once that case has
  // read it.
  let replacedBy: string | undefined;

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

  // The lines of a jsonpath that writes one line for each object, each split at its spaces.
  function linesOf(output: string): string[][] {
    return output
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => line.trim().split(" "));
  }

  // The Machines that kubectl prints in the namespace of the workload clusters, at `v1beta2`.
  function wide(): WideMachine[] {
    return wideMachines(real.kubectl(["get", MACHINE, "--namespace", NAMESPACE, "--output", "wide"]));
  }

  // The rows of the list of the Machines in the namespace of the workload clusters.
  async function listed(): Promise<ListedMachine[]> {
    const page = await openMachinesPage(opened().frame);

    return (await machineRows(page))
      .filter((row) => row.namespace === NAMESPACE)
      .map(({ name, cluster, node, version }) => ({ name, cluster, node, version }));
  }

  // The details of a Machine, by their address (SPEC-0004, P6), once the view shows its Node section.
  async function detailsView(name: string): Promise<Locator> {
    const { frame } = opened();

    await openMachinesPage(frame, { details: `${NAMESPACE}/${name}` });

    const view = await machineDetailsOf(frame, name);

    await view
      .getByTestId("capi-machine-section-node")
      .waitFor(viewTimeout)
      .catch((error: unknown) => {
        throw new Error(
          `The details of the Machine ${name} showed no Node section: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
    return view;
  }

  // What the details of a Machine show of what kubectl prints of it: the addresses of the Node section, one per line,
  // its provider ID without its copy control, its failure domain, its OS image from its line of "Reports", and its
  // phase as written, the first text of the row Phase of the Status section, before the instant at which it changed.
  async function detailsOf(name: string): Promise<DetailedMachine> {
    const view = await detailsView(name);

    return view.evaluate((element) => {
      const value = (testId: string) => element.querySelector<HTMLElement>(`[data-testid="${testId}"] > .value`);
      const text = (node: Node | null | undefined) => (node?.textContent ?? "").trim();
      const image = [...element.querySelectorAll('[data-testid="capi-machine-report"]')]
        .map(text)
        .find((line) => line.startsWith("OS image: "))
        ?.slice("OS image: ".length);
      const failureDomain = text(value("capi-machine-node-failure-domain"));
      const providerID = text(value("capi-machine-provider-id")?.querySelector(":scope > span"));

      return {
        addresses: [...(value("capi-machine-node-addresses")?.children ?? [])].map(text),
        providerID: providerID === "" ? undefined : providerID,
        failureDomain: failureDomain === "" ? undefined : failureDomain,
        osImage: image === undefined || image === "N/A" ? undefined : image,
        phase: text(value("capi-details-phase")?.firstChild) || undefined,
      };
    });
  }

  // The state of each stage of the Deletion section of a view, by its id, for a comparison whose failure says them all.
  function statesOf(stages: readonly ReadStage[]): Record<string, string> {
    return Object.fromEntries(stages.map((stage) => [stage.id, stage.state]));
  }

  // A merge patch of the annotations of a Machine through the scripts, a value of null removing its key.
  function annotate(name: string, annotations: Record<string, string | null>) {
    real.kubectl([
      ...["patch", MACHINE, name, "--namespace", NAMESPACE, "--type", "merge"],
      ...["--patch", JSON.stringify({ metadata: { annotations } })],
    ]);
  }

  // Whether a Machine is still there, through the scripts.
  function exists(name: string): boolean {
    return (
      real
        .kubectl(["get", MACHINE, name, "--namespace", NAMESPACE, "--ignore-not-found", "--output", "name"])
        .trim() !== ""
    );
  }

  // The workers of the MachineDeployment of `freelens-capi-md`, by their names, with their phases and whether they are
  // deleting.
  function workers(): { name: string; phase: string; deleting: boolean }[] {
    return linesOf(
      jsonpath(
        ["get", MACHINE, "--selector", `${CLUSTER_NAME_LABEL}=${MD},${DEPLOYMENT_NAME_LABEL}`],
        '{range .items[*]}{.metadata.name}{" "}{.status.phase}{" "}{.metadata.deletionTimestamp}{"\\n"}{end}',
      ),
    ).map(([name, phase, deletion]) => ({ name, phase: phase ?? "", deleting: (deletion ?? "") !== "" }));
  }

  // What the Cluster `freelens-capi-md` and its MachineDeployment report: the status of `Available` of the Cluster, and
  // the available replicas of each MachineDeployment of the desired ones.
  function reported(): string {
    const available = jsonpath(["get", CLUSTER, MD], '{.status.conditions[?(@.type=="Available")].status}');
    const deployments = linesOf(
      jsonpath(
        ["get", MACHINE_DEPLOYMENT, "--selector", `${CLUSTER_NAME_LABEL}=${MD}`],
        '{range .items[*]}{.metadata.name}{" "}{.status.availableReplicas}{" "}{.spec.replicas}{"\\n"}{end}',
      ),
    ).map(([name, ready, desired]) => `${name} ${ready ?? "none"} available of ${desired ?? "none"}`);

    return [`Available ${available || "not written"}`, ...deployments].join("; ");
  }

  beforeAll(async () => {
    session = await connectApp();
    // Every request of the renderer from the start of the session, those of the frame of the cluster included, for the
    // check of 4.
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
    // The writes that a case could not undo, each tried whatever the others did.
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
    "lists the Machines of freelens-capi-md and of freelens-capi-mp, and shows in their details, as kubectl get machines --output wide prints them: their Clusters, Nodes, addresses, provider IDs, OS images, phases and versions (1)",
    async () => {
      // The view and the tool, each read again until they agree: what differs, empty once they do.
      await expect
        .poll(async () => {
          const printed = wide();
          const missing = CLUSTERS.filter((cluster) => !printed.some((machine) => machine.cluster === cluster)).map(
            (cluster) => `kubectl prints no Machine of ${cluster}`,
          );
          const rows = await listed();
          const details = new Map<string, DetailedMachine>();

          for (const machine of printed) details.set(machine.name, await detailsOf(machine.name));
          return [...missing, ...machineDifferences(printed, rows, details)];
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    // The poll, five minutes at most, and the last reading of the details, two.
    8 * 60 * 1000,
  );

  it(
    "lists with the parameter cluster of the page the Machines of freelens-capi-md alone, as kubectl prints them, and none of freelens-capi-mp, which shares its namespace (1; P2)",
    async () => {
      const { frame } = opened();
      const address = `${NAMESPACE}/${MD}`;
      // TEST_PLANT_NO_CLUSTER_FILTER: the page with no parameter, which lists the Machines of both Clusters.
      const params = process.env.TEST_PLANT_NO_CLUSTER_FILTER ? {} : { cluster: address };

      // The view and the tool, each read again until they agree: what differs, empty once they do.
      await expect
        .poll(
          async () => {
            const printed = wide();
            const own = printed.filter((machine) => machine.cluster === MD).map((machine) => machine.name);
            const page = await openMachinesPage(frame, params);
            const rows = (await machineRows(page)).filter((row) => row.namespace === NAMESPACE);
            const chip = frame.getByTestId("capi-machines-cluster-chip");
            const label = (await chip.count()) === 0 ? "no chip" : ((await chip.getAttribute("aria-label")) ?? "");

            return [
              ...(own.length > 0 ? [] : [`kubectl prints no Machine of ${MD}`]),
              ...(label === `Remove the filter by Cluster ${MD}`
                ? []
                : [`the chip of the filter reads "${label}", expected "Remove the filter by Cluster ${MD}"`]),
              ...rows
                .filter((row) => row.cluster !== MD)
                .map((row) => `the list filtered by ${address} shows ${row.name} of the Cluster ${row.cluster}`),
              ...own
                .filter((name) => !rows.some((row) => row.name === name))
                .map((name) => `the list filtered by ${address} does not show ${name}, which kubectl prints of ${MD}`),
              ...rows
                .filter((row) => row.cluster === MD && !own.includes(row.name))
                .map(
                  (row) => `the list filtered by ${address} shows ${row.name}, which kubectl does not print of ${MD}`,
                ),
            ];
          },
          process.env.TEST_PLANT_NO_CLUSTER_FILTER ? { timeout: 60 * 1000, interval: 5 * 1000 } : settleTimeout,
        )
        .toEqual([]);
      console.log(
        `the page filtered by ${address} lists the Machines of ${MD} alone, beside ${wide().filter((machine) => machine.cluster === MP).length} of ${MP} in the same namespace`,
      );
      expect(await opened().session.errors()).toEqual([]);
    },
    // The poll, five minutes at most, and its last reading.
    7 * 60 * 1000,
  );

  it(
    "shows in the row Expiry of the control plane Machine of each Cluster the time of the annotation machine.cluster.x-k8s.io/certificates-expiry of its KubeadmConfig, read with a jsonpath of that annotation alone (2; fact 8)",
    async () => {
      // The control plane Machine of each Cluster and the KubeadmConfig that it names, by their names alone.
      const controlPlanes = CLUSTERS.map((cluster) => {
        const found = linesOf(
          jsonpath(
            ["get", MACHINE, "--selector", `${CLUSTER_NAME_LABEL}=${cluster},${CONTROL_PLANE_LABEL}`],
            '{range .items[*]}{.metadata.name}{" "}{.spec.bootstrap.configRef.kind}{" "}{.spec.bootstrap.configRef.name}{"\\n"}{end}',
          ),
        );

        expect(found.length, `the control plane Machines of ${cluster}: ${JSON.stringify(found)}`).toBeGreaterThan(0);

        const [machine, kind, config] = found[0];

        expect(kind, `the kind of the bootstrap object of ${machine}`).toBe("KubeadmConfig");
        return { cluster, machine, config };
      });

      // The view and the annotation, each read again until they agree: what differs for each Cluster, empty once both
      // agree, with the annotation written on that of `freelens-capi-md`, whose control plane is initialized and whose
      // Machines have their Nodes, and the time left of a certificate of a year still ahead. The control plane of
      // `freelens-capi-mp` writes it too once it can read the certificate of its API server; until it does, the row
      // reads N/A, which agrees with no annotation (fact 8).
      await expect
        .poll(async () => {
          const differences: string[] = [];

          for (const { cluster, machine, config } of controlPlanes) {
            const annotation = jsonpath(["get", KUBEADM_CONFIG, config], CERTIFICATES_PATH);
            const view = await detailsView(machine);
            const expiry = view.getByTestId("capi-machine-certificates-expiry").locator(".value").first();
            const shown = (await expiry.count()) === 0 ? "no row Expiry" : ((await expiry.textContent()) ?? "");
            const left = view.getByTestId("capi-machine-certificates-left");
            const leftWords = (await left.count()) === 0 ? "nothing" : ((await left.textContent()) ?? "").trim();
            const difference = certificatesDifference(annotation, shown);

            console.log(
              `${cluster}, ${machine}: the annotation reads "${annotation}", the row Expiry "${shown.trim()}"`,
            );
            if (difference !== undefined) differences.push(`${cluster}, ${machine}: ${difference}`);
            if (annotation === "" && cluster === MD) {
              differences.push(
                `${cluster}, ${machine}: its KubeadmConfig ${config} has no annotation of the certificates`,
              );
            }
            if (annotation !== "" && !leftWords.startsWith("in ")) {
              differences.push(`${cluster}, ${machine}: the time left reads "${leftWords}", not "in" a duration`);
            }
          }
          return differences;
        }, settleTimeout)
        .toEqual([]);

      // Two annotations that hold the same time cannot tell a row that showed the certificate of the other Cluster:
      // the run says so, and the unit cases of `certificatesDifference` stay the proof of the comparison.
      const annotations = controlPlanes.map(({ config }) =>
        jsonpath(["get", KUBEADM_CONFIG, config], CERTIFICATES_PATH),
      );

      console.log(
        new Set(annotations).size === annotations.length
          ? "the annotations of the two control planes differ: each row Expiry is told from the other"
          : `the annotations of the control planes hold the same time (${annotations.join(", ")}): this run could not tell a row Expiry that showed the certificate of the other Cluster`,
      );
      expect(await opened().session.errors()).toEqual([]);
    },
    // The poll, five minutes at most, and the last reading of the details of both Machines, two.
    7 * 60 * 1000,
  );

  it(
    "follows the deletion of a worker of the MachineDeployment of freelens-capi-md in its details, held at the pre-drain hook, then drained and held at the pre-terminate hook, then gone, until its replacement is listed and Running and the Cluster reports what it reported before (3; P6)",
    async () => {
      const before = reported();
      const running = workers().filter((worker) => !worker.deleting && worker.phase === "Running");

      console.log(`the Cluster ${MD} before the deletion: ${before}`);
      expect(
        running.map((worker) => worker.name),
        `the workers of the MachineDeployment of ${MD} Running before the deletion`,
      ).toHaveLength(2);

      const [deleted] = running.map((worker) => worker.name).sort();
      const removeHooks = () => {
        if (exists(deleted)) annotate(deleted, { [PRE_DRAIN_HOOK]: null, [PRE_TERMINATE_HOOK]: null });
      };

      // The window in which the session expects the network of the machine to change, once the Machine is deleted: how
      // it ends, and how many watches of the frame the session left out of the errors in it.
      let network: { end: () => void; leftOut: () => number } | undefined;
      // When the deletion was sent, and whether the case read the replacement Running with the Cluster as before.
      let deletedAt: number | undefined;
      let settled = false;
      // What is not yet as before the deletion, through the scripts alone: the workers of the MachineDeployment, each
      // Running, the deleted one gone, and what the Cluster reports.
      const unsettled = (): string[] => {
        const now = workers().filter((worker) => worker.name !== deleted);
        const after = reported();

        return [
          ...(exists(deleted) ? [`${deleted} is still there`] : []),
          ...(now.length === running.length
            ? []
            : [`the MachineDeployment has ${now.length} workers besides ${deleted}, not ${running.length}`]),
          ...now
            .filter((worker) => worker.deleting || worker.phase !== "Running")
            .map((worker) => `${worker.name} is ${worker.deleting ? "deleting" : worker.phase || "of no phase"}`),
          ...(after === before ? [] : [`the Cluster reports ${after}, and ${before} before`]),
        ];
      };

      pending.set(`the hooks of ${deleted}`, removeHooks);
      try {
        annotate(deleted, { [PRE_DRAIN_HOOK]: "", [PRE_TERMINATE_HOOK]: "" });

        // The details open on the worker before its deletion, which they follow through the watch of the page.
        const view = await detailsView(deleted);

        real.kubectl(["delete", MACHINE, deleted, "--namespace", NAMESPACE, "--wait=false"]);

        const sentAt = Date.now();

        deletedAt = sentAt;
        // From the deletion to the replacement the interfaces of the machine change, and the watches of the frame that
        // Chromium aborts for it are left out of the errors, each kept.
        const app = opened().session;
        const leftOutBefore = app.networkChangesLeftOut().length;

        network = {
          end: app.expectNetworkChange(new URL(opened().frame.url()).host),
          leftOut: () => app.networkChangesLeftOut().length - leftOutBefore,
        };

        const measured = (what: string) =>
          console.log(`measured: ${what} ${((Date.now() - sentAt) / 1000).toFixed(1)} s after the deletion`);

        // Held at the pre-drain hook: the stage of the hooks in progress, the reason of Deleting beside it, and every
        // later stage not yet.
        await expect
          .poll(async () => statesOf(await readStages(view)), stageTimeout)
          .toEqual({
            "pre-drain": "in-progress",
            drain: "not-yet",
            volumes: "not-yet",
            "pre-terminate": "not-yet",
            infrastructure: "not-yet",
            bootstrap: "not-yet",
            node: "not-yet",
          });
        measured(`${deleted} held at the pre-drain hook in its details`);
        expect(
          (await readStages(view)).find((stage) => stage.id === "pre-drain")?.text,
          "the stage of the pre-drain hooks",
        ).toMatch(/WaitingForPreDrainHook, in progress since /);
        // TEST_PLANT_FAILED_STAGE: a check that fails with the worker held at its first hook, after which the end of
        // the case removes the hooks and waits for the replacement and for the Cluster as before.
        if (process.env.TEST_PLANT_FAILED_STAGE) {
          throw new Error(`Planted: a check failed with ${deleted} held at its pre-drain hook`);
        }

        // The drain, then the wait held at the pre-terminate hook: the drain done with its start, which the status
        // keeps, the volumes done, and the stage of the hooks in progress.
        annotate(deleted, { [PRE_DRAIN_HOOK]: null });
        await expect
          .poll(async () => statesOf(await readStages(view)), stageTimeout)
          .toEqual({
            "pre-drain": "done",
            drain: "done",
            volumes: "done",
            "pre-terminate": "in-progress",
            infrastructure: "not-yet",
            bootstrap: "not-yet",
            node: "not-yet",
          });
        measured(`${deleted} drained and held at the pre-terminate hook in its details`);

        const stages = await readStages(view);
        const drainStart = jsonpath(["get", MACHINE, deleted], "{.status.deletion.nodeDrainStartTime}");

        const drainText = stages.find((stage) => stage.id === "drain")?.text ?? "";
        const drainShown = INSTANT.exec(drainText)?.[0];

        expect(drainStart, "status.deletion.nodeDrainStartTime, read through the scripts").not.toBe("");
        expect(drainText, "the stage of the drain").toMatch(/^Drain ?done, started \d{4}-\d{2}-\d{2}T/);
        // The same instant as the status holds, whatever the time zone in which the view writes it.
        expect(
          drainShown === undefined ? Number.NaN : Date.parse(drainShown),
          `the start of the drain in its stage, "${drainText}", against status.deletion.nodeDrainStartTime, ${drainStart}`,
        ).toBe(Date.parse(drainStart));
        expect(
          stages.find((stage) => stage.id === "pre-terminate")?.text,
          "the stage of the pre-terminate hooks",
        ).toMatch(/WaitingForPreTerminateHook, in progress since /);

        // Gone: the controllers delete its infrastructure machine, its bootstrap object and its Node, and the details
        // say that the Machine is not there any more.
        annotate(deleted, { [PRE_TERMINATE_HOOK]: null });
        await expect
          .poll(
            async () => ({
              there: exists(deleted),
              said: await view.getByTestId("capi-details-gone").isVisible(),
            }),
            { timeout: GONE_MILLISECONDS, interval: 2000 },
          )
          .toEqual({ there: false, said: true });
        measured(`${deleted} gone, which its details say,`);
        pending.delete(`the hooks of ${deleted}`);

        // The replacement listed and Running, and the Cluster and its MachineDeployment as they were: what is not so
        // yet, empty once it is.
        await expect
          .poll(
            async () => {
              const now = workers().filter((worker) => worker.name !== deleted);
              const rows = (await listed()).map((row) => row.name);
              const problems = [
                ...(now.length === running.length
                  ? []
                  : [`the MachineDeployment has ${now.length} workers besides ${deleted}, not ${running.length}`]),
                ...now
                  .filter((worker) => worker.deleting || worker.phase !== "Running")
                  .map((worker) => `${worker.name} is ${worker.deleting ? "deleting" : worker.phase || "of no phase"}`),
                ...now
                  .filter((worker) => !rows.includes(worker.name))
                  .map((worker) => `the list does not show ${worker.name}`),
                ...(rows.includes(deleted) ? [`the list still shows ${deleted}`] : []),
              ];
              const after = reported();

              return after === before ? problems : [...problems, `the Cluster reports ${after}, and ${before} before`];
            },
            { timeout: Math.max(sentAt + REPLACEMENT_MILLISECONDS - Date.now(), 1000), interval: 5000 },
          )
          .toEqual([]);
        measured(`the replacement of ${deleted} Running and listed, and ${MD} as before,`);
        settled = true;
        network.end();

        // The view after the window, when no error is left out any more: the list shows the replacement, and its details
        // open on it.
        const replacements = workers()
          .map((worker) => worker.name)
          .filter((name) => !running.some((worker) => worker.name === name));

        expect(replacements, `the workers of the MachineDeployment of ${MD} that were not there before`).toHaveLength(
          1,
        );

        const [replacement] = replacements;

        replacedBy = replacement;
        expect(
          (await listed()).map((row) => row.name),
          "the Machines of the list after the window",
        ).toContain(replacement);
        await detailsView(replacement);
        expect(await opened().session.errors()).toEqual([]);
      } finally {
        // The hooks removed if the Machine is still there, also when a check failed, so that the controllers end its
        // deletion; the end of the session tries again when this fails.
        let hooksRemoved = false;

        try {
          removeHooks();
          pending.delete(`the hooks of ${deleted}`);
          hooksRemoved = true;
        } catch (error) {
          console.error(
            `The hooks of ${deleted} could not be removed at the end of the case, which the end of the session tries again: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        // A check failed after the deletion was sent: the controllers still replace the worker, which changes the
        // network of the machine and scales the Cluster up. The case waits, with its window open, within what is left of
        // the ten minutes from the deletion, until the workers are Running and the Cluster reports what it reported
        // before, so that nothing that runs after this case meets the deletion; it says what it found, and the failure
        // of the check stays the failure of the case.
        if (deletedAt !== undefined && !settled && hooksRemoved) {
          const sentAt = deletedAt;
          let last: string[] = ["never read"];

          try {
            await expect
              .poll(
                () => {
                  last = unsettled();
                  return last;
                },
                { timeout: Math.max(sentAt + REPLACEMENT_MILLISECONDS - Date.now(), 1000), interval: 5000 },
              )
              .toEqual([]);
            console.log(
              `measured: after a failed check, the workers of ${MD} Running and the Cluster as before ${((Date.now() - sentAt) / 1000).toFixed(1)} s after the deletion`,
            );
          } catch {
            console.error(
              `After a failed check, ${MD} was not as before the deletion within ${REPLACEMENT_MILLISECONDS / 1000} s of it: ${last.join("; ")}`,
            );
          }
        }
        // The window ended, also when a check failed, and how many watches it left out, none where the network of the
        // machine did not change.
        if (network) {
          network.end();
          console.log(
            `measured: ${network.leftOut()} watches of the frame that a change of the network of the machine aborted, left out of the errors from the deletion to the replacement`,
          );
        }
      }
    },
    15 * 60 * 1000,
  );

  it(
    "shows the event SuccessfulCreate of that replacement, from machineset-controller, in the details of the node of its MachineSet in the tree of freelens-capi-md (3; SPEC-0017, With the real project, P2, P4)",
    async () => {
      if (replacedBy === undefined) {
        throw new Error(
          "The case of the deletion read no replacement of the worker, so no event of it can be expected",
        );
      }

      const { session, frame } = opened();
      const replacement = replacedBy;
      const machineSets = linesOf(
        jsonpath(
          ["get", MACHINE, replacement],
          '{range .metadata.ownerReferences[?(@.kind=="MachineSet")]}{.name}{"\\n"}{end}',
        ),
      ).map(([name]) => name);

      expect(machineSets, `the MachineSets that own ${replacement}`).toHaveLength(1);

      const [machineSet] = machineSets;
      // TEST_PLANT_REPLACEMENT_EVENT: the name of a Machine that nothing created.
      const created = process.env.TEST_PLANT_REPLACEMENT_EVENT ? `${replacement}-planted` : replacement;

      await navigateTreeAnew(frame, treeAddress(NAMESPACE, MD, `cluster.x-k8s.io/MachineSet/${machineSet}`));

      const drawer = treeDetailsOf(frame);

      await until(
        `the details of the node of the MachineSet ${machineSet} in the tree of ${MD}`,
        async () => (await titleOf(drawer)) === `MachineSet: ${machineSet}`,
      );
      // The event of the message of the project (cluster-api:core/reconcilers/machineset/machineset_controller.go:1024),
      // whose type is Normal, which the row does not say, and whose source holds the host of the controller, when it
      // wrote one, after its name.
      await expect
        .poll(
          async () => {
            const { rows, more } = await readEventsSection(drawer);

            // Past the newest events the section draws the others with its button alone.
            if (more?.expanded === "false") await drawer.getByTestId(EVENTS_IDS.more).click();
            return rows
              .filter((row) => row.message === `Created Machine "${created}"`)
              .map((row) => ({ type: row.type, reason: row.reason, source: row.source.split(" ")[0] }));
          },
          { timeout: 60 * 1000, interval: 1000 },
        )
        .toEqual([{ type: null, reason: "SuccessfulCreate", source: "machineset-controller" }]);
      expect(await session.errors()).toEqual([]);
    },
    3 * 60 * 1000,
  );

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, a label on the control plane Machine of freelens-capi-md, which the check of 4 sees",
    async () => {
      const names = linesOf(
        jsonpath(
          ["get", MACHINE, "--selector", `${CLUSTER_NAME_LABEL}=${MD},${CONTROL_PLANE_LABEL}`],
          '{range .items[*]}{.metadata.name}{"\\n"}{end}',
        ),
      ).map(([each]) => each);

      expect(names.length, `the control plane Machines of ${MD}`).toBeGreaterThan(0);

      const [name] = names;

      pending.set(`the planted label of ${name}`, () => {
        real.kubectl([
          ...["patch", MACHINE, name, "--namespace", NAMESPACE, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name, label }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "Machine" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the Machines at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
        },
        { namespace: NAMESPACE, name, label: PLANTED_LABEL },
      );
    },
  );

  it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (4; Safety)", () => {
    const requests = recorder?.requests() ?? [];
    const writes = writesOfAnyGroup(requests);

    console.log(`the check of Safety read ${requests.length} requests`);
    expect(requests.length, "the requests recorded from the start of the session").toBeGreaterThan(0);
    expect(writes.length === 0 ? "" : `The frames sent requests other than a GET:\n${requestLines(writes)}`).toBe("");
  });
});

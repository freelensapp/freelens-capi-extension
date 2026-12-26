/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The upgrade of a workload cluster of the real project that a reviewer follows in the Topology section of its details
// (SPEC-0012, "Manual verification"): a cluster of its own, made as the capture of `upgrading` makes its own, at
// `workloadKubernetesUpgradeFrom` of the pins, asked for `workloadKubernetesVersion`, with the annotation `defer-upgrade`
// set on the entry of its MachineDeployment and removed when asked to, and deleted at its end. The functions take the
// project that `commands.mts` gives them, whose every request checks the target first, so that a test gives its own.

import { ensure } from "./checks.mts";
import { healthyWorkload, patchCluster } from "./states.mts";

import type { RealProject } from "./states.mts";

/** The namespace of the workload cluster of the command, and its name, as those of a capture are one. */
export const UPGRADE_NAMESPACE = "freelens-capi-upgrade";

/** The annotation of an entry of the workers that keeps it at its version (SPEC-0012, fact 12). */
export const DEFER_UPGRADE = "topology.cluster.x-k8s.io/defer-upgrade";

/** The steps of the command, in the order in which a review takes them. */
export const UPGRADE_STEPS = ["start", "defer", "ask", "resume", "end"] as const;

export type UpgradeStep = (typeof UPGRADE_STEPS)[number];

/** The step of the arguments after the command, one of `UPGRADE_STEPS` and nothing else. */
export function upgradeStepOf(argv: readonly string[]): UpgradeStep {
  const step = UPGRADE_STEPS.find((each) => each === argv[0]);

  if (step === undefined || argv.length !== 1) {
    throw new Error(`Usage: pnpm e2e:upgrade <${UPGRADE_STEPS.join("|")}>`);
  }
  return step;
}

// The Cluster at the version that the extension reads.
const CLUSTER = "clusters.v1beta2.cluster.x-k8s.io";

// The path of the MachineDeployments of the topology of a Cluster, whose one entry the command holds.
const ENTRY = "/spec/topology/workers/machineDeployments/0";

// An entry of the MachineDeployments of a topology, as far as the command reads it.
interface WorkersEntry {
  readonly name?: string;
  readonly metadata?: { readonly annotations?: Readonly<Record<string, string>> };
}

interface TopologyCluster {
  readonly spec?: {
    readonly topology?: {
      readonly version?: string;
      readonly workers?: { readonly machineDeployments?: readonly WorkersEntry[] };
    };
  };
}

// The workload cluster of the command as the real project has it, or the step that makes it when there is none.
function upgradeCluster(project: RealProject): TopologyCluster {
  const printed = project.kubectl([
    ...["get", CLUSTER, UPGRADE_NAMESPACE, "--namespace", UPGRADE_NAMESPACE],
    ...["--ignore-not-found", "--output", "json"],
  ]);

  ensure(printed.trim(), `There is no workload cluster ${UPGRADE_NAMESPACE}: run pnpm e2e:upgrade start first`);
  return JSON.parse(printed) as TopologyCluster;
}

/** Makes the workload cluster at the version to upgrade from and waits until it is healthy; refuses one that is there. */
export async function startUpgrade(project: RealProject): Promise<void> {
  const there = project.kubectl(["get", "namespace", UPGRADE_NAMESPACE, "--ignore-not-found", "--output", "name"]);

  ensure(
    !there.trim(),
    `The namespace ${UPGRADE_NAMESPACE} is there already: go on with its workload cluster, or run pnpm e2e:upgrade end first`,
  );
  project.log(`${UPGRADE_NAMESPACE}: making a workload cluster at ${project.upgradeFromKubernetesVersion}`);
  // As the capture of `upgrading` makes its own (`FIXTURE_STATES`).
  await healthyWorkload(project, UPGRADE_NAMESPACE, {
    flavor: "development",
    controlPlane: 1,
    workers: 1,
    kindnet: true,
    kubernetesVersion: project.upgradeFromKubernetesVersion,
  });
  project.log(
    `${UPGRADE_NAMESPACE}: healthy. Hold its MachineDeployment with pnpm e2e:upgrade defer, or ask the upgrade with pnpm e2e:upgrade ask`,
  );
}

/**
 * Sets the annotation `defer-upgrade` on the one entry of the MachineDeployments of the topology, or removes it. It reads
 * the entry first, keeps every annotation that is not its own, and refuses a topology with another number of entries. The
 * controller reads whether the entry has the annotation, never its value (SPEC-0012, fact 12).
 */
export function deferUpgrade(project: RealProject, deferred: boolean): void {
  const entries = upgradeCluster(project).spec?.topology?.workers?.machineDeployments ?? [];
  const [entry] = entries;

  ensure(
    entries.length === 1 && entry?.name,
    `The topology of ${UPGRADE_NAMESPACE} has ${entries.length} entries of MachineDeployments, not the one that the command makes`,
  );

  const annotations = entry.metadata?.annotations;
  const held = annotations !== undefined && DEFER_UPGRADE in annotations;

  ensure(
    held !== deferred,
    deferred
      ? `The entry ${entry.name} has the annotation ${DEFER_UPGRADE} already`
      : `The entry ${entry.name} has no annotation ${DEFER_UPGRADE}`,
  );

  // The keys of a JSON pointer write a slash as `~1`.
  const key = DEFER_UPGRADE.replaceAll("~", "~0").replaceAll("/", "~1");
  const alone = annotations !== undefined && Object.keys(annotations).length === 1;
  const metadataAlone = entry.metadata !== undefined && Object.keys(entry.metadata).length === 1;
  const change = deferred
    ? entry.metadata === undefined
      ? { op: "add", path: `${ENTRY}/metadata`, value: { annotations: { [DEFER_UPGRADE]: "" } } }
      : annotations === undefined
        ? { op: "add", path: `${ENTRY}/metadata/annotations`, value: { [DEFER_UPGRADE]: "" } }
        : { op: "add", path: `${ENTRY}/metadata/annotations/${key}`, value: "" }
    : // What the annotation alone filled goes with it, so that the entry is as `start` made it.
      {
        op: "remove",
        path: !alone
          ? `${ENTRY}/metadata/annotations/${key}`
          : metadataAlone
            ? `${ENTRY}/metadata`
            : `${ENTRY}/metadata/annotations`,
      };

  // The entry that was read, or the API server refuses the whole patch.
  patchCluster(project, UPGRADE_NAMESPACE, "json", [{ op: "test", path: `${ENTRY}/name`, value: entry.name }, change]);
  project.log(
    deferred
      ? `${UPGRADE_NAMESPACE}: the entry ${entry.name} defers its upgrade. Ask it with pnpm e2e:upgrade ask`
      : `${UPGRADE_NAMESPACE}: the entry ${entry.name} takes its upgrade`,
  );
}

/** Asks the upgrade: the version of the topology moves to the one of the workload clusters. */
export function askUpgrade(project: RealProject): void {
  const asked = upgradeCluster(project).spec?.topology?.version;

  ensure(
    asked === project.upgradeFromKubernetesVersion,
    `The topology of ${UPGRADE_NAMESPACE} asks for ${asked ?? "no version"}, not for ${project.upgradeFromKubernetesVersion}, from which the command upgrades`,
  );
  patchCluster(project, UPGRADE_NAMESPACE, "merge", { spec: { topology: { version: project.kubernetesVersion } } });
  project.log(
    `${UPGRADE_NAMESPACE}: asked to upgrade from ${asked} to ${project.kubernetesVersion}. Follow it in the section Topology of its details, then run pnpm e2e:upgrade end`,
  );
}

/**
 * Takes a step on the project that `open` gives after its checks of the environment and of the target, so that no
 * step reads or writes on a target that they refuse. `remove` deletes the workload cluster and its namespace, as after a capture.
 */
export async function takeUpgradeStep(
  step: UpgradeStep,
  open: () => Promise<RealProject>,
  remove: (project: RealProject, namespace: string) => Promise<void>,
): Promise<void> {
  const project = await open();

  switch (step) {
    case "start":
      return startUpgrade(project);
    case "defer":
      return deferUpgrade(project, true);
    case "ask":
      return askUpgrade(project);
    case "resume":
      return deferUpgrade(project, false);
    case "end":
      await remove(project, UPGRADE_NAMESPACE);
      project.log(`${UPGRADE_NAMESPACE}: removed`);
  }
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions expect of the MachineDeployments and of the MachineSets of the fixtures (SPEC-0009, "Tests"), written
// by hand from the files of the sets and from the rules of SPEC-0003 and of SPEC-0009, no function of the views computing
// it: the row of every object of the two kinds, which the unit cases of the cells read too, the words of the details that
// the session opens, and why the Machines of some are not up to date. The versions of Kubernetes alone are read from
// those files (`versionOf`), so that a capture of the sets at another one changes nothing here. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { readFileSync } from "node:fs";
import * as path from "node:path";
import { FIXTURES_FOLDER } from "../../e2e/scripts/fixtures.mts";
import { parseDocuments } from "../../e2e/scripts/yaml.mts";
import { TREE_CLUSTERS } from "./tree-expectations";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

const repository = path.resolve(import.meta.dirname, "..", "..");
const filesRead = new Map<string, KubeObject[]>();

// The object of a kind and of a name of a state, from the file of its kind alone: the unit cases that read these rows
// read the whole sets by themselves, and a set takes long to parse.
function fixtureOf(state: string, kind: string, name: string): KubeObject {
  const file = path.join(repository, FIXTURES_FOLDER, state, `${kind.toLowerCase()}.yaml`);
  const objects = filesRead.get(file) ?? (parseDocuments(readFileSync(file, "utf8")) as unknown as KubeObject[]);

  filesRead.set(file, objects);

  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`No ${kind} ${name} in the fixtures of ${state}`);
  return found;
}

// The version of Kubernetes that an object of the fixtures asks for, from its file: that of its template, for a
// MachineDeployment or a MachineSet, or its own, for a KubeadmControlPlane.
function versionOf(state: string, kind: string, name: string): string {
  const { template, version = template?.spec?.version } = fixtureOf(state, kind, name).spec as {
    readonly version?: string;
    readonly template?: { readonly spec?: { readonly version?: string } };
  };

  if (version === undefined) throw new Error(`The ${kind} ${name} of ${state} asks for no version`);
  return version;
}

/** Who sets the replicas of a MachineDeployment that a topology manages (P8). */
export const SET_BY_TOPOLOGY = "set by the topology of its Cluster";

/** The MachineDeployment of a MachineSet that none controls (P4). */
export const STAND_ALONE = "Stand-alone";

/** The message of the `Available` of a MachineDeployment whose available Machines are not enough. */
export const shortOf = (available: number, required: number): string =>
  `${available} available replicas, at least ${required} required (spec.strategy.rollout.maxUnavailable is 0, spec.replicas is ${required})`;

/** The Status of a MachineSet, from its replicas. */
export const availableOf = (available: number | "N/A", replicas: number): string =>
  `${available} of ${replicas} Machines available`;

/**
 * A row of the list of the MachineDeployments: its state, the end of its name after the name of its Cluster
 * (`TREE_CLUSTERS`) and a hyphen, and its cells; `health` holds "stale" after the word for one that no controller refreshes, and
 * "N/A" for a deleting object.
 */
export type MachineDeploymentExpectation = readonly [
  state: string,
  name: string,
  replicas: string,
  upToDate: string,
  version: string,
  setBy: string | undefined,
  health: string,
  activities: string,
  status: string,
];

/** A row of the list of the MachineSets, as `MachineDeploymentExpectation`. */
export type MachineSetExpectation = readonly [
  state: string,
  name: string,
  machineDeployment: string,
  revision: string,
  replicas: string,
  version: string,
  health: string,
  activities: string,
  status: string,
];

// The rows as they are written below, without the cell Version.
type WrittenMachineDeployment = readonly [
  state: string,
  name: string,
  replicas: string,
  upToDate: string,
  setBy: string | undefined,
  health: string,
  activities: string,
  status: string,
];
type WrittenMachineSet = readonly [
  state: string,
  name: string,
  machineDeployment: string,
  revision: string,
  replicas: string,
  health: string,
  activities: string,
  status: string,
];

// The one MachineDeployment of the fixtures whose Machines report versions beside the one that it asks for, which its
// cell Version says.
const REPORTS_ANOTHER = "topology-states/md-0-rz8kw";

// The cell Version of a MachineDeployment: the version that it asks for, and for that one those that its status counts.
function deploymentVersionCell(state: string, end: string): string {
  const name = `${TREE_CLUSTERS[state]}-${end}`;
  const wanted = versionOf(state, "MachineDeployment", name);

  if (`${state}/${end}` !== REPORTS_ANOTHER) return wanted;

  const { versions = [] } = fixtureOf(state, "MachineDeployment", name).status as {
    readonly versions?: readonly { readonly version: string }[];
  };

  return `wanted ${wanted}, reported ${versions.map(({ version }) => version).join(", ")}`;
}

/**
 * The cells of every MachineDeployment of the fixtures, written by hand: the counters, the version and who sets the
 * replicas from the files of its set, the health, stale and the activities from the marks that SPEC-0003 gives it ("The
 * fixtures of SPEC-0002 give these results") and that the session of the tree expects, and the text of its Available.
 */
export const MACHINE_DEPLOYMENT_ROWS: readonly MachineDeploymentExpectation[] = (
  [
    ["bootstrap-content", "md-0", "0/1", "1/1", undefined, "Unhealthy", "Provisioning", shortOf(0, 1)],
    ["deleting", "md-0-8dcql", "0/2", "1/2", SET_BY_TOPOLOGY, "N/A", "Deleting", "Deletion in progress"],
    ["healthy", "md-0-m9x7h", "2/2", "2/2", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["kamaji-healthy", "md-0", "1/1", "1/1", undefined, "Healthy", "Idle", "Available"],
    ["kamaji-not-ready", "md-0", "0/1", "1/1", undefined, "Unhealthy stale", "Provisioning", shortOf(0, 1)],
    ["kamaji-paused", "md-0", "1/1", "1/1", undefined, "Healthy stale", "Paused", "Available"],
    ["kamaji-scaling", "md-0", "1/1", "1/1", undefined, "Healthy", "Idle", "Available"],
    ["kamaji-sleeping", "md-0", "0/1", "1/1", undefined, "Unhealthy stale", "Provisioning", shortOf(0, 1)],
    ["kamaji-upgrading", "md-0", "1/1", "1/1", undefined, "Healthy", "Idle", "Available"],
    ["kamaji-version-refused", "md-0", "1/1", "1/1", undefined, "Healthy", "Idle", "Available"],
    [
      "machine-states",
      "md-0-h6t4w",
      "1/2",
      "2/2",
      SET_BY_TOPOLOGY,
      "Unhealthy",
      "Provisioning, Rolling out, Scaling down",
      shortOf(1, 2),
    ],
    ["machine-without-node", "md-0-glbqj", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["no-status", "md-0", "N/A/2", "N/A/2", undefined, "Unknown", "Unknown", "N/A"],
    ["paused", "md-0-vzf8f", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy stale", "Paused", "Available"],
    ["provisioning", "md-0-5cs96", "0/1", "1/1", SET_BY_TOPOLOGY, "Unhealthy", "Provisioning", shortOf(0, 1)],
    [
      "remediation",
      "md-0-qrjs5",
      "0/2",
      "2/2",
      SET_BY_TOPOLOGY,
      "Unhealthy",
      "Provisioning, Remediating, Replacing",
      shortOf(0, 2),
    ],
    [
      "rolling-out",
      "md-0-t96dp",
      "2/2",
      "1/2",
      SET_BY_TOPOLOGY,
      "Degraded",
      "Provisioning, Rolling out, Scaling down",
      "Available",
    ],
    ["rollout-states", "on-delete", "2/2", "0/2", undefined, "Healthy", "Idle", "Available"],
    ["rollout-states", "paused", "1/1", "0/1", undefined, "Healthy", "Rollout paused", "Available"],
    ["rollout-states", "percentages", "2/2", "2/2", undefined, "Healthy", "Idle", "Available"],
    ["scaling-down", "md-0-97cl7", "1/1", "2/1", SET_BY_TOPOLOGY, "Degraded", "Scaling down", "Available"],
    ["scaling-up", "md-0-474jl", "1/2", "2/2", SET_BY_TOPOLOGY, "Unhealthy", "Provisioning", shortOf(1, 2)],
    [
      "scaling-up-held",
      "md-0-fn7vm",
      "1/2",
      "1/2",
      "not set by the topology",
      "Unhealthy",
      "Scaling up",
      shortOf(1, 2),
    ],
    ["topology-deferred", "md-0-t5lqx", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-deferred", "md-1-h4dxw", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-deferred", "md-2-r9gpz", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-failed", "md-0-8f9bq", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-hook-blocked", "md-0-5z68p", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-pending", "md-0-j8xwd", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-pending", "md-1-q2lpv", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-pending", "md-2-v5nqr", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-pending", "md-3-d9krs", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-pending", "md-4-t4zdj", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["topology-shared-class", "md-0-p7cvg", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    [
      "topology-states",
      "md-0-rz8kw",
      "1/1",
      "1/1",
      SET_BY_TOPOLOGY,
      "Degraded",
      "Provisioning, Rolling out, Scaling down",
      "Available",
    ],
    ["topology-states", "md-1-jd5hr", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["upgrading", "md-0-82krw", "1/1", "1/1", SET_BY_TOPOLOGY, "Healthy", "Idle", "Available"],
    ["without-topology", "md-0", "2/2", "2/2", undefined, "Healthy", "Idle", "Available"],
  ] as const satisfies readonly WrittenMachineDeployment[]
).map(([state, name, replicas, upToDate, ...rest]) => [
  state,
  name,
  replicas,
  upToDate,
  deploymentVersionCell(state, name),
  ...rest,
]);

/**
 * The cells of every MachineSet of the fixtures, written by hand: the MachineDeployment, the revision, the counters and
 * the version from the files of its set, the health, stale and the activities from the rules of SPEC-0003 on the
 * conditions of the MachineSet and of its Machines, and the Status from its replicas. A MachineSet of an `OnDelete`
 * whose Machines wait for a new one reads Idle: it is no activity of its own (SPEC-0003, P4).
 */
export const MACHINE_SET_ROWS: readonly MachineSetExpectation[] = (
  [
    ["bootstrap-content", "md-0-x6v2r", "md-0", "1 Current", "0/1", "Unhealthy", "Provisioning", availableOf(0, 1)],
    ["deleting", "md-0-8dcql-vp49h", "md-0-8dcql", "1 Current", "0/2", "N/A", "Deleting", "N/A"],
    [
      "health-check-states",
      "workers",
      STAND_ALONE,
      "N/A",
      "5/11",
      "Unhealthy",
      "Provisioning, Remediating, Replacing",
      availableOf(5, 11),
    ],
    ["healthy", "md-0-m9x7h-m5gtb", "md-0-m9x7h", "1 Current", "2/2", "Healthy", "Idle", availableOf(2, 2)],
    ["kamaji-healthy", "md-0-7gpjd", "md-0", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    [
      "kamaji-not-ready",
      "md-0-jnlth",
      "md-0",
      "1 Current",
      "0/1",
      "Unhealthy stale",
      "Provisioning",
      availableOf(0, 1),
    ],
    ["kamaji-paused", "md-0-tdm64", "md-0", "1 Current", "1/1", "Healthy stale", "Paused", availableOf(1, 1)],
    ["kamaji-scaling", "md-0-4lkln", "md-0", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["kamaji-sleeping", "md-0-w82mz", "md-0", "1 Current", "0/1", "Unhealthy stale", "Provisioning", availableOf(0, 1)],
    ["kamaji-upgrading", "md-0-s75j7", "md-0", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["kamaji-version-refused", "md-0-nmk5k", "md-0", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    [
      "machine-states",
      "md-0-h6t4w-n8vkb",
      "md-0-h6t4w",
      "1 Current",
      "1/2",
      "Unhealthy",
      "Provisioning, Scaling down",
      availableOf(1, 2),
    ],
    [
      "machine-without-node",
      "md-0-glbqj-j9nhm",
      "md-0-glbqj",
      "1 Current",
      "1/1",
      "Healthy",
      "Idle",
      availableOf(1, 1),
    ],
    ["machine-without-node", "without-node", STAND_ALONE, "N/A", "0/1", "Unhealthy", "Provisioning", availableOf(0, 1)],
    ["no-status", "set", STAND_ALONE, "N/A", "N/A/1", "Unknown", "Unknown", availableOf("N/A", 1)],
    ["paused", "md-0-vzf8f-62l5g", "md-0-vzf8f", "1 Current", "1/1", "Healthy stale", "Paused", availableOf(1, 1)],
    [
      "provisioning",
      "md-0-5cs96-hbvpm",
      "md-0-5cs96",
      "1 Current",
      "0/1",
      "Unhealthy",
      "Provisioning",
      availableOf(0, 1),
    ],
    [
      "remediation",
      "md-0-qrjs5-t4crs",
      "md-0-qrjs5",
      "1 Current",
      "0/2",
      "Unhealthy",
      "Provisioning, Remediating, Replacing",
      availableOf(0, 2),
    ],
    [
      "rolling-out",
      "md-0-t96dp-k525t",
      "md-0-t96dp",
      "2 Current",
      "0/1",
      "Unhealthy",
      "Provisioning",
      availableOf(0, 1),
    ],
    ["rolling-out", "md-0-t96dp-xkg62", "md-0-t96dp", "1 Old", "2/2", "Healthy", "Idle", availableOf(2, 2)],
    ["rollout-states", "on-delete-9tgkt", "on-delete", "2 Current", "0/0", "Healthy", "Idle", availableOf(0, 0)],
    ["rollout-states", "on-delete-wrd8d", "on-delete", "1 Old", "2/2", "Healthy", "Idle", availableOf(2, 2)],
    ["rollout-states", "paused-jvgt4", "paused", "1 Old", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["rollout-states", "percentages-6zn7d", "percentages", "1 Current", "2/2", "Healthy", "Idle", availableOf(2, 2)],
    [
      "scaling-down",
      "md-0-97cl7-8p6v4",
      "md-0-97cl7",
      "1 Current",
      "1/1",
      "Degraded",
      "Scaling down",
      availableOf(1, 1),
    ],
    [
      "scaling-up",
      "md-0-474jl-xnzdc",
      "md-0-474jl",
      "1 Current",
      "1/2",
      "Unhealthy",
      "Provisioning",
      availableOf(1, 2),
    ],
    [
      "scaling-up-held",
      "md-0-fn7vm-v7kvn",
      "md-0-fn7vm",
      "1 Current",
      "1/2",
      "Unhealthy",
      "Scaling up",
      availableOf(1, 2),
    ],
    ["topology-deferred", "md-0-t5lqx-gw8nd", "md-0-t5lqx", "2 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["topology-deferred", "md-1-h4dxw-z6rqk", "md-1-h4dxw", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["topology-deferred", "md-2-r9gpz-l7csb", "md-2-r9gpz", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["topology-failed", "md-0-8f9bq-p6hf4", "md-0-8f9bq", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    [
      "topology-hook-blocked",
      "md-0-5z68p-lg7kt",
      "md-0-5z68p",
      "1 Current",
      "1/1",
      "Healthy",
      "Idle",
      availableOf(1, 1),
    ],
    ["topology-pending", "md-0-j8xwd-r5vcl", "md-0-j8xwd", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["topology-pending", "md-1-q2lpv-n7dbj", "md-1-q2lpv", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["topology-pending", "md-2-v5nqr-m8jxc", "md-2-v5nqr", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["topology-pending", "md-3-d9krs-h5qgt", "md-3-d9krs", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["topology-pending", "md-4-t4zdj-k9lhb", "md-4-t4zdj", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    [
      "topology-shared-class",
      "md-0-p7cvg-d9qtx",
      "md-0-p7cvg",
      "1 Current",
      "1/1",
      "Healthy",
      "Idle",
      availableOf(1, 1),
    ],
    ["topology-states", "md-0-rz8kw-5xcjq", "md-0-rz8kw", "1 Old", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    [
      "topology-states",
      "md-0-rz8kw-tv2md",
      "md-0-rz8kw",
      "2 Current",
      "0/1",
      "Unhealthy",
      "Provisioning",
      availableOf(0, 1),
    ],
    ["topology-states", "md-1-jd5hr-c8wtn", "md-1-jd5hr", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["upgrading", "md-0-82krw-g5cdv", "md-0-82krw", "1 Current", "1/1", "Healthy", "Idle", availableOf(1, 1)],
    ["without-topology", "md-0-rpwxk", "md-0", "1 Current", "2/2", "Healthy", "Idle", availableOf(2, 2)],
  ] as const satisfies readonly WrittenMachineSet[]
).map(([state, name, machineDeployment, revision, replicas, ...rest]) => [
  state,
  name,
  machineDeployment,
  revision,
  replicas,
  versionOf(state, "MachineSet", `${TREE_CLUSTERS[state]}-${name}`),
  ...rest,
]);

/**
 * What a session expects of the details of a MachineDeployment or of a MachineSet: the words of a row or of an element, by
 * its test id, as `readValues` of `machine-deployments-page.ts` reads them; a row that the details leave out has none.
 */
export interface ExpectedReplicaDetails {
  readonly state: string;
  // The end of the name, as in the rows.
  readonly name: string;
  // The value of each row, without its name, or the whole text of each element, by its test id.
  readonly texts: Readonly<Record<string, string>>;
  // The rows of the table of the MachineSets of the Rollout, the highest revision first, for a MachineDeployment (P9).
  readonly sets?: readonly ExpectedRolloutSet[];
}

/** A row of the table of the MachineSets of the section Rollout (P9). */
export interface ExpectedRolloutSet {
  readonly revision: string;
  readonly name: string;
  readonly replicas: string;
  readonly version: string;
  readonly activities: string;
  readonly condition: string;
  readonly machines: string;
}

const TOPOLOGY = "md-0, managed by the topology of its Cluster";
const NO_TOPOLOGY = "Not managed by a topology";
const NO_BOUND = "No bound";
const CURRENT_REMEDIATES = "Only the current MachineSet remediates.";
// The numbers that every rollout of the fixtures has but those of the set of P14.
const SURGE = "max surge 1, max unavailable 0";

function machinesOf(count: number): string {
  return `${count} ${count === 1 ? "Machine" : "Machines"}`;
}

function noMachinePast(count: number): string {
  return `no Machine created past ${count} during a rollout`;
}

// The counters of the status of an object, with the replicas asked before them.
type Counters = readonly [desired: number, current: number, ready: number, available: number, upToDate: number];

function counterTexts(testIds: string, counters: Counters): Record<string, string> {
  return Object.fromEntries(
    ["desired", "current", "ready", "available", "up-to-date"].map((counter, index) => [
      `${testIds}-counter-${counter}-value`,
      machinesOf(counters[index]),
    ]),
  );
}

// The rows that every MachineDeployment of the session has, from its state, the end of its name, its counters, the
// Machines counted by their health and what is after its place, and those that it alone has, by the end of their test
// ids.
function deploymentTexts(
  state: string,
  end: string,
  topology: string,
  counters: Counters,
  machines: string,
  own: Readonly<Record<string, string>>,
): Record<string, string> {
  const cluster = TREE_CLUSTERS[state];
  const version = versionOf(state, "MachineDeployment", `${cluster}-${end}`);

  return {
    "capi-machine-deployment-place-cluster": cluster,
    "capi-machine-deployment-place-topology": topology,
    ...counterTexts("capi-machine-deployment", counters),
    "capi-machine-deployment-version-wanted": version,
    "capi-machine-deployment-version-reported": `${version}: ${machinesOf(counters[1])}`,
    "capi-machine-deployment-machine-counts": machines,
    "capi-machine-deployment-strategy-type": "RollingUpdate",
    // The row that is always there, without its button (SPEC-0019, "Where the actions are").
    "capi-machine-deployment-rollouts-value": "not paused",
    "capi-machine-deployment-remediation": `${NO_BOUND} ${CURRENT_REMEDIATES}`,
    ...Object.fromEntries(Object.entries(own).map(([end, text]) => [`capi-machine-deployment-${end}`, text])),
  };
}

// A row of the table of the MachineSets of the MachineDeployment of a state.
function rolloutSet(
  state: string,
  revision: string,
  name: string,
  replicas: string,
  activities: string,
  condition: string,
  machines: string,
): ExpectedRolloutSet {
  return { revision, name, replicas, version: versionOf(state, "MachineSet", name), activities, condition, machines };
}

// The versions that the message of the preflight checks of `scaling-up-held` names: that of its MachineSet and that of
// the control plane, whose upgrade holds it.
const HELD_VERSION = versionOf("scaling-up-held", "MachineSet", "freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn");
const HOLDING_VERSION = versionOf("scaling-up-held", "KubeadmControlPlane", "freelens-capi-scaling-up-held-jr7rd");

/**
 * The details of the MachineDeployments that the session opens (SPEC-0009, "In Freelens"), by the files of their sets: the
 * counters, the version, the strategy, the bound and the autoscaler from the MachineDeployment, the revisions and the most
 * Machines of a rollout from the annotations of its MachineSets, and the health of the Machines from the rules of
 * SPEC-0003. The three of `rollout-states` are those of P14.
 */
export const EXPECTED_MACHINE_DEPLOYMENT_DETAILS: readonly ExpectedReplicaDetails[] = [
  {
    state: "healthy",
    name: "md-0-m9x7h",
    texts: deploymentTexts("healthy", "md-0-m9x7h", TOPOLOGY, [2, 2, 2, 2, 2], "2 Machines: 2 Healthy", {
      "set-by": SET_BY_TOPOLOGY,
      "strategy-words": `${SURGE}, ${noMachinePast(3)}`,
      revision: "1",
    }),
    sets: [
      rolloutSet(
        "healthy",
        "1 Current",
        "freelens-capi-healthy-md-0-m9x7h-m5gtb",
        "2/2",
        "Idle",
        "Healthy",
        "2 Machines: 2 Healthy",
      ),
    ],
  },
  {
    state: "rolling-out",
    name: "md-0-t96dp",
    texts: deploymentTexts(
      "rolling-out",
      "md-0-t96dp",
      TOPOLOGY,
      [2, 3, 2, 2, 1],
      "3 Machines: 1 Unhealthy, 2 Healthy",
      { "set-by": SET_BY_TOPOLOGY, "strategy-words": `${SURGE}, ${noMachinePast(3)}`, revision: "2" },
    ),
    sets: [
      rolloutSet(
        "rolling-out",
        "2 Current",
        "freelens-capi-rolling-out-md-0-t96dp-k525t",
        "0/1",
        "Provisioning",
        "Unhealthy",
        "1 Machine: 1 Unhealthy",
      ),
      rolloutSet(
        "rolling-out",
        "1 Old",
        "freelens-capi-rolling-out-md-0-t96dp-xkg62",
        "2/2",
        "Idle",
        "Healthy",
        "2 Machines: 2 Healthy",
      ),
    ],
  },
  {
    state: "scaling-up-held",
    name: "md-0-fn7vm",
    texts: deploymentTexts("scaling-up-held", "md-0-fn7vm", TOPOLOGY, [2, 1, 1, 1, 1], "1 Machine: 1 Healthy", {
      "set-by": "not set by the topology",
      "strategy-words": `${SURGE}, ${noMachinePast(3)}`,
      revision: "1",
      // The message of the ScalingUp of its MachineSet, line by line, with the marks of its list as the project wrote
      // them, which the details draw (fact 7; SPEC-0003, P27).
      "current-held": [
        "Scaling up from 1 to 2 replicas is blocked because:",
        '* KubeadmControlPlane freelens-capi-scaling-up-held/freelens-capi-scaling-up-held-jr7rd is upgrading ("ControlPlaneIsStable" preflight check failed)',
        `* MachineSet version (${HELD_VERSION.slice(1)}) and ControlPlane version (${HOLDING_VERSION.slice(1)}) do not conform to kubeadm version skew policy as kubeadm only supports joining with the same major+minor version as the control plane ("KubeadmVersionSkew" preflight check failed)`,
        `* MachineSet version (${HELD_VERSION}) is not yet the same as the ControlPlane version (${HOLDING_VERSION}), waiting for version to be propagated to the MachineSet ("ControlPlaneVersionSkew" preflight check failed)`,
      ].join(" "),
    }),
    sets: [
      rolloutSet(
        "scaling-up-held",
        "1 Current",
        "freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn",
        "1/2",
        "Scaling up",
        "Unhealthy",
        "1 Machine: 1 Healthy",
      ),
    ],
  },
  {
    state: "scaling-down",
    name: "md-0-97cl7",
    texts: deploymentTexts(
      "scaling-down",
      "md-0-97cl7",
      TOPOLOGY,
      [1, 2, 1, 1, 2],
      "2 Machines: 1 Healthy, 1 with no health",
      { "set-by": SET_BY_TOPOLOGY, "strategy-words": `${SURGE}, ${noMachinePast(2)}`, revision: "1" },
    ),
    sets: [
      rolloutSet(
        "scaling-down",
        "1 Current",
        "freelens-capi-scaling-down-md-0-97cl7-8p6v4",
        "1/1",
        "Scaling down",
        "Degraded",
        "2 Machines: 1 Healthy, 1 with no health",
      ),
    ],
  },
  {
    state: "remediation",
    name: "md-0-qrjs5",
    texts: deploymentTexts(
      "remediation",
      "md-0-qrjs5",
      TOPOLOGY,
      [2, 2, 0, 0, 2],
      "2 Machines: 1 Unhealthy, 1 with no health",
      {
        "set-by": SET_BY_TOPOLOGY,
        "strategy-words": `${SURGE}, ${noMachinePast(3)}`,
        revision: "1",
        remediation: `at most 1 remediation at once ${CURRENT_REMEDIATES}`,
      },
    ),
    sets: [
      rolloutSet(
        "remediation",
        "1 Current",
        "freelens-capi-remediation-md-0-qrjs5-t4crs",
        "0/2",
        "Provisioning, Remediating, Replacing",
        "Unhealthy",
        "2 Machines: 1 Unhealthy, 1 with no health",
      ),
    ],
  },
  {
    state: "paused",
    name: "md-0-vzf8f",
    texts: deploymentTexts("paused", "md-0-vzf8f", TOPOLOGY, [1, 1, 1, 1, 1], "1 Machine: 1 Healthy (1 stale)", {
      "set-by": SET_BY_TOPOLOGY,
      "strategy-words": `${SURGE}, ${noMachinePast(2)}`,
      revision: "1",
    }),
    sets: [
      rolloutSet(
        "paused",
        "1 Current",
        "freelens-capi-paused-md-0-vzf8f-62l5g",
        "1/1",
        "Paused",
        "Healthy",
        "1 Machine: 1 Healthy (1 stale)",
      ),
    ],
  },
  {
    state: "deleting",
    name: "md-0-8dcql",
    texts: deploymentTexts("deleting", "md-0-8dcql", TOPOLOGY, [2, 1, 0, 0, 1], "1 Machine: 1 with no health", {
      "set-by": SET_BY_TOPOLOGY,
      "strategy-words": `${SURGE}, ${noMachinePast(3)}`,
      revision: "1",
    }),
    sets: [
      rolloutSet(
        "deleting",
        "1 Current",
        "freelens-capi-deleting-md-0-8dcql-vp49h",
        "0/2",
        "Deleting",
        "N/A",
        "1 Machine: 1 with no health",
      ),
    ],
  },
  {
    state: "without-topology",
    name: "md-0",
    texts: deploymentTexts("without-topology", "md-0", NO_TOPOLOGY, [2, 2, 2, 2, 2], "2 Machines: 2 Healthy", {
      "strategy-words": `${SURGE}, ${noMachinePast(3)}`,
      revision: "1",
    }),
    sets: [
      rolloutSet(
        "without-topology",
        "1 Current",
        "freelens-capi-without-topology-md-0-rpwxk",
        "2/2",
        "Idle",
        "Healthy",
        "2 Machines: 2 Healthy",
      ),
    ],
  },
  {
    // The Machines are of the old MachineSet: the current one, made after `spec.rollout.after`, has none.
    state: "rollout-states",
    name: "on-delete",
    texts: deploymentTexts("rollout-states", "on-delete", NO_TOPOLOGY, [2, 2, 2, 2, 0], "2 Machines: 2 Healthy", {
      "strategy-type": "OnDelete",
      "strategy-words": "A Machine is replaced only once it is deleted.",
      revision: "2",
    }),
    sets: [
      rolloutSet(
        "rollout-states",
        "2 Current",
        "freelens-capi-rollout-states-on-delete-9tgkt",
        "0/0",
        "Idle",
        "Healthy",
        "0 Machines",
      ),
      rolloutSet(
        "rollout-states",
        "1 Old",
        "freelens-capi-rollout-states-on-delete-wrd8d",
        "2/2",
        "Idle",
        "Healthy",
        "2 Machines: 2 Healthy",
      ),
    ],
  },
  {
    // Its revision is empty, so its one MachineSet is an old one, and no row says a revision nor a most of Machines.
    state: "rollout-states",
    name: "paused",
    texts: deploymentTexts("rollout-states", "paused", NO_TOPOLOGY, [1, 1, 1, 1, 0], "1 Machine: 1 Healthy", {
      "strategy-words": SURGE,
      "rollouts-value": "paused by spec.paused",
      "rollouts-remarks":
        "The rollouts stop, and the object still scales. No unhealthy Machine is replaced until the resume.",
      "no-current": "No MachineSet is the current one",
      remediation: `${NO_BOUND} No MachineSet is the current one, and so none remediates until the rollouts resume.`,
    }),
    sets: [
      rolloutSet(
        "rollout-states",
        "1 Old",
        "freelens-capi-rollout-states-paused-jvgt4",
        "1/1",
        "Idle",
        "Healthy",
        "1 Machine: 1 Healthy",
      ),
    ],
  },
  {
    state: "rollout-states",
    name: "percentages",
    texts: deploymentTexts("rollout-states", "percentages", NO_TOPOLOGY, [2, 2, 2, 2, 2], "2 Machines: 2 Healthy", {
      "autoscaler-bounds": "Autoscaler bounds: 1 to 5",
      "strategy-words": `max surge 25%, max unavailable 25%, ${noMachinePast(3)}`,
      revision: "1",
      remediation: `at most 20% remediations at once, of the desired Machines ${CURRENT_REMEDIATES}`,
    }),
    sets: [
      rolloutSet(
        "rollout-states",
        "1 Current",
        "freelens-capi-rollout-states-percentages-6zn7d",
        "2/2",
        "Idle",
        "Healthy",
        "2 Machines: 2 Healthy",
      ),
    ],
  },
];

// What the details of a MachineSet that no MachineDeployment controls say of it: a change of its template reaches no
// other object, and it remediates with no bound (fact 5, fact 8).
const STAND_ALONE_TEXTS: Readonly<Record<string, string>> = {
  "capi-machine-set-place-machine-deployment": STAND_ALONE,
  "capi-machine-set-place-topology": NO_TOPOLOGY,
  "capi-machine-set-place-revision": "N/A",
  "capi-machine-set-template-change":
    "A change of the labels, of the annotations, of Min ready, of the readiness gates, of the limits of the deletion or of the taints reaches its Machines in place. A change of the deletion order holds from its next scale down, and one of any other row for the Machines that it creates after it.",
  "capi-machine-set-remediation": `${NO_BOUND} It is stand-alone: it remediates with no bound.`,
};

const WITHOUT_NODE_VERSION = versionOf("machine-without-node", "MachineSet", "freelens-capi-without-node-without-node");

/** The details of the MachineSets that the session opens: the two that no MachineDeployment controls (P4). */
export const EXPECTED_MACHINE_SET_DETAILS: readonly ExpectedReplicaDetails[] = [
  {
    state: "machine-without-node",
    name: "without-node",
    texts: {
      "capi-machine-set-place-cluster": "freelens-capi-without-node",
      ...STAND_ALONE_TEXTS,
      ...counterTexts("capi-machine-set", [1, 1, 0, 0, 0]),
      "capi-machine-set-version-wanted": WITHOUT_NODE_VERSION,
      "capi-machine-set-version-reported": `${WITHOUT_NODE_VERSION}: 1 Machine`,
      "capi-machine-set-machine-counts": "1 Machine: 1 Unknown",
    },
  },
  {
    // With no status, no counter is written but the replicas asked, which its spec holds.
    state: "no-status",
    name: "set",
    texts: {
      "capi-machine-set-place-cluster": "freelens-capi-no-status",
      ...STAND_ALONE_TEXTS,
      "capi-machine-set-counter-desired-value": "1 Machine",
      ...Object.fromEntries(
        ["current", "ready", "available", "up-to-date"].map((counter) => [
          `capi-machine-set-counter-${counter}-value`,
          "N/A, not written yet",
        ]),
      ),
      "capi-machine-set-version-wanted": versionOf("no-status", "MachineSet", "freelens-capi-no-status-set"),
      "capi-machine-set-version-reported": "N/A",
      "capi-machine-set-no-machines": "0 Machines",
    },
  },
];

/** Why some Machines of a MachineDeployment are not up to date, as its row and its details say it (P2). */
export interface ExpectedRolloutReason {
  readonly state: string;
  // The end of the name, as in the rows.
  readonly name: string;
  // The activity that the model gives it, the first line of the tooltip of the cell Up to date and a row of the Status of
  // the details, or none for one whose Machines nothing rolls out.
  readonly activity: string | undefined;
  // The lines under it, of the message of its `RollingOut`, or the note of the model, in the tooltip and in the details.
  readonly lines: readonly string[];
}

/**
 * How the value of the row Rollout after of each MachineDeployment of `rollout-states` ends (SPEC-0020, "The row"), in the
 * order of the set, after the instant, which is in the time zone of the frame. The API server makes every object of the
 * set at the apply, after the dates that the set holds, so every Machine counts, those of an old MachineSet too.
 */
export const EXPECTED_ROLLOUTS_AFTER: readonly { readonly name: string; readonly ends: string }[] = [
  { name: "freelens-capi-rollout-states-on-delete", ends: ", passed: 2 of 2 Machines created since" },
  { name: "freelens-capi-rollout-states-paused", ends: ", passed: 1 of 1 Machine created since" },
  { name: "freelens-capi-rollout-states-percentages", ends: "not set" },
];

/**
 * The reasons that the session reads in the tooltip of the cell Up to date and in the Status of the details (P2, P14): a
 * rollout that runs, with its whole message, and the first two MachineDeployments of `rollout-states`, whose `RollingOut`
 * is `True` too while the model reads no Rolling out: the note alone under `OnDelete`, and the lines after the first,
 * which says that a rollout runs, with the rollouts paused.
 */
export const EXPECTED_ROLLOUT_REASONS: readonly ExpectedRolloutReason[] = [
  {
    state: "rolling-out",
    name: "md-0-t96dp",
    activity: "Rolling out",
    lines: ["Rolling out 2 not up-to-date replicas", "* MachineDeployment spec.rolloutAfter expired"],
  },
  {
    state: "rollout-states",
    name: "on-delete",
    activity: undefined,
    lines: ["Its Machines differ from its spec while nothing rolls them out."],
  },
  {
    state: "rollout-states",
    name: "paused",
    activity: "Rollout paused",
    lines: ["* MachineDeployment spec.rolloutAfter expired"],
  },
];

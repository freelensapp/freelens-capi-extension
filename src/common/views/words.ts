/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The words of the views that the closed sets of SPEC-0003 give (DESIGN.md, "Words").

import type { ActivityName, ProviderRole } from "../status/index";
import type { StageId, StageState } from "./machine-details";

// The activities in the order of the closed set of SPEC-0003, "The closed sets", in which the views list them and
// the list sorts its rows (SPEC-0004, P28). The order is the model's: a unit test compares the two.
export const ACTIVITY_ORDER = [
  "Deleting",
  "Paused",
  "Rollout paused",
  "Provisioning",
  "Upgrading",
  "Rolling out",
  "Scaling up",
  "Scaling down",
  "Remediating",
  "Updating",
  "Replacing",
] as const satisfies readonly ActivityName[];

// Every activity of the model is in the order: a name that the model adds and that is missing here fails the type
// check.
type Missing = Exclude<ActivityName, (typeof ACTIVITY_ORDER)[number]>;
const COVERS_EVERY_ACTIVITY: [Missing] extends [never] ? true : never = true;

void COVERS_EVERY_ACTIVITY;

// The words of the list of Machines (SPEC-0008, "Words"; DESIGN.md, "Words"): the roles Control plane and Worker
// (fact 3), the mark Gone of a Node that was deleted (SPEC-0001, R2.44), wanted and reported for the two versions of
// a cell (P4), and the marks Updating and Not up to date of `UpToDate` (P4), each as written.
export const MACHINE_WORDS = {
  controlPlane: "Control plane",
  worker: "Worker",
  gone: "Gone",
  wanted: "wanted",
  reported: "reported",
  updating: "Updating",
  notUpToDate: "Not up to date",
} as const;

// The words of the details of a Machine (SPEC-0008, "Words"; DESIGN.md, "Words"), which no other module spells:
// "Reports", the label of the lines of `nodeInfo`, and "More", the label of the disclosure row of the Node section
// ("The details", 4); the two flags of `initialization` ("The details", 8), Provisioned as DESIGN.md has it and
// "Data Secret created"; the five states of a stage of a deletion, "limit" and "no limit" (P6); "rolled <n> days
// before" for the threshold of the certificates (P5); and the sentences that the sections say beside a fact: that the
// label of the name of the control plane may be a hash (fact 3), that the data Secret is never read (SPEC-0001, A3),
// what the limit of the Node stage counts from at v1.14.4 (P6, fact 9), and that the taints reach the Node only with
// the feature gate (fact 10).
export const MACHINE_DETAIL_WORDS = {
  reports: "Reports",
  more: "More",
  dataSecretCreated: "Data Secret created",
  provisioned: "Provisioned",
  done: "done",
  inProgress: "in progress",
  notYet: "not yet",
  skipped: "skipped",
  didNotRun: "did not run",
  limit: "limit",
  noLimit: "no limit",
  rolledBefore: (days: number) => `rolled ${days} days before`,
  taintsNote: "Reach the Node only with the feature gate MachineTaintPropagation, off at Cluster API v1.14.4",
  controlPlaneNameNote: "The label holds a hash of the name when the name is longer than 63 characters",
  dataSecret: "data Secret",
  dataSecretNote: "not read: this extension never reads a Secret",
  fromDeletionStart: "from the start of the deletion",
  // A KubeadmConfig whose Cluster the view does not know: the tree of that Cluster is the one view that opens it.
  configNoTree: "It opens in the tree of its Cluster, which the view does not know.",
  nodeLimitNote:
    "At Cluster API v1.14.4 the limit of the deletion of the Node counts from the start of the deletion of the Machine, not from the start of this stage: it can have passed before the stage starts, and the controller then tries for one window of retries and moves on",
} as const;

// The label of each stage of the deletion of a Machine, in the order of the controller (SPEC-0008, P6, fact 9). The
// reason of `Deleting`, the stage as the project names it, shows as written beside the label of the stage that it
// names.
export const STAGE_LABELS: Readonly<Record<StageId, string>> = {
  "pre-drain": "Pre-drain hooks",
  drain: "Drain",
  volumes: "Volumes",
  "pre-terminate": "Pre-terminate hooks",
  infrastructure: "Infrastructure",
  bootstrap: "Bootstrap",
  node: "Node",
};

// The word of each state of a stage (SPEC-0008, P6, "Words").
export const STAGE_STATE_WORDS: Readonly<Record<StageState, string>> = {
  done: MACHINE_DETAIL_WORDS.done,
  "in-progress": MACHINE_DETAIL_WORDS.inProgress,
  "not-yet": MACHINE_DETAIL_WORDS.notYet,
  skipped: MACHINE_DETAIL_WORDS.skipped,
  "did-not-run": MACHINE_DETAIL_WORDS.didNotRun,
};

// The roles of the objects of a provider, in the words of the closed set of SPEC-0003, the eight of `ProviderRole`
// (SPEC-0003, P15; DESIGN.md, "Words"), which the tree writes after the name of such an object (SPEC-0005, P9).
export const ROLE_WORDS = {
  "infrastructure-cluster": "infrastructure cluster",
  "control-plane": "control plane",
  "infrastructure-machine": "infrastructure machine",
  "bootstrap-config": "bootstrap config",
  "infrastructure-machine-pool": "infrastructure machine pool",
  "ipam-pool": "IPAM pool",
  "remediation-request": "remediation request",
  template: "template",
} as const satisfies Record<ProviderRole, string>;

// The words of who sets the replicas of an object that a kind with replicas shares (SPEC-0009, P8; SPEC-0010, P7,
// "Words"): the three answers of the topology of its Cluster, and the bounds that the annotations of the object give
// to an autoscaler, each value as written and N/A for the one that is missing, with their tooltip. A control plane,
// which is no entry of a list of its topology, has "no topology found" in the place of the third (SPEC-0011, P8).
export const REPLICA_WORDS = {
  setByTopology: "set by the topology of its Cluster",
  notSetByTopology: "not set by the topology",
  noTopologyEntry: "no entry of the topology found",
  noTopology: "no topology found",
  autoscalerBounds: (min: string | undefined, max: string | undefined) =>
    `Autoscaler bounds: ${min ?? "N/A"} to ${max ?? "N/A"}`,
  autoscalerBoundsNote:
    "The bounds are those that the annotations of the object give to an autoscaler. The view does not read whether one runs.",
} as const;

// The words of the view of the MachinePools (SPEC-0010, "Words"; DESIGN.md, "Words"): the column Nodes; "set outside
// Cluster API" (P7), with what its tooltip says alone and beside the topology; the three sentences of the note of a
// pool with no Machines, by what its infrastructure pool says (P4); the lines of what the counters of a pool count, in
// the three cases that have an answer (P4); the sentence of the field of P6 of a type that is not text, the one that
// the details give a field of the model of the wrong type; "Ready Nodes: <n> of <m>" with its label and the lines of
// its tooltip (P16); "No health: the MachinePool is deleting" (P17); why the activity of a pool reads Unknown
// (SPEC-0003, "Activity"); and the sentence of the Empty state on the feature gate, on by default at Cluster API
// v1.14.4 (feature/feature.go:103).
export const MACHINE_POOL_WORDS = {
  nodes: "Nodes",
  setOutside: "set outside Cluster API",
  setOutsideNote: "The number asked then follows what is observed, and is not a target.",
  setByBothNote:
    "The topology writes the number into the MachinePool. The annotation marks the scaling of its instances as made outside Cluster API, which the phase reads.",
  noMachinesNoKind:
    "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
  noMachinesYet: (kind: string) =>
    `This MachinePool has no Machines yet: its provider keeps Machines for it, as ${kind}, and has made none.`,
  noMachines: "This MachinePool has no Machines.",
  notRead: "Not read.",
  wrongType: "The field status.infrastructureMachineKind holds a value of the wrong type, read as unknown.",
  countsMachines: [
    "Ready, Available and Up to date count the Machines of the pool whose Ready, Available and UpToDate is True.",
    "Current is the count that its infrastructure pool reports.",
  ],
  countsReplicas: [
    "Its provider keeps no Machines for the pool.",
    "Ready and Available copy Current, whatever the readiness of the Nodes.",
    "Up to date copies Desired.",
    "Current is the count that its infrastructure pool reports.",
  ],
  countsNotKnown: "The infrastructure pool tells what these counters count.",
  readyNodes: (ready: string, replicas: string) => `Ready Nodes: ${ready} of ${replicas}`,
  deprecated: "deprecated",
  readyNodesAvailable: (count: string) =>
    `Available (deprecated), the Nodes ready for at least minReadySeconds: ${count}`,
  readyNodesUnavailable: (count: string) => `Unavailable (deprecated): ${count}`,
  readyNodesNote:
    "The controller counted them from the Nodes of the provider IDs of the pool when it last wrote the Node references. It does not count again while its count of ready Nodes equals Current and the number of references and those Nodes still exist, so a Node that turned not ready since still counts as ready.",
  notWritten: "not written yet",
  deleting: "No health: the MachinePool is deleting",
  activityUnknown:
    "A MachinePool writes neither RollingOut nor Remediating, so whether it rolls out or remediates cannot be read.",
  machinesNotRead: "Not read, so not given to the status model: its Machines.",
  featureGate: "MachinePools need the feature gate MachinePool of Cluster API, which is on by default.",
} as const;

// The words of the view of the control planes (SPEC-0011, "Words"; DESIGN.md, "Words"): the tooltip of the Cluster of a
// control plane that no Cluster read names, by the label of its name or with none, and of one that several name (P2);
// "externally managed", which the search matches, and its sentence in the tooltip of the Kind (P8, P9); why a control
// plane has no replicas ("The list", Replicas); the three words of Initialized, which the search matches (P8, P9), and
// why one is Unknown; the label of the issues in the tooltip of the Condition; and "No health: the <Kind> is deleting".
export const CONTROL_PLANE_WORDS = {
  noCluster: (namespace: string) =>
    `No Cluster that the view read in the namespace ${namespace} names this control plane.`,
  clusterLabel: (name: string) => `The name ${name} is that of its label cluster.x-k8s.io/cluster-name.`,
  otherClusters: (names: readonly string[]) => `Other Clusters name this control plane too: ${names.join(", ")}.`,
  externallyManaged: "externally managed",
  externallyManagedNote: "externally managed: its instances are no Nodes of the workload cluster",
  noReplicas: "a kind that keeps no replicas",
  initialized: (word: "Yes" | "No" | "Unknown") => `Initialized: ${word}`,
  noStatus: "no status yet",
  issues: "Issues",
  deleting: (kind: string) => `No health: the ${kind} is deleting`,
} as const;

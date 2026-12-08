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

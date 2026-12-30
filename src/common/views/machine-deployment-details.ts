/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The sections of the details of a MachineDeployment (SPEC-0009, "The details", P7), as pure functions of its row, of
// the index of the context and of the kinds of a provider that the view read: one content over the list of its page, in
// the panel in the details of the host, and in the tree of its Cluster, whose nodes have a result of their own for each
// object. What it shares with a MachineSet is in `replica-details.ts`. They return identities, never the target of a
// link, which the caller gives.

import { clusterStatusesOf } from "./action-facts";
import { conditionViews, messageLines } from "./cluster-details";
import { deploymentSetsOf } from "./context";
import { revisionCell } from "./machine-set-cells";
import { machineDeploymentStatusSection } from "./node-details";
import { annotationOf, fieldsOf, labelOf, nameOf, namespaceOf } from "./objects";
import { clusterPlaceOf, failuresOf, permissionOf, unreadWhy } from "./reference-sections";
import {
  countersOf,
  fractionOf,
  MACHINE_DEPLOYMENT_WORKERS,
  replicasSetByTopology,
  TOPOLOGY_OWNED,
  versionsOf,
} from "./replica-cells";
import {
  amountOf,
  boundOf,
  countersIn,
  machinesCounted,
  replicaSubjectTarget,
  selectorOf,
  templateOf,
  written,
} from "./replica-details";
import { topologyRow, versionRows } from "./replica-sections";
import { dateSetByOf, machinesOfSets, restartOf, rolloutAfterRowOf } from "./restarting";
import { isCurrent, revisionOf } from "./revisions";
import { rolloutsPauseOf, rolloutsRowOf } from "./rollout-pause";
import { addressOf } from "./tree-address";
import { MACHINE_DEPLOYMENT_DETAIL_WORDS } from "./words";

import type { KubeObjectData, MachineDeploymentObject, MachineSetObject } from "../status/index";
import type { ConditionView, MessageLineView, SubjectTarget } from "./cluster-details";
import type { DeploymentSetRow, InputState, MachineDeploymentRow } from "./context";
import type { MachineCounts } from "./machine-counts";
import type { RevisionCell } from "./machine-set-cells";
import type { NodeStatusSection } from "./node-details";
import type { ClusterPlace, Refused } from "./reference-sections";
import type { ReplicaCounter } from "./replica-cells";
import type { ReplicaDetailsInput, ReplicaReplicas, ReplicaTemplate } from "./replica-details";
import type { TopologyRow, VersionRows } from "./replica-sections";
import type { Restart, RolloutAfterRow } from "./restarting";
import type { RolloutsPause, RolloutsRow } from "./rollout-pause";

const CORE = "cluster.x-k8s.io";

export interface MachineDeploymentDetailsInput extends ReplicaDetailsInput {
  // In the tree, the marks of its MachineSets and the counts of their Machines are those of the rows of the tree.
  readonly row: MachineDeploymentRow;
  // By how much the clock of the API server is ahead of that of the computer, in milliseconds (SPEC-0020, P3); none
  // while no answer gave it.
  readonly ahead?: number;
}

// Place ("The details", 3)
export interface MachineDeploymentPlace {
  readonly cluster: ClusterPlace;
  readonly topology: TopologyRow;
  // `status.selector` as written; undefined while unset.
  readonly selector: string | undefined;
}

// Replicas ("The details", 4; P8)
export type MachineDeploymentReplicas = ReplicaReplicas;

// The strategy of a rollout (P9), its words and the lines of its tooltip.
export interface RolloutStrategy {
  // `spec.rollout.strategy.type` as written; undefined while unset.
  readonly type: string | undefined;
  // "max surge <a>, max unavailable <b>" under RollingUpdate, the words on the deletion under OnDelete.
  readonly words: string | undefined;
  readonly tooltip: readonly string[];
  // The annotation of the current MachineSet as written, for "no Machine created past <n> during a rollout".
  readonly noMachinePast: string | undefined;
}

// A MachineSet of the table of the Rollout section (P9).
export interface RolloutSet {
  readonly set: MachineSetObject;
  readonly name: string;
  // The cell of the list of the MachineSets: the revision as written, or N/A, with Current or Old and the lines of its
  // tooltip (P4).
  readonly revision: RevisionCell;
  // The available of the desired, with every counter in its tooltip.
  readonly replicas: { readonly text: string; readonly tooltip: readonly string[] };
  // The version of its template, as written; undefined for one that wants none.
  readonly version: string | undefined;
  // What the model computes for it, for its Condition and its Activity: that of its node in the tree.
  readonly result: Pick<DeploymentSetRow, "status" | "pending" | "controllersReadOnce">;
  readonly machines: MachineCounts;
}

export type RolloutSets =
  | { readonly state: "pending" }
  // No MachineSet is controlled by it: "No MachineSets yet".
  | { readonly state: "none" }
  | ({ readonly state: "not-read"; readonly why: string } & Refused)
  | {
      readonly state: "rows";
      readonly rows: readonly RolloutSet[];
      // Whether a row reads Current: with none, the words "No MachineSet is the current one".
      readonly hasCurrent: boolean;
      // The message of the activity Scaling up of the first row that reads Current, the preflight checks (fact 7).
      readonly held: readonly MessageLineView[];
    };

// Rollout ("The details", 5; P9)
export interface MachineDeploymentRollout {
  readonly strategy: RolloutStrategy;
  // `spec.rollout.after`, a row that is always there, and the button that ends it (SPEC-0020, P1, P7).
  readonly after: RolloutAfterRow;
  readonly restarting: Restart;
  // The row Rollouts, which is always there, and its button (SPEC-0019, P7).
  readonly rollouts: RolloutsRow;
  readonly pausing: RolloutsPause;
  // The revision of the MachineDeployment; undefined with none or an empty one.
  readonly revision: string | undefined;
  readonly sets: RolloutSets;
}

// Template ("The details", 7; P11, P12)
export type MachineDeploymentTemplate = ReplicaTemplate;

// Remediation ("The details", 8), each word in its own row or line.
export interface MachineDeploymentRemediation {
  readonly bound: string;
  // That only the current MachineSet remediates, or that none does; undefined while its MachineSets are not known.
  readonly who: string | undefined;
}

export interface MachineDeploymentDetails {
  readonly deployment: MachineDeploymentObject;
  readonly status: NodeStatusSection;
  readonly place: MachineDeploymentPlace;
  readonly replicas: MachineDeploymentReplicas;
  readonly versions: VersionRows;
  readonly rollout: MachineDeploymentRollout;
  readonly machines: MachineCounts;
  readonly template: MachineDeploymentTemplate;
  readonly remediation: MachineDeploymentRemediation;
  readonly conditions: readonly ConditionView[] | undefined;
}

// The annotation of the most Machines that a rollout keeps, which the controller writes on every MachineSet
// (api/core/v1beta2/machinedeployment_types.go:57; fact 5).
const MAX_REPLICAS_ANNOTATION = "machinedeployment.clusters.x-k8s.io/max-replicas";

// Place ("The details", 3)

function placeSection({ index, row: { deployment, cluster } }: MachineDeploymentDetailsInput): MachineDeploymentPlace {
  return {
    cluster: clusterPlaceOf(index, deployment, cluster),
    topology: topologyRow(
      labelOf(deployment, TOPOLOGY_OWNED) !== undefined,
      labelOf(deployment, MACHINE_DEPLOYMENT_WORKERS.nameLabel),
      MACHINE_DEPLOYMENT_WORKERS.nameLabel,
    ),
    selector: selectorOf(deployment),
  };
}

// Replicas ("The details", 4; P8)

const COUNTS: Readonly<Record<ReplicaCounter["label"], string>> = {
  Desired: MACHINE_DEPLOYMENT_DETAIL_WORDS.countsDesired,
  Current: MACHINE_DEPLOYMENT_DETAIL_WORDS.countsCurrent,
  Ready: MACHINE_DEPLOYMENT_DETAIL_WORDS.countsReady,
  Available: MACHINE_DEPLOYMENT_DETAIL_WORDS.countsAvailable,
  "Up to date": MACHINE_DEPLOYMENT_DETAIL_WORDS.countsUpToDate,
};

function replicasSection({ deployment, cluster }: MachineDeploymentRow): MachineDeploymentReplicas {
  return {
    counters: countersIn(deployment, COUNTS),
    setBy: replicasSetByTopology(deployment, cluster, MACHINE_DEPLOYMENT_WORKERS),
  };
}

// Rollout ("The details", 5; P9)

// The first MachineSet that reads Current, in the order of the table (P9).
function currentOf(
  sets: readonly DeploymentSetRow[] | InputState,
  deployment: MachineDeploymentObject,
): DeploymentSetRow | undefined {
  return typeof sets === "string" ? undefined : sets.find(({ set }) => isCurrent(set, deployment));
}

function strategyOf(
  deployment: MachineDeploymentObject,
  sets: readonly DeploymentSetRow[] | InputState,
): RolloutStrategy {
  const words = MACHINE_DEPLOYMENT_DETAIL_WORDS;
  const strategy = fieldsOf(fieldsOf(fieldsOf(deployment.spec)?.rollout)?.strategy);
  const type = written(strategy?.type);

  if (type === "OnDelete") return { type, words: words.onDelete, tooltip: [], noMachinePast: undefined };
  if (type !== "RollingUpdate") return { type, words: undefined, tooltip: [], noMachinePast: undefined };

  const limits = fieldsOf(strategy?.rollingUpdate);
  const current = currentOf(sets, deployment);
  const most = current === undefined ? undefined : annotationOf(current.set, MAX_REPLICAS_ANNOTATION);
  // Shown as written, and only when it is a number (P9).
  const noMachinePast = most !== undefined && /^\d+$/.test(most) ? most : undefined;

  return {
    type,
    words: `${words.maxSurge} ${amountOf(limits?.maxSurge) ?? "N/A"}, ${words.maxUnavailable} ${amountOf(limits?.maxUnavailable) ?? "N/A"}`,
    tooltip: [words.limitsNote, ...(noMachinePast === undefined ? [] : [words.noMachinePastNote])],
    noMachinePast,
  };
}

// What the model computes for a MachineSet: the result of its node in the tree, else that of its row.
function resultOf(input: MachineDeploymentDetailsInput, row: DeploymentSetRow): RolloutSet["result"] {
  const { status, pending } = input.statusOf?.(addressOf(CORE, "MachineSet", nameOf(row.set) ?? "")) ?? row;

  return { status, pending, controllersReadOnce: row.controllersReadOnce };
}

// The Machines of some MachineSets, counted by their health (P10).
function countsOf(input: MachineDeploymentDetailsInput, sets: readonly DeploymentSetRow[]): MachineCounts {
  const unread = sets.map(({ machines }) => machines).find((machines) => typeof machines === "string");

  return machinesCounted(
    input,
    namespaceOf(input.row.deployment) ?? "",
    typeof unread === "string"
      ? unread
      : sets.flatMap(({ machines }) => (typeof machines === "string" ? [] : machines)),
  );
}

// How the MachineSets are not known: the spinner while they load, else why, with the answers of the cluster and, after
// a refusal, the permission.
function unreadSets(
  { index, row }: MachineDeploymentDetailsInput,
  state: InputState,
): Extract<RolloutSets, { readonly state: "pending" | "not-read" }> {
  if (state === "pending") return { state: "pending" };
  if (state !== "held") {
    return {
      state: "not-read",
      why: MACHINE_DEPLOYMENT_DETAIL_WORDS.machineSetsOutside,
      messages: [],
      permission: undefined,
    };
  }

  const { reads, machineSets } = index.objects;
  const failures = failuresOf(reads, machineSets.key, namespaceOf(row.deployment) ?? "");

  return {
    state: "not-read",
    why: unreadWhy("kind-not-read"),
    messages: failures.map((failure) => failure.message),
    permission: permissionOf("machinesets", CORE, failures),
  };
}

// The message of the activity Scaling up of the current MachineSet, where the preflight checks that hold a rollout are
// written (fact 7), while the model gives it that activity, and never read from its `ScalingUp` itself (P9).
function heldOf({ status, pending }: RolloutSet["result"]): readonly MessageLineView[] {
  if (pending || status.activities.state !== "read") return [];

  const message = status.activities.activities.find(({ name }) => name === "Scaling up")?.condition?.parsedMessage;

  return message === undefined ? [] : messageLines(message);
}

function setsOf(input: MachineDeploymentDetailsInput, sets: readonly DeploymentSetRow[] | InputState): RolloutSets {
  const { deployment } = input.row;

  if (typeof sets === "string") return unreadSets(input, sets);
  if (sets.length === 0) return { state: "none" };

  const current = currentOf(sets, deployment);
  // The MachineDeployment that the view shows, whatever its store holds since a refresh that failed: a revision is said
  // beside that one.
  const owner = { state: "given" as const, name: nameOf(deployment) ?? "", object: deployment };

  return {
    state: "rows",
    rows: sets.map((each) => {
      const counters = countersOf(each.set, "Machines");
      const [desired, , , available] = counters;

      return {
        set: each.set,
        name: nameOf(each.set) ?? "",
        revision: revisionCell(each.set, owner),
        replicas: {
          text: fractionOf(available.count, desired.count).text,
          tooltip: counters.map(({ label, value }) => `${label}: ${value}`),
        },
        version: written(versionsOf(each.set, "Machines").wanted),
        result: resultOf(input, each),
        machines: countsOf(input, [each]),
      };
    }),
    hasCurrent: current !== undefined,
    held: current === undefined ? [] : heldOf(resultOf(input, current)),
  };
}

function rolloutSection(
  input: MachineDeploymentDetailsInput,
  sets: readonly DeploymentSetRow[] | InputState,
): MachineDeploymentRollout {
  const { now, ahead = 0 } = input;
  const { deployment, cluster, status } = input.row;
  const kind = "MachineDeployment";
  const setBy = dateSetByOf(deployment, kind, cluster);
  const machines = machinesOfSets(sets, deployment);
  const { cluster: clusterStatus, controlPlane } = clusterStatusesOf(input, cluster);
  const rows = setsOf(input, sets);

  return {
    strategy: strategyOf(deployment, sets),
    after: rolloutAfterRowOf(deployment, kind, setBy, machines, now, ahead),
    restarting: restartOf(
      deployment,
      { kind, status, setBy, clusterStatus, controlPlane },
      cluster,
      machines,
      now + ahead,
    ),
    rollouts: rolloutsRowOf(deployment, status, rows.state === "rows" && !rows.hasCurrent),
    pausing: rolloutsPauseOf(deployment, { status, clusterStatus }, cluster),
    revision: revisionOf(deployment) || undefined,
    sets: rows,
  };
}

// Remediation ("The details", 8; fact 8)

function remediationSection(deployment: MachineDeploymentObject, sets: RolloutSets): MachineDeploymentRemediation {
  const words = MACHINE_DEPLOYMENT_DETAIL_WORDS;
  const none = fieldsOf(deployment.spec)?.paused === true ? words.noneRemediatesPaused : words.noneRemediates;

  return {
    bound: boundOf(deployment, words.boundOfDesired),
    who:
      sets.state === "pending" || sets.state === "not-read"
        ? undefined
        : sets.state === "rows" && !sets.hasCurrent
          ? none
          : words.currentRemediates,
  };
}

// The details of a MachineDeployment, every section of them.
export function machineDeploymentDetailsOf(input: MachineDeploymentDetailsInput): MachineDeploymentDetails {
  const { index, row, now, memo } = input;
  const { deployment } = row;
  const sets = deploymentSetsOf(index, deployment, now, memo);
  const rollout = rolloutSection(input, sets);

  return {
    deployment,
    status: machineDeploymentStatusSection(row),
    place: placeSection(input),
    replicas: replicasSection(row),
    versions: versionRows(versionsOf(deployment, "Machines")),
    rollout,
    machines: typeof sets === "string" ? unreadSets(input, sets) : countsOf(input, sets),
    template: templateOf(input, deployment, row.cluster),
    remediation: remediationSection(deployment, rollout.sets),
    conditions: conditionViews(row.conditions),
  };
}

// What a name in a message opens on the page of the MachineDeployments and in the panel (P11): a MachineSet that the
// view read in the namespace of the MachineDeployment, whatever the number of the kind that the message writes
// (`subjectKindsOf`), its details on the page of its kind; every other name is text.
export function deploymentSubjectTarget(
  sets: readonly KubeObjectData[],
  namespace: string,
  kind: string,
  name: string,
): SubjectTarget {
  return replicaSubjectTarget({ kind: "MachineSet", objects: sets }, namespace, kind, name);
}

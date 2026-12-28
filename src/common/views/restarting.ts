/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Who may be restarted, what a restart writes and says, and how far it is (SPEC-0020): pure functions of an object, of
// what its view computed for it, of its Cluster and of its Machines as the view read them. `restart-button.tsx` and
// `rollout-after.tsx` draw what they give. An instant in a sentence is the date as the object has it, which
// `DatedText` of `marks.tsx` draws in the time of the host.

import { parseTime } from "../parsers/time";
import { drainWords, isDeleting, isDoing, writeTargetOf } from "./action-facts";
import { startOf } from "./certificates";
import { conditionOf } from "./cluster-cells";
import { isManagedBy, lastManagerOf } from "./managed-fields";
import { countOf, fieldsOf, labelOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { MACHINE_DEPLOYMENT_WORKERS, TOPOLOGY_OWNED } from "./replica-cells";
import { templateFieldsOf } from "./replica-sections";
import { isCurrent } from "./revisions";
import { RESTART_WORDS } from "./words";
import { SERVER_NOW } from "./write-requests";

import type { KubeObjectData, ObjectStatus } from "../status/index";
import type { Start } from "./certificates";
import type { Time } from "./cluster-cells";
import type { DeploymentSetRow, InputState, MachineClusterInput } from "./context";
import type { MemberResult, MemberRows } from "./control-plane-members";
import type { Fields } from "./objects";
import type { FieldPatch, WriteTarget } from "./write-requests";

/** The kinds that have the button (P1). */
export type RestartedKind = "MachineDeployment" | "KubeadmControlPlane";

/** Who sets the date of an object (SPEC-0020, "What is written"), from its label, its Cluster and its managed fields. */
export type DateSetBy =
  /** No topology, or one whose entry sets no date: the object is written. */
  | { readonly by: "nobody" }
  | { readonly by: "unset-topology" }
  /** The entry of the topology sets it: `after` as written there. */
  | { readonly by: "topology"; readonly after: string }
  /** The template of the class of a control plane sets it (F7). */
  | { readonly by: "class" }
  /** Its Cluster is loading, was not read, or its topology has no entry for it. */
  | { readonly by: "loading" | "not-read" | "no-entry" };

/** One Machine of the object, as a restart looks at it (F2). */
export interface RestartedMachine {
  /** The creation that the controllers compare: of its MachineSet, or of a control plane Machine its own. */
  readonly created: number | undefined;
  readonly deleting: boolean;
  /** Of the current MachineSet, or a control plane Machine whose `UpToDate` is `True`. */
  readonly isNew: boolean;
}

/** The Machines of the object, or that they load or could not be read: no count is made then. */
export type RestartedMachines = readonly RestartedMachine[] | "pending" | "not-read";

/** What the view of an object computed for it already, so that the row and the action never disagree. */
export interface RestartRow {
  readonly kind: RestartedKind;
  readonly status: ObjectStatus;
  readonly setBy: DateSetBy;
  /** What the model computed for its Cluster, whose Upgrading is asked; undefined while that was not read. */
  readonly clusterStatus: ObjectStatus | undefined;
  /** Of a MachineDeployment: what the model computed for the control plane, where the view read it. */
  readonly controlPlane: ObjectStatus | undefined;
}

export interface RestartedObject {
  readonly kind: RestartedKind;
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
}

/** How the old Machines go, by the strategy resolved as F10 says. */
export type RestartStrategy =
  { readonly type: "rolling"; readonly surge: number; readonly unavailable: number } | { readonly type: "on-delete" };

/** What "What the confirmation says" reads, each as the model or the object gives it. */
export interface RestartFacts {
  /** The Machines that are not deleting; undefined while they were not read. */
  readonly machines: number | undefined;
  /** Those of them that are new already; undefined while they were not read. */
  readonly made: number | undefined;
  /** Those of them that were created before the date of the object, once it has passed. */
  readonly older: number;
  /** `spec.replicas`, 1 for one that is not set, the default of the project. */
  readonly replicas: number;
  readonly strategy: RestartStrategy;
  readonly rollingOut: boolean;
  /** The Cluster is Upgrading, by the model, and the object has not its version yet. */
  readonly beforeItsUpgrade: boolean;
  /** Of a control plane that is not Healthy, its health; of a MachineDeployment, what its control plane does. */
  readonly controlPlane: string | undefined;
  readonly nodeDrainSeconds: number | undefined;
  /** Who else writes the date, each a sentence (G3). */
  readonly writers: readonly string[];
}

export interface OfferedRestart {
  readonly state: "offered";
  readonly object: RestartedObject;
  readonly target: WriteTarget;
  /** `spec.rollout.after` as it was read, null for one that is not set: never parsed and written again. */
  readonly from: string | null;
  readonly facts: RestartFacts;
}

export type Restart =
  /** No button: the topology of the Cluster sets the date. */
  | { readonly state: "none"; readonly object: RestartedObject }
  /** The button is off, and says why (P4); `gone`: the object left the store. */
  | { readonly state: "off"; readonly object: RestartedObject; readonly why: string; readonly gone: boolean }
  | OfferedRestart;

/** What a restart gives the confirmation: the members of `ActionPlan` that it fills, which the type check compares. */
export interface RestartPlan {
  readonly problem?: string;
  readonly gone?: string;
  readonly writes: readonly FieldPatch[];
  readonly then: readonly string[];
  readonly others: readonly string[];
  readonly othersTitle?: string;
  readonly notUndone: readonly string[];
  readonly typedName?: string;
  readonly confirm: string;
  readonly accepted: string;
  readonly acceptedLate: string;
}

/** What the row Rollout after says (P7, "The row"). */
export interface RolloutAfterRow {
  /** Undefined while the object has no date: "not set". */
  readonly date: { readonly time: Time; readonly passed: boolean } | undefined;
  /** "2 of 3 Machines created since": only once the date has passed and the Machines were read. */
  readonly count: string | undefined;
  /** The date that the topology asks and the object does not have yet, with its sentence before and after it. */
  readonly asked: { readonly before: string; readonly time: Time; readonly after: string } | undefined;
  readonly tooltip: readonly string[];
  /** The instant, by the clock of the computer, at which the row says something else, for the clock of the view. */
  readonly at: number | undefined;
}

const RESOURCES: Readonly<Record<RestartedKind, string>> = {
  MachineDeployment: "machinedeployments",
  KubeadmControlPlane: "kubeadmcontrolplanes",
};

/** The manager as which the topology writes (F7). */
const TOPOLOGY_MANAGER = "capi-topology";

/** Who sets the date of an object, the entry of a MachineDeployment being found by its name (P2, F7). */
export function dateSetByOf(object: KubeObjectData, kind: RestartedKind, cluster: MachineClusterInput): DateSetBy {
  if (labelOf(object, TOPOLOGY_OWNED) === undefined) return { by: "nobody" };
  if (cluster === "pending") return { by: "loading" };
  if (typeof cluster === "string") return { by: "not-read" };

  const topology = fieldsOf(fieldsOf(cluster.object.spec)?.topology);

  if (topology === undefined) return { by: "no-entry" };

  // A topology need not write its control plane, which sets nothing then.
  const entry = kind === "KubeadmControlPlane" ? (fieldsOf(topology.controlPlane) ?? {}) : workersOf(object, topology);

  if (entry === undefined) return { by: "no-entry" };

  const after = afterOf(entry);

  if (after !== null) return { by: "topology", after };
  // Of the class of a control plane alone: a MachineDeployment has the date of its own entry (F7).
  return kind === "KubeadmControlPlane" && isManagedBy(object, "rolloutAfter", TOPOLOGY_MANAGER)
    ? { by: "class" }
    : { by: "unset-topology" };
}

/** The item of the topology that a MachineDeployment is made from, by its name and never by its index. */
function workersOf(object: KubeObjectData, topology: Fields): Fields | undefined {
  const { list, nameLabel } = MACHINE_DEPLOYMENT_WORKERS;
  const name = labelOf(object, nameLabel);

  if (name === undefined) return undefined;
  return listOf(fieldsOf(topology.workers)?.[list])
    .map(fieldsOf)
    .find((item) => textOf(item?.name) === name);
}

/** `rollout.after` of a spec or of an entry of a topology as written, null for one that is not set. */
function afterOf(spec: unknown): string | null {
  return textOf(fieldsOf(fieldsOf(spec)?.rollout)?.after) || null;
}

/** The Machines of a MachineDeployment, through its MachineSets, whose creation is the one compared (F2). */
export function machinesOfSets(
  sets: readonly DeploymentSetRow[] | InputState,
  deployment: KubeObjectData,
): RestartedMachines {
  if (typeof sets === "string") return sets === "pending" ? "pending" : "not-read";

  const found: RestartedMachine[] = [];
  let isPending = false;

  for (const { set, machines } of sets) {
    if (machines === "pending") {
      isPending = true;
    } else if (typeof machines === "string") {
      // One that is not read makes the count of all of them unknown.
      return "not-read";
    } else {
      const created = createdAt(set);
      const isNew = isCurrent(set, deployment);

      found.push(...machines.map((machine) => ({ created, deleting: isDeleting(machine), isNew })));
    }
  }
  return isPending ? "pending" : found;
}

/** The Machines of a control plane, each by its own creation (F2). */
export function machinesOfMembers(members: MemberRows<MemberResult>): RestartedMachines {
  if (members.state !== "read") return members.state;
  return members.rows.map(({ machine, conditions }) => ({
    created: createdAt(machine),
    deleting: isDeleting(machine),
    isNew: conditionOf(conditions, "UpToDate")?.status === "True",
  }));
}

function createdAt(object: KubeObjectData): number | undefined {
  const parsed = parseTime(metadataOf(object)?.creationTimestamp);

  return parsed.state === "accepted" ? parsed.instant : undefined;
}

/** How many Machines that are not deleting were created at the instant or after it, to the second (F2). */
export function createdSince(machines: readonly RestartedMachine[], instant: number): number {
  return machines.filter(({ created, deleting }) => !deleting && created !== undefined && created >= instant).length;
}

/** The surge and the unavailable of a MachineDeployment as numbers, or of a control plane its surge (F9, F10). */
export function strategyOf(object: KubeObjectData, kind: RestartedKind): RestartStrategy {
  const spec = fieldsOf(object.spec);
  const strategy = fieldsOf(fieldsOf(spec?.rollout)?.strategy);
  const limits = fieldsOf(strategy?.rollingUpdate);

  if (kind === "KubeadmControlPlane") {
    const surge = countOf(limits?.maxSurge) ?? 1;

    // One at a time, whatever its surge: with none the old one goes first (F9).
    return { type: "rolling", surge, unavailable: surge === 0 ? 1 : 0 };
  }
  if (strategy?.type === "OnDelete") return { type: "on-delete" };

  const replicas = replicasOf(object);
  const surge = resolved(limits?.maxSurge, replicas, Math.ceil) ?? 1;
  const unavailable = resolved(limits?.maxUnavailable, replicas, Math.floor) ?? 0;

  // Both at 0 would hold the rollout for ever, so the project takes one away then (F10).
  return {
    type: "rolling",
    surge,
    unavailable: Math.min(surge === 0 && unavailable === 0 ? 1 : unavailable, replicas),
  };
}

/** A number, or a percentage of the replicas; undefined for one that is not written, which has the default. */
function resolved(value: unknown, replicas: number, round: (value: number) => number): number | undefined {
  const percentage = /^(\d+)%$/.exec(textOf(value) ?? "");

  return percentage === null ? countOf(value) : round((Number(percentage[1]) * replicas) / 100);
}

/** `spec.replicas`, 1 for one that is not set. */
function replicasOf(object: KubeObjectData): number {
  return countOf(fieldsOf(object.spec)?.replicas) ?? 1;
}

/** Whether an object may be restarted from its row Rollout after, and what a restart of it rests on (P1, P2, P4). */
export function restartOf(
  object: KubeObjectData,
  row: RestartRow,
  cluster: MachineClusterInput,
  machines: RestartedMachines,
  /** By the clock of the API server, in milliseconds. */
  now: number,
): Restart {
  const { kind } = row;
  const restarted: RestartedObject = {
    kind,
    namespace: namespaceOf(object) ?? "",
    name: nameOf(object) ?? "",
    cluster: typeof cluster === "object" ? nameOf(cluster.object) : textOf(fieldsOf(object.spec)?.clusterName),
  };

  // First of all: an object with no button gains none by being gone or deleted.
  if (row.setBy.by === "topology") return { state: "none", object: restarted };

  const why = whyOff(object, row, cluster, machines, now);

  if (why !== undefined) return { state: "off", object: restarted, why, gone: false };
  return {
    state: "offered",
    object: restarted,
    target: writeTargetOf(object, kind, RESOURCES[kind]),
    from: afterOf(object.spec),
    facts: factsOf(object, row, cluster, machines, now),
  };
}

/** The first case of "When it is off" that holds (P4). */
function whyOff(
  object: KubeObjectData,
  { kind, status, setBy }: RestartRow,
  cluster: MachineClusterInput,
  machines: RestartedMachines,
  now: number,
): string | undefined {
  const spec = fieldsOf(object.spec);
  const after = afterOf(spec);
  const start = startOf(after);

  if (isDeleting(object) || (typeof cluster === "object" && isDeleting(cluster.object))) return RESTART_WORDS.deleting;
  if (setBy.by === "loading") return RESTART_WORDS.clusterLoading;
  if (setBy.by === "not-read") return RESTART_WORDS.clusterNotRead;
  if (setBy.by === "no-entry") return RESTART_WORDS.noTopologyEntry;
  if (setBy.by === "class") return RESTART_WORDS.setByClass;
  if (isDoing(status, "Paused")) return RESTART_WORDS.paused;
  // The field alone says it: `Paused` of the object stays False.
  if (kind === "MachineDeployment" && spec?.paused === true) return RESTART_WORDS.rolloutsPaused;
  // A text that is no instant is neither passed nor ahead.
  if (after !== null && isAhead(start, now)) return RESTART_WORDS.ahead(after);
  if (spec?.replicas === 0 || (typeof machines === "object" && standing(machines).length === 0)) {
    return RESTART_WORDS.noMachine;
  }
  return undefined;
}

function isAhead(start: Start | undefined, now: number): boolean {
  return start?.instant !== undefined && start.instant > now;
}

/** The Machines that are not deleting, which alone count. */
function standing(machines: readonly RestartedMachine[]): readonly RestartedMachine[] {
  return machines.filter(({ deleting }) => !deleting);
}

function factsOf(
  object: KubeObjectData,
  { kind, status, setBy, clusterStatus, controlPlane }: RestartRow,
  cluster: MachineClusterInput,
  machines: RestartedMachines,
  now: number,
): RestartFacts {
  const spec = fieldsOf(object.spec);
  const counted = typeof machines === "string" ? undefined : standing(machines);
  const template = kind === "KubeadmControlPlane" ? spec?.machineTemplate : spec?.template;
  const version = kind === "KubeadmControlPlane" ? spec?.version : fieldsOf(fieldsOf(spec?.template)?.spec)?.version;
  const wanted = typeof cluster === "object" ? fieldsOf(fieldsOf(cluster.object.spec)?.topology)?.version : undefined;
  const last = lastManagerOf(object, "rolloutAfter");
  const start = startOf(afterOf(spec));
  const passed = isAhead(start, now) ? undefined : start?.instant;
  // Never new, whatever the cluster still says of them in the second after a restart (F2, F12).
  const isOlder = ({ created }: RestartedMachine) => passed !== undefined && created !== undefined && created < passed;

  return {
    machines: counted?.length,
    made: counted?.filter((machine) => machine.isNew && !isOlder(machine)).length,
    older: counted?.filter(isOlder).length ?? 0,
    replicas: replicasOf(object),
    strategy: strategyOf(object, kind),
    // Of the status model alone, as every state that a confirmation says.
    rollingOut: isDoing(status, "Rolling out"),
    beforeItsUpgrade: setBy.by === "unset-topology" && isDoing(clusterStatus, "Upgrading") && version !== wanted,
    controlPlane: kind === "KubeadmControlPlane" ? unhealthyWord(status) : activityWord(controlPlane),
    nodeDrainSeconds: templateFieldsOf(template).nodeDrainTimeoutSeconds,
    writers: [
      ...(setBy.by === "unset-topology" ? [RESTART_WORDS.unsetByTopology] : []),
      ...(last === undefined ? [] : [RESTART_WORDS.lastManager(last)]),
    ],
  };
}

/** The health of a control plane that is not Healthy, as a word in a sentence. */
function unhealthyWord({ health: { health } }: ObjectStatus): string | undefined {
  return health === "none" || health === "Healthy" ? undefined : health.toLowerCase();
}

/** What a control plane does that holds the new Machines of its workers. */
function activityWord(status: ObjectStatus | undefined): string | undefined {
  return isDoing(status, "Provisioning") ? "provisioning" : isDoing(status, "Upgrading") ? "upgrading" : undefined;
}

/** The same restart once the object left the store: off, and gone. */
export function goneRestart(restart: Restart): Restart {
  if (restart.state === "none") return restart;

  const { object } = restart;

  return { state: "off", object, why: RESTART_WORDS.gone(object.kind), gone: true };
}

/** What a restart writes, and what the confirmation says of it (P5, P6). */
export function restartPlanOf(restart: Restart, clock: "server" | "computer"): RestartPlan {
  // It was offered as the confirmation opened, and is not any more.
  if (restart.state !== "offered") {
    const why = restart.state === "off" ? restart.why : RESTART_WORDS.setByTopologyNow;

    return {
      ...(restart.state === "off" && restart.gone ? { gone: why } : { problem: why }),
      writes: [],
      then: [],
      others: [],
      notUndone: [],
      confirm: RESTART_WORDS.button,
      accepted: "",
      acceptedLate: "",
    };
  }

  const { object, target, from, facts } = restart;
  const { kind, name } = object;
  const onDelete = facts.strategy.type === "on-delete";

  return {
    writes: [
      {
        verb: "patch",
        target,
        guards: [],
        path: "/spec/rollout/after",
        label: "spec.rollout.after",
        from,
        to: SERVER_NOW,
      },
    ],
    then: [
      ...(clock === "computer" ? [`The date is written ${RESTART_WORDS.byThisComputer}.`] : []),
      strategyWords(kind, facts),
      ...(onDelete ? [] : [drainWords(facts.nodeDrainSeconds)]),
      ...rolloutWords(facts, onDelete),
      ...(facts.beforeItsUpgrade
        ? [onDelete ? RESTART_WORDS.beforeItsUpgradeOnDelete(kind) : RESTART_WORDS.beforeItsUpgrade(kind)]
        : []),
      ...(facts.controlPlane === undefined
        ? []
        : [
            kind === "KubeadmControlPlane"
              ? RESTART_WORDS.controlPlaneHealth(facts.controlPlane)
              : RESTART_WORDS.controlPlaneHolds(facts.controlPlane),
          ]),
    ],
    others: facts.writers,
    othersTitle: RESTART_WORDS.writers,
    notUndone: [onDelete ? RESTART_WORDS.notUndoneOnDelete : RESTART_WORDS.notUndone],
    ...(isNameTyped(kind, facts) ? { typedName: name } : {}),
    confirm: RESTART_WORDS.button,
    accepted: onDelete ? RESTART_WORDS.acceptedOnDelete(name) : RESTART_WORDS.accepted(facts.machines, kind, name),
    acceptedLate: RESTART_WORDS.acceptedLate(kind, name),
  };
}

/** Whether a moment with no Machine available is allowed (F10), or the one member of a control plane goes (P6). */
function isNameTyped(kind: RestartedKind, { strategy, replicas }: RestartFacts): boolean {
  if (kind === "KubeadmControlPlane") return replicas === 1;
  return strategy.type === "rolling" && strategy.unavailable >= replicas;
}

/** How the old Machines go (P5): one line, by the strategy and the replicas. */
function strategyWords(kind: RestartedKind, facts: RestartFacts): string {
  const { machines, strategy } = facts;

  if (strategy.type === "on-delete") return RESTART_WORDS.onDelete(machines);
  if (kind === "KubeadmControlPlane") {
    // Also while a rollout gives it 2 Machines.
    if (isNameTyped(kind, facts)) return RESTART_WORDS.oneMember;
    return strategy.surge === 0 ? RESTART_WORDS.membersRemoved(machines) : RESTART_WORDS.membersAdded(machines);
  }
  if (isNameTyped(kind, facts)) return RESTART_WORDS.noneLeft(machines);

  const { surge, unavailable } = strategy;
  const replaced = RESTART_WORDS.replaced(RESTART_WORDS.all(machines), machines === 1);

  return `${replaced} ${unavailable > 0 ? RESTART_WORDS.missing(unavailable, surge) : RESTART_WORDS.oneByOne(surge)}`;
}

/**
 * What becomes of the rollout that is on already (F3). Where the model says none, a date that has passed with Machines
 * from before it says that one may be: right after a restart `RollingOut` is still False (F12).
 */
function rolloutWords({ rollingOut, made, older }: RestartFacts, onDelete: boolean): readonly string[] {
  if (!rollingOut) return older === 0 ? [] : [RESTART_WORDS.olderLeft(older)];
  if (made === 0) return [RESTART_WORDS.takesItsPlace];
  if (made === undefined) return [onDelete ? RESTART_WORDS.outOfDateTooUnread : RESTART_WORDS.replacedAgainUnread];
  return [onDelete ? RESTART_WORDS.outOfDateToo(made) : RESTART_WORDS.replacedAgain(made)];
}

/** The row Rollout after of an object; `ahead` is by how much the clock of the API server is ahead, in milliseconds. */
export function rolloutAfterRowOf(
  object: KubeObjectData,
  kind: RestartedKind,
  setBy: DateSetBy,
  machines: RestartedMachines,
  now: number,
  ahead: number,
): RolloutAfterRow {
  const start = startOf(fieldsOf(fieldsOf(object.spec)?.rollout)?.after);
  const passed = start?.instant !== undefined && !isAhead(start, now + ahead);

  return {
    date: start === undefined ? undefined : { time: start.time, passed },
    count:
      !passed || typeof machines === "string"
        ? undefined
        : RESTART_WORDS.createdSince(createdSince(machines, start.instant), countOf(fieldsOf(object.spec)?.replicas)),
    asked: askedOf(kind, setBy, start, afterOf(object.spec)),
    tooltip: [
      RESTART_WORDS.note,
      ...(strategyOf(object, kind).type === "on-delete" ? [RESTART_WORDS.noteOnDelete] : []),
    ],
    at: start?.instant === undefined || passed ? undefined : start.instant - ahead,
  };
}

/** The date that the topology asks while the object has another, or none: compared as instants, else as written. */
function askedOf(
  kind: RestartedKind,
  setBy: DateSetBy,
  has: Start | undefined,
  written: string | null,
): RolloutAfterRow["asked"] {
  if (setBy.by !== "topology" || setBy.after === written) return undefined;

  const asks = startOf(setBy.after);

  if (asks === undefined || (asks.instant !== undefined && asks.instant === has?.instant)) return undefined;
  return { before: RESTART_WORDS.askedBefore, time: asks.time, after: RESTART_WORDS.askedAfter(kind) };
}

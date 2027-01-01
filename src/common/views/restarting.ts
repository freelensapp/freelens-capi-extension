/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Who may be restarted, what a restart writes and says, and how far it is (SPEC-0020): pure functions of an object, of
// what its view computed for it, of its Cluster and of its Machines as the view read them. `restart-button.tsx` and
// `rollout-after.tsx` draw what they give. An instant in a sentence is the date as the object has it, which
// `DatedText` of `marks.tsx` draws in the time of the host.

import { parseTime } from "../parsers/time";
import {
  drainWords,
  fieldOfControlPlane,
  fieldOfEntry,
  holdLineOf,
  isDeleting,
  isDoing,
  newMachineHoldOf,
  topologyFactsOf,
  writeTargetOf,
} from "./action-facts";
import { startOf } from "./certificates";
import { conditionOf } from "./cluster-cells";
import { isManagedBy, lastManagerOf, lastManagerOfEntry } from "./managed-fields";
import { countOf, fieldsOf, labelOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { MACHINE_DEPLOYMENT_WORKERS, TOPOLOGY_OWNED } from "./replica-cells";
import { templateFieldsOf } from "./replica-sections";
import { isCurrent } from "./revisions";
import { RESTART_WORDS, SCALE_WORDS } from "./words";
import { SERVER_NOW } from "./write-requests";

import type { KubeObjectData, ObjectStatus } from "../status/index";
import type { FieldOfTopology, NewMachineHold, ReadControlPlane, TopologyFacts, TopologyPlace } from "./action-facts";
import type { Start } from "./certificates";
import type { Time } from "./cluster-cells";
import type { DeploymentSetRow, InputState, MachineClusterInput } from "./context";
import type { MemberResult, MemberRows } from "./control-plane-members";
import type { FieldPatch, WriteTarget } from "./write-requests";

/** The kinds that have the button (P1). */
export type RestartedKind = "MachineDeployment" | "KubeadmControlPlane";

/** Who sets the date of an object (SPEC-0020, "What is written"), from its label, its Cluster and its managed fields. */
export type DateSetBy =
  /** No topology, or one whose entry sets no date: the object is written. */
  | { readonly by: "nobody" }
  | { readonly by: "unset-topology" }
  /** The entry of the topology sets it, `after` as written there: the Cluster is written. */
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
  /** Of a MachineDeployment: the control plane of its Cluster, where the view read it. */
  readonly controlPlane: ReadControlPlane | undefined;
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
  /** Those of them that were created before the date that is written over, once it has passed. */
  readonly older: number;
  /** `spec.replicas`, 1 for one that is not set, the default of the project. */
  readonly replicas: number;
  readonly strategy: RestartStrategy;
  readonly rollingOut: boolean;
  /** The Cluster is Upgrading, by the model, and the object has not its version yet. */
  readonly beforeItsUpgrade: boolean;
  /** What of the control plane holds new Machines back, of a KubeadmControlPlane its own (SPEC-0018, F11, F12). */
  readonly controlPlane: NewMachineHold | undefined;
  /** Of a KubeadmControlPlane: its health, when it is not Healthy. */
  readonly health?: string;
  readonly nodeDrainSeconds: number | undefined;
  /** Who else writes the date, each a sentence (G3). */
  readonly writers: readonly string[];
  /** Who wrote it last, a sentence too: of the date that the view has, and of none that an answer gave since. */
  readonly lastManager?: string;
  /** Of an object whose date the topology sets, and of it alone. */
  readonly topology?: TopologyFacts;
}

export interface OfferedRestart {
  readonly state: "offered";
  readonly object: RestartedObject;
  readonly target: WriteTarget;
  /** The date where it is written, as it was read, null for one that is not set: never parsed and written again. */
  readonly from: string | null;
  readonly facts: RestartFacts;
  /** Where the topology sets the date: `target` is the Cluster then, and `from` the date of the entry (P2, G2). */
  readonly place?: TopologyPlace;
  /** The date of the object itself, which has that of the topology only once it was given it. */
  readonly own: string | null;
  /** The Machines that `facts` counts, those that are not deleting; undefined while they were not read. */
  readonly counted: readonly RestartedMachine[] | undefined;
}

export type Restart =
  /** The button is off, and says why (P4); `gone`: the object left the store. */
  | {
      readonly state: "off";
      readonly object: RestartedObject;
      readonly why: string;
      readonly gone: boolean;
      /** `why` is that the Cluster was not read, and the Clusters were: a confirmation that was open says it is gone. */
      readonly clusterNotFound?: true;
    }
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
  /** The instant, by the clock of the computer, at which the row or its button says something else, for the view. */
  readonly at: number | undefined;
}

const RESOURCES: Readonly<Record<RestartedKind, string>> = {
  MachineDeployment: "machinedeployments",
  KubeadmControlPlane: "kubeadmcontrolplanes",
};

/** The manager as which the topology writes (F7). */
const TOPOLOGY_MANAGER = "capi-topology";

/** From the control plane, or from an entry of the workers, of a topology. */
const ROLLOUT_AFTER = "/rollout/after";

/** The date of an object that no topology dates. */
const OWN_DATE: TopologyPlace = { guards: [], path: "/spec/rollout/after", label: "spec.rollout.after" };

/** Who sets the date of an object, the entry of a MachineDeployment being found by its name (P2, F7). */
export function dateSetByOf(object: KubeObjectData, kind: RestartedKind, cluster: MachineClusterInput): DateSetBy {
  if (labelOf(object, TOPOLOGY_OWNED) === undefined) return { by: "nobody" };
  if (cluster === "pending") return { by: "loading" };
  if (typeof cluster === "string") return { by: "not-read" };

  if (fieldsOf(fieldsOf(cluster.object.spec)?.topology) === undefined) return { by: "no-entry" };

  // A topology need not write its control plane, which sets nothing then.
  const field = fieldOf(object, kind, cluster.object);

  if (field === undefined) return { by: "no-entry" };

  const after = dateOf(field.value);

  if (after !== null) return { by: "topology", after };
  // Of the class of a control plane alone: a MachineDeployment has the date of its own entry (F7).
  return kind === "KubeadmControlPlane" && isManagedBy(object, "rolloutAfter", TOPOLOGY_MANAGER)
    ? { by: "class" }
    : { by: "unset-topology" };
}

/** The date of an object in the topology of its Cluster, set or not; undefined when that has no entry for it (P2). */
function fieldOf(object: KubeObjectData, kind: RestartedKind, cluster: KubeObjectData): FieldOfTopology | undefined {
  return kind === "KubeadmControlPlane"
    ? fieldOfControlPlane(cluster, ROLLOUT_AFTER)
    : fieldOfEntry(object, MACHINE_DEPLOYMENT_WORKERS, cluster, ROLLOUT_AFTER);
}

/** `spec.rollout.after` of an object as written, null for one that is not set. */
function afterOf(spec: unknown): string | null {
  return dateOf(fieldsOf(fieldsOf(spec)?.rollout)?.after);
}

/** A date as written, null for one that is not set, or that is no text. */
function dateOf(value: unknown): string | null {
  return textOf(value) || null;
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

/** The creation of an object, in milliseconds; undefined for one that has no date that can be read. */
export function createdAt(object: KubeObjectData): number | undefined {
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
  const { kind, setBy } = row;
  const read = typeof cluster === "object" ? cluster.object : undefined;
  const restarted: RestartedObject = {
    kind,
    namespace: namespaceOf(object) ?? "",
    name: nameOf(object) ?? "",
    cluster: read !== undefined ? nameOf(read) : textOf(fieldsOf(object.spec)?.clusterName),
  };

  const topology = setBy.by === "topology" && read !== undefined ? topologyFactsOf(read, row.clusterStatus) : undefined;
  const why = whyOff(object, row, read, topology, machines, now);

  if (why !== undefined) {
    const clusterNotFound = cluster === "not-found" && why === RESTART_WORDS.clusterNotRead;

    return { state: "off", object: restarted, why, gone: false, ...(clusterNotFound ? { clusterNotFound } : {}) };
  }

  const own = afterOf(object.spec);
  const counted = typeof machines === "string" ? undefined : standing(machines);
  const from = setBy.by === "topology" ? setBy.after : own;
  const facts = { ...factsOf(object, row, read), ...countsOf(counted, own, from, now) };

  if (setBy.by !== "topology") {
    return {
      state: "offered",
      object: restarted,
      target: writeTargetOf(object, kind, RESOURCES[kind]),
      from,
      facts,
      own,
      counted,
    };
  }

  const field = read === undefined ? undefined : fieldOf(object, kind, read);

  // The row found the entry in the same Cluster: this is for a caller whose two answers are of two reads.
  if (field === undefined || topology === undefined) {
    return { state: "off", object: restarted, why: RESTART_WORDS.noTopologyEntry, gone: false };
  }
  return {
    state: "offered",
    object: restarted,
    target: field.target,
    from,
    facts: { ...facts, topology },
    place: field.place,
    own,
    counted,
  };
}

/**
 * The same restart from the date that an answer of the API server gave, before the view has it (SPEC-0018, "The live
 * value"); `given` is undefined for none, and `now` is by the clock of the API server. One that is ahead turns the
 * button off (P4), and the Machines are counted by it (P5). Who wrote that one is not known.
 */
export function restartFrom(restart: Restart, given: FieldPatch["from"] | undefined, now: number): Restart {
  if (given === undefined || restart.state === "off") return restart;

  const { place, ...rest } = restart;
  const { object, counted } = rest;
  const from = dateOf(given);

  if (from !== null && isAhead(startOf(from), now)) {
    return { state: "off", object, why: RESTART_WORDS.ahead(from), gone: false };
  }

  const own = place === undefined ? from : rest.own;
  const facts = { ...rest.facts, ...countsOf(counted, own, from, now), lastManager: undefined };

  // A topology that has the date no more does not set it: that of the object is another write (P2).
  return { ...rest, from, facts, own, ...(place === undefined || from === null ? {} : { place }) };
}

/** The first case of "When it is off" that holds (P4); `topology` is of an object whose date the topology sets. */
function whyOff(
  object: KubeObjectData,
  { kind, status, setBy }: RestartRow,
  cluster: KubeObjectData | undefined,
  topology: TopologyFacts | undefined,
  machines: RestartedMachines,
  now: number,
): string | undefined {
  const spec = fieldsOf(object.spec);

  if (isDeleting(object) || (cluster !== undefined && isDeleting(cluster))) return RESTART_WORDS.deleting;
  if (setBy.by === "loading") return RESTART_WORDS.clusterLoading;
  if (setBy.by === "not-read") return RESTART_WORDS.clusterNotRead;
  if (setBy.by === "no-entry") return RESTART_WORDS.noTopologyEntry;
  if (setBy.by === "class") return RESTART_WORDS.setByClass;
  if (isDoing(status, "Paused")) return RESTART_WORDS.paused;
  // The field alone says it: `Paused` of the object stays False.
  if (kind === "MachineDeployment" && spec?.paused === true) return RESTART_WORDS.rolloutsPaused;
  // Its annotation holds the topology alone, and no object of the Cluster.
  if (topology?.paused === true) return RESTART_WORDS.topologyPaused;

  // That of the topology first, which takes the place of the other. A text that is no instant is neither passed nor ahead.
  const ahead = [setBy.by === "topology" ? setBy.after : null, afterOf(spec)].find((date) =>
    isAhead(startOf(date), now),
  );

  if (typeof ahead === "string") return RESTART_WORDS.ahead(ahead);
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

/** The counts of the confirmation, by the date that the object has and by the one that is written over. */
function countsOf(
  counted: readonly RestartedMachine[] | undefined,
  own: string | null,
  from: string | null,
  now: number,
): Pick<RestartFacts, "machines" | "made" | "older"> {
  // The line is about the date that is written over, which the object may not have yet.
  const isOlder = isFromBefore(from, now);
  // Never new, whatever the cluster still says of them in the second after a restart (F2, F12): by the date that the
  // object has, the one that the rollout began with.
  const isLeft = isFromBefore(own, now);

  return {
    machines: counted?.length,
    made: counted?.filter((machine) => machine.isNew && !isLeft(machine)).length,
    older: counted?.filter(isOlder).length ?? 0,
  };
}

function factsOf(
  object: KubeObjectData,
  { kind, status, setBy, clusterStatus, controlPlane }: RestartRow,
  cluster: KubeObjectData | undefined,
): Omit<RestartFacts, "machines" | "made" | "older"> {
  const spec = fieldsOf(object.spec);
  const template = kind === "KubeadmControlPlane" ? spec?.machineTemplate : spec?.template;
  const version = kind === "KubeadmControlPlane" ? spec?.version : fieldsOf(fieldsOf(spec?.template)?.spec)?.version;
  const wanted = fieldsOf(fieldsOf(cluster?.spec)?.topology)?.version;
  const last = lastWriterOf(object, kind, setBy, cluster);

  return {
    replicas: replicasOf(object),
    strategy: strategyOf(object, kind),
    // Of the status model alone, as every state that a confirmation says.
    rollingOut: isDoing(status, "Rolling out"),
    beforeItsUpgrade: setBy.by === "unset-topology" && isDoing(clusterStatus, "Upgrading") && version !== wanted,
    controlPlane: newMachineHoldOf(cluster, kind === "KubeadmControlPlane" ? { object, status } : controlPlane, object),
    health: kind === "KubeadmControlPlane" ? unhealthyWord(status) : undefined,
    nodeDrainSeconds: templateFieldsOf(template).nodeDrainTimeoutSeconds,
    writers: [
      ...(setBy.by === "topology" ? [RESTART_WORDS.setByTopology(kind)] : []),
      ...(setBy.by === "unset-topology" ? [RESTART_WORDS.unsetByTopology] : []),
    ],
    ...(last === undefined ? {} : { lastManager: RESTART_WORDS.lastManager(last) }),
  };
}

/** Whether a Machine was created before a date that has passed. */
function isFromBefore(date: string | null, now: number): (machine: RestartedMachine) => boolean {
  const start = startOf(date);
  const passed = isAhead(start, now) ? undefined : start?.instant;

  return ({ created }) => passed !== undefined && created !== undefined && created < passed;
}

/**
 * Whether the date of an object has passed over Machines from before it, which the pause of its rollouts holds back
 * (F2); undefined where it has passed and they were not read.
 */
export function isDatePassedOver(
  object: KubeObjectData,
  machines: RestartedMachines,
  now: number,
): boolean | undefined {
  const date = afterOf(object.spec);
  const start = startOf(date);

  if (start?.instant === undefined || isAhead(start, now)) return false;
  return typeof machines === "string" ? undefined : standing(machines).some(isFromBefore(date, now));
}

/** The last manager of the date where it is written: of the object, or of its place in the topology (G3). */
function lastWriterOf(
  object: KubeObjectData,
  kind: RestartedKind,
  setBy: DateSetBy,
  cluster: KubeObjectData | undefined,
): string | undefined {
  if (setBy.by !== "topology" || cluster === undefined) return lastManagerOf(object, "rolloutAfter");
  if (kind === "KubeadmControlPlane") return lastManagerOf(cluster, "topologyControlPlaneRolloutAfter");

  const { list, nameLabel } = MACHINE_DEPLOYMENT_WORKERS;
  const name = labelOf(object, nameLabel);

  return name === undefined ? undefined : lastManagerOfEntry(cluster, list, name, "rolloutAfter");
}

/** The health of a control plane that is not Healthy, as a word in a sentence. */
function unhealthyWord({ health: { health } }: ObjectStatus): string | undefined {
  return health === "none" || health === "Healthy" ? undefined : health.toLowerCase();
}

/** The same restart once the object left the store: off, and gone. */
export function goneRestart({ object }: Restart): Restart {
  return { state: "off", object, why: RESTART_WORDS.gone(object.kind), gone: true };
}

/**
 * What a restart writes, and what the confirmation says of it (P5, P6). `opened` is the restart as the confirmation
 * opened: one whose date is in another place by now is a problem, never a silent change of target.
 */
export function restartPlanOf(restart: Restart, clock: "server" | "computer", opened: Restart = restart): RestartPlan {
  if (restart.state === "off") {
    // It was there as the confirmation opened: a button that is off from the start says only that it was not read.
    if (restart.clusterNotFound === true && opened.state === "offered") {
      return emptyPlan({ gone: RESTART_WORDS.gone("Cluster") });
    }
    // The date that the topology gave a control plane stays on it until the topology takes it off, and reads as one of
    // the class until then: the confirmation knew whose it is.
    if (opened.state === "offered" && opened.place !== undefined && restart.why === RESTART_WORDS.setByClass) {
      return emptyPlan({ problem: RESTART_WORDS.notSetByTopologyNow });
    }
    return emptyPlan(restart.gone ? { gone: restart.why } : { problem: restart.why });
  }
  if (opened.state === "offered" && opened.place?.label !== restart.place?.label) {
    return emptyPlan({
      problem: restart.place === undefined ? RESTART_WORDS.notSetByTopologyNow : RESTART_WORDS.setByTopologyNow,
    });
  }

  const { object, target, from, facts, place } = restart;
  const { kind, name } = object;
  const onDelete = facts.strategy.type === "on-delete";

  return {
    writes: [
      {
        verb: "patch",
        target,
        ...(place ?? OWN_DATE),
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
      ...topologyWords(kind, facts.topology, onDelete),
      ...(facts.controlPlane === undefined ? [] : [holdLineOf(SCALE_WORDS, facts.controlPlane, kind)]),
      ...(facts.health === undefined ? [] : [RESTART_WORDS.controlPlaneHealth(facts.health)]),
    ],
    others: facts.lastManager === undefined ? facts.writers : [...facts.writers, facts.lastManager],
    othersTitle: RESTART_WORDS.writers,
    notUndone: [onDelete ? RESTART_WORDS.notUndoneOnDelete : RESTART_WORDS.notUndone],
    ...(isNameTyped(kind, facts) ? { typedName: name } : {}),
    confirm: RESTART_WORDS.button,
    accepted: onDelete ? RESTART_WORDS.acceptedOnDelete(name) : RESTART_WORDS.accepted(facts.machines, kind, name),
    acceptedLate: RESTART_WORDS.acceptedLate(kind, name),
  };
}

/** A confirmation that writes nothing any more. */
function emptyPlan(why: Pick<RestartPlan, "problem" | "gone">): RestartPlan {
  return {
    ...why,
    writes: [],
    then: [],
    others: [],
    notUndone: [],
    confirm: RESTART_WORDS.button,
    accepted: "",
    acceptedLate: "",
  };
}

/** What holds the date in the topology before the object has it; under OnDelete nothing starts by itself then (F11). */
function topologyWords(kind: RestartedKind, topology: TopologyFacts | undefined, onDelete: boolean): readonly string[] {
  if (topology === undefined) return [];

  const { upgrading, deferred, failing } = topology;
  const words: string[] = [];

  // One that is deferred is Upgrading too, and says more.
  if (deferred) {
    words.push(onDelete ? RESTART_WORDS.upgradeDeferredOnDelete(kind) : RESTART_WORDS.upgradeDeferred(kind));
  } else if (upgrading) {
    words.push(onDelete ? RESTART_WORDS.topologyUpgradingOnDelete(kind) : RESTART_WORDS.topologyUpgrading(kind));
  }
  if (failing) words.push(onDelete ? RESTART_WORDS.topologyFailingOnDelete : RESTART_WORDS.topologyFailing);
  return words;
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
  // Once that of the topology has passed the button goes on, though the words of the row stay.
  const waits = [start, setBy.by === "topology" ? startOf(setBy.after) : undefined].flatMap((each) =>
    each?.instant !== undefined && isAhead(each, now + ahead) ? [each.instant - ahead] : [],
  );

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
    at: waits.length === 0 ? undefined : Math.min(...waits),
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

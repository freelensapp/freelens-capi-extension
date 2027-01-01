/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pause of the rollouts of a MachineDeployment (SPEC-0019, P7): what its row Rollouts says, which of "Pause rollouts"
// and "Resume rollouts" it ends with, and what each writes and says: pure functions of the object, of what its view
// computed for it and of its Cluster as the view read it. `rollouts-item.tsx` draws them. The pause of a whole Cluster
// is in `pause.ts`.

import { holdLineOf, isDeleting, isDoing, newMachineHoldOf, versionHoldOf, writeTargetOf } from "./action-facts";
import { lastManagerOf } from "./managed-fields";
import { countOf, fieldsOf, labelOf, nameOf, namespaceOf, textOf } from "./objects";
import { reportedVersions, TOPOLOGY_OWNED } from "./replica-cells";
import { createdAt, isDatePassedOver, machinesOfSets, strategyOf } from "./restarting";
import { isCurrent, revisionOf } from "./revisions";
import {
  MACHINE_DEPLOYMENT_DETAIL_WORDS,
  MACHINE_DEPLOYMENT_WORDS,
  PAUSE_ACTION_WORDS,
  ROLLOUT_PAUSE_WORDS,
  SCALE_WORDS,
} from "./words";

import type { KubeObjectData, ObjectStatus } from "../status/index";
import type { NewMachineHold, ReadControlPlane } from "./action-facts";
import type { DeploymentSetRow, InputState, MachineClusterInput } from "./context";
import type { PausePlan } from "./pause";
import type { FieldPatch, WriteTarget } from "./write-requests";

export type RolloutsVerb = "pause" | "resume";

/** What the row Rollouts says, before its button and under it. */
export interface RolloutsRow {
  readonly value: string;
  readonly remarks: readonly string[];
}

/** What the view of a MachineDeployment computed for it already, so that the row and the action never disagree. */
export interface RolloutsInput {
  readonly status: ObjectStatus;
  /** What the model computed for its Cluster, whose Upgrading is asked; undefined while that was not read. */
  readonly clusterStatus: ObjectStatus | undefined;
  /** The control plane of its Cluster, for what holds back the Machines that a Resume asks for; undefined while not read. */
  readonly controlPlane: ReadControlPlane | undefined;
  /** Its MachineSets with their Machines, or how they are not given. */
  readonly sets: readonly DeploymentSetRow[] | InputState;
  /** By the clock of the API server, in milliseconds. */
  readonly now: number;
}

export interface RolloutsObject {
  readonly kind: "MachineDeployment";
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
}

/** What becomes of a rollout that is on once the rollouts are paused (F12). */
export type RolloutUnderPause =
  /** The current MachineSet asks for no Machine yet, and the number goes back to the older ones. */
  | "stops-before-the-first"
  | "stops-halfway"
  /** Its last step goes on, and the older Machines that are still asked for go once all the new ones are available. */
  | "ends-once-available"
  /** The same, with no older one that is asked for any more. */
  | "ends";

/** What "What the confirmation says" reads, each as the model or the object gives it. */
export interface RolloutsFacts {
  /** The counters of the status; undefined while they are not written, or may be older than what waits. */
  readonly machines: { readonly upToDate: number; readonly all: number } | undefined;
  readonly rollingOut: boolean;
  /** By what its MachineSets ask for, whether a rollout is on or not. */
  readonly underPause: RolloutUnderPause;
  /** The upgrade of its Cluster is on, and waits for this MachineDeployment (`upgradeNeeds`). */
  readonly upgradeWaits: boolean;
  readonly onDelete: boolean;
  /** Its Cluster, or its own annotation, pauses it whole. */
  readonly pausedWhole: boolean;
  /** Its date for a rollout has passed over Machines that are older; undefined while that is not known. */
  readonly datePassed: boolean | undefined;
  /** The number that it asks for and that of its Machines, while the difference waits for the resume. */
  readonly waiting: { readonly wanted: number; readonly has: number } | undefined;
  /** What holds back the new Machines of the template of now, which a Resume asks for (SPEC-0018, F12). */
  readonly hold: NewMachineHold | undefined;
  /** What holds back those of the older MachineSet that gets the number back, where the pause stops before the first. */
  readonly olderHold: HoldUnderPause | undefined;
  /** Who else writes the field (SPEC-0018, G3). */
  readonly manager: string | undefined;
}

export interface OfferedRollouts {
  readonly state: "offered";
  readonly verb: RolloutsVerb;
  readonly object: RolloutsObject;
  readonly target: WriteTarget;
  /** `spec.paused` as it is now, null for one that is not set. */
  readonly from: boolean | null;
  readonly facts: RolloutsFacts;
}

export type RolloutsPause =
  /** The button is off, and says why; `gone`: the object left the store. */
  | {
      readonly state: "off";
      readonly verb: RolloutsVerb;
      readonly object: RolloutsObject;
      readonly why: string;
      readonly gone: boolean;
    }
  | OfferedRollouts;

/** `spec.paused`, null for one that is not set. */
function fieldOf(deployment: KubeObjectData): boolean | null {
  const paused = fieldsOf(deployment.spec)?.paused;

  return typeof paused === "boolean" ? paused : null;
}

/** The MachineSets of a MachineDeployment, as far as the pause looks at them, or how they are not given. */
export type PausedSets = readonly { readonly set: KubeObjectData }[] | InputState;

/** The number that a MachineDeployment or a MachineSet asks for. */
function askedOf(object: KubeObjectData): number {
  return countOf(fieldsOf(object.spec)?.replicas) ?? 0;
}

/** Those that ask for some Machine: a new number goes to no other while there is one. */
function activeOf(sets: readonly KubeObjectData[]): readonly KubeObjectData[] {
  return sets.filter((set) => askedOf(set) > 0);
}

/** Whether a new number waits for the resume of the rollouts: it does, it may, or nothing holds it. */
export type HeldScaling = "holds" | "may" | "no";

/**
 * Whether the pause of its rollouts holds a new number of a MachineDeployment, which it does under OnDelete alone
 * (F12). Among several MachineSets with Machines only RollingUpdate gives a number to one, and one that is alone gets it
 * whole (core/reconcilers/machinedeployment/machinedeployment_sync.go:115-221). Under OnDelete an older one makes no
 * Machine, so a higher number waits there too (machinedeployment_rollout_planner.go:207-208). Where the MachineSets are
 * not given it goes by the counters, which do not tell the two.
 */
export function heldScalingOf(deployment: KubeObjectData, status: ObjectStatus, sets?: PausedSets): HeldScaling {
  if (fieldOf(deployment) !== true || strategyOf(deployment, "MachineDeployment").type !== "on-delete") return "no";
  if (typeof sets !== "object") {
    const machines = machinesOf(deployment, status);

    return machines !== undefined && machines.upToDate >= machines.all ? "no" : "may";
  }

  const all = sets.map(({ set }) => set);
  const active = activeOf(all);

  if (active.length > 1) return "holds";
  return (active.length === 1 ? active : all).some((set) => isCurrent(set, deployment)) ? "no" : "may";
}

/** What a new number meets while the rollouts of a MachineDeployment are paused under RollingUpdate (F12). */
export interface PausedScaling {
  /** The MachineSet that makes the Machines of a higher one; undefined where it has none, or they are not given. */
  readonly grows: KubeObjectData | undefined;
  /** How many Machines its MachineSets ask for over its own number, as a rollout that stopped halfway leaves them. */
  readonly over: number;
}

/**
 * The same, by what the controller does at each pass while they are paused, when it makes no MachineSet for a new
 * template: the whole of what a number adds goes to the one that asks for some Machine; with none of them to the current
 * one, else to the newest; and with more than one to the largest, the newer of two that are as large
 * (core/reconcilers/machinedeployment/machinedeployment_sync.go:115-221;
 * core/reconcilers/machinedeployment/mdutil/util.go:96-103, 260-280). Undefined while nothing pauses them, and under
 * OnDelete, whose number waits (`heldScalingOf`).
 */
export function pausedScalingOf(deployment: KubeObjectData, sets?: PausedSets): PausedScaling | undefined {
  if (fieldOf(deployment) !== true || strategyOf(deployment, "MachineDeployment").type === "on-delete")
    return undefined;
  if (typeof sets !== "object") return { grows: undefined, over: 0 };

  const active = activeOf(sets.map(({ set }) => set));

  return {
    grows: makerUnderPauseOf(deployment, sets),
    over: active.length > 1 ? Math.max(0, sumOf(active) - askedOf(deployment)) : 0,
  };
}

/** The MachineSet that makes the new Machines while the rollouts are paused; undefined where there is none to. */
function makerUnderPauseOf(deployment: KubeObjectData, sets: PausedSets): KubeObjectData | undefined {
  const all = typeof sets === "object" ? sets.map(({ set }) => set) : [];
  const active = activeOf(all);

  return active.length === 0
    ? (all.find((set) => isCurrent(set, deployment)) ?? largestOf(all, "grows"))
    : largestOf(active, "grows");
}

/** What holds back a new Machine while the rollouts are paused: a check that every one waits for, or an older version. */
export type HoldUnderPause =
  | NewMachineHold
  /**
   * `own` is the version of the older MachineSet that makes it, which a check refuses. `templateToo`: it refuses that of
   * the template too, so that the resume alone brings none.
   */
  | {
      readonly state: "older-version";
      readonly own: string;
      readonly plane: string;
      readonly templateToo?: true;
    };

/**
 * The same of a MachineDeployment: what holds back the MachineSet that makes the new ones, `maker`, since the checks look
 * at the version and at the annotation of that one (core/reconcilers/machineset/machineset_preflight.go:48-132). Where it
 * is not known, only what is the same for each.
 */
export function holdUnderPauseOf(
  cluster: KubeObjectData | undefined,
  controlPlane: ReadControlPlane | undefined,
  deployment: KubeObjectData,
  maker: KubeObjectData | undefined,
): HoldUnderPause | undefined {
  const hold = newMachineHoldOf(cluster, controlPlane, maker ?? deployment);

  if (typeof hold !== "object" || hold.state !== "versions") return hold;
  if (maker === undefined) return undefined;
  // That of the current one ends when the two versions are the same. An older one keeps its own until the resume.
  if (isCurrent(maker, deployment)) return hold;
  return {
    ...hold,
    state: "older-version",
    ...(versionHoldOf(cluster, controlPlane, deployment) === undefined ? {} : { templateToo: true }),
  };
}

/** The line of it, in a confirmation of a scaling or of a pause. */
export function holdUnderPauseLineOf(hold: HoldUnderPause, kind: string): string {
  return isOlderVersion(hold)
    ? SCALE_WORDS.olderVersionHolds(hold.own, hold.plane, hold.templateToo === true)
    : holdLineOf(SCALE_WORDS, hold, kind);
}

export function isOlderVersion(
  hold: HoldUnderPause | undefined,
): hold is Extract<HoldUnderPause, { readonly state: "older-version" }> {
  return typeof hold === "object" && hold.state === "older-version";
}

/** What some MachineSets ask for together. */
function sumOf(sets: readonly KubeObjectData[]): number {
  return sets.reduce((sum, set) => sum + askedOf(set), 0);
}

/** The largest of some, of two that are as large the newer one when it grows and the older one when it shrinks. */
function largestOf(sets: readonly KubeObjectData[], change: "grows" | "shrinks"): KubeObjectData | undefined {
  const most = Math.max(...sets.map(askedOf));
  const byAge = sets
    .filter((set) => askedOf(set) === most)
    .sort((one, other) => (createdAt(one) ?? 0) - (createdAt(other) ?? 0));

  return byAge.at(change === "grows" ? -1 : 0);
}

/**
 * The row of a MachineDeployment. One that is paused as a whole too does not scale, and the row says nothing of its
 * scaling.
 */
export function rolloutsRowOf(
  deployment: KubeObjectData,
  status: ObjectStatus,
  sets: RolloutsInput["sets"],
): RolloutsRow {
  if (fieldOf(deployment) !== true) return { value: ROLLOUT_PAUSE_WORDS.notPaused, remarks: [] };

  const scaling =
    heldScalingOf(deployment, status, sets) === "no"
      ? MACHINE_DEPLOYMENT_DETAIL_WORDS.stillScales
      : ROLLOUT_PAUSE_WORDS.mayNotScale;
  // They were read, and none is the current one, which alone repairs (F12).
  const noneCurrent =
    typeof sets === "object" && sets.length > 0 && !sets.some(({ set }) => isCurrent(set, deployment));

  return {
    value: MACHINE_DEPLOYMENT_WORDS.rolloutPaused,
    remarks: [
      ...(isDoing(status, "Paused") ? [] : [scaling]),
      ...(noneCurrent ? [ROLLOUT_PAUSE_WORDS.noneRepaired] : []),
    ],
  };
}

/** Which action the row ends with, on or off with why, and what it rests on ("Where the actions are"). */
export function rolloutsPauseOf(
  deployment: KubeObjectData,
  { status, clusterStatus, controlPlane, sets, now }: RolloutsInput,
  cluster: MachineClusterInput,
): RolloutsPause {
  const from = fieldOf(deployment);
  const verb = from === true ? "resume" : "pause";
  const object: RolloutsObject = {
    kind: "MachineDeployment",
    namespace: namespaceOf(deployment) ?? "",
    name: nameOf(deployment) ?? "",
    cluster: typeof cluster === "object" ? nameOf(cluster.object) : textOf(fieldsOf(deployment.spec)?.clusterName),
  };

  // For a deletion alone: no topology sets the field (F10), so a Cluster that was not read leaves the button on.
  if (isDeleting(deployment) || (typeof cluster === "object" && isDeleting(cluster.object))) {
    return { state: "off", verb, object, why: ROLLOUT_PAUSE_WORDS.deleting, gone: false };
  }

  const pausedWhole = isDoing(status, "Paused");
  const underPause = rolloutUnderPauseOf(deployment, sets);
  // A pause of the whole stops that too.
  const endsAnyway = !pausedWhole && (underPause === "ends" || underPause === "ends-once-available");
  const clusterObject = typeof cluster === "object" ? cluster.object : undefined;

  return {
    state: "offered",
    verb,
    object,
    target: writeTargetOf(deployment, "MachineDeployment", "machinedeployments"),
    from,
    facts: {
      machines: machinesOf(deployment, status),
      rollingOut: isDoing(status, "Rolling out"),
      underPause,
      upgradeWaits: isDoing(clusterStatus, "Upgrading") && upgradeNeeds(deployment, cluster, endsAnyway),
      onDelete: strategyOf(deployment, "MachineDeployment").type === "on-delete",
      pausedWhole,
      datePassed: isDatePassedOver(deployment, machinesOfSets(sets, deployment), now),
      waiting: waitingOf(deployment, status, sets),
      hold: newMachineHoldOf(clusterObject, controlPlane, deployment),
      olderHold:
        underPause === "stops-before-the-first"
          ? holdUnderPauseOf(clusterObject, controlPlane, deployment, makerUnderPauseOf(deployment, sets))
          : undefined,
      manager: lastManagerOf(deployment, "paused"),
    },
  };
}

/**
 * What becomes of the rollout that is on once the rollouts are paused, by what the controller does then. Once no older
 * MachineSet asks for a Machine the current one gets the number whole; while the current one asks for none the older ones
 * get it back; and once the current one asks for just the number, the older ones go as soon as all its Machines are
 * available. Before that, under RollingUpdate, what they ask for together is brought to the number and its surge over the
 * largest of them, which can be the current one: it reaches the number so, or passes it
 * (core/reconcilers/machinedeployment/machinedeployment_sync.go:115-221;
 * core/reconcilers/machinedeployment/mdutil/util.go:80-103, 260-280, 705-718).
 */
function rolloutUnderPauseOf(deployment: KubeObjectData, sets: PausedSets): RolloutUnderPause {
  // With none that was read, what a pause does to most of them.
  if (typeof sets !== "object" || sets.length === 0) return "stops-halfway";

  const all = sets.map(({ set }) => set);
  const active = activeOf(all);
  const current = all.find((set) => isCurrent(set, deployment));

  if (current !== undefined && active.every((set) => set === current)) return "ends";
  if (current === undefined || askedOf(current) === 0) return "stops-before-the-first";

  const wanted = askedOf(deployment);
  const strategy = strategyOf(deployment, "MachineDeployment");
  const change = strategy.type === "rolling" ? wanted + strategy.surge - sumOf(active) : 0;
  const isLargest = largestOf(active, change > 0 ? "grows" : "shrinks") === current;

  return askedOf(current) + (isLargest ? change : 0) === wanted ? "ends-once-available" : "stops-halfway";
}

/**
 * Whether an upgrade of its Cluster still has to pass by this MachineDeployment: one of the topology, since it goes over
 * no other, that has not the version of the topology yet, or some of whose Machines are not reported at that version, as
 * the project tells it (internal/topology/check/upgrade.go:34-66). With no count of its Machines it is taken to. One
 * whose rollout to that version ends during the pause too keeps nothing waiting.
 */
function upgradeNeeds(deployment: KubeObjectData, cluster: MachineClusterInput, endsAnyway: boolean): boolean {
  if (labelOf(deployment, TOPOLOGY_OWNED) === undefined) return false;

  const wanted = typeof cluster === "object" ? fieldsOf(fieldsOf(cluster.object.spec)?.topology)?.version : undefined;
  const version = fieldsOf(fieldsOf(fieldsOf(deployment.spec)?.template)?.spec)?.version;
  const status = fieldsOf(deployment.status);
  const all = countOf(status?.replicas);
  const there = reportedVersions(status?.versions)
    .filter((each) => each.version === version)
    .reduce((sum, { count = 0 }) => sum + count, 0);

  return version !== wanted || (!endsAnyway && (all === undefined || there < all));
}

/**
 * How many Machines are up to date, as the section Replicas counts them. For a moment after a change its counters are
 * those of before, and equal: they are not taken while the spec is newer than the status, nor when a change waits. Under
 * the pause the revision says it first: the controller empties it for a change with no MachineSet, before it writes the
 * generation that it saw (machinedeployment_controller.go:486-487; util/patch/patch.go:167-183).
 */
function machinesOf(deployment: KubeObjectData, status: ObjectStatus): RolloutsFacts["machines"] {
  const counters = fieldsOf(deployment.status);
  const all = countOf(counters?.replicas);
  const upToDate = countOf(counters?.upToDateReplicas);
  // Under OnDelete the model says it in a note, and never as an activity (SPEC-0003, P4).
  const waits =
    revisionOf(deployment) === "" ||
    isDoing(status, "Rollout paused") ||
    status.notes.some(({ code }) => code === "machines-differ-from-spec");

  if (all === undefined || upToDate === undefined || status.pause.changed !== "no") return undefined;
  return upToDate >= all && waits ? undefined : { upToDate, all };
}

/**
 * The number that waits for the resume beside that of its Machines, by a status that is not older than the spec. A
 * lower one waits only among several MachineSets: one that is alone carries it out during the pause.
 */
function waitingOf(
  deployment: KubeObjectData,
  status: ObjectStatus,
  sets: RolloutsInput["sets"],
): RolloutsFacts["waiting"] {
  const held = heldScalingOf(deployment, status, sets);
  const wanted = countOf(fieldsOf(deployment.spec)?.replicas);
  const has = countOf(fieldsOf(deployment.status)?.replicas);

  if (held === "no" || wanted === undefined || has === undefined || status.pause.changed !== "no") return undefined;
  return (held === "holds" ? wanted !== has : wanted > has) ? { wanted, has } : undefined;
}

/** The same once the object left the store: off, and gone. */
export function goneRollouts(pausing: RolloutsPause): RolloutsPause {
  const { verb, object } = pausing;

  return { state: "off", verb, object, why: ROLLOUT_PAUSE_WORDS.gone, gone: true };
}

/** What the action that was opened writes over the object of now, and what its confirmation says ("The requests"). */
export function rolloutsPlanOf(verb: RolloutsVerb, pausing: RolloutsPause): PausePlan {
  const { name } = pausing.object;
  const words =
    verb === "pause"
      ? {
          confirm: ROLLOUT_PAUSE_WORDS.confirmPause,
          accepted: ROLLOUT_PAUSE_WORDS.pauseAccepted(name),
          acceptedLate: ROLLOUT_PAUSE_WORDS.pauseAcceptedLate(name),
        }
      : {
          confirm: ROLLOUT_PAUSE_WORDS.confirmResume,
          accepted: ROLLOUT_PAUSE_WORDS.resumeAccepted(name),
          acceptedLate: ROLLOUT_PAUSE_WORDS.resumeAcceptedLate(name),
        };
  const nothing = { writes: [], then: [], others: [], notUndone: [], ...words };

  // It was offered as the confirmation opened, and is not any more: another basis than any value of the field.
  if (pausing.state === "off") {
    const { why, gone } = pausing;

    return { ...nothing, ...(gone ? { gone: why } : { problem: why }), basis: "off", changed: { words: why } };
  }

  const { target, from, facts } = pausing;
  const to = verb === "pause" ? true : null;
  const basis = JSON.stringify([from]);

  // Nothing is left to do: by a write that would change nothing the confirmation knows a late arrival.
  if ((from === true) === (to === true)) {
    return {
      ...nothing,
      writes: [patchOf(target, to, to)],
      basis,
      changed: { words: verb === "pause" ? ROLLOUT_PAUSE_WORDS.pausedAlready : ROLLOUT_PAUSE_WORDS.notPausedAnyMore },
    };
  }
  return {
    ...nothing,
    writes: [patchOf(target, from, to)],
    then: verb === "pause" ? pauseLines(facts) : resumeLines(facts),
    others: facts.manager === undefined ? [] : [PAUSE_ACTION_WORDS.canWriteAgain(facts.manager)],
    basis,
    changed: { words: PAUSE_ACTION_WORDS.changed, button: PAUSE_ACTION_WORDS.showNow },
  };
}

function patchOf(target: WriteTarget, from: boolean | null, to: true | null): FieldPatch {
  return { verb: "patch", target, guards: [], path: "/spec/paused", label: PAUSE_ACTION_WORDS.fieldLabel, from, to };
}

// What the confirmation says ("The rollouts of MachineDeployment md-0")

// Why no rollout goes on by itself, whatever this action does; each takes the place of the words of a rollout.
function heldLines({ onDelete, pausedWhole }: RolloutsFacts): readonly string[] {
  return [
    ...(onDelete ? [ROLLOUT_PAUSE_WORDS.onDelete] : []),
    ...(pausedWhole ? [ROLLOUT_PAUSE_WORDS.pausedWhole] : []),
  ];
}

const UNDER_PAUSE_LINES: Readonly<Record<RolloutUnderPause, string>> = {
  "stops-before-the-first": ROLLOUT_PAUSE_WORDS.stopsBeforeTheFirst,
  "stops-halfway": ROLLOUT_PAUSE_WORDS.stopsHalfway,
  "ends-once-available": ROLLOUT_PAUSE_WORDS.endsOnceAvailable,
  ends: ROLLOUT_PAUSE_WORDS.endsAnyway,
};

/** What becomes of the rollout that is on, and what holds back the Machines that it then asks for. */
function underPauseLines({ underPause, olderHold }: RolloutsFacts): readonly string[] {
  return [
    UNDER_PAUSE_LINES[underPause],
    ...(olderHold === undefined ? [] : [holdUnderPauseLineOf(olderHold, "MachineDeployment")]),
  ];
}

function pauseLines(facts: RolloutsFacts): readonly string[] {
  const held = heldLines(facts);

  return [
    ROLLOUT_PAUSE_WORDS.pauseWaits,
    ...(facts.pausedWhole ? [] : [facts.onDelete ? ROLLOUT_PAUSE_WORDS.restMayWait : ROLLOUT_PAUSE_WORDS.restGoesOn]),
    ...(held.length === 0 && facts.rollingOut ? underPauseLines(facts) : held),
    ...(facts.upgradeWaits ? [ROLLOUT_PAUSE_WORDS.upgradeWaits] : []),
  ];
}

function resumeLines(facts: RolloutsFacts): readonly string[] {
  const { pausedWhole, waiting, hold } = facts;
  const held = heldLines(facts);
  const rollout = rolloutLineOf(facts);
  const isNoneNeeded = rollout === ROLLOUT_PAUSE_WORDS.allUpToDate;
  const scales = waiting !== undefined && !pausedWhole;
  // By the rollout that starts, or by a higher number.
  const asksForMachines = (held.length === 0 && !isNoneNeeded) || (scales && waiting.wanted > waiting.has);

  return [
    // Beside why no rollout goes on by itself, only that none is needed.
    ...(held.length === 0 || isNoneNeeded ? [rollout] : []),
    ...(scales ? [ROLLOUT_PAUSE_WORDS.scalingStarts(waiting.wanted, waiting.has)] : []),
    ...(hold !== undefined && asksForMachines ? [holdLineOf(SCALE_WORDS, hold, "MachineDeployment")] : []),
    ...held,
  ];
}

/** What a Resume starts. Equal counters can be those of before the date, which the controller has not seen pass yet. */
function rolloutLineOf({ machines, datePassed }: RolloutsFacts): string {
  if (machines !== undefined && machines.upToDate < machines.all) {
    return ROLLOUT_PAUSE_WORDS.resumeStarts(machines.upToDate, machines.all);
  }
  if (datePassed === true) return ROLLOUT_PAUSE_WORDS.dateHasPassed;
  return machines === undefined || datePassed === undefined
    ? ROLLOUT_PAUSE_WORDS.resumeNotKnown
    : ROLLOUT_PAUSE_WORDS.allUpToDate;
}

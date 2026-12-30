/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pause of the rollouts of a MachineDeployment (SPEC-0019, P7): what its row Rollouts says, which of "Pause rollouts"
// and "Resume rollouts" it ends with, and what each writes and says: pure functions of the object, of what its view
// computed for it and of its Cluster as the view read it. `rollouts-item.tsx` draws them. The pause of a whole Cluster
// is in `pause.ts`.

import { isDeleting, isDoing, writeTargetOf } from "./action-facts";
import { lastManagerOf } from "./managed-fields";
import { countOf, fieldsOf, labelOf, nameOf, namespaceOf, textOf } from "./objects";
import { TOPOLOGY_OWNED } from "./replica-cells";
import { strategyOf } from "./restarting";
import {
  MACHINE_DEPLOYMENT_DETAIL_WORDS,
  MACHINE_DEPLOYMENT_WORDS,
  PAUSE_ACTION_WORDS,
  ROLLOUT_PAUSE_WORDS,
} from "./words";

import type { KubeObjectData, ObjectStatus } from "../status/index";
import type { MachineClusterInput } from "./context";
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
}

export interface RolloutsObject {
  readonly kind: "MachineDeployment";
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
}

/** What "What the confirmation says" reads, each as the model or the object gives it. */
export interface RolloutsFacts {
  /** The counters of the status; undefined while they are not written, or may be older than what waits. */
  readonly machines: { readonly upToDate: number; readonly all: number } | undefined;
  readonly rollingOut: boolean;
  /** Of a MachineDeployment of the topology: an upgrade of the Cluster goes over no other. */
  readonly clusterUpgrading: boolean;
  readonly onDelete: boolean;
  /** Its Cluster, or its own annotation, pauses it whole. */
  readonly pausedWhole: boolean;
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

/** The row of a MachineDeployment; `noneCurrent`: its MachineSets were read, and none is the current one (F12). */
export function rolloutsRowOf(deployment: KubeObjectData, noneCurrent: boolean): RolloutsRow {
  if (fieldOf(deployment) !== true) return { value: ROLLOUT_PAUSE_WORDS.notPaused, remarks: [] };
  return {
    value: MACHINE_DEPLOYMENT_WORDS.rolloutPaused,
    remarks: [MACHINE_DEPLOYMENT_DETAIL_WORDS.stillScales, ...(noneCurrent ? [ROLLOUT_PAUSE_WORDS.noneRepaired] : [])],
  };
}

/** Which action the row ends with, on or off with why, and what it rests on ("Where the actions are"). */
export function rolloutsPauseOf(
  deployment: KubeObjectData,
  { status, clusterStatus }: RolloutsInput,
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
  return {
    state: "offered",
    verb,
    object,
    target: writeTargetOf(deployment, "MachineDeployment", "machinedeployments"),
    from,
    facts: {
      machines: machinesOf(deployment, status),
      rollingOut: isDoing(status, "Rolling out"),
      clusterUpgrading: labelOf(deployment, TOPOLOGY_OWNED) !== undefined && isDoing(clusterStatus, "Upgrading"),
      onDelete: strategyOf(deployment, "MachineDeployment").type === "on-delete",
      pausedWhole: isDoing(status, "Paused"),
      manager: lastManagerOf(deployment, "paused"),
    },
  };
}

/**
 * How many Machines are up to date, as the section Replicas counts them. For a moment after a change its counters are
 * those of before, and equal: they are not taken while the spec is newer than the status, nor once the model says that a
 * change waits. Between the two, for about a second, nothing in the object tells them from counters that are true.
 */
function machinesOf(deployment: KubeObjectData, status: ObjectStatus): RolloutsFacts["machines"] {
  const counters = fieldsOf(deployment.status);
  const all = countOf(counters?.replicas);
  const upToDate = countOf(counters?.upToDateReplicas);
  // Under OnDelete the model says it in a note, and never as an activity (SPEC-0003, P4).
  const waits =
    isDoing(status, "Rollout paused") || status.notes.some(({ code }) => code === "machines-differ-from-spec");

  if (all === undefined || upToDate === undefined || status.pause.changed !== "no") return undefined;
  return upToDate >= all && waits ? undefined : { upToDate, all };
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

function pauseLines(facts: RolloutsFacts): readonly string[] {
  const held = heldLines(facts);

  return [
    ROLLOUT_PAUSE_WORDS.pauseWaits,
    ...(held.length === 0 && facts.rollingOut ? [ROLLOUT_PAUSE_WORDS.stopsHalfway] : held),
    ...(facts.clusterUpgrading ? [ROLLOUT_PAUSE_WORDS.upgradeWaits] : []),
  ];
}

function resumeLines(facts: RolloutsFacts): readonly string[] {
  const { machines } = facts;
  const held = heldLines(facts);

  if (machines !== undefined && machines.upToDate >= machines.all) return [ROLLOUT_PAUSE_WORDS.allUpToDate, ...held];
  if (held.length > 0) return held;
  return [
    machines === undefined
      ? ROLLOUT_PAUSE_WORDS.resumeNotKnown
      : ROLLOUT_PAUSE_WORDS.resumeStarts(machines.upToDate, machines.all),
  ];
}

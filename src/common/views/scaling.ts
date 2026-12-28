/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Who may be scaled, and what a scaling writes and says (SPEC-0018, "Scaling"): pure functions of an object, of what its
// view computed for it, and of its Cluster as the view read it. `scale-button.tsx` draws what they give.

import { countIn } from "./cluster-cells";
import { REPLICAS_MANAGED_BY } from "./machine-pool-cells";
import { lastManagerOfReplicas } from "./managed-fields";
import { annotationOf, countOf, fieldsOf, groupOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { AUTOSCALER_MAX, AUTOSCALER_MIN } from "./replica-cells";
import { templateFieldsOf } from "./replica-sections";
import { REPLICA_WORDS, SCALE_WORDS } from "./words";

import type { ActivityName, KubeObjectData, ObjectStatus } from "../status/index";
import type { CountedUnit } from "./cluster-cells";
import type { MachineClusterInput } from "./context";
import type { ReplicasSetBy } from "./replica-cells";
import type { FieldPatch, WriteTarget } from "./write-requests";

/** The kinds that have the button (P1). */
export type ScaledKind = "MachineDeployment" | "MachineSet" | "MachinePool";

/** What the view of an object computed for it already, so that the row Desired and the action never disagree. */
export interface ScaledRow {
  readonly kind: ScaledKind;
  readonly status: ObjectStatus;
  /** The answers of the row Desired. */
  readonly setBy: ReplicasSetBy;
  /** What the counters of the object count; `replicas` while that is not known. */
  readonly unit: CountedUnit;
  /** What the model computed for the control plane of its Cluster; undefined in a view that does not read it. */
  readonly controlPlane: ObjectStatus | undefined;
  /** The view keeps showing an object that its store no longer holds. */
  readonly gone: boolean;
}

export interface ScaledObject {
  readonly kind: ScaledKind;
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
}

/** What "What the confirmation says" reads, each as the model or the object gives it. */
export interface ScaleFacts {
  readonly unit: CountedUnit;
  readonly paused: boolean;
  readonly rollingOut: boolean;
  readonly rolloutPaused: boolean;
  /** `spec.rollout.strategy.type` is OnDelete, which has no `maxUnavailable`. */
  readonly onDelete: boolean;
  /** The word of the control plane that holds new Machines back (F12). */
  readonly controlPlane: "provisioning" | "upgrading" | undefined;
  /** Undefined and 0 are no limit (F14). */
  readonly nodeDrainSeconds: number | undefined;
  readonly deletionOrder: string;
  /** The bounds of an autoscaler, in the words of the row Desired, and as numbers where they are written as numbers. */
  readonly bounds: { readonly text: string; readonly min?: number; readonly max?: number } | undefined;
  /** Who else writes the number, each a sentence (G3). */
  readonly writers: readonly string[];
}

export interface OfferedScaling {
  readonly state: "offered";
  readonly object: ScaledObject;
  readonly target: WriteTarget;
  /** `spec.replicas` as it is now, null for one that is not set. */
  readonly from: number | null;
  readonly facts: ScaleFacts;
}

export type Scaling =
  /** No button: the topology of the Cluster sets the number. */
  | { readonly state: "none" }
  /** The button is off, and says why (P4). */
  | { readonly state: "off"; readonly object: ScaledObject; readonly why: string; readonly gone: boolean }
  | OfferedScaling;

/** What a scaling gives the confirmation: the members of `ActionPlan` that it fills, which the type check compares. */
export interface ScalePlan {
  readonly problem?: string;
  readonly gone?: string;
  readonly writes: readonly FieldPatch[];
  readonly then: readonly string[];
  readonly others: readonly string[];
  readonly notUndone: readonly string[];
  readonly typedName?: string;
  readonly confirm: string;
  readonly accepted: string;
  readonly acceptedLate: string;
}

const RESOURCES: Readonly<Record<ScaledKind, string>> = {
  MachineDeployment: "machinedeployments",
  MachineSet: "machinesets",
  MachinePool: "machinepools",
};

/** The most that a number of Kubernetes of 32 bits holds (K4). */
const MOST = 2147483647;

/** The order of a deletion that names none (F12). */
const DEFAULT_ORDER = "Random";

/** Whether an object may be scaled from its row Desired, and what a scaling of it rests on (P1 to P4). */
export function scalingOf(object: KubeObjectData, row: ScaledRow, cluster: MachineClusterInput): Scaling {
  const { kind, setBy } = row;
  const scaled: ScaledObject = {
    kind,
    namespace: namespaceOf(object) ?? "",
    name: nameOf(object) ?? "",
    cluster: textOf(fieldsOf(object.spec)?.clusterName),
  };
  const off = (why: string, gone = false): Scaling => ({ state: "off", object: scaled, why, gone });
  const saysOf = (text: string) => setBy.answers.some((answer) => answer.text === text);

  // First of all: an object with no button gains none by being gone or deleted.
  if (setBy.answers.some(({ target }) => target === "cluster")) return { state: "none" };
  if (row.gone) return off(SCALE_WORDS.gone(kind), true);
  if (setBy.pending) return off(SCALE_WORDS.clusterLoading);
  if (saysOf(REPLICA_WORDS.notRead)) return off(SCALE_WORDS.clusterNotRead);
  if (saysOf(REPLICA_WORDS.noTopologyEntry)) return off(SCALE_WORDS.noTopologyEntry);
  // By its owner reference, as the row has it (SPEC-0009, P8; F10).
  if (setBy.answers.some(({ target }) => target === "controller")) return off(SCALE_WORDS.setBackByOwner);
  if (isDeleting(object)) return off(SCALE_WORDS.deleting(kind));
  if (typeof cluster === "object" && isDeleting(cluster.object)) return off(SCALE_WORDS.clusterDeleting);

  const apiVersion = textOf(object.apiVersion) ?? "";

  return {
    state: "offered",
    object: scaled,
    target: {
      group: groupOf(apiVersion),
      version: apiVersion.slice(apiVersion.indexOf("/") + 1),
      resource: RESOURCES[kind],
      kind,
      namespace: scaled.namespace,
      name: scaled.name,
      uid: textOf(metadataOf(object)?.uid) ?? "",
    },
    from: countOf(fieldsOf(object.spec)?.replicas) ?? null,
    facts: factsOf(object, row),
  };
}

function isDeleting(object: KubeObjectData): boolean {
  return textOf(metadataOf(object)?.deletionTimestamp) !== undefined;
}

function factsOf(object: KubeObjectData, { kind, status, setBy, unit, controlPlane }: ScaledRow): ScaleFacts {
  const spec = fieldsOf(object.spec);

  return {
    unit,
    // Of the status model alone, never of a field read here (SPEC-0018, "What the confirmation says").
    paused: isDoing(status, "Paused"),
    rollingOut: isDoing(status, "Rolling out"),
    rolloutPaused: isDoing(status, "Rollout paused"),
    onDelete: fieldsOf(fieldsOf(spec?.rollout)?.strategy)?.type === "OnDelete",
    controlPlane: isDoing(controlPlane, "Provisioning")
      ? "provisioning"
      : isDoing(controlPlane, "Upgrading")
        ? "upgrading"
        : undefined,
    nodeDrainSeconds: templateFieldsOf(spec?.template).nodeDrainTimeoutSeconds,
    deletionOrder: textOf(fieldsOf(spec?.deletion)?.order) || DEFAULT_ORDER,
    bounds:
      setBy.bounds === undefined
        ? undefined
        : {
            text: setBy.bounds.text,
            min: numberIn(annotationOf(object, AUTOSCALER_MIN)),
            max: numberIn(annotationOf(object, AUTOSCALER_MAX)),
          },
    writers: writersOf(object, kind, setBy),
  };
}

function isDoing(status: ObjectStatus | undefined, name: ActivityName): boolean {
  return status?.activities.state === "read" && status.activities.activities.some((each) => each.name === name);
}

/** Who else writes the number, the topology first (G3). */
function writersOf(object: KubeObjectData, kind: ScaledKind, setBy: ReplicasSetBy): string[] {
  const writers: string[] = [];
  const outside = kind === "MachinePool" ? annotationOf(object, REPLICAS_MANAGED_BY) : undefined;
  const last = lastManagerOfReplicas(object);

  if (setBy.answers.some(({ text }) => text === REPLICA_WORDS.notSetByTopology)) {
    writers.push(SCALE_WORDS.unsetByTopology);
  }
  // Any value but "false", an empty one included, as the row Desired reads it (SPEC-0010, P7).
  if (outside !== undefined && outside !== "false") {
    writers.push(outside === "" ? SCALE_WORDS.setOutsideUnnamed : SCALE_WORDS.setOutside(outside));
  }
  if (last !== undefined) writers.push(SCALE_WORDS.lastManager(last));
  return writers;
}

/** What a scaling to the number typed writes, and what the confirmation says of it (P5, P7, P8). */
export function scalePlanOf(scaling: Scaling, typed: string): ScalePlan {
  // It was offered as the confirmation opened, and is not any more.
  if (scaling.state !== "offered") {
    const why = scaling.state === "off" ? scaling.why : SCALE_WORDS.setByTopologyNow;

    return {
      ...(scaling.state === "off" && scaling.gone ? { gone: why } : { problem: why }),
      writes: [],
      then: [],
      others: [],
      notUndone: [],
      confirm: SCALE_WORDS.button,
      accepted: "",
      acceptedLate: "",
    };
  }

  const { object, target, from, facts } = scaling;
  const asked = wholeNumberOf(typed);
  const isAccepted = asked !== undefined && asked !== from;
  // Beside a problem any number will do: the confirmation lists no write then, and follows the value of now with it.
  const to = asked ?? from ?? 0;
  const shrinks = isAccepted && from !== null && to < from;

  return {
    ...(isAccepted ? {} : { problem: asked === undefined ? SCALE_WORDS.notWhole : SCALE_WORDS.unchanged }),
    writes: [{ verb: "patch", target, guards: [], path: "/spec/replicas", label: "spec.replicas", from, to }],
    then: isAccepted ? thenOf(object.kind, from, to, facts) : [],
    others: othersOf(facts, isAccepted ? to : undefined),
    notUndone: shrinks ? [SCALE_WORDS.notUndone] : [],
    ...(shrinks && to === 0 ? { typedName: object.name } : {}),
    confirm: isAccepted ? SCALE_WORDS.confirm(to) : SCALE_WORDS.button,
    accepted: SCALE_WORDS.accepted(countIn(to, facts.unit), object.kind, object.name),
    acceptedLate: SCALE_WORDS.acceptedLate(countIn(to, facts.unit), object.kind, object.name, to),
  };
}

/** The number that the form accepts from what was typed (P5, K4). */
function wholeNumberOf(typed: string): number | undefined {
  const count = numberIn(typed.trim());

  return count === undefined || count > MOST ? undefined : count;
}

/** What happens then (P7), each line only while its case holds. A number that is not set counts from 0. */
function thenOf(kind: ScaledKind, from: number | null, to: number, facts: ScaleFacts): string[] {
  const more = to - (from ?? 0);
  const count = Math.abs(more);
  const of = countIn(count, facts.unit);
  const unit = of.slice(`${count} `.length);
  const lines: string[] = [];

  if (kind === "MachinePool") {
    if (more > 0) lines.push(SCALE_WORDS.poolAdds(of));
    if (more < 0) lines.push(SCALE_WORDS.poolRemoves(of));
  } else {
    if (more > 0) lines.push(SCALE_WORDS.created(count, unit));
    // The core drains the Node of a Machine that goes; what a MachinePool loses is up to its provider (F14, F15).
    if (more < 0) lines.push(SCALE_WORDS.deleted(count, unit, facts.deletionOrder), drainWords(facts.nodeDrainSeconds));
    if (more > 0 && facts.controlPlane !== undefined) lines.push(SCALE_WORDS.controlPlaneHolds(facts.controlPlane));
  }
  // The rollout is that of a MachineDeployment alone, and one with OnDelete has no `maxUnavailable`.
  if (kind === "MachineDeployment" && more < 0 && facts.rollingOut && !facts.onDelete) {
    lines.push(SCALE_WORDS.underMaxUnavailable);
  }
  if (to === 0) lines.push(SCALE_WORDS.nothingLeft(kind));
  if (facts.paused) lines.push(SCALE_WORDS.paused(kind));
  if (kind === "MachineDeployment") {
    if (facts.rolloutPaused) lines.push(SCALE_WORDS.rolloutPaused);
    else if (facts.rollingOut) lines.push(SCALE_WORDS.rollingOut);
  }
  return lines;
}

/** For how long the Node of a Machine that goes is drained: unset and 0 are no limit (F14). */
function drainWords(seconds: number | undefined): string {
  if (seconds === undefined || seconds === 0) return SCALE_WORDS.drainedWithNoLimit;

  const [count, unit] = seconds % 60 === 0 ? [seconds / 60, "minute"] : [seconds, "second"];

  return SCALE_WORDS.drained(`${count} ${unit}${count === 1 ? "" : "s"}`);
}

/** Who else writes the number, and the bounds of an autoscaler, with whether the number asked is outside them. */
function othersOf({ writers, bounds }: ScaleFacts, to: number | undefined): string[] {
  if (bounds === undefined) return [...writers];

  const words = SCALE_WORDS.autoscaler(bounds.text);
  const isOutside = to !== undefined && (to < (bounds.min ?? 0) || to > (bounds.max ?? MOST));

  return [...writers, isOutside ? `${words} ${SCALE_WORDS.outsideBounds(to)}` : words];
}

/** The number that a text writes in digits alone. */
function numberIn(text: string | undefined): number | undefined {
  return text !== undefined && /^\d+$/.test(text) ? Number(text) : undefined;
}

/** The number of now, as the form says it beside the field: `3 now`, or `not set now`. */
export function numberOfNow(from: number | null): string {
  return from === null ? SCALE_WORDS.notSetNow : SCALE_WORDS.now(from);
}

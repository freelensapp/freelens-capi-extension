/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Who may be scaled, and what a scaling writes and says (SPEC-0018, "Scaling"): pure functions of an object, of what its
// view computed for it, and of its Cluster as the view read it. `scale-button.tsx` draws what they give.

import {
  drainWords,
  fieldOfControlPlane,
  fieldOfEntry,
  holdLineOf,
  isDeleting,
  isDoing,
  newMachineHoldOf,
  topologyFactsOf,
  versionHoldOf,
  writeTargetOf,
} from "./action-facts";
import { countIn } from "./cluster-cells";
import { REPLICAS_MANAGED_BY } from "./machine-pool-cells";
import { lastManagerOf, lastManagerOfEntry } from "./managed-fields";
import { annotationOf, countOf, fieldsOf, labelOf, nameOf, namespaceOf, textOf } from "./objects";
import { isKubeadmControlPlane } from "./references";
import { AUTOSCALER_MAX, AUTOSCALER_MIN, MACHINE_DEPLOYMENT_WORKERS, MACHINE_POOL_WORKERS } from "./replica-cells";
import { templateFieldsOf } from "./replica-sections";
import { isCurrent } from "./revisions";
import { heldScalingOf, pausedScalingOf } from "./rollout-pause";
import { targetOf } from "./upgrading";
import { REPLICA_WORDS, SCALE_WORDS } from "./words";

import type { KubeObjectData, ObjectStatus } from "../status/index";
import type { FieldOfTopology, NewMachineHold, ReadControlPlane, TopologyFacts, TopologyPlace } from "./action-facts";
import type { CountedUnit } from "./cluster-cells";
import type { ControlPlaneRow, MachineClusterInput } from "./context";
import type { ResolvedReference } from "./references";
import type { ReplicasSetBy } from "./replica-cells";
import type { PausedSets } from "./rollout-pause";
import type { FieldPatch, WriteTarget } from "./write-requests";

/** The kinds of workers that have the button; a control plane has it by `controlPlaneScalingOf` (P1). */
export type ScaledKind = "MachineDeployment" | "MachineSet" | "MachinePool";

/** What the view of an object computed for it already, so that the row Desired and the action never disagree. */
export interface ScaledRow {
  readonly kind: ScaledKind;
  readonly status: ObjectStatus;
  /** The answers of the row Desired. */
  readonly setBy: ReplicasSetBy;
  /** What the counters of the object count; `replicas` while that is not known. */
  readonly unit: CountedUnit;
  /** The control plane of its Cluster; undefined in a view that does not read it. */
  readonly controlPlane: ReadControlPlane | undefined;
  /** What the model computed for its Cluster; undefined in a view that does not have it. */
  readonly clusterStatus?: ObjectStatus;
  /** Of a MachineDeployment, its MachineSets, or how they are not given: what a pause of its rollouts asks (F13). */
  readonly sets?: PausedSets;
  /** The view keeps showing an object that its store no longer holds. */
  readonly gone: boolean;
}

/** What the scaling reads of the row of a control plane, which an entry of the table Parts has too. */
export type ScaledControlPlaneRow = Pick<ControlPlaneRow, "group" | "kind" | "object" | "status" | "cluster">;

/** The same, of a control plane. */
export interface ScaledControlPlane {
  readonly setBy: ReplicasSetBy;
  readonly unit: CountedUnit;
  readonly clusterStatus: ObjectStatus | undefined;
  /** How its kind was resolved, for its plural, its version and its scale; undefined while the view has none. */
  readonly resolution: ResolvedReference | undefined;
  readonly gone: boolean;
}

export interface ScaledObject {
  /** Of the workers, or the kind of any control plane. */
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
}

/** What holds the new Machines of a scaling back: a check that every one waits for, or that of an older version. */
export type ScalingHold =
  | NewMachineHold
  /** While its rollouts are paused: `own` is the version of the older MachineSet that makes them. */
  | { readonly state: "older-version"; readonly own: string; readonly plane: string };

/** What "What the confirmation says" reads, each as the model or the object gives it. */
export interface ScaleFacts {
  readonly unit: CountedUnit;
  readonly paused: boolean;
  /** Never under the strategy OnDelete, for which the model reports no rollout (SPEC-0003, P4). */
  readonly rollingOut: boolean;
  readonly rolloutPaused: boolean;
  /** Under OnDelete, where the model says in a note alone that its Machines differ from its spec. */
  readonly machinesDiffer?: true;
  /** Under OnDelete, with its rollouts paused: the number may wait until they are resumed (F13). */
  readonly waitsForResume?: true;
  /** With its rollouts paused: an older MachineSet makes the new Machines of a higher number (F13). */
  readonly olderSetGrows?: true;
  /** With its rollouts paused halfway: how many Machines it has over its number. */
  readonly overItsNumber?: number;
  /** What of the control plane holds new Machines back (F12), of a KubeadmControlPlane its own (F11). */
  readonly controlPlane: ScalingHold | undefined;
  /** Undefined and 0 are no limit (F14). */
  readonly nodeDrainSeconds: number | undefined;
  readonly deletionOrder: string;
  /** The bounds of an autoscaler, in the words of the row Desired, and as numbers where they are written as numbers. */
  readonly bounds: { readonly text: string; readonly min?: number; readonly max?: number } | undefined;
  /** Who else writes the number, each a sentence (G3). */
  readonly writers: readonly string[];
  /** Who wrote it last, a sentence too: of the number that the view has, and of none that an answer gave since. */
  readonly lastManager?: string;
  /** Of an object whose number the topology sets, and of it alone. */
  readonly topology?: TopologyFacts;
  /** Of a KubeadmControlPlane: its health, when it is not Healthy. */
  readonly health?: string;
}

export interface OfferedScaling {
  readonly state: "offered";
  readonly object: ScaledObject;
  readonly target: WriteTarget;
  /** `spec.replicas` as it is now, null for one that is not set. */
  readonly from: number | null;
  readonly facts: ScaleFacts;
  /** Then `target` is the Cluster and `from` the number of the entry (P3, G2). */
  readonly place?: TopologyPlace;
  /** Undefined for the workers. */
  readonly controlPlane?: "kubeadm" | "other";
  /** The control plane whose number the topology sets, for the dry run of G10. */
  readonly check?: { readonly target: WriteTarget; readonly from: number | null };
}

export type Scaling =
  /** No button: a control plane whose kind has no number to write, or that no Cluster names (P1), `clusterNotFound`. */
  | { readonly state: "none"; readonly object: ScaledObject; readonly clusterNotFound?: true }
  /** The button is off, and says why (P4). */
  | {
      readonly state: "off";
      readonly object: ScaledObject;
      readonly why: string;
      readonly gone: boolean;
      /** `why` is that the Cluster was not read, and the Clusters were: a confirmation that was open says it is gone. */
      readonly clusterNotFound?: true;
    }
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
  readonly hint?: string;
  readonly check?: FieldPatch;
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

/** Where the topology of a Cluster has the number of an object: the write of it, its value and who wrote it last (P3). */
interface NumberOfTopology {
  readonly target: WriteTarget;
  readonly place: TopologyPlace;
  readonly from: number | null;
  readonly last: string | undefined;
}

const REPLICAS = "/replicas";

/** Of an object of the workers, by its entry (`fieldOfEntry`); undefined when the Cluster has none. */
function entryOf(object: KubeObjectData, kind: ScaledKind, cluster: KubeObjectData): NumberOfTopology | undefined {
  const workers = kind === "MachinePool" ? MACHINE_POOL_WORKERS : MACHINE_DEPLOYMENT_WORKERS;
  const name = labelOf(object, workers.nameLabel);
  const field = fieldOfEntry(object, workers, cluster, REPLICAS);

  if (name === undefined || field === undefined) return undefined;
  return numberOf(field, lastManagerOfEntry(cluster, workers.list, name));
}

/** Of a control plane, which is no entry of a list. */
function controlPlaneNumberOf(cluster: KubeObjectData): NumberOfTopology {
  return numberOf(fieldOfControlPlane(cluster, REPLICAS), lastManagerOf(cluster, "topologyControlPlaneReplicas"));
}

function numberOf({ target, place, value }: FieldOfTopology, last: string | undefined): NumberOfTopology {
  return { target, place, from: countOf(value) ?? null, last };
}

/** Whether an object may be scaled from its row Desired, and what a scaling of it rests on (P1 to P4). */
export function scalingOf(object: KubeObjectData, row: ScaledRow, cluster: MachineClusterInput): Scaling {
  const { kind, setBy } = row;
  const scaled: ScaledObject = {
    kind,
    namespace: namespaceOf(object) ?? "",
    name: nameOf(object) ?? "",
    cluster: textOf(fieldsOf(object.spec)?.clusterName),
  };
  const read = typeof cluster === "object" ? cluster.object : undefined;
  const why = whyOff(object, kind, row, read);

  if (why !== undefined) return offFor(scaled, why, row.gone, cluster === "not-found");
  if (!isSetByTopology(setBy)) {
    return {
      state: "offered",
      object: scaled,
      target: writeTargetOf(object, kind, RESOURCES[kind]),
      from: countOf(fieldsOf(object.spec)?.replicas) ?? null,
      facts: factsOf(object, row, read, writersOf(object, kind, setBy, lastManagerOf(object, "replicas"))),
    };
  }

  const entry = read === undefined ? undefined : entryOf(object, kind, read);

  // The row found the entry in the same Cluster: this is for a caller whose two answers are of two reads.
  if (read === undefined || entry === undefined) {
    return { state: "off", object: scaled, why: SCALE_WORDS.noTopologyEntry, gone: false };
  }
  return {
    state: "offered",
    object: scaled,
    target: entry.target,
    from: entry.from,
    facts: {
      ...factsOf(object, row, read, writersOf(object, kind, setBy, entry.last)),
      topology: topologyFactsOf(read, row.clusterStatus),
    },
    place: entry.place,
  };
}

function isSetByTopology(setBy: ReplicasSetBy): boolean {
  return setBy.answers.some(({ target }) => target === "cluster");
}

function offFor(object: ScaledObject, why: string, gone: boolean, isNotFound: boolean): Scaling {
  const clusterNotFound = isNotFound && why === SCALE_WORDS.clusterNotRead;

  return { state: "off", object, why, gone, ...(clusterNotFound ? { clusterNotFound } : {}) };
}

/** Why the button is off, the first case that holds (P4); `cluster` is undefined for one that was not read. */
function whyOff(
  object: KubeObjectData,
  kind: string,
  { setBy, gone }: Pick<ScaledRow, "setBy" | "gone">,
  cluster: KubeObjectData | undefined,
): string | undefined {
  const saysOf = (text: string) => setBy.answers.some((answer) => answer.text === text);

  if (gone) return SCALE_WORDS.gone(kind);
  if (setBy.pending) return SCALE_WORDS.clusterLoading;
  if (saysOf(REPLICA_WORDS.notRead)) return SCALE_WORDS.clusterNotRead;
  // The second is said of a control plane that has the label of a topology, which its Cluster has not.
  if (saysOf(REPLICA_WORDS.noTopologyEntry) || saysOf(REPLICA_WORDS.noTopology)) return SCALE_WORDS.noTopologyEntry;
  // By its owner reference, as the row has it (SPEC-0009, P8; F10).
  if (setBy.answers.some(({ target }) => target === "controller")) return SCALE_WORDS.setBackByOwner;
  if (isDeleting(object)) return SCALE_WORDS.deleting(kind);
  return cluster !== undefined && isDeleting(cluster) ? SCALE_WORDS.clusterDeleting : undefined;
}

/** The same for a control plane, of any kind (P1 to P4, F16). */
export function controlPlaneScalingOf(row: ScaledControlPlaneRow, known: ScaledControlPlane): Scaling {
  const { group, kind, object, cluster, status } = row;
  const { setBy, unit, clusterStatus } = known;
  const isKubeadm = isKubeadmControlPlane(group, kind);
  const read = cluster.state === "named" ? cluster.object : undefined;
  const scaled: ScaledObject = {
    kind,
    namespace: namespaceOf(object) ?? "",
    name: nameOf(object) ?? "",
    cluster: cluster.state === "named" ? nameOf(cluster.object) : cluster.label,
  };

  // The reference of a Cluster alone makes an object of another provider a control plane (SPEC-0003, P15): the tree
  // holds also some that its Cluster does not name.
  if (!isKubeadm && cluster.state === "unnamed") return { state: "none", object: scaled, clusterNotFound: true };

  const resolution = known.resolution?.state === "resolved" ? known.resolution : undefined;
  const target = controlPlaneTargetOf(object, isKubeadm, resolution);
  const from = countOf(fieldsOf(object.spec)?.replicas) ?? null;

  // A kind with no number, or whose definition was not read: its plural is not known then.
  if (target === undefined || !(isKubeadm || from !== null || resolution?.scalesReplicas === true)) {
    return { state: "none", object: scaled };
  }

  const why = whyOff(object, kind, known, read);

  if (why !== undefined) return offFor(scaled, why, known.gone, cluster.state === "unnamed");

  const health = isKubeadm ? unhealthyWord(status) : undefined;
  const asked = read !== undefined && isSetByTopology(setBy) ? controlPlaneNumberOf(read) : undefined;
  const last = asked === undefined ? lastManagerOf(object, "replicas") : asked.last;
  const facts: ScaleFacts = {
    ...factsOf(
      object,
      { status, setBy, unit, controlPlane: isKubeadm ? { object, status } : undefined },
      read,
      writersOf(object, kind, setBy, last),
    ),
    // What another provider does with the Node of a member is its own (F16).
    nodeDrainSeconds: isKubeadm
      ? templateFieldsOf(fieldsOf(object.spec)?.machineTemplate).nodeDrainTimeoutSeconds
      : undefined,
    ...(health === undefined ? {} : { health }),
  };
  const controlPlane = isKubeadm ? "kubeadm" : "other";

  if (read === undefined || asked === undefined) {
    return { state: "offered", object: scaled, target, from, facts, controlPlane };
  }
  return {
    state: "offered",
    object: scaled,
    target: asked.target,
    from: asked.from,
    facts: { ...facts, topology: topologyFactsOf(read, clusterStatus) },
    place: asked.place,
    controlPlane,
    // The object that the Cluster names, at its own number: the topology would meet its webhook, not the Cluster (F4, F6).
    check: { target, from },
  };
}

/** The object of a control plane, by the definition of its kind; a kubeadm one needs none for its plural. */
function controlPlaneTargetOf(
  object: KubeObjectData,
  isKubeadm: boolean,
  resolution: Extract<ResolvedReference, { readonly state: "resolved" }> | undefined,
): WriteTarget | undefined {
  const namespace = namespaceOf(object) ?? "";

  if (resolution !== undefined) return targetOf(object, namespace, resolution.plural, resolution.apiVersion);
  return isKubeadm ? targetOf(object, namespace, "kubeadmcontrolplanes") : undefined;
}

/** The health of an object that is not Healthy, as a word in a sentence. */
function unhealthyWord({ health: { health } }: ObjectStatus): string | undefined {
  return health === "none" || health === "Healthy" ? undefined : health.toLowerCase();
}

/** Whether two scalings are of one object, by its address. */
export function isOfSameObject({ object: one }: Scaling, { object: other }: Scaling): boolean {
  return one.kind === other.kind && one.namespace === other.namespace && one.name === other.name;
}

/** What a view gives the button of an object that its store has no more, or whose Cluster, the `kind`, went; one with
 *  no button gains none. */
export function goneScaling(scaling: Scaling, kind = scaling.object.kind): Scaling {
  if (scaling.state === "none") return scaling;
  return { state: "off", object: scaling.object, why: SCALE_WORDS.gone(kind), gone: true };
}

/**
 * The same scaling from the number that an answer of the API server gave, before the view has it (SPEC-0018, "The live
 * value"); `given` is undefined for none. Who wrote that one is not known.
 */
export function scalingFrom(scaling: Scaling, given: FieldPatch["from"] | undefined): Scaling {
  if (given === undefined || scaling.state !== "offered") return scaling;

  const { place, ...rest } = scaling;
  const facts = { ...scaling.facts, lastManager: undefined };
  const from = countOf(given) ?? null;

  // A topology that has the number no more does not set it: that of the object is another write (P3).
  return { ...rest, from, facts, ...(place === undefined || from === null ? {} : { place }) };
}

function factsOf(
  object: KubeObjectData,
  { status, setBy, unit, controlPlane, sets }: Pick<ScaledRow, "status" | "setBy" | "unit" | "controlPlane" | "sets">,
  cluster: KubeObjectData | undefined,
  writers: Pick<ScaleFacts, "writers" | "lastManager">,
): ScaleFacts {
  const spec = fieldsOf(object.spec);
  const machinesDiffer = status.notes.some(({ code }) => code === "machines-differ-from-spec");
  // Of the status model alone, never of a field read here (SPEC-0018, "What the confirmation says").
  const paused = isDoing(status, "Paused");
  const rolloutPaused = isDoing(status, "Rollout paused");
  // An object that is paused whole does not write its counters, by which this goes where the MachineSets are not given,
  // and those of before its last change say nothing of its Machines.
  const waitsForResume = heldScalingOf(object, status, sets) !== "no" && (machinesDiffer || !paused);
  const underPause = pausedScalingOf(object, sets);
  const olderSetGrows = underPause?.grows !== undefined && !isCurrent(underPause.grows, object);

  return {
    unit,
    paused,
    rollingOut: isDoing(status, "Rolling out"),
    rolloutPaused,
    ...(machinesDiffer ? { machinesDiffer } : {}),
    ...(waitsForResume ? { waitsForResume } : {}),
    ...(olderSetGrows ? { olderSetGrows } : {}),
    ...(underPause === undefined || underPause.over === 0 ? {} : { overItsNumber: underPause.over }),
    controlPlane:
      underPause === undefined
        ? newMachineHoldOf(cluster, controlPlane, object)
        : pausedHoldOf(cluster, controlPlane, object, underPause.grows),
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
    ...writers,
  };
}

/**
 * What holds back the new Machines of a MachineDeployment whose rollouts are paused: what holds back the MachineSet that
 * makes them, `maker`, since the checks look at the version and at the annotation of that one
 * (core/reconcilers/machineset/machineset_preflight.go:48-132). Where it is not known, only what is the same for each.
 */
function pausedHoldOf(
  cluster: KubeObjectData | undefined,
  controlPlane: ReadControlPlane | undefined,
  object: KubeObjectData,
  maker: KubeObjectData | undefined,
): ScalingHold | undefined {
  const hold = newMachineHoldOf(cluster, controlPlane, maker ?? object);

  if (typeof hold !== "object" || hold.state !== "versions") return hold;
  if (maker === undefined) return undefined;
  // That of the current one ends when the two versions are the same, and that of an older one at the resume, but where a
  // check refuses the version of the template too: the resume alone brings none then.
  return isCurrent(maker, object)
    ? hold
    : (versionHoldOf(cluster, controlPlane, object) ?? { ...hold, state: "older-version" });
}

/** Who else writes the number, the topology first, and `last`, the last manager of the field that is written (G3). */
function writersOf(
  object: KubeObjectData,
  kind: string,
  setBy: ReplicasSetBy,
  last: string | undefined,
): Pick<ScaleFacts, "writers" | "lastManager"> {
  const writers: string[] = [];
  const outside = kind === "MachinePool" ? annotationOf(object, REPLICAS_MANAGED_BY) : undefined;

  if (isSetByTopology(setBy)) writers.push(SCALE_WORDS.setByTopology(kind));
  if (setBy.answers.some(({ text }) => text === REPLICA_WORDS.notSetByTopology)) {
    writers.push(SCALE_WORDS.unsetByTopology);
  }
  // Any value but "false", an empty one included, as the row Desired reads it (SPEC-0010, P7).
  if (outside !== undefined && outside !== "false") {
    writers.push(outside === "" ? SCALE_WORDS.setOutsideUnnamed : SCALE_WORDS.setOutside(outside));
  }
  return { writers, ...(last === undefined ? {} : { lastManager: SCALE_WORDS.lastManager(last) }) };
}

/**
 * What a scaling to the number typed writes, and what the confirmation says of it (P5, P7, P8). `opened` is the scaling
 * as the confirmation opened: one whose number is in another place by now is a problem, never a silent change of target.
 */
export function scalePlanOf(scaling: Scaling, typed: string, opened: Scaling = scaling): ScalePlan {
  // It was offered as the confirmation opened, and is not any more.
  if (scaling.state !== "offered" && scaling.clusterNotFound === true && opened.state === "offered") {
    // It was there as the confirmation opened: a button that is off from the start says only that it was not read.
    return emptyPlan({ gone: SCALE_WORDS.gone("Cluster") });
  }
  if (scaling.state === "off") return emptyPlan(scaling.gone ? { gone: scaling.why } : { problem: scaling.why });
  if (scaling.state === "none") return emptyPlan({ problem: SCALE_WORDS.noNumberNow(scaling.object.kind) });
  if (opened.state === "offered" && opened.place?.label !== scaling.place?.label) {
    return emptyPlan({
      problem: scaling.place === undefined ? SCALE_WORDS.notSetByTopologyNow : SCALE_WORDS.setByTopologyNow,
    });
  }

  const { object, target, from, facts, place, controlPlane, check } = scaling;
  const asked = wholeNumberOf(typed);
  const problem = problemOf(asked, from, controlPlane);
  const isAccepted = problem === undefined;
  // Beside a problem any number will do: the confirmation lists no write then, and follows the value of now with it.
  const to = asked ?? from ?? 0;
  const shrinks = isAccepted && from !== null && to < from;

  return {
    ...(problem === undefined ? {} : { problem }),
    // It takes the number: whether the etcd is external is never read here (F2).
    ...(isAccepted && controlPlane === "kubeadm" && to % 2 === 0 ? { hint: SCALE_WORDS.evenNumber } : {}),
    writes: [{ verb: "patch", target, ...(place ?? OWN_NUMBER), from, to }],
    ...(isAccepted && check !== undefined
      ? { check: { verb: "patch", target: check.target, ...OWN_NUMBER, from: check.from, to } }
      : {}),
    then: isAccepted ? thenOf(object.kind, from, to, facts, controlPlane) : [],
    others: othersOf(facts, isAccepted ? to : undefined),
    notUndone: shrinks ? [SCALE_WORDS.notUndone(facts.unit)] : [],
    // A member of a control plane that goes is typed too, by the name of what shrinks and never of the Cluster (P8).
    ...(shrinks && (to === 0 || controlPlane !== undefined) ? { typedName: object.name } : {}),
    confirm: isAccepted ? SCALE_WORDS.confirm(to) : SCALE_WORDS.button,
    accepted: SCALE_WORDS.accepted(countIn(to, facts.unit), object.kind, object.name),
    acceptedLate: SCALE_WORDS.acceptedLate(countIn(to, facts.unit), object.kind, object.name, to),
  };
}

/** `spec.replicas` of the object itself, which no name places. */
const OWN_NUMBER: TopologyPlace = { guards: [], path: "/spec/replicas", label: "spec.replicas" };

/** The plan of a confirmation with nothing to send, which says why. */
function emptyPlan(why: Pick<ScalePlan, "gone" | "problem">): ScalePlan {
  return {
    ...why,
    writes: [],
    then: [],
    others: [],
    notUndone: [],
    confirm: SCALE_WORDS.button,
    accepted: "",
    acceptedLate: "",
  };
}

/** What the form refuses (P5); undefined for a number that it takes. */
function problemOf(
  asked: number | undefined,
  from: number | null,
  controlPlane: OfferedScaling["controlPlane"],
): string | undefined {
  if (asked === undefined) return SCALE_WORDS.notWhole;
  if (asked === from) return SCALE_WORDS.unchanged;
  return asked === 0 && controlPlane === "kubeadm" ? SCALE_WORDS.kubeadmNotZero : undefined;
}

/** The number that the form accepts from what was typed (P5, K4). */
function wholeNumberOf(typed: string): number | undefined {
  const count = numberIn(typed.trim());

  return count === undefined || count > MOST ? undefined : count;
}

/** What happens then (P7), each line only while its case holds. A number that is not set counts from 0. */
function thenOf(
  kind: string,
  from: number | null,
  to: number,
  facts: ScaleFacts,
  controlPlane: OfferedScaling["controlPlane"],
): string[] {
  const more = to - (from ?? 0);
  const count = Math.abs(more);
  const of = countIn(count, facts.unit);
  const unit = of.slice(`${count} `.length);
  const hold = more > 0 ? facts.controlPlane : undefined;
  const lines: string[] = [];

  if (kind === "MachineDeployment" && facts.waitsForResume) lines.push(SCALE_WORDS.waitsForResume);
  if (controlPlane === "kubeadm") {
    if (more > 0) lines.push(SCALE_WORDS.kubeadmAdds(count, unit));
    if (hold !== undefined) lines.push(scalingHoldLineOf(hold, kind));
    if (more < 0) lines.push(SCALE_WORDS.kubeadmRemoves(count));
    // One that has 2 passes through no 2 on its way.
    if (more < 0 && to === 1) lines.push(count > 1 ? SCALE_WORDS.kubeadmToOne : SCALE_WORDS.kubeadmOneLeft);
    if (more < 0) lines.push(drainWords(facts.nodeDrainSeconds));
  } else if (controlPlane === "other") {
    if (more < 0) lines.push(SCALE_WORDS.membersGo(count));
    lines.push(SCALE_WORDS.providerBrings(countIn(to, facts.unit)));
    if (more < 0 && to === 0) lines.push(SCALE_WORDS.noMemberLeft);
  } else if (kind === "MachinePool") {
    if (more > 0) lines.push(SCALE_WORDS.poolAdds(of));
    if (more < 0) lines.push(SCALE_WORDS.poolRemoves(of));
  } else {
    if (more > 0) lines.push(SCALE_WORDS.created(count, unit));
    // The core drains the Node of a Machine that goes; what a MachinePool loses is up to its provider (F14, F15).
    if (more < 0) {
      lines.push(SCALE_WORDS.deleted(count, unit, facts.deletionOrder));
      if (kind === "MachineDeployment" && hasOlderSets(facts)) lines.push(SCALE_WORDS.olderSetsFirst);
      if (facts.overItsNumber !== undefined) lines.push(overLineOf(facts.overItsNumber, facts.unit));
      lines.push(drainWords(facts.nodeDrainSeconds));
    }
    if (hold !== undefined) lines.push(scalingHoldLineOf(hold, kind));
  }
  // The rollout is that of a MachineDeployment alone.
  if (kind === "MachineDeployment" && more < 0 && facts.rollingOut) lines.push(SCALE_WORDS.underMaxUnavailable);
  if (to === 0 && controlPlane === undefined) lines.push(SCALE_WORDS.nothingLeft(kind));
  // This pause stops the scaling and the rollout, so what the rollout does meanwhile is not said beside it (F13).
  if (facts.paused) lines.push(SCALE_WORDS.paused(kind));
  else {
    if (facts.topology?.paused === true) lines.push(SCALE_WORDS.topologyPaused(kind));
    if (more > 0 && facts.olderSetGrows) {
      // Where a check refuses its version, the line of that says both already.
      if (!isOlderVersion(hold)) lines.push(SCALE_WORDS.olderSetGrows);
    } else if (kind === "MachineDeployment" && facts.rolloutPaused) lines.push(SCALE_WORDS.rolloutPaused);
    // Of a kubeadm control plane too, whose rollout takes the new number (F11).
    else if ((kind === "MachineDeployment" || controlPlane === "kubeadm") && facts.rollingOut) {
      lines.push(SCALE_WORDS.rollingOut);
    }
  }
  return [...lines, ...holdsOf(kind, facts)];
}

function isOlderVersion(
  hold: ScalingHold | undefined,
): hold is Extract<ScalingHold, { readonly state: "older-version" }> {
  return typeof hold === "object" && hold.state === "older-version";
}

function scalingHoldLineOf(hold: ScalingHold, kind: string): string {
  return isOlderVersion(hold)
    ? SCALE_WORDS.olderVersionHolds(hold.own, hold.plane)
    : holdLineOf(SCALE_WORDS, hold, kind);
}

function overLineOf(over: number, unit: CountedUnit): string {
  return SCALE_WORDS.overItsNumber(over, countIn(over, unit).slice(`${over} `.length));
}

/** Whether it can have Machines of more than one MachineSet, whose older ones a MachineDeployment lowers first (F12). */
function hasOlderSets({ rollingOut, rolloutPaused, machinesDiffer }: ScaleFacts): boolean {
  return rollingOut || rolloutPaused || machinesDiffer === true;
}

/** What holds the number after the pauses and the rollout: the topology, then the health of a kubeadm control plane. */
function holdsOf(kind: string, { topology, health }: ScaleFacts): string[] {
  const upgrade = topology?.deferred ? SCALE_WORDS.upgradeDeferred(kind) : SCALE_WORDS.clusterUpgrading(kind);

  return [
    ...(topology?.upgrading ? [upgrade] : []),
    ...(topology?.failing ? [SCALE_WORDS.topologyFailing] : []),
    ...(health === undefined ? [] : [SCALE_WORDS.notHealthy(health)]),
  ];
}

function othersOf({ writers, lastManager, bounds }: ScaleFacts, to: number | undefined): string[] {
  const others = lastManager === undefined ? [...writers] : [...writers, lastManager];

  if (bounds === undefined) return others;

  const words = SCALE_WORDS.autoscaler(bounds.text);
  const isOutside = to !== undefined && (to < (bounds.min ?? 0) || to > (bounds.max ?? MOST));

  return [...others, isOutside ? `${words} ${SCALE_WORDS.outsideBounds(to)}` : words];
}

/** The number that a text writes in digits alone. */
function numberIn(text: string | undefined): number | undefined {
  return text !== undefined && /^\d+$/.test(text) ? Number(text) : undefined;
}

/** The number of now, as the form says it beside the field: `3 now`, or `not set now`. */
export function numberOfNow(from: number | null): string {
  return from === null ? SCALE_WORDS.notSetNow : SCALE_WORDS.now(from);
}

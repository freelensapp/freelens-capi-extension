/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pause of a Cluster (SPEC-0019): which of Pause and Resume is offered, what each writes and says, and the row
// "Paused objects": pure functions of what a view read of the Cluster and of its objects, which `pause-reads.ts` gives.
// `src/renderer/details/pause-button.tsx` draws them.

import { parseTime } from "../parsers/time";
import { PAUSED_ANNOTATION, pauseFormOf } from "./cluster-details";
import { canWriteAgain, managersOfPause } from "./managed-fields";
import {
  annotationOf,
  compareText,
  fieldsOf,
  groupOf,
  metadataOf,
  nameOf,
  namespaceOf,
  ownersOf,
  textOf,
} from "./objects";
import { isClusterApiKind, isKubeadmConfig, isKubeadmControlPlane } from "./references";
import { PAUSE_ACTION_WORDS } from "./words";

import type { Activity, ClusterObject, KubeObjectData } from "../status/index";
import type { Part } from "./context";
import type { ScalePlan } from "./scaling";
import type { FieldPatch, WriteTarget } from "./write-requests";

/** The view that asks: the details of the root of the tree, those of the list, or the panel in the details of the host. */
export type PausePlace = "tree" | "list" | "host";

/** A Cluster with what a view reads of its objects, each with what the status model computed for it. */
export interface PauseReads {
  readonly state: "read";
  readonly place: PausePlace;
  /** The Cluster, with its status. */
  readonly cluster: Part & { readonly object: ClusterObject };
  /** Every object of the Cluster that the view read, the Cluster itself, its class and its templates left out. */
  readonly parts: readonly Part[];
  /** The nouns of the kinds that are still loading, and of those that could not be read, in the order of the view. */
  readonly loading: readonly string[];
  readonly notRead: readonly string[];
  /** How many Machines of the Cluster were read; undefined when they were not. */
  readonly machines: number | undefined;
  /** Whether the section Add-ons counts a ClusterResourceSet. */
  readonly addOns: boolean;
}

/** What a view knows of the Cluster: its reads; that it is not there any more; or that it loads or was not read. */
export type PauseInput = PauseReads | { readonly state: "gone" } | { readonly state: "not-read" };

/** Reads the input as it is now, from the stores of a view: an open confirmation calls it at each render. */
export type PauseSource = () => PauseInput;

export type PauseVerb = "pause" | "resume";

/** Which action is offered (P2, P3): each while its form is, both under the annotation alone, none with no Cluster. */
export function pauseVerbsOf(input: PauseInput): readonly PauseVerb[] {
  if (input.state !== "read") return [];

  const form = pauseFormOf(input.cluster.object);

  return [
    ...(form === "spec.paused" || form === "both" ? [] : (["pause"] as const)),
    ...(form === undefined ? [] : (["resume"] as const)),
  ];
}

/** The Cluster as the title and the notification of its action name it. */
export interface PausedCluster {
  readonly namespace: string;
  readonly name: string;
}

/** What Pause or Resume gives the confirmation: a plan that always rests on a `basis`, the forms of the pause. */
export interface PausePlan extends ScalePlan {
  readonly basis: string;
  readonly changed: { readonly words: string; readonly button?: string };
}

/** The request of an action from the forms of now, and what its confirmation says (P1, P4, P5; "The requests"). */
export function pausePlanOf(verb: PauseVerb, cluster: PausedCluster, input: PauseInput, now: number): PausePlan {
  const { name } = cluster;
  const words =
    verb === "pause"
      ? {
          confirm: PAUSE_ACTION_WORDS.confirmPause,
          accepted: PAUSE_ACTION_WORDS.pauseAccepted(name),
          acceptedLate: PAUSE_ACTION_WORDS.pauseAcceptedLate(name),
        }
      : {
          confirm: PAUSE_ACTION_WORDS.confirmResume,
          accepted: PAUSE_ACTION_WORDS.resumeAccepted(name),
          acceptedLate: PAUSE_ACTION_WORDS.resumeAcceptedLate(name),
        };
  const nothing = { writes: [], then: [], others: [], notUndone: [], ...words };

  // An open confirmation whose Cluster went, or is not read any more, has another basis than any of its forms.
  if (input.state === "gone") {
    const { gone } = PAUSE_ACTION_WORDS;

    return { ...nothing, gone, basis: input.state, changed: { words: gone } };
  }
  if (input.state === "not-read") {
    const { notRead } = PAUSE_ACTION_WORDS;

    return { ...nothing, problem: notRead, basis: input.state, changed: { words: notRead } };
  }

  const forms = formsOf(input.cluster.object);
  const target = targetOf(input.cluster.object, cluster);
  const changed = { words: PAUSE_ACTION_WORDS.changed, button: PAUSE_ACTION_WORDS.showNow };

  if (verb === "pause") {
    const basis = JSON.stringify([forms.field]);

    if (forms.field === true) {
      return {
        ...nothing,
        writes: [patchOf(target, fieldChange(true, true))],
        basis,
        changed: { words: PAUSE_ACTION_WORDS.pausedAlready },
      };
    }
    return {
      ...nothing,
      ...pauseWords(input),
      writes: [patchOf(target, fieldChange(forms.field, true))],
      basis,
      changed,
    };
  }

  const basis = JSON.stringify([forms.field, forms.annotation]);

  if (forms.field !== true && forms.annotation === null) {
    return {
      ...nothing,
      // One on each form, whichever the confirmation asked to take away: it knows a late arrival by them.
      writes: [patchOf(target, fieldChange(null, null)), patchOf(target, annotationChange(null))],
      basis,
      changed: { words: PAUSE_ACTION_WORDS.notPausedAnyMore },
    };
  }

  const typed =
    isDeleting(input.cluster.object) ||
    (forms.field === true && managersOfPause(input.cluster.object, "field").includes(CLUSTERCTL));

  return {
    ...nothing,
    ...resumeWords(input, forms, now),
    writes: [resumeOf(target, forms)],
    basis,
    changed,
    ...(typed ? { typedName: name } : {}),
  };
}

// The manager that the API server records for `clusterctl` (F10).
const CLUSTERCTL = "clusterctl";

// The annotation that asks the remediation of a Machine, by its presence
// (cluster-api-v1.15.1:api/core/v1beta2/common_types.go, RemediateMachineAnnotation).
const REMEDIATE_MACHINE = "cluster.x-k8s.io/remediate-machine";

// The names of one kind that a sentence lists before it counts the others.
const LISTED_NAMES = 5;

// The requests

// The two forms of a pause as the Cluster has them, each null when it is not set.
interface PauseForms {
  readonly field: boolean | null;
  readonly annotation: string | null;
  // Whether it has annotations at all: with none, a `test` below them fails (F14).
  readonly annotated: boolean;
}

function formsOf(cluster: ClusterObject): PauseForms {
  const paused = fieldsOf(cluster.spec)?.paused;

  return {
    field: typeof paused === "boolean" ? paused : null,
    annotation: annotationOf(cluster, PAUSED_ANNOTATION) ?? null,
    annotated: fieldsOf(metadataOf(cluster)?.annotations) !== undefined,
  };
}

type FieldChange = Pick<FieldPatch, "path" | "label" | "from" | "to">;

const FIELD_PATH = "/spec/paused";
const ANNOTATION_PATH = `/metadata/annotations/${PAUSED_ANNOTATION.replaceAll("~", "~0").replaceAll("/", "~1")}`;

function fieldChange(from: boolean | null, to: true | null): FieldChange {
  return { path: FIELD_PATH, label: PAUSE_ACTION_WORDS.fieldLabel, from, to };
}

function annotationChange(from: string | null): FieldChange {
  return { path: ANNOTATION_PATH, label: PAUSE_ACTION_WORDS.annotationLabel, from, to: null };
}

function patchOf(
  target: WriteTarget,
  change: FieldChange,
  guards: FieldPatch["guards"] = [],
  also?: readonly FieldChange[],
): FieldPatch {
  return { verb: "patch", target, guards, ...change, ...(also === undefined ? {} : { also }) };
}

// Every form that pauses the Cluster is taken away in one request, and the one that is not there is tested too (P1).
function resumeOf(target: WriteTarget, { field, annotation, annotated }: PauseForms): FieldPatch {
  if (field !== true) return patchOf(target, annotationChange(annotation), [{ path: FIELD_PATH, value: field }]);
  if (annotation !== null) return patchOf(target, fieldChange(true, null), [], [annotationChange(annotation)]);
  return patchOf(target, fieldChange(true, null), annotated ? [{ path: ANNOTATION_PATH, value: null }] : []);
}

function targetOf(cluster: ClusterObject, { namespace, name }: PausedCluster): WriteTarget {
  const apiVersion = textOf(cluster.apiVersion) ?? "";

  return {
    group: groupOf(apiVersion),
    version: apiVersion.slice(apiVersion.indexOf("/") + 1),
    resource: "clusters",
    kind: "Cluster",
    namespace,
    name,
    uid: textOf(metadataOf(cluster)?.uid) ?? "",
  };
}

// What the confirmation says

type PlanWords = Pick<ScalePlan, "then" | "others" | "notUndone">;

// A line, or none where its case does not hold.
function when(holds: boolean, ...lines: readonly string[]): readonly string[] {
  return holds ? lines : [];
}

function pauseWords({ cluster, parts, addOns }: PauseReads): PlanWords {
  const { object } = cluster;
  const halfway = activityNames(cluster, ({ name, state }) => state === "Progressing" && !NOT_IN_PROGRESS.has(name));
  const [last] = managersOfPause(object, "field");

  return {
    then: [
      PAUSE_ACTION_WORDS.pauseStops,
      PAUSE_ACTION_WORDS.pauseRuns,
      PAUSE_ACTION_WORDS.pauseWaits,
      ...when(halfway.length > 0, PAUSE_ACTION_WORDS.stoppedHalfway(halfway.join(", "))),
      ...when(pauseFormOf(object) === "annotation", PAUSE_ACTION_WORDS.machinesToo),
      ...when(isDeleting(object), PAUSE_ACTION_WORDS.deletionStops),
      ...when(parts.some(ofProvider), PAUSE_ACTION_WORDS.providers),
      ...when(addOns, PAUSE_ACTION_WORDS.addOns),
      ...when(hasTopology(object), PAUSE_ACTION_WORDS.defaults),
    ],
    others: last !== undefined && canWriteAgain(last) ? [PAUSE_ACTION_WORDS.canWriteAgain(last)] : [],
    notUndone: when(parts.some(joinsByToken), PAUSE_ACTION_WORDS.token),
  };
}

function resumeWords(input: PauseReads, forms: PauseForms, now: number): PlanWords {
  const { cluster, parts, place } = input;
  const { object } = cluster;
  const field = forms.field === true;
  const topology = hasTopology(object);
  const deletion = deletionOf(parts);
  const goesOn = activityNames(
    cluster,
    ({ name, state }) => state === "Blocked" && name !== "Paused" && name !== "Deleting",
  );
  // What waits for the field: an object that is being deleted, or goes with its owner, is told once.
  const others = parts.filter((part) => !isDeleting(part.object) && !deletion.owned.has(part));
  const stopped = others.filter(isAskedByCluster);
  const changed = stopped.filter(({ status }) => status.pause.changed === "yes");
  const notKnown = [
    ...new Set(
      stopped.filter(({ status }) => status.pause.changed === "not-known").map(({ object }) => kindOf(object)),
    ),
  ];
  const marked = others.filter((part) => isMachine(part) && annotationOf(part.object, REMEDIATE_MACHINE) !== undefined);
  const dated = others.filter((part) => rolloutDatePassed(part, now));
  const notRead = [
    ...input.notRead,
    ...input.loading,
    ...(place === "tree" ? [] : PAUSE_ACTION_WORDS.notReadInTheList),
  ];
  // The deletion of the Cluster itself waits too, and its line stands first.
  const waits =
    isDeleting(object) || goesOn.length > 0 || [deletion.named, changed, marked, dated].some((each) => each.length > 0);
  const ownAnnotation = parts.filter(({ status }) => status.pause.asked === "object" || status.pause.asked === "both");

  return {
    then: [
      ...when(
        field && managersOfPause(object, "field").includes(CLUSTERCTL),
        PAUSE_ACTION_WORDS.move(
          input.machines === undefined
            ? PAUSE_ACTION_WORDS.moveMachinesNotRead
            : PAUSE_ACTION_WORDS.moveMachines(input.machines),
        ),
      ),
      ...when(isDeleting(object), PAUSE_ACTION_WORDS.deletionGoesOn),
      ...when(field, PAUSE_ACTION_WORDS.resumeStarts),
      ...when(!field, topology ? PAUSE_ACTION_WORDS.topologyAgain : PAUSE_ACTION_WORDS.clusterAgain),
      ...when(!field && parts.some(isAddressClaim), PAUSE_ACTION_WORDS.claimsToo),
      ...when(
        field && deletion.named.length > 0,
        PAUSE_ACTION_WORDS.beingDeleted(namesOf(deletion.named, deletion.machines)),
      ),
      // Under the annotation alone the rollouts and the scaling of its parts never stopped (F2).
      ...when(field && goesOn.length > 0, PAUSE_ACTION_WORDS.goesOn(goesOn.join(", "))),
      ...when(field && changed.length > 0, PAUSE_ACTION_WORDS.changedMeanwhile(namesOf(changed))),
      ...when(field && notKnown.length > 0, PAUSE_ACTION_WORDS.changeNotKnown(notKnown.join(", "))),
      ...when(field && marked.length > 0, PAUSE_ACTION_WORDS.remediation(namesOf(marked))),
      ...when(field && dated.length > 0, PAUSE_ACTION_WORDS.rolloutDate(namesOf(dated))),
      ...when(field && notRead.length > 0, PAUSE_ACTION_WORDS.notReadHere(notRead.join(", "))),
      ...when(field && place !== "tree", PAUSE_ACTION_WORDS.treeReadsMore),
      ...when(field && !waits, PAUSE_ACTION_WORDS.nothingWaits),
      ...when(topology, PAUSE_ACTION_WORDS.topologyMore, PAUSE_ACTION_WORDS.defaults),
      ...when(field && parts.some(isHealthCheck), PAUSE_ACTION_WORDS.healthChecks),
      ...when(ownAnnotation.length > 0, PAUSE_ACTION_WORDS.stillPausedAfter(namesOf(ownAnnotation))),
    ],
    others: [
      ...new Set([
        ...(field ? setBy(object, "field") : []),
        ...(forms.annotation === null ? [] : setBy(object, "annotation")),
      ]),
    ],
    notUndone: [PAUSE_ACTION_WORDS.resumeNotUndone],
  };
}

// Who set a form, and whether it can set it again (G3).
function setBy(cluster: ClusterObject, form: "field" | "annotation"): readonly string[] {
  const [last] = managersOfPause(cluster, form);

  if (last === undefined) return [];
  return [
    canWriteAgain(last)
      ? `${PAUSE_ACTION_WORDS.setBy(last)} ${PAUSE_ACTION_WORDS.setAgain}`
      : PAUSE_ACTION_WORDS.setBy(last),
  ];
}

// The activities that are never in progress (SPEC-0003, H2, P1): an activity in progress is one of the others.
const NOT_IN_PROGRESS: ReadonlySet<Activity["name"]> = new Set(["Deleting", "Paused", "Rollout paused"]);

function activityNames({ status }: Part, holds: (activity: Activity) => boolean): readonly string[] {
  return status.activities.state === "read" ? status.activities.activities.filter(holds).map(({ name }) => name) : [];
}

// The objects

const CORE = "cluster.x-k8s.io";

function kindOf(object: KubeObjectData): string {
  return textOf(object.kind) ?? "";
}

function groupOfObject(object: KubeObjectData): string {
  return groupOf(textOf(object.apiVersion) ?? "");
}

function isCore({ object }: Part, kind: string): boolean {
  return groupOfObject(object) === CORE && kindOf(object) === kind;
}

function isMachine(part: Part): boolean {
  return isCore(part, "Machine");
}

function isHealthCheck(part: Part): boolean {
  return isCore(part, "MachineHealthCheck");
}

function isAddressClaim({ object }: Part): boolean {
  return groupOfObject(object) === "ipam.cluster.x-k8s.io" && kindOf(object) === "IPAddressClaim";
}

// Whether the controller of an object is one of a provider: that of an IPAddressClaim, a kind of Cluster API, is too
// (F2).
function ofProvider(part: Part): boolean {
  return !isClusterApiKind(groupOfObject(part.object), kindOf(part.object)) || isAddressClaim(part);
}

function isDeleting(object: KubeObjectData): boolean {
  return textOf(metadataOf(object)?.deletionTimestamp) !== undefined;
}

function hasTopology(cluster: ClusterObject): boolean {
  return fieldsOf(fieldsOf(cluster.spec)?.topology) !== undefined;
}

// Whether the pause of the Cluster is asked of the controllers of an object.
function isAskedByCluster({ status }: Part): boolean {
  return status.pause.asked === "cluster" || status.pause.asked === "both";
}

// Whether a Machine is Provisioning with a KubeadmConfig, whose token a paused controller does not renew (F9).
function joinsByToken(part: Part): boolean {
  if (!isMachine(part)) return false;

  const reference = fieldsOf(fieldsOf(fieldsOf(part.object.spec)?.bootstrap)?.configRef);

  return (
    isKubeadmConfig(textOf(reference?.apiGroup) ?? "", textOf(reference?.kind) ?? "") &&
    activityNames(part, ({ name }) => name === "Provisioning").length > 0
  );
}

// Whether the date of a rollout passed since the object is paused (F7), of the two kinds that have one.
function rolloutDatePassed(part: Part, now: number): boolean {
  const { object, status } = part;

  if (!isCore(part, "MachineDeployment") && !isKubeadmControlPlane(groupOfObject(object), kindOf(object))) return false;

  const after = parseTime(fieldsOf(fieldsOf(object.spec)?.rollout)?.after);
  const paused =
    status.activities.state === "read"
      ? status.activities.activities.find(({ name }) => name === "Paused")?.since
      : undefined;

  return (
    after.state === "accepted" && paused?.state === "accepted" && after.instant > paused.instant && after.instant <= now
  );
}

interface Deletion {
  // The objects that are being deleted, but the Machines that go with an owner.
  readonly named: readonly Part[];
  // How many Machines go with each of them.
  readonly machines: ReadonlyMap<Part, number>;
  // The Machines, and the MachineSets of a MachineDeployment, whose owner is being deleted: while the Cluster is
  // paused they may have no deletion timestamp yet (F5).
  readonly owned: ReadonlySet<Part>;
}

function deletionOf(parts: readonly Part[]): Deletion {
  const deleting = parts.filter(({ object }) => isDeleting(object));
  const machines = new Map<Part, number>();
  const owned = new Set<Part>();
  const take = (owner: Part, found: readonly Part[]) => {
    const more = found.filter((part) => !owned.has(part));

    for (const part of more) owned.add(part);
    machines.set(owner, more.length);
  };
  const isDeployment = (part: Part) => isCore(part, "MachineDeployment");

  // The MachineDeployments first, so that a Machine is counted with the highest owner that goes.
  for (const owner of deleting.filter(isDeployment)) {
    const sets = controlledBy(parts, owner).filter((part) => isCore(part, "MachineSet"));

    take(
      owner,
      sets.flatMap((set) => controlledBy(parts, set).filter(isMachine)),
    );
    for (const set of sets) owned.add(set);
  }
  for (const owner of deleting.filter((part) => !isDeployment(part))) {
    take(owner, controlledBy(parts, owner).filter(isMachine));
  }
  return { named: deleting.filter((part) => !(isMachine(part) && owned.has(part))), machines, owned };
}

function controlledBy(parts: readonly Part[], { object }: Part): readonly Part[] {
  const [group, kind, name] = [groupOfObject(object), kindOf(object), nameOf(object)];

  return parts.filter(
    (part) =>
      namespaceOf(part.object) === namespaceOf(object) &&
      ownersOf(part.object).some(
        (owner) => owner.controller && owner.group === group && owner.kind === kind && owner.name === name,
      ),
  );
}

// Objects as a sentence lists them: "<kind> <name>", the kinds in the order of the parts and their names in that of
// their characters, five of a kind at most, each with the Machines that go with it.
function namesOf(parts: readonly Part[], machines?: ReadonlyMap<Part, number>): string {
  const kinds = new Map<string, { readonly name: string; readonly machines: number }[]>();

  for (const part of parts) {
    const kind = kindOf(part.object);

    kinds.set(kind, [
      ...(kinds.get(kind) ?? []),
      { name: nameOf(part.object) ?? "", machines: machines?.get(part) ?? 0 },
    ]);
  }
  return [...kinds]
    .flatMap(([kind, found]) => {
      const sorted = [...found].sort((one, other) => compareText(one.name, other.name));

      return [
        ...sorted.slice(0, LISTED_NAMES).map(({ name, machines: count }) => {
          const said = `${kind} ${name}`;

          return count === 0 ? said : PAUSE_ACTION_WORDS.withMachines(said, count);
        }),
        ...when(sorted.length > LISTED_NAMES, PAUSE_ACTION_WORDS.more(sorted.length - LISTED_NAMES)),
      ];
    })
    .join(", ");
}

/** The row "Paused objects" (P6): its sentences in their order, or that a kind which it counts is still loading. */
export type PausedObjects =
  { readonly state: "loading" } | { readonly state: "counted"; readonly lines: readonly string[] };

/** The row of a Cluster; undefined where there is none: nothing asks a pause of the objects, and none says it. */
export function pausedObjectsOf(input: PauseInput): PausedObjects | undefined {
  if (input.state !== "read") return undefined;

  const form = pauseFormOf(input.cluster.object);

  // The annotation of the Cluster stops none of these objects but the claims of addresses (F2).
  if (form === "annotation") return undefined;

  const says = ({ status }: Part) => status.pause.said !== "nothing";
  const saysPaused = ({ status }: Part) => status.pause.said === "paused";
  const lines: string[] = [];

  if (form === undefined) {
    const all = input.parts.filter(says);
    const still = all.filter((part) => saysPaused(part) && part.status.pause.asked === "none");

    if (still.length === 0) return undefined;
    lines.push(PAUSE_ACTION_WORDS.stillSay(still.length, all.length, namesOf(still)));
  } else {
    const asked = input.parts.filter(isAskedByCluster);
    const all = asked.filter(says);
    const notYet = all.filter((part) => !saysPaused(part));
    const silent = asked.filter((part) => !says(part));

    if (all.length > 0) {
      const count = PAUSE_ACTION_WORDS.sayPaused(all.length - notYet.length, all.length);

      lines.push([count, ...when(notYet.length > 0, PAUSE_ACTION_WORDS.notYet(namesOf(notYet)))].join(" "));
    }
    lines.push(...when(silent.length > 0, PAUSE_ACTION_WORDS.doNotSay(silent.length, namesOf(silent))));
  }
  if (input.loading.length > 0) return { state: "loading" };

  lines.push(
    ...when(input.notRead.length > 0, PAUSE_ACTION_WORDS.notCounted(input.notRead.join(", "))),
    ...when(input.place !== "tree", PAUSE_ACTION_WORDS.treeCounts),
  );
  return lines.length === 0 ? undefined : { state: "counted", lines };
}

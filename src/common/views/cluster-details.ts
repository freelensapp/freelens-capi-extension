/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a Cluster (SPEC-0004, "The details", P17, P18, P27), as pure functions of the Cluster, of what the
// status model returns for it and for each of its parts, and of the reads of its namespace. Every mark of state comes
// from `statusOf` and `conditionsOf`; the words are those of the closed sets of SPEC-0003 and of the project, never
// reworded, and the facts of the project are shown as it writes them. A section, or a row, that has nothing to show is
// left out.
//
// - Status: the health and the condition it rests on, the source of its tone, the activities, the marks of freshness
//   and the reads that failed, the summary, the issues, the notes of the model, the phase and the failure fields.
// - Control plane: its object, or the control plane Machines of its own, for a KamajiControlPlane the row Tenant
//   (SPEC-0028, P17), its counters, versions, whether it is initialized (P27) and its endpoint.
// - Workers: their counters and versions, and one row for each part that the Cluster sums (P17).
// - Infrastructure: its object, whether it is provisioned (P27), and the failure domains.
// - Network and Conditions. The Topology, between the Infrastructure and the Network, is `cluster-topology.ts`, and the
//   Add-ons, between the Network and the Conditions, are `cluster-add-ons.ts` (SPEC-0014, P3).
//
// A reference to an object of Cluster API of the Cluster opens the tree of the Cluster at its node, with its details,
// the details of the extension that SPEC-0005 gives every object of a Cluster (SPEC-0005, P3, P5): as the maintainer
// decided for the KubeadmControlPlane, the MachineDeployments, the MachinePools and the ClusterClass, and as SPEC-0005
// proposes for the MachineSets and the worker Machines among the parts and for a name in a message that names an object
// of Cluster API of the Cluster that the view read. A reference to an object of a provider is a link to the details of
// the host when the view read the object, and otherwise text that says why.
//
// The Machines have the page of their kind (SPEC-0008, "Changes to the approved specs"): the Control plane and the
// Workers each say how many Machines of the Cluster the view read, for the link that opens that page with the filter
// by the control plane or by the Cluster (SPEC-0008, P2; `ownerOf`), and a reference to a Machine, a row of the parts
// or a name in a message, says that it is one, so that the view opens it at its details on that page, where it is not
// the tree. The MachineDeployments, the MachineSets and the MachinePools have theirs (SPEC-0009, P5; SPEC-0010, "The
// page and its sidebar entry"): the Workers say how many of each the view read, for the door to the page of the kind,
// by the rule that its filter by the Cluster follows (`cluster-filter.ts`), while a reference to one of them keeps
// opening its node in the tree (SPEC-0009, P11; SPEC-0010, P14).

import { clusterAddOnsOf } from "./cluster-add-ons";
import {
  activityCell,
  compareVersions,
  controlPlaneUnitOf,
  controlPlaneVersionsOf,
  healthCell,
  noPartCounterWords,
  notWrittenWords,
} from "./cluster-cells";
import { isOfCluster } from "./cluster-filter";
import { inputStateOf } from "./context";
import { roleOf } from "./machine-cells";
import { countOf, fieldsOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { controlledBy } from "./owner-address";
import { holdsOf, namespaceRead } from "./read-state";
import { contractReferenceOf, isClusterApiKind, targetReadOf } from "./references";
import { isKamajiControlPlane, tenantRowOf } from "./tenant";
import { addressOf } from "./tree-address";
import { CLUSTER_DETAIL_WORDS, MACHINE_WORDS } from "./words";

import type { ConditionMessage, MessageLine } from "../parsers/condition-message";
import type { ParsedTime } from "../parsers/time";
import type {
  Activity,
  ClusterObject,
  ConditionsResult,
  Issue,
  KubeObjectData,
  Note,
  ObjectStatus,
  WeightedCondition,
} from "../status/index";
import type { ClusterAddOns } from "./cluster-add-ons";
import type { ActivityCell, CountedUnit, HealthCell, Mark, Time, Tone, VersionCount } from "./cluster-cells";
import type { ClusterParts, ContextIndex, InputState, MachinePart, Part, ProviderKindObjects } from "./context";
import type { OwnerAddress } from "./owner-address";
import type { Holds, KindDescriptor, ReadsState } from "./read-state";
import type { TargetRead, UnreadReason } from "./references";
import type { TenantRow } from "./tenant";

// A time that the project wrote, as the views show it: N/A for a time that is not valid, none for one not written
// (SPEC-0003, P30).
export function parsedTimeOf(parsed: ParsedTime | undefined): Time | undefined {
  if (parsed === undefined || parsed.state === "absent") return undefined;
  return parsed.state === "accepted" ? { state: "written", text: parsed.text } : { state: "unavailable" };
}

// References (P18)

// An object is of Cluster API when its group and its kind are among the kinds of SPEC-0001, R1, the `Provider` of
// `clusterctl` and the seven kinds of the operator included (SPEC-0005, P5), which widens the list that SPEC-0004
// decided while implementing P18; any other kind is of a provider. None of them ever gets the link to the details of
// the host (SPEC-0001, A7): the details of the extension, the node of the object in the tree, stand for it.
export function isClusterApiObject(group: string, kind: string): boolean {
  return isClusterApiKind(group, kind);
}

export type ReferenceRead =
  // Found, with what the model computes for it, its health and its activities as marks.
  | { readonly state: "found"; readonly part: Part; readonly health: HealthCell; readonly activity: ActivityCell }
  | Exclude<TargetRead, { readonly state: "found" }>;

export interface ReferenceView {
  readonly kind: string;
  readonly name: string;
  readonly group: string;
  // An object of Cluster API, which opens the tree of the Cluster at its node (SPEC-0005, P5).
  readonly clusterApi: boolean;
  // The node of an object of Cluster API in the tree of the Cluster, by its address (SPEC-0005, P2); undefined for an
  // object of a provider.
  readonly node: string | undefined;
  // The address of the details of the host for an object of a provider that the view read; undefined for text.
  readonly selfLink: string | undefined;
  readonly read: ReferenceRead;
}

function selfLinkOf(part: Part): string | undefined {
  const link = textOf(metadataOf(part.object)?.selfLink);

  return link === undefined || link === "" ? undefined : link;
}

// The reference of a Cluster to its control plane or its infrastructure cluster, with how its object was read.
function referenceView(
  reads: ReadsState,
  cluster: ClusterObject,
  field: "controlPlaneRef" | "infrastructureRef",
  kinds: ReadonlyMap<string, ProviderKindObjects> | undefined,
  found: Part | InputState | undefined,
): ReferenceView | undefined {
  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.[field]);

  if (reference === undefined) return undefined;

  const { apiGroup: group, kind, name } = reference;
  const clusterApi = isClusterApiObject(group, kind);
  const view = { kind, name, group, clusterApi, node: clusterApi ? addressOf(group, kind, name) : undefined };
  const objects = kinds?.get(`${group}/${kind}`);
  const resolution = objects?.resolution;

  if (found !== undefined && typeof found !== "string") {
    return {
      ...view,
      selfLink: clusterApi ? undefined : selfLinkOf(found),
      read: { state: "found", part: found, health: healthCell(found.status), activity: activityCell(found.status) },
    };
  }

  const namespace = namespaceOf(cluster) ?? "";
  const kindRead = objects?.key === undefined ? "not-served" : namespaceRead(reads, objects.key, namespace);
  const holds =
    objects?.key === undefined ? { load: undefined, refresh: undefined } : holdsOf(reads, objects.key, namespace);
  // A part that is still loading is pending, whatever its kind says.
  const read =
    found === "pending"
      ? ({ state: "pending" } as const)
      : targetReadOf(
          resolution,
          kindRead,
          [...(holds.load?.failures ?? []), ...(holds.refresh?.failures ?? [])],
          false,
        );

  return { ...view, selfLink: undefined, read: read.state === "found" ? { state: "pending" } : read };
}

export const UNREAD_WORDS: Record<UnreadReason, string> = {
  "definition-refused":
    "Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.",
  "definition-failed": "Its definition could not be read.",
  "no-known-version": "Its definition names no version of the contract that this extension knows.",
  "not-served": "This cluster serves no such kind.",
  "kubeadm-configuration":
    "Its kind holds a kubeadm configuration, which this extension does not read through a reference.",
  "version-not-served":
    "This cluster does not serve this kind at the version that the contract label of its definition names.",
  "kind-not-read": "Its kind could not be read in the namespace of the Cluster.",
  "not-found": "No such object is in the namespace of the Cluster.",
};

// The names of a subject of a line of a message, each as P18 shows it, as a link only when the view read its target:
// a Cluster of the namespace that the view read opens its details of the extension; an object of Cluster API of the
// Cluster that the view read opens the tree of the Cluster at its node (SPEC-0005, P5); an object of a provider that a
// reference of the Cluster names, its control plane or its infrastructure cluster, read by the view, opens the details
// of the host as the link of that reference does; every other name is text. The kind of the subject is the one that
// the parser gives, as the message writes it, alone or in the plural (`subjectKindsOf`). A Machine of the Cluster that
// the view read is told apart from the other objects of Cluster API, with its namespace and its name beside its node:
// a view that is not the tree opens it at its details on the page of the Machines (SPEC-0008, "Changes to the approved
// specs"), and the tree at its node. A MachinePool opens its details on the page of its kind from the details of a pool
// alone (SPEC-0010, P14; `poolSubjectTarget` of `machine-pool-details.ts`): from those of a Cluster it opens its node.
export type SubjectTarget =
  | { readonly form: "cluster"; readonly namespace: string; readonly name: string }
  | { readonly form: "machine"; readonly namespace: string; readonly name: string; readonly node: string }
  | { readonly form: "machine-pool"; readonly namespace: string; readonly name: string }
  | { readonly form: "machine-set"; readonly namespace: string; readonly name: string }
  | { readonly form: "machine-deployment"; readonly namespace: string; readonly name: string }
  // A control plane, which opens its details on the page of the control planes (SPEC-0011, P7, P11).
  | {
      readonly form: "control-plane";
      readonly group: string;
      readonly kind: string;
      readonly namespace: string;
      readonly name: string;
    }
  | { readonly form: "tree"; readonly node: string }
  | { readonly form: "host"; readonly selfLink: string }
  | { readonly form: "text" };

// A kind as the subject of a line of a message writes it (SPEC-0003, P27): the kind, which the project writes before
// the name of one object, and its plural, which it writes before the names of two or more and makes with the
// pluralizer that also names the definition of each kind (util/conditions/merge_strategies.go:452, 488-494;
// util/contract/contract.go:29). The plural of each kind of SPEC-0001, R1 is the kind and `es` when it ends in `ss`,
// as `ClusterClasses` and `IPAddresses`, and the kind and `s` otherwise, as `Machines`: the plural of its definition in
// the capitals of the kind. The lookups of the names of a subject, in the details of a Cluster and in those of a node,
// find an object under both, so that a name opens its target whatever the number of its kind (SPEC-0005, P5). A kind of
// a provider that the pluralizer writes otherwise, as one that ends in `y`, is found under the kind alone, and a name
// that its plural writes stays text.
export function subjectKindsOf(kind: string): readonly [string, string] {
  return [kind, `${kind}${kind.endsWith("ss") ? "es" : "s"}`];
}

export function subjectTarget(
  details: Pick<ClusterDetails, "cluster" | "controlPlane" | "infrastructure" | "readClusters" | "readObjects">,
  kind: string,
  name: string,
): SubjectTarget {
  if (subjectKindsOf("Cluster").includes(kind)) {
    return details.readClusters.includes(name)
      ? { form: "cluster", namespace: namespaceOf(details.cluster) ?? "", name }
      : { form: "text" };
  }

  const node = details.readObjects.get(`${kind}/${name}`);

  if (node !== undefined) {
    return subjectKindsOf("Machine").includes(kind)
      ? { form: "machine", namespace: namespaceOf(details.cluster) ?? "", name, node }
      : { form: "tree", node };
  }
  for (const reference of [details.controlPlane?.reference, details.infrastructure?.reference]) {
    if (
      reference !== undefined &&
      subjectKindsOf(reference.kind).includes(kind) &&
      reference.name === name &&
      reference.selfLink !== undefined
    ) {
      return { form: "host", selfLink: reference.selfLink };
    }
  }
  return { form: "text" };
}

// The objects of Cluster API of a Cluster that the view read, which a name in a message may name, by their kind, alone
// and in the plural, and their name, each with the address of its node in the tree of the Cluster (SPEC-0005, P2, P5):
// its Machines, its MachineSets, its MachineDeployments and its MachinePools, by the label of the name of the Cluster,
// and its control plane when it is a KubeadmControlPlane, in the namespace of the Cluster, as the indexes of the
// context hold them.
export function readObjectsOf(index: ContextIndex, cluster: ClusterObject): ReadonlyMap<string, string> {
  const namespace = namespaceOf(cluster) ?? "";
  const name = nameOf(cluster) ?? "";
  const key = `${namespace}/${name}`;
  const found = new Map<string, string>();
  const add = (group: string, kind: string, objectName: string) => {
    const address = addressOf(group, kind, objectName);

    for (const written of subjectKindsOf(kind)) found.set(`${written}/${objectName}`, address);
  };
  const addAll = (objects: readonly KubeObjectData[] | undefined) => {
    for (const object of objects ?? []) add("cluster.x-k8s.io", textOf(object.kind) ?? "", nameOf(object) ?? "");
  };

  addAll(index.machinesByCluster.get(key));
  addAll(index.machineSetsByCluster.get(key));
  addAll(index.deploymentsByCluster.get(key));
  addAll(index.poolsByCluster.get(key));

  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);

  if (reference !== undefined && isClusterApiObject(reference.apiGroup, reference.kind)) {
    const read = index.controlPlanes
      .get(`${reference.apiGroup}/${reference.kind}`)
      ?.get(`${namespace}/${reference.name}`);

    if (read !== undefined) add(reference.apiGroup, reference.kind, reference.name);
  }
  return found;
}

// A line of a message, nested as the parser gives it (SPEC-0003, P27), with the names of its subject.
export interface MessageLineView {
  readonly text: string;
  readonly bullet: boolean;
  // The subject of an aggregate, `<Kind> <names>`, which starts the text; the rest of the text follows it.
  readonly subject: { readonly kind: string; readonly names: readonly string[]; readonly length: number } | undefined;
  readonly children: readonly MessageLineView[];
}

function lineView(line: MessageLine): MessageLineView {
  const subject = line.subject?.form === "aggregate" ? line.subject : undefined;

  return {
    text: line.text,
    bullet: line.bullet,
    subject:
      subject === undefined ? undefined : { kind: subject.kind, names: subject.names, length: subject.text.length },
    children: line.children.map(lineView),
  };
}

export function messageLines(message: ConditionMessage): readonly MessageLineView[] {
  return message.state === "read" ? message.lines.map(lineView) : [];
}

// Notes (SPEC-0003, "What it takes and returns")

const INPUT_WORDS: Readonly<Record<string, string>> = {
  cluster: "its Cluster",
  healthChecks: "the MachineHealthChecks of its namespace, for the threshold of its Machines",
  machines: "its Machines",
  parts: "its control plane and its MachineDeployments",
  machinePools: "its MachinePools",
  clusterClass: "its ClusterClass, whose availability gates apply to it",
  bindings: "its ClusterResourceSetBindings",
  role: "the reference that names it",
  contract: "the contract of its definition",
  provider: "the provider of its definition",
  controllers: "the availability of the controllers of its providers",
};

// A note of the model, in words; undefined for the notes that the details show elsewhere: the failure fields, which
// have rows of their own, the reason of a deprecated condition, which has a row of its own too (SPEC-0014, P6, P11),
// and the MachinePools of unknown health, which follow the health.
export function noteWords(note: Note): string | undefined {
  switch (note.code) {
    case "input-not-given":
      return `Not read, so not given to the status model: ${INPUT_WORDS[note.input] ?? note.input}.`;
    case "field-unreadable":
      return `The field ${note.field} holds a value of the wrong type, read as unknown.`;
    case "kind-unknown":
      return "The status model does not know this kind.";
    case "never-available":
      return `The project never reports this Cluster available: it has no managed topology, and no ${note.missing.join(" and no ")}.`;
    case "no-machine":
      return "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.";
    case "applied-to-no-cluster":
      return "This ClusterResourceSet applied to no Cluster.";
    case "no-contract-status":
      return "No contract of the project names the status of this object.";
    case "controller-unknown":
      return `The availability of the controller of ${note.provider} is not known.`;
    case "stale-condition":
      return `${note.type} records a past failure: no issue, and at rest.`;
    case "machines-differ-from-spec":
      return "Its Machines differ from its spec while nothing rolls them out.";
    case "not-up-to-date":
      return note.type === "UpToDate"
        ? "It is not up to date with its owner: UpToDate says why."
        : "Its Machines are not up to date: MachinesUpToDate says why.";
    case "activities-not-written":
      return notWrittenWords(note);
    case "deprecated-failure":
    case "deprecated-reason":
    case "machine-pools-unknown":
      return undefined;
  }
}

// Why the health of an object rests on nothing (SPEC-0005, P10): the notes of the model, each in its words, as that of
// a field of the wrong type, else that the model does not know the object.
export function noBasisWords(notes: readonly Note[]): string[] {
  const words = notes.map(noteWords).filter((each): each is string => each !== undefined);

  return words.length === 0 ? ["The status model does not know this object."] : words;
}

// The status section

// The tone of the mark of a weight (SPEC-0003, P31): Ok, Issue, Activity and At rest, Unknown.
export function weightTone(weight: WeightedCondition["weight"]): Tone {
  switch (weight) {
    case "Ok":
      return "ok";
    case "Issue":
      return "error";
    case "Activity":
    case "At rest":
      return "info";
    case "Unknown":
      return "vague";
  }
}

// The source of the tone of the health (SPEC-0003, D2, P2): the activity that sets it, the object that holds it, and
// the time after which it turns to a warning.
export interface ToneSource {
  readonly tone: "progress" | "warning";
  readonly activity: Activity;
  readonly heldBy: { readonly kind: string | undefined; readonly name: string | undefined };
  // The length of its threshold, in seconds, and the instant at which it is passed; undefined when the project wrote
  // no start, which counts as past it.
  readonly seconds: number | undefined;
  readonly passesAt: number | undefined;
  // Whether that instant is later than the length alone gives it, which then says nothing true of it.
  readonly moved: boolean;
}

/**
 * The instant at which an activity outlasts its threshold, when it is later than its start plus the length: the first 30
 * minutes of its Cluster, or a wait of `minReadySeconds`, end after that (SPEC-0003, P2). A view then says the instant
 * and not the length, which can have passed with no warning.
 */
export function movedThresholdOf({ since, threshold }: Activity): number | undefined {
  if (since?.state !== "accepted" || threshold?.passesAt === undefined) return undefined;
  return threshold.passesAt > since.instant + threshold.seconds * 1000 ? threshold.passesAt : undefined;
}

// The form that pauses a Cluster (SPEC-0003, P19; SPEC-0001, R4.56 to R4.58): `spec.paused`, which reaches the Cluster
// and every object of it whose controller honours it, the annotation, which reaches the Cluster, its topology and its
// claims of IP addresses (SPEC-0019, F2), or both.
export type PauseForm = "spec.paused" | "annotation" | "both";

export const PAUSED_ANNOTATION = "cluster.x-k8s.io/paused";

export function pauseFormOf(cluster: ClusterObject): PauseForm | undefined {
  const field = fieldsOf(cluster.spec)?.paused === true;
  const annotations = fieldsOf(metadataOf(cluster)?.annotations);
  const annotation = annotations !== undefined && Object.hasOwn(annotations, PAUSED_ANNOTATION);

  if (field && annotation) return "both";
  if (field) return "spec.paused";
  return annotation ? "annotation" : undefined;
}

// What the project writes of an activity: the words after its label, the reason of the condition as written, N/A for one
// with no reason, or that no stage of the deletion is written yet; and the message of the condition, nested.
export interface StageView {
  readonly words: string;
  readonly lines: readonly MessageLineView[];
}

export interface ActivityView {
  readonly mark: Mark;
  readonly activity: Activity;
  // When it started, as the project wrote it.
  readonly since: Time | undefined;
  // What the project writes of it: the stage of a deletion, the reason of `TopologyReconciled` for an upgrade, with
  // the message of that condition, and the form of a pause.
  readonly stage: StageView | undefined;
  readonly pause: PauseForm | undefined;
  // The object that makes it hold, when it is another.
  readonly source: { readonly kind: string | undefined; readonly name: string | undefined } | undefined;
}

// A read that failed in the namespace of the Cluster: what the details say of it (P25), a load that failed there, a
// refresh that failed there, or both.
export interface ReadFailureView extends Holds {
  readonly descriptor: KindDescriptor;
}

export interface StatusSection {
  readonly health: HealthCell;
  readonly restsOn: WeightedCondition | undefined;
  readonly restsOnType: string | undefined;
  readonly toneSource: ToneSource | undefined;
  readonly activities: readonly ActivityView[];
  // Idle or Unknown, when no activity holds or a source cannot be read.
  readonly otherActivities: readonly Mark[];
  readonly reads: readonly ReadFailureView[];
  readonly summary: WeightedCondition | undefined;
  readonly summarySince: Time | undefined;
  readonly summaryLines: readonly MessageLineView[];
  readonly issues: readonly Issue[];
  readonly notes: readonly string[];
  readonly phase: { readonly written: string; readonly deprecated: boolean } | undefined;
  readonly failure: { readonly reason: string | undefined; readonly message: string | undefined } | undefined;
}

export function toneSourceOf(status: ObjectStatus): ToneSource | undefined {
  const { tone } = status;

  if (tone.tone === "health" || tone.setBy === undefined) return undefined;
  return {
    tone: tone.tone,
    activity: tone.setBy.activity,
    heldBy: { kind: tone.setBy.heldBy.kind, name: tone.setBy.heldBy.name },
    seconds: tone.setBy.activity.threshold?.seconds,
    passesAt: tone.setBy.activity.threshold?.passesAt,
    moved: movedThresholdOf(tone.setBy.activity) !== undefined,
  };
}

// What the details of a Cluster say that the project writes of an activity (SPEC-0004, "The details", 1): of Deleting,
// its stage, or that none is written yet (SPEC-0026, P9); of Upgrading, the reason of `TopologyReconciled`.
function stageOf(activity: Activity, conditions: ConditionsResult): StageView | undefined {
  const { name, condition } = activity;

  if (condition !== undefined && (name === "Deleting" || name === "Upgrading")) {
    return { words: condition.reason ?? "N/A", lines: messageLines(condition.parsedMessage) };
  }
  // The model hands no condition for a `Deleting` that is still `False`, or is not there. Of conditions that could not be
  // read, nothing says what is written: the notes of the model say that they could not be read.
  return name === "Deleting" && conditions.state === "read"
    ? { words: CLUSTER_DETAIL_WORDS.noStage, lines: [] }
    : undefined;
}

function activityViews(
  cluster: ClusterObject,
  status: ObjectStatus,
  conditions: ConditionsResult,
  cell: ActivityCell,
): ActivityView[] {
  const { activities } = status;

  if (activities.state !== "read") return [];

  const own = { kind: textOf(cluster.kind), name: nameOf(cluster) };

  return activities.activities.map((activity, index) => {
    const source =
      activity.source === undefined || (activity.source.kind === own.kind && activity.source.name === own.name)
        ? undefined
        : { kind: activity.source.kind, name: activity.source.name };

    return {
      mark: cell.marks[index],
      activity,
      since: parsedTimeOf(activity.since),
      stage: stageOf(activity, conditions),
      pause: activity.name === "Paused" ? pauseFormOf(cluster) : undefined,
      source,
    };
  });
}

function statusSection(
  cluster: ClusterObject,
  status: ObjectStatus,
  conditions: ConditionsResult,
  reads: readonly ReadFailureView[],
  controllersReadOnce: number | undefined,
): StatusSection {
  const cell = activityCell(status);
  const views = activityViews(cluster, status, conditions, cell);
  const { health } = status;
  const restsOn = health.health !== "none" && health.restsOn.form === "condition" ? health.restsOn : undefined;
  const summary =
    conditions.state === "read" ? conditions.conditions.find((condition) => condition.type === "Available") : undefined;
  const failure = status.notes.find((note) => note.code === "deprecated-failure");

  return {
    health: healthCell(status, controllersReadOnce),
    restsOn: restsOn?.condition,
    restsOnType: restsOn?.type,
    toneSource: toneSourceOf(status),
    activities: views,
    otherActivities: cell.marks.slice(views.length),
    reads,
    summary,
    summarySince: parsedTimeOf(summary?.lastTransitionTime),
    summaryLines: summary === undefined ? [] : messageLines(summary.parsedMessage),
    issues: health.health === "none" ? [] : health.issues,
    notes: status.notes.map(noteWords).filter((words): words is string => words !== undefined),
    phase:
      status.phase?.written === undefined
        ? undefined
        : { written: status.phase.written, deprecated: status.phase.deprecated },
    failure: failure?.code === "deprecated-failure" ? { reason: failure.reason, message: failure.message } : undefined,
  };
}

// The parts (P17)

// What a row of a part shows: its kind and name as text, what the model computes for it, and the available replicas
// of the desired.
export interface PartRow {
  readonly kind: string;
  readonly name: string;
  readonly namespace: string | undefined;
  // The node of the part in the tree of its Cluster, which its name opens (SPEC-0005, P5).
  readonly node: string;
  // A Machine of Cluster API, a control plane Machine of the Cluster's own or a stand-alone worker: its name opens its
  // details on the page of the Machines, and a button beside it keeps its node (SPEC-0008, "Changes to the approved
  // specs").
  readonly machine: boolean;
  readonly health: HealthCell;
  readonly activity: ActivityCell;
  // An input of its model is not loaded yet: its marks show the spinner.
  readonly pending: boolean;
  readonly available: number | undefined;
  readonly desired: number | undefined;
  // A MachinePool with no Machines, whose counters count the instances of its provider (SPEC-0003, P10).
  readonly withoutMachines: boolean;
}

function partRow(
  part: Part,
  counted: { available: number | undefined; desired: number | undefined },
  machine = false,
): PartRow {
  const kind = textOf(part.object.kind) ?? "";
  const name = nameOf(part.object) ?? "";

  return {
    kind,
    name,
    namespace: namespaceOf(part.object),
    node: addressOf("cluster.x-k8s.io", kind, name),
    machine,
    health: healthCell(part.status),
    activity: activityCell(part.status),
    pending: part.pending,
    available: counted.available,
    desired: counted.desired,
    withoutMachines: part.status.notes.some((note) => note.code === "no-machine"),
  };
}

// The available replicas of the desired, as the project counts them: `status.availableReplicas` of `spec.replicas`
// for a MachineDeployment, a MachineSet and a MachinePool; for a stand-alone Machine, one desired, available when its
// `Available` is `True` (core/reconcilers/cluster/cluster_controller_status.go:221-300).
function replicasRow(part: Part): PartRow {
  return partRow(part, {
    available: countOf(fieldsOf(part.object.status)?.availableReplicas),
    desired: countOf(fieldsOf(part.object.spec)?.replicas),
  });
}

function machineRow(part: MachinePart): PartRow {
  const available =
    part.conditions.state === "read"
      ? part.conditions.conditions.find((condition) => condition.type === "Available")?.status === "True"
        ? 1
        : 0
      : undefined;

  return partRow(part, { available, desired: 1 }, true);
}

// A list of parts, or how it is not given: still loading, or not read, which the reads that failed say.
export type Rows = { readonly state: "rows"; readonly rows: readonly PartRow[] } | { readonly state: InputState };

function rowsOf<T extends Part>(found: readonly T[] | InputState, row: (part: T) => PartRow): Rows {
  return typeof found === "string" ? { state: found } : { state: "rows", rows: found.map(row) };
}

// The counters of a part of a Cluster, `status.controlPlane` or `status.workers` (SPEC-0001, R2.12, R2.13).
export interface Counter {
  readonly label: string;
  readonly count: number | undefined;
  // Why a counter with no count is N/A.
  readonly why?: string;
}

const COUNTERS = [
  ["desiredReplicas", "desired"],
  ["replicas", "current"],
  ["readyReplicas", "ready"],
  ["availableReplicas", "available"],
  ["upToDateReplicas", "up to date"],
] as const;

function countersOf(cluster: ClusterObject, part: "controlPlane" | "workers"): Counter[] | undefined {
  const counters = fieldsOf(fieldsOf(cluster.status)?.[part]);

  if (counters === undefined) return undefined;
  return COUNTERS.map(([field, label]) => {
    const count = countOf(counters[field]);

    return count === undefined ? { label, count, why: noPartCounterWords(cluster, part) } : { label, count };
  });
}

export type { VersionCount };

function versionsOf(cluster: ClusterObject, part: "controlPlane" | "workers"): VersionCount[] {
  return listOf(fieldsOf(fieldsOf(cluster.status)?.[part])?.versions)
    .flatMap((entry) => {
      const version = textOf(fieldsOf(entry)?.version);

      return version === undefined ? [] : [{ version, replicas: countOf(fieldsOf(entry)?.replicas) }];
    })
    .sort((one, other) => compareVersions(one.version, other.version));
}

// Initialized and Provisioned (P27).
export type Answer =
  | { readonly answer: "Yes"; readonly since: Time | undefined }
  | { readonly answer: "No"; readonly reason: string | undefined }
  | { readonly answer: "Unknown"; readonly reason: string | undefined; readonly written: boolean };

// Initialized reads `ControlPlaneInitialized` as `conditionsOf` gives it: Yes when `True`, since its transition; No
// when `False`; Unknown for any other status, with its reason, and when the Cluster has not written it yet.
function initializedOf(conditions: ConditionsResult): { answer: Answer; condition: WeightedCondition | undefined } {
  const condition =
    conditions.state === "read"
      ? conditions.conditions.find((entry) => entry.type === "ControlPlaneInitialized")
      : undefined;

  if (condition === undefined) return { answer: { answer: "Unknown", reason: undefined, written: false }, condition };
  if (condition.status === "True") {
    return { answer: { answer: "Yes", since: parsedTimeOf(condition.lastTransitionTime) }, condition };
  }
  if (condition.status === "False") return { answer: { answer: "No", reason: condition.reason }, condition };
  return { answer: { answer: "Unknown", reason: condition.reason, written: true }, condition };
}

// Provisioned reads `status.initialization.infrastructureProvisioned`, which the controller writes only as true: No
// while it is unset on a Cluster that has a status, Unknown while the Cluster has none.
function provisionedOf(cluster: ClusterObject): Answer {
  const status = fieldsOf(cluster.status);

  if (status === undefined) return { answer: "Unknown", reason: undefined, written: false };
  return fieldsOf(status.initialization)?.infrastructureProvisioned === true
    ? { answer: "Yes", since: undefined }
    : { answer: "No", reason: undefined };
}

// The link of a part of a Cluster to the page of the Machines with the filter by its Cluster (SPEC-0008, P2): the
// Cluster of the filter, and how many Machines of the part the view read, those of the control plane by their label
// and every other Machine of the Cluster as a worker (SPEC-0008, fact 3). The count is undefined while the Machines of
// the namespace load, and when the view did not read them: the link then names no number.
export interface MachinesLink {
  readonly namespace: string;
  readonly cluster: string;
  readonly count: number | undefined;
}

// That of the control plane, which opens the Machines of the object that the Cluster names, by the filter by owner of
// that page, `owner` (SPEC-0011, P11); undefined where that list would not hold the Machines counted (`ownerOf`), and
// the link then opens those of the whole Cluster (SPEC-0008, "Notes and deviations").
export interface ControlPlaneMachinesLink extends MachinesLink {
  readonly owner: OwnerAddress | undefined;
}

// The control plane whose Machines the link opens (SPEC-0008, "Notes and deviations"): the object of the reference, of
// a kind that the page of the Machines takes, any but one of the core group (SPEC-0011, P11). None for a Cluster with no
// reference; for an object that is not there, of which that page shows no row; and while a Machine is of the control
// plane by its label and not by its controller, or the reverse, since the list would not be the one that the link counts.
function ownerOf(
  cluster: ClusterObject,
  reference: ReferenceView | undefined,
  machines: readonly KubeObjectData[],
): OwnerAddress | undefined {
  if (reference === undefined || reference.group === "cluster.x-k8s.io") return undefined;
  if (reference.read.state === "unread" && reference.read.reason === "not-found") return undefined;

  const { group, kind, name } = reference;
  const owner = { group, kind, namespace: namespaceOf(cluster) ?? "", name };

  return machines.every((machine) => isOfControlPlane(machine) === controlledBy(machine, owner)) ? owner : undefined;
}

function isOfControlPlane(machine: KubeObjectData): boolean {
  return roleOf(machine) === MACHINE_WORDS.controlPlane;
}

function machinesLinksOf(
  index: ContextIndex,
  cluster: ClusterObject,
  reference: ReferenceView | undefined,
): { readonly controlPlane: ControlPlaneMachinesLink; readonly workers: MachinesLink } {
  const namespace = namespaceOf(cluster) ?? "";
  const name = nameOf(cluster) ?? "";
  const link = { namespace, cluster: name };

  if (inputStateOf(index.objects.reads, index.objects.machines.key, namespace) !== "given") {
    return {
      controlPlane: { ...link, count: undefined, owner: ownerOf(cluster, reference, []) },
      workers: { ...link, count: undefined },
    };
  }

  const machines = index.machinesByCluster.get(`${namespace}/${name}`) ?? [];
  const controlPlane = machines.filter(isOfControlPlane).length;

  return {
    controlPlane: { ...link, count: controlPlane, owner: ownerOf(cluster, reference, machines) },
    workers: { ...link, count: machines.length - controlPlane },
  };
}

// The pages that the details of a Cluster open with the filter by it, by their ids (`src/renderer/pages/page-ids.ts`).
export type ListPage =
  | "machines"
  | "machine-deployments"
  | "machine-sets"
  | "machine-pools"
  | "machine-health-checks"
  | "machine-drain-rules"
  | "ip-addresses"
  | "cluster-resource-sets";

// The kinds whose objects have a door in the Workers, in the order of the doors after the link to the Machines
// (SPEC-0009, P5; SPEC-0010, "The page and its sidebar entry"; SPEC-0013, P12): the page of each, the kind and its
// plural, for the words, and its objects among those that the view read; none for the MachineDrainRules and for the
// IPAddressClaims, last, which the view of a Cluster never reads (SPEC-0013, P12; SPEC-0015, P13).
const DOOR_KINDS = [
  { page: "machine-deployments", kind: "MachineDeployment", noun: "MachineDeployments", objects: "machineDeployments" },
  { page: "machine-sets", kind: "MachineSet", noun: "MachineSets", objects: "machineSets" },
  { page: "machine-pools", kind: "MachinePool", noun: "MachinePools", objects: "machinePools" },
  // The check of the control plane too, which `spec.clusterName` tells and not a part (SPEC-0013, P12; decided while
  // implementing under the delegation for M2).
  {
    page: "machine-health-checks",
    kind: "MachineHealthCheck",
    noun: "MachineHealthChecks",
    objects: "healthChecks",
  },
  // Always there, with no count: no view of a Cluster reads the kind for one (SPEC-0013, P12).
  { page: "machine-drain-rules", kind: "MachineDrainRule", noun: "MachineDrainRules", objects: undefined },
  { page: "ip-addresses", kind: "IPAddressClaim", noun: "IPAddressClaims", objects: undefined },
] as const;

// A door of the Workers to the page of a kind with the filter by the Cluster: the page, the kind and its plural, the
// Cluster of the filter, and how many objects of the Cluster the view read, those that the page shows under that filter.
// The count is undefined while the kind is pending or was not read, since the view shows no count that it did not make.
export interface ListDoor {
  readonly page: ListPage;
  readonly kind: string;
  readonly noun: string;
  readonly namespace: string;
  readonly cluster: string;
  readonly count: number | undefined;
}

// The doors of the Workers. The one of a kind is left out at 0, once the kind was read, since it would open an empty
// list (SPEC-0009, P5), and on a cluster that does not serve the kind, whose page has no list to open (decided while
// implementing under the delegation for M2; SPEC-0010, "Notes and deviations"). That of a kind that the view does not
// read is always there, with no count, also on a cluster that does not serve the kind, whose page says so (SPEC-0013,
// P12; SPEC-0015, P13).
function listDoorsOf(index: ContextIndex, cluster: ClusterObject): ListDoor[] {
  const namespace = namespaceOf(cluster) ?? "";
  const name = nameOf(cluster) ?? "";

  return DOOR_KINDS.flatMap(({ page, kind, noun, objects }) => {
    const door = { page, kind, noun, namespace, cluster: name };

    if (objects === undefined) return [{ ...door, count: undefined }];

    const { key, items } = index.objects[objects];
    const state = inputStateOf(index.objects.reads, key, namespace);
    const count = state === "given" ? items.filter((object) => isOfCluster(object, namespace, name)).length : undefined;

    return state === "not-served" || count === 0 ? [] : [{ ...door, count }];
  });
}

// An endpoint of the API server as text, `spec.controlPlaneEndpoint` of a Cluster or of a control plane, its host and its
// port as written; undefined while it has no host.
export function endpointTextOf(value: unknown): string | undefined {
  const endpoint = fieldsOf(value);
  const host = textOf(endpoint?.host);
  const port = countOf(endpoint?.port);

  if (host === undefined || host === "") return undefined;
  return port === undefined ? host : `${host}:${port}`;
}

export interface ControlPlaneSection {
  readonly reference: ReferenceView | undefined;
  // The row Tenant of a KamajiControlPlane that the view read, after its object (SPEC-0028, P17); undefined for any
  // other control plane, and while the view has not read the KamajiControlPlane, whose reference then says why.
  readonly tenant: TenantRow | undefined;
  // With no reference, the control plane Machines of its own (SPEC-0001, R3.7).
  readonly machines: Rows | undefined;
  readonly counters: readonly Counter[] | undefined;
  // What its counters, and the counts of its versions, count, or "pending" while its object, which says it, loads
  // (SPEC-0028, P10).
  readonly unit: CountedUnit | "pending";
  readonly versions: readonly VersionCount[];
  // Where its versions come from when the Cluster does not copy them, from the object of the control plane, the second
  // with the label "deprecated"; and whether they wait for that object (SPEC-0028, P11).
  readonly versionsFrom: "status.versions" | "status.version" | undefined;
  readonly versionsPending: boolean;
  readonly initialized: Answer;
  readonly initializedCondition: WeightedCondition | undefined;
  readonly endpoint: string | undefined;
  // The control plane Machines of the Cluster on the page of the Machines (SPEC-0008, P2; SPEC-0011, P11).
  readonly machinesLink: ControlPlaneMachinesLink;
}

export interface WorkersSection {
  readonly counters: readonly Counter[] | undefined;
  readonly versions: readonly VersionCount[];
  readonly rows: readonly PartRow[];
  // The worker Machines of the Cluster on the page of the Machines (SPEC-0008, P2), and the doors to the pages of the
  // other kinds, after it (SPEC-0009, P5; SPEC-0010, "The page and its sidebar entry").
  readonly machinesLink: MachinesLink;
  readonly doors: readonly ListDoor[];
  // The kinds of part that are still loading, or that were not read.
  readonly pending: boolean;
  readonly unread: boolean;
}

// Whether the workers hold anything but their doors: the details of the root of the tree, which draw no door, leave the
// section out without it (SPEC-0004, "The details"; SPEC-0015, "Notes and deviations").
export function hasWorkers({ counters, versions, rows, pending, unread }: WorkersSection): boolean {
  return counters !== undefined || versions.length > 0 || rows.length > 0 || pending || unread;
}

export interface InfrastructureSection {
  readonly reference: ReferenceView | undefined;
  readonly provisioned: Answer;
  readonly failureDomains: readonly { readonly name: string; readonly controlPlane: boolean | undefined }[];
}

export interface NetworkSection {
  readonly apiServerPort: number | undefined;
  readonly pods: readonly string[];
  readonly services: readonly string[];
  readonly serviceDomain: string | undefined;
}

export interface ConditionView {
  readonly condition: WeightedCondition;
  readonly since: Time | undefined;
  readonly lines: readonly MessageLineView[];
}

export interface ClusterDetails {
  readonly cluster: ClusterObject;
  // The names of the Clusters that the view read in the namespace of the Cluster, which a message may name.
  readonly readClusters: readonly string[];
  // The objects of Cluster API of the Cluster that the view read, which a message may name, by `<Kind>/<name>` and by
  // the plural of the kind, `<Kinds>/<name>` (`subjectKindsOf`), each with the address of its node in the tree.
  readonly readObjects: ReadonlyMap<string, string>;
  // An input of the model of the Cluster is not loaded yet: its marks show the spinner.
  readonly pending: boolean;
  readonly status: StatusSection;
  readonly controlPlane: ControlPlaneSection | undefined;
  readonly workers: WorkersSection;
  readonly infrastructure: InfrastructureSection | undefined;
  readonly network: NetworkSection | undefined;
  // The section Add-ons (SPEC-0014, P3), which the tree leaves out; undefined on a cluster that does not serve them.
  readonly addOns: ClusterAddOns | undefined;
  readonly conditions: readonly ConditionView[] | undefined;
}

function controlPlaneSection(
  cluster: ClusterObject,
  parts: ClusterParts,
  index: ContextIndex,
  conditions: ConditionsResult,
  reference: ReferenceView | undefined,
  machinesLink: ControlPlaneMachinesLink,
): ControlPlaneSection | undefined {
  const machines =
    parts.controlPlaneMachines === undefined ? undefined : rowsOf(parts.controlPlaneMachines, machineRow);
  const counters = countersOf(cluster, "controlPlane");
  const own = controlPlaneVersionsOf(cluster, parts.controlPlane);
  const versions = own.state === "written" ? own.versions : [];
  const initialized = initializedOf(conditions);
  const found = parts.controlPlane;
  const tenant =
    reference !== undefined &&
    isKamajiControlPlane(reference.group, reference.kind) &&
    found !== undefined &&
    typeof found !== "string"
      ? tenantRowOf(found.object, index.objects.tenants, index.objects.reads)
      : undefined;
  const section = {
    reference,
    tenant,
    machines,
    counters,
    unit: controlPlaneUnitOf(cluster, parts.controlPlane),
    versions,
    versionsFrom: own.state === "written" && own.from !== "cluster" ? own.from : undefined,
    versionsPending: own.state === "pending",
    initialized: initialized.answer,
    initializedCondition: initialized.condition,
    endpoint: endpointTextOf(fieldsOf(cluster.spec)?.controlPlaneEndpoint),
    machinesLink,
  };
  // A Cluster with a status says whether its control plane is initialized, Unknown while it reports none yet.
  const empty =
    reference === undefined &&
    (machines === undefined || (machines.state === "rows" && machines.rows.length === 0)) &&
    counters === undefined &&
    versions.length === 0 &&
    section.endpoint === undefined &&
    fieldsOf(cluster.status) === undefined;

  return empty ? undefined : section;
}

function workersSection(
  cluster: ClusterObject,
  parts: ClusterParts,
  machinesLink: MachinesLink,
  doors: readonly ListDoor[],
): WorkersSection {
  const lists = [
    rowsOf(parts.machineDeployments, replicasRow),
    rowsOf(parts.machinePools, replicasRow),
    rowsOf(parts.machineSets, replicasRow),
    rowsOf(parts.workerMachines, machineRow),
  ];
  const rows = lists.flatMap((list) => (list.state === "rows" ? list.rows : []));
  const counters = countersOf(cluster, "workers");
  const versions = versionsOf(cluster, "workers");
  const pending = lists.some((list) => list.state === "pending");
  const unread = lists.some((list) => list.state === "held" || list.state === "not-read");

  // The section is there also for a Cluster with no worker, for its doors: that to the IPAddressClaims is always there
  // (SPEC-0015, P13), since the Machines of a control plane have claims too.
  return { counters, versions, rows, machinesLink, doors, pending, unread };
}

function infrastructureSection(
  cluster: ClusterObject,
  parts: ClusterParts,
  index: ContextIndex,
): InfrastructureSection | undefined {
  const reference = referenceView(
    index.objects.reads,
    cluster,
    "infrastructureRef",
    index.objects.infrastructures,
    parts.infrastructure,
  );
  const failureDomains = listOf(fieldsOf(cluster.status)?.failureDomains).flatMap((entry) => {
    const domain = fieldsOf(entry);
    const name = textOf(domain?.name);
    const controlPlane = domain?.controlPlane;

    return name === undefined
      ? []
      : [{ name, controlPlane: typeof controlPlane === "boolean" ? controlPlane : undefined }];
  });

  if (reference === undefined && failureDomains.length === 0 && fieldsOf(cluster.status) === undefined)
    return undefined;
  return { reference, provisioned: provisionedOf(cluster), failureDomains };
}

function cidrBlocksOf(ranges: unknown): string[] {
  return listOf(fieldsOf(ranges)?.cidrBlocks).flatMap((block) => {
    const text = textOf(block);

    return text === undefined || text === "" ? [] : [text];
  });
}

function networkSection(cluster: ClusterObject): NetworkSection | undefined {
  const network = fieldsOf(fieldsOf(cluster.spec)?.clusterNetwork);

  if (network === undefined) return undefined;

  const section = {
    apiServerPort: countOf(network.apiServerPort),
    pods: cidrBlocksOf(network.pods),
    services: cidrBlocksOf(network.services),
    serviceDomain: textOf(network.serviceDomain) || undefined,
  };
  const empty =
    section.apiServerPort === undefined &&
    section.pods.length === 0 &&
    section.services.length === 0 &&
    section.serviceDomain === undefined;

  return empty ? undefined : section;
}

export function conditionViews(conditions: ConditionsResult): ConditionView[] | undefined {
  if (conditions.state !== "read" || conditions.conditions.length === 0) return undefined;
  return conditions.conditions.map((condition) => ({
    condition,
    since: parsedTimeOf(condition.lastTransitionTime),
    lines: messageLines(condition.parsedMessage),
  }));
}

// The reads that failed in the namespace of the Cluster that a view found, of every kind that the view reads (P25). A
// load of the Clusters that failed was that of another namespace, since the host empties the one whose list failed, and
// is no failure of the Cluster found. A refresh of them that failed can be that of its own: the store keeps its objects
// when the reload of its watch fails (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:813-847, at
// v2.2.0), so the Cluster is shown as it was last read, and the failure is said (P26).
export function readFailuresOf(
  reads: ReadsState,
  kinds: readonly (KindDescriptor & { readonly key: string })[],
  namespace: string,
): ReadFailureView[] {
  return kinds.flatMap((descriptor) => {
    const holds = holdsOf(reads, descriptor.key, namespace);
    const load = descriptor.feeds === "rows" ? undefined : holds.load;

    return load === undefined && holds.refresh === undefined ? [] : [{ descriptor, load, refresh: holds.refresh }];
  });
}

// The details of a Cluster, from its parts and the reads of the view that shows it: the reads that failed in its
// namespace, and the names of the Clusters that it read there.
export function clusterDetailsOf(
  parts: ClusterParts,
  index: ContextIndex,
  failures: readonly ReadFailureView[],
  readClusters: readonly string[] = [],
): ClusterDetails {
  const { row } = parts;
  const { cluster } = row;
  const controlPlaneReference = referenceView(
    index.objects.reads,
    cluster,
    "controlPlaneRef",
    index.objects.controlPlanes,
    parts.controlPlane,
  );
  const machinesLinks = machinesLinksOf(index, cluster, controlPlaneReference);

  return {
    cluster,
    readClusters,
    readObjects: readObjectsOf(index, cluster),
    pending: row.pending,
    status: statusSection(cluster, row.status, row.conditions, failures, row.controllersReadOnce),
    controlPlane: controlPlaneSection(
      cluster,
      parts,
      index,
      row.conditions,
      controlPlaneReference,
      machinesLinks.controlPlane,
    ),
    workers: workersSection(cluster, parts, machinesLinks.workers, listDoorsOf(index, cluster)),
    infrastructure: infrastructureSection(cluster, parts, index),
    network: networkSection(cluster),
    addOns: clusterAddOnsOf(index, cluster),
    conditions: conditionViews(row.conditions),
  };
}

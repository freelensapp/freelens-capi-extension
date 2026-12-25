/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of MachinePools (SPEC-0010, "The list", P4, P5, P13, P16, P17), as pure functions of a row of
// the page, a MachinePool with what the status model returns for it, and of plain data, as the cells of the Machines
// are (`machine-cells.ts`). A mark of state comes from `statusOf` and `conditionsOf` alone (SPEC-0003, "How a view uses
// it"): the health, the activities and what the health rests on are the model's, and the field of P6 gives the word of
// the counters and the sentence of a note, never a health. The counters, the Node references and the versions are
// facts of the spec and the status of the pool, and the words are those of the project as written (SPEC-0010,
// "Words"), never reworded. The functions of P6, of P7 and of P16 are here too, which the sections of the details
// (`machine-pool-details.ts`) and the cells of the tree (`tree-cells.ts`) call, so that a pool reads alike in every
// place. The word of the counters, who sets the replicas and the versions reported have the form that the kinds with
// replicas share (`replica-sections.ts`; P2).

import { activityCell, countIn, healthCell } from "./cluster-cells";
import { UNREAD_WORDS } from "./cluster-details";
import { clusterLinkWords } from "./machine-cells";
import { countOf, fieldsOf, labelOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { namespaceRead } from "./read-state";
import { failuresOf } from "./reference-sections";
import { contractReferenceOf, isKubeadmConfig, targetReadOf } from "./references";
import { answerTexts, NOT_WRITTEN, reportedVersions, versionsDiffer, versionText } from "./replica-sections";
import { MACHINE_POOL_WORDS, MACHINE_WORDS, REPLICA_WORDS } from "./words";

import type { KubeObjectData, Note, ObjectStatus } from "../status/index";
import type { ActivityCell, HealthCell } from "./cluster-cells";
import type { MachineClusterInput, MachinePoolRow, ProviderKindObjects } from "./context";
import type { ClusterCell } from "./machine-cells";
import type { ReadsState } from "./read-state";
import type { ContractReference } from "./references";
import type { CountersWord, ReplicasAnswer, ReplicasSetBy } from "./replica-sections";

export type { CountersWord } from "./replica-sections";

// A name that sorts after every name, for a cell with none (SPEC-0004, P28).
const LAST = "\uffff";

// The annotation that says that something outside Cluster API sets the replicas of a MachinePool, unless its value is
// "false" (SPEC-0010, P7, fact 5; SPEC-0003, P20), the labels that a topology gives the pools that it owns (SPEC-0001,
// R4.50 to R4.52), and the two annotations of the bounds of an autoscaler (api/core/v1beta2/common_types.go:195, 205).
const REPLICAS_MANAGED_BY = "cluster.x-k8s.io/replicas-managed-by";
const TOPOLOGY_OWNED = "topology.cluster.x-k8s.io/owned";
const TOPOLOGY_POOL_NAME = "topology.cluster.x-k8s.io/pool-name";
const AUTOSCALER_MIN = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
const AUTOSCALER_MAX = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";

// The value of an annotation of an object, when the object holds it as text.
function annotationOf(object: KubeObjectData, key: string): string | undefined {
  const annotations = fieldsOf(metadataOf(object)?.annotations);

  return annotations !== undefined && Object.hasOwn(annotations, key) ? textOf(annotations[key]) : undefined;
}

// The field of P6

// How the page read the infrastructure pool that a MachinePool names (SPEC-0010, P6, "The reads"): still loading, its
// store or its definition; the object; or not read, refused, not found or its definition refused, with why, in the
// words that the page gives a reference that it could not read (SPEC-0004, P18).
export type InfrastructurePoolRead =
  | { readonly state: "pending" }
  | { readonly state: "found"; readonly object: KubeObjectData }
  | { readonly state: "unread"; readonly why: string };

// The infrastructure pool that a MachinePool names, `spec.template.spec.infrastructureRef`, when the reference names a
// group, a kind and a name.
export function infrastructurePoolOf(pool: KubeObjectData): ContractReference | undefined {
  return contractReferenceOf(fieldsOf(fieldsOf(fieldsOf(pool.spec)?.template)?.spec)?.infrastructureRef);
}

// A pool that names none: the schema requires the reference, so this only guards an object stored before a definition
// that required it (AGENTS.md, "Adding an API", step 1).
export const NO_INFRASTRUCTURE_POOL: InfrastructurePoolRead = {
  state: "unread",
  why: "The MachinePool names no infrastructure pool.",
};

// A pool whose reference names a KubeadmConfig, which Cluster API never writes there: no view but the tree reads the
// kind (P11; `machinePoolObjectReferencesOf`), so no read of it is on its way, and the answer is not pending.
const CONFIG_IN_ITS_PLACE: InfrastructurePoolRead = {
  state: "unread",
  why: "The MachinePool names a KubeadmConfig in the place of its infrastructure pool, which only the tree reads.",
};

// How a view of the MachinePools read the infrastructure pool that each of them names (SPEC-0010, P6, "The reads"), for
// the one function below that reads its field, from the kinds of a provider that it read, by `group/kind`: the object,
// when its kind holds it in the namespace of the pool, which the view read; pending while its definition or its store
// has not answered; else not read, with why, in the words that the views give a reference that they could not read
// (SPEC-0004, P18), followed by the message of each answer that holds its kind back. Each kind is indexed once for a
// render, by namespace and name, on first use. The object is found by its namespace and its name and handed on as plain
// data, and no other field of it is read here.
export function infrastructurePoolReads(
  reads: ReadsState,
  kinds: ReadonlyMap<string, ProviderKindObjects>,
): (pool: KubeObjectData) => InfrastructurePoolRead {
  const indexes = new Map<string, ReadonlyMap<string, KubeObjectData>>();
  const indexOf = (id: string, { items }: ProviderKindObjects): ReadonlyMap<string, KubeObjectData> => {
    const index =
      indexes.get(id) ??
      new Map(items.map((object) => [`${namespaceOf(object) ?? ""}/${nameOf(object) ?? ""}`, object]));

    indexes.set(id, index);
    return index;
  };

  return (pool) => {
    const reference = infrastructurePoolOf(pool);

    if (reference === undefined) return NO_INFRASTRUCTURE_POOL;
    if (isKubeadmConfig(reference.apiGroup, reference.kind)) return CONFIG_IN_ITS_PLACE;

    const id = `${reference.apiGroup}/${reference.kind}`;
    const objects = kinds.get(id);
    const namespace = namespaceOf(pool) ?? "";
    const kindRead = objects?.key === undefined ? "not-served" : namespaceRead(reads, objects.key, namespace);
    const object =
      objects !== undefined && kindRead !== "not-served" && kindRead.state === "read"
        ? indexOf(id, objects).get(`${namespace}/${reference.name}`)
        : undefined;

    if (object !== undefined) return { state: "found", object };

    const read = targetReadOf(objects?.resolution, kindRead, failuresOf(reads, objects?.key, namespace), false);

    if (read.state !== "unread") return { state: "pending" };
    return {
      state: "unread",
      why: [UNREAD_WORDS[read.reason], ...read.failures.map((failure) => failure.message)].join(" "),
    };
  };
}

// What the infrastructure pool says of the Machines of its pool (P6): the kind of the Machines that its provider keeps;
// none; no answer yet; or not known, the object not read, or the field of a type that is not text.
export type MachineKindAnswer =
  | { readonly answer: "kind"; readonly kind: string }
  | { readonly answer: "none" }
  | { readonly answer: "pending" }
  | { readonly answer: "not-known"; readonly cause: "not-read"; readonly why: string }
  | { readonly answer: "not-known"; readonly cause: "wrong-type" };

// `status.infrastructureMachineKind` of an infrastructure pool, the one field that the view reads of an object of a
// provider beyond what the status model reads (SPEC-0010, P6, decided by the maintainer on 2026-12-08), read as the
// controller reads it, set and not empty (fact 8), from the plain data of the object: a text that is not empty is a
// kind, a field that is missing or empty is none, and a value of any other type is not known. Nothing else of the
// object is read here.
export function machineKindOf(read: InfrastructurePoolRead): MachineKindAnswer {
  if (read.state === "pending") return { answer: "pending" };
  if (read.state === "unread") return { answer: "not-known", cause: "not-read", why: read.why };

  const kind = fieldsOf(read.object.status)?.infrastructureMachineKind;

  if (kind === undefined || kind === null || kind === "") return { answer: "none" };
  return typeof kind === "string" ? { answer: "kind", kind } : { answer: "not-known", cause: "wrong-type" };
}

// Machines where the infrastructure pool names the kind of the Machines that its provider keeps, also at zero and
// while the pool has no Machine; replicas where it names none or the view does not know it (P4).
export function countersWordOf(answer: MachineKindAnswer): CountersWord {
  if (answer.answer === "pending") return "pending";
  return answer.answer === "kind" ? "Machines" : "replicas";
}

// "Not read." with why, once, whether the words of the page start with it or not.
export function notReadWords(why: string): string {
  return why.startsWith(MACHINE_POOL_WORDS.notRead) ? why : `${MACHINE_POOL_WORDS.notRead} ${why}`.trim();
}

// The line of what the counters of a pool count, in the tooltip of its Replicas cell (P4): none while the read is
// pending, never "Not read.", which is an answer; where the view does not know the field, why, and that the
// infrastructure pool tells what the counters count, with nothing of what they copy.
export function countersLine(answer: MachineKindAnswer): readonly string[] {
  switch (answer.answer) {
    case "kind":
      return MACHINE_POOL_WORDS.countsMachines;
    case "none":
      return MACHINE_POOL_WORDS.countsReplicas;
    case "pending":
      return [];
    case "not-known":
      return [
        answer.cause === "wrong-type" ? MACHINE_POOL_WORDS.wrongType : notReadWords(answer.why),
        MACHINE_POOL_WORDS.countsNotKnown,
      ];
  }
}

// The note of the model that a pool asked to run replicas has no Machine (SPEC-0003, P10), in the words of this view
// (P4), which never say of the counters what the field denies: undefined while the read is pending, when the spinner
// of the host stands in the place of the sentence.
export function noMachinesWords(answer: MachineKindAnswer): readonly string[] | undefined {
  switch (answer.answer) {
    case "kind":
      return [MACHINE_POOL_WORDS.noMachinesYet(answer.kind)];
    case "none":
      return [MACHINE_POOL_WORDS.noMachinesNoKind];
    case "pending":
      return undefined;
    case "not-known":
      return [
        MACHINE_POOL_WORDS.noMachines,
        answer.cause === "wrong-type" ? MACHINE_POOL_WORDS.wrongType : notReadWords(answer.why),
      ];
  }
}

// Who sets the replicas (P7)

// The answer of the topology for a pool that carries `topology.cluster.x-k8s.io/owned` (P7; SPEC-0009, P8): from the
// item of `spec.topology.workers.machinePools` of its Cluster whose `name` is the label
// `topology.cluster.x-k8s.io/pool-name` of the pool, whether it sets `replicas`; with no such item, which of the three
// holds; with the Cluster not read, "Not read." and why, never another answer; "pending" while the Clusters load.
// Its target, the Cluster, is there when the topology sets the number, and for that answer alone.
function topologyAnswer(pool: KubeObjectData, cluster: MachineClusterInput): ReplicasAnswer | "pending" | undefined {
  if (labelOf(pool, TOPOLOGY_OWNED) === undefined) return undefined;
  if (cluster === "pending") return "pending";

  if (typeof cluster === "string") {
    const name = textOf(fieldsOf(pool.spec)?.clusterName) ?? "";
    const why = clusterLinkWords(cluster, name, namespaceOf(pool) ?? "");

    return { text: MACHINE_POOL_WORDS.notRead, tooltip: why === undefined ? [] : [why] };
  }

  const none = (why: string): ReplicasAnswer => ({ text: REPLICA_WORDS.noTopologyEntry, tooltip: [why] });
  const topology = fieldsOf(fieldsOf(cluster.object.spec)?.topology);

  if (topology === undefined) return none("Its Cluster has no topology.");

  const name = labelOf(pool, TOPOLOGY_POOL_NAME);

  if (name === undefined) return none(`The MachinePool carries no label ${TOPOLOGY_POOL_NAME}.`);

  const item = listOf(fieldsOf(topology.workers)?.machinePools)
    .map(fieldsOf)
    .find((entry) => textOf(entry?.name) === name);

  if (item === undefined) {
    return none(`No item of spec.topology.workers.machinePools of its Cluster is named ${name}.`);
  }
  return item.replicas === undefined || item.replicas === null
    ? { text: REPLICA_WORDS.notSetByTopology, tooltip: [] }
    : { text: REPLICA_WORDS.setByTopology, tooltip: [], target: "cluster" };
}

// Who sets `spec.replicas` of a pool (SPEC-0010, P7): the answer of the topology first, a link to the details of the
// Cluster where the topology sets the number, then that of the annotation, each with its tooltip; and the bounds of an
// autoscaler. While the Clusters of a pool that a topology owns still load, the answer of the topology is pending.
export function replicasSetBy(pool: KubeObjectData, cluster: MachineClusterInput): ReplicasSetBy {
  const read = topologyAnswer(pool, cluster);
  const pending = read === "pending";
  const topology = read === "pending" ? undefined : read;
  const answers: ReplicasAnswer[] = topology === undefined ? [] : [topology];

  // Any value other than "false", an empty one included, as the project reads the annotation (fact 5), followed by the
  // value as written when it is not empty.
  const managedBy = annotationOf(pool, REPLICAS_MANAGED_BY);

  if (managedBy !== undefined && managedBy !== "false") {
    answers.push({
      text: managedBy === "" ? MACHINE_POOL_WORDS.setOutside : `${MACHINE_POOL_WORDS.setOutside}: ${managedBy}`,
      // Beside a topology that sets the number, the topology writes it whatever the annotation; alone, the number asked
      // follows what is observed.
      tooltip: [topology?.target === "cluster" ? MACHINE_POOL_WORDS.setByBothNote : MACHINE_POOL_WORDS.setOutsideNote],
    });
  }

  const min = annotationOf(pool, AUTOSCALER_MIN);
  const max = annotationOf(pool, AUTOSCALER_MAX);
  const bounds =
    min === undefined && max === undefined
      ? undefined
      : { text: REPLICA_WORDS.autoscalerBounds(min, max), tooltip: REPLICA_WORDS.autoscalerBoundsNote };

  return {
    answers,
    text: answers.length === 0 ? undefined : answerTexts(answers).join(", "),
    tooltip: answers.flatMap((answer) => answer.tooltip),
    bounds,
    search: [...answers.map((answer) => answer.text), ...(bounds === undefined ? [] : [bounds.text])],
    pending,
  };
}

// The ready Nodes (P16)

// The row "Ready Nodes: <n> of <m>" of a pool whose infrastructure pool names no kind (SPEC-0010, P16), with the label
// "deprecated": what the controller last counted, and never that the Nodes are ready now, which its tooltip says. It
// derives no health and no activity.
export interface ReadyNodesRow {
  readonly text: string;
  readonly label: typeof MACHINE_POOL_WORDS.deprecated;
  readonly tooltip: readonly string[];
}

// The row of P16, for the second case of P4 alone: where the provider keeps Machines, Ready and Available count them
// already, and where the view does not know the field or its read is pending, it cannot say which case holds. <n> is
// `status.deprecated.v1beta1.readyReplicas` and <m> is `status.replicas`; a counter of the block that is missing while
// the block is there reads 0, since the serialization leaves out a 0, and with no deprecated block, or no
// `status.replicas`, the number reads N/A, with "not written yet".
export function readyNodesRow(pool: KubeObjectData, answer: MachineKindAnswer): ReadyNodesRow | undefined {
  if (answer.answer !== "none") return undefined;

  const status = fieldsOf(pool.status);
  const block = fieldsOf(fieldsOf(status?.deprecated)?.v1beta1);
  const counter = (field: string): number | undefined => {
    if (block === undefined) return undefined;
    return block[field] === undefined || block[field] === null ? 0 : countOf(block[field]);
  };
  const ready = counter("readyReplicas");
  const replicas = countOf(status?.replicas);
  const available = counter("availableReplicas");
  const unavailable = counter("unavailableReplicas");

  return {
    text: MACHINE_POOL_WORDS.readyNodes(String(ready ?? "N/A"), String(replicas ?? "N/A")),
    label: MACHINE_POOL_WORDS.deprecated,
    tooltip: [
      ...(ready === undefined ? [`Ready (deprecated): ${NOT_WRITTEN}`] : []),
      ...(replicas === undefined ? [`Current: ${NOT_WRITTEN}`] : []),
      MACHINE_POOL_WORDS.readyNodesAvailable(available === undefined ? NOT_WRITTEN : String(available)),
      MACHINE_POOL_WORDS.readyNodesUnavailable(unavailable === undefined ? NOT_WRITTEN : String(unavailable)),
      MACHINE_POOL_WORDS.readyNodesNote,
    ],
  };
}

// The cells

// The Cluster of a pool (SPEC-0010, "The list", Cluster): `spec.clusterName`, a link when the view read the Cluster,
// else text with why in the tooltip, as the same column of the Machines; the sort is the pair of the Cluster and the
// name (P13), which the callback of the page returns as an array.
export interface PoolClusterCell extends Omit<ClusterCell, "sort"> {
  readonly sort: readonly [string, string];
}

export function clusterCell(row: MachinePoolRow): PoolClusterCell {
  const { pool } = row;
  const name = textOf(fieldsOf(pool.spec)?.clusterName);
  const unset = name === undefined || name === "";

  // The schema requires `spec.clusterName`, so the N/A only guards an object stored before a definition that required
  // it (AGENTS.md, "Adding an API", step 1).
  return {
    text: unset ? "N/A" : name,
    link: typeof row.cluster === "object",
    tooltip: unset ? "spec.clusterName is not set" : clusterLinkWords(row.cluster, name, namespaceOf(pool) ?? ""),
    sort: [unset ? LAST : name, nameOf(pool) ?? ""],
  };
}

// The counters of a pool, by the fields of the project at `v1beta2`, the desired from the spec (SPEC-0004, P8).
export const COUNTERS = [
  ["Desired", "spec", "replicas"],
  ["Current", "status", "replicas"],
  ["Ready", "status", "readyReplicas"],
  ["Available", "status", "availableReplicas"],
  ["Up to date", "status", "upToDateReplicas"],
] as const;

// The Replicas of a pool (SPEC-0010, "The list", Replicas; P4): the available of the desired, as `2/3`, N/A in the
// place of a number that is not written; every counter for the tooltip, each with the word of what it counts, or the
// number alone while the read of that word is pending, when the page shows the spinner of the host after it; the line
// of what the counters count; who sets the replicas, which the tooltip says after the desired (P7); and the row of the
// ready Nodes (P16). It sorts by the available, then the desired (SPEC-0004, P28), a number not written last.
export interface PoolReplicasCell {
  readonly text: string;
  readonly sort: readonly [number, number];
  readonly word: CountersWord;
  readonly counters: readonly { readonly label: string; readonly value: string }[];
  readonly line: readonly string[];
  readonly setBy: ReplicasSetBy;
  readonly readyNodes: ReadyNodesRow | undefined;
}

export function replicasCell(row: MachinePoolRow, answer: MachineKindAnswer): PoolReplicasCell {
  const { pool } = row;
  const word = countersWordOf(answer);
  const counts = COUNTERS.map(([label, part, field]) => ({ label, count: countOf(fieldsOf(pool[part])?.[field]) }));
  const desired = counts[0].count;
  const available = counts[3].count;

  return {
    text: available === undefined && desired === undefined ? "N/A" : `${available ?? "N/A"}/${desired ?? "N/A"}`,
    sort: [available ?? Number.POSITIVE_INFINITY, desired ?? Number.POSITIVE_INFINITY],
    word,
    counters: counts.map(({ label, count }) => ({
      label,
      value: count === undefined ? NOT_WRITTEN : word === "pending" ? String(count) : countIn(count, word),
    })),
    line: countersLine(answer),
    setBy: replicasSetBy(pool, row.cluster),
    readyNodes: readyNodesRow(pool, answer),
  };
}

// How many names of Nodes the tooltip of the Nodes cell lists (P4).
const NODES_SHOWN = 5;

// The Nodes of a pool (SPEC-0010, "The list", Nodes; P4): the number of the references of `status.nodeRefs` alone, not
// a fraction, with the first five names and how many more there are in its tooltip; 0 for a pool with a status and no
// reference; N/A for a pool with no status, with "not written yet", which sorts last.
export interface PoolNodesCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly sort: number;
}

export function nodesCell(pool: KubeObjectData): PoolNodesCell {
  const status = fieldsOf(pool.status);

  if (status === undefined) {
    return { text: "N/A", tooltip: [MACHINE_POOL_WORDS.notWritten], sort: Number.POSITIVE_INFINITY };
  }

  const references = listOf(status.nodeRefs);
  const names = references.slice(0, NODES_SHOWN).map((reference) => textOf(fieldsOf(reference)?.name) ?? "N/A");
  const more = references.length - names.length;

  return {
    text: String(references.length),
    tooltip: [...names, ...(more > 0 ? [`and ${more} more`] : [])],
    sort: references.length,
  };
}

// The version of a pool (SPEC-0010, P5): `spec.template.spec.version`, the version wanted, and, only when
// `status.versions` holds a version other than it, both, "wanted <a>, reported <b>", the versions reported joined by
// commas in the order of the status, as written and never sorted again; two versions are compared by their text alone,
// so a version reported with build metadata always shows both. The count of each is in the tooltip, in the word of P4.
// It carries no mark of `UpToDate`. N/A with "not set" when no version is wanted. The list sorts on the version wanted,
// through `versionRanks` of `cluster-cells.ts`.
export interface PoolVersionCell {
  readonly text: string;
  readonly wanted: string | undefined;
  readonly reported: readonly string[];
  readonly tooltip: readonly string[];
}

export function versionCell(pool: KubeObjectData, word: CountersWord): PoolVersionCell {
  const written = textOf(fieldsOf(fieldsOf(fieldsOf(pool.spec)?.template)?.spec)?.version);
  const wanted = written === undefined || written === "" ? undefined : written;
  const entries = reportedVersions(fieldsOf(pool.status)?.versions);
  const reported = entries.map((entry) => entry.version);
  const counted = entries.map((entry) => versionText(entry, word));

  return {
    text:
      wanted === undefined
        ? "N/A"
        : versionsDiffer(wanted, entries)
          ? `${MACHINE_WORDS.wanted} ${wanted}, ${MACHINE_WORDS.reported} ${reported.join(", ")}`
          : wanted,
    wanted,
    reported,
    tooltip: [`Wanted: ${wanted ?? "not set"}`, `Reported: ${counted.length === 0 ? NOT_WRITTEN : counted.join(", ")}`],
  };
}

// The activities of a pool (SPEC-0010, "The list", Activity), as the model gives them: never Idle, since a pool writes
// neither `RollingOut` nor `Remediating`, so Unknown, alone or after the others, with that reason for its tooltip
// (SPEC-0003, "Activity"); a deleting pool shows Deleting alone.
export function poolActivityCell(status: ObjectStatus): ActivityCell {
  const cell = activityCell(status);

  return {
    ...cell,
    marks: cell.marks.map((mark) =>
      mark.word === "Unknown" && mark.why === undefined ? { ...mark, why: MACHINE_POOL_WORDS.activityUnknown } : mark,
    ),
  };
}

function noteOf<Code extends Note["code"]>(
  status: ObjectStatus,
  code: Code,
): Extract<Note, { code: Code }> | undefined {
  return status.notes.find((note): note is Extract<Note, { code: Code }> => note.code === code);
}

function machinesNotRead(status: ObjectStatus): boolean {
  return status.notes.some((note) => note.code === "input-not-given" && note.input === "machines");
}

// The Condition of a pool (SPEC-0010, "The list", Condition; SPEC-0004, P12): the health as `healthCell` gives it, with
// the lines of its tooltip: the note of the model that the pool has no Machines, in the words of P4, or that its
// Machines were not read; for a deleting pool, to which the model gives no health, "No health: the MachinePool is
// deleting" (P17). While the read of the field of P6 is pending, the spinner of the host stands in the place of the
// note. The view never turns the Unknown of the model into a health from the counters or from the phase.
export interface PoolConditionCell extends HealthCell {
  readonly tooltip: readonly string[];
  readonly notePending: boolean;
}

export function conditionCell(row: MachinePoolRow, answer: MachineKindAnswer): PoolConditionCell {
  const health = healthCell(row.status, row.controllersReadOnce);

  if (health.none === "deleting") return { ...health, tooltip: [MACHINE_POOL_WORDS.deleting], notePending: false };
  if (machinesNotRead(row.status)) {
    return { ...health, tooltip: [MACHINE_POOL_WORDS.machinesNotRead], notePending: false };
  }
  if (noteOf(row.status, "no-machine") === undefined) return { ...health, tooltip: [], notePending: false };

  const words = noMachinesWords(answer);

  return { ...health, tooltip: words ?? [], notePending: words === undefined };
}

// The Status of a pool (SPEC-0010, "The list", Status; P4): what its health rests on, as the model gives it, the
// available of the desired in the word of P4, "0 of 1 Machines available", with no word while its read is pending,
// when the page shows the spinner of the host in its place; for a pool with no Machine that is asked replicas, the note
// of the model in the words of P4, with the deprecated `Ready` in the tooltip (SPEC-0003, P10), the sentence undefined
// while the read is pending; N/A with "not written yet" for a pool with no status, N/A with the tooltip of its
// Condition for a deleting pool (P17), and the reason for a pool whose Machines the view could not read. It sorts by
// its text (SPEC-0004, P28).
export type PoolStatusCell =
  | {
      readonly state: "counts";
      readonly available: string;
      readonly replicas: string;
      readonly word: CountersWord;
      readonly text: string;
    }
  | {
      readonly state: "note";
      readonly sentence: string | undefined;
      readonly tooltip: readonly string[];
      readonly text: string;
    }
  | { readonly state: "none"; readonly text: string; readonly tooltip: string };

export function statusCell(row: MachinePoolRow, answer: MachineKindAnswer): PoolStatusCell {
  const { health } = row.status;

  if (health.health === "none") {
    return {
      state: "none",
      text: "N/A",
      tooltip: health.because === "deleting" ? MACHINE_POOL_WORDS.deleting : MACHINE_POOL_WORDS.notWritten,
    };
  }
  if (fieldsOf(row.pool.status) === undefined) {
    return { state: "none", text: "N/A", tooltip: MACHINE_POOL_WORDS.notWritten };
  }
  if (machinesNotRead(row.status)) {
    return {
      state: "none",
      text: MACHINE_POOL_WORDS.machinesNotRead,
      tooltip: MACHINE_POOL_WORDS.machinesNotRead,
    };
  }

  const machineless = noteOf(row.status, "no-machine");

  if (machineless !== undefined) {
    const words = noMachinesWords(answer);
    const ready = machineless.deprecatedReady;

    return {
      state: "note",
      sentence: words?.[0],
      tooltip: [
        ...(words ?? []),
        ready === undefined
          ? "Ready (deprecated): not written"
          : `Ready (deprecated): ${ready.status ?? "N/A"}, ${ready.reason ?? "N/A"}`,
      ],
      text: words?.[0] ?? "",
    };
  }

  const basis = health.restsOn;

  if (basis.form !== "replicas") {
    return { state: "none", text: "N/A", tooltip: "The status model gives this MachinePool no count to rest on." };
  }

  const word = countersWordOf(answer);
  const available = String(basis.available ?? "N/A");
  const replicas = String(basis.replicas ?? "N/A");

  return {
    state: "counts",
    available,
    replicas,
    word,
    text: `${available} of ${replicas}${word === "pending" ? "" : ` ${word}`} available`,
  };
}

// The words of a row that its columns show, which the search matches next to the fields that `getSearchFields()` of
// the host gives and to the texts of `PoolSearchLists` (P13): the Cluster, the version wanted and the versions
// reported, the health, stale, each activity that the model gives with its state, never the Unknown that the Activity
// column adds for every pool, the text of the Status cell, the words of who sets the replicas (P7) and, for a pool
// whose infrastructure pool names no kind, the text of the row of P16. They are made at
// each call, since they change while the pool keeps its version: with its Machines, its Cluster, the health checks and
// the controllers, with the topology of its Cluster, and with the field of P6. The marks of state of a row whose
// inputs are still loading show the spinner, and give no word.
export function searchWords(cells: {
  readonly cluster: PoolClusterCell;
  readonly replicas: PoolReplicasCell;
  readonly version: PoolVersionCell;
  readonly health: PoolConditionCell | undefined;
  readonly activity: ActivityCell | undefined;
  readonly status: PoolStatusCell | undefined;
}): string[] {
  const { status } = cells;

  return [
    ...(cells.cluster.text === "N/A" ? [] : [cells.cluster.text]),
    ...(cells.version.wanted === undefined ? [] : [cells.version.wanted]),
    ...cells.version.reported,
    ...(cells.health?.mark === undefined ? [] : [cells.health.mark.word]),
    ...(cells.health !== undefined && cells.health.stale.length > 0 ? ["stale"] : []),
    // Every activity but Unknown, which every pool that is not deleting carries ("The list", Activity): it tells no
    // pool from another, and "Unknown" stays the filter of the pools of unknown health (P13).
    ...(cells.activity?.marks ?? [])
      .filter((mark) => mark.word !== "Unknown")
      .flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
    ...(status === undefined || status.text === "" || status.text === "N/A" ? [] : [status.text]),
    ...cells.replicas.setBy.search,
    ...(cells.replicas.readyNodes === undefined ? [] : [cells.replicas.readyNodes.text]),
  ];
}

// The cells of one row of the list, from the result of the model for its MachinePool and from how the page read its
// infrastructure pool (P6). The sort of every column is a field of its cell; the page sorts the Version by
// `versionRanks` over `version.wanted`.
export interface MachinePoolRowCells {
  readonly cluster: PoolClusterCell;
  readonly replicas: PoolReplicasCell;
  readonly nodes: PoolNodesCell;
  readonly version: PoolVersionCell;
  readonly activity: ActivityCell;
  readonly health: PoolConditionCell;
  readonly status: PoolStatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

export function rowCells(row: MachinePoolRow, infrastructure: InfrastructurePoolRead): MachinePoolRowCells {
  const answer = machineKindOf(infrastructure);
  const cluster = clusterCell(row);
  const replicas = replicasCell(row, answer);
  const nodes = nodesCell(row.pool);
  const version = versionCell(row.pool, replicas.word);
  const activity = poolActivityCell(row.status);
  const health = conditionCell(row, answer);
  const status = statusCell(row, answer);
  const words = { cluster, replicas, version };

  return {
    cluster,
    replicas,
    nodes,
    version,
    activity,
    health,
    status,
    search: row.pending
      ? searchWords({ ...words, health: undefined, activity: undefined, status: undefined })
      : searchWords({ ...words, health, activity, status }),
    pending: row.pending,
  };
}

// The search of the names of the Nodes and of the provider IDs (P13)

// The names of the Nodes of `status.nodeRefs` and the provider IDs of `spec.providerIDList` of each pool, as the two
// texts that the search of the layout matches (SPEC-0010, P13): a pool can hold 10,000 of each (fact 7), and the
// layout calls the search filters of a page for every item each time it filters, so each list is joined once into one
// text, with a newline between its names, which no search holds, and kept under the `uid` and the `resourceVersion` of
// the pool, which change with the lists. The page keeps one for its mount, and sweeps it with the pools that it lists.
export class PoolSearchLists {
  #entries = new Map<string, { readonly version: string; readonly texts: readonly string[] }>();

  // The `uid` of a pool, under which its texts are kept; its namespace and name for an object with none.
  static idOf(pool: KubeObjectData): string {
    return textOf(metadataOf(pool)?.uid) ?? `${namespaceOf(pool) ?? ""}/${nameOf(pool) ?? ""}`;
  }

  // The texts of a pool, none for an empty list: the same texts for the same `uid` and `resourceVersion`.
  of(pool: KubeObjectData): readonly string[] {
    const id = PoolSearchLists.idOf(pool);
    const version = textOf(metadataOf(pool)?.resourceVersion) ?? "";
    const entry = this.#entries.get(id);

    if (entry !== undefined && entry.version === version) return entry.texts;

    const nodes = listOf(fieldsOf(pool.status)?.nodeRefs).flatMap((reference) => {
      const name = textOf(fieldsOf(reference)?.name);

      return name === undefined || name === "" ? [] : [name];
    });
    const providerIDs = listOf(fieldsOf(pool.spec)?.providerIDList).flatMap((id) => {
      const text = textOf(id);

      return text === undefined || text === "" ? [] : [text];
    });
    const texts = [nodes, providerIDs].filter((list) => list.length > 0).map((list) => list.join("\n"));

    this.#entries.set(id, { version, texts });
    return texts;
  }

  // Forgets the pools that are gone: every pool whose id is not among these.
  sweep(uids: ReadonlySet<string>): void {
    this.#entries = new Map([...this.#entries].filter(([id]) => uids.has(id)));
  }
}

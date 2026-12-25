/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a kind with replicas share (SPEC-0010, P2): a MachinePool now, and, as their specs bring their
// details, a MachineDeployment and a MachineSet (SPEC-0009, P7), a KubeadmControlPlane (SPEC-0011) and the part of a
// class (SPEC-0012, P10). Four groups of rows, as pure functions of plain data, each placed by the details that call
// them, and drawn by `src/renderer/details/replica-sections.tsx`:
//
// - the counters, each with the word of what it counts and its tooltip, which the caller gives;
// - who sets the replicas, with the answers and the bounds that the caller gives;
// - the versions, Wanted and Reported (SPEC-0010, P5);
// - the template of the Machines, its metadata and the fields of its spec that are not a section of their own, in one
//   format for every kind, with the words that differ by kind, which this module holds and no caller words.
//
// It takes data and never an object of one kind, and derives no health and no activity. The row Topology of the section
// Place, which every kind with replicas has too (SPEC-0010, P1; SPEC-0009, P7), is here with them.

import { annotationsOf } from "./annotations";
import { countIn } from "./cluster-cells";
import { countOf, fieldsOf, listOf, textOf } from "./objects";
import { MACHINE_DETAIL_WORDS, MACHINE_POOL_WORDS, REPLICA_DETAIL_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { CountedUnit } from "./cluster-cells";

function written(value: unknown): string | undefined {
  const text = textOf(value);

  return text === undefined || text === "" ? undefined : text;
}

// The counters

// The word of what the counters of an object count (SPEC-0010, P4), or that its read is pending, when the spinner of
// the host stands in its place.
export type CountersWord = CountedUnit | "pending";

// A counter that is not written, in the words of every view of the replicas (SPEC-0010, P4).
export const NOT_WRITTEN = `N/A, ${MACHINE_POOL_WORDS.notWritten}`;

export interface ReplicaCounterInput {
  readonly label: string;
  // Undefined for a counter that is not written; a 0 that is written is a 0.
  readonly count: number | undefined;
  // What the project counts in it for this object, which the caller says.
  readonly tooltip: readonly string[];
}

export interface CounterRow {
  readonly label: string;
  // The count with its word, the count alone while the word is pending, or N/A with "not written yet".
  readonly text: string;
  // The spinner of the host stands after the count, in the place of the word and of the tooltip (SPEC-0010, P4).
  readonly pending: boolean;
  // Empty while the read of the word is pending: what the counters count follows from it.
  readonly tooltip: readonly string[];
}

// The rows of the counters (SPEC-0010, "The details", 4), in the order in which the caller gives them.
export function counterRows(counters: readonly ReplicaCounterInput[], word: CountersWord): CounterRow[] {
  return counters.map(({ label, count, tooltip }) => ({
    label,
    text: count === undefined ? NOT_WRITTEN : word === "pending" ? String(count) : countIn(count, word),
    pending: word === "pending" && count !== undefined,
    tooltip: word === "pending" ? [] : tooltip,
  }));
}

// Who sets the replicas

// An answer to who sets the replicas of an object (SPEC-0009, P8; SPEC-0010, P7), with the lines of its tooltip, and
// what it names, which the caller links: the Cluster whose topology sets the number, or the controller of the object,
// the MachineDeployment of a MachineSet; with no target it is text.
export interface ReplicasAnswer {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly target?: "cluster" | "controller";
}

// The texts of the answers as a view joins them in one line, by a comma, that of the topology first (SPEC-0010, P7):
// "Not read." leaves its full stop before the comma.
export function answerTexts(answers: readonly ReplicasAnswer[]): string[] {
  return answers.map(({ text }, index) => (index < answers.length - 1 ? text.replace(/\.$/, "") : text));
}

// Who sets the replicas of an object: the answers, that of the topology first; their text, joined by a comma, and the
// lines of their tooltips, for a cell that shows them in one place; the bounds of an autoscaler; and the words that a
// search matches (SPEC-0010, P13). While the object that answers still loads, the answer is pending: the view says
// nothing of it, and the spinner of the host stands in its place, never "Not read.", which is an answer.
export interface ReplicasSetBy {
  readonly answers: readonly ReplicasAnswer[];
  readonly text: string | undefined;
  readonly tooltip: readonly string[];
  readonly bounds: { readonly text: string; readonly tooltip: string } | undefined;
  readonly search: readonly string[];
  readonly pending: boolean;
}

// The versions

// A version that `status.versions` reports, with its count when the status holds one.
export interface ReportedVersion {
  readonly version: string;
  readonly count: number | undefined;
}

// The versions reported, in the order of the status, as written and never sorted again (SPEC-0010, P5): the project
// ended its list in one sort, and the view shows that order and no other.
export function reportedVersions(versions: unknown): readonly ReportedVersion[] {
  return listOf(versions).flatMap((entry) => {
    const fields = fieldsOf(entry);
    const version = written(fields?.version);

    return version === undefined ? [] : [{ version, count: countOf(fields?.replicas) }];
  });
}

// Whether a version reported differs from the one wanted (SPEC-0010, P5), by their text alone, as written: a version
// that does not parse is never ranked against another, and one reported with build metadata always differs.
export function versionsDiffer(wanted: string | undefined, reported: readonly ReportedVersion[]): boolean {
  return reported.some(({ version }) => version !== wanted);
}

// A version reported with its count in the word of what the counters count, or the count alone while that word is
// pending.
export function versionText({ version, count }: ReportedVersion, word: CountersWord): string {
  if (count === undefined) return version;
  return `${version}: ${word === "pending" ? count : countIn(count, word)}`;
}

export interface VersionRows {
  // The version wanted as written, or N/A with why.
  readonly wanted: { readonly text: string; readonly tooltip: string | undefined };
  // Each version reported with its count, the spinner of the host in the place of a word that is pending; none, with
  // why, which the caller says, since a MachineSet with no Machine reports none for a reason of its own (SPEC-0009).
  readonly reported: readonly { readonly text: string; readonly pending: boolean }[];
  readonly noneWhy: string | undefined;
}

// The rows of the versions (SPEC-0010, "The details", 7; P5): Wanted and Reported.
export function versionRows({
  wanted,
  versions,
  word,
  noneWhy,
}: {
  readonly wanted: unknown;
  readonly versions: unknown;
  readonly word: CountersWord;
  readonly noneWhy: string;
}): VersionRows {
  const text = written(wanted);
  const reported = reportedVersions(versions);

  return {
    wanted:
      text === undefined
        ? { text: "N/A", tooltip: REPLICA_DETAIL_WORDS.noVersionWanted }
        : { text, tooltip: undefined },
    reported: reported.map((entry) => ({
      text: versionText(entry, word),
      pending: word === "pending" && entry.count !== undefined,
    })),
    noneWhy: reported.length === 0 ? noneWhy : undefined,
  };
}

// The topology

// The row Topology of the section Place (SPEC-0010, P1; SPEC-0009, "The details", 3): the name that the topology of
// its Cluster gives an object that it owns, as its label holds it, with the words that the topology manages it, or
// that none does; an object that a topology owns and that carries no such label has no name to show, and says why.
export interface TopologyRow {
  readonly text: string;
  readonly tooltip: string | undefined;
}

export function topologyRow(owned: boolean, name: string | undefined, label: string): TopologyRow {
  if (!owned) return { text: REPLICA_DETAIL_WORDS.notManagedByTopology, tooltip: undefined };
  return {
    text: `${name ?? "N/A"}, ${REPLICA_DETAIL_WORDS.managedByTopology}`,
    tooltip: name === undefined ? REPLICA_DETAIL_WORDS.noTopologyLabel(label) : undefined,
  };
}

// The template of the Machines

// A readiness gate as an object names it, with its polarity, Positive where it names none
// (api/core/v1beta2/machine_types.go:535-551).
export interface GateName {
  readonly type: string;
  readonly polarity: "Positive" | "Negative";
}

// The readiness gates that a spec of a Machine names, that of a Machine or that of a template, which carry one struct.
export function gatesOf(value: unknown): GateName[] {
  return listOf(value).flatMap((entry) => {
    const fields = fieldsOf(entry);
    const type = written(fields?.conditionType);

    return type === undefined ? [] : [{ type, polarity: fields?.polarity === "Negative" ? "Negative" : "Positive" }];
  });
}

// A taint of a spec of a Machine, each field as written (api/core/v1beta2/common_types.go:436-489).
export interface TaintView {
  readonly key: string;
  readonly value: string | undefined;
  readonly effect: string;
  readonly propagation: string | undefined;
}

export function taintsOf(value: unknown): TaintView[] {
  return listOf(value).flatMap((entry) => {
    const taint = fieldsOf(entry);
    const key = written(taint?.key);

    if (key === undefined) return [];
    return [
      {
        key,
        value: written(taint?.value),
        effect: textOf(taint?.effect) ?? "",
        propagation: written(taint?.propagation),
      },
    ];
  });
}

// The kinds whose template the rows show, each with words of its own below.
export type TemplateKind = "MachineDeployment" | "MachineSet" | "MachinePool";

// The fields of a template that the rows show, each left out while it is unset, whatever the place where the spec of
// the kind holds them, from which `templateFieldsOf` reads them.
export interface TemplateFields {
  readonly failureDomain?: string;
  readonly minReadySeconds?: number;
  readonly nodeDrainTimeoutSeconds?: number;
  readonly nodeVolumeDetachTimeoutSeconds?: number;
  readonly nodeDeletionTimeoutSeconds?: number;
  readonly readinessGates?: readonly GateName[];
  readonly taints?: readonly TaintView[];
  // The labels and the annotations that the Machines take, each `key=value`; and the keys of the annotations that the
  // extension never shows (DESIGN.md, "What the details never show").
  readonly labels?: readonly KeyValue[];
  readonly annotations?: readonly KeyValue[];
  readonly heldAnnotations?: readonly string[];
}

export interface KeyValue {
  readonly key: string;
  readonly value: string;
}

// The fields of a template, given as `{ metadata, spec }`: the metadata that the Machines take, and the spec that holds
// the fields by the names of that of a Machine. `spec.template` of a MachineDeployment, a MachineSet or a MachinePool is
// one struct (api/core/v1beta2/machineset_types.go:259-270); `spec.machineTemplate` of a KubeadmControlPlane has the
// same two members (SPEC-0011, "The details", 10); and a class of a ClusterClass holds the fields beside its metadata,
// so its caller gives `{ metadata: class.metadata, spec: class }` (SPEC-0012, "The details", 6 and 7). No kind reads
// them for itself: the annotation that the extension never shows is held back here.
export function templateFieldsOf(template: unknown): TemplateFields {
  const fields = fieldsOf(template);
  const spec = fieldsOf(fields?.spec);
  const deletion = fieldsOf(spec?.deletion);
  const labels = fieldsOf(fieldsOf(fields?.metadata)?.labels) ?? {};
  // The rule of the annotations of an object, on the metadata of the template, which is no object.
  const { shown, held } = annotationsOf({ metadata: fields?.metadata } as unknown as KubeObjectData);

  return {
    failureDomain: written(spec?.failureDomain),
    minReadySeconds: countOf(spec?.minReadySeconds),
    nodeDrainTimeoutSeconds: countOf(deletion?.nodeDrainTimeoutSeconds),
    nodeVolumeDetachTimeoutSeconds: countOf(deletion?.nodeVolumeDetachTimeoutSeconds),
    nodeDeletionTimeoutSeconds: countOf(deletion?.nodeDeletionTimeoutSeconds),
    readinessGates: gatesOf(spec?.readinessGates),
    taints: taintsOf(spec?.taints),
    labels: Object.keys(labels).map((key) => ({ key, value: textOf(labels[key]) ?? "" })),
    annotations: shown,
    heldAnnotations: held,
  };
}

// What a row of the template says for a kind (SPEC-0010, P2): the limit of the Node deletion while it is unset, whose
// row shows for these kinds since a hidden one would hide what holds then, and hides for a kind with no words; and
// what follows its taints, nothing for a MachinePool, whose webhook refuses them in the reviewed releases. A kind that
// joins `TemplateKind` fails the type check until its words are here.
const WORDS_BY_KIND: Readonly<
  Record<TemplateKind, { readonly unsetNodeDeletion: string | undefined; readonly taints: string | undefined }>
> = {
  MachineDeployment: {
    unsetNodeDeletion: REPLICA_DETAIL_WORDS.nodeDeletionOfMachine,
    taints: `${MACHINE_DETAIL_WORDS.taintsNote}.`,
  },
  MachineSet: {
    unsetNodeDeletion: REPLICA_DETAIL_WORDS.nodeDeletionOfMachine,
    taints: `${MACHINE_DETAIL_WORDS.taintsNote}.`,
  },
  MachinePool: { unsetNodeDeletion: REPLICA_DETAIL_WORDS.nodeDeletionOfPool, taints: undefined },
};

// How much of a value of a label or of an annotation a row shows, the whole of a longer one in its tooltip.
const VALUE_SHOWN = 40;

export interface TemplateRow {
  readonly id: string;
  readonly label: string;
  // One for each line of the row, with the whole of a value that the line cuts, for its tooltip.
  readonly values: readonly { readonly text: string; readonly whole?: string }[];
  // What the row says after its values.
  readonly note?: string;
}

function pairOf({ key, value }: KeyValue): TemplateRow["values"][number] {
  const whole = `${key}=${value}`;

  return value.length <= VALUE_SHOWN ? { text: whole } : { text: `${key}=${value.slice(0, VALUE_SHOWN)}...`, whole };
}

// The rows of the template of the Machines of a kind (SPEC-0010, P2), in one order and one format, each left out while
// its field is unset, the limit of the Node deletion alone excepted. The duration of a number of milliseconds is the
// host's, which the renderer gives. The rows of the object's own spec come from the caller, which places them after
// these.
export function templateRows(
  kind: TemplateKind,
  fields: TemplateFields,
  duration: (milliseconds: number) => string,
): TemplateRow[] {
  const kindWords = WORDS_BY_KIND[kind];
  const lasting = (seconds: number) => duration(seconds * 1000);
  // "limit" with its duration, or "no limit" for 0, in the words of the deletion of a Machine (SPEC-0008, "Words").
  const limit = (seconds: number) =>
    seconds === 0 ? MACHINE_DETAIL_WORDS.noLimit : `${MACHINE_DETAIL_WORDS.limit} ${lasting(seconds)}`;
  const row = (id: string, label: string, texts: readonly string[], note?: string): TemplateRow[] =>
    texts.length === 0
      ? []
      : [{ id, label, values: texts.map((text) => ({ text })), ...(note === undefined ? {} : { note }) }];
  const one = (text: string | undefined) => (text === undefined ? [] : [text]);
  const limited = (seconds: number | undefined) => (seconds === undefined ? [] : [limit(seconds)]);
  const pairs = (id: string, label: string, values: TemplateRow["values"]): TemplateRow[] =>
    values.length === 0 ? [] : [{ id, label, values }];

  return [
    ...row("failure-domain", REPLICA_DETAIL_WORDS.failureDomain, one(fields.failureDomain)),
    ...row(
      "min-ready",
      REPLICA_DETAIL_WORDS.minReady,
      fields.minReadySeconds === undefined ? [] : [lasting(fields.minReadySeconds)],
    ),
    ...row("node-drain", REPLICA_DETAIL_WORDS.nodeDrain, limited(fields.nodeDrainTimeoutSeconds)),
    ...row("volume-detach", REPLICA_DETAIL_WORDS.volumeDetach, limited(fields.nodeVolumeDetachTimeoutSeconds)),
    ...row(
      "node-deletion",
      REPLICA_DETAIL_WORDS.nodeDeletion,
      fields.nodeDeletionTimeoutSeconds === undefined
        ? one(kindWords.unsetNodeDeletion)
        : limited(fields.nodeDeletionTimeoutSeconds),
    ),
    // Each type with its polarity, and no state, since a template has no conditions (SPEC-0008, "The details", 9).
    ...row(
      "readiness-gates",
      REPLICA_DETAIL_WORDS.readinessGates,
      (fields.readinessGates ?? []).map(({ type, polarity }) => `${type}, polarity ${polarity}`),
    ),
    ...row(
      "taints",
      REPLICA_DETAIL_WORDS.taints,
      (fields.taints ?? []).map(({ key, value, effect, propagation }) =>
        [
          key,
          ...(value === undefined ? [] : [`value ${value}`]),
          `effect ${effect === "" ? "N/A" : effect}`,
          ...(propagation === undefined ? [] : [`propagation ${propagation}`]),
        ].join(", "),
      ),
      kindWords.taints,
    ),
    ...pairs("labels", REPLICA_DETAIL_WORDS.labels, (fields.labels ?? []).map(pairOf)),
    ...pairs("annotations", REPLICA_DETAIL_WORDS.annotations, [
      ...(fields.annotations ?? []).map(pairOf),
      ...(fields.heldAnnotations ?? []).map((key) => ({ text: REPLICA_DETAIL_WORDS.heldAnnotation(key) })),
    ]),
  ];
}

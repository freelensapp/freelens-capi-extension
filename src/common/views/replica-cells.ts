/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells that the lists of the kinds with replicas share (SPEC-0009, "The lists", P3, P6, P8; SPEC-0010, "The
// list", P5, P7), and the rules under them, which the rows of their details read too (`replica-sections.ts`; SPEC-0010,
// P2), so that an object reads alike in both. They are pure functions of the plain data of an object and of how the
// view read its Cluster: the counters, a number of a desired one, who sets the replicas, the topology of the Cluster or
// the MachineDeployment of a MachineSet, with the bounds of an autoscaler, the version wanted with the versions
// reported, and the Cluster of the object. They are facts of the spec and of the status, never a state. The marks of
// state of a row come from what the status model returns for its object, and from nothing else (SPEC-0003, "How a view
// uses it"): the Condition with the words of a deletion, the Status of an object whose health rests on its replicas,
// which the tree shares too, and the words that the search matches. What a kind alone has stays with its own cells, as
// the field that gives the word of the counters of a MachinePool and "set outside Cluster API" do
// (`machine-pool-cells.ts`).

import { conditionLines, conditionOf, countIn, headlineOf, healthCell, noVersionReported } from "./cluster-cells";
import { noBasisWords } from "./cluster-details";
import { clusterLinkWords } from "./machine-cells";
import { annotationOf, countOf, fieldsOf, labelOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { MACHINE_WORDS, NO_HEALTH_WORDS, REPLICA_WORDS } from "./words";

import type { ConditionsResult, KubeObjectData, ObjectStatus } from "../status/index";
import type { ActivityCell, CountedUnit, FlatLine, HealthCell, StatusCell } from "./cluster-cells";
import type { MachineClusterInput, MachineRow } from "./context";
import type { ClusterCell } from "./machine-cells";

// A name that sorts after every name, for a cell with none (SPEC-0004, P28).
export const LAST = "\uffff";

// The label that a topology gives what it owns (SPEC-0001, R4.50 to R4.52), and the two annotations of the bounds of an
// autoscaler (api/core/v1beta2/common_types.go:33, 195, 205).
export const TOPOLOGY_OWNED = "topology.cluster.x-k8s.io/owned";
export const AUTOSCALER_MIN = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
export const AUTOSCALER_MAX = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";

// Who sets the replicas (SPEC-0009, P8; SPEC-0010, P7)

// The workers of a topology that make the objects of a kind: the kind, the list of `spec.topology.workers` that holds
// their entries, and the label that names the entry of an object.
export interface TopologyWorkers {
  readonly kind: string;
  readonly list: "machineDeployments" | "machinePools";
  readonly nameLabel: string;
}

// The workers of the MachineDeployments (SPEC-0009, P8; api/core/v1beta2/common_types.go:37).
export const MACHINE_DEPLOYMENT_WORKERS: TopologyWorkers = {
  kind: "MachineDeployment",
  list: "machineDeployments",
  nameLabel: "topology.cluster.x-k8s.io/deployment-name",
};

// The workers of the MachinePools (SPEC-0010, P7; api/core/v1beta2/common_types.go:69).
export const MACHINE_POOL_WORKERS: TopologyWorkers = {
  kind: "MachinePool",
  list: "machinePools",
  nameLabel: "topology.cluster.x-k8s.io/pool-name",
};

// An answer to who sets the replicas of an object, with the lines of its tooltip, and what it names, which the caller
// links: the Cluster whose topology sets the number, or the controller of the object, the MachineDeployment of a
// MachineSet; with no target it is text.
export interface ReplicasAnswer {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly target?: "cluster" | "controller";
  // The number that the topology asks for, only while the object holds another: the row Desired alone says it.
  readonly asks?: number;
}

// The texts of the answers as a view joins them in one line, by a comma, that of the topology first (SPEC-0010, P7):
// "Not read." leaves its full stop before the comma.
export function answerTexts(answers: readonly ReplicasAnswer[]): string[] {
  return answers.map(({ text }, index) => (index < answers.length - 1 ? text.replace(/\.$/, "") : text));
}

// Who sets `spec.replicas` of an object: the answers, that of the topology first; their text, joined by a comma, and
// the lines of their tooltips, for a cell that shows them in one place; the bounds of an autoscaler; and the words that
// a search may match (SPEC-0010, P13). While the object that answers still loads, the answer is pending: the view says
// nothing of it, and the spinner of the host stands in its place, never "Not read.", which is an answer.
export interface ReplicasSetBy {
  readonly answers: readonly ReplicasAnswer[];
  readonly text: string | undefined;
  readonly tooltip: readonly string[];
  readonly bounds: { readonly text: string; readonly tooltip: string } | undefined;
  readonly search: readonly string[];
  readonly pending: boolean;
}

// The answer of the topology for an object that carries `topology.cluster.x-k8s.io/owned` (SPEC-0009, P8; SPEC-0010,
// P7): from the entry of the workers of its Cluster whose `name` is the label of the object, whether it sets
// `replicas`; with no such entry, which of the three holds; with the Cluster not read, "Not read." and why, never
// another answer; "pending" while the Clusters load. Its target, the Cluster, is there when the topology sets the
// number, and for that answer alone.
export function topologyAnswer(
  object: KubeObjectData,
  cluster: MachineClusterInput,
  workers: TopologyWorkers,
): ReplicasAnswer | "pending" | undefined {
  if (labelOf(object, TOPOLOGY_OWNED) === undefined) return undefined;
  if (cluster === "pending") return "pending";

  if (typeof cluster === "string") {
    const name = textOf(fieldsOf(object.spec)?.clusterName) ?? "";
    const why = clusterLinkWords(cluster, name, namespaceOf(object) ?? "");

    return { text: REPLICA_WORDS.notRead, tooltip: why === undefined ? [] : [why] };
  }

  const none = (why: string): ReplicasAnswer => ({ text: REPLICA_WORDS.noTopologyEntry, tooltip: [why] });
  const topology = fieldsOf(fieldsOf(cluster.object.spec)?.topology);

  if (topology === undefined) return none("Its Cluster has no topology.");

  const name = labelOf(object, workers.nameLabel);

  if (name === undefined) return none(`The ${workers.kind} carries no label ${workers.nameLabel}.`);

  const entry = listOf(fieldsOf(topology.workers)?.[workers.list])
    .map(fieldsOf)
    .find((item) => textOf(item?.name) === name);

  if (entry === undefined) {
    return none(`No item of spec.topology.workers.${workers.list} of its Cluster is named ${name}.`);
  }
  return numberOfTopology(entry.replicas, object);
}

// Whether the topology sets the number of an object, by the `replicas` of its entry or of its control plane, and which
// it asks for while the object holds another, or none (SPEC-0018, P9).
export function numberOfTopology(replicas: unknown, object: KubeObjectData): ReplicasAnswer {
  if (replicas === undefined || replicas === null) return { text: REPLICA_WORDS.notSetByTopology, tooltip: [] };

  const asked = countOf(replicas);
  const isGiven = asked === undefined || asked === countOf(fieldsOf(object.spec)?.replicas);

  return {
    text: REPLICA_WORDS.setByTopology,
    tooltip: [],
    target: "cluster",
    ...(isGiven ? {} : { asks: asked }),
  };
}

// Who sets the replicas of an object from the answers that its kind has: that of the topology, or none for an object
// that no topology owns, then the others that the caller gives, in its order; with the bounds of an autoscaler, for a
// kind that shows them.
export function setByAnswers(
  topology: ReplicasAnswer | "pending" | undefined,
  others: readonly ReplicasAnswer[] = [],
  bounds: ReplicasSetBy["bounds"] = undefined,
): ReplicasSetBy {
  const answers = [...(topology === undefined || topology === "pending" ? [] : [topology]), ...others];

  return {
    answers,
    text: answers.length === 0 ? undefined : answerTexts(answers).join(", "),
    tooltip: answers.flatMap((answer) => answer.tooltip),
    bounds,
    search: [...answers.map((answer) => answer.text), ...(bounds === undefined ? [] : [bounds.text])],
    pending: topology === "pending",
  };
}

// The same, with the bounds that the annotations of the object give an autoscaler, each value as written.
export function setByOf(
  object: KubeObjectData,
  topology: ReplicasAnswer | "pending" | undefined,
  others: readonly ReplicasAnswer[] = [],
): ReplicasSetBy {
  const min = annotationOf(object, AUTOSCALER_MIN);
  const max = annotationOf(object, AUTOSCALER_MAX);
  const bounds =
    min === undefined && max === undefined
      ? undefined
      : { text: REPLICA_WORDS.autoscalerBounds(min, max), tooltip: REPLICA_WORDS.autoscalerBoundsNote };

  return setByAnswers(topology, others, bounds);
}

// Who sets the replicas of an object of a kind that has the answer of the topology alone, as a MachineDeployment.
export function replicasSetByTopology(
  object: KubeObjectData,
  cluster: MachineClusterInput,
  workers: TopologyWorkers,
): ReplicasSetBy {
  return setByOf(object, topologyAnswer(object, cluster, workers));
}

// Who sets the replicas of a MachineSet (SPEC-0009, P8): its MachineDeployment, while one controls it, by the owner
// reference alone, whether the view read that MachineDeployment or not, and then with no bounds, since the MachineSet
// carries the annotations of its MachineDeployment as a copy (fact 5); while none controls it, no answer, and the
// bounds that its own annotations give. `why` is what the tooltip says, in the details alone, of a MachineDeployment
// that the view did not read, whose name is then text.
export function replicasSetByOwner(
  object: KubeObjectData,
  controlled: boolean,
  why: readonly string[] = [],
): ReplicasSetBy {
  return controlled
    ? setByAnswers(undefined, [{ text: REPLICA_WORDS.setByOwner, tooltip: why, target: "controller" }])
    : setByOf(object, undefined);
}

// The counters (SPEC-0004, P8; SPEC-0009, "The lists"; SPEC-0010, "The list", Replicas)

// The word of what the counters of an object count (SPEC-0010, P4), or that its read is pending, when the spinner of
// the host stands in its place.
export type CountersWord = CountedUnit | "pending";

// What a counter that the project has not written shows, with why.
export const NOT_WRITTEN = `N/A, ${REPLICA_WORDS.notWritten}`;

// A counter with the word of what it counts, or the number alone while that word is pending; N/A with why for one that
// is not written.
export function counterText(count: number | undefined, word: CountersWord): string {
  if (count === undefined) return NOT_WRITTEN;
  return word === "pending" ? String(count) : countIn(count, word);
}

// The counters of an object with replicas, by the fields of the project at `v1beta2`, the desired from the spec.
const COUNTERS = [
  ["Desired", "spec", "replicas"],
  ["Current", "status", "replicas"],
  ["Ready", "status", "readyReplicas"],
  ["Available", "status", "availableReplicas"],
  ["Up to date", "status", "upToDateReplicas"],
] as const;

export interface ReplicaCounter {
  readonly label: (typeof COUNTERS)[number][0];
  // Undefined while the project has not written it; a 0 that is written is a 0.
  readonly count: number | undefined;
  readonly value: string;
}

// Every counter of an object, each with its number, and with that number in the word of what it counts, or N/A with
// why.
export function countersOf(object: KubeObjectData, word: CountersWord): ReplicaCounter[] {
  return COUNTERS.map(([label, part, field]) => {
    const count = countOf(fieldsOf(object[part])?.[field]);

    return { label, count, value: counterText(count, word) };
  });
}

// A number of the desired one, as `2/3`, N/A in the place of one that is not written, and N/A alone with neither. It
// sorts by the number, then by the desired, one that is not written last (SPEC-0004, P28).
export function fractionOf(
  part: number | undefined,
  desired: number | undefined,
): { readonly text: string; readonly sort: readonly [number, number] } {
  return {
    text: part === undefined && desired === undefined ? "N/A" : `${part ?? "N/A"}/${desired ?? "N/A"}`,
    sort: [part ?? Number.POSITIVE_INFINITY, desired ?? Number.POSITIVE_INFINITY],
  };
}

// The Replicas of an object whose counters count one unit that the view knows (SPEC-0009, "The lists", Replicas): the
// available of the desired, as `2/3`; every counter for the tooltip, each in that unit; and who sets the desired, with
// the bounds of an autoscaler (P8).
export interface ReplicasCell {
  readonly text: string;
  readonly sort: readonly [number, number];
  readonly counters: readonly { readonly label: string; readonly value: string }[];
  readonly setBy: ReplicasSetBy;
}

export function replicasCell(object: KubeObjectData, unit: CountedUnit, setBy: ReplicasSetBy): ReplicasCell {
  const counters = countersOf(object, unit);
  const [desired, , , available] = counters;

  return {
    ...fractionOf(available.count, desired.count),
    counters: counters.map(({ label, value }) => ({ label, value })),
    setBy,
  };
}

// The versions (SPEC-0009, P3; SPEC-0010, P5)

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
    const version = textOf(fields?.version);

    return version === undefined || version === "" ? [] : [{ version, count: countOf(fields?.replicas) }];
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
  return count === undefined ? version : `${version}: ${counterText(count, word)}`;
}

// The versions of an object as its cell and the rows of its details take them: the one wanted and those reported, as
// its spec and its status hold them, the word of what the counters count, and why none is reported.
export interface ObjectVersions {
  readonly wanted: unknown;
  readonly versions: unknown;
  readonly word: CountersWord;
  readonly noneWhy: string;
  // The one version that the deprecated `status.version` of a control plane holds, reported with the label "deprecated"
  // only while `versions` holds none (SPEC-0028, P11; SPEC-0011, "The details", 8).
  readonly deprecated?: unknown;
}

// Why no version is reported (SPEC-0009, "Notes and deviations"), told by Current, `status.replicas`: not written yet
// while the project has written no Current; at 0, that nothing of what the counters count reports one
// (`noVersionReported`); past 0, that the field is not written, and never that no Machine reports one, since before
// Cluster API v1.14 the status has no such field. The list of the control planes says it by the same rule (SPEC-0011,
// "Notes and deviations").
export function noVersionWords(object: KubeObjectData, word: CountersWord): string {
  return noVersionReported(countOf(fieldsOf(object.status)?.replicas), word, REPLICA_WORDS.versionsNotWritten);
}

// The versions of an object that gives its Machines a template, `spec.template`, which holds the version wanted.
export function versionsOf(object: KubeObjectData, word: CountersWord): ObjectVersions {
  return {
    wanted: fieldsOf(fieldsOf(fieldsOf(object.spec)?.template)?.spec)?.version,
    versions: fieldsOf(object.status)?.versions,
    word,
    noneWhy: noVersionWords(object, word),
  };
}

// The version of an object with replicas in a list: the version wanted, and, only when a version other than it is
// reported, both, "wanted <a>, reported <b>", the versions reported joined by commas in the order of the status. The
// count of each is in the tooltip, in the word of the counters, the number alone while that word is pending, and with
// no version reported the tooltip says why. It carries no mark of `UpToDate`. N/A with "not set" when no version is
// wanted. The lists sort on the version wanted, through `versionRanks` of `cluster-cells.ts`.
// The versions come as the caller holds them: the version wanted of a control plane is a field of its own spec
// (SPEC-0011, P8).
export interface ReplicaVersionCell {
  readonly text: string;
  readonly wanted: string | undefined;
  readonly reported: readonly string[];
  readonly tooltip: readonly string[];
}

export function versionCellOf({ wanted: written, versions, word, noneWhy }: ObjectVersions): ReplicaVersionCell {
  const wanted = textOf(written) || undefined;
  const entries = reportedVersions(versions);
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
    tooltip: [
      `Wanted: ${wanted ?? REPLICA_WORDS.notSet}`,
      `Reported: ${counted.length === 0 ? `N/A, ${noneWhy}` : counted.join(", ")}`,
    ],
  };
}

export function versionCell(object: KubeObjectData, word: CountersWord): ReplicaVersionCell {
  return versionCellOf(versionsOf(object, word));
}

// The Cluster (SPEC-0009, "The lists"; SPEC-0010, "The list")

// The Cluster of an object: `spec.clusterName`, a link when the view read the Cluster, else text with why in the
// tooltip (SPEC-0004, P18), as the same column of the Machines; the sort is the pair of the Cluster and the name, which
// the callback of the page returns as an array.
export interface ReplicaClusterCell extends Omit<ClusterCell, "sort"> {
  readonly sort: readonly [string, string];
}

export function clusterCell(object: KubeObjectData, cluster: MachineClusterInput): ReplicaClusterCell {
  const name = textOf(fieldsOf(object.spec)?.clusterName);
  const unset = name === undefined || name === "";

  // The schema requires `spec.clusterName`, so the N/A only guards an object stored before a definition that required
  // it (AGENTS.md, "Adding an API", step 1).
  return {
    text: unset ? "N/A" : name,
    link: typeof cluster === "object",
    tooltip: unset ? "spec.clusterName is not set" : clusterLinkWords(cluster, name, namespaceOf(object) ?? ""),
    sort: [unset ? LAST : name, nameOf(object) ?? ""],
  };
}

// The Condition and the Status (SPEC-0009, "The lists")

// The Condition of an object: the health as `healthCell` gives it, and the lines of the tooltip of its N/A while it is
// deleting, to which the model gives no health ("The lists", Condition).
export interface ReplicaHealthCell extends HealthCell {
  readonly lines: readonly string[];
}

// The lines are the first of the message of `Deleting` (SPEC-0009, fact 10), or, for an object that is deleting with no
// message of it yet, that it is.
export function replicaHealthCell(
  kind: string,
  row: Pick<MachineRow, "status" | "conditions" | "controllersReadOnce">,
): ReplicaHealthCell {
  const health = healthCell(row.status, row.controllersReadOnce);

  if (health.none !== "deleting") return { ...health, lines: [] };

  const message = conditionOf(row.conditions, "Deleting")?.parsedMessage;
  const headline = message?.state === "read" ? headlineOf(message) : undefined;

  return { ...health, lines: [headline === undefined || headline === "" ? REPLICA_WORDS.deleting(kind) : headline] };
}

function flat(text: string): FlatLine {
  return { indentation: 0, text };
}

// The Status of an object that no condition sums up and whose health rests on its replicas, as that of a MachineSet
// does (SPEC-0009, "The lists", Status; SPEC-0005, P10): how many of its Machines are available of those that its spec
// asks, N/A in the place of a count that is not written; in the tooltip that text, then `MachinesReady` with its
// message, for the conditions that the caller gives. N/A with why for an object with no health, and for one whose
// health rests on nothing, since a field of it is of the wrong type. The tree, the list of the MachineSets and the
// section Status of its details take it from here, so that one MachineSet reads alike in the three.
export function replicasStatusCell(status: ObjectStatus, conditions: ConditionsResult | undefined): StatusCell {
  const { health, notes } = status;

  if (health.health === "none") return { text: "N/A", lines: [flat(NO_HEALTH_WORDS[health.because])], reported: true };
  if (health.restsOn.form !== "replicas") return { text: "N/A", lines: noBasisWords(notes).map(flat), reported: true };

  const { available, replicas } = health.restsOn;
  const text = `${available ?? "N/A"} of ${replicas ?? "N/A"} Machines available`;
  const ready = conditionOf(conditions, "MachinesReady");

  return { text, lines: [flat(text), ...(ready === undefined ? [] : conditionLines(ready))], reported: true };
}

// The search (SPEC-0009, P6)

// The words that the columns of state show of an object, its health, stale and each activity with its state, which the
// search of a list matches; never the N/A of a cell that has no value.
export function stateSearchWords({ health, activity }: { health: HealthCell; activity: ActivityCell }): string[] {
  return [
    ...(health.mark === undefined ? [] : [health.mark.word]),
    ...(health.stale.length > 0 ? ["stale"] : []),
    ...activity.marks.flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
  ];
}

// The words of a row that the columns of every kind of the spec show, which the search matches next to the fields that
// `getSearchFields()` of the host gives: the Cluster, the version wanted and the versions reported, the health, stale,
// each activity with its state, and the text of the Status cell; never the N/A of a cell that has no value. The columns
// of state of a row whose inputs are still loading give no word.
export function replicaSearchWords(cells: {
  readonly cluster: { readonly text: string };
  readonly version: ReplicaVersionCell;
  readonly state:
    | { readonly health: HealthCell; readonly activity: ActivityCell; readonly status: StatusCell }
    | undefined;
}): string[] {
  const { state } = cells;

  return [
    ...(cells.cluster.text === "N/A" ? [] : [cells.cluster.text]),
    ...(cells.version.wanted === undefined ? [] : [cells.version.wanted]),
    ...cells.version.reported,
    ...(state === undefined ? [] : stateSearchWords(state)),
    ...(state?.status.reported === true && state.status.text !== "N/A" ? [state.status.text] : []),
  ];
}

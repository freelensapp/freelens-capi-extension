/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of Clusters (SPEC-0004, "The list", P7 to P12, P14, P28), as pure functions of a Cluster and
// of what the status model returns for it. A mark of state comes from `statusOf` and `conditionsOf` alone, and the
// words are those of the closed sets of SPEC-0003 and of the project, never reworded. The tone of a mark is one of the
// tones of SPEC-0003, P31, which the views map to the tokens of the theme.

import { compareKubernetesVersions, parseKubernetesVersion } from "../parsers/kubernetes-version";
import { countOf, fieldsOf, listOf, textOf } from "./objects";
import { classReferenceOf, contractReferenceOf, isKubeadmControlPlane } from "./references";
import { ACTIVITY_ORDER, caNotInjectedSentence, REPLICA_WORDS } from "./words";

import type { ConditionMessage, MessageLine } from "../parsers/condition-message";
import type { ParsedTime } from "../parsers/time";
import type {
  Activity,
  ClusterObject,
  ConditionsResult,
  FreshnessMark,
  KubeObjectData,
  Note,
  ObjectStatus,
  WeightedCondition,
} from "../status/index";

// The tones of SPEC-0003, P31: Healthy and the weight Ok; progress, Idle and the weights Activity and At rest; a
// warning; an error; Deleting within its threshold, Paused and Rollout paused; and Unknown, with the marks of
// freshness.
export type Tone = "ok" | "info" | "warning" | "error" | "terminated" | "vague";

// A time that the project wrote, as the views show it: the text for the components of the host, or N/A for a time
// that is not valid (SPEC-0003, P30); none where the project wrote no time.
export type Time = { readonly state: "written"; readonly text: string } | { readonly state: "unavailable" };

function timeOf(parsed: ParsedTime | undefined): Time | undefined {
  if (parsed === undefined || parsed.state === "absent") return undefined;
  return parsed.state === "accepted" ? { state: "written", text: parsed.text } : { state: "unavailable" };
}

// A mark of state: its word, its tone, the state of an activity when it is not Progressing, and the start of its
// duration.
export interface Mark {
  readonly word: string;
  readonly tone: Tone;
  readonly state?: "Blocked" | "Unknown";
  readonly since?: Time;
  // Why the activity is Unknown, for the one note of the model that says it, which the tooltip of the cell writes after
  // the word (SPEC-0028, P9).
  readonly why?: string;
}

// A counter cell: the available of the desired, and every counter with its unit in the tooltip (P8); the spinner in the
// place of the counters of a control plane while its unit is not known (SPEC-0028, P10).
export interface CountersCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly sort: readonly number[];
  readonly pending: boolean;
}

const COUNTERS = [
  ["desiredReplicas", "Desired"],
  ["replicas", "Current"],
  ["readyReplicas", "Ready"],
  ["availableReplicas", "Available"],
  ["upToDateReplicas", "Up to date"],
] as const;

// What the counters of a control plane count (SPEC-0028, P10).
export type CountedUnit = "Machines" | "replicas";

// A count in its unit, as `1 Machine` or `3 replicas`.
export function countIn(count: number, unit: CountedUnit): string {
  return `${count} ${count === 1 ? unit.slice(0, -1) : unit}`;
}

// The object of the control plane of a Cluster as the context of the view gives it (`context.ts`): the part read, or
// how it is not given, the read of its kind still loading, held back or not read; undefined for a Cluster with no
// control plane reference.
export type ControlPlaneOfRow =
  { readonly object: KubeObjectData } | "given" | "pending" | "held" | "not-read" | undefined;

// The unit of the counters of the control plane of a Cluster (SPEC-0028, P10): Machines for a KubeadmControlPlane, known
// by the kind that the reference of the Cluster names, whether the view read its object or not, and for the control
// plane Machines of a Cluster with no reference, which the Cluster counts itself; for a control plane of any other
// kind, none yet while its object loads, then Machines when its object has `spec.machineTemplate`, which the contract
// asks of a control plane whose instances are Machines, and replicas when it has none, or when the view cannot read it,
// the word of the fields of the contract, which says nothing of what a replica is.
export function controlPlaneUnitOf(cluster: ClusterObject, controlPlane: ControlPlaneOfRow): CountedUnit | "pending" {
  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);

  if (reference === undefined) return "Machines";
  if (isKubeadmControlPlane(reference.apiGroup, reference.kind)) return "Machines";
  if (controlPlane === "pending") return "pending";
  if (controlPlane === undefined || typeof controlPlane === "string") return "replicas";
  return hasMachineTemplate(controlPlane.object) ? "Machines" : "replicas";
}

// Whether the spec of a control plane has `spec.machineTemplate`, read for its presence alone (SPEC-0028, P10).
export function hasMachineTemplate(object: KubeObjectData): boolean {
  return fieldsOf(fieldsOf(object.spec)?.machineTemplate) !== undefined;
}

// The counters of the control plane or of the workers of a Cluster, as the project sums them (SPEC-0001, R2.12,
// R2.13), each in the unit of what it counts (SPEC-0028, P10). A counter that the project has not written is N/A,
// with why (`noPartCounterWords`).
export function countersCell(
  cluster: ClusterObject,
  part: "controlPlane" | "workers",
  poolsWithoutMachines = 0,
  unit: CountedUnit | "pending" = "Machines",
): CountersCell {
  const counters = fieldsOf(fieldsOf(cluster.status)?.[part]);
  const available = countOf(counters?.availableReplicas);
  const desired = countOf(counters?.desiredReplicas);
  const text = available === undefined && desired === undefined ? "N/A" : `${available ?? "N/A"}/${desired ?? "N/A"}`;
  const sort = [available ?? Number.POSITIVE_INFINITY, desired ?? Number.POSITIVE_INFINITY];

  if (unit === "pending") return { text, tooltip: [], sort, pending: true };

  const tooltip = COUNTERS.map(([field, label]) => {
    const count = countOf(counters?.[field]);

    return `${label}: ${count === undefined ? `N/A, ${noPartCounterWords(cluster, part)}` : countIn(count, unit)}`;
  });

  if (part === "workers" && poolsWithoutMachines > 0) {
    tooltip.push(
      "A MachinePool of this Cluster has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
    );
  }
  return { text, tooltip, sort, pending: false };
}

// A version as the cell shows it: as written, whether the parser knows it or not; the spinner in its place while the
// object of the control plane that gives it loads (SPEC-0028, P11).
export interface VersionCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  // The version that the cell shows first, which the list sorts on (P28).
  readonly first: string | undefined;
  readonly pending: boolean;
}

export interface VersionCount {
  readonly version: string;
  readonly replicas: number | undefined;
}

// The entries of a list of versions, each with its count.
function entriesOf(list: unknown): VersionCount[] {
  return listOf(list).flatMap((entry) => {
    const version = textOf(fieldsOf(entry)?.version);

    return version === undefined ? [] : [{ version, replicas: countOf(fieldsOf(entry)?.replicas) }];
  });
}

function versionsOf(cluster: ClusterObject, part: "controlPlane" | "workers"): VersionCount[] {
  return entriesOf(fieldsOf(fieldsOf(cluster.status)?.[part])?.versions);
}

// The versions of the control plane of a Cluster and where they come from (SPEC-0004, P9; SPEC-0028, P11): the
// `status.controlPlane.versions` that the Cluster copies; else, read from the object of its control plane, the
// `status.versions` that the contract names, then its `status.version` when it is not empty, a field that the contract
// deprecates, with no count; else none, its object still loading, not read, or read with none. Oldest first.
export type ControlPlaneVersions =
  | {
      readonly state: "written";
      readonly from: "cluster" | "status.versions" | "status.version";
      readonly versions: readonly VersionCount[];
    }
  | { readonly state: "pending" | "not-read" | "not-written" };

export function controlPlaneVersionsOf(cluster: ClusterObject, controlPlane: ControlPlaneOfRow): ControlPlaneVersions {
  const copied = versionsOf(cluster, "controlPlane");

  if (copied.length > 0) return { state: "written", from: "cluster", versions: byVersion(copied) };
  if (controlPlane === "pending") return { state: "pending" };
  if (controlPlane === "held" || controlPlane === "not-read") return { state: "not-read" };
  if (controlPlane === undefined || typeof controlPlane === "string") return { state: "not-written" };

  const reported = reportedVersionsOf(controlPlane.object);

  return reported === undefined ? { state: "not-written" } : { state: "written", ...reported };
}

function byVersion(versions: VersionCount[]): VersionCount[] {
  return versions.sort((one, other) => compareVersions(one.version, other.version));
}

// The versions that the object of a control plane reports (SPEC-0028, P11), the one reading of the cell of the list,
// of the row Versions of the details of a Cluster and of the details of the node of a control plane of a provider: its
// `status.versions`, which the contract names, each with its count, else its `status.version` when it is not empty, a
// field that the contract deprecates, with no count; undefined when it reports none. Oldest first.
export function reportedVersionsOf(
  object: KubeObjectData,
): { readonly from: "status.versions" | "status.version"; readonly versions: readonly VersionCount[] } | undefined {
  const status = fieldsOf(object.status);
  const reported = entriesOf(status?.versions);

  if (reported.length > 0) return { from: "status.versions", versions: byVersion(reported) };

  const version = textOf(status?.version);

  return version === undefined || version === ""
    ? undefined
    : { from: "status.version", versions: [{ version, replicas: undefined }] };
}

// Versions in the order of the parser of SPEC-0003, oldest first, one that it does not know last (P28).
export function compareVersions(one: string, other: string): number {
  const first = parseKubernetesVersion(one);
  const second = parseKubernetesVersion(other);

  if (first.state !== "known" || second.state !== "known") {
    return Number(first.state !== "known") - Number(second.state !== "known");
  }

  const order = compareKubernetesVersions(first, second);

  return order === "before" ? -1 : order === "after" ? 1 : 0;
}

// A version with its count, in the unit of what it counts; with no count while that unit is not known.
function countLine(entry: VersionCount, unit: CountedUnit | "pending" = "Machines"): string {
  return entry.replicas === undefined || unit === "pending"
    ? entry.version
    : `${entry.version}: ${countIn(entry.replicas, unit)}`;
}

// Why no version is reported, by how many Machines, or replicas, there are now: not written yet while no count is
// written; at 0, that nothing of what the counters count reports one, since the project computes no version from no
// Machine (internal/util/version/version.go:65-68); past 0, the words of the caller. One rule for the objects with
// replicas (`noVersionWords` of `replica-cells.ts`) and for the two parts of a Cluster (SPEC-0009 and SPEC-0004, "Notes
// and deviations").
export function noVersionReported(
  current: number | undefined,
  word: CountedUnit | "pending",
  pastZero: string = REPLICA_WORDS.notWritten,
): string {
  if (current === undefined) return REPLICA_WORDS.notWritten;
  return current === 0 ? REPLICA_WORDS.noVersion[word] : pastZero;
}

// Whether the status of a Cluster says that it counts none in its control plane or in its workers, by an empty block. It
// says so where the Cluster counts the objects itself, its workers always and its control plane with neither a reference
// nor a topology: the project leaves the block there with every counter out when it finds none. The block of a control
// plane that an object gives is empty also while that object is not there or has no counter, and a block that is missing
// was not written yet (cluster-api:core/reconcilers/cluster/cluster_controller_status.go:121-124, 182-206 and 208-211 at
// v1.15.1, the same at v1.14.4).
function countsNone(cluster: ClusterObject, part: "controlPlane" | "workers"): boolean {
  const spec = fieldsOf(cluster.spec);
  const counters = fieldsOf(fieldsOf(cluster.status)?.[part]);
  const counted = part === "workers" || (spec?.controlPlaneRef === undefined && spec?.topology === undefined);

  return counted && counters !== undefined && Object.keys(counters).length === 0;
}

// Why the status of a Cluster holds no version of its control plane or of its workers.
export function noPartVersionWords(
  cluster: ClusterObject,
  part: "controlPlane" | "workers",
  word: CountedUnit | "pending" = "Machines",
): string {
  const current = countOf(fieldsOf(fieldsOf(cluster.status)?.[part])?.replicas);

  return noVersionReported(countsNone(cluster, part) ? 0 : current, word);
}

// Why a counter of the control plane or of the workers of a Cluster is N/A, in the list, in the tree and in the details
// (SPEC-0004, "Notes and deviations").
export function noPartCounterWords(cluster: ClusterObject, part: "controlPlane" | "workers"): string {
  return countsNone(cluster, part) ? REPLICA_WORDS.countsNone : REPLICA_WORDS.notWritten;
}

// Where the versions of a control plane come from, in the words of the tooltip of the cell (SPEC-0028, P11).
const FROM_WORDS = {
  cluster: "",
  "status.versions": ", as the control plane reports them in status.versions",
  "status.version": ", as the control plane reports it in status.version, a field that the contract deprecates",
} as const;

// The version of a Cluster (P9): that of its topology, else the versions of its control plane as
// `controlPlaneVersionsOf` reads them, oldest first, or the spinner while the object of the control plane that would
// give them loads (SPEC-0028, P11). The tooltip lists the versions of the control plane, with where they come from when
// the Cluster did not copy them, and of the workers, each with its count in the unit of what it counts (SPEC-0028,
// P10), and says why one of the two gives none.
export function versionCell(cluster: ClusterObject, controlPlane: ControlPlaneOfRow = undefined): VersionCell {
  const topology = textOf(fieldsOf(fieldsOf(cluster.spec)?.topology)?.version);
  const fromTopology = topology !== undefined && topology !== "";
  const own = controlPlaneVersionsOf(cluster, controlPlane);
  const unit = controlPlaneUnitOf(cluster, controlPlane);
  const workers = versionsOf(cluster, "workers").sort((one, other) => compareVersions(one.version, other.version));
  const pending = !fromTopology && own.state === "pending";
  const controlPlaneLine =
    own.state === "written"
      ? `${own.versions.map((entry) => countLine(entry, unit)).join(", ")}${FROM_WORDS[own.from]}`
      : own.state === "not-read"
        ? "N/A, the control plane was not read"
        : own.state === "pending"
          ? "N/A, the control plane is still loading"
          : `N/A, ${noPartVersionWords(cluster, "controlPlane", unit)}`;
  const workersLine =
    workers.length === 0
      ? `N/A, ${noPartVersionWords(cluster, "workers")}`
      : workers.map((entry) => countLine(entry)).join(", ");
  const shown = fromTopology ? [topology] : own.state === "written" ? own.versions.map((entry) => entry.version) : [];
  const tooltip = [
    ...(fromTopology ? [`Topology: ${topology}`] : []),
    `Control plane: ${controlPlaneLine}`,
    `Workers: ${workersLine}`,
  ];

  return { text: shown.length === 0 ? "N/A" : shown.join(", "), tooltip, first: shown[0], pending };
}

// The position of each version in the order of the parser, for the sort of the list: one for each version that the
// rows show first, and the same for versions that the parser cannot order, unknown versions last.
export function versionRanks(versions: readonly (string | undefined)[]): Map<string, number> {
  const known = [...new Set(versions.filter((version) => version !== undefined))].sort(compareVersions);
  const ranks = new Map<string, number>();
  let rank = 0;

  known.forEach((version, index) => {
    if (index > 0 && compareVersions(known[index - 1], version) !== 0) rank = index;
    ranks.set(version, rank);
  });
  return ranks;
}

// The class of a Cluster with a managed topology, with its namespace when it is not that of the Cluster (R3.12). The
// tooltip is the text of the cell where it has none of its own, as the host does for one that is undefined, so that a
// class that the column cuts is read whole there, its namespace with it.
export interface ClassCell {
  readonly text: string;
  readonly tooltip: string | undefined;
  readonly sort: readonly string[];
}

export function classCell(cluster: ClusterObject): ClassCell {
  const reference = classReferenceOf(cluster);

  if (reference === undefined) {
    return { text: "N/A", tooltip: "This Cluster has no managed topology", sort: ["\uffff", ""] };
  }
  return {
    text: reference.elsewhere ? `${reference.namespace}/${reference.name}` : reference.name,
    tooltip: undefined,
    sort: [reference.name, reference.namespace ?? ""],
  };
}

// The tone of the mark of an activity (SPEC-0003, P31).
export function activityTone(activity: Activity): Tone {
  switch (activity.tone) {
    case "progress":
      return "info";
    case "warning":
      return "warning";
    case "terminated":
      return "terminated";
    case "vague":
      return "vague";
  }
}

export interface ActivityCell {
  // The activities, in the order of the closed set, then Unknown when a source cannot be read, or Idle.
  readonly marks: readonly Mark[];
  readonly sort: number;
}

export function activityMark(activity: Activity): Mark {
  return {
    word: activity.name,
    tone: activityTone(activity),
    ...(activity.state === "Progressing" ? {} : { state: activity.state }),
    ...(timeOf(activity.since) === undefined ? {} : { since: timeOf(activity.since) }),
  };
}

// The words of the note of a control plane that has none of the conditions of its activities, and of its Cluster, which
// names it (SPEC-0028, P9): what the model sees, the conditions of the object as it is, and never that its provider
// writes none.
export function notWrittenWords(note: Extract<Note, { code: "activities-not-written" }>): string {
  const types = `${note.types.slice(0, -1).join(", ")} and ${note.types.at(-1)}`;
  const { controlPlane } = note;

  if (controlPlane === undefined) {
    return `This control plane has none of the conditions ${types}, so whether it rolls out or scales cannot be read.`;
  }
  return `${
    controlPlane.kind === undefined || controlPlane.name === undefined
      ? "Its control plane"
      : `Its control plane, ${controlPlane.kind} ${controlPlane.name},`
  } has none of the conditions ${types}, so whether it rolls out or scales cannot be read.`;
}

// The activities of a Cluster (P7): each in a mark of its tone, with its state when it is not Progressing and its
// duration, in the order of the closed set of SPEC-0003; Unknown next to them when a source cannot be read, with the
// words of the note that says why when the model gives it (SPEC-0028, P9); Idle when none holds and every source was
// read.
export function activityCell(status: ObjectStatus): ActivityCell {
  const { activities } = status;

  if (activities.state === "none") return { marks: [], sort: ACTIVITY_ORDER.length + 2 };

  const marks = activities.activities.map(activityMark);
  const notWritten = status.notes.find((note) => note.code === "activities-not-written");

  if (activities.unknown) {
    marks.push({
      word: "Unknown",
      tone: "vague",
      ...(notWritten?.code === "activities-not-written" ? { why: notWrittenWords(notWritten) } : {}),
    });
  }
  if (activities.idle) marks.push({ word: "Idle", tone: "info" });

  const first = activities.activities[0];
  const sort =
    first !== undefined
      ? ACTIVITY_ORDER.indexOf(first.name)
      : activities.unknown
        ? ACTIVITY_ORDER.length
        : ACTIVITY_ORDER.length + 1;

  return { marks, sort };
}

// The health of a Cluster in the list (P12): its word in its tone; the word "stale" in the tone of a mark of
// freshness, whose tooltip names each cause and when it began; and how many of its MachinePools are of unknown health.
export interface HealthCell {
  // Undefined for a Cluster with no health: N/A, with the reason.
  readonly mark: Mark | undefined;
  readonly none: "deleting" | "no status" | undefined;
  readonly stale: readonly FreshnessCause[];
  readonly poolsUnknown: number;
  readonly sort: number;
}

export interface FreshnessCause {
  readonly cause: string;
  readonly detail: string | undefined;
  readonly since: Time | undefined;
  // For Older generation and Paused of a ClusterClass whose generation is not observed: the topology of its Clusters is
  // not reconciled until the class is, which the views say after the cause (SPEC-0003, P8).
  readonly topologiesHeld?: true;
  // For Controller not available from a read of the providers that is not followed, the time of that read,
  // which the views say as "read once at", with the date component of the host (SPEC-0006, P20).
  readonly readOnce?: number;
  // For Controller not available, the manifest label of the provider, which the link beside the cause opens (SPEC-0016,
  // P14).
  readonly provider?: string;
}

const HEALTH_ORDER = ["Unhealthy", "Degraded", "Unknown", "Healthy"] as const;

function causeOf(mark: FreshnessMark, readOnce: number | undefined): FreshnessCause {
  switch (mark.cause) {
    case "Paused":
      return {
        cause: mark.cause,
        detail: undefined,
        since: timeOf(mark.since),
        ...(mark.topologiesHeld ? { topologiesHeld: true } : {}),
      };
    case "Older generation":
      return {
        cause: mark.cause,
        detail: `generation ${mark.generation}, observed ${mark.observedGeneration}`,
        since: undefined,
        ...(mark.topologiesHeld ? { topologiesHeld: true } : {}),
      };
    // The provider and the reason that the mark carries (SPEC-0006, P10, P20).
    case "Controller not available":
      return {
        cause: mark.cause,
        detail: mark.reason === undefined ? mark.provider : `${mark.provider}: ${mark.reason}`,
        since: timeOf(mark.since),
        ...(readOnce === undefined ? {} : { readOnce }),
        provider: mark.provider,
      };
    case "Workload cluster unreachable":
      return { cause: mark.cause, detail: undefined, since: timeOf(mark.since) };
    case "CA not injected":
      return { cause: mark.cause, detail: caNotInjectedSentence(mark.secret), since: undefined };
  }
}

// The tone of the mark of health (SPEC-0003, D2, P31): that of progress or of a warning that an activity sets, else
// that of the health itself.
function healthTone(status: ObjectStatus, word: string): Tone {
  if (status.tone.tone === "progress") return "info";
  if (status.tone.tone === "warning") return "warning";
  switch (word) {
    case "Healthy":
      return "ok";
    case "Degraded":
      return "warning";
    case "Unhealthy":
      return "error";
    default:
      return "vague";
  }
}

// The health of an object, with the time of a read of the providers that is not followed, for the cause
// Controller not available (SPEC-0006, P20).
export function healthCell(status: ObjectStatus, controllersReadOnce?: number): HealthCell {
  const { health } = status;
  const note = status.notes.find((entry) => entry.code === "machine-pools-unknown");
  const poolsUnknown = note?.code === "machine-pools-unknown" ? note.count : 0;
  const stale = status.freshness.map((mark) => causeOf(mark, controllersReadOnce));

  if (health.health === "none") {
    return { mark: undefined, none: health.because, stale, poolsUnknown, sort: HEALTH_ORDER.length };
  }
  return {
    mark: { word: health.health, tone: healthTone(status, health.health) },
    none: undefined,
    stale,
    poolsUnknown,
    sort: HEALTH_ORDER.indexOf(health.health),
  };
}

// A line of a message in a tooltip: its text, its bullet included, and the spaces that it starts with.
export interface FlatLine {
  readonly indentation: number;
  readonly text: string;
}

// The condition of a type among those of an object, as the model weighs them; undefined when it holds none, and when
// its conditions were not given or cannot be read.
export function conditionOf(conditions: ConditionsResult | undefined, type: string): WeightedCondition | undefined {
  return conditions?.state === "read" ? conditions.conditions.find((condition) => condition.type === type) : undefined;
}

// The status of a Cluster (P11): the headline of the message of `Available`, else its reason; N/A when the Cluster has
// no `Available` yet. The tooltip holds the whole message, each line with its indentation, as the parser nests it.
export interface StatusCell {
  readonly text: string;
  readonly lines: readonly FlatLine[];
  readonly reported: boolean;
}

// The lines of a message as a tooltip lists them, one after the other: each before those nested under it, as written
// after its indentation.
export function flatLinesOf(lines: readonly MessageLine[]): FlatLine[] {
  return lines.flatMap((line) => [
    { indentation: line.indentation, text: line.written.slice(line.indentation) },
    ...flatLinesOf(line.children),
  ]);
}

// A condition as a tooltip writes it (SPEC-0005, P10): its type, status and reason on the first line, then its whole
// message, line by line; a message that the parser did not read stays as written, on one line.
export function conditionLines(condition: WeightedCondition): FlatLine[] {
  const { message, parsedMessage } = condition;
  const written = message === undefined || message === "" ? [] : [{ indentation: 0, text: message }];

  return [
    { indentation: 0, text: `${condition.type}: ${condition.status ?? "N/A"}, ${condition.reason ?? "N/A"}` },
    ...(parsedMessage.state === "read" ? flatLinesOf(parsedMessage.lines) : written),
  ];
}

// A line that has words of its own: not empty, and more than the subject that starts it.
function hasWords(line: MessageLine): boolean {
  const text = line.text.trim();

  return text !== "" && (line.subject === undefined || text !== line.subject.text);
}

// The first line with words of its own among these lines and the lines nested under them, in their order.
function firstWorded(lines: readonly MessageLine[]): MessageLine | undefined {
  for (const line of lines) {
    if (hasWords(line)) return line;

    const nested = firstWorded(line.children);

    if (nested !== undefined) return nested;
  }
  return undefined;
}

// The headline of a message (P11): the text of its first line as the parser gives it, without the indentation and the
// bullet that the parser reads there, such as `RemoteConnectionProbe: Remote connection not established yet` for
// `* RemoteConnectionProbe: Remote connection not established yet`. The bullet lines up a line with the others in the
// tooltip, which keeps it; a cell shows one line, and there it says nothing. A first line that is a subject with no
// words of its own, such as `* WorkersAvailable:`, whose words are in the lines nested under it, says nothing in a list
// either: the headline is then that subject followed by the first line under it that has words, both without their
// bullets, such as `WorkersAvailable: MachineDeployment md-0: 0 available replicas` (decided while implementing, under
// the delegation for M1). So no headline starts with the bullet of the parser.
export function headlineOf(message: Extract<ConditionMessage, { state: "read" }>): string | undefined {
  const [first] = message.lines;

  if (first === undefined) return undefined;

  const worded = hasWords(first) ? undefined : firstWorded(first.children);

  return worded === undefined ? first.text.trim() : `${first.text.trim()} ${worded.text.trim()}`;
}

// The condition that sums the object up is `Available` for a Cluster (P11), and `Ready` for a Machine (SPEC-0008, "The
// list", Status): the page of each gives its type.
export function statusCell(conditions: ConditionsResult, type = "Available"): StatusCell {
  const available = conditionOf(conditions, type);

  if (available === undefined) return { text: "N/A", lines: [], reported: false };

  const message = available.parsedMessage;
  const lines = message.state === "read" ? flatLinesOf(message.lines) : [];
  const headline = message.state === "read" ? headlineOf(message) : available.message;
  const text = headline !== undefined && headline !== "" ? headline : (available.reason ?? "");

  return { text: text === "" ? "N/A" : text, lines, reported: true };
}

// The words of a row that its columns show, which the search matches next to the fields that `getSearchFields()` of
// the host gives (P14).
// The marks of state of a row whose inputs are still loading show the spinner, and give no word.
export function searchWords(cells: {
  readonly health: HealthCell | undefined;
  readonly activity: ActivityCell | undefined;
  readonly version: VersionCell;
  readonly clusterClass: ClassCell;
}): string[] {
  return [
    ...(cells.health?.mark === undefined ? [] : [cells.health.mark.word]),
    ...(cells.health !== undefined && cells.health.stale.length > 0 ? ["stale"] : []),
    ...(cells.activity?.marks ?? []).flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
    ...(cells.version.first === undefined ? [] : cells.version.text.split(", ")),
    ...(cells.clusterClass.text === "N/A" ? [] : [cells.clusterClass.text]),
  ];
}

// The reason of a condition as written, or none for a condition that is not there or that has an empty one.
function reasonOf(conditions: ConditionsResult, type: string): string | undefined {
  const written = conditionOf(conditions, type)?.reason;

  return written === "" ? undefined : written;
}

// The cells of one row of the list, from the result of the model for its Cluster.
export interface RowCells {
  readonly controlPlane: CountersCell;
  readonly workers: CountersCell;
  readonly version: VersionCell;
  readonly clusterClass: ClassCell;
  readonly activity: ActivityCell;
  readonly health: HealthCell;
  readonly status: StatusCell;
  // The reason of `TopologyReconciled`, as written, which the search of the page of the Clusters matches, and no column
  // shows (SPEC-0012, P4). It is apart from `search`, which the overview takes too.
  readonly topologyReason: string | undefined;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

export function rowCells(row: {
  readonly cluster: ClusterObject;
  readonly status: ObjectStatus;
  readonly conditions: ConditionsResult;
  readonly pending: boolean;
  readonly poolsWithoutMachines: number;
  readonly controlPlane?: ControlPlaneOfRow;
  readonly controllersReadOnce?: number;
}): RowCells {
  const version = versionCell(row.cluster, row.controlPlane);
  const clusterClass = classCell(row.cluster);
  const activity = activityCell(row.status);
  const health = healthCell(row.status, row.controllersReadOnce);

  return {
    controlPlane: countersCell(row.cluster, "controlPlane", 0, controlPlaneUnitOf(row.cluster, row.controlPlane)),
    workers: countersCell(row.cluster, "workers", row.poolsWithoutMachines),
    version,
    clusterClass,
    activity,
    health,
    status: statusCell(row.conditions),
    topologyReason: reasonOf(row.conditions, "TopologyReconciled"),
    search: row.pending
      ? searchWords({ health: undefined, activity: undefined, version, clusterClass })
      : searchWords({ health, activity, version, clusterClass }),
    pending: row.pending,
  };
}

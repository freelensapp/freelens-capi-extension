/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the providers (SPEC-0016, P5, P6, "The page and its list"), from the rows and the words of
// `provider-rows.ts`, which the overview shares, and from the outcome of the model that each object of the operator of a
// row holds: this module computes no status of its own. Beside them, what the page read of the Clusters and of the
// Machines, which tells a count from what could not be counted (P11), and the search of the list.

import { parseTime } from "../parsers/time";
import { firstNames } from "./class-clusters";
import { activityCell, flatLinesOf, headlineOf, healthCell } from "./cluster-cells";
import {
  clustersWords,
  contractsOf,
  controllerWhy,
  namespaceWords,
  objectLine,
  tooltipOf,
  typeRank,
  typeWords,
  versionWords,
} from "./provider-rows";
import { firstLoadsEnded, namespaceRead, refusedPermissionOf } from "./read-state";
import { ACTIVITY_ORDER, PROVIDER_WORDS, PROVIDERS_PAGE_WORDS } from "./words";

import type { WeightedCondition } from "../status/index";
import type { ActivityCell, HealthCell, Mark, StatusCell } from "./cluster-cells";
import type {
  ProviderOperatorObject,
  ProviderRow,
  ProvidersNotice,
  ProviderType,
  RecordedByWord,
} from "./provider-rows";
import type { KindDescriptor, ReadFailure, ReadsState } from "./read-state";

// How the page read the Clusters, or the Machines, in the namespaces that the filter selects (P11): not started, on a
// cluster that does not serve the Clusters at `v1beta2`; not served; loading; held back in one of them, with its noun
// and, for a refusal, the permission that it takes; or read in each of them.
export type ServedRead =
  | { readonly state: "not-started" | "not-served" | "pending" | "read" }
  | { readonly state: "held"; readonly noun: string; readonly permission: string | undefined };

export interface ServedReads {
  readonly clusters: ServedRead;
  readonly machines: ServedRead;
}

// A value that a column sorts by: the rows with one first in the ascending sort, then those with none.
export type SortKey = readonly (string | number)[];

// A cell of text, with the lines of its tooltip, never none for an N/A or a Not known.
export interface ProviderTextCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly sort: SortKey;
}

export interface ProviderClustersCell extends ProviderTextCell {
  // The spinner of the host in the place of the text, while the Clusters or, for a bootstrap provider, the Machines load.
  readonly pending: boolean;
}

// A mark of state of a row (P5): that of its objects of the operator, or none, with why.
export interface ProviderActivityCell {
  // Every activity once; undefined where no object of the operator names the provider.
  readonly cell: ActivityCell | undefined;
  readonly none: string | readonly string[] | undefined;
  // With more than one object, a line for each, with its own.
  readonly lines: readonly string[];
}

export interface ProviderConditionCell {
  // The worst health of the objects of the operator (SPEC-0004, P28).
  readonly cell: HealthCell | undefined;
  readonly none: string | readonly string[] | undefined;
  readonly lines: readonly string[];
}

export interface ProviderStatusCell extends StatusCell {
  // Why it is N/A.
  readonly none: string | undefined;
}

export interface ProviderRowCells {
  readonly name: ProviderTextCell;
  // It sorts by the version installed, through `versionRanks` over `first`, which the page computes for every row.
  readonly version: Omit<ProviderTextCell, "sort"> & { readonly first: string | undefined };
  readonly namespace: ProviderTextCell;
  readonly recordedBy: ProviderTextCell;
  readonly clusters: ProviderClustersCell;
  // The rank of the column Controller, whose words are those of `ControllerView`: Not available, Not known, Available.
  readonly controller: number;
  readonly activity: ProviderActivityCell;
  readonly condition: ProviderConditionCell;
  readonly status: ProviderStatusCell;
  // The oldest creation time among the entries and the objects of the operator, as written; or none, with why.
  readonly age: {
    readonly createdAt: string | undefined;
    readonly none: string | readonly string[] | undefined;
    readonly sort: SortKey;
  };
  // What the search matches (P6), each once.
  readonly search: readonly string[];
}

// How the page read a kind, from the state of its reads: held back in one namespace selected is held back (P11), and a
// namespace that the filter selects and that no load has read yet leaves it loading. A read that is not followed was
// read. A state with no filter is that of reads that never start, on a cluster that serves no Cluster at `v1beta2`.
export function servedReadOf(
  reads: ReadsState,
  kind: KindDescriptor & { readonly key: string | undefined },
): ServedRead {
  const { key } = kind;
  const { filter } = reads;

  if (filter === undefined) return { state: "not-started" };
  if (key === undefined) return { state: "not-served" };
  if (!firstLoadsEnded(reads, [key])) return { state: "pending" };

  const states = filter.namespaces.map((namespace) => namespaceRead(reads, key, namespace).state);

  if (states.includes("held")) {
    return { state: "held", noun: kind.noun, permission: refusedPermissionOf(reads, { ...kind, key }) };
  }
  return { state: states.includes("pending") ? "pending" : "read" };
}

// A key of the sort, of one value or of none, both of one length, since the host compares them pair by pair.
function textKey(value: string | undefined): SortKey {
  return value === undefined ? [1, ""] : [0, value];
}

function numberKey(value: number | undefined): SortKey {
  return value === undefined ? [1, 0] : [0, value];
}

function linesOf(tooltip: string | readonly string[] | undefined): readonly string[] {
  if (tooltip === undefined) return [];
  return typeof tooltip === "string" ? [tooltip] : tooltip;
}

// The types whose providers a field of a Cluster, or of its Machines, names, and the core, which serves every Cluster.
const SERVES_CLUSTERS: readonly (ProviderType | undefined)[] = [
  "CoreProvider",
  "BootstrapProvider",
  "ControlPlaneProvider",
  "InfrastructureProvider",
];

// Why the Clusters of a provider are not counted; undefined where they are, or will be once the reads end.
function notCountedWhy(row: ProviderRow, { clusters, machines }: ServedReads): string | readonly string[] | undefined {
  // The type decides before the reads: where it is not known, the words of the overview say so.
  if (row.type === undefined) return clustersWords(row).tooltip;
  if (!SERVES_CLUSTERS.includes(row.type)) return PROVIDERS_PAGE_WORDS.noClusterField;
  if (clusters.state === "not-started") return PROVIDER_WORDS.clustersNotServed;
  if (clusters.state === "not-served") return PROVIDERS_PAGE_WORDS.clustersNotServed;
  if (clusters.state === "held") return PROVIDERS_PAGE_WORDS.notCounted(clusters.noun, clusters.permission);
  if (row.type === "BootstrapProvider") {
    if (machines.state === "not-served") return PROVIDERS_PAGE_WORDS.machinesNotServed;
    if (machines.state === "held") return PROVIDERS_PAGE_WORDS.notCounted(machines.noun, machines.permission);
  }
  if (row.type !== "CoreProvider" && row.kinds.state === "na" && row.kinds.why === "not-listed") {
    return [PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission];
  }
  return undefined;
}

// The Clusters that a provider serves in the namespaces selected, by `<namespace>/<name>` in the order of their names, for
// the column and for the section of the details (SPEC-0016, "The details", 6): not counted, with why; not all read yet;
// or counted.
export type ServedClusters =
  | { readonly state: "not-counted"; readonly why: readonly string[] }
  | { readonly state: "pending" }
  | { readonly state: "counted"; readonly clusters: readonly string[] };

export function servedClustersOf(row: ProviderRow, reads: ServedReads): ServedClusters {
  const why = notCountedWhy(row, reads);

  if (why !== undefined) return { state: "not-counted", why: linesOf(why) };
  if (reads.clusters.state === "pending" || (row.type === "BootstrapProvider" && reads.machines.state === "pending")) {
    return { state: "pending" };
  }
  return {
    state: "counted",
    clusters: [...row.clusters].sort(
      (one, other) => nameIn(one).localeCompare(nameIn(other)) || one.localeCompare(other),
    ),
  };
}

// The column Clusters (P11, "The page and its list"): the number of the Clusters that the provider serves in the
// namespaces selected, with the first three by name; or N/A with why; never a number that a refusal cuts. A count of
// none is "0", since the reads ended and that is their answer.
export function clustersCell(row: ProviderRow, reads: ServedReads): ProviderClustersCell {
  const served = servedClustersOf(row, reads);

  if (served.state === "not-counted") {
    return { text: "N/A", tooltip: served.why, sort: numberKey(undefined), pending: false };
  }
  if (served.state === "pending") return { text: "", tooltip: [], sort: numberKey(undefined), pending: true };

  const names = served.clusters;

  return {
    text: String(names.length),
    tooltip: [names.length === 0 ? PROVIDERS_PAGE_WORDS.noClusterServed : firstNames(names)],
    sort: numberKey(names.length),
    pending: false,
  };
}

// The name of a Cluster in its `<namespace>/<name>`.
function nameIn(cluster: string): string {
  return cluster.slice(cluster.indexOf("/") + 1);
}

// A mark in the words of the line of its object, as the tooltip of a cell of marks says it, without its time.
function markWords({ word, state, why }: Mark): string {
  return `${word}${state === undefined ? "" : ` ${state}`}${why === undefined ? "" : `: ${why}`}`;
}

// An object of the operator with the cells of its outcome, as the lists of the other kinds draw them.
interface OperatorCells {
  readonly object: ProviderOperatorObject;
  readonly activity: ActivityCell;
  readonly health: HealthCell;
}

// A line for each object, with its own, where there is more than one.
function linesOfObjects(all: readonly OperatorCells[], own: (cells: OperatorCells) => string): readonly string[] {
  return all.length < 2 ? [] : all.map((cells) => `${objectLine(cells.object.kind, cells.object)}: ${own(cells)}`);
}

// The place of an activity in the order of the model: the closed set, then Unknown, then Idle.
function activityRank(word: string): number {
  const index = (ACTIVITY_ORDER as readonly string[]).indexOf(word);

  return index >= 0 ? index : ACTIVITY_ORDER.length + (word === "Idle" ? 1 : 0);
}

// Every activity of some objects once, by its word, that of the first of them, in the order of the model. Idle stays
// alone, as in the model: an object at rest beside one that is not says nothing in the cell, and has its line.
function mergedActivity(all: readonly ActivityCell[]): ActivityCell {
  const marks = all
    .flatMap((cell) => cell.marks)
    .filter((mark, index, every) => every.findIndex((other) => other.word === mark.word) === index)
    .sort((one, other) => activityRank(one.word) - activityRank(other.word));
  const active = marks.filter((mark) => mark.word !== "Idle");

  return { marks: active.length === 0 ? marks : active, sort: Math.min(...all.map((cell) => cell.sort)) };
}

// The headline of the message of a condition, with the whole message, or its reason where the message is empty, as the
// lists of the other kinds show theirs (SPEC-0004, P11); undefined for a condition that is missing or has neither.
function saidBy(condition: WeightedCondition | undefined): StatusCell | undefined {
  const message = condition?.parsedMessage;

  if (condition === undefined || message === undefined) return undefined;

  const headline = message.state === "read" ? headlineOf(message) : condition.message;
  const text = headline !== undefined && headline !== "" ? headline : condition.reason;

  return text === undefined || text === ""
    ? undefined
    : { text, lines: message.state === "read" ? flatLinesOf(message.lines) : [], reported: true };
}

// Why a row whose conditions say nothing has no Status: a controller whose availability a refusal, or a read of some
// namespaces, leaves not known is never said to be available, and an object of the operator that nobody could read is
// never said to have no condition (P11).
function noMessageWhy({ controller, operators, unread: { operator } }: ProviderRow): string {
  const unread =
    controller.state === "not-known" && ["not-read", "not-covered", "clusters-not-served"].includes(controller.why)
      ? controllerWhy(controller)
      : undefined;

  if (unread !== undefined) return unread;

  const why = [
    ...(operators.length === 0 ? operator : []),
    ...(controller.state === "known" && controller.availability.available === false
      ? [PROVIDERS_PAGE_WORDS.controllerNoReason]
      : []),
  ];

  return why.length === 0 ? PROVIDERS_PAGE_WORDS.noMessage : why.join(" ");
}

// The Status of the object whose health shows, or of a row with none (P5): what its first issue says, else what the
// condition that its health rests on does, else the reason of the controller that is not available (P4), else N/A.
function statusOfRow(row: ProviderRow, shown: OperatorCells | undefined): ProviderStatusCell {
  const health = shown?.object.status.health;

  if (shown !== undefined && health?.health === "none") {
    return { text: "N/A", lines: [], reported: false, none: PROVIDERS_PAGE_WORDS.deleting(shown.object.kind) };
  }

  const issue = health?.health === "none" ? undefined : health?.issues[0];
  const basis = health?.health === "none" ? undefined : health?.restsOn;
  const said =
    saidBy(issue?.form === "condition" ? issue.condition : undefined) ??
    saidBy(basis?.form === "condition" ? basis.condition : undefined);

  if (said !== undefined) return { ...said, none: undefined };

  const reason =
    row.controller.state === "known" && row.controller.availability.available === false
      ? row.controller.availability.reason
      : undefined;

  return reason === undefined || reason === ""
    ? { text: "N/A", lines: [], reported: false, none: noMessageWhy(row) }
    : { text: reason, lines: [], reported: true, none: undefined };
}

// Activity, Condition and Status (P5), from the outcomes of the model for the objects of the operator of the row, which
// come in the order of their namespaces and of their names: the worst health is that of the first of a tie.
export function stateCells(row: ProviderRow): Pick<ProviderRowCells, "activity" | "condition" | "status"> {
  const all = row.operators.map(
    (object): OperatorCells => ({ object, activity: activityCell(object.status), health: healthCell(object.status) }),
  );
  const [first, ...others] = all;

  if (first === undefined) {
    // That no object of the operator names it is said only once its kinds were read whole (P11).
    const { operator } = row.unread;
    const none = tooltipOf(
      row.inventory.length > 0
        ? [PROVIDERS_PAGE_WORDS.inventoryNoStatus, ...operator]
        : operator.length > 0
          ? operator
          : [PROVIDERS_PAGE_WORDS.noOperatorObject],
    );

    return {
      activity: { cell: undefined, none, lines: [] },
      condition: { cell: undefined, none, lines: [] },
      status: statusOfRow(row, undefined),
    };
  }

  const worst = others.reduce((one, other) => (other.health.sort < one.health.sort ? other : one), first);

  return {
    activity: {
      cell: others.length === 0 ? first.activity : mergedActivity(all.map((cells) => cells.activity)),
      none: undefined,
      lines: linesOfObjects(all, ({ activity }) => activity.marks.map(markWords).join(", ") || "N/A"),
    },
    condition: {
      cell: worst.health,
      // The kinds of the operator have a status, so an object of theirs with no health is one that is deleting (P14).
      none: worst.health.mark === undefined ? PROVIDERS_PAGE_WORDS.deleting(worst.object.kind) : undefined,
      lines: linesOfObjects(
        all,
        ({ health }) => `${health.mark?.word ?? "N/A"}${health.stale.length === 0 ? "" : ", stale"}`,
      ),
    },
    status: statusOfRow(row, worst),
  };
}

// The words of the column Controller, as `ControllerView` draws them, with the rank by which it sorts: Not available,
// Not known, Available. None while it is pending, whose rank is that of a value not known.
function controllerSort({ controller }: ProviderRow): { readonly rank: number; readonly word: string | undefined } {
  if (controller.state === "known") {
    return controller.availability.available === true
      ? { rank: 2, word: "Available" }
      : { rank: 0, word: "Not available" };
  }
  return { rank: 1, word: controller.state === "pending" ? undefined : "Not known" };
}

// The version by which a row sorts: the one installed, else the first that the inventory has.
function firstVersion({ version }: ProviderRow): string | undefined {
  switch (version.state) {
    case "operator":
      return version.values.find((value) => value.installed !== undefined)?.installed ?? version.inventory[0];
    case "inventory":
      return version.versions[0];
    case "na":
      return undefined;
  }
}

// The oldest creation time among the entries and the objects of the operator, never that of a Deployment, which records
// no provider; a time that does not parse is none.
function ageOf({ inventory, operators, unread }: ProviderRow): ProviderRowCells["age"] {
  const [oldest] = [...inventory, ...operators]
    .map(({ createdAt }) => parseTime(createdAt))
    .flatMap((time) => (time.state === "accepted" ? [time] : []))
    .sort((one, other) => one.instant - other.instant);

  return {
    createdAt: oldest?.text,
    none:
      oldest !== undefined
        ? undefined
        : unread.records.length > 0
          ? tooltipOf(unread.records)
          : PROVIDERS_PAGE_WORDS.noAge,
    sort: numberKey(oldest?.instant),
  };
}

// The order of the table of P3.
const RECORDED_ORDER: readonly RecordedByWord[] = [
  "clusterctl",
  "Operator",
  "clusterctl and Operator",
  "Not recorded",
  "Not known",
];

// The cells of a row of the list.
export function providerRowCells(row: ProviderRow, reads: ServedReads): ProviderRowCells {
  const type = typeWords(row);
  const version = versionWords(row);
  const namespace = namespaceWords(row);
  const clusters = clustersCell(row, reads);
  const controller = controllerSort(row);
  const state = stateCells(row);
  const counted = !clusters.pending && clusters.text !== "N/A";
  const namespaces = row.namespace.state === "known" ? [...row.namespace.namespaces, ...row.namespace.inventory] : [];
  const versions =
    row.version.state === "operator"
      ? [...row.version.values.flatMap(({ installed, wanted }) => [installed, wanted]), ...row.version.inventory]
      : row.version.state === "inventory"
        ? row.version.versions
        : [];
  // What the search matches (P6). A cell with no value gives no word, and neither does a tooltip.
  const search = [
    row.label,
    type.text,
    ...versions,
    ...namespaces,
    ...contractsOf(row),
    row.recordedBy.word,
    controller.word,
    ...(state.activity.cell?.marks ?? []).flatMap((mark) => [mark.word, mark.state]),
    state.condition.cell?.mark?.word,
    state.condition.cell !== undefined && state.condition.cell.stale.length > 0 ? "stale" : undefined,
    state.status.reported ? state.status.text : undefined,
    ...(row.kinds.state === "known" ? row.kinds.kinds.map(({ kind }) => kind) : []),
    ...(counted ? row.clusters : []),
  ].filter((text): text is string => text !== undefined && text !== "");

  return {
    name: {
      text: row.label,
      tooltip: [row.label, type.tooltip === undefined ? type.text : `${type.text}: ${type.tooltip}`],
      sort: [typeRank(row.type), row.label],
    },
    version: { text: version.text, tooltip: linesOf(version.tooltip), first: firstVersion(row) },
    namespace: { text: namespace.text, tooltip: linesOf(namespace.tooltip), sort: textKey(namespaces[0]) },
    recordedBy: {
      text: row.recordedBy.word,
      tooltip: row.recordedBy.lines,
      sort: numberKey(RECORDED_ORDER.indexOf(row.recordedBy.word)),
    },
    clusters,
    controller: controller.rank,
    ...state,
    age: ageOf(row),
    search: [...new Set(search)],
  };
}

// Whether a row matches the text of the search, whatever its case (P6); every row matches an empty one.
export function matchesSearch({ search }: Pick<ProviderRowCells, "search">, text: string): boolean {
  const wanted = text.trim().toLowerCase();

  return wanted === "" || search.some((each) => each.toLowerCase().includes(wanted));
}

// What the list says when no row matches the search (P6): that none does, and, while the Clusters were not read whole,
// that their names were not all searched.
export function noMatchLines(text: string, { clusters }: ServedReads): readonly string[] {
  return [
    PROVIDERS_PAGE_WORDS.noMatch(text.trim()),
    ...(clusters.state === "held" || clusters.state === "pending" ? [PROVIDERS_PAGE_WORDS.clustersNotSearched] : []),
  ];
}

// The notice of the definitions that could not be listed, with the message of the answer and the permission ("The states
// that are not the happy one").
export function definitionsNotice(answer: ReadFailure | null | undefined): ProvidersNotice {
  return {
    id: "definitions:not-listed",
    text: PROVIDERS_PAGE_WORDS.definitionsNotListed,
    messages: answer === null || answer === undefined ? [] : [answer.message],
    permission: PROVIDERS_PAGE_WORDS.definitionsPermission,
    at: undefined,
  };
}

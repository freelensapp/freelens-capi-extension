/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the ClusterResourceSets (SPEC-0014, "The list of the ClusterResourceSets", P2, P5, P6), as pure
// functions of a row of the page, a ClusterResourceSet with what the status model returns for it and the Clusters that
// it is of. A mark of state comes from `statusOf` and `conditionsOf` alone (SPEC-0003, "How a view uses it").

import { firstNames } from "./class-clusters";
import { activityCell, conditionLines, conditionOf, healthCell, searchWords, statusCell } from "./cluster-cells";
import { noteWords, parsedTimeOf } from "./cluster-details";
import { CLUSTER_RESOURCE_SET_BINDINGS, CLUSTERS, notReadWords } from "./joined-kinds";
import { fieldsOf, listOf, namespaceOf, textOf } from "./objects";
import { issueRestsOn } from "./overview-reasons";
import { ADD_ON_WORDS, LAST_FAILURE_WORDS, REPLICA_WORDS } from "./words";

import type { DeprecatedReason, ObjectStatus } from "../status/index";
import type { AddOnCluster } from "./add-on-reach";
import type { ActivityCell, HealthCell, StatusCell, Time } from "./cluster-cells";
import type { AddOnRead, ClusterResourceSetRow } from "./context";
import type { JoinedKind } from "./joined-kinds";

// After every text, in the ascending order of a column: a row with nothing to sort by comes last (P2).
const LAST = "\uffff";

// `<complete> of <reached>`: of the Clusters that the set reaches now, those with every resource applied (P2).
export interface SetClustersCell {
  readonly state: "pending" | "not-read" | "counted";
  readonly text: string;
  readonly tooltip: readonly string[];
  // The number not complete, the highest first; a row that counts none comes last.
  readonly sort: number;
}

// The number of `spec.resources`, with the first of them (P2).
export interface SetResourcesCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly sort: number;
}

// `ApplyOnce` or `Reconcile`, else N/A with why; a word outside the set is not echoed (P2).
export interface SetStrategyCell {
  readonly text: string;
  readonly tooltip: string | undefined;
  readonly sort: string;
}

// The Status column, whose words come from the first case of P2 that holds.
export interface SetStatusCell extends StatusCell {
  // Whether it says nothing, N/A, with why in its lines.
  readonly none: boolean;
  readonly sort: string;
}

export interface ClusterResourceSetRowCells {
  readonly clusters: SetClustersCell;
  readonly resources: SetResourcesCell;
  readonly strategy: SetStrategyCell;
  readonly activity: ActivityCell;
  readonly condition: HealthCell;
  readonly status: SetStatusCell;
  // The marks of state show the spinner while an input of the model loads.
  readonly pending: boolean;
  // The words that the search matches beside the name and the namespace (P2).
  readonly search: readonly string[];
}

// Whether every resource that the set names is applied in a Cluster: never with no entry, nor with one that cannot be
// read; one that the set no longer names says nothing of it (P5).
export function isComplete({ recorded }: AddOnCluster): boolean {
  return (
    recorded?.resources.every((resource) => resource.state === "applied" || resource.state === "no longer named") ===
    true
  );
}

function clustersCell(row: ClusterResourceSetRow): SetClustersCell {
  const { clustersRead, bindingsRead } = row;

  if (clustersRead === "pending" || bindingsRead === "pending") {
    return { state: "pending", text: "", tooltip: [], sort: Number.POSITIVE_INFINITY };
  }
  if (clustersRead !== "given" || bindingsRead !== "given") {
    const why = (joined: JoinedKind, read: Exclude<AddOnRead, "pending">) =>
      read === "given" ? [] : notReadWords(joined, read, namespaceOf(row.set) ?? "");

    return {
      state: "not-read",
      text: "N/A",
      tooltip: [...why(CLUSTERS, clustersRead), ...why(CLUSTER_RESOURCE_SET_BINDINGS, bindingsRead)],
      sort: Number.POSITIVE_INFINITY,
    };
  }

  const reached = row.clusters.filter((cluster) => cluster.reached === true);
  const others = reached.filter((cluster) => !isComplete(cluster));
  const left = row.clusters.length - reached.length;

  return {
    state: "counted",
    text: reached.length === 0 ? "0" : `${reached.length - others.length} of ${reached.length}`,
    tooltip: [
      ...(reached.length === 0 ? [ADD_ON_WORDS.reachesNone] : []),
      ...(others.length === 0 ? [] : [ADD_ON_WORDS.notComplete(firstNames(others.map(({ name }) => name)))]),
      ...(left === 0 ? [] : [ADD_ON_WORDS.noLongerReached(left)]),
    ],
    sort: others.length === 0 ? 0 : -others.length,
  };
}

export interface NamedResource {
  readonly kind: string;
  readonly name: string;
}

export function resourcesOf(row: ClusterResourceSetRow): readonly NamedResource[] {
  return listOf(fieldsOf(row.set.spec)?.resources).map((entry) => {
    const fields = fieldsOf(entry);

    return { kind: textOf(fields?.kind) ?? "N/A", name: textOf(fields?.name) ?? "N/A" };
  });
}

function resourcesCell(resources: readonly NamedResource[]): SetResourcesCell {
  const { length } = resources;

  return {
    text: String(length),
    tooltip: [
      length === 0 ? ADD_ON_WORDS.noResource : firstNames(resources.map(({ kind, name }) => `${kind} ${name}`)),
    ],
    sort: length,
  };
}

// The two words of fact 9.
const STRATEGIES: readonly string[] = ["ApplyOnce", "Reconcile"];

export function strategyCell(row: ClusterResourceSetRow): SetStrategyCell {
  const strategy = fieldsOf(row.set.spec)?.strategy;

  if (typeof strategy === "string" && STRATEGIES.includes(strategy)) {
    return { text: strategy, tooltip: undefined, sort: strategy };
  }
  return {
    text: "N/A",
    tooltip:
      strategy === undefined || strategy === null || strategy === "" ? REPLICA_WORDS.notSet : ADD_ON_WORDS.anotherValue,
    sort: LAST,
  };
}

// The last failure that the project reported of a ClusterResourceSet: its reason, the words of it, and since when; none
// for a reason with no words (P6). It is the note of the status model, never the message, which is the text of an error.
export interface LastFailure {
  readonly reason: DeprecatedReason;
  readonly words: string;
  readonly since: Time | undefined;
}

export function lastFailureOf(status: Pick<ObjectStatus, "notes">): LastFailure | undefined {
  const note = status.notes.find(({ code }) => code === "deprecated-reason");

  if (note?.code !== "deprecated-reason" || note.type !== "ResourcesApplied") return undefined;

  const words = LAST_FAILURE_WORDS[note.reason];

  return words === undefined ? undefined : { reason: note.reason, words, since: parsedTimeOf(note.time) };
}

// What the Status says in the place of the headline of `ResourcesApplied`, the first that holds: no Cluster is reached,
// when both kinds were read; the last failure, by its reason; the first issue of the health.
function wordsBeforeCondition(row: ClusterResourceSetRow): string | undefined {
  const { health } = row.status;
  const read = row.clustersRead === "given" && row.bindingsRead === "given";

  if (read && !row.clusters.some((cluster) => cluster.reached === true)) return ADD_ON_WORDS.reachesNone;

  const failure = lastFailureOf(row.status);

  if (failure !== undefined) return failure.words;

  const [issue] = health.health === "none" ? [] : health.issues;

  return issue === undefined ? undefined : issueRestsOn(issue).words;
}

function setStatusCell(row: ClusterResourceSetRow): SetStatusCell {
  const condition = conditionOf(row.conditions, "ResourcesApplied");
  const words = wordsBeforeCondition(row);

  if (words !== undefined) {
    const lines = [{ indentation: 0, text: words }, ...(condition === undefined ? [] : conditionLines(condition))];

    return { text: words, lines, reported: true, none: false, sort: words };
  }

  const cell = statusCell(row.conditions, "ResourcesApplied");

  if (cell.reported && cell.text !== "N/A") return { ...cell, none: false, sort: cell.text };

  const note = row.status.notes.find(({ code }) => code === "applied-to-no-cluster");
  // A `ResourcesApplied` with no message and no reason, which the contract does not write, is told by its status.
  const why =
    condition === undefined
      ? ((note === undefined ? undefined : noteWords(note)) ?? REPLICA_WORDS.notWritten)
      : `ResourcesApplied: ${condition.status ?? "N/A"}`;

  return { text: "N/A", lines: [{ indentation: 0, text: why }], reported: false, none: true, sort: LAST };
}

// The cells of a row, computed once for its columns, its sort and its search.
export function rowCells(row: ClusterResourceSetRow): ClusterResourceSetRowCells {
  const resources = resourcesOf(row);
  const strategy = strategyCell(row);
  const activity = activityCell(row.status);
  const condition = healthCell(row.status, row.controllersReadOnce);
  const status = setStatusCell(row);

  return {
    clusters: clustersCell(row),
    resources: resourcesCell(resources),
    strategy,
    activity,
    condition,
    status,
    pending: row.pending,
    search: [
      ...row.clusters.map(({ name }) => name),
      ...resources.map(({ name }) => name).filter((name) => name !== "N/A"),
      ...(strategy.text === "N/A" ? [] : [strategy.text]),
      ...(row.pending ? [] : stateWords(activity, condition, status)),
    ],
  };
}

// The words of the three columns of state. A ClusterResourceSet has no version and no class, whose words the search of
// the Clusters takes too.
function stateWords(activity: ActivityCell, health: HealthCell, status: SetStatusCell): string[] {
  const none = { text: "N/A", tooltip: undefined, sort: [] };

  return [
    ...searchWords({
      activity,
      health,
      version: { text: "N/A", tooltip: [], first: undefined, pending: false },
      clusterClass: none,
    }),
    ...(status.reported ? [status.text] : []),
  ];
}

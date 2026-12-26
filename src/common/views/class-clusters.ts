/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// How the list of the ClusterClasses and the details of one count the Clusters of a class, and the words that both say
// (SPEC-0012, P4, P6, "The details of a ClusterClass", 3), in one place.

import { nameOf } from "./objects";
import { refusalLine } from "./read-state";
import { countsOfObjects } from "./tree-rows";
import { CLUSTER_CLASS_WORDS } from "./words";

import type { ClusterClassRow } from "./context";
import type { CountRead } from "./read-state";

// How many names a text says before it counts the rest (P4).
export const NAMED = 3;

// The permission that a read of the Clusters takes.
const CLUSTERS = { resource: "clusters", group: "cluster.x-k8s.io" };

// A count and its noun, in the plural but at one.
export function countOfNoun(count: number, one: string, more: string): string {
  return `${count} ${count === 1 ? one : more}`;
}

// The first names of a list, then how many more: "a", "a and b", "a, b and c", "a, b, c and 2 more".
export function firstNames(names: readonly string[]): string {
  const parts = names.length > NAMED ? [...names.slice(0, NAMED), `${names.length - NAMED} more`] : [...names];
  const last = parts.pop() ?? "";

  return parts.length === 0 ? last : `${parts.join(", ")} and ${last}`;
}

// Where the Clusters were counted (P4): in every namespace only when the load read the whole cluster, else by the names
// of the namespaces that the page read, which are those of the filter.
export function countedWhere(read: CountRead): string[] {
  const { namespaces } = read;

  if (read.everyNamespace) return ["counted in every namespace"];
  if (namespaces.length === 0) return [];
  return [
    namespaces.length === 1
      ? `counted in the namespace ${namespaces[0]} alone`
      : `counted in the namespaces ${firstNames(namespaces)}`,
  ];
}

// Every namespace that the Clusters were counted in, by name, for the tooltip of a line of `countedWhere` that names the
// first three alone (P4); undefined for a line that says it whole.
export function countedInEvery({ everyNamespace, namespaces }: CountRead): string | undefined {
  return everyNamespace || namespaces.length <= NAMED ? undefined : namespaces.join(", ");
}

// The namespaces whose Clusters are held back after a read that failed, in the words of SPEC-0004, P25, then the
// message of each answer and the permission that a refused read takes.
export function clustersNotReadLines(read: CountRead): string[] {
  const { held, failures } = read;

  return [
    ...(held.length === 0
      ? []
      : [
          `The Clusters of the ${held.length === 1 ? "namespace" : "namespaces"} ${firstNames(held)} could not be read, and are held back until a load of them ends well.`,
        ]),
    ...failures.map((failure) => failure.message),
    ...refusalLine(CLUSTERS, failures),
  ];
}

// The Clusters of a class by their health, worst first, the stale ones beside: "1 Degraded, 2 Healthy (1 stale)".
// Undefined while an input of their marks still loads.
export function healthCounts(row: ClusterClassRow): string | undefined {
  const counts = countsOfObjects(row.clusters.map(({ status }) => ({ status, pending: row.pending })));

  return counts.pending
    ? undefined
    : counts.groups
        .map(({ word, count, stale }) => `${count} ${word}${stale === 0 ? "" : ` (${stale} stale)`}`)
        .join(", ");
}

// The count of the Clusters of a class over the namespaces that a view read (P4).
export type ClassClustersCount =
  | { readonly state: "pending" }
  // With why: the kind is not served, the read failed, or the namespaces read hold none while others are held back,
  // since a read that is not whole never gives 0 (kit, `docs/design.md`, "Status").
  | { readonly state: "not-read"; readonly why: readonly string[] }
  | { readonly state: "none"; readonly where: readonly string[] }
  | {
      readonly state: "counted";
      // Whether the read is not whole, so that the number is a least one.
      readonly atLeast: boolean;
      // What the button of the number says that it does.
      readonly label: string;
      // Where they were counted, then what the count and their health leave out.
      readonly where: readonly string[];
    };

export function classClustersCountOf(row: ClusterClassRow): ClassClustersCount {
  const { clusters, clustersRead: read, clusterClass } = row;

  if (read.state === "not-served") return { state: "not-read", why: [CLUSTER_CLASS_WORDS.clustersNotServed] };
  if (read.state === "loading" || read.waiting.length > 0) return { state: "pending" };
  if (read.state === "not-counted") return { state: "not-read", why: clustersNotReadLines(read) };

  const inPart = read.state === "in-part";
  const where = countedWhere(read);

  if (clusters.length === 0) {
    return inPart
      ? { state: "not-read", why: [CLUSTER_CLASS_WORDS.noCluster, ...where, ...clustersNotReadLines(read)] }
      : { state: "none", where };
  }

  // The model notes on the health of a Cluster that it was not given its MachinePools, which this page does not read
  // ("What the view reads").
  const withoutPools = clusters.some(({ status }) =>
    status.notes.some((note) => note.code === "input-not-given" && note.input === "machinePools"),
  );

  return {
    state: "counted",
    atLeast: inPart,
    // The label takes the place of the number for a reader of the screen, so it never says as whole a count that is not
    // (SPEC-0012, "The states that are not the happy one", Partial).
    label: inPart
      ? `Open the Clusters of the ClusterClass ${nameOf(clusterClass)}, at least ${clusters.length}`
      : `Open the ${countOfNoun(clusters.length, "Cluster", "Clusters")} of the ClusterClass ${nameOf(clusterClass)}`,
    where: [
      ...where,
      ...(inPart ? clustersNotReadLines(read) : []),
      ...(withoutPools ? [CLUSTER_CLASS_WORDS.healthWithoutPools] : []),
    ],
  };
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The ClusterResourceSets of the chip of a Cluster on their page (SPEC-0014, P3), which no field of a set names: a set is
// of a Cluster when its selector selects it or when the binding of the Cluster names it (P5, `add-on-reach.ts`), so what
// the page shows under the chip follows from what it read of the Clusters and of the bindings.

import { boundClusterOf, reachOf } from "./add-on-reach";
import { inputStateOf } from "./context";
import { CLUSTER_RESOURCE_SET_BINDINGS, CLUSTERS, readingTakes } from "./joined-kinds";
import { nameOf, namespaceOf } from "./objects";
import { ADD_ON_WORDS } from "./words";

import type { ClusterResourceSetObject } from "../status/index";
import type { ContextIndex } from "./context";
import type { DetailsAddress } from "./details-address";
import type { Notice } from "./read-state";

// The Cluster that the parameter of the page names, when it has the form `<namespace>/<name>`.
export type ClusterAddress = Extract<DetailsAddress, { state: "cluster" }>;

export interface ListedSets {
  readonly items: readonly ClusterResourceSetObject[];
  // Whether the Clusters and the bindings of the namespace of the chip tell its sets: at least one was read, a kind is
  // still loading, or neither could be read, when no set can be told. With no chip, always `read`.
  readonly state: "read" | "pending" | "neither";
  // The one kind that was not read, and so the sets that the list goes without.
  readonly missing: "clusters" | "bindings" | undefined;
}

// The sets that the list shows under its filter of a Cluster, of those that the page read: each of them with no filter,
// and none for a value that names no Cluster. A kind that the cluster refused, that the cluster does not serve or whose
// namespace the filter does not select was not read, each alike.
export function listedSetsOf(
  sets: readonly ClusterResourceSetObject[],
  filter: DetailsAddress,
  index: ContextIndex,
): ListedSets {
  if (filter.state === "closed") return { items: sets, state: "read", missing: undefined };
  if (filter.state === "invalid") return { items: [], state: "read", missing: undefined };

  const { namespace, name } = filter;
  const { reads, clusters, addOns } = index.objects;
  const clustersRead = inputStateOf(reads, clusters?.key, namespace);
  const bindingsRead = inputStateOf(reads, addOns?.bindings.key, namespace);

  if (clustersRead === "pending" || bindingsRead === "pending") {
    return { items: [], state: "pending", missing: undefined };
  }
  if (clustersRead !== "given" && bindingsRead !== "given") return { items: [], state: "neither", missing: undefined };

  // The index holds the namespaces whose read is done alone: none of a kind that was not read.
  const cluster = index.addOns?.clusters.get(namespace)?.find((each) => nameOf(each) === name);
  const binding = index.addOns?.bindings.get(namespace)?.find((each) => boundClusterOf(each) === name);

  return {
    items: sets.filter((set) => {
      if (namespaceOf(set) !== namespace) return false;

      const { reached, entry } = reachOf(set, cluster ?? name, binding);

      return reached === true || entry !== undefined;
    }),
    state: "read",
    missing: clustersRead !== "given" ? "clusters" : bindingsRead !== "given" ? "bindings" : undefined,
  };
}

// The notice over the rows of the chip for the kind that was not read: its sentence and the permission that the read
// takes; none when both were read, or neither.
export function chipNoticeOf(listed: ListedSets, cluster: ClusterAddress): Notice | undefined {
  const { missing } = listed;

  if (missing === undefined) return undefined;

  const [title, kind] =
    missing === "clusters"
      ? [ADD_ON_WORDS.clustersNotRead(cluster.name), CLUSTERS]
      : [ADD_ON_WORDS.bindingsNotRead(cluster.name), CLUSTER_RESOURCE_SET_BINDINGS];

  return {
    id: `capi-add-on-chip-${missing}`,
    tone: "warning",
    title,
    // The message of the cluster is in the notice of the kind.
    messages: [],
    lines: [readingTakes(kind)],
    at: undefined,
  };
}

// The words in the place of the rows when neither kind was read, with the permission of each.
export function neitherReadLines(cluster: ClusterAddress): readonly string[] {
  return [ADD_ON_WORDS.neitherRead(cluster.name), readingTakes(CLUSTERS), readingTakes(CLUSTER_RESOURCE_SET_BINDINGS)];
}

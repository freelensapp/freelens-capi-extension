/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Add-ons of the details of a Cluster (SPEC-0014, P3), as data: how many ClusterResourceSets are of the
// Cluster, by the one rule of `reachOf` (P5), from the two kinds that the view read for it.

import { setsOfCluster } from "./add-on-reach";
import { inputStateOf } from "./context";
import { metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { CLUSTER_ADD_ON_WORDS } from "./words";

import type { ClusterObject } from "../status/index";
import type { ContextIndex } from "./context";

export type ClusterAddOns =
  // The door to the page of the ClusterResourceSets with the filter by the Cluster; with no count while one of the two
  // kinds loads or was not read.
  | { readonly form: "door"; readonly namespace: string; readonly cluster: string; readonly count: number | undefined }
  // At zero, once both were read, text: the zero is the answer.
  | { readonly form: "none"; readonly text: string };

// What the section shows of a Cluster; undefined on a cluster that does not serve the ClusterResourceSets, and with no
// count for a view that gives the two kinds to no one, the overview (SPEC-0006, P3).
export function clusterAddOnsOf(index: ContextIndex, cluster: ClusterObject): ClusterAddOns | undefined {
  const { reads, addOns } = index.objects;
  const namespace = namespaceOf(cluster) ?? "";
  const name = nameOf(cluster) ?? "";
  const door = { form: "door", namespace, cluster: name } as const;

  if (addOns === undefined) return { ...door, count: undefined };

  const sets = inputStateOf(reads, addOns.sets.key, namespace);

  if (sets === "not-served") return undefined;
  if (sets !== "given" || inputStateOf(reads, addOns.bindings.key, namespace) !== "given") {
    return { ...door, count: undefined };
  }

  const count = setsOfCluster(addOns.sets.items, index.addOns?.bindings.get(namespace), namespace, cluster).length;

  if (count > 0) return { ...door, count };
  // Nothing selects a Cluster that is deleting (fact 1), so its zero says nothing of a selector.
  return {
    form: "none",
    text:
      textOf(metadataOf(cluster)?.deletionTimestamp) === undefined
        ? CLUSTER_ADD_ON_WORDS.none
        : CLUSTER_ADD_ON_WORDS.noneDeleting,
  };
}

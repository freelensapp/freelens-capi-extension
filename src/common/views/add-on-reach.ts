/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Which Clusters a ClusterResourceSet reaches, in one place for the tree, the page of the ClusterResourceSets, its chip
// and its details (SPEC-0014, P5): its selector selects the Cluster and the Cluster is not deleting (fact 1), and what
// the binding of the Cluster holds for it, which nothing removes when it no longer selects the Cluster (fact 10). A
// ClusterResourceSet is of a Cluster when either is so (SPEC-0005, P7).

import { appliedToClustersOf } from "../status/index";
import { selectorSelects } from "./label-selector";
import { fieldsOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";

import type {
  AppliedToCluster,
  BindingInput,
  ClusterObject,
  ClusterResourceSetBindingObject,
  KubeObjectData,
} from "../status/index";
import type { Fields } from "./objects";

export interface AddOnReach {
  // Whether the ClusterResourceSet reaches the Cluster now; undefined for a Cluster of which the caller has the name
  // alone, since only its labels say it.
  readonly reached: boolean | undefined;
  // The entry that the binding of the Cluster holds for the ClusterResourceSet, by its name.
  readonly entry: Fields | undefined;
}

// What a ClusterResourceSet is to a Cluster of its namespace, or to the name of one that a binding gives, with the
// binding of that Cluster, if any: the one whose `spec.clusterName` is the Cluster, which the caller finds.
export function reachOf(
  set: KubeObjectData,
  cluster: KubeObjectData | string,
  binding: KubeObjectData | undefined,
): AddOnReach {
  const name = nameOf(set);

  return {
    reached:
      typeof cluster === "string"
        ? undefined
        : namespaceOf(cluster) === namespaceOf(set) &&
          textOf(metadataOf(cluster)?.deletionTimestamp) === undefined &&
          selectorSelects(fieldsOf(set.spec)?.clusterSelector, metadataOf(cluster)?.labels),
    entry:
      name === undefined
        ? undefined
        : listOf(fieldsOf(binding?.spec)?.bindings)
            .map(fieldsOf)
            .find((entry) => textOf(entry?.clusterResourceSetName) === name),
  };
}

// Whether a ClusterResourceSet is of a Cluster: it reaches it now, or the binding of the Cluster holds an entry for it
// (P5).
export function isSetOf(
  set: KubeObjectData,
  cluster: KubeObjectData | string,
  binding: KubeObjectData | undefined,
): boolean {
  const { reached, entry } = reachOf(set, cluster, binding);

  return reached === true || entry !== undefined;
}

// The name of the Cluster of a binding, which its `spec.clusterName` gives and its own name need not (fact 4).
export function boundClusterOf(binding: ClusterResourceSetBindingObject): string | undefined {
  return textOf(fieldsOf(binding.spec)?.clusterName);
}

// The ClusterResourceSets of a Cluster of a namespace, or of the name of one that was not read, with the bindings of
// that namespace. The one list of the chip of the page and of the count of the section Add-ons of a Cluster (P3), whose
// door opens that page.
export function setsOfCluster<T extends KubeObjectData>(
  sets: readonly T[],
  bindings: readonly ClusterResourceSetBindingObject[] | undefined,
  namespace: string,
  cluster: KubeObjectData | string,
): readonly T[] {
  const name = typeof cluster === "string" ? cluster : nameOf(cluster);
  const binding = bindings?.find((each) => boundClusterOf(each) === name);

  return sets.filter((set) => namespaceOf(set) === namespace && isSetOf(set, cluster, binding));
}

// The objects of a namespace by a name that each gives, the first of each name, so that no caller looks through the
// list once for each other object.
function byNameIn<T extends KubeObjectData>(
  namespace: string | undefined,
  objects: readonly T[],
  name: (object: T) => string | undefined,
): Map<string, T> {
  const found = new Map<string, T>();

  for (const object of objects) {
    const of = namespaceOf(object) === namespace ? name(object) : undefined;

    if (of !== undefined && !found.has(of)) found.set(of, object);
  }
  return found;
}

// The bindings of the namespace of a ClusterResourceSet as the status model takes them, each with its Cluster and with
// whether the ClusterResourceSet reaches it now: `false` when no Cluster has the name and the Clusters were read, and
// not said when they were not (SPEC-0014, P6).
export function bindingInputsOf(
  set: KubeObjectData,
  bindings: readonly ClusterResourceSetBindingObject[],
  clusters: readonly ClusterObject[],
  clustersRead: boolean,
): readonly BindingInput[] {
  const namespace = namespaceOf(set);
  const byName = byNameIn(namespace, clusters, nameOf);

  return bindings
    .filter((binding) => namespaceOf(binding) === namespace)
    .map((binding) => {
      const cluster = byName.get(boundClusterOf(binding) ?? "");

      if (cluster !== undefined) return { binding, cluster, reached: reachOf(set, cluster, binding).reached };
      return clustersRead ? { binding, reached: false } : { binding };
    });
}

// A Cluster that a ClusterResourceSet is of (SPEC-0014, P5).
export interface AddOnCluster {
  readonly name: string;
  // The Cluster itself; undefined when no Cluster has the name, or when the Clusters were not read.
  readonly object: ClusterObject | undefined;
  // Whether the ClusterResourceSet reaches it now; undefined when the Clusters were not read.
  readonly reached: boolean | undefined;
  // What its binding records for the ClusterResourceSet; undefined with no entry, with one that cannot be read, or with
  // the bindings not read.
  readonly recorded: AppliedToCluster | undefined;
  // The binding holds an entry for the ClusterResourceSet, and it cannot be read.
  readonly unreadable: boolean;
}

// Every Cluster that a ClusterResourceSet is of, by name: those that it reaches now, then those that a binding still
// names and that it no longer reaches. The Clusters and the bindings are those of its namespace.
export function clustersOfSet(
  set: KubeObjectData,
  clusters: readonly ClusterObject[],
  bindings: readonly ClusterResourceSetBindingObject[],
  clustersRead: boolean,
): readonly AddOnCluster[] {
  const namespace = namespaceOf(set);
  const clusterByName = byNameIn(namespace, clustersRead ? clusters : [], nameOf);
  const bindingByName = byNameIn(namespace, bindings, boundClusterOf);

  return [...new Set([...clusterByName.keys(), ...bindingByName.keys()])]
    .flatMap((name): AddOnCluster[] => {
      const object = clusterByName.get(name);
      const binding = bindingByName.get(name);
      const { reached, entry } = reachOf(set, object ?? name, binding);

      if (reached !== true && entry === undefined) return [];

      // One binding at a time, so that one that cannot be read says nothing of the other Clusters.
      const recorded =
        binding === undefined || entry === undefined
          ? undefined
          : appliedToClustersOf(set, [{ binding, reached }])?.[0];

      return [
        {
          name,
          object,
          // No Cluster has the name: the set reaches none, when the Clusters were read.
          reached: object === undefined && clustersRead ? false : reached,
          recorded,
          unreadable: entry !== undefined && recorded === undefined,
        },
      ];
    })
    .sort(
      (one, other) =>
        Number(other.reached === true) - Number(one.reached === true) || one.name.localeCompare(other.name),
    );
}

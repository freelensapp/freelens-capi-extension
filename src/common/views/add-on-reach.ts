/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Which Clusters a ClusterResourceSet reaches, in one place for the tree, the page of the ClusterResourceSets, its chip
// and its details (SPEC-0014, P5): its selector selects the Cluster and the Cluster is not deleting (fact 1), and what
// the binding of the Cluster holds for it, which nothing removes when it no longer selects the Cluster (fact 10). A
// ClusterResourceSet is of a Cluster when either is so (SPEC-0005, P7).

import { selectorSelects } from "./label-selector";
import { fieldsOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";

import type { BindingInput, ClusterObject, ClusterResourceSetBindingObject, KubeObjectData } from "../status/index";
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

  return bindings
    .filter((binding) => namespaceOf(binding) === namespace)
    .map((binding) => {
      const name = textOf(fieldsOf(binding.spec)?.clusterName);
      const cluster = clusters.find((item) => namespaceOf(item) === namespace && nameOf(item) === name);

      if (cluster !== undefined) return { binding, cluster, reached: reachOf(set, cluster, binding).reached };
      return clustersRead ? { binding, reached: false } : { binding };
    });
}

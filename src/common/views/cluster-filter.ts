/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The filter by Cluster of the lists of the kinds of a Cluster, which the parameter `cluster` of their pages holds
// (SPEC-0008, P2; SPEC-0009, P5), and the rule that tells whether an object is of a Cluster, in one place for the rows
// that a list shows under the chip of that filter and for the number of a door of the details of a Cluster that opens
// it (`cluster-details.ts`), so that the two never differ.

import { fieldsOf, namespaceOf, textOf } from "./objects";

import type { KubeObjectData } from "../status/index";
import type { DetailsAddress } from "./details-address";

// Whether an object is of a Cluster (SPEC-0009, P5 and fact 2): its `spec.clusterName` is the name of the Cluster, and
// its namespace is that of the Cluster. The label `cluster.x-k8s.io/cluster-name`, by which `context.ts` finds the
// parts of a Cluster, does not say it here.
export function isOfCluster(object: KubeObjectData, namespace: string, name: string): boolean {
  return (namespaceOf(object) ?? "") === namespace && textOf(fieldsOf(object.spec)?.clusterName) === name;
}

// The objects that a list shows, of those that its page read: every one with no filter, those of the Cluster of the
// filter, and none for a value that names no Cluster, which the page says in the place of the rows (SPEC-0009, P5).
// The host types its objects by its own classes, and the rule reads two fields of each, whatever its class.
export function listedOf<Listed>(items: readonly Listed[], filter: DetailsAddress): Listed[] {
  if (filter.state === "closed") return [...items];
  if (filter.state === "invalid") return [];
  return items.filter((item) => isOfCluster(item as unknown as KubeObjectData, filter.namespace, filter.name));
}

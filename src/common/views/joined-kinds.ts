/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What a cell says of a kind that a row joins and that was not read in the namespace of the row, in one place for the
// lists of the ClusterResourceSets and of the IP addresses: the permission that reading it takes for a kind that the
// page holds back, that the filter does not select its namespace, or that the cluster does not serve it (SPEC-0004,
// P18, P25; SPEC-0014, P2).

import { permissionOf } from "./read-state";
import { JOINED_KIND_WORDS } from "./words";

// A kind that a row joins, with its noun and what the permission to read it names.
export interface JoinedKind {
  readonly kind: string;
  readonly noun: string;
  readonly resource: string;
  readonly group: string;
}

// The two kinds that a ClusterResourceSet is joined to, in its cells and under the chip of its page (SPEC-0014, P2, P3).
export const CLUSTERS: JoinedKind = {
  kind: "Cluster",
  noun: "Clusters",
  resource: "clusters",
  group: "cluster.x-k8s.io",
};
export const CLUSTER_RESOURCE_SET_BINDINGS: JoinedKind = {
  kind: "ClusterResourceSetBinding",
  noun: "ClusterResourceSetBindings",
  resource: "clusterresourcesetbindings",
  group: "addons.cluster.x-k8s.io",
};

// What reading a kind takes, in a sentence.
export function readingTakes(joined: JoinedKind): string {
  return JOINED_KIND_WORDS.readingTakes(permissionOf(joined));
}

// The lines of a tooltip for a kind that was not read in a namespace, by how it was not.
export function notReadWords(
  joined: JoinedKind,
  state: "held" | "not-read" | "not-served",
  namespace: string,
): string[] {
  switch (state) {
    case "held":
      return [JOINED_KIND_WORDS.notRead, readingTakes(joined)];
    case "not-read":
      return [JOINED_KIND_WORDS.notSelected(joined.noun, namespace)];
    case "not-served":
      return [JOINED_KIND_WORDS.notServed(joined.kind, `${joined.group}/v1beta2`)];
  }
}

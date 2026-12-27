/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What a cell says of a kind that was not read (SPEC-0004, P18, P25; SPEC-0014, P2), by how it was not, and the two kinds
// that a ClusterResourceSet is joined to.

import { describe, expect, it } from "vitest";
import { CLUSTER_RESOURCE_SET_BINDINGS, CLUSTERS, notReadWords, readingTakes } from "./joined-kinds";
import { IP_ADDRESS_WORDS, JOINED_KIND_WORDS } from "./words";

describe("the words of a kind that was not read", () => {
  it.each([
    [
      "Clusters",
      CLUSTERS,
      "held",
      ["Not read.", "Reading them takes get, list and watch on clusters of cluster.x-k8s.io."],
    ],
    [
      "Clusters",
      CLUSTERS,
      "not-read",
      ["The Clusters of the namespace team-a are not read: it is not selected in the namespace filter."],
    ],
    ["Clusters", CLUSTERS, "not-served", ["This cluster serves no Cluster at cluster.x-k8s.io/v1beta2."]],
    [
      "ClusterResourceSetBindings",
      CLUSTER_RESOURCE_SET_BINDINGS,
      "held",
      ["Not read.", "Reading them takes get, list and watch on clusterresourcesetbindings of addons.cluster.x-k8s.io."],
    ],
    [
      "ClusterResourceSetBindings",
      CLUSTER_RESOURCE_SET_BINDINGS,
      "not-read",
      [
        "The ClusterResourceSetBindings of the namespace team-a are not read: it is not selected in the namespace filter.",
      ],
    ],
    [
      "ClusterResourceSetBindings",
      CLUSTER_RESOURCE_SET_BINDINGS,
      "not-served",
      ["This cluster serves no ClusterResourceSetBinding at addons.cluster.x-k8s.io/v1beta2."],
    ],
  ] as const)("of the %s, $2", (_, joined, state, words) => {
    expect(notReadWords(joined, state, "team-a")).toEqual(words);
  });

  it("give the permission alone where the sentence before it says why", () => {
    expect(readingTakes(CLUSTERS)).toBe("Reading them takes get, list and watch on clusters of cluster.x-k8s.io.");
  });

  it("are those of the page of the IP addresses too", () => {
    expect(IP_ADDRESS_WORDS).toMatchObject(JOINED_KIND_WORDS);
  });
});

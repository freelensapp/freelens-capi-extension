/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cases of SPEC-0014, "Tests", for the chip of a Cluster (P3): each row of its table over the objects of
// `add-on-states`, with its sentence and its permission; the page with no chip and with a value that names no Cluster.

import { describe, expect, it } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { chipNoticeOf, listedSetsOf, neitherReadLines } from "./add-on-filter";
import { indexContext } from "./context";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { ClusterAddress } from "./add-on-filter";
import type { ContextObjects } from "./context";
import type { DetailsAddress } from "./details-address";

const { a, b, c } = ADD_ON_CLUSTERS;
const CLUSTER = "cluster.x-k8s.io/Cluster";
const BINDING = "addons.cluster.x-k8s.io/ClusterResourceSetBinding";
const REFUSED = [{ refused: true, message: "forbidden" }];
const CLUSTERS_TAKE = "Reading them takes get, list and watch on clusters of cluster.x-k8s.io.";
const BINDINGS_TAKE =
  "Reading them takes get, list and watch on clusterresourcesetbindings of addons.cluster.x-k8s.io.";

// What the page of the ClusterResourceSets gives the context for these objects: the Clusters, the ClusterResourceSets
// and their bindings, as the reads of the test sources hold them.
function pageObjects(objects: readonly KubeObjectData[], options: TreeSourceOptions = {}): ContextObjects {
  const { clusters, objects: read } = treeSourceOf(objects, {
    cluster: { namespace: ADD_ON_NAMESPACE, name: ADD_ON_CLUSTERS.a },
    providers: READ_NO_DEPLOYMENT,
    ...options,
  });
  const { tree, ...others } = read;

  if (tree === undefined) throw new Error("no kinds of the add-ons");
  return { ...others, clusters, addOns: { sets: tree.clusterResourceSets, bindings: tree.clusterResourceSetBindings } };
}

const everyObject = () => addOnObjects() as unknown as KubeObjectData[];

function chip(name: string, namespace = ADD_ON_NAMESPACE): ClusterAddress {
  return { state: "cluster", namespace, name };
}

function listed(filter: DetailsAddress, options: TreeSourceOptions = {}, objects = everyObject()) {
  const index = indexContext(pageObjects(objects, options));

  return listedSetsOf(index.objects.addOns?.sets.items ?? [], filter, index);
}

// The names of the sets that the list shows, its state and what it goes without.
function wordsOf(filter: DetailsAddress, options?: TreeSourceOptions, objects?: KubeObjectData[]) {
  const { items, state, missing } = listed(filter, options, objects);

  return { names: items.map((set) => set.metadata.name), state, missing };
}

const withoutCluster = (name: string) =>
  everyObject().filter((object) => !(object.kind === "Cluster" && object.metadata.name === name));

// Those that the selector of each set gives, then those that the bindings hold, written by hand.
const SELECT_A = [
  "complete",
  "missing",
  "apply-failed",
  "unreadable",
  "wrong-type",
  "read-failed",
  "stale",
  "paused",
  "reconcile",
  "deleting",
];
const BOUND_A = ["complete", "missing", "apply-failed", "unreadable", "stale", "reconcile", "deleting"];
const OF_B = ["complete", "missing", "apply-failed", "unreadable", "unreachable", "reconcile"];

describe("the sets under the chip of a Cluster (SPEC-0014, P3)", () => {
  it("are all of them with no chip, whatever was read", () => {
    const every = { names: [...ADD_ON_SETS], state: "read", missing: undefined };

    expect(wordsOf({ state: "closed" })).toEqual(every);
    expect(wordsOf({ state: "closed" }, { pending: [CLUSTER], failures: { [BINDING]: REFUSED } })).toEqual(every);
  });

  it("are none for a value that names no Cluster, whatever was read", () => {
    const none = { names: [], state: "read", missing: undefined };

    expect(wordsOf({ state: "invalid", value: "a" })).toEqual(none);
    expect(wordsOf({ state: "invalid", value: "a" }, { pending: [CLUSTER, BINDING] })).toEqual(none);
  });

  it("are, with both kinds read, those that reach the Cluster or that its binding names", () => {
    expect(wordsOf(chip(a))).toEqual({ names: SELECT_A, state: "read", missing: undefined });
    expect(wordsOf(chip(b))).toEqual({ names: OF_B, state: "read", missing: undefined });
    // The third Cluster, which no set selects and whose binding names one.
    expect(wordsOf(chip(c))).toEqual({ names: ["stale"], state: "read", missing: undefined });
  });

  it("are, when no Cluster has the name, those that a binding of that name still names, and none with no binding", () => {
    expect(wordsOf(chip(a), {}, withoutCluster(a))).toEqual({ names: BOUND_A, state: "read", missing: undefined });
    expect(wordsOf(chip("add-on-gone"))).toEqual({ names: [], state: "read", missing: undefined });
  });

  it("are those of the namespace of the chip alone", () => {
    const elsewhere = everyObject().map((object) => ({
      ...object,
      metadata: { ...object.metadata, namespace: "another-namespace" },
    }));
    const both = [...everyObject(), ...elsewhere];
    const { items } = listed(chip(c, "another-namespace"), {}, both);

    expect(items.map(({ metadata }) => [metadata.name, metadata.namespace])).toEqual([["stale", "another-namespace"]]);
  });

  it("are found by spec.clusterName of the binding, not by its own name", () => {
    const renamed = everyObject().map((object) =>
      object.kind === "ClusterResourceSetBinding"
        ? { ...object, metadata: { ...object.metadata, name: `binding-of-${object.metadata.name}` } }
        : object,
    );

    expect(wordsOf(chip(c), {}, renamed).names).toEqual(["stale"]);
  });

  it.each([[[CLUSTER]], [[BINDING]], [[CLUSTER, BINDING]]])("wait while %j loads", (pending) => {
    expect(wordsOf(chip(a), { pending })).toEqual({ names: [], state: "pending", missing: undefined });
  });

  it("wait while one kind loads though the other was refused", () => {
    expect(wordsOf(chip(a), { pending: [CLUSTER], failures: { [BINDING]: REFUSED } }).state).toBe("pending");
  });

  it.each<[string, TreeSourceOptions]>([
    ["refused", { failures: { [CLUSTER]: REFUSED } }],
    ["not served", { notServed: [CLUSTER] }],
  ])("are, with the Clusters %s, those that the binding names, under the sentence and the permission", (_, options) => {
    const result = listed(chip(a), options);

    expect(result.items.map((set) => set.metadata.name)).toEqual(BOUND_A);
    expect(result).toMatchObject({ state: "read", missing: "clusters" });
    expect(chipNoticeOf(result, chip(a))).toEqual({
      id: "capi-add-on-chip-clusters",
      tone: "warning",
      title:
        "The Clusters could not be read: a ClusterResourceSet that selects add-on-a and recorded nothing for it is not shown.",
      messages: [],
      lines: [CLUSTERS_TAKE],
      at: undefined,
    });
  });

  it.each<[string, TreeSourceOptions]>([
    ["refused", { failures: { [BINDING]: REFUSED } }],
    ["not served", { notServed: [BINDING] }],
  ])("are, with the bindings %s, those that select it, under the sentence and the permission", (_, options) => {
    const result = listed(chip(a), options);

    expect(result.items.map((set) => set.metadata.name)).toEqual(SELECT_A);
    expect(result).toMatchObject({ state: "read", missing: "bindings" });
    expect(listed(chip(c), options).items).toEqual([]);
    expect(chipNoticeOf(result, chip(a))).toEqual({
      id: "capi-add-on-chip-bindings",
      tone: "warning",
      title:
        "The ClusterResourceSetBindings could not be read: a ClusterResourceSet that no longer selects add-on-a is not shown.",
      messages: [],
      lines: [BINDINGS_TAKE],
      at: undefined,
    });
  });

  it("are none with the bindings refused and no Cluster of the name", () => {
    expect(wordsOf(chip(a), { failures: { [BINDING]: REFUSED } }, withoutCluster(a))).toEqual({
      names: [],
      state: "read",
      missing: "bindings",
    });
  });

  it.each<[string, TreeSourceOptions]>([
    ["refused", { failures: { [CLUSTER]: REFUSED, [BINDING]: REFUSED } }],
    ["refused and not served", { failures: { [CLUSTER]: REFUSED }, notServed: [BINDING] }],
    ["of a namespace that the filter does not select", { filter: ["another-namespace"] }],
  ])("cannot be told with both kinds %s, which the lines say with each permission", (_, options) => {
    const result = listed(chip(a), options);

    expect(result).toEqual({ items: [], state: "neither", missing: undefined });
    expect(chipNoticeOf(result, chip(a))).toBeUndefined();
    expect(neitherReadLines(chip(a))).toEqual([
      "Neither the Clusters nor the ClusterResourceSetBindings could be read: the page cannot tell the ClusterResourceSets of add-on-a.",
      CLUSTERS_TAKE,
      BINDINGS_TAKE,
    ]);
  });

  it("are under no notice when both kinds were read", () => {
    expect(chipNoticeOf(listed(chip(a)), chip(a))).toBeUndefined();
  });
});

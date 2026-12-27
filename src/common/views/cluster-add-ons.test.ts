/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Add-ons of the details of a Cluster as data (SPEC-0014, P3; "Tests", "Unit"): the door with its count, the
// door with no number, the text at zero and the one of a Cluster that is being deleted, no section on a cluster that
// does not serve the ClusterResourceSets; and that the number is that of the rows of the page that the door opens.

import { describe, expect, it } from "vitest";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, addOnObjects } from "../../../integration/__tests__/add-on-objects";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { listedSetsOf } from "./add-on-filter";
import { clusterAddOnsOf } from "./cluster-add-ons";
import { indexContext } from "./context";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { ContextIndex } from "./context";

type Writable = { kind: string; metadata: any; spec?: any; status?: any };

const SET = "addons.cluster.x-k8s.io/ClusterResourceSet";
const BINDING = "addons.cluster.x-k8s.io/ClusterResourceSetBinding";
const REFUSED = [{ refused: true, message: "forbidden" }];
const { a, b, c } = ADD_ON_CLUSTERS;

interface Case {
  readonly change?: (objects: Writable[]) => Writable[];
  readonly options?: TreeSourceOptions;
  // Whether the view gives the two kinds to its context, as the page of the Clusters does and the overview does not.
  readonly given?: boolean;
}

function indexOf({ change = (objects) => objects, options = {}, given = true }: Case): ContextIndex {
  const objects = change(addOnObjects() as unknown as Writable[]) as unknown as KubeObjectData[];
  const { clusters, objects: read } = treeSourceOf(objects, {
    cluster: { namespace: ADD_ON_NAMESPACE, name: a },
    providers: READ_NO_DEPLOYMENT,
    ...options,
  });
  const { tree, ...others } = read;

  if (tree === undefined) throw new Error("no kinds of the add-ons");
  return indexContext({
    ...others,
    clusters,
    ...(given ? { addOns: { sets: tree.clusterResourceSets, bindings: tree.clusterResourceSetBindings } } : {}),
  });
}

function addOnsOf(name: string, more: Case = {}) {
  const index = indexOf(more);
  const cluster = index.objects.clusters?.items.find((each) => each.metadata.name === name);

  if (cluster === undefined) throw new Error(`no Cluster ${name}`);
  return clusterAddOnsOf(index, cluster);
}

const without = (kind: string) => (objects: Writable[]) => objects.filter((object) => object.kind !== kind);

const deleting = (name: string) => (objects: Writable[]) =>
  objects.map((object) =>
    object.kind === "Cluster" && object.metadata.name === name
      ? { ...object, metadata: { ...object.metadata, deletionTimestamp: "2026-01-01T00:00:00Z" } }
      : object,
  );

const door = (cluster: string, count: number | undefined) => ({
  form: "door",
  namespace: ADD_ON_NAMESPACE,
  cluster,
  count,
});

describe("the section Add-ons of a Cluster (SPEC-0014, P3)", () => {
  it("is the door with the number of the sets that reach the Cluster or that its binding names", () => {
    // The sets that select b, and the one whose entry alone is in the binding of c, written by hand.
    expect(addOnsOf(b)).toEqual(door(b, 6));
    expect(addOnsOf(c)).toEqual(door(c, 1));
  });

  it("counts as many sets as the page that the door opens lists for the Cluster", () => {
    const change = deleting(b);

    for (const more of [{}, { change }]) {
      const index = indexOf(more);

      for (const name of [a, b, c]) {
        const listed = listedSetsOf(
          index.objects.addOns?.sets.items ?? [],
          { state: "cluster", namespace: ADD_ON_NAMESPACE, name },
          index,
        );

        expect(listed.items.length, name).toBeGreaterThan(0);
        expect(addOnsOf(name, more), name).toEqual(door(name, listed.items.length));
      }
    }
  });

  it("finds the binding of the Cluster by its spec.clusterName, whatever its own name", () => {
    const change = (objects: Writable[]) =>
      objects.map((object) =>
        object.kind === "ClusterResourceSetBinding" && object.spec.clusterName === c
          ? { ...object, metadata: { ...object.metadata, name: "a-binding" } }
          : object,
      );

    // The one set of c no longer selects it, so its binding alone says it.
    expect(addOnsOf(c, { change })).toEqual(door(c, 1));
  });

  it("counts no set of another namespace, not even one with the name of an entry of the binding", () => {
    const elsewhere = (objects: Writable[]) => [
      ...objects,
      ...objects
        .filter(({ kind, metadata }) => kind === "ClusterResourceSet" && metadata.name === "complete")
        .map((set) => ({ ...set, metadata: { ...set.metadata, namespace: "another-namespace" } })),
    ];

    expect(addOnsOf(b, { change: elsewhere })).toEqual(addOnsOf(b));
  });

  it("is text at zero, with what it means, once both kinds were read", () => {
    expect(addOnsOf(c, { change: without("ClusterResourceSetBinding") })).toEqual({
      form: "none",
      text: "None: no ClusterResourceSet of its namespace selects it",
    });
  });

  it("says nothing of a selector at the zero of a Cluster that is being deleted, which none selects", () => {
    const change = (objects: Writable[]) => without("ClusterResourceSetBinding")(deleting(a)(objects));

    expect(addOnsOf(a, { change })).toEqual({ form: "none", text: "None" });
  });

  it.each([SET, BINDING])("is the door with no number while %s loads, and with it refused", (kind) => {
    expect(addOnsOf(a, { options: { pending: [kind] } })).toEqual(door(a, undefined));
    expect(addOnsOf(a, { options: { failures: { [kind]: REFUSED } } })).toEqual(door(a, undefined));
  });

  it("is the door with no number in a view that does not read the two kinds", () => {
    expect(addOnsOf(a, { given: false })).toEqual(door(a, undefined));
  });

  it("is left out on a cluster that does not serve the ClusterResourceSets", () => {
    expect(addOnsOf(a, { options: { notServed: [SET, BINDING] } })).toBeUndefined();
  });
});

// Which Clusters a ClusterResourceSet reaches (SPEC-0014, P5; "Tests", "Unit"): `reachOf` for every ClusterResourceSet
// of `add-on-states` on each of its three Clusters, by a table written by hand; a Cluster that is deleting, one of
// another namespace, and one known by its name alone; and the bindings as the status model takes them, with a Cluster
// that is gone when the Clusters were read and when they were not (P6).

import { describe, expect, it } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { bindingInputsOf, reachOf } from "./add-on-reach";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ClusterObject, ClusterResourceSetBindingObject, KubeObjectData } from "../status/index";

const objects = addOnObjects();

function find<T extends KubeObjectData>(kind: string, name: string): T {
  const found = objects.find((object: KubeObject) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`No ${kind} ${name}`);
  return structuredClone(found) as unknown as T;
}

const setOf = (name: string) => find("ClusterResourceSet", name);
const clusterOf = (name: string) => find<ClusterObject>("Cluster", name);
const bindingOf = (name: string) => find<ClusterResourceSetBindingObject>("ClusterResourceSetBinding", name);

function withMetadata<T extends KubeObjectData>(object: T, changes: Record<string, unknown>): T {
  return { ...object, metadata: { ...object.metadata, ...changes } };
}

// What `reachOf` says, in a word for each of its two parts.
function wordsOf(set: string, cluster: KubeObjectData | string, binding: KubeObjectData | undefined): string {
  const { reached, entry } = reachOf(setOf(set), cluster, binding);

  if (entry !== undefined) expect(entry.clusterResourceSetName).toBe(set);
  return `${reached === undefined ? "unsaid" : reached ? "reached" : "not reached"}, ${entry === undefined ? "none" : "entry"}`;
}

describe("what a ClusterResourceSet is to a Cluster (SPEC-0014, P5)", () => {
  it.each<[(typeof ADD_ON_SETS)[number], string, string, string]>([
    ["complete", "reached, entry", "reached, entry", "not reached, none"],
    ["missing", "reached, entry", "reached, entry", "not reached, none"],
    ["apply-failed", "reached, entry", "reached, entry", "not reached, none"],
    ["unreadable", "reached, entry", "reached, entry", "not reached, none"],
    ["wrong-type", "reached, none", "not reached, none", "not reached, none"],
    ["read-failed", "reached, none", "not reached, none", "not reached, none"],
    ["unreachable", "not reached, none", "reached, entry", "not reached, none"],
    ["left-behind", "not reached, none", "not reached, none", "not reached, none"],
    ["stale", "reached, entry", "not reached, none", "not reached, entry"],
    ["no-selector", "not reached, none", "not reached, none", "not reached, none"],
    ["paused", "reached, none", "not reached, none", "not reached, none"],
    ["reconcile", "reached, entry", "reached, entry", "not reached, none"],
    ["deleting", "reached, entry", "not reached, none", "not reached, none"],
  ])("%s", (set, ...words) => {
    expect(
      [ADD_ON_CLUSTERS.a, ADD_ON_CLUSTERS.b, ADD_ON_CLUSTERS.c].map((cluster) =>
        wordsOf(set, clusterOf(cluster), bindingOf(cluster)),
      ),
    ).toEqual(words);
  });

  it("has a row of the table for each ClusterResourceSet", () => {
    expect(
      objects.filter((object) => object.kind === "ClusterResourceSet").map(({ metadata }) => metadata.name),
    ).toEqual([...ADD_ON_SETS]);
    expect(ADD_ON_SETS).toHaveLength(13);
  });

  it("does not reach a Cluster that is deleting, whose binding keeps its entry", () => {
    const deleting = withMetadata(clusterOf(ADD_ON_CLUSTERS.a), { deletionTimestamp: "2025-12-31T23:59:50Z" });

    expect(wordsOf("complete", deleting, bindingOf(ADD_ON_CLUSTERS.a))).toBe("not reached, entry");
  });

  it("does not reach a Cluster of another namespace that its selector matches", () => {
    const elsewhere = withMetadata(clusterOf(ADD_ON_CLUSTERS.a), { namespace: "another-namespace" });

    expect(wordsOf("complete", elsewhere, undefined)).toBe("not reached, none");
  });

  it("says nothing of whether it reaches a Cluster known by its name alone, and gives its entry", () => {
    expect(wordsOf("complete", ADD_ON_CLUSTERS.a, bindingOf(ADD_ON_CLUSTERS.a))).toBe("unsaid, entry");
    expect(wordsOf("stale", ADD_ON_CLUSTERS.b, bindingOf(ADD_ON_CLUSTERS.b))).toBe("unsaid, none");
  });

  it("gives no entry with no binding, nor with one that cannot be read", () => {
    const broken = { ...bindingOf(ADD_ON_CLUSTERS.a), spec: { clusterName: ADD_ON_CLUSTERS.a, bindings: "complete" } };

    expect(wordsOf("complete", clusterOf(ADD_ON_CLUSTERS.a), undefined)).toBe("reached, none");
    expect(wordsOf("complete", clusterOf(ADD_ON_CLUSTERS.a), broken)).toBe("reached, none");
  });

  it("gives no entry for a ClusterResourceSet with no name, not even one whose name is missing too", () => {
    const binding = { ...bindingOf(ADD_ON_CLUSTERS.a), spec: { bindings: [{ resources: [] }] } };

    expect(reachOf({ metadata: {}, spec: {} } as KubeObjectData, ADD_ON_CLUSTERS.a, binding)).toEqual({
      reached: undefined,
      entry: undefined,
    });
  });
});

describe("the bindings of a ClusterResourceSet, as the status model takes them (SPEC-0014, P6)", () => {
  const names = Object.values(ADD_ON_CLUSTERS);
  const bindings = names.map(bindingOf);
  const clusters = names.map(clusterOf);

  it("have each its Cluster and whether the ClusterResourceSet reaches it", () => {
    expect(bindingInputsOf(setOf("stale"), bindings, clusters, true)).toEqual([
      { binding: bindings[0], cluster: clusters[0], reached: true },
      { binding: bindings[1], cluster: clusters[1], reached: false },
      { binding: bindings[2], cluster: clusters[2], reached: false },
    ]);
  });

  it("say that a Cluster that is gone is not reached when the Clusters were read, and nothing when they were not", () => {
    const gone = clusters.slice(1);
    const [read] = bindingInputsOf(setOf("complete"), bindings, gone, true);
    const [unread] = bindingInputsOf(setOf("complete"), bindings, gone, false);

    expect(read).toEqual({ binding: bindings[0], reached: false });
    expect(Object.keys(unread)).toEqual(["binding"]);
    // A Cluster that is there is judged by what it holds, whatever the read says of the others.
    expect(bindingInputsOf(setOf("complete"), bindings, gone, false)[1].reached).toBe(true);
  });

  it("are those of its namespace, with the Clusters of its namespace", () => {
    const elsewhere = { namespace: "another-namespace" };
    const inputs = bindingInputsOf(
      setOf("complete"),
      [withMetadata(bindings[1], elsewhere), bindings[0]],
      [withMetadata(clusters[0], elsewhere)],
      true,
    );

    expect(bindings[0].metadata.namespace).toBe(ADD_ON_NAMESPACE);
    expect(inputs).toEqual([{ binding: bindings[0], reached: false }]);
  });
});

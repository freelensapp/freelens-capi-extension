// Which Clusters a ClusterResourceSet reaches (SPEC-0014, P5; "Tests", "Unit"): `reachOf` for every ClusterResourceSet
// of `add-on-states` on each of its three Clusters, by a table written by hand; a Cluster that is deleting, one of
// another namespace, and one known by its name alone; and the bindings as the status model takes them, with a Cluster
// that is gone when the Clusters were read and when they were not (P6). And the Clusters that a set is of (P5), from
// what was read of the Clusters and of the bindings.

import { describe, expect, it } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { bindingInputsOf, boundClusterOf, clustersOfSet, isSetOf, reachOf } from "./add-on-reach";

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

describe("whether a ClusterResourceSet is of a Cluster (SPEC-0014, P3, P5)", () => {
  const isOf = (set: string, cluster: KubeObjectData | string, bound: string) =>
    isSetOf(setOf(set), cluster, bindingOf(bound));

  it("holds for one that reaches it now, and for one that its binding names", () => {
    const { a, b, c } = ADD_ON_CLUSTERS;

    // It selects the Cluster, whose binding has no entry for it; its entry alone; neither.
    expect(isOf("paused", clusterOf(a), a)).toBe(true);
    expect(isOf("stale", clusterOf(c), c)).toBe(true);
    expect(isOf("stale", clusterOf(b), b)).toBe(false);
  });

  it("rests on the binding alone for a Cluster known by its name", () => {
    const { a } = ADD_ON_CLUSTERS;

    expect(isOf("complete", a, a)).toBe(true);
    expect(isOf("paused", a, a)).toBe(false);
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

describe("the Clusters that a ClusterResourceSet is of (SPEC-0014, P5)", () => {
  const { a, b, c } = ADD_ON_CLUSTERS;
  const names = [a, b, c];
  const bindings = names.map(bindingOf);
  const clusters = names.map(clusterOf);

  // Each Cluster by its name, whether it is there, whether it is reached, and the states that its binding records.
  function wordsIn(
    set: KubeObjectData,
    {
      given = clusters,
      bound = bindings,
      read = true,
    }: Partial<Record<"given", ClusterObject[]>> & {
      bound?: ClusterResourceSetBindingObject[];
      read?: boolean;
    } = {},
  ) {
    return clustersOfSet(set, given, bound, read).map(({ name, object, reached, recorded }) => {
      if (object !== undefined) expect(object.metadata.name).toBe(name);
      return [
        name,
        object === undefined ? "no object" : "object",
        reached,
        recorded?.resources.map((resource) => resource.state),
      ];
    });
  }

  it("are those that it reaches with what their binding records, one with no entry too", () => {
    expect(wordsIn(setOf("missing"))).toEqual([
      [a, "object", true, ["applied", "missing"]],
      [b, "object", true, ["applied", "missing"]],
    ]);
    expect(wordsIn(setOf("paused"))).toEqual([[a, "object", true, undefined]]);
    expect(wordsIn(setOf("complete"), { bound: [] })).toEqual([
      [a, "object", true, undefined],
      [b, "object", true, undefined],
    ]);
  });

  it("are, after them, one that it no longer selects and whose binding holds an entry", () => {
    expect(wordsIn(setOf("stale"))).toEqual([
      [a, "object", true, ["applied"]],
      [c, "object", false, ["missing", "no longer named"]],
    ]);
  });

  it("are, not reached, one that is deleting and one that is gone, while their bindings hold an entry", () => {
    const deleting = withMetadata(clusters[0], { deletionTimestamp: "2025-12-31T23:59:50Z" });

    expect(wordsIn(setOf("complete"), { given: [deleting, clusters[1]] })).toEqual([
      [b, "object", true, ["applied", "applied"]],
      [a, "object", false, ["applied", "applied"]],
    ]);
    expect(wordsIn(setOf("complete"), { given: [clusters[1]] })).toEqual([
      [b, "object", true, ["applied", "applied"]],
      [a, "no object", false, ["applied", "applied"]],
    ]);
    // With no entry, a Cluster that is deleting is none of its Clusters.
    expect(wordsIn(setOf("paused"), { given: [deleting] })).toEqual([]);
  });

  it("are none of another namespace, neither by a Cluster nor by a binding", () => {
    const elsewhere = { namespace: "another-namespace" };

    expect(
      wordsIn(setOf("complete"), {
        given: [withMetadata(clusters[0], elsewhere)],
        bound: [withMetadata(bindings[1], elsewhere)],
      }),
    ).toEqual([]);
  });

  it("are, with the Clusters not read, those that a binding names, of which it is not said whether it reaches them", () => {
    expect(wordsIn(setOf("stale"), { given: [], read: false })).toEqual([
      [a, "no object", undefined, ["applied"]],
      [c, "no object", undefined, ["missing", "no longer named"]],
    ]);
    expect(wordsIn(setOf("paused"), { given: [], read: false })).toEqual([]);
  });

  it("are none for an empty selector and no entry", () => {
    expect(wordsIn(setOf("no-selector"))).toEqual([]);
  });

  it("come by name in each of the two groups, whatever the order of the objects", () => {
    // A copy of the Cluster and of the binding of a, by the names given: reached with its labels, not reached with none.
    const copies = (["y", "x", "w", "v"] as const).map((name) => ({
      cluster: withMetadata(clusters[0], { name, ...(name === "x" || name === "v" ? { labels: {} } : {}) }),
      binding: { ...bindings[0], spec: { ...bindings[0].spec, clusterName: name } },
    }));

    expect(
      wordsIn(setOf("complete"), {
        given: copies.map(({ cluster }) => cluster),
        bound: copies.map(({ binding }) => binding),
      }).map(([name, , reached]) => [name, reached]),
    ).toEqual([
      ["w", true],
      ["y", true],
      ["v", false],
      ["x", false],
    ]);
  });

  it("are found by spec.clusterName of the binding, not by its own name", () => {
    const renamed = withMetadata(bindings[0], { name: "a-binding" });

    expect(boundClusterOf(renamed)).toBe(a);
    expect(wordsIn(setOf("deleting"), { bound: [renamed] })).toEqual([[a, "object", true, ["applied"]]]);
  });

  it("keep what the others record when one binding cannot be read", () => {
    const entry = { clusterResourceSetName: "complete", resources: "none" };
    const broken = { ...bindings[0], spec: { clusterName: a, bindings: [entry] } };

    expect(
      wordsIn(setOf("complete"), { bound: [broken as unknown as ClusterResourceSetBindingObject, bindings[1]] }),
    ).toEqual([
      [a, "object", true, undefined],
      [b, "object", true, ["applied", "applied"]],
    ]);
  });

  it("say of an entry that cannot be read that it cannot, and not of a Cluster with none", () => {
    const entry = { clusterResourceSetName: "complete", resources: "none" };
    const broken = { ...bindings[0], spec: { clusterName: a, bindings: [entry] } };
    const unreadableIn = (bound: readonly unknown[]) =>
      clustersOfSet(setOf("complete"), clusters, bound as ClusterResourceSetBindingObject[], true).map(
        ({ name, unreadable }) => [name, unreadable],
      );

    expect(unreadableIn([broken])).toEqual([
      [a, true],
      [b, false],
    ]);
    expect(unreadableIn(bindings)).toEqual([
      [a, false],
      [b, false],
    ]);
  });
});

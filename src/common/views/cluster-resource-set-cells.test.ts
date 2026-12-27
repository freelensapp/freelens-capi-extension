/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cases of SPEC-0014, "Tests", for the cells of the list of the ClusterResourceSets (P2, P5, P6): every set of
// `add-on-states` by its name, each column with its missing value and its sort, the order of the cases of the Status,
// the search, and that no text holds the hash of an entry or the message of the deprecated condition.

import { describe, expect, it } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { CAPTURE } from "../../../test/fixture-sets";
import { providersOf, READ_NO_DEPLOYMENT, source } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { lastFailureOf, rowCells } from "./cluster-resource-set-cells";
import { clusterResourceSetRowOf, indexContext, StatusMemo } from "./context";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { ClusterResourceSetRowCells } from "./cluster-resource-set-cells";
import type { ContextObjects } from "./context";

type Writable = { kind: string; metadata: any; spec?: any; status?: any };

const CLUSTER = "cluster.x-k8s.io/Cluster";
const BINDING = "addons.cluster.x-k8s.io/ClusterResourceSetBinding";
const REFUSED = [{ refused: true, message: "forbidden" }];
const { a, b, c } = ADD_ON_CLUSTERS;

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

function find(objects: readonly Writable[], kind: string, name: string): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`no ${kind} ${name}`);
  return found;
}

// The cells of a set by its name, over the objects of the state as the case changes them.
function cellsOf(
  name: string,
  { change = () => {}, options = {} }: { change?: (objects: Writable[]) => void; options?: TreeSourceOptions } = {},
): ClusterResourceSetRowCells {
  const objects = addOnObjects() as unknown as Writable[];

  change(objects);

  const index = indexContext(pageObjects(objects as unknown as KubeObjectData[], options));
  const set = index.objects.addOns?.sets.items.find((each) => each.metadata.name === name);

  if (set === undefined) throw new Error(`no ClusterResourceSet ${name}`);
  return rowCells(clusterResourceSetRowOf(index, set, CAPTURE, new StatusMemo()));
}

// The cells of a set with a change of its own object.
function changed(name: string, change: (set: Writable) => void, options?: TreeSourceOptions) {
  return cellsOf(name, { change: (objects) => change(find(objects, "ClusterResourceSet", name)), options });
}

const texts = (lines: ClusterResourceSetRowCells["status"]["lines"]) => lines.map(({ text }) => text);

// More Clusters that the label of both selects, with no binding.
function moreClusters(count: number) {
  return (objects: Writable[]) => {
    const cluster = find(objects, "Cluster", a);

    for (let at = 1; at <= count; at++) {
      objects.push({ ...cluster, metadata: { ...cluster.metadata, name: `add-on-more-${at}` } });
    }
  };
}

describe("the cells of each set of add-on-states (SPEC-0014, P2)", () => {
  const EXPECTED: Readonly<Record<(typeof ADD_ON_SETS)[number], readonly [string, string, string | undefined]>> = {
    complete: ["2 of 2", "Applied", "Healthy"],
    missing: ["0 of 2", "A resource missing", "Degraded"],
    "apply-failed": ["1 of 2", "A resource could not be applied to a workload cluster", "Unhealthy"],
    unreadable: ["0 of 2", "A resource not applied", "Unknown"],
    "wrong-type": ["0 of 1", "A Secret is not of the type addons.cluster.x-k8s.io/resource-set", "Unhealthy"],
    "read-failed": ["0 of 1", "A resource could not be read", "Unhealthy"],
    unreachable: ["0 of 1", "A workload cluster could not be reached", "Unhealthy"],
    "left-behind": ["0", "It reaches no Cluster", "Unhealthy"],
    stale: ["1 of 1", "Applied", "Healthy"],
    "no-selector": ["0", "It reaches no Cluster", "Unknown"],
    paused: ["0 of 1", "N/A", "Unknown"],
    reconcile: ["2 of 2", "Applied", "Healthy"],
    deleting: ["1 of 1", "Applied", undefined],
  };

  it.each(ADD_ON_SETS)("%s", (name) => {
    const { clusters, status, condition, pending } = cellsOf(name);

    expect([clusters.text, status.text, condition.mark?.word]).toEqual(EXPECTED[name]);
    expect(clusters.state).toBe("counted");
    expect(pending).toBe(false);
  });

  it.each(ADD_ON_SETS)("%s shows neither a hash nor the message of its deprecated condition", (name) => {
    const text = JSON.stringify(cellsOf(name));
    const held = JSON.stringify(addOnObjects());

    expect(held).toContain("never-shown-");
    expect(held).toContain("sha256:");
    expect(text).not.toContain("never-shown");
    expect(text).not.toContain("sha256");
  });
});

describe("the Clusters column (P2)", () => {
  it("has no tooltip with every Cluster complete, and sorts as none left", () => {
    expect(cellsOf("complete").clusters).toEqual({ state: "counted", text: "2 of 2", tooltip: [], sort: 0 });
    expect(Object.is(cellsOf("complete").clusters.sort, 0)).toBe(true);
  });

  it("names the Clusters that are not complete, and sorts by their number, the highest first", () => {
    expect(cellsOf("missing").clusters).toMatchObject({
      tooltip: ["Not every resource applied: add-on-a and add-on-b"],
      sort: -2,
    });
    expect(cellsOf("apply-failed").clusters).toMatchObject({
      tooltip: ["Not every resource applied: add-on-b"],
      sort: -1,
    });
  });

  it("names the first three by name, then how many more", () => {
    expect(cellsOf("complete", { change: moreClusters(3) }).clusters).toMatchObject({
      text: "2 of 5",
      tooltip: ["Not every resource applied: add-on-more-1, add-on-more-2 and add-on-more-3"],
    });
    expect(cellsOf("complete", { change: moreClusters(5) }).clusters).toMatchObject({
      text: "2 of 7",
      tooltip: ["Not every resource applied: add-on-more-1, add-on-more-2, add-on-more-3 and 2 more"],
    });
  });

  it("counts apart the Clusters that it no longer reaches, one or more", () => {
    expect(cellsOf("stale").clusters.tooltip).toEqual(["It no longer reaches 1 Cluster"]);
    expect(
      cellsOf("complete", {
        change: (objects) => {
          for (const name of [a, b]) find(objects, "Cluster", name).metadata.labels = {};
        },
      }).clusters,
    ).toEqual({
      state: "counted",
      text: "0",
      tooltip: ["It reaches no Cluster", "It no longer reaches 2 Clusters"],
      sort: 0,
    });
  });

  it("is 0 with why for a set that reaches none", () => {
    expect(cellsOf("no-selector").clusters).toEqual({
      state: "counted",
      text: "0",
      tooltip: ["It reaches no Cluster"],
      sort: 0,
    });
  });

  it("counts a Cluster as complete when what is missing is a resource that the set no longer names", () => {
    expect(changed("complete", (set) => set.spec.resources.pop()).clusters.text).toBe("2 of 2");
  });

  it("counts no Cluster as complete when the resources of the set cannot be read", () => {
    const broken = changed("complete", (set) => {
      set.spec.resources = "network-manifests";
    });

    expect(broken.clusters.text).toBe("0 of 2");
  });

  it.each([[CLUSTER], [BINDING]])("shows the spinner while %s loads, after the others", (kind) => {
    // The other kind refused, which does not hide that one still loads.
    const other = kind === CLUSTER ? BINDING : CLUSTER;

    for (const options of [{ pending: [kind] }, { pending: [kind], failures: { [other]: REFUSED } }]) {
      expect(cellsOf("complete", { options }).clusters).toEqual({
        state: "pending",
        text: "",
        tooltip: [],
        sort: Number.POSITIVE_INFINITY,
      });
    }
  });

  it("is N/A with the permission of each kind that was refused, after the others", () => {
    const clusters = ["Not read.", "Reading them takes get, list and watch on clusters of cluster.x-k8s.io."];
    const bindings = [
      "Not read.",
      "Reading them takes get, list and watch on clusterresourcesetbindings of addons.cluster.x-k8s.io.",
    ];
    const cell = (...kinds: string[]) =>
      cellsOf("complete", { options: { failures: Object.fromEntries(kinds.map((kind) => [kind, REFUSED])) } }).clusters;
    const none = { state: "not-read", text: "N/A", sort: Number.POSITIVE_INFINITY };

    expect(cell(CLUSTER)).toEqual({ ...none, tooltip: clusters });
    expect(cell(BINDING)).toEqual({ ...none, tooltip: bindings });
    expect(cell(CLUSTER, BINDING)).toEqual({ ...none, tooltip: [...clusters, ...bindings] });
  });

  it("is N/A with why for a kind that the cluster does not serve", () => {
    expect(cellsOf("complete", { options: { notServed: [BINDING] } }).clusters.tooltip).toEqual([
      "This cluster serves no ClusterResourceSetBinding at addons.cluster.x-k8s.io/v1beta2.",
    ]);
  });
});

describe("the Resources column (P2)", () => {
  it("is their number, with the kind and the name of each", () => {
    expect(cellsOf("complete").resources).toEqual({
      text: "2",
      tooltip: ["ConfigMap network-manifests and Secret registry-manifests"],
      sort: 2,
    });
  });

  it("names the first three, then how many more", () => {
    const cells = changed("complete", (set) => {
      set.spec.resources = ["a", "b", "c", "d", "e"].map((name) => ({ kind: "ConfigMap", name }));
    });

    expect(cells.resources).toEqual({
      text: "5",
      tooltip: ["ConfigMap a, ConfigMap b, ConfigMap c and 2 more"],
      sort: 5,
    });
  });

  it("is 0 with why for a set that names none", () => {
    const cells = changed("complete", (set) => {
      set.spec.resources = [];
    });

    expect(cells.resources).toEqual({ text: "0", tooltip: ["It names no resource"], sort: 0 });
  });
});

describe("the Strategy column (P2)", () => {
  it.each([
    ["complete", "ApplyOnce"],
    ["reconcile", "Reconcile"],
  ])("of %s is %s", (name, strategy) => {
    expect(cellsOf(name).strategy).toEqual({ text: strategy, tooltip: undefined, sort: strategy });
  });

  it.each([[undefined], [null], [""]])("is N/A, not set, for %j, after the others", (strategy) => {
    const cells = changed("complete", (set) => {
      set.spec.strategy = strategy;
    });

    expect(cells.strategy).toEqual({ text: "N/A", tooltip: "not set", sort: "\uffff" });
  });

  it.each([["Recreate"], [7]])("is N/A, another value, for %j, which no cell echoes", (strategy) => {
    const cells = changed("complete", (set) => {
      set.spec.strategy = strategy;
    });

    expect(cells.strategy).toEqual({ text: "N/A", tooltip: "another value", sort: "\uffff" });
    expect(JSON.stringify(cells)).not.toContain("Recreate");
    expect(cells.search).not.toContain("N/A");
  });
});

describe("the columns of state (P2)", () => {
  it("are those of the model: Idle and Healthy, Paused, and N/A for the health of a set that is deleting", () => {
    expect(cellsOf("complete").activity.marks.map(({ word }) => word)).toEqual(["Idle"]);
    expect(cellsOf("paused").activity.marks.map(({ word }) => word)).toEqual(["Paused"]);

    const deleting = cellsOf("deleting");

    expect(deleting.activity.marks[0]?.word).toBe("Deleting");
    expect([deleting.condition.mark, deleting.condition.none]).toEqual([undefined, "deleting"]);
  });
});

describe("the Status column, the first case that holds (P2)", () => {
  const INTERNAL_ERROR = ["ResourcesApplied: False, InternalError", "Please check controller logs for errors"];

  it("is, first, that it reaches no Cluster, over its last failure, with the condition whole in the tooltip", () => {
    const { status } = cellsOf("left-behind");

    expect(status).toMatchObject({ reported: true, none: false, sort: "It reaches no Cluster" });
    expect(texts(status.lines)).toEqual(["It reaches no Cluster", ...INTERNAL_ERROR]);
    // With no condition, the words alone.
    expect(texts(cellsOf("no-selector").status.lines)).toEqual(["It reaches no Cluster"]);
  });

  it.each([[CLUSTER], [BINDING]])("does not say so while %s is not read: its last failure then", (kind) => {
    const { status } = cellsOf("left-behind", { options: { failures: { [kind]: REFUSED } } });

    expect(status.text).toBe("A workload cluster could not be reached");
  });

  it.each([
    ["ClusterMatchFailed", "The Clusters that it selects could not be listed"],
    ["RetrievingResourceFailed", "A resource could not be read"],
    ["WrongSecretType", "A Secret is not of the type addons.cluster.x-k8s.io/resource-set"],
    ["RemoteClusterClientFailed", "A workload cluster could not be reached"],
    ["ApplyFailed", "A resource could not be applied to a workload cluster"],
  ])("is, second, the last failure %s, over the issues of its health", (reason, words) => {
    const { status } = changed("apply-failed", (set) => {
      set.status.deprecated.v1beta1.conditions[0].reason = reason;
    });

    expect(status).toMatchObject({ text: words, sort: words, reported: true });
    expect(texts(status.lines)).toEqual([
      words,
      "ResourcesApplied: False, NotApplied",
      "Failed to apply ClusterResourceSet resources to Cluster",
    ]);
  });

  it("is, third, the first issue of its health, for a reason that has no words too", () => {
    expect(texts(cellsOf("missing").status.lines)).toEqual(["A resource missing", "ResourcesApplied: True, Applied"]);
    expect(
      changed("apply-failed", (set) => {
        set.status.deprecated.v1beta1.conditions[0].reason = "Another";
      }).status.text,
    ).toBe("A resource not applied");
  });

  it("is, fourth, the headline of ResourcesApplied, or its reason", () => {
    expect(cellsOf("complete").status).toEqual({
      text: "Applied",
      lines: [],
      reported: true,
      none: false,
      sort: "Applied",
    });

    const { status } = changed("read-failed", (set) => {
      set.status.deprecated = undefined;
    });

    // Its one Cluster has no entry, so that its health has no issue.
    expect([status.text, texts(status.lines)]).toEqual([INTERNAL_ERROR[1], [INTERNAL_ERROR[1]]]);
  });

  it("is N/A with the note of the model for a set that applied to no Cluster, after the others", () => {
    expect(cellsOf("paused").status).toEqual({
      text: "N/A",
      lines: [{ indentation: 0, text: "This ClusterResourceSet applied to no Cluster." }],
      reported: false,
      none: true,
      sort: "\uffff",
    });
  });

  it("is N/A, not written yet, when the model cannot say so, and the status of a condition with nothing else", () => {
    const unread = cellsOf("paused", { options: { failures: { [BINDING]: REFUSED } } }).status;
    const bare = changed("complete", (set) => {
      set.status.conditions[0] = { ...set.status.conditions[0], reason: "", message: "" };
    }).status;

    expect([unread.text, texts(unread.lines), unread.none]).toEqual(["N/A", ["not written yet"], true]);
    expect([bare.text, texts(bare.lines), bare.none]).toEqual(["N/A", ["ResourcesApplied: True"], true]);
  });
});

describe("the search (P2)", () => {
  it("matches the Clusters of the set, its resources, its strategy and the words of the state", () => {
    expect(cellsOf("missing").search).toEqual([
      a,
      b,
      "network-manifests",
      "storage-manifests",
      "ApplyOnce",
      "Degraded",
      "Idle",
      "A resource missing",
    ]);
    // A Cluster that it no longer reaches too.
    expect(cellsOf("stale").search).toContain(c);
  });

  it("matches no N/A, and no word of a state that still loads", () => {
    expect(cellsOf("paused").search).not.toContain("N/A");

    const loading = cellsOf("missing", {
      options: { providers: providersOf(source("deployments", [], { state: "pending" })) },
    });

    expect(loading.pending).toBe(true);
    expect(loading.search).toEqual([a, b, "network-manifests", "storage-manifests", "ApplyOnce"]);
  });
});

describe("the last failure of a set (SPEC-0014, P6)", () => {
  const DEPRECATED = { code: "deprecated-reason", type: "ResourcesApplied", reason: "ApplyFailed" } as const;
  const TIME = { state: "accepted", text: "2025-12-31T23:00:00Z", instant: Date.UTC(2025, 11, 31, 23) } as const;
  const failureOf = (note: object) =>
    lastFailureOf({ notes: [note] } as unknown as Parameters<typeof lastFailureOf>[0]);

  it("is the note of the model, with its words and since when", () => {
    expect(failureOf({ ...DEPRECATED, time: TIME })).toEqual({
      reason: "ApplyFailed",
      words: "A resource could not be applied to a workload cluster",
      since: { state: "written", text: TIME.text },
    });
  });

  it("is none with no note, for another condition and for a reason that has no words", () => {
    expect(lastFailureOf({ notes: [] })).toBeUndefined();
    expect(failureOf({ ...DEPRECATED, type: "Ready", time: TIME })).toBeUndefined();
    expect(failureOf({ ...DEPRECATED, reason: "MachineCreationFailed", time: TIME })).toBeUndefined();
  });
});

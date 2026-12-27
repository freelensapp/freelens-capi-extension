/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a ClusterResourceSet as data (SPEC-0014, "The details of a ClusterResourceSet", P5 to P8; "Tests",
// "Unit"): every set of `add-on-states` with the rows of its Clusters and the lines of its resources, the folded ones,
// the Clusters that it does not select, each reason why a Cluster has nothing recorded, the two kinds held back, and
// that no text holds the hash of an entry or the message of the deprecated condition.

import { describe, expect, it } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { CAPTURE } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { clusterResourceSetDetailsOf } from "./cluster-resource-set-details";
import { clusterResourceSetRowOf, indexContext, StatusMemo } from "./context";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { Time } from "./cluster-cells";
import type { ClusterResourceSetDetails, SetClusterRow } from "./cluster-resource-set-details";

type Writable = { kind: string; metadata: any; spec?: any; status?: any };

const CLUSTER = "cluster.x-k8s.io/Cluster";
const BINDING = "addons.cluster.x-k8s.io/ClusterResourceSetBinding";
const REFUSED = [{ refused: true, message: "forbidden" }];
const { a, b, c } = ADD_ON_CLUSTERS;

interface Case {
  readonly change?: (objects: Writable[]) => void;
  readonly options?: TreeSourceOptions;
  readonly inTree?: boolean;
}

function find(objects: readonly Writable[], kind: string, name: string): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`no ${kind} ${name}`);
  return found;
}

// The details of a set by its name, over the objects of the state as the case changes them.
function detailsOf(name: string, { change = () => {}, options = {}, inTree = false }: Case = {}) {
  const objects = addOnObjects() as unknown as Writable[];

  change(objects);

  const { clusters, objects: read } = treeSourceOf(objects as unknown as KubeObjectData[], {
    cluster: { namespace: ADD_ON_NAMESPACE, name: a },
    providers: READ_NO_DEPLOYMENT,
    ...options,
  });
  const { tree, ...others } = read;

  if (tree === undefined) throw new Error("no kinds of the add-ons");

  const sets = tree.clusterResourceSets;
  const index = indexContext({ ...others, clusters, addOns: { sets, bindings: tree.clusterResourceSetBindings } });
  const set = sets.items.find((each) => each.metadata.name === name);

  if (set === undefined) throw new Error(`no ClusterResourceSet ${name}`);
  return clusterResourceSetDetailsOf(clusterResourceSetRowOf(index, set, CAPTURE, new StatusMemo()), {
    clustersOfNamespace: index.addOns?.clusters.get(ADD_ON_NAMESPACE) ?? [],
    inTree,
  });
}

// The details of a set with a change of its own object.
function changed(name: string, change: (set: Writable) => void, more: Case = {}) {
  return detailsOf(name, { ...more, change: (objects) => change(find(objects, "ClusterResourceSet", name)) });
}

const selectorOf = (clusterSelector: unknown) =>
  changed("complete", (set) => {
    set.spec.clusterSelector = clusterSelector;
  }).selection.selector;

// How many seconds before the capture an instant is, as the objects write their times.
const secondsAgo = (since: Time | undefined) =>
  since?.state === "written" ? (CAPTURE - Date.parse(since.text)) / 1000 : since?.state;

// A row in a line: its name, Reached, Applied, the last try, and its resources with their words and their seconds.
function wordsOf({ name, reached, applied, lastTry, resources }: SetClusterRow) {
  return [
    name,
    reached.text,
    applied.text,
    secondsAgo(lastTry),
    resources.map(({ kind, name: resource, text, since }) => {
      const seconds = secondsAgo(since);

      return `${kind} ${resource}: ${text}${seconds === undefined ? "" : ` ${seconds}`}`;
    }),
  ];
}

const rowsOf = ({ clusters }: ClusterResourceSetDetails) => clusters.rows.map(wordsOf);

function only(details: ClusterResourceSetDetails): SetClusterRow {
  expect(details.clusters.rows).toHaveLength(1);
  return details.clusters.rows[0];
}

// Copies of the first Cluster and of its binding, which the label of both selects too, named by their number.
function moreClusters(count: number, { bound = true, labels }: { bound?: boolean; labels?: object } = {}) {
  return (objects: Writable[]) => {
    const cluster = find(objects, "Cluster", a);
    const binding = find(objects, "ClusterResourceSetBinding", a);

    for (let at = 1; at <= count; at++) {
      const name = `add-on-more-${at}`;

      objects.push({
        ...cluster,
        metadata: { ...cluster.metadata, name, ...(labels === undefined ? {} : { labels }) },
      });
      if (bound) {
        objects.push({
          ...binding,
          metadata: { ...binding.metadata, name },
          spec: { ...binding.spec, clusterName: name },
        });
      }
    }
  };
}

const deletes = (kind: string, name: string) => (objects: Writable[]) => {
  find(objects, kind, name).metadata.deletionTimestamp = "2026-01-01T00:00:00Z";
};

const removes = (kind: string, name: string) => (objects: Writable[]) => {
  objects.splice(objects.indexOf(find(objects, kind, name)), 1);
};

describe("the Clusters of each set of add-on-states (SPEC-0014, P5)", () => {
  const NETWORK = "ConfigMap network-manifests";
  const STORAGE = "ConfigMap storage-manifests";
  const REGISTRY = "Secret registry-manifests";
  const MISSING = "in no binding of this Cluster";
  const EXPECTED: Readonly<Record<(typeof ADD_ON_SETS)[number], readonly unknown[]>> = {
    complete: [
      [a, "Selected", "2 of 2", 1505, [`${NETWORK}: applied 1510`, `${REGISTRY}: applied 1505`]],
      [b, "Selected", "2 of 2", 1500, [`${NETWORK}: applied 1502`, `${REGISTRY}: applied 1500`]],
    ],
    missing: [
      [a, "Selected", "1 of 2", 1410, [`${NETWORK}: applied 1410`, `${STORAGE}: ${MISSING}`]],
      [b, "Selected", "1 of 2", 1400, [`${NETWORK}: applied 1400`, `${STORAGE}: ${MISSING}`]],
    ],
    // The one that is not complete comes first.
    "apply-failed": [
      [b, "Selected", "0 of 1", 90, [`${NETWORK}: not applied, last tried 90`]],
      [a, "Selected", "1 of 1", 1310, [`${NETWORK}: applied 1310`]],
    ],
    unreadable: [
      [a, "Selected", "0 of 1", 120, [`${STORAGE}: not applied, last tried 120`]],
      [b, "Selected", "0 of 1", 110, [`${STORAGE}: not applied, last tried 110`]],
    ],
    "wrong-type": [[a, "Selected", "Nothing recorded", undefined, []]],
    "read-failed": [[a, "Selected", "Nothing recorded", undefined, []]],
    // An entry with no resource: every one that the set names is in no binding.
    unreachable: [[b, "Selected", "0 of 1", undefined, [`${NETWORK}: ${MISSING}`]]],
    "left-behind": [],
    // The one that it no longer reaches comes before the complete one.
    stale: [
      [c, "No longer selected", "0 of 1", 1700, [`${NETWORK}: ${MISSING}`, `${STORAGE}: no longer named by the set`]],
      [a, "Selected", "1 of 1", 900, [`${NETWORK}: applied 900`]],
    ],
    "no-selector": [],
    paused: [[a, "Selected", "Nothing recorded", undefined, []]],
    reconcile: [
      [a, "Selected", "1 of 1", 810, [`${NETWORK}: applied 810`]],
      [b, "Selected", "1 of 1", 800, [`${NETWORK}: applied 800`]],
    ],
    deleting: [[a, "Selected", "1 of 1", 700, [`${NETWORK}: applied 700`]]],
  };

  it.each(ADD_ON_SETS)("%s", (name) => {
    const details = detailsOf(name);

    expect(rowsOf(details)).toEqual(EXPECTED[name]);
    expect(details.clusters.none).toBe(EXPECTED[name].length === 0 ? "It reaches no Cluster" : undefined);
    expect(details.clusters).toMatchObject({ pending: false, folded: [], unread: [] });
    expect(details.clusters.rows.every(({ read, why }) => read && why.length === 0)).toBe(true);
  });

  it.each(ADD_ON_SETS)("%s shows neither a hash nor the message of its deprecated condition", (name) => {
    const held = JSON.stringify(addOnObjects());

    expect(held).toContain("never-shown-");
    expect(held).toContain("sha256:");
    for (const inTree of [false, true]) {
      const text = JSON.stringify(detailsOf(name, { inTree }));

      expect(text).not.toContain("never-shown");
      expect(text).not.toContain("error of the add-on");
      expect(text).not.toContain("sha256");
      expect(text).not.toContain("0123456789abcdef");
    }
  });
});

describe("the row of a Cluster (P5)", () => {
  it("says what follows for one that the set no longer selects, and nothing for one that it selects", () => {
    const [left, reached] = detailsOf("stale").clusters.rows;

    expect(left.reachedRemark).toBe("Its binding keeps what was applied. Nothing removes it from the Cluster.");
    expect(reached.reachedRemark).toBeUndefined();
  });

  it("says that a Cluster is being deleted, which the set no longer reaches", () => {
    const { clusters } = detailsOf("complete", { change: deletes("Cluster", a) });

    expect(clusters.rows.map(({ name, reached, reachedRemark }) => [name, reached.text, reachedRemark])).toEqual([
      [a, "Being deleted", undefined],
      [b, "Selected", undefined],
    ]);
  });

  it("says that a Cluster of a binding is not found, with its name as text and why", () => {
    const { clusters } = detailsOf("complete", { change: removes("Cluster", a) });

    expect(clusters.rows[0]).toMatchObject({
      name: a,
      read: false,
      why: ["Not found"],
      reached: { text: "Not found" },
      applied: { text: "2 of 2" },
    });
  });

  it("says that an entry of a binding could not be read", () => {
    const { clusters } = detailsOf("complete", {
      change: (objects) => {
        find(objects, "ClusterResourceSetBinding", a).spec.bindings = [
          { clusterResourceSetName: "complete", resources: "none" },
        ];
      },
    });

    expect(clusters.rows[0]).toMatchObject({
      name: a,
      applied: { text: "N/A", tooltip: [] },
      appliedWhy: "Its entry in the binding could not be read.",
      lastTry: undefined,
      resources: [],
    });
    expect(clusters.rows[1].applied.text).toBe("2 of 2");
  });

  it("gives each resource not applied why, in its tooltip", () => {
    const tooltipsOf = (name: string) =>
      detailsOf(name).clusters.rows.map(({ resources }) => resources.map(({ tooltip }) => tooltip));

    expect(tooltipsOf("apply-failed")).toEqual([
      [["The apply failed. A part of its objects may be in the Cluster."]],
      [[]],
    ]);
    expect(tooltipsOf("unreadable")[0]).toEqual([
      ["Its content could not be read as Kubernetes objects. The project says so in the controller logs alone."],
    ]);
    expect(tooltipsOf("missing")[0]).toEqual([
      [],
      ["The project skips a resource that it does not find, and applies nothing to a Cluster that it cannot reach."],
    ]);
    // Of a Cluster that the set no longer reaches neither reason of the project is the one.
    expect(tooltipsOf("stale")[0]).toEqual([
      ["The ClusterResourceSet no longer reaches this Cluster, so nothing applies it."],
      ["Nothing removes it from the Cluster."],
    ]);
  });

  it("gives a missing resource, in a Cluster that the set reaches, why the set applies nothing, where the view knows it", () => {
    const missingIn = (change: (set: Writable) => void) =>
      changed("missing", change).clusters.rows[0].resources.map(({ tooltip }) => tooltip)[1];

    expect(
      missingIn((set) => {
        set.metadata.annotations = { "cluster.x-k8s.io/paused": "" };
      }),
    ).toEqual(["The ClusterResourceSet is paused: it applies nothing until it is resumed."]);
    expect(
      missingIn((set) => {
        set.metadata.deletionTimestamp = "2026-01-01T00:00:00Z";
      }),
    ).toEqual(["The ClusterResourceSet is being deleted: it applies nothing more."]);
    expect(
      missingIn((set) => {
        const status = addOnObjects().find(({ metadata }) => metadata.name === "wrong-type")?.status;

        set.status = structuredClone(status);
      }),
    ).toEqual(["A Secret is not of the type addons.cluster.x-k8s.io/resource-set"]);
  });

  it("gives a resource with no time its words with no age, one with a time that is not valid N/A, and the Cluster no last try", () => {
    const rowOf = (time: string | undefined) =>
      detailsOf("apply-failed", {
        change: (objects) => {
          for (const entry of find(objects, "ClusterResourceSetBinding", b).spec.bindings) {
            for (const resource of entry.resources ?? []) resource.lastAppliedTime = time;
          }
        },
      }).clusters.rows[0];

    expect(wordsOf(rowOf(undefined)).slice(2)).toEqual([
      "0 of 1",
      undefined,
      ["ConfigMap network-manifests: not applied"],
    ]);
    // The age of a time that is not valid is drawn as N/A.
    expect(wordsOf(rowOf("yesterday")).slice(2)).toEqual([
      "0 of 1",
      undefined,
      ["ConfigMap network-manifests: not applied, last tried unavailable"],
    ]);
  });
});

describe("why a Cluster that the set reaches has nothing recorded (P5)", () => {
  const whyOf = (details: ClusterResourceSetDetails) => only(details).appliedWhy;
  const withFailure = (reason: string) =>
    changed("wrong-type", (set) => {
      set.status.deprecated.v1beta1.conditions[0].reason = reason;
    });

  it("is the last failure, where it comes before the entry of a Cluster", () => {
    expect(whyOf(detailsOf("wrong-type"))).toBe("A Secret is not of the type addons.cluster.x-k8s.io/resource-set");
    expect(whyOf(detailsOf("read-failed"))).toBe("A resource could not be read");
    expect(whyOf(withFailure("ClusterMatchFailed"))).toBe("The Clusters that it selects could not be listed");
  });

  it("is not known for a failure that comes after the entry, which is of another Cluster, and with no failure", () => {
    const UNKNOWN =
      "The project has recorded nothing for this Cluster yet. If it stays so, the controller logs say why.";

    expect(whyOf(withFailure("ApplyFailed"))).toBe(UNKNOWN);
    expect(whyOf(withFailure("RemoteClusterClientFailed"))).toBe(UNKNOWN);
    expect(
      whyOf(
        changed("wrong-type", (set) => {
          set.status = undefined;
        }),
      ),
    ).toBe(UNKNOWN);
  });

  it("is the pause of the set, before its last failure", () => {
    const PAUSED = "The ClusterResourceSet is paused: it applies nothing until it is resumed.";

    expect(whyOf(detailsOf("paused"))).toBe(PAUSED);
    expect(
      whyOf(
        changed("wrong-type", (set) => {
          set.metadata.annotations = { "cluster.x-k8s.io/paused": "" };
        }),
      ),
    ).toBe(PAUSED);
  });

  it("is the deletion of the set, before its pause", () => {
    expect(
      whyOf(
        changed("paused", (set) => {
          set.metadata.deletionTimestamp = "2026-01-01T00:00:00Z";
        }),
      ),
    ).toBe("The ClusterResourceSet is being deleted: it applies nothing more.");
  });
});

describe("the complete Clusters (P5)", () => {
  it("stand in the table while they are five", () => {
    const { clusters } = detailsOf("complete", { change: moreClusters(3) });

    expect([clusters.rows.length, clusters.folded.length]).toEqual([5, 0]);
  });

  it("are folded, by name, when they are six, and the others are not", () => {
    const { clusters } = detailsOf("complete", { change: moreClusters(4) });

    expect(clusters.rows).toEqual([]);
    expect(clusters.none).toBeUndefined();
    expect(clusters.folded.map(({ name }) => name)).toEqual([
      a,
      b,
      "add-on-more-1",
      "add-on-more-2",
      "add-on-more-3",
      "add-on-more-4",
    ]);

    const failed = detailsOf("apply-failed", { change: moreClusters(5) }).clusters;

    expect(failed.rows.map(({ name }) => name)).toEqual([b]);
    expect(failed.folded).toHaveLength(6);
  });
});

describe("the Clusters of the namespace that the set does not select (P5)", () => {
  const lineOf = (name: string, more: Case = {}) => detailsOf(name, more).clusters.notSelected;

  it("are named, without those of the table", () => {
    expect(lineOf("complete")).toBe("Not selected in this namespace: add-on-c");
    expect(lineOf("wrong-type")).toBe("Not selected in this namespace: add-on-b and add-on-c");
    // Its third Cluster is in the table, since its binding holds an entry.
    expect(lineOf("stale")).toBe("Not selected in this namespace: add-on-b");
    expect(lineOf("no-selector")).toBe("Not selected in this namespace: add-on-a, add-on-b and add-on-c");
  });

  it("are three at most, and how many more", () => {
    expect(lineOf("no-selector", { change: moreClusters(1) })).toBe(
      "Not selected in this namespace: add-on-a, add-on-b, add-on-c and 1 more",
    );
  });

  it("have no line with none", () => {
    expect(lineOf("complete", { change: removes("Cluster", c) })).toBeUndefined();
  });

  it("hold no Cluster that is being deleted and that the selector selects, with nothing recorded", () => {
    expect(lineOf("paused", { change: deletes("Cluster", a) })).toBe(
      "Not selected in this namespace: add-on-b and add-on-c",
    );
    expect(lineOf("paused", { change: deletes("Cluster", b) })).toBe(
      "Not selected in this namespace: add-on-b and add-on-c",
    );
  });
});

describe("a kind that was not read (P5)", () => {
  it("leaves every Cluster with its reach and Applied not read, with why and the permission", () => {
    const { clusters, resources } = detailsOf("missing", { options: { failures: { [BINDING]: REFUSED } } });

    expect(clusters.rows.map(wordsOf)).toEqual([
      [a, "Selected", "not read", undefined, []],
      [b, "Selected", "not read", undefined, []],
    ]);
    expect(clusters.rows[0].applied.tooltip.join(" ")).toContain("clusterresourcesetbindings");
    expect(clusters.rows[0].appliedWhy).toBeUndefined();
    expect(clusters.unread.map(({ noun }) => noun)).toEqual(["ClusterResourceSetBindings"]);
    expect(clusters.unread[0].lines.join(" ")).toContain("clusterresourcesetbindings");
    expect(clusters.notSelected).toBe("Not selected in this namespace: add-on-c");
    expect(resources.map(({ appliedTo }) => appliedTo)).toEqual([undefined, undefined]);
  });

  it("leaves the Clusters that the bindings name, with a reach that is not known, and no line of those not selected", () => {
    const { clusters, resources } = detailsOf("missing", { options: { failures: { [CLUSTER]: REFUSED } } });

    expect(clusters.rows.map(({ name, read, reached, applied }) => [name, read, reached.text, applied.text])).toEqual([
      [a, false, "Not known", "1 of 2"],
      [b, false, "Not known", "1 of 2"],
    ]);
    expect(clusters.rows[0].why.join(" ")).toContain("clusters");
    expect(clusters.unread.map(({ noun }) => noun)).toEqual(["Clusters"]);
    expect(clusters.notSelected).toBeUndefined();
    expect(resources.map(({ appliedTo }) => appliedTo)).toEqual([undefined, undefined]);
  });

  it("does not let a set say that it reaches no Cluster", () => {
    for (const kind of [CLUSTER, BINDING]) {
      const { clusters } = detailsOf("no-selector", { options: { failures: { [kind]: REFUSED } } });

      expect(clusters.none, kind).toBeUndefined();
      expect(clusters.unread, kind).toHaveLength(1);
    }
  });

  it.each([CLUSTER, BINDING])("%s, while it loads, leaves the section with the spinner alone", (kind) => {
    const { clusters, resources } = detailsOf("missing", { options: { pending: [kind] } });

    expect(clusters).toEqual({
      pending: true,
      rows: [],
      folded: [],
      none: undefined,
      notSelected: undefined,
      unread: [],
    });
    expect(resources.map(({ name, appliedTo }) => [name, appliedTo])).toEqual([
      ["network-manifests", undefined],
      ["storage-manifests", undefined],
    ]);
  });
});

describe("Selection (P7)", () => {
  const FIXED =
    "The strategy and the selector of a ClusterResourceSet cannot be changed: another strategy takes another set.";

  it("shows the selector as text, that an empty one selects none, and one that is not valid", () => {
    expect(detailsOf("complete").selection.selector).toBe("test-environment.freelens.app/add-ons=true");
    expect(detailsOf("no-selector").selection.selector).toBe("None: it selects no Cluster");
    expect(selectorOf({ matchLabels: "none" })).toBe("Selector not valid");
  });

  it("shows the strategy with what it means, and that it cannot be changed", () => {
    expect(detailsOf("complete").selection.strategy).toEqual({
      text: "ApplyOnce",
      tooltip: ["An object that was already in the Cluster counts as applied.", FIXED],
      sentence: "a resource already applied is not applied again when it changes",
    });
    expect(detailsOf("reconcile").selection.strategy).toEqual({
      text: "Reconcile",
      tooltip: [FIXED],
      sentence: "a resource is applied again when its content changes",
    });
  });

  it("shows N/A with why for no strategy and for a word that the project does not have, which it does not repeat", () => {
    const strategyOf = (strategy: unknown) =>
      changed("complete", (set) => {
        set.spec.strategy = strategy;
      }).selection.strategy;

    for (const strategy of [undefined, "Sometimes"]) {
      const { text, tooltip, sentence } = strategyOf(strategy);

      expect([text, tooltip.length, sentence], String(strategy)).toEqual(["N/A", 1, undefined]);
      expect(tooltip[0]).not.toContain("Sometimes");
    }
  });
});

describe("Resources (P8)", () => {
  it("are the kinds and the names of the set, in its order, with the Clusters reached now that have them applied", () => {
    const resourcesOf = (name: string) =>
      detailsOf(name).resources.map((resource) => [resource.kind, resource.name, resource.appliedTo]);

    expect(resourcesOf("missing")).toEqual([
      ["ConfigMap", "network-manifests", "applied to 2 of 2 Clusters"],
      ["ConfigMap", "storage-manifests", "applied to 0 of 2 Clusters"],
    ]);
    expect(resourcesOf("apply-failed")).toEqual([["ConfigMap", "network-manifests", "applied to 1 of 2 Clusters"]]);
    // Of the Clusters that it reaches now, and in the singular for one.
    expect(resourcesOf("stale")).toEqual([["ConfigMap", "network-manifests", "applied to 1 of 1 Cluster"]]);
    // Reaching none, it has no count.
    expect(resourcesOf("no-selector")).toEqual([["ConfigMap", "network-manifests", undefined]]);
  });

  it("keep two of one name and of two kinds apart, and one that the set names twice", () => {
    const { resources } = changed("complete", (set) => {
      set.spec.resources = [
        { kind: "Secret", name: "network-manifests" },
        { kind: "ConfigMap", name: "network-manifests" },
        { kind: "ConfigMap", name: "network-manifests" },
      ];
    });

    expect(resources).toEqual([
      { kind: "Secret", name: "network-manifests", appliedTo: "applied to 0 of 2 Clusters" },
      { kind: "ConfigMap", name: "network-manifests", appliedTo: "applied to 2 of 2 Clusters" },
      { kind: "ConfigMap", name: "network-manifests", appliedTo: "applied to 2 of 2 Clusters" },
    ]);
  });
});

describe("the details in the tree (the details, 4, 5)", () => {
  it("leave out what counts the Clusters outside it", () => {
    const { clusters, resources, inTree } = detailsOf("missing", { inTree: true });

    expect(inTree).toBe(true);
    expect(clusters.notSelected).toBeUndefined();
    expect(resources.map(({ appliedTo }) => appliedTo)).toEqual([undefined, undefined]);
  });
});

describe("the other sections", () => {
  it("are the Status of the set and its conditions, of its row", () => {
    const { status, conditions } = detailsOf("missing");

    expect(status.health.mark?.word).toBe("Degraded");
    expect(conditions?.map(({ condition }) => condition.type)).toEqual(["ResourcesApplied", "Paused"]);
  });
});

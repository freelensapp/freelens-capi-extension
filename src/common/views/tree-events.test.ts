import { describe, expect, it } from "vitest";
import { TREE_CLUSTERS } from "../../../integration/__tests__/tree-expectations";
import { fixtureSetWithClass } from "../../../test/fixture-sets";
import { outlineText, treeSourceOf } from "../../../test/tree-sources";
import { buildTree, indexTree } from "./cluster-tree";
import { warningsByUid } from "./events";
import { eventsBelowOf, eventsCellOf, hasWarning, TREE_EVENT_WORDS } from "./tree-events";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { ClusterTree, ObjectNode, TreeNode } from "./cluster-tree";
import type { EventsCell, EventsRead } from "./tree-events";

// The cases of SPEC-0017, "Tests", "Unit", for the tree (P9, P10, P12): each row of the table of P10 on the trees of
// the fixtures, in each state of the read; the objects below, at each depth; and what the search takes. The objects of
// the fixtures have no `uid`, so each case gives them one of its own, from the kind and the name. The events are made
// up.

const HEALTHY = "freelens-capi-healthy";
const CONTROL_PLANE = `KubeadmControlPlane ${HEALTHY}-d2lgq`;
const MACHINE_SET = `MachineSet ${HEALTHY}-md-0-m9x7h-m5gtb`;
const DEPLOYMENT = `MachineDeployment ${HEALTHY}-md-0-m9x7h`;
const WORKER = `Machine ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
const WORKER_CONFIG = `KubeadmConfig ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
const OTHER_WORKER = `Machine ${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`;
const HEALTH_CHECK = `MachineHealthCheck ${HEALTHY}-md-0-m9x7h`;

const PENDING: EventsRead = { state: "pending" };
const HELD: EventsRead = { state: "held", messages: ["events is forbidden", "connection reset"] };
const NO_EVENT: EventsRead = { state: "read", byUid: new Map() };

const uidOf = (kind: string, name: string) => `uid-of-${kind}-${name}`;

function treeOf(state: string, options: TreeSourceOptions = {}): ClusterTree {
  const name = TREE_CLUSTERS[state];
  const objects = structuredClone(fixtureSetWithClass(state)) as unknown as KubeObjectData[];

  for (const object of objects) {
    (object.metadata as { uid?: string }).uid = uidOf(String(object.kind), String(object.metadata.name));
  }

  const source = treeSourceOf(objects, { cluster: { namespace: name, name }, ...options });
  const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
  return outcome.tree;
}

// The node of a row, by the text of its outline.
function nodeOf(tree: ClusterTree, text: string): TreeNode {
  const found = [...tree.nodes.values()].filter((node) => outlineText(node) === text);

  if (found.length !== 1) throw new Error(`${found.length} nodes ${text}`);
  return found[0];
}

// The read of the warnings about some objects, each by its kind and its name: the reason, and the minute of the hour at
// which it was last seen, or none.
type WarningAbout = readonly [object: string, reason: string, minute?: number];

function warningsAbout(...warnings: readonly WarningAbout[]): EventsRead {
  const events = warnings.map(([object, reason, minute], at) => {
    const [kind, name] = object.split(" ");

    return {
      apiVersion: "v1",
      kind: "Event",
      metadata: { name: `event-${at}`, namespace: HEALTHY },
      involvedObject: { kind, name, uid: uidOf(kind, name) },
      type: "Warning",
      reason,
      message: `the message of ${reason}`,
      lastTimestamp: minute === undefined ? null : `2026-12-25T09:${String(minute).padStart(2, "0")}:00Z`,
    } as unknown as KubeObjectData;
  });

  return { state: "read", byUid: warningsByUid(events) };
}

function cellOf(tree: ClusterTree, text: string, events: EventsRead, unreadWord?: string): EventsCell {
  const node = nodeOf(tree, text);

  return eventsCellOf(tree, node, events, eventsBelowOf(tree, events).get(node.id), unreadWord);
}

// The counts of a tree as text: the row, how many objects under it, the reason of the newest and its object.
function belowTexts(tree: ClusterTree, events: EventsRead): Record<string, string> {
  return Object.fromEntries(
    [...eventsBelowOf(tree, events)].map(([id, { count, newest, node }]) => [
      outlineText(tree.nodes.get(id) as TreeNode),
      `${count}, ${newest.reason} on ${outlineText(node)}`,
    ]),
  );
}

const words = (text: string, ...tooltip: string[]) => ({ own: { form: "words", text, tooltip }, below: undefined });
const SPINNER = { own: { form: "pending" }, below: undefined };

describe("the cell of an object of the namespace of the Cluster (P10, P12)", () => {
  const tree = treeOf("healthy");

  it("says None, and that this is no health, for an object with no Warning, a class of that namespace among them", () => {
    for (const text of [`Cluster ${HEALTHY}`, WORKER, "ClusterClass quick-start"]) {
      expect(cellOf(tree, text, NO_EVENT), text).toEqual(
        words("None", "No Warning is kept about it. This does not say that it is healthy."),
      );
    }
  });

  it("says its warnings, each reason once, the newest first, and never a message", () => {
    const events = warningsAbout(
      [WORKER, "FailedDrainNode", 3],
      [WORKER, "NoTime"],
      [WORKER, "FailedDrainNode", 20],
      [WORKER, "FailedDeleteNode", 9],
    );
    const { own, below } = cellOf(tree, WORKER, events);

    expect(below).toBeUndefined();
    expect(own?.form === "warning" ? own.warnings.map((warning) => warning.reason) : own).toEqual([
      "FailedDrainNode",
      "FailedDeleteNode",
      "NoTime",
    ]);
    expect(JSON.stringify(own)).not.toContain("the message of");
    // The other Machine of the same MachineSet says none of it.
    expect(cellOf(tree, OTHER_WORKER, events).own).toMatchObject({ text: "None" });
  });

  it("shows the spinner until the events are read", () => {
    expect(cellOf(tree, WORKER, PENDING)).toEqual(SPINNER);
  });

  it("says Not read, again in its tooltip with the message of each answer, while the events are held back", () => {
    expect(cellOf(tree, WORKER, HELD)).toEqual(
      words("Not read", "Not read", "events is forbidden", "connection reset"),
    );
  });

  it("takes an object with no namespace as one of default (E12)", () => {
    const node = { ...nodeOf(tree, WORKER), namespace: "" } as ObjectNode;
    const inDefault = { ...tree, root: { ...tree.root, namespace: "default" } };
    const events = warningsAbout([WORKER, "FailedDrainNode", 3]);

    expect(eventsCellOf(inDefault, node, events, undefined, undefined).own).toMatchObject({ form: "warning" });
    expect(eventsCellOf(tree, node, events, undefined, undefined).own).toMatchObject({
      text: "N/A",
      tooltip: [TREE_EVENT_WORDS.elsewhere],
    });
  });
});

// Whatever the read of the events says, none of these rows says anything of it.
describe.each([
  ["pending", PENDING],
  ["held back", HELD],
  ["read", NO_EVENT],
])("the cell of a row that no event can be told of, the events %s (P10)", (_state, events) => {
  it("is N/A for a virtual node and for an entry of a binding, applied or not read, which are no object", () => {
    const refused = treeOf("healthy", {
      failures: { "addons.cluster.x-k8s.io/ClusterResourceSetBinding": [{ refused: true, message: "forbidden" }] },
    });

    for (const [tree, text, word] of [
      [treeOf("healthy"), "Workers", undefined],
      [treeOf("healthy"), "ConfigMap cni-kindnet [applied]", undefined],
      [refused, "ConfigMap cni-kindnet [not read]", "Not read"],
    ] as const) {
      expect(cellOf(tree, text, events, word), text).toEqual(words("N/A", "It is no object, so no event is about it."));
    }
  });

  it("is N/A for the class of another namespace, whose events the tree does not read", () => {
    expect(
      cellOf(treeOf("topology-shared-class"), "ClusterClass freelens-capi-topology-states/topology-full", events),
    ).toEqual(words("N/A", "The tree reads the events of the namespace of the Cluster alone."));
  });

  it("is the word of its cell Condition for a node not read, for the node of its kind and for one not found, again in its tooltip with why", () => {
    const refused = treeOf("healthy", {
      failures: { "bootstrap.cluster.x-k8s.io/KubeadmConfig": [{ refused: true, message: "forbidden" }] },
    });
    const why = "The object was not read, so its events cannot be told.";

    expect(cellOf(refused, `${WORKER_CONFIG} [not read]`, events, "Not read")).toEqual(
      words("Not read", "Not read", why),
    );
    expect(cellOf(refused, "KubeadmConfigs [not read]", events, "Not read")).toEqual(
      words("Not read", "Not read", why),
    );
    expect(
      cellOf(
        treeOf("deleting"),
        "DevMachineTemplate freelens-capi-deleting-md-0-gq8t7 (template) [not found]",
        events,
        "Not found",
      ),
    ).toEqual(words("Not found", "Not found", why));
  });

  it("is the spinner for an object that still loads", () => {
    const loading = treeOf("healthy", { pending: ["bootstrap.cluster.x-k8s.io/KubeadmConfig"] });

    expect(cellOf(loading, `${WORKER_CONFIG} [pending]`, events)).toEqual(SPINNER);
  });
});

describe("the events of the tree (P9)", () => {
  it("are those about an object that is a node: one about a Pod, a Secret or another Cluster is in no cell and no count", () => {
    const tree = treeOf("healthy");
    const events = warningsAbout(
      ["Pod capd-controller-manager", "BackOff", 1],
      ["Secret freelens-capi-healthy-kubeconfig", "Expiring", 2],
      ["Cluster another-cluster", "TopologyReconcileFailed", 3],
    );

    expect(eventsBelowOf(tree, events).size).toBe(0);
    for (const node of tree.nodes.values()) {
      expect(hasWarning(tree, node, events)).toBe(false);
      expect(eventsCellOf(tree, node, events, undefined, undefined).own?.form).toBe("words");
    }
  });
});

describe("the objects below (P10)", () => {
  const tree = treeOf("healthy");

  it("are counted on every row above one that has a Warning, at any depth, and on no other, with the newest of them all", () => {
    const events = warningsAbout([WORKER_CONFIG, "ConfigFailed", 5], [OTHER_WORKER, "FailedDrainNode", 9]);

    expect(belowTexts(tree, events)).toEqual({
      [WORKER]: `1, ConfigFailed on ${WORKER_CONFIG}`,
      [MACHINE_SET]: `2, FailedDrainNode on ${OTHER_WORKER}`,
      [DEPLOYMENT]: `2, FailedDrainNode on ${OTHER_WORKER}`,
      Workers: `2, FailedDrainNode on ${OTHER_WORKER}`,
      [`Cluster ${HEALTHY}`]: `2, FailedDrainNode on ${OTHER_WORKER}`,
    });
  });

  it("take the place of N/A on a virtual node, and stand beside the Warning of an object", () => {
    const events = warningsAbout([MACHINE_SET, "FailedCreate", 5], [WORKER, "FailedDrainNode", 9]);

    expect(cellOf(tree, "Workers", events)).toMatchObject({ own: undefined, below: { count: 2 } });
    expect(cellOf(tree, MACHINE_SET, events)).toMatchObject({
      own: { form: "warning", warnings: [{ reason: "FailedCreate" }] },
      below: { count: 1, newest: { reason: "FailedDrainNode" } },
    });
    expect(cellOf(tree, DEPLOYMENT, events)).toMatchObject({ own: { text: "None" }, below: { count: 2 } });
    expect(cellOf(tree, "Health checks", events)).toEqual(words("N/A", TREE_EVENT_WORDS.noObject));
  });

  it("count an object once, whatever the number of its reasons", () => {
    const events = warningsAbout([WORKER, "FailedDrainNode", 3], [WORKER, "FailedDeleteNode", 9]);

    expect(belowTexts(tree, events).Workers).toBe(`1, FailedDeleteNode on ${WORKER}`);
  });

  it("name the newest whatever its place in the tree, the first of the tree among those of one instant, and one with no time last", () => {
    const cluster = `Cluster ${HEALTHY}`;
    const newestOf = (...warnings: readonly WarningAbout[]) => belowTexts(tree, warningsAbout(...warnings))[cluster];

    expect(newestOf([CONTROL_PLANE, "First", 9], [HEALTH_CHECK, "Last", 5])).toBe(`2, First on ${CONTROL_PLANE}`);
    expect(newestOf([CONTROL_PLANE, "First", 5], [HEALTH_CHECK, "Last", 9])).toBe(`2, Last on ${HEALTH_CHECK}`);
    expect(newestOf([HEALTH_CHECK, "Last", 5], [CONTROL_PLANE, "First", 5])).toBe(`2, First on ${CONTROL_PLANE}`);
    expect(newestOf([WORKER_CONFIG, "Under", 5], [WORKER, "Above", 5])).toBe(`2, Above on ${WORKER}`);
    expect(newestOf([CONTROL_PLANE, "First"], [HEALTH_CHECK, "Last", 5])).toBe(`2, Last on ${HEALTH_CHECK}`);
    expect(newestOf([CONTROL_PLANE, "First", 5], [HEALTH_CHECK, "Last"])).toBe(`2, First on ${CONTROL_PLANE}`);
    expect(newestOf([CONTROL_PLANE, "First"], [HEALTH_CHECK, "Last"])).toBe(`2, First on ${CONTROL_PLANE}`);
  });

  it("leave out the class of another namespace, of which the tree says nothing", () => {
    const shared = treeOf("topology-shared-class");
    const events = warningsAbout(["ClusterClass topology-full", "RefVersionsNotUpToDate", 5]);
    const node = nodeOf(shared, "ClusterClass freelens-capi-topology-states/topology-full");

    expect(eventsBelowOf(shared, events).size).toBe(0);
    expect(hasWarning(shared, node, events)).toBe(false);
  });

  it("are none until the events are read, and none while they are held back", () => {
    expect(eventsBelowOf(tree, PENDING).size).toBe(0);
    expect(eventsBelowOf(tree, HELD).size).toBe(0);
    expect(cellOf(tree, "Workers", PENDING)).toEqual(words("N/A", TREE_EVENT_WORDS.noObject));
  });
});

describe("what the search takes of the column (P10)", () => {
  it("is the Warning of the object of a row, and never one below it", () => {
    const tree = treeOf("healthy");
    const events = warningsAbout([WORKER, "FailedDrainNode", 3]);
    const warned = [...tree.nodes.values()].filter((node) => hasWarning(tree, node, events)).map(outlineText);

    expect(warned).toEqual([WORKER]);
    expect(hasWarning(tree, nodeOf(tree, WORKER), PENDING)).toBe(false);
    expect(hasWarning(tree, nodeOf(tree, WORKER), HELD)).toBe(false);
  });
});

describe("the words of the column (P10)", () => {
  it("say a count, and in its tooltip the count again with the newest and its object", () => {
    expect(TREE_EVENT_WORDS.below(2)).toBe("2 below");
    expect(TREE_EVENT_WORDS.newestBelow(2, "FailedDrainNode", "Machine a")).toBe(
      "2 below, the newest: FailedDrainNode, on Machine a",
    );
  });
});

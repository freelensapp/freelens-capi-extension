// The catalog of the walk of the pass before a milestone review as data (SPEC-0007, "Tests", "Unit",
// `pre-review-catalog.test.ts`; P5, P7, P12): every entry with its view, its place, its state, its cluster, its way in,
// a part and a name for each screenshot; the names unique, of lower case letters, digits and hyphens, and the same at
// each call; every state of the fixtures opened by each place that the catalog lists as opened on every state; and
// every proof of the states that no walk opens a case that its file holds, or pending while its file is not there.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATALOG,
  clusterAddressOf,
  DEMO_CLUSTERS,
  DEMO_NODE_KINDS,
  EVERY_STATE_PLACES,
  entryName,
  everyStateProblems,
  MACHINES_COLUMN_IDS,
  MACHINES_COLUMNS,
  MARKLESS_KINDS,
  machineAddressOf,
  NO_MATCH_WORDS,
  NOT_OPENED,
  nodeByRole,
  nodeKindOf,
  nodePartsOf,
  ONE_VIEW_BY_DESIGN,
  OVERVIEW_COLUMN_IDS,
  OVERVIEW_LIST_TOOLBAR,
  oneViewByDesign,
  PENDING_UNTIL,
  PENDING_VIEWS,
  proofProblems,
  RULES,
  registrationProblems,
  SELECTED_NODE,
  shotName,
  shotNames,
  statesOpenedBy,
  viewName,
  WALKED_MACHINES,
} from "../e2e/scripts/pre-review-catalog.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import { CLUSTER_SIDEBAR } from "../integration/__tests__/extension-pages";
import { MACHINE_STATES } from "../integration/__tests__/machine-expectations";
import { MACHINE_COLUMNS, MACHINES_PAGE } from "../integration/__tests__/machines-page";
import { TREE_CLUSTERS } from "../integration/__tests__/tree-expectations";
import { statusOf } from "../src/common/status/index";
import { buildTree, indexTree } from "../src/common/views/cluster-tree";
import { MACHINE_WORDS } from "../src/common/views/words";
import { fixtureSet, fixtureSetWithClass, ofKind } from "./fixture-sets";
import { treeSourceOf } from "./tree-sources";

import type { Entry, NotOpened, TreeRowPlace } from "../e2e/scripts/pre-review-catalog.mts";
import type { KubeObjectData } from "../src/common/status/index";
import type { ObjectNode, TreeNode } from "../src/common/views/cluster-tree";

const repository = join(import.meta.dirname, "..");

function readOf(file: string): string | undefined {
  const at = join(repository, file);

  return existsSync(at) ? readFileSync(at, "utf8") : undefined;
}

// Each entry without what P5 asks of it, by its place and its state.
function incomplete(entries: readonly Entry[]): string[] {
  return entries.flatMap((entry) => {
    const name = `${entry.place} ${entry.state}`;

    return [
      ...(viewName(entry.view).length === 0 ? [`${name}: no view`] : []),
      ...(entry.state.length === 0 ? [`${name}: no state`] : []),
      ...(entry.cluster === "demo" || entry.cluster === "definitions" ? [] : [`${name}: no cluster`]),
      ...("page" in entry.way || "hostList" in entry.way ? [] : [`${name}: no way in`]),
      ...(entry.parts.length === 0 ? [`${name}: no part`] : []),
      ...(entry.shots.length === 0 || entry.shots.some((shot) => shot.widths.length === 0)
        ? [`${name}: a screenshot with no name`]
        : []),
      ...entry.rules.filter((rule) => !RULES.includes(rule)).map((rule) => `${name}: the rule ${rule} is no rule`),
    ];
  });
}

describe("the catalog of the walk (SPEC-0007, P5)", () => {
  it("gives every entry its view, its place, its state, its cluster, its way in, a part and a name for each screenshot", () => {
    expect(CATALOG.length).toBeGreaterThan(0);
    expect(incomplete(CATALOG)).toEqual([]);

    const [entry] = CATALOG;

    expect(incomplete([{ ...entry, parts: [] }])).toEqual([`${entry.place} ${entry.state}: no part`]);
    expect(incomplete([{ ...entry, shots: [{ widths: [] }] }])).toEqual([
      `${entry.place} ${entry.state}: a screenshot with no name`,
    ]);
  });

  it("names each entry apart in the problems of its checks, the trees with every node expanded and the two nodes of no-status included", () => {
    const names = CATALOG.map(entryName);

    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
    expect(names).toContain("cluster-tree rolling-out");
    expect(names).toContain("cluster-tree rolling-out expanded");
    expect(names).toContain("node-details no-status ipaddressclaim");
    expect(names).toContain("node-details no-status ipaddress");
  });

  it("holds the entries of M1 and of the Machines on both clusters, the sidebar on the demo cluster alone, none of them a view that is pending", () => {
    expect(new Set(CATALOG.map((entry) => entry.cluster))).toEqual(new Set(["definitions", "demo"]));
    expect(new Set(CATALOG.filter((entry) => entry.place === "sidebar").map((entry) => entry.cluster))).toEqual(
      new Set(["demo"]),
    );
    expect(CATALOG.filter((entry) => viewName(entry.view) in PENDING_VIEWS)).toEqual([]);
  });

  it("gives the page of the overview its entries, which the sessions of the overview add: every state, read by the rules that its list and its parts draw, the search of its list that matches nothing, and a namespace with no Cluster (SPEC-0006, SPEC-0007, P17)", () => {
    const overview = CATALOG.filter(
      (entry) => viewName(entry.view) === "clusterPages overview" && entry.cluster === "definitions",
    );

    expect(overview.map(entryName)).toEqual([
      "overview every-state",
      "overview no-match",
      "overview empty",
      "overview holds-machine list",
    ]);
    expect(overview.every((entry) => entry.place === "overview" && entry.cluster === "definitions")).toBe(true);
    expect(overview.map((entry) => entry.way)).toEqual([
      { page: "overview", show: "all" },
      { page: "overview", show: "all" },
      { page: "overview", show: "all" },
      { page: "overview", show: "holds:Machine" },
    ]);
    expect(overview.map((entry) => entry.namespaces)).toEqual([
      "every-state",
      "every-state",
      "with-no-cluster",
      "every-state",
    ]);
    expect(overview[0]?.parts).toEqual([
      { testId: "capi-overview-panels" },
      { testId: "capi-overview-why" },
      { testId: "capi-overview-changes" },
      { testId: "capi-overview-providers" },
      { columns: ["Name", "Namespace", "Where", "Activity", "Condition", "Status", "Age"] },
    ]);
    // Each part is found once (P9): no part is an element that every row of the list draws.
    expect(overview.flatMap((entry) => entry.parts)).not.toContainEqual({ testId: "capi-overview-name" });
    expect([...(overview[0]?.rules ?? [])].sort()).toEqual(
      ["nested-links", "empty-cells", "one-line", "tooltips", "overlap", "raw-digits", "colors", "contrast"].sort(),
    );
    expect(overview[1]?.steps).toEqual([{ search: NO_MATCH_WORDS }]);
    expect(overview[1]?.rules).toEqual(["nested-links", "overlap", "empty-state"]);
    expect(shotNames()).toEqual(
      expect.arrayContaining([
        "overview-every-state.png",
        "overview-every-state-1024.png",
        "overview-every-state-1920.png",
        "overview-no-match.png",
        "overview-empty.png",
      ]),
    );
    expect(OVERVIEW_COLUMN_IDS).toEqual(["name", "namespace", "where", "activity", "condition", "status", "age"]);
  });

  it("gives the overview its entries on the demo cluster, which the walk of the demo adds once joined with the sessions of the overview: the page in the namespace of the demo, its list on the Clusters that need a look, with the parts and the rules of every state, and its entry of the sidebar, its parent expanded, with the overview open (P7, P17)", () => {
    const demo = CATALOG.filter(
      (entry) =>
        entry.cluster === "demo" &&
        ["clusterPages overview", "clusterPageMenus overview under cluster-api"].includes(viewName(entry.view)),
    );
    const every = CATALOG.find((entry) => entryName(entry) === "overview every-state");

    expect(demo.map(entryName)).toEqual(["sidebar demo overview", "overview demo"]);
    expect(demo.map((entry) => entry.way)).toEqual([{ page: "overview" }, { page: "overview" }]);
    expect(demo.map((entry) => entry.namespaces)).toEqual(["demo", "demo"]);
    expect(demo[0]?.steps).toEqual([{ expandParent: true }]);
    expect(demo[0]?.parts).toEqual([{ text: "Management Cluster" }]);
    expect(demo[0]?.rules).toEqual([]);
    expect(demo[1]?.steps).toEqual([]);
    expect(demo[1]?.parts).toEqual(every?.parts);
    expect(demo[1]?.rules).toEqual(every?.rules);
    expect(demo[1]?.judgment).toEqual(every?.judgment);
    expect(shotNames(demo)).toEqual([
      "sidebar-demo-overview.png",
      "overview-demo.png",
      "overview-demo-1024.png",
      "overview-demo-1920.png",
      "overview-demo-list.png",
    ]);
    // The entry of the sidebar after that of the Clusters, which expands the root entry, and the page between the
    // panels and the trees, as TRY-IT.md walks them.
    const order = CATALOG.filter((entry) => entry.cluster === "demo").map(entryName);

    expect(order.indexOf("sidebar demo overview")).toBe(order.indexOf("sidebar demo clusters") + 1);
    expect(order.indexOf("overview demo")).toBe(order.indexOf("host-details demo-mp") + 1);
  });

  it("names every screenshot with lower case letters, digits and hyphens, uniquely, the same at each call (P12)", () => {
    const names = shotNames();

    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => !/^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/.test(name))).toEqual([]);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
    expect(shotNames()).toEqual(names);
    expect(names).toContain("clusters-every-state.png");
    expect(names).toContain("clusters-every-state-1024.png");
    expect(names).toContain("clusters-every-state-1920.png");
    expect(names).toContain("cluster-tree-deleting-expanded.png");
    expect(names).toContain("node-details-rolling-out-machine.png");
    expect(names).toContain("machines-every-state-1920.png");
    expect(names).toContain("machine-details-machine-states-draining.png");
    expect(names).toContain("host-details-healthy-machine.png");

    const [entry] = CATALOG;

    expect(shotNames([entry, entry]).filter((name, index, all) => all.indexOf(name) !== index)).not.toEqual([]);
    expect(shotName(entry, { part: "expanded", widths: [1024] }, 1024)).toBe(
      `${entry.place}-${entry.state}-expanded-1024.png`,
    );
  });

  it("names the entries that show one view by design by files of the catalog: the entries of the sidebar of the demo and the page that each opens, and no two files of different views (P12, P14)", () => {
    expect(ONE_VIEW_BY_DESIGN.flat().filter((file) => !shotNames().includes(file))).toEqual([]);
    expect(oneViewByDesign("sidebar-demo.png", "clusters-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-overview.png", "overview-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machines.png", "machines-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machines.png", "clusters-demo.png")).toBe(false);
    expect(oneViewByDesign("overview-no-match.png", "overview-every-state.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo.png", "overview-demo.png")).toBe(false);
  });

  it("takes every screenshot that the session of the tree takes today, under its name of the catalog (P7, P12)", () => {
    const names = shotNames();

    for (const name of [
      "cluster-tree-rolling-out-expanded.png",
      "cluster-tree-deleting-expanded.png",
      "cluster-tree-no-status-expanded.png",
      "cluster-tree-deleting.png",
      "cluster-tree-no-cluster-named.png",
      "cluster-tree-address-with-no-cluster.png",
      "cluster-tree-not-found.png",
      "node-details-not-in-tree.png",
      "node-details-rolling-out-machine.png",
    ]) {
      expect(names).toContain(name);
    }
  });

  it("opens every state of the fixtures in every place that it lists as opened on every state", () => {
    expect(EVERY_STATE_PLACES).toEqual(["clusters", "cluster-details", "cluster-tree", "machines"]);
    expect(everyStateProblems()).toEqual([]);
    expect(statesOpenedBy(CATALOG.find((entry) => entry.state === "every-state") as Entry).sort()).toEqual(
      SET_STATES.map((state) => state.name).sort(),
    );

    const without = CATALOG.filter((entry) => !(entry.place === "cluster-tree" && entry.state === "kamaji-sleeping"));

    expect(everyStateProblems(without)).toEqual(["The place cluster-tree does not open the state kamaji-sleeping"]);
    // The page of the Machines through its one entry of every state (SPEC-0008).
    expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== "machines every-state"))).toEqual(
      SET_STATES.filter((state) => state.name !== "machine-states").map(
        (state) => `The place machines does not open the state ${state.name}`,
      ),
    );
  });

  it("opens each Cluster of the fixtures by its address, the namespace of its state and its name, which is the same", () => {
    expect(clusterAddressOf("healthy")).toBe("freelens-capi-healthy/freelens-capi-healthy");
    expect(clusterAddressOf("machine-pool-without-machines")).toBe(
      "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines",
    );
    expect(() => clusterAddressOf("nothing")).toThrow("nothing is not a state of the fixtures");
  });

  it("follows the references on healthy and deleting alone, and opens the panel of a Cluster on healthy, deleting and kamaji-healthy and that of a Machine on healthy and machine-states (P7, P10; SPEC-0008)", () => {
    const withReferences = CATALOG.filter((entry) => entry.rules.includes("references")).map(entryName);

    expect(withReferences.sort()).toEqual(
      [
        "cluster-details deleting",
        "cluster-details healthy",
        "host-details deleting",
        "host-details healthy",
        "node-details deleting not-found",
        // The details of a Machine of both states, and the panel of that of healthy (SPEC-0008).
        "machine-details healthy control-plane",
        "machine-details deleting worker",
        "host-details healthy machine",
        // On the demo cluster, the details of both Clusters, their panels and the nodes whose details the walk opens, and
        // the details and the panel of the Machines that it opens.
        "cluster-details demo-md",
        "cluster-details demo-mp",
        "host-details demo-md",
        "host-details demo-mp",
        ...Object.entries(DEMO_NODE_KINDS).flatMap(([state, kinds]) =>
          kinds.map((kind) => `node-details ${state} ${kind.toLowerCase()}`),
        ),
        "machine-details demo-md worker",
        "machine-details demo-mp worker",
        "machine-details demo-md control-plane",
        "host-details demo-md machine",
      ].sort(),
    );
    const panels = (kind: string) =>
      CATALOG.filter((entry) => entry.place === "host-details" && "kind" in entry.view && entry.view.kind === kind).map(
        (entry) => entry.state,
      );

    expect(panels("Cluster")).toEqual(["healthy", "deleting", "kamaji-healthy", "demo-md", "demo-mp"]);
    expect(panels("Machine")).toEqual(["machine-states", "healthy", "demo-md"]);
    // The resize of a column on one entry of the page of the Clusters alone (P10).
    expect(CATALOG.filter((entry) => entry.rules.includes("resize")).map((entry) => entry.state)).toEqual([
      "every-state",
    ]);
  });
});

// The entries whose view draws no `a` and no `button`, where the rule of nested links has nothing to read: a list with
// no row and no filter, and the states that are not the happy one whose view holds a sentence alone.
const NO_CONTROL = [
  "clusters empty",
  "cluster-details not-found",
  "cluster-details address-with-no-cluster",
  "cluster-tree no-match",
  "cluster-tree address-with-no-cluster",
  "node-details not-in-tree",
  "node-details address-with-no-node",
  "machines empty",
  "machine-details not-found",
  "machine-details address-with-no-machine",
];

// The entries of the details of a node that draw no mark: a node that is not found has no status, and the health of
// an IPAddress is N/A (`tree-expectations.ts`).
const NO_MARK = ["node-details deleting not-found", "node-details no-status ipaddress"];

// The state of the fixtures captured from the template of each workload cluster of the demo.
const DEMO_FIXTURES: Readonly<Record<string, string>> = { "demo-md": "healthy", "demo-mp": "machine-pools" };

// The nodes of the objects of the tree of the Cluster of a state of the fixtures, in the order of the tree.
function objectNodesOf(state: string): ObjectNode[] {
  const name = TREE_CLUSTERS[state];
  const source = treeSourceOf(fixtureSetWithClass(state) as unknown as KubeObjectData[], {
    cluster: { namespace: name, name },
  });
  const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);
  const nodes: ObjectNode[] = [];
  const walk = (node: TreeNode) => {
    if (node.form === "object") nodes.push(node);
    for (const child of node.children) walk(child);
  };

  if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
  walk(outcome.tree.root);
  return nodes;
}

// The rows of the tree of the Cluster of a state of the fixtures, every node expanded, in the order of the tree, each
// with the id of its node and its level, from 1 for the Cluster, as the walk reads them in the frame.
function rowsOf(state: string): TreeRowPlace[] {
  const name = TREE_CLUSTERS[state];
  const source = treeSourceOf(fixtureSetWithClass(state) as unknown as KubeObjectData[], {
    cluster: { namespace: name, name },
  });
  const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);
  const rows: TreeRowPlace[] = [];
  const walk = (node: TreeNode, level: number) => {
    rows.push({ id: node.id, level });
    for (const child of node.children) walk(child, level + 1);
  };

  if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
  walk(outcome.tree.root, 1);
  return rows;
}

// Whether the objects of a kind have no status, and so no mark in their details, as the model of the status reads the
// nodes of the tree of the fixtures captured from the template of a workload cluster of the demo, each with the role
// that the tree gives it.
function markless(state: string, kind: string): boolean {
  const nodes = objectNodesOf(DEMO_FIXTURES[state] ?? state).filter((node) => node.kind === kind);

  return (
    nodes.length > 0 &&
    nodes.every((node) => statusOf(node.object, { now: 0, role: node.role }).health.health === "none")
  );
}

// The rules that an entry carries, written from the column "Entries" of P10 and from P11, apart from the catalog: every
// entry is read for overlap and overflow, and for nested links where its view draws a control; the page of every state
// and each tree of a state for the rules of a list; the details of a Cluster, the panel and the details of an object of
// the tree for the rules of the details, with the colors and the contrast of their marks; the references on `healthy`
// and `deleting`; the resize on the page of every state alone; and the empty state where a filter matches nothing or
// the list holds nothing.
function rulesOf(entry: Entry): string[] {
  const name = `${entry.place} ${entry.state}`;
  const part = entry.shots[0]?.part;
  // An object of the demo is read as an object of a state of the fixtures.
  const ofState = SET_STATES.some((state) => state.name === entry.state) || entry.cluster === "demo";
  const rules = new Set<string>(["overlap"]);

  // The sidebar is the host's: no rule of P10 reads it (P7).
  if (entry.place === "sidebar") return [];
  const add = (...each: string[]) => {
    for (const rule of each) rules.add(rule);
  };

  if (!NO_CONTROL.includes(name)) add("nested-links");
  if (entry.place === "clusters" && entry.state === "every-state") {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast", "resize");
  }
  if (entry.place === "clusters" && entry.state === "demo") {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  if (entry.place === "cluster-tree" && ofState)
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  // The page of the Machines with every Machine, with the filter of P2 on a Cluster, and in the namespace of the demo,
  // whose list draws cells and marks, with no resize, which runs on the page of the Clusters alone (SPEC-0008).
  if (entry.place === "machines" && ["every-state", "machine-states", "demo", "demo-md"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The overview of every state, and that of the demo, whose list and parts draw cells and marks (SPEC-0006; P17).
  if (entry.place === "overview" && ["every-state", "holds-machine", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  if (["cluster-details", "host-details", "machine-details"].includes(entry.place) && ofState) {
    add("empty-rows", "raw-digits", "colors", "contrast");
  }
  if (entry.place === "node-details" && ofState) {
    add("empty-rows", "raw-digits");
    const step = entry.steps.find((each) => "nodeOf" in each);
    const kind = step !== undefined && "nodeOf" in step ? step.nodeOf : "";

    if (!NO_MARK.includes(`${name} ${part}`) && !(entry.cluster === "demo" && markless(entry.state, kind))) {
      add("colors", "contrast");
    }
  }
  if (
    ["cluster-details", "host-details", "node-details", "machine-details"].includes(entry.place) &&
    (entry.state === "healthy" || entry.state === "deleting")
  ) {
    add("references");
  }
  if (
    ["cluster-details", "host-details", "node-details", "machine-details"].includes(entry.place) &&
    entry.cluster === "demo"
  ) {
    add("references");
  }
  // The page of the Machines with no Machine says so in words of its own, which its part finds, and not in those of
  // the host, which the rule of the empty state reads (SPEC-0008, "Notes and deviations").
  if ((entry.state === "empty" && entry.place !== "machines") || entry.state === "no-match") add("empty-state");
  // The keyboard path, on one entry of each place on the demo cluster, those of `freelens-capi-md`, but the sidebar and
  // the overview, whose controls P11 does not name (P11): the page of the Machines in the namespace of the demo, the
  // details of its control plane Machine, and none on the panel of a Machine, whose place has the panel of the Cluster.
  if (
    entry.cluster === "demo" &&
    (entry.place === "clusters" ||
      (entry.place === "machines" && entry.state === "demo") ||
      (entry.state === "demo-md" &&
        ((["cluster-details", "host-details"].includes(entry.place) && part === undefined) ||
          (entry.place === "cluster-tree" && part === undefined) ||
          (entry.place === "node-details" && part === "cluster") ||
          (entry.place === "machine-details" && part === "control-plane"))))
  ) {
    add("keyboard");
  }
  return [...rules].sort();
}

describe("the details of the nodes that the walk opens (SPEC-0007, P7)", () => {
  it("open a Machine of rolling-out, the IPAddressClaim of no-status and its address, the node of deleting that is not found, a Machine of remediation, the control plane of kamaji-healthy, and the draining Machine of machine-states by its address", () => {
    expect(
      CATALOG.filter((entry) => entry.place === "node-details" && entry.window).map(
        (entry) => `${entry.state} ${JSON.stringify(entry.steps)} ${entry.shots.map((shot) => shot.part).join(" ")}`,
      ),
    ).toEqual([
      'rolling-out [{"nodeOf":"Machine"}] machine',
      'no-status [{"nodeOf":"IPAddressClaim"}] ipaddressclaim',
      'no-status [{"nodeOf":"IPAddress"}] ipaddress',
      'deleting [{"nodeNotFound":true}] not-found',
      'remediation [{"nodeOf":"Machine"}] machine',
      'kamaji-healthy [{"nodeOf":"KamajiControlPlane"}] kamajicontrolplane',
      "machine-states [] machine-draining",
    ]);
  });

  it('photograph the list of the overview with the filter of the Clusters that hold a Machine, by its address, at its list, as the check of the themes of SPEC-0006 photographed it (SPEC-0006, "Manual verification"; P12)', () => {
    const holds = CATALOG.filter((entry) => entry.place === "overview" && entry.state === "holds-machine");

    expect(holds.map((entry) => entry.way)).toEqual([{ page: "overview", show: "holds:Machine" }]);
    expect(holds.flatMap((entry) => entry.shots.map((shot) => shotName(entry, shot, 1280)))).toEqual([
      "overview-holds-machine-list.png",
    ]);
    expect(holds.flatMap((entry) => entry.shots.map((shot) => shot.keep))).toEqual([
      { selector: OVERVIEW_LIST_TOOLBAR, by: "start" },
    ]);
  });

  it("photograph the list of the Clusters that need a look, below the fold of the overview, from its toolbar at the top of the window, on the cluster of the definitions and on the demo cluster, the entry keeping its name, and so the search that matches nothing, its words and its count above the empty state (P12)", () => {
    const lists = CATALOG.flatMap((entry) =>
      entry.shots
        .filter((shot) => shot.keep?.selector === OVERVIEW_LIST_TOOLBAR)
        .map(
          (shot) =>
            `${entryName(entry)}: ${shotName(entry, shot, 1280)} ${JSON.stringify(shot.widths)} ${shot.keep?.by}`,
        ),
    );

    expect(lists).toEqual([
      "overview every-state: overview-every-state-list.png [1280] start",
      "overview no-match: overview-no-match.png [1280] start",
      "overview holds-machine list: overview-holds-machine-list.png [1280] start",
      "overview demo: overview-demo-list.png [1280] start",
    ]);
    // The toolbar of the list of the host, its head, and not the list, which is taller than the page at 900 px.
    expect(OVERVIEW_LIST_TOOLBAR).toBe('[data-testid="capi-overview-page"] .ItemListLayout > .header');
  });

  it("keep, in each screenshot of the details of a node that the walk selects, the list of the tree at that node, which the page brings into view, and in no other screenshot of the tree (P12)", () => {
    // A node selected by a step, or by the address of the tree that names it, as the draining Machine of machine-states
    // is (SPEC-0008); the address of a node that is not there, a state that is not the happy one, selects none.
    const selects = (entry: Entry) =>
      entry.steps.some((step) => "nodeOf" in step || "nodeNotFound" in step) ||
      (entry.window && "page" in entry.way && entry.way.page === "cluster-tree" && entry.way.details !== undefined);
    const kept = (entry: Entry) =>
      entry.shots.every((shot) => shot.keep?.selector === SELECTED_NODE && shot.keep.by === "page");

    expect(CATALOG.filter((entry) => entry.place === "node-details" && selects(entry) && !kept(entry))).toEqual([]);
    expect(
      CATALOG.filter(
        (entry) =>
          (entry.place === "cluster-tree" || (entry.place === "node-details" && !selects(entry))) &&
          entry.shots.some((shot) => shot.keep !== undefined),
      ).map(entryName),
    ).toEqual([]);
    expect(CATALOG.filter((entry) => entry.place === "node-details" && selects(entry))).toHaveLength(32);
  });
});

describe("the rules that the catalog gives each entry (SPEC-0007, P10, P11)", () => {
  it("give each kind of entry the rules of P10 that its column Entries names, and no other", () => {
    const differ = CATALOG.filter((entry) => [...entry.rules].sort().join(" ") !== rulesOf(entry).join(" ")).map(
      (entry) => `${entry.place} ${entry.state} ${entry.shots[0]?.part ?? ""}: ${[...entry.rules].sort().join(" ")}`,
    );

    expect(differ).toEqual([]);
    // Each kind of entry is there to be pinned.
    expect(CATALOG.filter((entry) => NO_CONTROL.includes(`${entry.place} ${entry.state}`)).length).toBe(
      NO_CONTROL.length,
    );
    expect(
      CATALOG.filter((entry) => NO_MARK.includes(`${entry.place} ${entry.state} ${entry.shots[0]?.part}`)).length,
    ).toBe(NO_MARK.length);
  });
});

describe("the registrations against the catalog (SPEC-0007, P5)", () => {
  const panel = CATALOG.find((entry) => entry.place === "host-details") as Entry;
  const page = CATALOG.find((entry) => entry.place === "clusters") as Entry;
  const twoVersions = ["cluster.x-k8s.io/v1beta2", "cluster.x-k8s.io/v1beta1"];
  const oneVersion = ["cluster.x-k8s.io/v1beta2"];

  it("tell a panel of one version from one of two versions that start with it, each the first of its versions", () => {
    const fields = {
      clusterPages: [{ id: "clusters" }],
      kubeObjectDetailItems: [
        { kind: "Cluster", apiVersions: twoVersions },
        { kind: "Cluster", apiVersions: oneVersion },
      ],
    };
    const catalog = [
      page,
      { ...panel, view: { field: "kubeObjectDetailItems", kind: "Cluster", apiVersions: twoVersions } },
      { ...panel, view: { field: "kubeObjectDetailItems", kind: "Cluster", apiVersions: oneVersion } },
    ] as Entry[];

    expect(registrationProblems(fields, catalog, {})).toEqual([]);
  });

  it("fail on a view listed as pending that is not registered any longer", () => {
    expect(
      registrationProblems({ clusterPages: [{ id: "clusters" }] }, [page], { "clusterPageMenus gone": "later" }),
    ).toEqual(["The view clusterPageMenus gone is listed as pending and is not registered"]);
  });

  it("list as pending the page of the MachineDeployments and its entry of the sidebar, until the seventh pull request of SPEC-0009, the page of the MachinePools, its entry and the panel of the MachinePools, until the third pull request of SPEC-0010, the page of the control planes and its entry of the sidebar, until the ninth of SPEC-0011, and the page of the ClusterClasses and its entry, until the fifth of SPEC-0012, alone, the views of M1 opened by the session of the walk of the demo, and the page of the Machines, its entry of the sidebar and the panel of the Machines by the entries of the pull request of their sessions (SPEC-0008)", () => {
    expect(readOf(PENDING_UNTIL)).toBeDefined();
    expect(Object.keys(PENDING_VIEWS)).toEqual([
      "clusterPages machine-deployments",
      "clusterPageMenus machine-deployments under cluster-api",
      "clusterPages machine-pools",
      "clusterPageMenus machine-pools under cluster-api",
      "kubeObjectDetailItems MachinePool cluster.x-k8s.io/v1beta2",
      "clusterPages control-planes",
      "clusterPageMenus control-planes under cluster-api",
      "clusterPages cluster-classes",
      "clusterPageMenus cluster-classes under cluster-api",
    ]);
    expect(PENDING_VIEWS["clusterPages machine-deployments"]).toMatch(/the seventh pull request of SPEC-0009/);
    expect(PENDING_VIEWS["clusterPageMenus machine-deployments under cluster-api"]).toMatch(
      /the seventh pull request of SPEC-0009/,
    );
    expect(PENDING_VIEWS["clusterPages machine-pools"]).toMatch(/the third pull request of SPEC-0010/);
    expect(PENDING_VIEWS["clusterPageMenus machine-pools under cluster-api"]).toMatch(
      /the third pull request of SPEC-0010/,
    );
    expect(PENDING_VIEWS["kubeObjectDetailItems MachinePool cluster.x-k8s.io/v1beta2"]).toMatch(
      /the third pull request of SPEC-0010/,
    );
    expect(PENDING_VIEWS["clusterPages control-planes"]).toMatch(/the ninth pull request of SPEC-0011/);
    expect(PENDING_VIEWS["clusterPageMenus control-planes under cluster-api"]).toMatch(
      /the ninth pull request of SPEC-0011/,
    );
    expect(PENDING_VIEWS["clusterPages cluster-classes"]).toMatch(/the fifth pull request of SPEC-0012/);
    expect(PENDING_VIEWS["clusterPageMenus cluster-classes under cluster-api"]).toMatch(
      /the fifth pull request of SPEC-0012/,
    );

    const clustersOf = (view: string) =>
      new Set(CATALOG.filter((entry) => viewName(entry.view) === view).map((entry) => entry.cluster));

    // The page and the panel on both clusters, the entry of the sidebar on the demo cluster alone (P7).
    expect(clustersOf("clusterPages machines")).toEqual(new Set(["definitions", "demo"]));
    expect(clustersOf("kubeObjectDetailItems Machine cluster.x-k8s.io/v1beta2")).toEqual(
      new Set(["definitions", "demo"]),
    );
    expect(clustersOf("clusterPageMenus machines under cluster-api")).toEqual(new Set(["demo"]));
  });
});

describe("the states that no walk opens (SPEC-0007, P7)", () => {
  it("prove each by a case that its file holds", () => {
    expect(NOT_OPENED.map((item) => item.state)).toEqual([
      "Restricted and Partial, on the page of the Clusters and on the tree",
      "The row Tenant as a link, with the details of the host of the tenant",
      "Checking",
      "Loading",
      "Not installed, and an older Cluster API",
      "Failed, a refresh that failed, Stale, Not followed",
      "A render error",
    ]);
    expect(proofProblems(NOT_OPENED, readOf)).toEqual([]);
    // Each case that P7 cites for Loading, the two of the details among them.
    expect(
      NOT_OPENED.find((item) => item.state === "Loading")?.proofs.map((proof) => ("test" in proof ? proof.test : "")),
    ).toEqual([
      "show the spinner in the place of the marks whose inputs are still loading, never a mark computed without them",
      "shows the spinner of the host in the place of the tree until the first load of every kind has ended, and no row before",
      "shows the spinner, never Unknown, in the place of the marks whose inputs are still loading",
      "show the spinner while the Clusters of its namespace are not read",
    ]);
  });

  it("fail on a file that is not there, on a case that the file does not hold, and on a pending proof whose file is there", () => {
    const list: NotOpened[] = [
      { state: "A", why: "", proofs: [{ file: "test/nothing.test.ts", test: "a case" }] },
      { state: "B", why: "", proofs: [{ file: "src/renderer/index.test.tsx", test: "a case that is nowhere" }] },
      {
        state: "C",
        why: "",
        proofs: [{ pending: "a session", file: "src/renderer/index.test.tsx", rule: "SPEC-0099 brings it" }],
      },
      { state: "D", why: "", proofs: [{ pending: "a session", file: "test/nothing.test.ts", rule: "SPEC-0099" }] },
      { state: "E", why: "", proofs: [] },
    ];

    expect(proofProblems(list, readOf)).toEqual([
      "A: the proof test/nothing.test.ts is not there",
      'B: src/renderer/index.test.tsx holds no case "a case that is nowhere"',
      "C: the pending proof src/renderer/index.test.tsx is there: SPEC-0099 brings it",
      "E: no proof",
    ]);
  });
});

describe("the subtree that the readers of a place read (P10)", () => {
  // The function of the walk that gives it, read as text: the walk drives Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const rootOf = walk.slice(
    walk.indexOf("export function rootOf("),
    walk.indexOf("\n}\n", walk.indexOf("export function rootOf(")),
  );

  it("find the sidebar of a frame by the test id that the host draws on it, for which the helpers wait as a frame starts", () => {
    expect(CLUSTER_SIDEBAR).toBe("cluster-sidebar");
    expect(rootOf).toMatch(/case "sidebar":\s*return frame\.getByTestId\(CLUSTER_SIDEBAR\);/);
    expect(rootOf).not.toMatch(/\.Sidebar/);
  });
});

describe("the page of the tree that an entry opens (P5)", () => {
  // The function of the walk that opens an entry, and the one of the sessions of the tree that it opens the page with,
  // read as text: they drive Freelens, which no unit case starts.
  const bodyOf = (file: string, head: string) => {
    const text = readFileSync(join(repository, file), "utf8");

    return text.slice(text.indexOf(head), text.indexOf("\n}\n", text.indexOf(head)));
  };
  const openEntry = bodyOf("integration/__tests__/pre-review-walk.ts", "export async function openEntry(");
  const anew = bodyOf("integration/__tests__/tree-page.ts", "export async function navigateTreeAnew(");

  it("is a new mount of the page, through the page with no Cluster, so that the search of an entry before it on the same Cluster hides none of its nodes", () => {
    // The entries of the tree of `freelens-capi-md` that come after its search: its refresh, and the details of its
    // nodes, the ClusterResourceSet among them, which the search hid when the page stayed mounted.
    const search = CATALOG.findIndex((entry) => entry.steps.some((step) => "searchMatching" in step));
    const after = CATALOG.slice(search + 1).filter(
      (entry) => entry.state === "demo-md" && "page" in entry.way && entry.way.page === "cluster-tree",
    );

    expect(after.map(entryName)).toContain("node-details demo-md clusterresourceset");
    expect(openEntry).toContain("await navigateTreeAnew(frame, treeAddressOf(entry.way.cluster, entry.way.details));");
    expect(openEntry).not.toMatch(/navigateCluster\(frame, treeAddressOf\(entry\.way\.cluster/);
    expect(anew).toMatch(
      /await navigateCluster\(frame, TREE_PAGE\);\s*await frame\.getByTestId\("capi-tree-no-cluster"\)\.waitFor\([^)]*\);\s*await navigateCluster\(frame, address\);/,
    );
  });
});

describe("the keyboard path on the page of the Clusters (P11)", () => {
  // The function of the walk that runs it, read as text: it drives Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const keyboard = walk.slice(
    walk.indexOf("export async function checkKeyboard("),
    walk.indexOf("\n}\n", walk.indexOf("export async function checkKeyboard(")),
  );
  const clusters = keyboard.slice(
    keyboard.indexOf('if ((entry.place === "clusters" || entry.place === "machines")'),
    keyboard.indexOf('} else if (entry.place === "node-details")'),
  );

  it("moves the focus from the name into the details before Escape, and judges that it got there, since details that give no focus back would pass with the focus still on the name (NO_FOCUS_BACK), on the page of the Clusters and on that of the Machines", () => {
    expect(clusters.length).toBeGreaterThan(0);
    expect(clusters).toContain(
      'frame.getByTestId(entry.place === "clusters" ? "capi-cluster-details" : "capi-machine-details")',
    );
    expect(clusters).toMatch(
      /await keyboard\.press\("Enter"\);[\s\S]*const entered = opened \? await enterDetails\(details\) : undefined;\s*await keyboard\.press\("Escape"\);[\s\S]*focusBackProblems\(where, \{[^}]*entered,/,
    );
    expect(clusters).not.toMatch(/\.first\(\)\s*\.focus\(\)/);
  });

  it("does the same on the details of a node, from their first control, with a wait of its own and not the default of Playwright", () => {
    const node = keyboard.slice(keyboard.indexOf('} else if (entry.place === "node-details")'));

    expect(node).toMatch(
      /const entered = await enterDetails\(details\);\s*await keyboard\.press\("Escape"\);[\s\S]*focusBackProblems\(where, \{[^}]*entered,/,
    );
    expect(node).not.toMatch(/\.first\(\)\s*\.focus\(\)/);
  });
});

describe("the entries of the sidebar of the demo (P7)", () => {
  it("expand the parent of an entry of the sidebar that has one, which the host draws closed in a new profile, before its parts are read", () => {
    const sidebar = CATALOG.filter((entry) => entry.place === "sidebar");
    const child = (entry: Entry) => entry.view.field === "clusterPageMenus" && entry.view.parentId !== undefined;

    // The entries of the Clusters, of the overview and of the Machines under the root entry (SPEC-0008, P10).
    expect(sidebar.filter(child)).toHaveLength(3);
    for (const entry of sidebar) {
      expect(
        entry.steps.some((step) => "expandParent" in step),
        entryName(entry),
      ).toBe(child(entry));
    }
  });
});

describe("the node of a kind that the details of an entry of the demo open (P12)", () => {
  // A row of a tree of the demo, written by hand: its level, from 1 for the Cluster, and the id of its node.
  const at = (level: number, id: string): TreeRowPlace => ({ level, id });

  it("is the check of the control plane, which bears its name, whatever the random suffixes put first in the order of the tree, which is that of the names", () => {
    // Two demo clusters, two runs: the check of the workers first in the order of the tree in one, last in the other.
    const runs = [
      ["freelens-capi-md-zt7tc", ["freelens-capi-md-md-0-w87sb", "freelens-capi-md-zt7tc"]],
      ["freelens-capi-md-bn7tc", ["freelens-capi-md-bn7tc", "freelens-capi-md-md-0-x2k4p"]],
    ] as const;
    const rows = runs.map(([plane, checks]) => [
      at(1, "cluster.x-k8s.io/Cluster/freelens-capi-md"),
      at(2, `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${plane}`),
      at(2, "virtual:health-checks"),
      ...checks.map((check) => at(3, `cluster.x-k8s.io/MachineHealthCheck/${check}`)),
    ]);

    expect(rows.map((each) => nodeByRole(each, "MachineHealthCheck"))).toEqual([
      "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-md-zt7tc",
      "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-md-bn7tc",
    ]);
    expect(nodeByRole(rows[0] ?? [], "Machine")).toBeUndefined();
  });

  // The tree of freelens-capi-mp with the names that the look at the screenshots of #59 read, those of the objects of the
  // MachinePool shorter than those of the control plane: `worker-<random>`, 13 characters, for its Machine and its
  // DevMachine, and `freelens-capi-mp-mp-0-<random>`, 27, for its KubeadmConfig, against 28 for the Machine of the
  // control plane, `freelens-capi-mp-<random>-<random>`, which a run before #59 photographed.
  it("is, in the tree of freelens-capi-mp, the object of the control plane, never the shorter name of an object of the MachinePool", () => {
    const rows = [
      at(1, "cluster.x-k8s.io/Cluster/freelens-capi-mp"),
      at(2, "infrastructure.cluster.x-k8s.io/DevCluster/freelens-capi-mp-kbnxz"),
      at(2, "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-mp-h8klw"),
      at(3, "cluster.x-k8s.io/Machine/freelens-capi-mp-h8klw-jx26f"),
      at(4, "infrastructure.cluster.x-k8s.io/DevMachine/freelens-capi-mp-h8klw-jx26f"),
      at(4, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-mp-h8klw-jx26f"),
      at(3, "virtual:templates:controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-mp-h8klw"),
      at(4, "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-mp-q7nfx"),
      at(2, "virtual:workers"),
      at(3, "cluster.x-k8s.io/MachinePool/freelens-capi-mp-mp-0-n4gwm"),
      at(4, "infrastructure.cluster.x-k8s.io/DevMachinePool/freelens-capi-mp-mp-0-tq2sl"),
      at(4, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-mp-mp-0-cvgqn"),
      at(4, "cluster.x-k8s.io/Machine/worker-h4svmv"),
      at(5, "infrastructure.cluster.x-k8s.io/DevMachine/worker-h4svmv"),
      at(2, "cluster.x-k8s.io/ClusterClass/quick-start"),
      at(2, "virtual:health-checks"),
      at(3, "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-mp-h8klw"),
    ];

    const picked = (tree: readonly TreeRowPlace[]) =>
      DEMO_NODE_KINDS["demo-mp"]?.map((kind) => `${kind} ${nodeByRole(tree, kind)?.split("/").at(-1)}`);
    const objects = [
      "Cluster freelens-capi-mp",
      "DevCluster freelens-capi-mp-kbnxz",
      "KubeadmControlPlane freelens-capi-mp-h8klw",
      "Machine freelens-capi-mp-h8klw-jx26f",
      "DevMachine freelens-capi-mp-h8klw-jx26f",
      "KubeadmConfig freelens-capi-mp-h8klw-jx26f",
      "DevMachineTemplate freelens-capi-mp-q7nfx",
      "MachinePool freelens-capi-mp-mp-0-n4gwm",
      "DevMachinePool freelens-capi-mp-mp-0-tq2sl",
      "ClusterClass quick-start",
      "MachineHealthCheck freelens-capi-mp-h8klw",
    ];

    expect(picked(rows)).toEqual(objects);
    // The role and not the order of the tree: the same objects with the workers drawn before the control plane.
    expect(picked([...rows.slice(0, 1), ...rows.slice(8, 14), ...rows.slice(1, 8), ...rows.slice(14)])).toEqual(
      objects,
    );
  });

  it("is, in the trees of the fixtures captured from the templates of freelens-capi-md and of freelens-capi-mp, the object of the control plane of each kind that the control plane and the workers both have", () => {
    const picked = (state: string) =>
      ["Machine", "DevMachine", "KubeadmConfig", "DevMachineTemplate", "MachineHealthCheck"].map((kind) =>
        nodeByRole(rowsOf(state), kind)?.split("/").at(-1),
      );

    expect(picked("healthy")).toEqual([
      "freelens-capi-healthy-d2lgq-zqlcx",
      "freelens-capi-healthy-d2lgq-zqlcx",
      "freelens-capi-healthy-d2lgq-zqlcx",
      "freelens-capi-healthy-rclml",
      "freelens-capi-healthy-d2lgq",
    ]);
    expect(picked("machine-pools")).toEqual([
      "freelens-capi-machine-pools-xcx9m-m5lvm",
      "freelens-capi-machine-pools-xcx9m-m5lvm",
      "freelens-capi-machine-pools-xcx9m-m5lvm",
      "freelens-capi-machine-pools-z92dz",
      "freelens-capi-machine-pools-xcx9m",
    ]);
  });

  it("is asked of every entry of the details of a node of the demo, and of none on the cluster of the definitions, whose fixtures keep their names", () => {
    const steps = CATALOG.filter((entry) => entry.place === "node-details").flatMap((entry) =>
      entry.steps.flatMap((step) => ("nodeOf" in step ? [`${entry.cluster} ${step.byRole === true}`] : [])),
    );

    expect([...new Set(steps)].sort()).toEqual(["definitions false", "demo true"]);
  });
});

describe("the parts of the details of a node (P9)", () => {
  it("wait, on the node of the Cluster, for the parts that the view of a Cluster draws in the tree, on that of a KubeadmControlPlane for the Template of its shared sections too, and on any other for the metadata of the details of an object", () => {
    const nodes = CATALOG.filter((entry) => entry.place === "node-details");

    for (const entry of nodes) {
      const step = entry.steps.find((each) => "nodeOf" in each);

      if (step === undefined || !("nodeOf" in step)) continue;
      expect(entry.parts, entryName(entry)).toEqual(nodePartsOf(step.nodeOf));
    }
    expect(
      nodes.filter((entry) => entry.steps.some((step) => "nodeOf" in step && step.nodeOf === "Cluster")),
    ).not.toHaveLength(0);
    expect(nodePartsOf("Cluster")).toEqual([
      { testId: "capi-details-section-metadata" },
      { testId: "capi-details-section-status" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("DevCluster")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("KubeadmControlPlane")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-control-plane-section-template" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("KamajiControlPlane")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-details-section-events" },
    ]);
  });

  it("read the kind of a node from its id, with or without the namespace of the object", () => {
    expect(nodeKindOf("cluster.x-k8s.io/Cluster/freelens-capi-md")).toBe("Cluster");
    expect(nodeKindOf("cluster.x-k8s.io/ClusterClass/other/quick-start")).toBe("ClusterClass");
    expect(nodeKindOf("addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet")).toBe("ClusterResourceSet");
  });
});

describe("the section of the events of an object (SPEC-0017, P1, P7)", () => {
  // How many parts of an entry are the section of the events.
  const eventsParts = (entry: Entry) =>
    entry.parts.filter((part) => "testId" in part && part.testId === "capi-details-section-events").length;
  const ofDetails = (entry: Entry) => ["cluster-details", "node-details", "machine-details"].includes(entry.place);

  it("is a part, once, of every entry of the details of an object, on the cluster of the definitions and on the demo cluster, but of those of a state with no object", () => {
    const details = CATALOG.filter(ofDetails);

    expect(new Set(details.filter((entry) => eventsParts(entry) === 1).map((entry) => entry.cluster))).toEqual(
      new Set(["definitions", "demo"]),
    );
    expect(details.filter((entry) => eventsParts(entry) !== 1).map(entryName)).toEqual([
      "cluster-details not-found",
      "cluster-details address-with-no-cluster",
      "node-details deleting not-found",
      "node-details not-in-tree",
      "node-details address-with-no-node",
      "machine-details not-found",
      "machine-details address-with-no-machine",
    ]);
  });

  it("is a part of no other entry, those of the panels in the details of the host among them, where the host draws the events itself (P7)", () => {
    const others = CATALOG.filter((entry) => !ofDetails(entry));

    expect(others.some((entry) => entry.place === "host-details")).toBe(true);
    expect(others.filter((entry) => eventsParts(entry) > 0).map(entryName)).toEqual([]);
  });
});

describe("the kinds of the nodes of the demo (P7)", () => {
  // The kinds of the objects of the tree of the Cluster of a state of the fixtures, each once, in the order of the tree.
  function kindsOfTree(state: string): string[] {
    const name = TREE_CLUSTERS[state];
    const source = treeSourceOf(fixtureSetWithClass(state) as unknown as KubeObjectData[], {
      cluster: { namespace: name, name },
    });
    const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);
    const kinds: string[] = [];
    const walk = (node: TreeNode) => {
      if (node.form === "object" && !kinds.includes(node.kind)) kinds.push(node.kind);
      for (const child of node.children) walk(child);
    };

    if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
    walk(outcome.tree.root);
    return kinds;
  }

  it("are the kinds of the tree of the fixtures captured from the template of each workload cluster, in the order of the tree", () => {
    const commands = readFileSync(join(repository, "e2e/scripts/commands.mts"), "utf8");
    const states = readFileSync(join(repository, "e2e/scripts/states.mts"), "utf8");
    // The capture of a state of the fixtures, from `name: "<state>"` to the end of its function `capture`.
    const captureOf = (state: string) => states.slice(states.indexOf(`name: "${state}"`)).split("\n  },\n")[0];

    // The workload clusters of the demo, and the captures of `healthy` and `machine-pools`, from the same templates.
    expect(commands).toContain('{ name: "freelens-capi-md", flavor: "development", workers: 2, kindnet: true }');
    expect(commands).toContain('{ name: "freelens-capi-mp", flavor: "development-mp", workers: 1, kindnet: false }');
    expect(captureOf("healthy")).toContain('{ flavor: "development", controlPlane: 1, workers: 2, kindnet: true }');
    expect(captureOf("machine-pools")).toContain(
      '{ flavor: "development-mp", controlPlane: 1, workers: 1, kindnet: false }',
    );
    expect(DEMO_NODE_KINDS["demo-md"]).toEqual(kindsOfTree("healthy"));
    expect(DEMO_NODE_KINDS["demo-mp"]).toEqual(kindsOfTree("machine-pools"));
  });

  it("leave out of the rules of the colors and the contrast the kinds whose objects have no status, which draw no mark", () => {
    const kinds = Object.entries(DEMO_NODE_KINDS).flatMap(([state, each]) =>
      each.filter((kind) => markless(state, kind)),
    );

    expect([...new Set(kinds)].sort()).toEqual([...MARKLESS_KINDS].sort());
    expect(MARKLESS_KINDS).toContain("ClusterResourceSetBinding");
  });
});

describe("the search and the refresh of the tree of the demo (P7)", () => {
  it("open the tree of freelens-capi-md with a search that matches and with its refresh, each photographed", () => {
    const tree = CATALOG.filter((entry) => entry.place === "cluster-tree" && entry.state === "demo-md");

    expect(tree.find((entry) => entry.steps.some((step) => "searchMatching" in step))?.shots[0]?.part).toBe("search");
    expect(tree.find((entry) => entry.steps.some((step) => "refresh" in step))?.shots[0]?.part).toBe("refreshed");
  });
});

describe('the entries of the page of the Machines (SPEC-0008, "Changes to the approved specs"; P7)', () => {
  const machines = CATALOG.filter((entry) => entry.place === "machines" || entry.place === "machine-details");

  it("open the page with every Machine of every state, with no Machine, with a search that matches nothing and with the filter of P2 on the Cluster of machine-states, the details of the Machines of five states, the five of machine-states among them, a Machine not found and an address that names none", () => {
    expect(machines.filter((entry) => entry.cluster === "definitions").map(entryName)).toEqual([
      "machines empty",
      "machines no-match",
      "machines machine-states filter",
      "machines every-state",
      "machine-details not-found",
      "machine-details address-with-no-machine",
      "machine-details machine-without-node without-node",
      "machine-details provisioning control-plane",
      "machine-details machine-states certificates-soon",
      "machine-details machine-states certificates-expired",
      "machine-details machine-states outdated",
      "machine-details machine-states node-gone",
      "machine-details machine-states draining",
      "machine-details healthy control-plane",
      "machine-details deleting worker",
    ]);
    // The page with every state at the three widths, and each other entry at 1280.
    expect(shotNames(machines.filter((entry) => entry.cluster === "definitions"))).toHaveLength(17);
    expect(
      CATALOG.filter((entry) => viewName(entry.view) === "clusterPages machines" && entry.cluster === "definitions")
        .length,
    ).toBe(15);
    const filter = machines.find((entry) => entryName(entry) === "machines machine-states filter");

    expect(filter?.way).toEqual({ page: "machines", cluster: clusterAddressOf("machine-states") });
    expect(filter?.parts).toContainEqual({ testId: "capi-machines-cluster-chip" });
    expect(machines.find((entry) => entryName(entry) === "machines every-state")?.parts).toEqual([
      { columns: MACHINES_COLUMNS },
    ]);
    // The page with no Machine says so in its own words, which its part finds.
    expect(machines.find((entry) => entryName(entry) === "machines empty")?.parts).toContainEqual({
      testId: "capi-machines-empty",
    });
  });

  it("open each Machine of the cluster of the definitions by its address, a Machine of the files of its set, the five of machine-states those of its expectations", () => {
    for (const [state, named] of Object.entries(WALKED_MACHINES)) {
      const names = ofKind(fixtureSet(state), "Machine").map((machine) => machine.metadata.name);

      for (const [which, name] of Object.entries(named)) {
        expect(names, `${state} ${which}`).toContain(name);
        expect(machineAddressOf(state, which)).toBe(`${clusterAddressOf(state).split("/")[0]}/${name}`);
      }
    }
    expect(Object.values(WALKED_MACHINES["machine-states"] ?? {}).sort()).toEqual(
      Object.values(MACHINE_STATES.machines).sort(),
    );
    expect(machineAddressOf("machine-states", "draining")).toBe(
      `${MACHINE_STATES.namespace}/${MACHINE_STATES.machines.draining}`,
    );
    expect(() => machineAddressOf("healthy", "worker")).toThrow(
      "The walk opens no Machine worker of the state healthy",
    );
    // The details of each by the address of the page, its title, its Status and its Place found once.
    const draining = CATALOG.find((entry) => entryName(entry) === "machine-details machine-states draining");

    expect(draining?.way).toEqual({ page: "machines", details: machineAddressOf("machine-states", "draining") });
    expect(draining?.parts).toEqual([
      { text: `Machine: ${MACHINE_STATES.machines.draining}` },
      { testId: "capi-details-section-status" },
      { testId: "capi-machine-section-place" },
      { testId: "capi-machine-section-deletion" },
      { testId: "capi-details-section-events" },
    ]);
  });

  it("open the panel of a Machine in the details of the host from the list of the host for the Machines, and the draining Machine of machine-states as a node of the tree of its Cluster, by the address of the tree", () => {
    const panels = CATALOG.filter(
      (entry) => "hostList" in entry.way && entry.way.hostList === "machines.cluster.x-k8s.io",
    );

    expect(panels.map(entryName)).toEqual([
      "host-details machine-states machine",
      "host-details healthy machine",
      "host-details demo-md machine",
    ]);
    expect(panels[0]?.way).toEqual({
      hostList: "machines.cluster.x-k8s.io",
      details: machineAddressOf("machine-states", "draining"),
    });
    expect(
      panels.every((entry) => viewName(entry.view) === "kubeObjectDetailItems Machine cluster.x-k8s.io/v1beta2"),
    ).toBe(true);

    const node = CATALOG.find((entry) => entryName(entry) === "node-details machine-states machine-draining");

    expect(node?.way).toEqual({
      page: "cluster-tree",
      cluster: clusterAddressOf("machine-states"),
      details: `cluster.x-k8s.io/Machine/${MACHINE_STATES.machines.draining}`,
    });
    expect(node?.parts).toEqual([...nodePartsOf("Machine"), { testId: "capi-machine-section-deletion" }]);
  });

  it("open on the demo cluster the entry of the sidebar, the page in its namespace, the filter of P2 on freelens-capi-md, the details of two workers and of a control plane Machine and the panel of that Machine, each Machine by its Cluster and its role, as the column Role writes it", () => {
    const demo = CATALOG.filter(
      (entry) =>
        entry.cluster === "demo" &&
        (viewName(entry.view).includes("machines") || viewName(entry.view).includes(" Machine ")),
    );

    expect(demo.map(entryName)).toEqual([
      "sidebar demo machines",
      "machines demo-md filter",
      "machines demo",
      "machine-details demo-md worker",
      "machine-details demo-mp worker",
      "machine-details demo-md control-plane",
      "host-details demo-md machine",
    ]);
    expect(
      demo.flatMap((entry) => entry.steps.flatMap((step) => ("machineOf" in step ? [step.machineOf] : []))),
    ).toEqual([
      { cluster: DEMO_CLUSTERS["demo-md"], role: MACHINE_WORDS.worker },
      { cluster: DEMO_CLUSTERS["demo-mp"], role: MACHINE_WORDS.worker },
      { cluster: DEMO_CLUSTERS["demo-md"], role: MACHINE_WORDS.controlPlane },
      { cluster: DEMO_CLUSTERS["demo-md"], role: MACHINE_WORDS.controlPlane },
    ]);
    expect(demo.find((entry) => entryName(entry) === "machines demo-md filter")?.way).toEqual({
      page: "machines",
      cluster: DEMO_CLUSTERS["demo-md"],
    });
    expect(shotNames(demo)).toEqual([
      "sidebar-demo-machines.png",
      "machines-demo-md-filter.png",
      "machines-demo.png",
      "machines-demo-1024.png",
      "machines-demo-1920.png",
      "machine-details-demo-md-worker.png",
      "machine-details-demo-mp-worker.png",
      "machine-details-demo-md-control-plane.png",
      "host-details-demo-md-machine.png",
    ]);
    // The keyboard path on one entry of each new place, last among the entries of its place.
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      "machines demo",
      "machine-details demo-md control-plane",
    ]);
  });

  it("read the columns of the page as its session reads them, by the titles and the ids of the heads of the page", () => {
    expect(MACHINES_COLUMNS).toEqual(MACHINE_COLUMNS);
    expect(MACHINES_COLUMN_IDS).toEqual(MACHINES_COLUMNS.map((title) => title.toLowerCase()));
    expect(MACHINES_PAGE).toBe("machines");
  });
});

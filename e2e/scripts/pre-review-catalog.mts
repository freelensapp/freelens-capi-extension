/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The catalog of the walk of the pass before a milestone review (SPEC-0007, P5): one entry for each thing that the
// walk opens, and nothing else decides what the walk does. Beside the entries it holds the places that are opened on
// every state of the fixtures, the states that no walk reaches with the test that proves each (P7), and the fields of
// the registrations of a renderer extension that it knows. The registrations say which views exist; the catalog says
// what to open in each; `registrationProblems`, which the unit cases of the registrations run on the extension that
// they build, fails when the two disagree (P5; F4).
//
// It holds the entries of M1 on the cluster of the definitions and on the demo cluster, the sidebar among the latter,
// which the walk opens there alone (P7). A view that no entry opens yet is listed as pending, with the pull request
// that brings it (`PENDING_VIEWS`), and none is: the page of the overview of SPEC-0006 came to `main` before this part,
// its entries on the cluster of the definitions with the pull request of its sessions, which landed after it, and its
// entries on the demo cluster, the page and its entry of the sidebar, with the walk of the demo, joined with it (P17).
//
// A module with no effect: the sessions of the walk import it, as do its unit tests and the command of the pass.

import { SET_STATES } from "./sets.mts";

// Where an entry opens its state (P5).
export type Place =
  | "sidebar"
  | "clusters"
  | "cluster-details"
  | "host-details"
  | "cluster-tree"
  | "node-details"
  | "overview";

// The cluster that an entry is opened on: the demo cluster of `pnpm demo:up`, or the cluster of the definitions with
// the fixtures of every state (P7).
export type WalkCluster = "demo" | "definitions";

// The fields of the registrations of a renderer extension whose registrations are views, each told as the host tells
// it (H6): a page by its `id`, an entry of the sidebar by its `id` and that of its parent, a panel in the details and
// a menu item by their `kind` and their `apiVersions`, and by their place among those of the same kind and versions.
export const VIEW_FIELDS = [
  "clusterPages",
  "clusterPageMenus",
  "kubeObjectDetailItems",
  "kubeObjectMenuItems",
] as const;

export type ViewField = (typeof VIEW_FIELDS)[number];

// The fields of the registrations that draw nothing, each with the reason (P5; R7).
export const SILENT_FIELDS: Readonly<Record<string, string>> = {
  customResources:
    "It lists the models whose kinds the host leaves out of its tree of custom resources, and draws nothing (R7)",
};

// The registration that an entry belongs to, by its field and what a registration of that field holds (P5).
export type ViewRef =
  | { readonly field: "clusterPages"; readonly id?: string }
  | { readonly field: "clusterPageMenus"; readonly id?: string; readonly parentId?: string }
  | {
      readonly field: "kubeObjectDetailItems" | "kubeObjectMenuItems";
      readonly kind: string;
      readonly apiVersions: readonly string[];
      // The place of the registration among those of its field with the same kind and versions, from 1; the first
      // when it is absent.
      readonly index?: number;
    };

// The name of a registration, as the rows of the cases of the registrations give it: its field and what tells it.
export function viewName(view: ViewRef): string {
  switch (view.field) {
    case "clusterPages":
      return view.id === undefined ? "clusterPages with no id" : `clusterPages ${view.id}`;
    case "clusterPageMenus": {
      const name = view.id === undefined ? "clusterPageMenus with no id" : `clusterPageMenus ${view.id}`;

      return view.parentId === undefined ? name : `${name} under ${view.parentId}`;
    }
    default: {
      const name = `${view.field} ${view.kind} ${view.apiVersions.join(",")}`;

      return (view.index ?? 1) === 1 ? name : `${name} #${view.index}`;
    }
  }
}

// The rules of P10 and P11 that the walk asserts on an entry. A rule that the catalog gives an entry reads elements
// of the page, and the entry has some to read: a reader that read none fails the check, "nothing read" (P10). The
// five checks of P9 hold on every entry and are not listed.
export const RULES = [
  // A reference to an object is a link, or text when its target does not exist, and every link navigates (P10).
  "references",
  // No link is nested in a link.
  "nested-links",
  // No cell of a column of a list is empty.
  "empty-cells",
  // No row of the details is empty.
  "empty-rows",
  // Quantities are humanized, never raw runs of digits.
  "raw-digits",
  // The columns of a list can be resized: under the command alone, on one entry (P10).
  "resize",
  // A filter that matches nothing shows the empty state.
  "empty-state",
  // A cell is one line, and the parts of a cell stand apart.
  "one-line",
  // A long value is truncated, and has a tooltip: at the small size of P12.
  "tooltips",
  // Rows and their parts do not overlap, and nothing overflows the window.
  "overlap",
  // No color is authored by the extension: a mark takes the token of its tone.
  "colors",
  // The contrast of the word of a mark on its background (P11).
  "contrast",
  // The keyboard path: on the demo cluster alone (P11).
  "keyboard",
] as const;

export type Rule = (typeof RULES)[number];

// The widths of the window at which a screenshot is taken, each 900 px high but the large one, 1080 (P12).
export type ShotWidth = 1280 | 1024 | 1920;

// A screenshot that an entry takes, with the part that its name holds, if any, and its widths (P12); and the element that
// it shows away from the top of its page, which keeps its scroll (`Kept`).
export interface Shot {
  readonly part?: string;
  readonly widths: readonly ShotWidth[];
  readonly keep?: Kept;
}

// The element that a screenshot shows away from the top of its page, by its selector, and what brings it into the
// window (P12): the walk, which scrolls it to the top of the window (`start`), or the page itself (`page`), as the page
// of the tree brings the selected node into view as its details open. The walk reads back that it shows from its top to
// its bottom, by what the page draws there, so that what covers it counts as outside the window. The scrollers that hold
// it keep their scroll, and every other is reset to its top.
export interface Kept {
  readonly selector: string;
  readonly by: "start" | "page";
}

// The row of the selected node of the tree, which the page of the tree scrolls into view as the details of the node open,
// and which the screenshots of those details keep in view (P12).
export const SELECTED_NODE = '[data-testid="capi-tree"] [role="row"][aria-selected="true"]';

// The screenshots of the entries that show one view by design, by their files, whose pictures are the same, and which
// the report does not fail on that (P12, P14): the entries of the sidebar of the demo and the page that each opens, the
// page of the Clusters in `default` as the root entry and its child open it, and the overview as its child opens it.
export const ONE_VIEW_BY_DESIGN: readonly (readonly string[])[] = [
  ["sidebar-demo.png", "sidebar-demo-clusters.png", "clusters-demo.png"],
  ["sidebar-demo-overview.png", "overview-demo.png"],
];

// Whether two files of the screenshots of a theme are of entries that show one view by design (P12, P14).
export function oneViewByDesign(file: string, other: string): boolean {
  return ONE_VIEW_BY_DESIGN.some((files) => files.includes(file) && files.includes(other));
}

// The toolbar of the list of the Clusters that need a look, the head of the list, below the fold of the overview, with
// the title of the list, its count and its search: the screenshots of the list keep it in view at the top of the window,
// the rows of the list under it, on the cluster of the definitions and on the demo cluster, and so does the screenshot of
// the search that matches nothing, the empty state of the list under it (P12; SPEC-0006, P6). The toolbar and not the
// list, which is taller than the page in a window 900 px high and never shows to its bottom.
export const OVERVIEW_LIST_TOOLBAR = '[data-testid="capi-overview-page"] .ItemListLayout > .header';

// What an entry opens: the page of the Clusters, with the Cluster whose details are open; the page of the tree, with its
// Cluster and the node whose details are open; the overview, with the value of its filter; or the list of the host for
// the Clusters, with the details of the host of a Cluster, where the panel of the extension opens (P7). A parameter is
// written as the address holds it.
export type Way =
  | { readonly page: "clusters"; readonly details?: string }
  | { readonly page: "cluster-tree"; readonly cluster?: string; readonly details?: string }
  | { readonly page: "overview"; readonly show?: string }
  | { readonly hostList: "clusters.cluster.x-k8s.io"; readonly details: string };

// A step after the page is open, each a click on an element found by its exact name, a key, or an action of the walk
// on the page that the readers of the sessions of the views already make.
export type Step =
  | { readonly click: { readonly role: string; readonly name: string } }
  | { readonly key: string }
  // Every node of the tree expanded, from the top (`expandAll` of `tree-page.ts`).
  | { readonly expandAll: true }
  // Words in the search of the page, which match nothing.
  | { readonly search: string }
  // Words in the search of the tree, which match some nodes, with the count that the tree gives of them (P7).
  | { readonly searchMatching: string }
  // The refresh of the tree, which reads it again (P7).
  | { readonly refresh: true }
  // The details of the first node of a kind, in the order of the tree, or of the first node that is not found (P12); on
  // the demo cluster, `byRole`, the object of the kind that belongs to the control plane (`nodeByRole`), since the order
  // of the tree among the objects of one kind is that of their names, which hold a random suffix of their own in each
  // demo cluster.
  | { readonly nodeOf: string; readonly byRole?: true }
  | { readonly nodeNotFound: true }
  // The parent of an entry of the sidebar expanded, which the host draws closed in a new profile and which alone draws
  // its children (freelens:packages/core/src/renderer/components/layout/sidebar-item.tsx:36-66).
  | { readonly expandParent: true };

// What must be there, found once (P9): an element by its role and its name; an element whose text starts with words;
// an element by the test id that the sessions of the views read for it (R13); or the titles of the columns of a list,
// in their order.
export type Part =
  | { readonly role: string; readonly name: string }
  | { readonly text: string }
  | { readonly testId: string }
  | { readonly columns: readonly string[] };

// The namespaces of the filter of the host: those of every state of the fixtures, those of one state, one that holds
// no Cluster, which the walk finds by reading, or that of the Clusters of the demo, `default`.
export type Namespaces = "every-state" | "of-state" | "with-no-cluster" | "demo";

// A refusal that an entry expects, by its status and the path of its request (`expected-refusals.ts`). M1 has none
// on the clusters of the walk, where it is an administrator (P9).
export interface Expected {
  readonly status: number;
  readonly path: string;
}

// One entry of the catalog (P5).
export interface Entry {
  readonly view: ViewRef;
  readonly place: Place;
  // A state of the fixtures, an object of the demo, or a state that is not the happy one.
  readonly state: string;
  readonly cluster: WalkCluster;
  readonly way: Way;
  readonly namespaces: Namespaces;
  readonly steps: readonly Step[];
  readonly parts: readonly Part[];
  readonly rules: readonly Rule[];
  // Whether what it shows depends on the window of the fixtures (P6).
  readonly window: boolean;
  readonly expects: readonly Expected[];
  readonly shots: readonly Shot[];
  // What the pass looked at there and cannot decide (P14).
  readonly judgment: readonly string[];
  // For an entry of the demo, the step of TRY-IT.md that marks it (P15).
  readonly walkthrough?: string;
}

// The titles of the columns of the page of the Clusters (R14) and of the tree, as its session reads them.
export const CLUSTERS_COLUMNS = [
  "Name",
  "Namespace",
  "Control plane",
  "Workers",
  "Version",
  "ClusterClass",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the Clusters, whose cells the rule of the empty cells reads: those
// of the domain and those of state, never the cell of the menu, which the page keeps empty on purpose (R14; P10).
export const CLUSTERS_COLUMN_IDS = [
  "name",
  "namespace",
  "control-plane",
  "workers",
  "version",
  "cluster-class",
  "activity",
  "condition",
  "status",
  "age",
] as const;

export const TREE_COLUMNS = ["Name", "Replicas", "Version", "Activity", "Condition", "Status", "Age"] as const;

// The ids of the heads of the columns of the list of the overview, whose cells the rule of the empty cells reads
// (SPEC-0006, P6).
export const OVERVIEW_COLUMN_IDS = ["name", "namespace", "where", "activity", "condition", "status", "age"] as const;

// The titles of the columns of the list of the overview, as the walk reads them from the head of that list alone, apart
// from the tables of its parts (SPEC-0006, P6).
export const OVERVIEW_COLUMNS = ["Name", "Namespace", "Where", "Activity", "Condition", "Status", "Age"] as const;

// The registrations of M1 (R7), as the entries name them.
const CLUSTERS_PAGE: ViewRef = { field: "clusterPages", id: "clusters" };
const TREE_PAGE: ViewRef = { field: "clusterPages", id: "cluster-tree" };
const OVERVIEW_PAGE: ViewRef = { field: "clusterPages", id: "overview" };
const CLUSTER_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "Cluster",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};

// The address of the Cluster of a state, `<namespace>/<name>`: each state is a namespace of the same name as its
// Cluster (`states.mts`; `kamaji.mts`).
export function clusterAddressOf(state: string): string {
  const found = SET_STATES.find((each) => each.name === state);

  if (found === undefined) throw new Error(`${state} is not a state of the fixtures`);
  return `${found.namespace}/${found.namespace}`;
}

// The states whose references the walk follows: `healthy`, where every target exists, and `deleting`, where some do
// not and must be text (P10).
export const REFERENCE_STATES = ["healthy", "deleting"] as const;

// The states on which the panel in the details of the host is opened: a Cluster with every part, one whose parts are
// going, and one with a control plane of another provider (P7).
export const PANEL_STATES = ["healthy", "deleting", "kamaji-healthy"] as const;

// The trees that SPEC-0005 photographed with every node expanded, from their top (P7).
export const EXPANDED_TREES = ["rolling-out", "deleting", "no-status"] as const;

// A word that no row of the page and no node of a tree holds.
export const NO_MATCH_WORDS = "pre-review-no-match";

const PAGE_WIDTHS: readonly ShotWidth[] = [1280, 1024, 1920];
const BASE_WIDTH: readonly ShotWidth[] = [1280];

// The questions for human judgment that every entry with cells or values leaves (P10; P14).
const CUT_VALUES = "Whether a value that is cut can still be understood, and whether its tooltip carries it whole";
const WORDS = "Whether each word that fits is the right word";
// The question of the overview (SPEC-0006, P4 to P9).
const AT_A_GLANCE = "Whether the numbers, Why and What is changing say at a glance which Clusters need a look, and why";

// The references are followed on the details of `healthy` and `deleting` alone (P10, "Which entries").
function referencesOn(state: string): readonly Rule[] {
  return (REFERENCE_STATES as readonly string[]).includes(state) ? ["references"] : [];
}

// The details of the Cluster of a state, over the page of the Clusters, the namespace of the state alone in the filter.
function clusterDetails(state: string): Entry {
  return {
    view: CLUSTERS_PAGE,
    place: "cluster-details",
    state,
    cluster: "definitions",
    way: { page: "clusters", details: clusterAddressOf(state) },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `Cluster: ${clusterAddressOf(state).split("/")[1]}` },
      { role: "button", name: "Open the tree of this Cluster" },
    ],
    rules: [...referencesOn(state), "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"],
    window: true,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The tree of the Cluster of a state as it opens, or with every node expanded from its top.
function clusterTree(state: string, expanded: boolean): Entry {
  return {
    view: TREE_PAGE,
    place: "cluster-tree",
    state,
    cluster: "definitions",
    way: { page: "cluster-tree", cluster: clusterAddressOf(state) },
    namespaces: "of-state",
    steps: expanded ? [{ expandAll: true }] : [],
    parts: [{ columns: TREE_COLUMNS }],
    rules: ["nested-links", "empty-cells", "one-line", "tooltips", "overlap", "raw-digits", "colors", "contrast"],
    window: true,
    expects: [],
    shots: [expanded ? { part: "expanded", widths: BASE_WIDTH } : { widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  };
}

// The panel in the details of the host of the Cluster of a state, from the list of the host for the Clusters (P7).
function hostDetails(state: string): Entry {
  return {
    view: CLUSTER_PANEL,
    place: "host-details",
    state,
    cluster: "definitions",
    way: { hostList: "clusters.cluster.x-k8s.io", details: clusterAddressOf(state) },
    namespaces: "of-state",
    steps: [],
    parts: [{ role: "button", name: "Open the tree of this Cluster" }],
    rules: [...referencesOn(state), "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"],
    window: true,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The kind of a node of the tree by its id, `<group>/<kind>/<name>`, or `<group>/<kind>/<namespace>/<name>` for an
// object of another namespace, such as the ClusterClass that a Cluster names there (SPEC-0005, P6).
export function nodeKindOf(id: string): string {
  return id.split("/")[1] ?? "";
}

// The name of a node of the tree by its id, its last part.
export function nodeNameOf(id: string): string {
  return id.split("/").at(-1) ?? "";
}

// A node of the tree as the walk reads its row in the frame, in the order of the tree: its id and its level, from 1 for
// the Cluster (`aria-level`; SPEC-0005, P18).
export interface TreeRowPlace {
  readonly id: string;
  readonly level: number;
}

// The group of the control plane of a Cluster, whose object the tree draws under the Cluster: the KubeadmControlPlane of
// the demo.
const CONTROL_PLANE_GROUP = "controlplane.cluster.x-k8s.io";

// The node of a kind that the details of an entry of the demo open (P12): the object of that kind that belongs to the
// control plane, by its role, so that it is the same object in every demo cluster, two runs and two themes. The role is
// read from the rows of the tree as the walk reads them, every node expanded: an object of the control plane is the node
// of the control plane, a node under it, its Machine with the infrastructure machine and the bootstrap config of that
// Machine, and its template, or a node that bears its name, its MachineHealthCheck, which the topology names after the
// object that it checks and the tree draws under Health checks. Of a kind of which the control plane has no object, the
// first node of the kind in the order of the tree, a kind that each tree of the demo holds once. Never the order of the
// tree among the objects of one kind, which is that of their names, whose random suffix differs from one demo cluster to
// the next; never the shortest name, which in the tree of `freelens-capi-mp` is that of an object of the MachinePool,
// `worker-<random>` or `<cluster>-mp-0-<random>`.
export function nodeByRole(rows: readonly TreeRowPlace[], kind: string): string | undefined {
  const above: string[] = [];
  const ancestors = new Map<string, readonly string[]>();

  for (const row of rows) {
    above.length = Math.max(row.level - 1, 0);
    ancestors.set(row.id, [...above]);
    above.push(row.id);
  }

  const planes = rows
    .filter((row) => row.level === 2 && row.id.startsWith(`${CONTROL_PLANE_GROUP}/`))
    .map((row) => row.id);
  const ofPlane = (id: string) =>
    planes.includes(id) ||
    (ancestors.get(id) ?? []).some((node) => planes.includes(node)) ||
    planes.some((plane) => nodeNameOf(plane) === nodeNameOf(id));
  // The nodes of the objects of the kind, never a virtual node, whose id holds the id of its parent.
  const ofKind = rows.map((row) => row.id).filter((id) => !id.startsWith("virtual:") && nodeKindOf(id) === kind);

  return ofKind.find(ofPlane) ?? ofKind[0];
}

// The parts of the details of a node of the tree, by its kind (P9): the node of the Cluster opens the view of a Cluster
// in the tree, with its metadata and its status and no row Tree (`ClusterView ... inTree` of
// `src/renderer/details/tree-details-drawer.tsx`); any other node the details of an object, whose first section is its
// metadata (`src/renderer/details/object-details.tsx`).
export function nodePartsOf(kind: string): readonly Part[] {
  return kind === "Cluster"
    ? [{ testId: "capi-details-section-metadata" }, { testId: "capi-details-section-status" }]
    : [{ testId: "capi-node-section-metadata" }];
}

// The details of a node of the tree of a state: the first node of a kind in the order of the tree, or the first node
// that is not found, over the tree as it opens; with the marks of its status, but for a node that is not found, which
// has no status, and for a kind whose health is N/A, which draws none (P10, "Every entry with a mark").
function nodeDetails(state: string, step: Step, part: string, marks: boolean): Entry {
  return {
    view: TREE_PAGE,
    place: "node-details",
    state,
    cluster: "definitions",
    way: { page: "cluster-tree", cluster: clusterAddressOf(state) },
    namespaces: "of-state",
    steps: [step],
    parts: "nodeOf" in step ? nodePartsOf(step.nodeOf) : [{ testId: "capi-node-section-place" }],
    rules: [
      ...referencesOn(state),
      "nested-links",
      "empty-rows",
      "raw-digits",
      "overlap",
      ...(marks ? (["colors", "contrast"] as const) : []),
    ],
    window: true,
    expects: [],
    shots: [{ part, widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
    judgment: [WORDS],
  };
}

// A state that is not the happy one, at an address, with what it shows: the rule of overlap reads its header and the
// width of its document, and the rule of nested links its controls, where its view draws one, an `a` or a `button`
// (P10, "Every entry").
function notHappy(
  view: ViewRef,
  place: Place,
  state: string,
  way: Way,
  parts: readonly Part[],
  controls: boolean,
): Entry {
  return {
    view,
    place,
    state,
    cluster: "definitions",
    way,
    namespaces: "every-state",
    steps: [],
    parts,
    rules: controls ? ["nested-links", "overlap"] : ["overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

const MISSING = "freelens-capi-healthy/pre-review-not-found";

// The entries of M1 on the cluster of the definitions (P7), in the order of the walk.
export const DEFINITIONS_ENTRIES: readonly Entry[] = [
  {
    view: CLUSTERS_PAGE,
    place: "clusters",
    state: "every-state",
    cluster: "definitions",
    way: { page: "clusters" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: CLUSTERS_COLUMNS }],
    rules: [
      "nested-links",
      "empty-cells",
      "one-line",
      "tooltips",
      "overlap",
      "raw-digits",
      "colors",
      "contrast",
      "resize",
    ],
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: CLUSTERS_PAGE,
    place: "clusters",
    state: "empty",
    cluster: "definitions",
    way: { page: "clusters" },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [{ columns: CLUSTERS_COLUMNS }],
    // No `a` and no `button`: no row, and no filter, whose link the header and the empty state of the host draw.
    rules: ["empty-state", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CLUSTERS_PAGE,
    place: "clusters",
    state: "no-match",
    cluster: "definitions",
    way: { page: "clusters" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: CLUSTERS_COLUMNS }],
    // The links of the host for the filter of the search: "Filtered" in the header, "Reset filters?" in the empty state.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  ...SET_STATES.map((state) => clusterDetails(state.name)),
  notHappy(
    CLUSTERS_PAGE,
    "cluster-details",
    "not-found",
    { page: "clusters", details: MISSING },
    [{ text: "Cluster: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    CLUSTERS_PAGE,
    "cluster-details",
    "address-with-no-cluster",
    { page: "clusters", details: "pre-review" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  ...PANEL_STATES.map(hostDetails),
  ...SET_STATES.map((state) => clusterTree(state.name, false)),
  ...EXPANDED_TREES.map((state) => clusterTree(state, true)),
  {
    view: TREE_PAGE,
    place: "cluster-tree",
    state: "no-match",
    cluster: "definitions",
    way: { page: "cluster-tree", cluster: clusterAddressOf("healthy") },
    namespaces: "of-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: TREE_COLUMNS }],
    // No row, and the search and the refresh of the host, which are no `a` and no `button`.
    rules: ["empty-state", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  notHappy(
    TREE_PAGE,
    "cluster-tree",
    "no-cluster-named",
    { page: "cluster-tree" },
    [{ testId: "capi-tree-no-cluster" }],
    true,
  ),
  notHappy(
    TREE_PAGE,
    "cluster-tree",
    "address-with-no-cluster",
    { page: "cluster-tree", cluster: "pre-review" },
    [{ testId: "capi-tree-invalid" }],
    false,
  ),
  notHappy(
    TREE_PAGE,
    "cluster-tree",
    "not-found",
    { page: "cluster-tree", cluster: MISSING },
    [{ testId: "capi-tree-not-found" }],
    true,
  ),
  nodeDetails("rolling-out", { nodeOf: "Machine" }, "machine", true),
  nodeDetails("no-status", { nodeOf: "IPAddressClaim" }, "ipaddressclaim", true),
  // The address of the claim, under it in the tree, whose health is N/A (TRY-IT.md:215-219).
  nodeDetails("no-status", { nodeOf: "IPAddress" }, "ipaddress", false),
  nodeDetails("deleting", { nodeNotFound: true }, "not-found", false),
  nodeDetails("remediation", { nodeOf: "Machine" }, "machine", true),
  nodeDetails("kamaji-healthy", { nodeOf: "KamajiControlPlane" }, "kamajicontrolplane", true),
  notHappy(
    TREE_PAGE,
    "node-details",
    "not-in-tree",
    {
      page: "cluster-tree",
      cluster: clusterAddressOf("healthy"),
      details: "cluster.x-k8s.io/Machine/pre-review-not-found",
    },
    [{ testId: "capi-tree-details-absent" }],
    false,
  ),
  notHappy(
    TREE_PAGE,
    "node-details",
    "address-with-no-node",
    { page: "cluster-tree", cluster: clusterAddressOf("healthy"), details: "pre-review" },
    [{ testId: "capi-tree-details-invalid" }],
    false,
  ),
];

// The entries of the overview of SPEC-0006 on the cluster of the definitions, which the pull request of its sessions
// adds (P17): the page with every Cluster of every state in its list, read by the rules of P10 that it draws something
// for, its parts by the test ids that its sessions read and its list by the titles of its columns, each found once; the
// search of its list that matches nothing; and the page on a namespace that holds no Cluster, its state Empty
// (SPEC-0006, P15).
export const OVERVIEW_ENTRIES: readonly Entry[] = [
  {
    view: OVERVIEW_PAGE,
    place: "overview",
    state: "every-state",
    cluster: "definitions",
    way: { page: "overview", show: "all" },
    namespaces: "every-state",
    steps: [],
    parts: [
      { testId: "capi-overview-panels" },
      { testId: "capi-overview-why" },
      { testId: "capi-overview-changes" },
      { testId: "capi-overview-providers" },
      { columns: OVERVIEW_COLUMNS },
    ],
    rules: ["nested-links", "empty-cells", "one-line", "tooltips", "overlap", "raw-digits", "colors", "contrast"],
    window: true,
    expects: [],
    // The page from its top at every size, and its list, below the fold, from its toolbar (P12).
    shots: [
      { widths: PAGE_WIDTHS },
      { part: "list", widths: BASE_WIDTH, keep: { selector: OVERVIEW_LIST_TOOLBAR, by: "start" } },
    ],
    judgment: [CUT_VALUES, WORDS, AT_A_GLANCE],
  },
  {
    view: OVERVIEW_PAGE,
    place: "overview",
    state: "no-match",
    cluster: "definitions",
    way: { page: "overview", show: "all" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ testId: "capi-overview-providers" }],
    rules: ["nested-links", "overlap", "empty-state"],
    window: false,
    expects: [],
    // The toolbar of the list, with the words searched and its count, at the top of the window, and the empty state of
    // the list under it, below the fold of the page.
    shots: [{ widths: BASE_WIDTH, keep: { selector: OVERVIEW_LIST_TOOLBAR, by: "start" } }],
    judgment: [WORDS],
  },
  {
    view: OVERVIEW_PAGE,
    place: "overview",
    state: "empty",
    cluster: "definitions",
    way: { page: "overview", show: "all" },
    namespaces: "with-no-cluster",
    steps: [],
    // The state Empty of P15: the panels with their empty words, the providers as read, and the empty list of the
    // host, under the buttons of the filter and the doors of the providers.
    parts: [{ testId: "capi-overview-panels" }, { testId: "capi-overview-providers" }],
    rules: ["nested-links", "overlap", "empty-state"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  // The list with the filter of the Clusters that hold a Machine, by its address, as the check of the themes of SPEC-0006
  // photographed it ("Manual verification"), at its list, below the fold, kept in view from its head (P12).
  {
    view: OVERVIEW_PAGE,
    place: "overview",
    state: "holds-machine",
    cluster: "definitions",
    way: { page: "overview", show: "holds:Machine" },
    namespaces: "every-state",
    steps: [],
    parts: [
      { testId: "capi-overview-panels" },
      { testId: "capi-overview-why" },
      { testId: "capi-overview-changes" },
      { testId: "capi-overview-providers" },
      { columns: OVERVIEW_COLUMNS },
    ],
    rules: ["nested-links", "empty-cells", "one-line", "tooltips", "overlap", "raw-digits", "colors", "contrast"],
    window: true,
    expects: [],
    shots: [{ part: "list", widths: BASE_WIDTH, keep: { selector: OVERVIEW_LIST_TOOLBAR, by: "start" } }],
    judgment: [CUT_VALUES, WORDS],
  },
];

// The namespace of the Clusters of the demo, and their addresses by the state that the entries of the demo give them
// (P7; TRY-IT.md).
export const DEMO_NAMESPACE = "default";
export const DEMO_CLUSTERS: Readonly<Record<string, string>> = {
  "demo-md": `${DEMO_NAMESPACE}/freelens-capi-md`,
  "demo-mp": `${DEMO_NAMESPACE}/freelens-capi-mp`,
};

// The kinds of the nodes of each tree of the demo whose details the walk opens, the node of each that `nodeByRole` picks,
// each photographed: every kind that the tree of each workload cluster holds, as the tree of the fixtures captured from
// a Cluster of the same template gives them, `healthy` for `freelens-capi-md`, both from the template
// `development` with kindnet applied by a ClusterResourceSet, and `machine-pools` for `freelens-capi-mp`, both from
// `development-mp` with no network add-on (`e2e/scripts/commands.mts`, `e2e/scripts/states.mts`; P7, P12).
export const DEMO_NODE_KINDS: Readonly<Record<string, readonly string[]>> = {
  "demo-md": [
    "Cluster",
    "DevCluster",
    "KubeadmControlPlane",
    "Machine",
    "DevMachine",
    "KubeadmConfig",
    "DevMachineTemplate",
    "MachineDeployment",
    "MachineSet",
    "KubeadmConfigTemplate",
    "ClusterClass",
    "ClusterResourceSet",
    "ClusterResourceSetBinding",
    "MachineHealthCheck",
  ],
  "demo-mp": [
    "Cluster",
    "DevCluster",
    "KubeadmControlPlane",
    "Machine",
    "DevMachine",
    "KubeadmConfig",
    "DevMachineTemplate",
    "MachinePool",
    "DevMachinePool",
    "ClusterClass",
    "MachineHealthCheck",
  ],
};

// The kinds of the nodes of the demo whose objects have no status, and so draw no mark in their details, which the
// rules of the colors and the contrast leave out, as on the cluster of the definitions (P10, "Every entry with a mark"):
// the templates and the binding of the ClusterResourceSet, as the model of the status reads them (`noStatusRule`); a
// unit case ties them to the objects of the fixtures captured from the same templates.
export const MARKLESS_KINDS: readonly string[] = [
  "DevMachineTemplate",
  "KubeadmConfigTemplate",
  "ClusterResourceSetBinding",
];

const SIDEBAR_ROOT: ViewRef = { field: "clusterPageMenus", id: "cluster-api" };
const SIDEBAR_CHILD: ViewRef = { field: "clusterPageMenus", id: "clusters", parentId: "cluster-api" };
const SIDEBAR_OVERVIEW: ViewRef = { field: "clusterPageMenus", id: "overview", parentId: "cluster-api" };

// The keyboard path runs on one entry of each place on the demo cluster, that of `freelens-capi-md`, but the sidebar
// and the overview, whose controls P11 does not name (P11).
function keyboardOn(state: string): readonly Rule[] {
  return state === "demo-md" ? ["keyboard"] : [];
}

// An entry of the demo cluster: as its counterpart on the cluster of the definitions, with the references followed
// on the details of both Clusters (P10), the keyboard path where `keyboardOn` gives it, no window of the fixtures, and
// the step of TRY-IT.md that marks it (P15).
function demo(entry: Omit<Entry, "cluster" | "window" | "expects">): Entry {
  return { ...entry, cluster: "demo", window: false, expects: [] };
}

// The entries of M1 on the demo cluster (P7), in the order of the walk: the sidebar, the page of the Clusters in the
// namespace of the demo, the details and the panel of each Cluster, the overview in that namespace, the tree of each
// Cluster as it opens and with every node expanded, and the details of one node of each kind of each tree, the object of
// that kind that belongs to the control plane (`nodeByRole`).
export const DEMO_ENTRIES: readonly Entry[] = [
  demo({
    view: SIDEBAR_ROOT,
    place: "sidebar",
    state: "demo",
    way: { page: "clusters" },
    namespaces: "demo",
    steps: [],
    parts: [{ text: "Cluster API" }],
    // The sidebar is the host's: no rule of P10 reads it, and the checks of P9 hold on it.
    rules: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: ["The icon of the sidebar, in a dark and in a light theme"],
    walkthrough: "Walk through the Clusters 1",
  }),
  demo({
    view: SIDEBAR_CHILD,
    place: "sidebar",
    state: "demo",
    way: { page: "clusters" },
    namespaces: "demo",
    // The child is drawn while its parent, the root entry, is expanded, which a new profile does not keep.
    steps: [{ expandParent: true }],
    parts: [{ text: "Workload Clusters" }],
    rules: [],
    // The entry of the page under the root entry, expanded, in a screenshot of its own.
    shots: [{ part: "clusters", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the Clusters 1",
  }),
  demo({
    view: SIDEBAR_OVERVIEW,
    place: "sidebar",
    state: "demo",
    // The overview open, so that its entry is the one that the sidebar marks; the root entry is expanded by the entry
    // before, so that the step clicks nothing, whose link would open the page of the Clusters.
    way: { page: "overview" },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: "Management Cluster" }],
    rules: [],
    shots: [{ part: "overview", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the overview 1",
  }),
  demo({
    view: CLUSTERS_PAGE,
    place: "clusters",
    state: "demo",
    way: { page: "clusters" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: CLUSTERS_COLUMNS }],
    rules: [
      "nested-links",
      "empty-cells",
      "one-line",
      "tooltips",
      "overlap",
      "raw-digits",
      "colors",
      "contrast",
      "keyboard",
    ],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the Clusters 1",
  }),
  ...Object.entries(DEMO_CLUSTERS).flatMap(([state, address]) => [
    demo({
      view: CLUSTERS_PAGE,
      place: "cluster-details",
      state,
      way: { page: "clusters", details: address },
      namespaces: "of-state",
      steps: [],
      parts: [{ text: `Cluster: ${address.split("/")[1]}` }, { role: "button", name: "Open the tree of this Cluster" }],
      rules: [
        "references",
        "nested-links",
        "empty-rows",
        "raw-digits",
        "overlap",
        "colors",
        "contrast",
        ...keyboardOn(state),
      ],
      shots: [{ widths: BASE_WIDTH }],
      judgment: [WORDS],
      walkthrough: "Walk through the Clusters 2",
    }),
    demo({
      view: CLUSTER_PANEL,
      place: "host-details",
      state,
      way: { hostList: "clusters.cluster.x-k8s.io", details: address },
      namespaces: "of-state",
      steps: [],
      parts: [{ role: "button", name: "Open the tree of this Cluster" }],
      rules: [
        "references",
        "nested-links",
        "empty-rows",
        "raw-digits",
        "overlap",
        "colors",
        "contrast",
        ...keyboardOn(state),
      ],
      shots: [{ widths: BASE_WIDTH }],
      judgment: [WORDS],
      walkthrough: "Walk through the Clusters 3",
    }),
  ]),
  // The overview in the namespace of the demo, its list on the Clusters that need a look, as TRY-IT.md opens it, with
  // the parts and the rules of the overview of every state on the cluster of the definitions (SPEC-0006, P2, P7).
  demo({
    view: OVERVIEW_PAGE,
    place: "overview",
    state: "demo",
    way: { page: "overview" },
    namespaces: "demo",
    steps: [],
    parts: [
      { testId: "capi-overview-panels" },
      { testId: "capi-overview-why" },
      { testId: "capi-overview-changes" },
      { testId: "capi-overview-providers" },
      { columns: OVERVIEW_COLUMNS },
    ],
    rules: ["nested-links", "empty-cells", "one-line", "tooltips", "overlap", "raw-digits", "colors", "contrast"],
    shots: [
      { widths: PAGE_WIDTHS },
      { part: "list", widths: BASE_WIDTH, keep: { selector: OVERVIEW_LIST_TOOLBAR, by: "start" } },
    ],
    judgment: [CUT_VALUES, WORDS, AT_A_GLANCE],
    walkthrough: "Walk through the overview 1",
  }),
  ...Object.entries(DEMO_CLUSTERS).flatMap(([state, address]) =>
    [false, true].map((expanded) =>
      demo({
        view: TREE_PAGE,
        place: "cluster-tree",
        state,
        way: { page: "cluster-tree", cluster: address },
        namespaces: "of-state",
        steps: expanded ? [{ expandAll: true }] : [],
        parts: [{ columns: TREE_COLUMNS }],
        rules: [
          "nested-links",
          "empty-cells",
          "one-line",
          "tooltips",
          "overlap",
          "raw-digits",
          "colors",
          "contrast",
          ...(expanded ? [] : keyboardOn(state)),
        ],
        shots: [expanded ? { part: "expanded", widths: BASE_WIDTH } : { widths: PAGE_WIDTHS }],
        judgment: [CUT_VALUES, WORDS],
        walkthrough: expanded ? "Walk through the tree of a Cluster 2" : "Walk through the tree of a Cluster 1",
      }),
    ),
  ),
  // On `freelens-capi-md` also the search with words that match, with its count, and the refresh (P7; TRY-IT.md).
  ...(
    [
      [{ searchMatching: "freelens-capi-md" }, "search"],
      [{ refresh: true }, "refreshed"],
    ] as const
  ).map(([step, part]) =>
    demo({
      view: TREE_PAGE,
      place: "cluster-tree",
      state: "demo-md",
      way: { page: "cluster-tree", cluster: DEMO_CLUSTERS["demo-md"] },
      namespaces: "of-state",
      steps: [step],
      parts: [{ columns: TREE_COLUMNS }],
      rules: ["nested-links", "empty-cells", "one-line", "tooltips", "overlap", "raw-digits", "colors", "contrast"],
      shots: [{ part, widths: BASE_WIDTH }],
      judgment: [CUT_VALUES, WORDS],
      walkthrough: "Walk through the tree of a Cluster 4",
    }),
  ),
  ...Object.entries(DEMO_CLUSTERS).flatMap(([state, address]) =>
    (DEMO_NODE_KINDS[state] ?? []).map((kind, index) =>
      demo({
        view: TREE_PAGE,
        place: "node-details",
        state,
        way: { page: "cluster-tree", cluster: address },
        namespaces: "of-state",
        steps: [{ nodeOf: kind, byRole: true }],
        parts: nodePartsOf(kind),
        rules: [
          "references",
          "nested-links",
          "empty-rows",
          "raw-digits",
          "overlap",
          ...(MARKLESS_KINDS.includes(kind) ? [] : (["colors", "contrast"] as const)),
          ...(index === 0 ? keyboardOn(state) : []),
        ],
        shots: [{ part: kind.toLowerCase(), widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
        judgment: [WORDS],
        walkthrough: "Walk through the tree of a Cluster 3",
      }),
    ),
  ),
];

// Every entry of the catalog: those of the cluster of the definitions, the overview among them, then those of the demo
// cluster (P7).
export const CATALOG: readonly Entry[] = [...DEFINITIONS_ENTRIES, ...OVERVIEW_ENTRIES, ...DEMO_ENTRIES];

// The places that are opened on every state of the fixtures: the page of the Clusters, through its one entry
// `every-state`, the details of a Cluster and the tree (P5, P7).
export const EVERY_STATE_PLACES: readonly Place[] = ["clusters", "cluster-details", "cluster-tree"];

// The registrations that no entry opens yet, each with the pull request that brings its entries. The cases of the
// registrations accept them with no entry, and fail on one of them that has an entry, or that is not registered; and
// the list ends with the session of the walk of the demo, `PENDING_UNTIL`, whose file fails a unit case while a view of
// M1 is pending. Of M1 none is: the walk of the demo, joined with the sessions of the overview, opens the page of the
// overview and its entry of the sidebar on the demo cluster (P7, P17). The page of the Machines, its entry of the
// sidebar (SPEC-0008, P10) and the panel of the Machines in the details of the host (SPEC-0008, "The details") are
// pending until the third pull request of SPEC-0008, which brings their sessions and their entries of the pass. The
// page of the MachinePools and its entry of the sidebar (SPEC-0010, P10) are pending until the third pull request of
// SPEC-0010, which brings theirs (SPEC-0010, "Pull requests", 1; "The pass of SPEC-0007").
export const PENDING_UNTIL = "integration/__tests__/pre-review-real.tests.ts";

const MACHINES_PENDING = "the third pull request of SPEC-0008, the sessions of the page of the Machines";

const MACHINE_POOLS_PENDING = "the third pull request of SPEC-0010, the sessions of the page of the MachinePools";

export const PENDING_VIEWS: Readonly<Record<string, string>> = {
  "clusterPages machines": MACHINES_PENDING,
  "clusterPageMenus machines under cluster-api": MACHINES_PENDING,
  "kubeObjectDetailItems Machine cluster.x-k8s.io/v1beta2": MACHINES_PENDING,
  "clusterPages machine-pools": MACHINE_POOLS_PENDING,
  "clusterPageMenus machine-pools under cluster-api": MACHINE_POOLS_PENDING,
};

// The proof of a state that no walk opens: a test file and a case that it holds, by the words of its title, or a
// session that an approved spec gives and that is not in the repository yet (P7).
export type Proof =
  | { readonly file: string; readonly test: string }
  | { readonly pending: string; readonly file: string; readonly rule: string };

// A state that no walk reaches, why, and what proves it (P7).
export interface NotOpened {
  readonly state: string;
  readonly why: string;
  readonly proofs: readonly Proof[];
}

export const NOT_OPENED: readonly NotOpened[] = [
  {
    state: "Restricted and Partial, on the page of the Clusters and on the tree",
    why: "They need a second identity, which a session makes on the cluster of the definitions",
    proofs: [
      {
        file: "integration/__tests__/clusters-restricted.tests.ts",
        test: "case 1: the Clusters refused in the namespace of paused alone give Partial, over the whole cluster and in both namespaces Restricted (P25, P26)",
      },
      {
        file: "integration/__tests__/clusters-restricted.tests.ts",
        test: "case 5: the Clusters refused in the namespace of healthy, the tree of its Cluster says in its place that the user may not list them, with the message of the answer and the permission (SPEC-0005, P19)",
      },
    ],
  },
  {
    state: "The row Tenant as a link, with the details of the host of the tenant",
    why: "It needs the Kamaji extension installed beside this one",
    proofs: [
      {
        file: "integration/__tests__/clusters-kamaji.tests.ts",
        test: "links the tenant from the details of the Cluster of kamaji-healthy",
      },
    ],
  },
  {
    state: "Checking",
    why: "It lasts a moment",
    proofs: [
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "say, under the title alone, that the host is checking, that Cluster API is not installed, or is older",
      },
      {
        file: "src/renderer/pages/cluster-tree-page.test.tsx",
        test: "says, under its title alone, that the host is checking, that Cluster API is not installed, or is older",
      },
    ],
  },
  {
    state: "Loading",
    why: "It lasts a moment",
    proofs: [
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "show the spinner in the place of the marks whose inputs are still loading, never a mark computed without them",
      },
      {
        file: "src/renderer/pages/cluster-tree-page.test.tsx",
        test: "shows the spinner of the host in the place of the tree until the first load of every kind has ended, and no row before",
      },
      {
        file: "src/renderer/details/cluster-details-v1beta2.test.tsx",
        test: "shows the spinner, never Unknown, in the place of the marks whose inputs are still loading",
      },
      {
        file: "src/renderer/details/cluster-details-v1beta2.test.tsx",
        test: "show the spinner while the Clusters of its namespace are not read",
      },
    ],
  },
  {
    state: "Not installed, and an older Cluster API",
    why: "Both clusters of the pass serve Clusters at v1beta2",
    proofs: [
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "say, under the title alone, that the host is checking, that Cluster API is not installed, or is older",
      },
      {
        file: "src/renderer/pages/cluster-tree-page.test.tsx",
        test: "says, under its title alone, that the host is checking, that Cluster API is not installed, or is older",
      },
    ],
  },
  {
    state: "Failed, a refresh that failed, Stale, Not followed",
    why: "They need an API server that fails, or a list that the host does not follow",
    proofs: [
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "say Failed in the place of the rows when every namespace failed, not all refused",
      },
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "leave out of a refresh that failed what it could not read, and say when and why (P26)",
      },
      {
        file: "src/common/views/cluster-cells.test.ts",
        test: "says stale with each cause and when it began, and counts the MachinePools of unknown health",
      },
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "say above the layout, with rows and without, that the host reads the list once and does not follow it (P34)",
      },
      {
        file: "src/renderer/pages/cluster-tree-page.test.tsx",
        test: "says in the place of the tree that the Clusters could not be read again when a refresh of them fails, never Restricted",
      },
    ],
  },
  {
    state: "A render error",
    why: "It needs a defect",
    proofs: [
      {
        file: "src/renderer/index.test.tsx",
        test: "render the page inside the error boundary of the template, which keeps an error of the page in its place",
      },
      {
        file: "src/renderer/index.test.tsx",
        test: "render the page of the tree inside the error boundary of the template",
      },
      {
        file: "src/renderer/index.test.tsx",
        test: "render the panel inside the error boundary of the template, which keeps an error of the panel in its place",
      },
    ],
  },
];

// The states of the fixtures that an entry opens: every state for the page with the namespaces of every state
// selected, its own state for an entry of a state of the fixtures, and none otherwise.
export function statesOpenedBy(entry: Entry): string[] {
  if (entry.state === "every-state") return SET_STATES.map((state) => state.name);
  return SET_STATES.some((state) => state.name === entry.state) ? [entry.state] : [];
}

// Each state of the fixtures that a place opened on every state does not open (P5).
export function everyStateProblems(
  catalog: readonly Entry[] = CATALOG,
  places: readonly Place[] = EVERY_STATE_PLACES,
): string[] {
  return places.flatMap((place) => {
    const opened = new Set(catalog.filter((entry) => entry.place === place).flatMap(statesOpenedBy));

    return SET_STATES.filter((state) => !opened.has(state.name)).map(
      (state) => `The place ${place} does not open the state ${state.name}`,
    );
  });
}

// The name of an entry in the problems of its checks: its place, its state, and the part that its first screenshot
// names, so that the tree of a state as it opens and with every node expanded, or two nodes of one state, are told
// apart; a second screenshot of the entry, such as the list of the overview below the fold, leaves it as it is.
export function entryName(entry: Entry): string {
  const part = entry.shots[0]?.part;

  return part === undefined ? `${entry.place} ${entry.state}` : `${entry.place} ${entry.state} ${part}`;
}

// The file of a screenshot of an entry, inside the folder of its theme: `<place>-<state>[-<part>][-<width>].png`,
// the width absent at 1280 (P12).
export function shotName(entry: Entry, shot: Shot, width: ShotWidth): string {
  return `${[entry.place, entry.state, shot.part, width === 1280 ? undefined : String(width)].filter((word) => word !== undefined).join("-")}.png`;
}

// Every file of the screenshots of the catalog, in the order of the entries.
export function shotNames(entries: readonly Entry[] = CATALOG): string[] {
  return entries.flatMap((entry) =>
    entry.shots.flatMap((shot) => shot.widths.map((width) => shotName(entry, shot, width))),
  );
}

// A registration as the host holds it, as plain data: the fields that tell a view (H6).
export interface Registration {
  readonly id?: string;
  readonly parentId?: string;
  readonly kind?: string;
  readonly apiVersions?: readonly string[];
}

// The names of the registrations of one field that holds views, and what is wrong with them: two of a page or an entry
// of the sidebar with no id would share the address or the id of the extension (H6).
function namesOf(field: ViewField, registrations: readonly Registration[]): { names: string[]; problems: string[] } {
  const names: string[] = [];
  const problems: string[] = [];

  for (const registration of registrations) {
    let view: ViewRef;

    if (field === "clusterPages") view = { field, id: registration.id };
    else if (field === "clusterPageMenus") view = { field, id: registration.id, parentId: registration.parentId };
    else {
      const kind = registration.kind ?? "";
      const apiVersions = registration.apiVersions ?? [];
      // The registrations before it of the same kind and the same versions, by their names, whole: the versions of
      // another may start with these.
      const base = viewName({ field, kind, apiVersions });
      const same = names.filter((name) => name === base || name.startsWith(`${base} #`)).length;

      view = { field, kind, apiVersions, index: same + 1 };
    }

    const name = viewName(view);

    if ((field === "clusterPages" || field === "clusterPageMenus") && registration.id === undefined) {
      if (names.some((each) => each.startsWith(`${field} with no id`))) {
        problems.push(
          `${field} holds a second registration with no id, which would share the address or the id of the extension`,
        );
        continue;
      }
    }
    names.push(name);
  }
  return { names, problems };
}

// What differs between the registrations of an extension and the catalog (P5), from the fields of the extension that
// it built, by their names, each with its registrations: a field that is not empty and that the catalog does not know,
// a registration of a field of views with no entry, a registration of a field of views that no entry names, an entry
// that names a registration that is not there, a view listed as pending that has an entry, and a view listed as
// pending that is not registered any longer.
export function registrationProblems(
  fields: Readonly<Record<string, readonly unknown[]>>,
  catalog: readonly Entry[] = CATALOG,
  pending: Readonly<Record<string, string>> = PENDING_VIEWS,
): string[] {
  const problems: string[] = [];
  const registered = new Set<string>();

  for (const [field, registrations] of Object.entries(fields)) {
    if (registrations.length === 0 || field in SILENT_FIELDS) continue;
    if (!(VIEW_FIELDS as readonly string[]).includes(field)) {
      problems.push(`The field ${field} registers ${registrations.length}, and the catalog does not know it`);
      continue;
    }

    const { names, problems: ofField } = namesOf(field as ViewField, registrations as readonly Registration[]);

    problems.push(...ofField);
    for (const name of names) registered.add(name);
  }

  const named = new Set(catalog.map((entry) => viewName(entry.view)));

  for (const name of registered) {
    if (!named.has(name) && pending[name] === undefined) problems.push(`The registration ${name} has no entry`);
    if (named.has(name) && pending[name] !== undefined) {
      problems.push(`The registration ${name} has an entry and is still listed as pending: ${pending[name]}`);
    }
  }
  for (const name of named) {
    if (!registered.has(name)) problems.push(`An entry names the registration ${name}, which is not there`);
  }
  for (const name of Object.keys(pending)) {
    if (!registered.has(name)) problems.push(`The view ${name} is listed as pending and is not registered`);
  }
  return problems;
}

// What is wrong with the proofs of the states that no walk opens (P7), given how to read a file of the repository by
// its path, `undefined` for a file that is not there: a proof whose file is not there, or does not hold its case, and a
// pending proof whose file is there, which its rule should have turned into a proof by now.
export function proofProblems(notOpened: readonly NotOpened[], read: (file: string) => string | undefined): string[] {
  return notOpened.flatMap(({ state, proofs }) => [
    ...(proofs.length === 0 ? [`${state}: no proof`] : []),
    ...proofs.flatMap((proof) => {
      const text = read(proof.file);

      if ("pending" in proof) {
        return text === undefined ? [] : [`${state}: the pending proof ${proof.file} is there: ${proof.rule}`];
      }
      if (text === undefined) return [`${state}: the proof ${proof.file} is not there`];
      return text.includes(proof.test) ? [] : [`${state}: ${proof.file} holds no case "${proof.test}"`];
    }),
  ]);
}

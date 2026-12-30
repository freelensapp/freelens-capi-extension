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
// which the walk opens there alone (P7), and those of the page of the Machines of SPEC-0008, its details, the filter by
// Cluster of its P2 and the panel of the Machines in the details of the host, which the pull request of its sessions
// adds ("Changes to the approved specs"), those of the pages of the MachineDeployments and of the MachineSets of
// SPEC-0009, their details, their panels and the page of the Machines under the chip of a MachineDeployment, which the
// pull request of their sessions adds (SPEC-0009, "Pull requests", 7), those of the page of the MachinePools of
// SPEC-0010, its details and its panel, which the pull request of its sessions adds the same way (SPEC-0010, "The pass
// of SPEC-0007"), those of the page of the control planes of SPEC-0011, its details, those of a
// KubeadmControlPlaneTemplate, its panel and the node of a control plane in the tree, which that of its sessions adds
// (SPEC-0011, "The pass of SPEC-0007"), those of the page of the ClusterClasses of SPEC-0012, its details, its panel
// and the page of the Clusters under the chip of a class, which that of its sessions adds (SPEC-0012, "The pass of
// SPEC-0007"), those of the page of the providers of SPEC-0016 and of its details, which that of its sessions adds, and
// those of the page of the ClusterResourceSets of SPEC-0014, its details, its panel and its node of the tree, which the
// pull request of its details adds (SPEC-0014, "Pull requests", 3), those of the pages of the health checks and of the
// drain rules of SPEC-0013, their details, their panels, the node of a check in the tree and the page of the Machines
// under the chip of each kind, which that of their sessions adds (SPEC-0013, "In Freelens, on the definitions and the
// fixtures"), and those of the pages of the IP addresses and of the runtime extensions of SPEC-0015, their details and
// the panels of their three kinds, which that of their sessions adds (SPEC-0015, "Pull requests", 5). A view that no
// entry opens yet is listed as pending, with the pull request that brings it (`PENDING_VIEWS`): none is. None
// of M1 is: the page of the overview of SPEC-0006 came to `main` before this part, its entries on the cluster of the
// definitions with the pull request of its sessions, which landed after it, and its entries on the demo cluster, the
// page and its entry of the sidebar, with the walk of the demo, joined with it (P17).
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
  | "overview"
  | "machines"
  | "machine-details"
  | "machine-deployments"
  | "machine-deployment-details"
  | "machine-sets"
  | "machine-set-details"
  | "machine-pools"
  | "machine-pool-details"
  | "control-planes"
  | "control-plane-details"
  | "cluster-classes"
  | "cluster-class-details"
  | "machine-health-checks"
  | "machine-health-check-details"
  | "machine-drain-rules"
  | "machine-drain-rule-details"
  | "providers"
  | "provider-details"
  | "cluster-resource-sets"
  | "cluster-resource-set-details"
  | "ip-addresses"
  | "ip-address-details"
  | "runtime-extensions"
  | "extension-config-details"
  | "action";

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
  clusterFrameComponents:
    "The confirmation of the actions draws nothing until an action opens it, from the view that holds its button: the entry of the place action is one of that view (SPEC-0018); what receives the visits draws nothing (SPEC-0023)",
};

// The registrations that draw nothing on the clusters that the walk opens, by their names, each with the reason and the
// session that shows them.
export const SILENT_VIEWS: Readonly<Record<string, string>> = {
  "kubeObjectDetailItems Node v1":
    "It draws nothing on a Node with no annotation of a Cluster, as the Nodes of the clusters of the walk are: the session of the actions reads it (SPEC-0023, P2, D3)",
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
  // The page of the Machines in `default` as its entry of the sidebar opens it (SPEC-0008, P10).
  ["sidebar-demo-machines.png", "machines-demo.png"],
  // The page of the MachineDeployments and that of the MachineSets in `default`, each as its entry of the sidebar opens
  // it (SPEC-0009, "The pages and their sidebar entries").
  ["sidebar-demo-machine-deployments.png", "machine-deployments-demo.png"],
  ["sidebar-demo-machine-sets.png", "machine-sets-demo.png"],
  // The page of the MachinePools in `default` as its entry of the sidebar opens it (SPEC-0010, P10).
  ["sidebar-demo-machine-pools.png", "machine-pools-demo.png"],
  // The page of the control planes in `default` as its entry of the sidebar opens it (SPEC-0011, P6).
  ["sidebar-demo-control-planes.png", "control-planes-demo.png"],
  // The page of the ClusterClasses in `default` as its entry of the sidebar opens it (SPEC-0012, P3).
  ["sidebar-demo-cluster-classes.png", "cluster-classes-demo.png"],
  // The page of the health checks and that of the drain rules in `default`, each as its entry of the sidebar opens it
  // (SPEC-0013, P1).
  ["sidebar-demo-machine-health-checks.png", "machine-health-checks-demo.png"],
  ["sidebar-demo-machine-drain-rules.png", "machine-drain-rules-demo.png"],
  // The page of the providers with the namespace of the demo as its entry of the sidebar opens it (SPEC-0016, P12).
  ["sidebar-demo-providers.png", "providers-demo.png"],
  // The page of the ClusterResourceSets in `default` as its entry of the sidebar opens it (SPEC-0014, P1).
  ["sidebar-demo-cluster-resource-sets.png", "cluster-resource-sets-demo.png"],
  // The page of the IP addresses and that of the runtime extensions, each as its entry of the sidebar opens it
  // (SPEC-0015, "Two pages").
  ["sidebar-demo-ip-addresses.png", "ip-addresses-demo.png"],
  ["sidebar-demo-runtime-extensions.png", "runtime-extensions-demo.png"],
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

// The row Count of the section Nodes of the details of a MachinePool, below the fold of the drawer, which the screenshot
// of the pool of 30 keeps at the top of the window, the names of its Nodes under it (P12; SPEC-0010, P8). The row and not
// the section, which is taller than the window once it is open and never shows to its bottom.
export const POOL_NODE_COUNT = '[data-testid="capi-machine-pool-node-count"]';

// What an entry opens: the page of the Clusters, with the Cluster whose details are open or the ClusterClass of its
// filter (SPEC-0012, P4); the page of the tree, with its Cluster and the node whose details are open; the overview, with
// the value of its filter; the page of the Machines, with the Cluster of its filter, the owner whose Machines alone it
// lists, `<group>/<kind>/<namespace>/<name>` (SPEC-0010, P3), the MachineHealthCheck or the MachineDrainRule of its two
// other filters (SPEC-0013, P8), and the Machine whose details are open (SPEC-0008, P2); the
// page of the MachineDeployments or that of the MachineSets, each with the Cluster of its filter and the object whose
// details are open (SPEC-0009, P5); the page of the MachinePools, with the Cluster of its filter and the MachinePool
// whose details are open (SPEC-0010, "The page and its sidebar entry"); the page of the control planes, with the
// Cluster of its filter and the control plane or the template whose details are open,
// `<group>/<Kind>/<namespace>/<name>` (SPEC-0011, P7); the page of the ClusterClasses, with the class whose details are
// open (SPEC-0012, P2); the page of the health checks or that of the drain rules, each with the Cluster of its filter
// and the object whose details are open (SPEC-0013, P1); the page of the providers, with the manifest label of the
// provider whose details are open
// (SPEC-0016, P12); the page of the ClusterResourceSets, with the Cluster of its filter and the set whose details are
// open (SPEC-0014, P3); the page of the IP addresses, with the Cluster of its filter and the claim whose details are
// open, or the address, `address/<namespace>/<name>`, and that of the runtime extensions, with the name of the
// ExtensionConfig whose details are open (SPEC-0015, "Two pages"); or the list of the host for the Clusters, for the
// Machines, for the MachineDeployments, for the MachineSets, for the MachinePools, for the KubeadmControlPlanes, for the
// ClusterClasses, for the MachineHealthChecks, for the MachineDrainRules, for the ClusterResourceSets, for the
// IPAddressClaims, for the IPAddresses or for the ExtensionConfigs, with the details of the host of an object of the
// kind, `<namespace>/<name>`, or the name alone for a kind with no namespace, where the panel of the extension opens
// (P7). A parameter is written as the address holds it. The details of a Machine, of a MachineDeployment, of a
// MachineSet, of a MachinePool, of a control plane or of a health check of the demo, whose names are random, are named by
// a step, `machineOf`, `replicasOf`, `machinePoolOf`, `controlPlaneOf` or `healthCheckOf`, and not by the way.
export type Way =
  | { readonly page: "clusters"; readonly details?: string; readonly class?: string }
  | { readonly page: "cluster-tree"; readonly cluster?: string; readonly details?: string }
  | { readonly page: "overview"; readonly show?: string }
  | {
      readonly page: "machines";
      readonly cluster?: string;
      readonly owner?: string;
      readonly healthCheck?: string;
      readonly drainRule?: string;
      readonly details?: string;
    }
  | {
      readonly page: "machine-deployments" | "machine-sets";
      readonly cluster?: string;
      readonly details?: string;
    }
  | { readonly page: "machine-pools"; readonly cluster?: string; readonly details?: string }
  | { readonly page: "control-planes"; readonly cluster?: string; readonly details?: string }
  | { readonly page: "cluster-classes"; readonly details?: string }
  | {
      readonly page: "machine-health-checks" | "machine-drain-rules";
      readonly cluster?: string;
      readonly details?: string;
    }
  | { readonly page: "providers"; readonly details?: string }
  | { readonly page: "cluster-resource-sets"; readonly cluster?: string; readonly details?: string }
  | { readonly page: "ip-addresses"; readonly cluster?: string; readonly details?: string }
  | { readonly page: "runtime-extensions"; readonly details?: string }
  | { readonly hostList: "clusters.cluster.x-k8s.io"; readonly details: string }
  | { readonly hostList: "machines.cluster.x-k8s.io"; readonly details?: string }
  | {
      readonly hostList: "machinedeployments.cluster.x-k8s.io" | "machinesets.cluster.x-k8s.io";
      readonly details: string;
    }
  | { readonly hostList: "machinepools.cluster.x-k8s.io"; readonly details: string }
  | { readonly hostList: "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io"; readonly details: string }
  | { readonly hostList: "clusterclasses.cluster.x-k8s.io"; readonly details: string }
  | {
      readonly hostList: "machinehealthchecks.cluster.x-k8s.io" | "machinedrainrules.cluster.x-k8s.io";
      readonly details: string;
    }
  | { readonly hostList: "clusterresourcesets.addons.cluster.x-k8s.io"; readonly details: string }
  | {
      readonly hostList: "ipaddressclaims.ipam.cluster.x-k8s.io" | "ipaddresses.ipam.cluster.x-k8s.io";
      readonly details: string;
    }
  | { readonly hostList: "extensionconfigs.runtime.cluster.x-k8s.io"; readonly details: string };

// The role of a Machine as the column Role of the page of the Machines writes it (SPEC-0008, "The list").
export type MachineRole = "Control plane" | "Worker";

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
  // On the demo cluster, the details of a Machine of a Cluster, `<namespace>/<name>`, by its role: the first row of that
  // Cluster and that role in the default order of the page of the Machines, read in the frame, whose details open on
  // the page by its parameter `details`, or in the host by the address of its details there, as the way of the entry
  // says; the names of the Machines of the demo hold a random suffix of their own in each demo cluster.
  | { readonly machineOf: { readonly cluster: string; readonly role: MachineRole } }
  // On the demo cluster, the details of the MachineDeployment or of the MachineSet of a Cluster, `<namespace>/<name>`:
  // the first row of that Cluster in the default order of the page of the kind, read in the frame, whose details open
  // on that page by its parameter `details`; the names of both hold a random suffix of their own in each demo cluster.
  | { readonly replicasOf: { readonly kind: "MachineDeployment" | "MachineSet"; readonly cluster: string } }
  // On the demo cluster, the details of the MachinePool of a Cluster, `<namespace>/<name>`: the first row of that Cluster
  // in the default order of the page of the MachinePools, read in the frame, whose details open on the page by its
  // parameter `details`; the name of a MachinePool of a topology holds a random suffix of its own in each demo cluster.
  | { readonly machinePoolOf: { readonly cluster: string } }
  // On the demo cluster, the details of the control plane of a Cluster, `<namespace>/<name>`: the row of that Cluster
  // on the page of the control planes, read in the frame, whose details open on the page by its parameter `details`;
  // the name of a control plane of a topology holds a random suffix of its own in each demo cluster.
  | { readonly controlPlaneOf: { readonly cluster: string } }
  // On the demo cluster, the details of the MachineHealthCheck of the workers of a Cluster, `<namespace>/<name>`: the
  // row of the page of the health checks that has the name of the MachineDeployment of that Cluster, which the topology
  // gives to its check (cluster-api-v1.15.1:exp/topology/desiredstate/desired_state.go:1686-1693), and which
  // holds a random suffix of its own in each demo cluster.
  | { readonly healthCheckOf: { readonly cluster: string } }
  // The parents of an entry of the sidebar expanded, the root entry and the group that holds it (SPEC-0008, P10), each of
  // which the host draws closed in a new profile and which alone draws its children
  // (freelens:packages/core/src/renderer/components/layout/sidebar-item.tsx:36-117, at v2.2.0).
  | { readonly expandParent: true }
  // The button Scale of the details that the way of the entry opens, which opens the confirmation (SPEC-0018, P2). The
  // walk types nothing there and never confirms: it leaves with Escape (`leaveEntry`).
  | { readonly scale: true }
  // The bin in the toolbar of the details of a Cluster, which opens the confirmation of its deletion (SPEC-0026, P1): the
  // walk types no name there and never confirms, and leaves with Escape too.
  | { readonly deletion: true }
  // The button Upgrade of the details of a Cluster, in the same way: no version is asked there (SPEC-0025, P2).
  | { readonly upgrade: true }
  // The round button of the page of the Clusters, which opens the form that creates a Cluster, in the confirmation
  // (SPEC-0024, P1). The walk types nothing there and never confirms: it leaves with Escape (`leaveEntry`).
  | { readonly create: true }
  // The button "More actions" in the toolbar of the details of a Machine, which opens the menu of its marks (SPEC-0021,
  // P1). It asks the cluster nothing. The walk presses no item, and leaves with Escape, which closes the menu alone.
  | { readonly marks: true };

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

export const TREE_COLUMNS = [
  "Name",
  "Replicas",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Events",
  "Age",
] as const;

// The ids of the heads of the columns of the list of the overview, whose cells the rule of the empty cells reads
// (SPEC-0006, P6).
export const OVERVIEW_COLUMN_IDS = ["name", "namespace", "where", "activity", "condition", "status", "age"] as const;

// The titles of the columns of the list of the overview, as the walk reads them from the head of that list alone, apart
// from the tables of its parts (SPEC-0006, P6).
export const OVERVIEW_COLUMNS = ["Name", "Namespace", "Where", "Activity", "Condition", "Status", "Age"] as const;

// The titles of the columns of the page of the Machines, in their order, as its session reads them (SPEC-0008, "The
// list"; `MACHINE_COLUMNS` of `integration/__tests__/machines-page.ts`, which a unit case compares).
export const MACHINES_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Role",
  "Node",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the Machines, whose cells the rule of the empty cells reads: every
// column, never the cell of the menu, which the page keeps empty on purpose, as on the page of the Clusters (P10).
export const MACHINES_COLUMN_IDS = [
  "name",
  "namespace",
  "cluster",
  "role",
  "node",
  "version",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The titles of the columns of the page of the MachineDeployments, in their order, as its session reads them
// (SPEC-0009, "The lists"; `MACHINE_DEPLOYMENT_COLUMNS` of `integration/__tests__/machine-deployments-page.ts`, which a
// unit case compares).
export const MACHINE_DEPLOYMENTS_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Replicas",
  "Up to date",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the MachineDeployments, whose cells the rule of the empty cells
// reads: every column, never the cell of the menu, as on the page of the Machines (P10).
export const MACHINE_DEPLOYMENTS_COLUMN_IDS = [
  "name",
  "namespace",
  "cluster",
  "replicas",
  "up-to-date",
  "version",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The titles of the columns of the page of the MachineSets, the same way (`MACHINE_SET_COLUMNS` of the same module).
export const MACHINE_SETS_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "MachineDeployment",
  "Revision",
  "Replicas",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the MachineSets, as those of the MachineDeployments.
export const MACHINE_SETS_COLUMN_IDS = [
  "name",
  "namespace",
  "cluster",
  "machine-deployment",
  "revision",
  "replicas",
  "version",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The titles of the columns of the page of the MachinePools, in their order, as its session reads them (SPEC-0010, "The
// list"; `MACHINE_POOL_COLUMNS` of `integration/__tests__/machine-pools-page.ts`, which a unit case compares).
export const MACHINE_POOLS_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Replicas",
  "Nodes",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the MachinePools, whose cells the rule of the empty cells reads:
// every column, never the cell of the menu, as on the page of the Machines (P10).
export const MACHINE_POOLS_COLUMN_IDS = [
  "name",
  "namespace",
  "cluster",
  "replicas",
  "nodes",
  "version",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The titles of the columns of the page of the control planes, in their order, as its session reads them (SPEC-0011, "The
// list"; `CONTROL_PLANE_COLUMNS` of `integration/__tests__/control-planes-page.ts`, which a unit case compares).
export const CONTROL_PLANES_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Kind",
  "Replicas",
  "Version",
  "Initialized",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the control planes, whose cells the rule of the empty cells reads:
// every column, never the cell of the menu, as on the page of the Machines (P10).
export const CONTROL_PLANES_COLUMN_IDS = [
  "name",
  "namespace",
  "cluster",
  "kind",
  "replicas",
  "version",
  "initialized",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The titles of the columns of the page of the ClusterClasses, in their order, as its session reads them (SPEC-0012, "The
// list"; `CLUSTER_CLASS_COLUMNS` of `integration/__tests__/cluster-classes-page.ts`, which a unit case compares).
export const CLUSTER_CLASSES_COLUMNS = [
  "Name",
  "Namespace",
  "Clusters",
  "Infrastructure",
  "Control plane",
  "Workers",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the ClusterClasses, whose cells the rule of the empty cells reads:
// every column, never the cell of the menu, as on the page of the Machines (P10).
export const CLUSTER_CLASSES_COLUMN_IDS = [
  "name",
  "namespace",
  "clusters",
  "infrastructure",
  "control-plane",
  "workers",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The titles of the columns of the page of the health checks, in their order, as its session reads them (SPEC-0013, P2;
// `HEALTH_CHECK_COLUMNS` of `integration/__tests__/health-checks-page.ts`, which a unit case compares).
export const MACHINE_HEALTH_CHECKS_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Targets",
  "Unhealthy",
  "Remediation",
  "Activity",
  "Condition",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the health checks, whose cells the rule of the empty cells reads:
// every column, never the cell of the menu, as on the page of the Machines (P10).
export const MACHINE_HEALTH_CHECKS_COLUMN_IDS = [
  "name",
  "namespace",
  "cluster",
  "targets",
  "unhealthy",
  "remediation",
  "activity",
  "condition",
  "age",
] as const;

// The titles of the columns of the page of the drain rules, the same way (SPEC-0013, P9; `DRAIN_RULE_COLUMNS` of the
// same module), and the ids of their heads.
export const MACHINE_DRAIN_RULES_COLUMNS = [
  "Name",
  "Namespace",
  "Behavior",
  "Order",
  "Machines",
  "Pods",
  "Age",
] as const;
export const MACHINE_DRAIN_RULES_COLUMN_IDS = [
  "name",
  "namespace",
  "behavior",
  "order",
  "machines",
  "pods",
  "age",
] as const;

// The titles of the columns of the page of the providers, in their order, as its session reads them (SPEC-0016, "The page
// and its list"; `PROVIDER_COLUMNS` of `integration/__tests__/providers-page.ts`, which a unit case compares). The page
// draws the plain table of the host, whose heads carry no id, so that the rule of the empty cells takes these too, as it
// does those of the tree (P10).
export const PROVIDERS_COLUMNS = [
  "Name",
  "Version",
  "Namespace",
  "Recorded by",
  "Clusters",
  "Controller",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The titles of the columns of the page of the ClusterResourceSets, in their order, as its session reads them (SPEC-0014,
// P2; `CLUSTER_RESOURCE_SET_COLUMNS` of `integration/__tests__/cluster-resource-sets-page.ts`, which a unit case
// compares).
export const CLUSTER_RESOURCE_SETS_COLUMNS = [
  "Name",
  "Namespace",
  "Clusters",
  "Resources",
  "Strategy",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the ClusterResourceSets, whose cells the rule of the empty cells
// reads: every column, never the cell of the menu, as on the page of the Machines (P10).
export const CLUSTER_RESOURCE_SETS_COLUMN_IDS = [
  "name",
  "namespace",
  "clusters",
  "resources",
  "strategy",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The titles of the columns of the page of the IP addresses, in their order, as its session reads them (SPEC-0015, P1;
// `IP_ADDRESS_COLUMNS` of `integration/__tests__/ip-addresses-page.ts`, which a unit case compares).
export const IP_ADDRESSES_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Machine",
  "Pool",
  "Address",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The ids of the heads of the columns of the page of the IP addresses, whose cells the rule of the empty cells reads:
// every column, never the cell of the menu, as on the page of the Machines (P10).
export const IP_ADDRESSES_COLUMN_IDS = [
  "name",
  "namespace",
  "cluster",
  "machine",
  "pool",
  "address",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// Those of the page of the runtime extensions (SPEC-0015, P10; `EXTENSION_CONFIG_COLUMNS` of
// `integration/__tests__/runtime-extensions-page.ts`), whose kind has no namespace.
export const RUNTIME_EXTENSIONS_COLUMNS = [
  "Name",
  "Endpoint",
  "Handlers",
  "Namespaces",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

export const RUNTIME_EXTENSIONS_COLUMN_IDS = [
  "name",
  "endpoint",
  "handlers",
  "namespaces",
  "activity",
  "condition",
  "status",
  "age",
] as const;

// The registrations of M1 (R7), those of the Machines of SPEC-0008, those of the MachineDeployments and of the
// MachineSets of SPEC-0009, those of the MachinePools of SPEC-0010, those of the control planes of SPEC-0011, those of
// the ClusterClasses of SPEC-0012, those of the health checks and of the drain rules of SPEC-0013, those of the
// providers of SPEC-0016, those of the ClusterResourceSets of SPEC-0014 and those of the IP addresses and of the runtime
// extensions of SPEC-0015, as the entries name them.
const CLUSTERS_PAGE: ViewRef = { field: "clusterPages", id: "clusters" };
const TREE_PAGE: ViewRef = { field: "clusterPages", id: "cluster-tree" };
const OVERVIEW_PAGE: ViewRef = { field: "clusterPages", id: "overview" };
const CLUSTER_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "Cluster",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const MACHINES_PAGE: ViewRef = { field: "clusterPages", id: "machines" };
const MACHINE_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "Machine",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const MACHINE_DEPLOYMENTS_PAGE: ViewRef = { field: "clusterPages", id: "machine-deployments" };
const MACHINE_DEPLOYMENT_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "MachineDeployment",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const MACHINE_SETS_PAGE: ViewRef = { field: "clusterPages", id: "machine-sets" };
const MACHINE_SET_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "MachineSet",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const MACHINE_POOLS_PAGE: ViewRef = { field: "clusterPages", id: "machine-pools" };
const MACHINE_POOL_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "MachinePool",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const CONTROL_PLANES_PAGE: ViewRef = { field: "clusterPages", id: "control-planes" };
const CONTROL_PLANE_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "KubeadmControlPlane",
  apiVersions: ["controlplane.cluster.x-k8s.io/v1beta2"],
};
const CLUSTER_CLASSES_PAGE: ViewRef = { field: "clusterPages", id: "cluster-classes" };
const PROVIDERS_PAGE: ViewRef = { field: "clusterPages", id: "providers" };
const CLUSTER_CLASS_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "ClusterClass",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const MACHINE_HEALTH_CHECKS_PAGE: ViewRef = { field: "clusterPages", id: "machine-health-checks" };
const MACHINE_HEALTH_CHECK_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "MachineHealthCheck",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const MACHINE_DRAIN_RULES_PAGE: ViewRef = { field: "clusterPages", id: "machine-drain-rules" };
const MACHINE_DRAIN_RULE_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "MachineDrainRule",
  apiVersions: ["cluster.x-k8s.io/v1beta2"],
};
const CLUSTER_RESOURCE_SETS_PAGE: ViewRef = { field: "clusterPages", id: "cluster-resource-sets" };
const CLUSTER_RESOURCE_SET_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "ClusterResourceSet",
  apiVersions: ["addons.cluster.x-k8s.io/v1beta2"],
};

const IP_ADDRESSES_PAGE: ViewRef = { field: "clusterPages", id: "ip-addresses" };
const IP_ADDRESS_CLAIM_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "IPAddressClaim",
  apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"],
};
const IP_ADDRESS_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "IPAddress",
  apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"],
};
const RUNTIME_EXTENSIONS_PAGE: ViewRef = { field: "clusterPages", id: "runtime-extensions" };
const EXTENSION_CONFIG_PANEL: ViewRef = {
  field: "kubeObjectDetailItems",
  kind: "ExtensionConfig",
  apiVersions: ["runtime.cluster.x-k8s.io/v1beta2"],
};

// The address of the Cluster of a state, `<namespace>/<name>`: each state is a namespace of the same name as its
// Cluster (`states.mts`; `kamaji.mts`).
export function clusterAddressOf(state: string): string {
  const found = SET_STATES.find((each) => each.name === state);

  if (found === undefined) throw new Error(`${state} is not a state of the fixtures`);
  return `${found.namespace}/${found.namespace}`;
}

// The Machines whose details the walk opens on the cluster of the definitions, by state and by what each one is or
// holds (SPEC-0008, "Tests"): the control plane Machine of `healthy`, whose references it follows, the worker of
// `deleting` that waits for its pre-terminate hook, whose references it follows too, the Machine of
// `machine-without-node` that no Node reaches, the control plane Machine of `provisioning`, the five Machines of the
// set of P9, `machine-states`, and the Machine of `health-check-states` that two checks watch and to which each rule of
// its namespace applies, by the rows of SPEC-0013, P12,
// and the one there that skips its remediation, whose menu of the marks it opens (SPEC-0021). The names are those of the files of the sets, repeated here
// since no module of the
// scripts reads the expectations of the sessions: a unit case finds each among the Machines of its set, and those of
// `machine-states` in `MACHINE_STATES` of `integration/__tests__/machine-expectations.ts`.
export const WALKED_MACHINES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  healthy: { "control-plane": "freelens-capi-healthy-d2lgq-zqlcx" },
  deleting: { worker: "freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw" },
  "machine-without-node": { "without-node": "freelens-capi-without-node-without-node-h5zrd" },
  provisioning: { "control-plane": "freelens-capi-provisioning-5cqww-6fcc7" },
  "machine-states": {
    "certificates-soon": "freelens-capi-machine-states-x7k2p-s2dzf",
    "certificates-expired": "freelens-capi-machine-states-x7k2p-x5pdq",
    outdated: "freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz",
    "node-gone": "freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx",
    draining: "freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw",
  },
  "health-check-states": {
    watched: "freelens-capi-health-check-states-workers-c7fpx",
    marks: "freelens-capi-health-check-states-workers-h8wqj",
  },
};

// The address of a Machine that the walk opens, `<namespace>/<name>`, by its state and what it is (`WALKED_MACHINES`).
export function machineAddressOf(state: string, which: string): string {
  const name = WALKED_MACHINES[state]?.[which];

  if (name === undefined) throw new Error(`The walk opens no Machine ${which} of the state ${state}`);
  return `${clusterAddressOf(state).split("/")[0]}/${name}`;
}

// The MachineDeployments whose details the walk opens on the cluster of the definitions, by state and by what each one
// is (SPEC-0009, "The details"): that of `healthy`, whose references it follows, that of `rolling-out`, with an old
// MachineSet and the current one, those that do not scale up, that scale down, that remediate, that are paused and that
// are deleted, whose references it follows too, the one that no topology manages, the one with no status, and the three
// of `rollout-states` (P14). The names are those of the files of the sets, repeated here as those of the Machines are:
// a unit case finds each among the MachineDeployments of its set, and none of the set left out.
export const WALKED_MACHINE_DEPLOYMENTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  healthy: { deployment: "freelens-capi-healthy-md-0-m9x7h" },
  "rolling-out": { deployment: "freelens-capi-rolling-out-md-0-t96dp" },
  "scaling-up-held": { deployment: "freelens-capi-scaling-up-held-md-0-fn7vm" },
  "scaling-down": { deployment: "freelens-capi-scaling-down-md-0-97cl7" },
  remediation: { deployment: "freelens-capi-remediation-md-0-qrjs5" },
  paused: { deployment: "freelens-capi-paused-md-0-vzf8f" },
  deleting: { deployment: "freelens-capi-deleting-md-0-8dcql" },
  "without-topology": { deployment: "freelens-capi-without-topology-md-0" },
  "no-status": { deployment: "freelens-capi-no-status-md-0" },
  "rollout-states": {
    "on-delete": "freelens-capi-rollout-states-on-delete",
    paused: "freelens-capi-rollout-states-paused",
    percentages: "freelens-capi-rollout-states-percentages",
  },
};

// The address of a MachineDeployment that the walk opens, `<namespace>/<name>`, by its state and what it is
// (`WALKED_MACHINE_DEPLOYMENTS`).
export function machineDeploymentAddressOf(state: string, which: string): string {
  const name = WALKED_MACHINE_DEPLOYMENTS[state]?.[which];

  if (name === undefined) throw new Error(`The walk opens no MachineDeployment ${which} of the state ${state}`);
  return `${clusterAddressOf(state).split("/")[0]}/${name}`;
}

// The MachineSets whose details the walk opens on the cluster of the definitions, the same way: that of `healthy` in
// the panel of the host, the two of `rolling-out`, the old one over the page and the current one as a node of the tree,
// and the three that no MachineDeployment controls, that of `machine-without-node`, that of `health-check-states`, with
// a Machine in every state of a check, and that of `no-status` (P4).
export const WALKED_MACHINE_SETS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  healthy: { current: "freelens-capi-healthy-md-0-m9x7h-m5gtb" },
  "rolling-out": {
    current: "freelens-capi-rolling-out-md-0-t96dp-k525t",
    old: "freelens-capi-rolling-out-md-0-t96dp-xkg62",
  },
  "machine-without-node": { "stand-alone": "freelens-capi-without-node-without-node" },
  "health-check-states": { "stand-alone": "freelens-capi-health-check-states-workers" },
  "no-status": { "stand-alone": "freelens-capi-no-status-set" },
};

// The address of a MachineSet that the walk opens, `<namespace>/<name>`, by its state and what it is
// (`WALKED_MACHINE_SETS`).
export function machineSetAddressOf(state: string, which: string): string {
  const name = WALKED_MACHINE_SETS[state]?.[which];

  if (name === undefined) throw new Error(`The walk opens no MachineSet ${which} of the state ${state}`);
  return `${clusterAddressOf(state).split("/")[0]}/${name}`;
}

// The MachinePools whose details the walk opens on the cluster of the definitions, by state and by what each one is
// (SPEC-0010, "The pass of SPEC-0007"): the pool of `machine-pools`, whose provider keeps Machines, that of
// `machine-pool-without-machines`, whose provider keeps none, that of `no-status`, and the eight of the set of P12,
// `machine-pool-states`. The names are those of the files of the sets, repeated here as those of the Machines are: a unit
// case finds each among the MachinePools of its set, and those of `machine-pool-states` in `MACHINE_POOL_STATES` of
// `integration/__tests__/machine-pool-expectations.ts`.
export const WALKED_MACHINE_POOLS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "machine-pools": { pool: "freelens-capi-machine-pools-mp-0-th24z" },
  "machine-pool-without-machines": { pool: "freelens-capi-pool-without-machines-mp-0-th24z" },
  "no-status": { pool: "freelens-capi-no-status-mp-0" },
  "machine-pool-states": {
    "scaling-up": "freelens-capi-pool-states-scaling-up-k7v2m",
    autoscaled: "freelens-capi-pool-states-autoscaled",
    "two-versions": "freelens-capi-pool-states-two-versions-b5n8k",
    many: "freelens-capi-pool-states-many",
    deleting: "freelens-capi-pool-states-removed-w4f6j",
    paused: "freelens-capi-pool-states-paused",
    provisioning: "freelens-capi-pool-states-provisioning",
    "no-machine-yet": "freelens-capi-pool-states-no-machine-yet",
  },
};

// The address of a MachinePool that the walk opens, `<namespace>/<name>`, by its state and what it is
// (`WALKED_MACHINE_POOLS`).
export function machinePoolAddressOf(state: string, which: string): string {
  const name = WALKED_MACHINE_POOLS[state]?.[which];

  if (name === undefined) throw new Error(`The walk opens no MachinePool ${which} of the state ${state}`);
  return `${clusterAddressOf(state).split("/")[0]}/${name}`;
}

// The control planes and the KubeadmControlPlaneTemplates whose details the walk opens on the cluster of the
// definitions, each `<Kind>/<name>`, by state and by what each one is (SPEC-0011, "The pass of SPEC-0007"): the control
// planes of `healthy` and of `deleting`, whose references it follows, those of `upgrading`, of `machine-states` and of
// `kamaji-healthy`, those of the three sets of P16, and the templates of `machine-states`, the one of the fixtures that
// sets a row, and of `healthy`, which sets none (P13). The names are those of the files of the sets, repeated here as
// those of the Machines are: a unit case finds each among the objects of its set.
export const WALKED_CONTROL_PLANES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  healthy: {
    "control-plane": "KubeadmControlPlane/freelens-capi-healthy-d2lgq",
    template: "KubeadmControlPlaneTemplate/quick-start-control-plane",
  },
  upgrading: { "control-plane": "KubeadmControlPlane/freelens-capi-upgrading-52g8b" },
  deleting: { "control-plane": "KubeadmControlPlane/freelens-capi-deleting-4kcdh" },
  "machine-states": {
    "control-plane": "KubeadmControlPlane/freelens-capi-machine-states-x7k2p",
    template: "KubeadmControlPlaneTemplate/quick-start-control-plane",
  },
  "kamaji-healthy": { "control-plane": "KamajiControlPlane/freelens-capi-kamaji-healthy" },
  "control-plane-single": { "control-plane": "KubeadmControlPlane/freelens-capi-control-plane-single-k4n7w" },
  "control-plane-remediating": { "control-plane": "KubeadmControlPlane/freelens-capi-control-plane-remediating-r8m2q" },
  "control-plane-external-etcd": {
    "control-plane": "KubeadmControlPlane/freelens-capi-control-plane-external-etcd-v6d2s",
  },
};

// The address of a control plane or of a template that the walk opens, `<group>/<Kind>/<namespace>/<name>` (SPEC-0011, P7),
// by its state and what it is (`WALKED_CONTROL_PLANES`).
export function walkedControlPlaneOf(state: string, which: string): string {
  const [kind, name] = WALKED_CONTROL_PLANES[state]?.[which]?.split("/") ?? [];

  if (name === undefined) throw new Error(`The walk opens no control plane ${which} of the state ${state}`);
  return `${CONTROL_PLANE_GROUP}/${kind}/${clusterAddressOf(state).split("/")[0]}/${name}`;
}

// The ClusterClasses whose details the walk opens on the cluster of the definitions, by state and by what each one is
// (SPEC-0012, "The pass of SPEC-0007"): the class of `healthy`, whose references it follows, and each class of the sets
// of P15, the five of `topology-states` among them. The names are those of the files of the sets, repeated here as those
// of the Machines are: a unit case finds each among the classes of its set, and no class of the sets of P15 left out.
export const WALKED_CLUSTER_CLASSES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  healthy: { class: "quick-start" },
  "topology-states": {
    "call-failed": "topology-call-failed",
    conflict: "topology-conflict",
    full: "topology-full",
    "old-reference": "topology-old-reference",
    "older-generation": "topology-older-generation",
  },
  "topology-failed": { class: "topology-failed" },
  "topology-hook-blocked": { class: "topology-hook-blocked" },
  "topology-deferred": { class: "topology-deferred" },
  "topology-pending": { class: "topology-pending" },
};

// The address of a ClusterClass that the walk opens, `<namespace>/<name>`, by its state and what it is
// (`WALKED_CLUSTER_CLASSES`).
export function clusterClassAddressOf(state: string, which: string): string {
  const name = WALKED_CLUSTER_CLASSES[state]?.[which];

  if (name === undefined) throw new Error(`The walk opens no ClusterClass ${which} of the state ${state}`);
  return `${clusterAddressOf(state).split("/")[0]}/${name}`;
}

// The MachineHealthChecks whose details the walk opens on the cluster of the definitions, by state and by what each one
// is (SPEC-0013, P14): six of the nine of `health-check-states`, by their names, and the checks of the workers of
// `paused`, whose Cluster is paused, of `provisioning`, whose target has no Node yet, and of `remediation`, with an
// unhealthy target that its owner remediates. The names are those of the files of the sets, repeated here as those of
// the Machines are: a unit case finds each among the checks of its set.
export const WALKED_HEALTH_CHECKS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "health-check-states": {
    "at-the-bound": "at-the-bound",
    "above-the-limit": "above-the-limit",
    external: "external",
    "own-pause": "own-pause",
    "not-shown": "not-shown",
    "no-targets": "no-targets",
  },
  paused: { workers: "freelens-capi-paused-md-0-vzf8f" },
  provisioning: { workers: "freelens-capi-provisioning-md-0-5cs96" },
  remediation: { workers: "freelens-capi-remediation-md-0-qrjs5" },
};

// The MachineDrainRules whose details the walk opens there, the same way: every rule of the fixtures, the four of
// `health-check-states` and the one of `no-status` (SPEC-0013, P14), as a unit case holds.
export const WALKED_DRAIN_RULES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "health-check-states": {
    "logging-first": "10-logging-first",
    "skip-monitoring": "20-skip-monitoring",
    "wait-jobs": "30-wait-jobs",
    "drain-rest": "40-drain-rest",
  },
  "no-status": { rule: "freelens-capi-no-status" },
};

// The address of a MachineHealthCheck that the walk opens, `<namespace>/<name>`, by its state and what it is
// (`WALKED_HEALTH_CHECKS`), and that of a MachineDrainRule (`WALKED_DRAIN_RULES`).
export function healthCheckAddressOf(state: string, which: string): string {
  const name = WALKED_HEALTH_CHECKS[state]?.[which];

  if (name === undefined) throw new Error(`The walk opens no MachineHealthCheck ${which} of the state ${state}`);
  return `${clusterAddressOf(state).split("/")[0]}/${name}`;
}

export function drainRuleAddressOf(state: string, which: string): string {
  const name = WALKED_DRAIN_RULES[state]?.[which];

  if (name === undefined) throw new Error(`The walk opens no MachineDrainRule ${which} of the state ${state}`);
  return `${clusterAddressOf(state).split("/")[0]}/${name}`;
}

// The states whose ClusterResourceSet the walk opens on the cluster of the definitions: that of `healthy`, whose
// references it follows, that of a Cluster that is paused, and that of a Cluster whose workload cluster could not be
// reached, whose last try failed (SPEC-0014, "Notes and deviations"). Each of these sets, the one of its namespace, has
// the name of the network add-on that it applies: a unit case finds it in the set of its state.
export const WALKED_CLUSTER_RESOURCE_SETS = ["healthy", "paused", "provisioning"] as const;
export const NETWORK_ADD_ON = "cni-kindnet";

// The address of the ClusterResourceSet of a state that the walk opens, `<namespace>/<name>`
// (`WALKED_CLUSTER_RESOURCE_SETS`).
export function clusterResourceSetAddressOf(state: string): string {
  if (!(WALKED_CLUSTER_RESOURCE_SETS as readonly string[]).includes(state)) {
    throw new Error(`The walk opens no ClusterResourceSet of the state ${state}`);
  }
  return `${clusterAddressOf(state).split("/")[0]}/${NETWORK_ADD_ON}`;
}

// The nodes of the bootstrap kinds that the walk opens in the tree of the Cluster of `bootstrap-content`, those of case
// 4 of SPEC-0014, by the part of their screenshots: the KubeadmConfig that made its data, the one whose files cannot be
// prepared, the one that waits, each of a Machine, and the KubeadmConfigTemplate. The names are those of the files of
// the set: a unit case finds each there, in the state that its part says.
export const BOOTSTRAP_NODES = {
  "kubeadmconfig-ready": {
    kind: "KubeadmConfig",
    name: "freelens-capi-bootstrap-content-control-plane-n4k7d",
  },
  "kubeadmconfig-failed": {
    kind: "KubeadmConfig",
    name: "freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt",
  },
  "kubeadmconfig-waiting": { kind: "KubeadmConfig", name: "freelens-capi-bootstrap-content-worker-1" },
  kubeadmconfigtemplate: { kind: "KubeadmConfigTemplate", name: "bootstrap-content-worker" },
} as const;

// The state of the fixtures that holds the IPAddressClaims, the IPAddresses and the pools of SPEC-0015 (P15), with which
// the seven ExtensionConfigs are applied.
export const IP_ADDRESSES_STATE = "ip-addresses";

// The claims and the address of that state whose details the walk opens over the page of the IP addresses: the claim
// that SPEC-0015 names ("In Freelens, and with the real project"), one with its address, whose references the walk
// follows, and the address of no claim that the notice of the page names, whose references it follows too. The names are
// those of the files of the set: a unit case finds each there.
export const WALKED_IP_ADDRESSES = {
  exhausted: { kind: "IPAddressClaim", name: "exhausted" },
  fulfilled: { kind: "IPAddressClaim", name: "fulfilled" },
  other: { kind: "IPAddress", name: "other" },
} as const;

// The value of the parameter of the details of a claim, `<namespace>/<name>`, or of an address,
// `address/<namespace>/<name>`, of `WALKED_IP_ADDRESSES` (SPEC-0015, "Two pages").
export function ipAddressDetailsOf(which: keyof typeof WALKED_IP_ADDRESSES): string {
  const { kind, name } = WALKED_IP_ADDRESSES[which];
  const address = `${clusterAddressOf(IP_ADDRESSES_STATE).split("/")[0]}/${name}`;

  return kind === "IPAddress" ? `address/${address}` : address;
}

// The ExtensionConfigs whose details the walk opens: that whose last discovery failed, which SPEC-0015 names, and that
// whose handler a ClusterClass names, whose references the walk follows. Their kind has no namespace.
export const WALKED_EXTENSION_CONFIGS = ["not-discovered", "discovered"] as const;

// The states whose Cluster the walk opens for the section Topology of its details, a part of their entry: that of
// `upgrading`, and those of the sets of P15 (SPEC-0012, "The pass of SPEC-0007"). The Clusters of other states have a
// topology too, whose section the same rules read and no part names.
export const TOPOLOGY_STATES: readonly string[] = [
  "upgrading",
  "topology-states",
  "topology-failed",
  "topology-hook-blocked",
  "topology-deferred",
  "topology-pending",
  "topology-shared-class",
];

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

// The section of the events of an object, the last of the details that the extension opens over a page or over the
// tree, drawn also when the cluster keeps none about the object (SPEC-0017, P1, P6). The panel in the details of the
// host has none, since the host draws the events there itself (P7), and neither have the details of a node with no
// object.
const EVENTS_SECTION: Part = { testId: "capi-details-section-events" };

// The section of the ClusterResourceSets of a Cluster, in the details over the page of the Clusters, for each Cluster of
// a cluster that serves them, also when no set selects it (SPEC-0014, P3).
const ADD_ONS_SECTION: Part = { testId: "capi-details-section-add-ons" };

// The section Access of a Cluster, in the three places that share its sections, for each Cluster, also with no control
// plane (SPEC-0022, P1). The walk presses none of its buttons: they open no object and have no `data-capi-opens`, and one
// of them would leave the management cluster. The confirmation that they open is that of Scale, which has its entry.
const ACCESS_SECTION: Part = { testId: "capi-details-section-access" };

// The details of the Cluster of a state, over the page of the Clusters, the namespace of the state alone in the filter,
// with their section Add-ons, and their section Topology on the states of `TOPOLOGY_STATES`.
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
      ...(TOPOLOGY_STATES.includes(state) ? [{ testId: "capi-details-section-topology" }] : []),
      ACCESS_SECTION,
      ADD_ONS_SECTION,
      EVENTS_SECTION,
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
    parts: [{ role: "button", name: "Open the tree of this Cluster" }, ACCESS_SECTION],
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
// in the tree, with its metadata, its status and its section Access, and no row Tree (`ClusterView ... inTree` of
// `src/renderer/details/tree-details-drawer.tsx`); any other node the details of an object, whose first section is its
// metadata (`src/renderer/details/object-details.tsx`), and that of a KubeadmControlPlane and that of a ClusterClass
// also the sections of their page, of which the Members and the Template are there for every control plane, the second
// with the row of its kubeadm configuration (SPEC-0011, P4, P5, P10), and the Clusters for every class (SPEC-0012, P7);
// that of a ClusterResourceSet the sections of its page too, of which the Clusters are there for each (SPEC-0014, P5);
// that of a MachineHealthCheck the sections of its page too, of which the Targets and the Remediation are there for
// each (SPEC-0013, P4, P6);
// that of a KamajiControlPlane the sections of a control plane of another provider, of which the Contract is there for
// each (SPEC-0011, P14); that of a KubeadmConfig its Bootstrap data, and with that of a KubeadmConfigTemplate its
// Kubeadm configuration, both there for each (SPEC-0014, P10, P11); and all of them end with the events of their object
// (SPEC-0017, P1).
export function nodePartsOf(kind: string): readonly Part[] {
  if (kind === "Cluster") {
    return [
      { testId: "capi-details-section-metadata" },
      { testId: "capi-details-section-status" },
      ACCESS_SECTION,
      EVENTS_SECTION,
    ];
  }
  if (kind === "KubeadmControlPlane") {
    return [
      { testId: "capi-node-section-metadata" },
      { testId: "capi-control-plane-section-members" },
      { testId: "capi-control-plane-section-template" },
      EVENTS_SECTION,
    ];
  }
  if (kind === "KamajiControlPlane") {
    return [
      { testId: "capi-node-section-metadata" },
      { testId: "capi-control-plane-section-contract" },
      EVENTS_SECTION,
    ];
  }
  if (kind === "ClusterClass") {
    return [{ testId: "capi-node-section-metadata" }, { testId: "capi-class-details-clusters" }, EVENTS_SECTION];
  }
  if (kind === "ClusterResourceSet") {
    return [{ testId: "capi-node-section-metadata" }, { testId: "capi-details-section-clusters" }, EVENTS_SECTION];
  }
  if (kind === "MachineHealthCheck") {
    return [
      { testId: "capi-node-section-metadata" },
      { testId: "capi-machine-health-check-section-targets" },
      { testId: "capi-machine-health-check-section-remediation" },
      EVENTS_SECTION,
    ];
  }
  if (kind === "KubeadmConfig") {
    return [
      { testId: "capi-node-section-metadata" },
      { testId: "capi-node-section-bootstrap-data" },
      { testId: "capi-node-section-kubeadm-configuration" },
      EVENTS_SECTION,
    ];
  }
  if (kind === "KubeadmConfigTemplate") {
    return [
      { testId: "capi-node-section-metadata" },
      { testId: "capi-node-section-kubeadm-configuration" },
      EVENTS_SECTION,
    ];
  }
  return [{ testId: "capi-node-section-metadata" }, EVENTS_SECTION];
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

// The details of a node of a bootstrap kind of `bootstrap-content`, by the address of the tree that names it
// (SPEC-0014, P10, P11), with the marks of its status, but for the template, whose kind has none (`MARKLESS_KINDS`).
function bootstrapNodeDetails(part: keyof typeof BOOTSTRAP_NODES): Entry {
  const state = "bootstrap-content";
  const { kind, name } = BOOTSTRAP_NODES[part];

  return {
    view: TREE_PAGE,
    place: "node-details",
    state,
    cluster: "definitions",
    way: {
      page: "cluster-tree",
      cluster: clusterAddressOf(state),
      details: `bootstrap.cluster.x-k8s.io/${kind}/${name}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: nodePartsOf(kind),
    rules:
      kind === "KubeadmConfigTemplate"
        ? ["nested-links", "empty-rows", "raw-digits", "overlap"]
        : machineDetailsRules(state),
    window: true,
    expects: [],
    // Kept in view by the page of the tree, as the node of the Machine above (P12).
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

// The rules of the list of the page of the Machines, of that of the MachineDeployments, of that of the MachineSets, of
// that of the MachinePools, of that of the control planes, of that of the ClusterClasses, of that of the
// ClusterResourceSets, of those of the IP addresses and of the runtime extensions, and of that of the Clusters
// under the chip of a class: those of the list of the page of the
// Clusters but the resize of a column, which runs on one entry of the page of the Clusters alone (P10).
const MACHINE_LIST_RULES: readonly Rule[] = [
  "nested-links",
  "empty-cells",
  "one-line",
  "tooltips",
  "overlap",
  "raw-digits",
  "colors",
  "contrast",
];

// The rules of the details of a Machine, of a MachineDeployment, of a MachineSet, of a MachinePool, of a control plane,
// of a ClusterClass or of a ClusterResourceSet, over the page or in the panel, as those of the details of a Cluster.
function machineDetailsRules(state: string): readonly Rule[] {
  return [...referencesOn(state), "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"];
}

// The details of a Machine that the walk opens, over the page of the Machines, the namespace of its state alone in the
// filter: the title of the drawer, the Status and the Place, the section that the Machine is opened for, and the events
// (SPEC-0017, P1), each found once (SPEC-0008, "The details").
function machineDetails(state: string, which: string, section?: string): Entry {
  const address = machineAddressOf(state, which);

  return {
    view: MACHINES_PAGE,
    place: "machine-details",
    state,
    cluster: "definitions",
    way: { page: "machines", details: address },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `Machine: ${address.split("/")[1]}` },
      { testId: "capi-details-section-status" },
      { testId: "capi-machine-section-place" },
      ...(section === undefined ? [] : [{ testId: `capi-machine-section-${section}` }]),
      EVENTS_SECTION,
    ],
    rules: machineDetailsRules(state),
    window: true,
    expects: [],
    shots: [{ part: which, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The panel of the Machines in the details of the host of a Machine, from the list of the host for the Machines (P7;
// SPEC-0008, "The details"): told from the panel of a Cluster by the part of its screenshot.
function machinePanel(state: string, which: string): Entry {
  return {
    view: MACHINE_PANEL,
    place: "host-details",
    state,
    cluster: "definitions",
    way: { hostList: "machines.cluster.x-k8s.io", details: machineAddressOf(state, which) },
    namespaces: "of-state",
    steps: [],
    parts: [{ testId: "capi-details-section-status" }, { testId: "capi-machine-section-place" }],
    rules: machineDetailsRules(state),
    window: true,
    expects: [],
    shots: [{ part: "machine", widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

const MISSING_MACHINE = "freelens-capi-healthy/pre-review-not-found";

// The entries of the page of the Machines of SPEC-0008 on the cluster of the definitions, which the pull request of its
// sessions adds ("Changes to the approved specs"; P7), in the order of the walk, those of each place that follow the
// references or read every row last, so that a place that reaches the time after which it opens no entry leaves out
// none of the others: the page with no Machine, its words those of the page (`capi-machines-empty`), which the host
// draws in the place of its own, so that the rule of the empty state, which reads the words of the host, is not its;
// the search of the page that matches nothing; the filter of P2 on the Cluster of `machine-states`; the filter on the
// MachinePool of `machine-pools`, which comes with the sessions of the MachinePools (SPEC-0010, "The pass of
// SPEC-0007"), and that on the MachineDeployment of `rolling-out`, whose Machines are of two MachineSets, which comes
// with those of the MachineDeployments (SPEC-0009, P10); the page with every Machine of every state; the details of a
// Machine not found and of an address that names none; the details of the Machines of `machine-without-node`,
// `provisioning` and `machine-states`, then of `healthy` and `deleting`, whose references the walk follows; the panel
// in the details of the host of the control plane Machine of `healthy` and of the draining Machine of `machine-states`;
// and that Machine as a node of the tree of its Cluster, opened by the address of the tree, with the sections that a
// node of a Machine shares with the details of the page (SPEC-0008, P1).
export const MACHINES_ENTRIES: readonly Entry[] = [
  {
    view: MACHINES_PAGE,
    place: "machines",
    state: "empty",
    cluster: "definitions",
    way: { page: "machines" },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }, { testId: "capi-machines-empty" }],
    // No `a` and no `button`: no row, and no filter.
    rules: ["overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: MACHINES_PAGE,
    place: "machines",
    state: "no-match",
    cluster: "definitions",
    way: { page: "machines" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: MACHINES_COLUMNS }],
    // The links of the host for the filter of the search: "Filtered" in the header, "Reset filters?" in the empty state.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: MACHINES_PAGE,
    place: "machines",
    state: "machine-states",
    cluster: "definitions",
    way: { page: "machines", cluster: clusterAddressOf("machine-states") },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }, { testId: "capi-machines-cluster-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "filter", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
  // The Machines of a MachinePool alone, as the count of the section Machines of its details opens them (SPEC-0010, P3,
  // P9), with the chip of its owner.
  {
    view: MACHINES_PAGE,
    place: "machines",
    state: "machine-pools",
    cluster: "definitions",
    way: { page: "machines", owner: `cluster.x-k8s.io/MachinePool/${machinePoolAddressOf("machine-pools", "pool")}` },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }, { testId: "capi-machines-owner-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "owner", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
  // The Machines of a MachineDeployment alone, those of its old MachineSet and of the current one, as the count of the
  // section Machines of its details opens them (SPEC-0009, P10), with the chip of its owner.
  {
    view: MACHINES_PAGE,
    place: "machines",
    state: "rolling-out",
    cluster: "definitions",
    way: {
      page: "machines",
      owner: `cluster.x-k8s.io/MachineDeployment/${machineDeploymentAddressOf("rolling-out", "deployment")}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }, { testId: "capi-machines-owner-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "owner", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: MACHINES_PAGE,
    place: "machines",
    state: "every-state",
    cluster: "definitions",
    way: { page: "machines" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  notHappy(
    MACHINES_PAGE,
    "machine-details",
    "not-found",
    { page: "machines", details: MISSING_MACHINE },
    [{ text: "Machine: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    MACHINES_PAGE,
    "machine-details",
    "address-with-no-machine",
    { page: "machines", details: "pre-review" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  machineDetails("machine-without-node", "without-node", "node"),
  machineDetails("provisioning", "control-plane", "bootstrap"),
  machineDetails("machine-states", "certificates-soon", "certificates"),
  machineDetails("machine-states", "certificates-expired", "certificates"),
  machineDetails("machine-states", "outdated", "versions"),
  machineDetails("machine-states", "node-gone", "node"),
  machineDetails("machine-states", "draining", "deletion"),
  machineDetails("healthy", "control-plane", "certificates"),
  machineDetails("deleting", "worker", "deletion"),
  machinePanel("machine-states", "draining"),
  machinePanel("healthy", "control-plane"),
  {
    view: TREE_PAGE,
    place: "node-details",
    state: "machine-states",
    cluster: "definitions",
    way: {
      page: "cluster-tree",
      cluster: clusterAddressOf("machine-states"),
      details: `cluster.x-k8s.io/Machine/${machineAddressOf("machine-states", "draining").split("/")[1]}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: [...nodePartsOf("Machine"), { testId: "capi-machine-section-deletion" }],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"],
    window: true,
    expects: [],
    // The page of the tree brings the node of the details that its address names into view, as for a node that a step
    // selects (P12).
    shots: [{ part: "machine-draining", widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
    judgment: [WORDS],
  },
];

// The two kinds of SPEC-0009 as their entries name them: the page and the panel of the kind, the list of the host for
// it, the place of its page and that of its details, the titles of its columns, what begins the test ids of its page
// and of its details, and the address of an object that the walk opens.
interface ReplicasKind {
  readonly kind: "MachineDeployment" | "MachineSet";
  readonly page: ViewRef;
  readonly panel: ViewRef;
  readonly hostList: "machinedeployments.cluster.x-k8s.io" | "machinesets.cluster.x-k8s.io";
  readonly list: "machine-deployments" | "machine-sets";
  readonly details: "machine-deployment-details" | "machine-set-details";
  readonly columns: readonly string[];
  readonly testIds: "capi-machine-deployment" | "capi-machine-set";
  readonly addressOf: (state: string, which: string) => string;
}

const MACHINE_DEPLOYMENTS: ReplicasKind = {
  kind: "MachineDeployment",
  page: MACHINE_DEPLOYMENTS_PAGE,
  panel: MACHINE_DEPLOYMENT_PANEL,
  hostList: "machinedeployments.cluster.x-k8s.io",
  list: "machine-deployments",
  details: "machine-deployment-details",
  columns: MACHINE_DEPLOYMENTS_COLUMNS,
  testIds: "capi-machine-deployment",
  addressOf: machineDeploymentAddressOf,
};

const MACHINE_SETS: ReplicasKind = {
  kind: "MachineSet",
  page: MACHINE_SETS_PAGE,
  panel: MACHINE_SET_PANEL,
  hostList: "machinesets.cluster.x-k8s.io",
  list: "machine-sets",
  details: "machine-set-details",
  columns: MACHINE_SETS_COLUMNS,
  testIds: "capi-machine-set",
  addressOf: machineSetAddressOf,
};

// The entries of the page of a kind of SPEC-0009 on the cluster of the definitions, in the order of those of the
// Machines and for the same reasons: the page with no object, its words those of the page
// (`capi-machine-deployments-empty`, `capi-machine-sets-empty`); the search of the page that matches nothing; the
// filter on the Cluster of a state; the page with every object of every state; and the details of an object not found
// and of an address that names none.
function replicasPageEntries(of: ReplicasKind, filtered: string): readonly Entry[] {
  const { page: view, list, columns, testIds } = of;
  const shared = { view, place: list, cluster: "definitions", steps: [], expects: [] } as const;

  return [
    {
      ...shared,
      state: "empty",
      way: { page: list },
      namespaces: "with-no-cluster",
      parts: [{ columns }, { testId: `${testIds}s-empty` }],
      // No `a` and no `button`: no row, and no filter.
      rules: ["overlap"],
      window: false,
      shots: [{ widths: BASE_WIDTH }],
      judgment: [WORDS],
    },
    {
      ...shared,
      state: "no-match",
      way: { page: list },
      namespaces: "every-state",
      steps: [{ search: NO_MATCH_WORDS }],
      parts: [{ columns }],
      // The links of the host for the filter of the search, as on the page of the Machines.
      rules: ["empty-state", "nested-links", "overlap"],
      window: false,
      shots: [{ widths: BASE_WIDTH }],
      judgment: [WORDS],
    },
    {
      ...shared,
      state: filtered,
      way: { page: list, cluster: clusterAddressOf(filtered) },
      namespaces: "of-state",
      parts: [{ columns }, { testId: `${testIds}s-cluster-chip` }],
      rules: MACHINE_LIST_RULES,
      window: true,
      shots: [{ part: "filter", widths: BASE_WIDTH }],
      judgment: [CUT_VALUES, WORDS],
    },
    {
      ...shared,
      state: "every-state",
      way: { page: list },
      namespaces: "every-state",
      parts: [{ columns }],
      rules: MACHINE_LIST_RULES,
      window: true,
      shots: [{ widths: PAGE_WIDTHS }],
      judgment: [CUT_VALUES, WORDS],
    },
    notHappy(
      view,
      of.details,
      "not-found",
      { page: list, details: "freelens-capi-healthy/pre-review-not-found" },
      [{ text: `${of.kind}: pre-review-not-found` }, { testId: "capi-details-not-found" }],
      false,
    ),
    notHappy(
      view,
      of.details,
      `address-with-no-${of.kind === "MachineDeployment" ? "deployment" : "set"}`,
      { page: list, details: "pre-review" },
      [{ testId: "capi-details-invalid" }],
      false,
    ),
  ];
}

// The details of a MachineDeployment or of a MachineSet that the walk opens, over the page of its kind, the namespace
// of its state alone in the filter: the title of the drawer, the Status and the Place, the section that the object is
// opened for, and the events (SPEC-0017, P1), each found once (SPEC-0009, "The details").
function replicasDetails(of: ReplicasKind, state: string, which: string, section: string): Entry {
  const address = of.addressOf(state, which);

  return {
    view: of.page,
    place: of.details,
    state,
    cluster: "definitions",
    way: { page: of.list, details: address },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `${of.kind}: ${address.split("/")[1]}` },
      { testId: "capi-details-section-status" },
      { testId: `${of.testIds}-section-place` },
      { testId: `${of.testIds}-section-${section}` },
      EVENTS_SECTION,
    ],
    rules: machineDetailsRules(state),
    window: true,
    expects: [],
    shots: [{ part: which, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The panel of a kind of SPEC-0009 in the details of the host of its object of `healthy`, whose references the walk
// follows, from the list of the host for the kind (P7; SPEC-0009, P7): told from the panels of the other kinds by the
// part of its screenshot.
function replicasPanel(of: ReplicasKind, which: string, part: string): Entry {
  return {
    view: of.panel,
    place: "host-details",
    state: "healthy",
    cluster: "definitions",
    way: { hostList: of.hostList, details: of.addressOf("healthy", which) },
    namespaces: "of-state",
    steps: [],
    parts: [{ testId: "capi-details-section-status" }, { testId: `${of.testIds}-section-place` }],
    rules: machineDetailsRules("healthy"),
    window: true,
    expects: [],
    shots: [{ part, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// An object of `rolling-out` as a node of the tree of its Cluster, opened by the address of the tree, with a section
// that a node of the kind shares with the details of the page (SPEC-0009, P1).
function replicasNode(of: ReplicasKind, which: string, section: string, part: string): Entry {
  return {
    view: TREE_PAGE,
    place: "node-details",
    state: "rolling-out",
    cluster: "definitions",
    way: {
      page: "cluster-tree",
      cluster: clusterAddressOf("rolling-out"),
      details: `cluster.x-k8s.io/${of.kind}/${of.addressOf("rolling-out", which).split("/")[1]}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: [...nodePartsOf(of.kind), { testId: `${of.testIds}-section-${section}` }],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"],
    window: true,
    expects: [],
    // Kept in view by the page of the tree, as the node of the Machine above (P12).
    shots: [{ part, widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
    judgment: [WORDS],
  };
}

// The entries of the page of the MachineDeployments of SPEC-0009 on the cluster of the definitions, which the pull
// request of its sessions adds (SPEC-0009, "Pull requests", 7): those of its page (`replicasPageEntries`), its filter
// on the Cluster of `rollout-states`; the details of the MachineDeployments of `WALKED_MACHINE_DEPLOYMENTS`, each with
// the section that its state is about; its panel in the details of the host; and the one that rolls out as a node of
// the tree.
export const MACHINE_DEPLOYMENTS_ENTRIES: readonly Entry[] = [
  ...replicasPageEntries(MACHINE_DEPLOYMENTS, "rollout-states"),
  replicasDetails(MACHINE_DEPLOYMENTS, "rolling-out", "deployment", "rollout"),
  replicasDetails(MACHINE_DEPLOYMENTS, "scaling-up-held", "deployment", "rollout"),
  replicasDetails(MACHINE_DEPLOYMENTS, "scaling-down", "deployment", "machines"),
  replicasDetails(MACHINE_DEPLOYMENTS, "remediation", "deployment", "remediation"),
  replicasDetails(MACHINE_DEPLOYMENTS, "paused", "deployment", "rollout"),
  replicasDetails(MACHINE_DEPLOYMENTS, "without-topology", "deployment", "template"),
  replicasDetails(MACHINE_DEPLOYMENTS, "no-status", "deployment", "replicas"),
  replicasDetails(MACHINE_DEPLOYMENTS, "rollout-states", "on-delete", "rollout"),
  replicasDetails(MACHINE_DEPLOYMENTS, "rollout-states", "paused", "remediation"),
  replicasDetails(MACHINE_DEPLOYMENTS, "rollout-states", "percentages", "replicas"),
  replicasDetails(MACHINE_DEPLOYMENTS, "healthy", "deployment", "versions"),
  replicasDetails(MACHINE_DEPLOYMENTS, "deleting", "deployment", "machines"),
  replicasPanel(MACHINE_DEPLOYMENTS, "deployment", "machine-deployment"),
  replicasNode(MACHINE_DEPLOYMENTS, "deployment", "rollout", "machine-deployment"),
];

// The entries of the page of the MachineSets of SPEC-0009, the same way: its filter on the Cluster of `rolling-out`,
// which holds an old MachineSet and the current one; the details of that old one and of the three that no
// MachineDeployment controls, with what a change of their template does or what bounds their remediations; its panel;
// and the current one of `rolling-out` as a node of the tree.
export const MACHINE_SETS_ENTRIES: readonly Entry[] = [
  ...replicasPageEntries(MACHINE_SETS, "rolling-out"),
  replicasDetails(MACHINE_SETS, "rolling-out", "old", "machines"),
  replicasDetails(MACHINE_SETS, "machine-without-node", "stand-alone", "template"),
  replicasDetails(MACHINE_SETS, "health-check-states", "stand-alone", "remediation"),
  replicasDetails(MACHINE_SETS, "no-status", "stand-alone", "replicas"),
  replicasPanel(MACHINE_SETS, "current", "machine-set"),
  replicasNode(MACHINE_SETS, "current", "replicas", "machine-set"),
];

// The details of a MachinePool that the walk opens, over the page of the MachinePools, the namespace of its state alone
// in the filter: the title of the drawer, the Status and the Place, the section that the pool is opened for, and the
// events (SPEC-0017, P1), each found once (SPEC-0010, "The details"). Its references are followed on the demo alone,
// since `healthy` and `deleting` hold no MachinePool. The Nodes section of the pool of 30 is opened by its button, which
// draws the last 10 names (P8), and its screenshot starts at the count of that section.
function machinePoolDetails(state: string, which: string, section: string): Entry {
  const address = machinePoolAddressOf(state, which);
  const open = which === "many";

  return {
    view: MACHINE_POOLS_PAGE,
    place: "machine-pool-details",
    state,
    cluster: "definitions",
    way: { page: "machine-pools", details: address },
    namespaces: "of-state",
    steps: open ? [{ click: { role: "button", name: "Show 10 more" } }] : [],
    parts: [
      { text: `MachinePool: ${address.split("/")[1]}` },
      { testId: "capi-details-section-status" },
      { testId: "capi-machine-pool-section-place" },
      { testId: `capi-machine-pool-section-${section}` },
      EVENTS_SECTION,
    ],
    rules: machineDetailsRules(state),
    window: true,
    expects: [],
    shots: [
      open
        ? { part: which, widths: BASE_WIDTH, keep: { selector: POOL_NODE_COUNT, by: "start" } }
        : { part: which, widths: BASE_WIDTH },
    ],
    judgment: [WORDS],
  };
}

const MISSING_MACHINE_POOL = "freelens-capi-machine-pools/pre-review-not-found";

// The entries of the page of the MachinePools of SPEC-0010 on the cluster of the definitions, which the pull request of
// its sessions adds (SPEC-0010, "The pass of SPEC-0007"), in the order of those of the Machines and for the same reasons:
// the page with no MachinePool, its words those of the page (`capi-machine-pools-empty`); the search of the page that
// matches nothing; the filter on the Cluster of `machine-pool-states`; the page with every MachinePool of every state;
// the details of a MachinePool not found and of an address that names none; the details of the pools of `machine-pools`,
// `machine-pool-without-machines` and `no-status` and of the eight of `machine-pool-states`; the panel in the details of
// the host of the pool of `machine-pools`; and the pool of `machine-pool-states` that scales up as a node of the tree of
// its Cluster, opened by the address of the tree, with the sections that a node of a MachinePool shares with the details
// of the page (SPEC-0010, P1).
export const MACHINE_POOLS_ENTRIES: readonly Entry[] = [
  {
    view: MACHINE_POOLS_PAGE,
    place: "machine-pools",
    state: "empty",
    cluster: "definitions",
    way: { page: "machine-pools" },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [{ columns: MACHINE_POOLS_COLUMNS }, { testId: "capi-machine-pools-empty" }],
    // No `a` and no `button`: no row, and no filter.
    rules: ["overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: MACHINE_POOLS_PAGE,
    place: "machine-pools",
    state: "no-match",
    cluster: "definitions",
    way: { page: "machine-pools" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: MACHINE_POOLS_COLUMNS }],
    // The links of the host for the filter of the search, as on the page of the Machines.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: MACHINE_POOLS_PAGE,
    place: "machine-pools",
    state: "machine-pool-states",
    cluster: "definitions",
    way: { page: "machine-pools", cluster: clusterAddressOf("machine-pool-states") },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: MACHINE_POOLS_COLUMNS }, { testId: "capi-machine-pools-cluster-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "filter", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: MACHINE_POOLS_PAGE,
    place: "machine-pools",
    state: "every-state",
    cluster: "definitions",
    way: { page: "machine-pools" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: MACHINE_POOLS_COLUMNS }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  notHappy(
    MACHINE_POOLS_PAGE,
    "machine-pool-details",
    "not-found",
    { page: "machine-pools", details: MISSING_MACHINE_POOL },
    [{ text: "MachinePool: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    MACHINE_POOLS_PAGE,
    "machine-pool-details",
    "address-with-no-pool",
    { page: "machine-pools", details: "pre-review" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  machinePoolDetails("machine-pools", "pool", "machines"),
  machinePoolDetails("machine-pool-without-machines", "pool", "machines"),
  machinePoolDetails("no-status", "pool", "replicas"),
  machinePoolDetails("machine-pool-states", "scaling-up", "replicas"),
  machinePoolDetails("machine-pool-states", "autoscaled", "replicas"),
  machinePoolDetails("machine-pool-states", "two-versions", "versions"),
  machinePoolDetails("machine-pool-states", "many", "nodes"),
  machinePoolDetails("machine-pool-states", "deleting", "infrastructure"),
  machinePoolDetails("machine-pool-states", "paused", "replicas"),
  machinePoolDetails("machine-pool-states", "provisioning", "bootstrap"),
  machinePoolDetails("machine-pool-states", "no-machine-yet", "machines"),
  // The panel of the MachinePools in the details of the host of a MachinePool, from the list of the host for them (P7;
  // SPEC-0010, P1): told from the panels of the other kinds by the part of its screenshot.
  {
    view: MACHINE_POOL_PANEL,
    place: "host-details",
    state: "machine-pools",
    cluster: "definitions",
    way: { hostList: "machinepools.cluster.x-k8s.io", details: machinePoolAddressOf("machine-pools", "pool") },
    namespaces: "of-state",
    steps: [],
    parts: [{ testId: "capi-details-section-status" }, { testId: "capi-machine-pool-section-place" }],
    rules: machineDetailsRules("machine-pools"),
    window: true,
    expects: [],
    shots: [{ part: "machine-pool", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: TREE_PAGE,
    place: "node-details",
    state: "machine-pool-states",
    cluster: "definitions",
    way: {
      page: "cluster-tree",
      cluster: clusterAddressOf("machine-pool-states"),
      details: `cluster.x-k8s.io/MachinePool/${machinePoolAddressOf("machine-pool-states", "scaling-up").split("/")[1]}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: [...nodePartsOf("MachinePool"), { testId: "capi-machine-pool-section-replicas" }],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"],
    window: true,
    expects: [],
    // Kept in view by the page of the tree, as the node of the Machine above (P12).
    shots: [{ part: "machine-pool-scaling-up", widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
    judgment: [WORDS],
  },
];

// The details of a control plane that the walk opens, over the page of the control planes, the namespace of its state alone
// in the filter: the title of the drawer, the Status and the Place, the section that the control plane is opened for, and
// the events (SPEC-0017, P1), each found once (SPEC-0011, P5, P14). The table of its Members is read for its overlap by no
// rule: its session reads it cell by cell, and its boxes at each width (P10).
function controlPlaneDetails(state: string, section: string): Entry {
  const address = walkedControlPlaneOf(state, "control-plane");
  const [, kind, , name] = address.split("/");

  return {
    view: CONTROL_PLANES_PAGE,
    place: "control-plane-details",
    state,
    cluster: "definitions",
    way: { page: "control-planes", details: address },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `${kind}: ${name}` },
      { testId: "capi-details-section-status" },
      { testId: "capi-control-plane-section-place" },
      { testId: `capi-control-plane-section-${section}` },
      EVENTS_SECTION,
    ],
    rules: machineDetailsRules(state),
    window: true,
    expects: [],
    shots: [{ part: "control-plane", widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The details of a KubeadmControlPlaneTemplate that the walk opens, in the same drawer (SPEC-0011, P13): the title, which
// comes before the read, then what the read brings, its Status, Rollout and Remediation, and its events. A template has no
// status, and so no mark for the rules of the colors and the contrast, as the nodes of `MARKLESS_KINDS`.
function controlPlaneTemplateDetails(state: string): Entry {
  const address = walkedControlPlaneOf(state, "template");

  return {
    view: CONTROL_PLANES_PAGE,
    place: "control-plane-details",
    state,
    cluster: "definitions",
    way: { page: "control-planes", details: address },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `KubeadmControlPlaneTemplate: ${address.split("/")[3]}` },
      { testId: "capi-template-details-section-status" },
      { testId: "capi-template-details-section-rollout" },
      { testId: "capi-template-details-section-remediation" },
      EVENTS_SECTION,
    ],
    rules: [...referencesOn(state), "nested-links", "empty-rows", "raw-digits", "overlap"],
    window: false,
    expects: [],
    shots: [{ part: "template", widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

const MISSING_CONTROL_PLANE =
  "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy/pre-review-not-found";

// The entries of the page of the control planes of SPEC-0011 on the cluster of the definitions, which the pull request of
// its sessions adds (SPEC-0011, "The pass of SPEC-0007"), in the order of those of the Machines and for the same
// reasons: the page with no control plane, its words those of the page (`capi-control-planes-empty`); the search of the
// page that matches nothing; the filter by the Cluster of `healthy`; the page with every control plane of every state;
// the details of a control plane not found and of an address that names none; those of `upgrading`, `machine-states`,
// `kamaji-healthy` and of the three sets of P16, the template of `machine-states`, then `deleting`, `healthy` and its
// template, whose references the walk follows; the panel in the details of the host of the control plane of `healthy`;
// that control plane as a node of the tree of its Cluster, with the sections that it shares with the details of the
// page (P5); and the page of the Machines under the chip of its owner, as the count of its Members opens it (P11). A
// template that is not found is no entry: its 404 is an error of the console that the walk counts, and the session of
// the control planes expects it and reads its words.
export const CONTROL_PLANES_ENTRIES: readonly Entry[] = [
  {
    view: CONTROL_PLANES_PAGE,
    place: "control-planes",
    state: "empty",
    cluster: "definitions",
    way: { page: "control-planes" },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [{ columns: CONTROL_PLANES_COLUMNS }, { testId: "capi-control-planes-empty" }],
    // No `a` and no `button`: no row, and no filter.
    rules: ["overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CONTROL_PLANES_PAGE,
    place: "control-planes",
    state: "no-match",
    cluster: "definitions",
    way: { page: "control-planes" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: CONTROL_PLANES_COLUMNS }],
    // The links of the host for the filter of the search, as on the page of the Machines.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CONTROL_PLANES_PAGE,
    place: "control-planes",
    state: "healthy",
    cluster: "definitions",
    way: { page: "control-planes", cluster: clusterAddressOf("healthy") },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: CONTROL_PLANES_COLUMNS }, { testId: "capi-control-planes-cluster-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "filter", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: CONTROL_PLANES_PAGE,
    place: "control-planes",
    state: "every-state",
    cluster: "definitions",
    way: { page: "control-planes" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: CONTROL_PLANES_COLUMNS }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  notHappy(
    CONTROL_PLANES_PAGE,
    "control-plane-details",
    "not-found",
    { page: "control-planes", details: MISSING_CONTROL_PLANE },
    [{ text: "KubeadmControlPlane: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    CONTROL_PLANES_PAGE,
    "control-plane-details",
    "address-with-no-control-plane",
    { page: "control-planes", details: "pre-review" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  controlPlaneDetails("upgrading", "rollout"),
  controlPlaneDetails("machine-states", "certificates"),
  controlPlaneDetails("kamaji-healthy", "contract"),
  controlPlaneDetails("control-plane-single", "members"),
  controlPlaneDetails("control-plane-remediating", "remediation"),
  controlPlaneDetails("control-plane-external-etcd", "members"),
  controlPlaneTemplateDetails("machine-states"),
  controlPlaneDetails("deleting", "members"),
  controlPlaneDetails("healthy", "members"),
  controlPlaneTemplateDetails("healthy"),
  // The panel of the KubeadmControlPlanes in the details of the host, from the list of the host for them (P7; SPEC-0011,
  // P15): told from the panels of the other kinds by the part of its screenshot.
  {
    view: CONTROL_PLANE_PANEL,
    place: "host-details",
    state: "healthy",
    cluster: "definitions",
    way: {
      hostList: "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
      details: walkedControlPlaneOf("healthy", "control-plane").split("/").slice(2).join("/"),
    },
    namespaces: "of-state",
    steps: [],
    parts: [{ testId: "capi-details-section-status" }, { testId: "capi-control-plane-section-members" }],
    rules: machineDetailsRules("healthy"),
    window: true,
    expects: [],
    shots: [{ part: "control-plane", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  nodeDetails("healthy", { nodeOf: "KubeadmControlPlane" }, "kubeadmcontrolplane", true),
  {
    view: MACHINES_PAGE,
    place: "machines",
    state: "healthy",
    cluster: "definitions",
    way: { page: "machines", owner: walkedControlPlaneOf("healthy", "control-plane") },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }, { testId: "capi-machines-owner-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "owner", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
];

// The details of a ClusterClass that the walk opens, over the page of the ClusterClasses, the namespace of its state
// alone in the filter: the title of the drawer, the Status and the Clusters, the section that the class is opened for,
// and the events (SPEC-0017, P1), each found once (SPEC-0012, "The details of a ClusterClass"). Its two tables are read
// for their overlap by no rule: their session reads them cell by cell, and their boxes at each width (P16).
function clusterClassDetails(state: string, which: string, section: string): Entry {
  const address = clusterClassAddressOf(state, which);

  return {
    view: CLUSTER_CLASSES_PAGE,
    place: "cluster-class-details",
    state,
    cluster: "definitions",
    way: { page: "cluster-classes", details: address },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `ClusterClass: ${address.split("/")[1]}` },
      { testId: "capi-details-section-status" },
      { testId: "capi-class-details-clusters" },
      { testId: `capi-class-details-${section}` },
      EVENTS_SECTION,
    ],
    rules: machineDetailsRules(state),
    window: true,
    expects: [],
    shots: [{ part: which, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

const MISSING_CLUSTER_CLASS = "freelens-capi-healthy/pre-review-not-found";

// The entries of the page of the ClusterClasses of SPEC-0012 on the cluster of the definitions, which the pull request of
// its sessions adds (SPEC-0012, "The pass of SPEC-0007"), in the order of those of the Machines and for the same reasons:
// the page with no ClusterClass, its words those of the page (`capi-cluster-classes-empty`), in a namespace with no
// Cluster, since each class of the fixtures has a Cluster beside it; the search of the page that matches nothing; the
// page with every class of every state; the details of a class not found and of an address that names none; the details
// of each class of the sets of P15, then of that of `healthy`, whose references the walk follows; the panel in the
// details of the host of that class; the class of `topology-states` as a node of the tree of its Cluster, with the
// sections that the node of a class shares with the details of the page (SPEC-0012, P7); and the page of the Clusters
// under the chip of the class of `healthy`, with its namespace selected, and with another one selected alone, where the
// page says that it has not read the Clusters of the namespace of the class (P4). The details of the Clusters of
// `TOPOLOGY_STATES` are among those of the details of a Cluster, one for each state, and are opened there alone.
export const CLUSTER_CLASSES_ENTRIES: readonly Entry[] = [
  {
    view: CLUSTER_CLASSES_PAGE,
    place: "cluster-classes",
    state: "empty",
    cluster: "definitions",
    way: { page: "cluster-classes" },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [{ columns: CLUSTER_CLASSES_COLUMNS }, { testId: "capi-cluster-classes-empty" }],
    // No `a` and no `button`: no row, and no filter.
    rules: ["overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CLUSTER_CLASSES_PAGE,
    place: "cluster-classes",
    state: "no-match",
    cluster: "definitions",
    way: { page: "cluster-classes" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: CLUSTER_CLASSES_COLUMNS }],
    // The links of the host for the filter of the search, as on the page of the Machines.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CLUSTER_CLASSES_PAGE,
    place: "cluster-classes",
    state: "every-state",
    cluster: "definitions",
    way: { page: "cluster-classes" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: CLUSTER_CLASSES_COLUMNS }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  notHappy(
    CLUSTER_CLASSES_PAGE,
    "cluster-class-details",
    "not-found",
    { page: "cluster-classes", details: MISSING_CLUSTER_CLASS },
    [{ text: "ClusterClass: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    CLUSTER_CLASSES_PAGE,
    "cluster-class-details",
    "address-with-no-class",
    { page: "cluster-classes", details: "pre-review" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  clusterClassDetails("topology-states", "call-failed", "infrastructure"),
  clusterClassDetails("topology-states", "conflict", "variables"),
  clusterClassDetails("topology-states", "full", "patches"),
  clusterClassDetails("topology-states", "old-reference", "control-plane"),
  clusterClassDetails("topology-states", "older-generation", "workers"),
  clusterClassDetails("topology-failed", "class", "versions"),
  clusterClassDetails("topology-hook-blocked", "class", "versions"),
  clusterClassDetails("topology-deferred", "class", "versions"),
  clusterClassDetails("topology-pending", "class", "versions"),
  clusterClassDetails("healthy", "class", "variables"),
  // The panel of the ClusterClasses in the details of the host of a class, from the list of the host for them (P7;
  // SPEC-0012, P7): told from the panels of the other kinds by the part of its screenshot.
  {
    view: CLUSTER_CLASS_PANEL,
    place: "host-details",
    state: "healthy",
    cluster: "definitions",
    way: { hostList: "clusterclasses.cluster.x-k8s.io", details: clusterClassAddressOf("healthy", "class") },
    namespaces: "of-state",
    steps: [],
    parts: [{ testId: "capi-details-section-status" }, { testId: "capi-class-details-clusters" }],
    rules: machineDetailsRules("healthy"),
    window: true,
    expects: [],
    shots: [{ part: "cluster-class", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: TREE_PAGE,
    place: "node-details",
    state: "topology-states",
    cluster: "definitions",
    way: {
      page: "cluster-tree",
      cluster: clusterAddressOf("topology-states"),
      details: `cluster.x-k8s.io/ClusterClass/${clusterClassAddressOf("topology-states", "full").split("/")[1]}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: [...nodePartsOf("ClusterClass"), { testId: "capi-class-details-variables" }],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"],
    window: true,
    expects: [],
    // Kept in view by the page of the tree, as the node of the Machine above (P12).
    shots: [{ part: "cluster-class-full", widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
    judgment: [WORDS],
  },
  {
    view: CLUSTERS_PAGE,
    place: "clusters",
    state: "class-not-selected",
    cluster: "definitions",
    way: { page: "clusters", class: clusterClassAddressOf("healthy", "class") },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [
      { columns: CLUSTERS_COLUMNS },
      { testId: "capi-clusters-class-chip" },
      { testId: "capi-clusters-filter-outside" },
    ],
    // The chip is the one control: the words are those of the page, in the place of those of the host.
    rules: ["nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CLUSTERS_PAGE,
    place: "clusters",
    state: "healthy",
    cluster: "definitions",
    way: { page: "clusters", class: clusterClassAddressOf("healthy", "class") },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: CLUSTERS_COLUMNS }, { testId: "capi-clusters-class-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "class", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
];

// The two kinds of SPEC-0013 as their entries name them: the page and the panel of the kind, the list of the host for
// it, the place of its page and that of its details, the titles of its columns, what begins the test ids of its page
// and of its details, the sections that the details of each object have, and whether its views draw the marks of a
// status, which also change with the time: a MachineDrainRule has no status and draws none but Deleting, which no rule
// of the fixtures is (SPEC-0013, P9), so that the rules of the colors and the contrast would read nothing.
interface CheckKind {
  readonly kind: "MachineHealthCheck" | "MachineDrainRule";
  readonly page: ViewRef;
  readonly panel: ViewRef;
  readonly hostList: "machinehealthchecks.cluster.x-k8s.io" | "machinedrainrules.cluster.x-k8s.io";
  readonly list: "machine-health-checks" | "machine-drain-rules";
  readonly details: "machine-health-check-details" | "machine-drain-rule-details";
  readonly columns: readonly string[];
  readonly sections: readonly Part[];
  readonly marks: boolean;
  readonly addressOf: (state: string, which: string) => string;
}

const HEALTH_CHECKS: CheckKind = {
  kind: "MachineHealthCheck",
  page: MACHINE_HEALTH_CHECKS_PAGE,
  panel: MACHINE_HEALTH_CHECK_PANEL,
  hostList: "machinehealthchecks.cluster.x-k8s.io",
  list: "machine-health-checks",
  details: "machine-health-check-details",
  columns: MACHINE_HEALTH_CHECKS_COLUMNS,
  sections: [
    { testId: "capi-details-section-status" },
    { testId: "capi-machine-health-check-section-place" },
    { testId: "capi-machine-health-check-section-targets" },
    { testId: "capi-machine-health-check-section-remediation" },
    { testId: "capi-machine-health-check-section-checks" },
  ],
  marks: true,
  addressOf: healthCheckAddressOf,
};
const DRAIN_RULES: CheckKind = {
  kind: "MachineDrainRule",
  page: MACHINE_DRAIN_RULES_PAGE,
  panel: MACHINE_DRAIN_RULE_PANEL,
  hostList: "machinedrainrules.cluster.x-k8s.io",
  list: "machine-drain-rules",
  details: "machine-drain-rule-details",
  columns: MACHINE_DRAIN_RULES_COLUMNS,
  sections: [
    { testId: "capi-machine-drain-rule-section-rule" },
    { testId: "capi-machine-drain-rule-section-machines" },
    { testId: "capi-machine-drain-rule-section-pods" },
    { testId: "capi-machine-drain-rule-section-order-among" },
  ],
  marks: false,
  addressOf: drainRuleAddressOf,
};

// The rules of an entry of one of the two kinds: those given, without those of the marks for the kind that draws none.
function rulesOfKind(of: CheckKind, rules: readonly Rule[]): readonly Rule[] {
  return of.marks ? rules : rules.filter((rule) => rule !== "colors" && rule !== "contrast");
}

// The page of one of the two kinds with every object of a state, or of every state; with the filter by the Cluster of
// the state, its chip in the header, when `filtered` (SPEC-0013, P3).
function checksPage(of: CheckKind, state: string, filtered: boolean, window = of.marks): Entry {
  return {
    view: of.page,
    place: of.list,
    state,
    cluster: "definitions",
    way: filtered ? { page: of.list, cluster: clusterAddressOf(state) } : { page: of.list },
    namespaces: state === "every-state" ? "every-state" : "of-state",
    steps: [],
    parts: [{ columns: of.columns }, ...(filtered ? [{ testId: `capi-${of.list}-cluster-chip` }] : [])],
    rules: rulesOfKind(of, MACHINE_LIST_RULES),
    window,
    expects: [],
    shots: [{ ...(filtered ? { part: "filter" } : {}), widths: state === "every-state" ? PAGE_WIDTHS : BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  };
}

// The states of the page and of the details of one of the two kinds that are not the happy one, as those of the
// ClusterClasses: the page with no object, its words those of the page, in a namespace with no Cluster, where no set of
// the fixtures is; the search that matches nothing; the details of an object not found; and those of an address that
// names none.
function checksNotHappy(of: CheckKind, none: string): readonly Entry[] {
  return [
    {
      view: of.page,
      place: of.list,
      state: "empty",
      cluster: "definitions",
      way: { page: of.list },
      namespaces: "with-no-cluster",
      steps: [],
      parts: [{ columns: of.columns }, { testId: `capi-${of.list}-empty` }],
      // No `a` and no `button`: no row, and no filter.
      rules: ["overlap"],
      window: false,
      expects: [],
      shots: [{ widths: BASE_WIDTH }],
      judgment: [WORDS],
    },
    {
      view: of.page,
      place: of.list,
      state: "no-match",
      cluster: "definitions",
      way: { page: of.list },
      namespaces: "every-state",
      steps: [{ search: NO_MATCH_WORDS }],
      parts: [{ columns: of.columns }],
      // The links of the host for the filter of the search, as on the page of the Machines.
      rules: ["empty-state", "nested-links", "overlap"],
      window: false,
      expects: [],
      shots: [{ widths: BASE_WIDTH }],
      judgment: [WORDS],
    },
    notHappy(
      of.page,
      of.details,
      "not-found",
      { page: of.list, details: "freelens-capi-healthy/pre-review-not-found" },
      [{ text: `${of.kind}: pre-review-not-found` }, { testId: "capi-details-not-found" }],
      false,
    ),
    notHappy(
      of.page,
      of.details,
      none,
      { page: of.list, details: "pre-review" },
      [{ testId: "capi-details-invalid" }],
      false,
    ),
  ];
}

// The details of an object of one of the two kinds that the walk opens, over its page, the namespace of its state alone
// in the filter: the title of the drawer, the sections that each object of the kind has, those that this one is opened
// for, and the events (SPEC-0017, P1), each found once (SPEC-0013, P4, P10).
function checkDetails(of: CheckKind, state: string, which: string, sections: readonly string[] = []): Entry {
  const address = of.addressOf(state, which);

  return {
    view: of.page,
    place: of.details,
    state,
    cluster: "definitions",
    way: { page: of.list, details: address },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `${of.kind}: ${address.split("/")[1]}` },
      ...of.sections,
      ...sections.map((testId) => ({ testId })),
      EVENTS_SECTION,
    ],
    rules: rulesOfKind(of, machineDetailsRules(state)),
    window: of.marks,
    expects: [],
    shots: [{ part: which, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The panel of one of the two kinds in the details of the host of an object, from the list of the host for the kind
// (P7; SPEC-0013, P6, P10): told from the panels of the other kinds by the part of its screenshot.
function checkPanel(of: CheckKind, state: string, which: string, part: string): Entry {
  return {
    view: of.panel,
    place: "host-details",
    state,
    cluster: "definitions",
    way: { hostList: of.hostList, details: of.addressOf(state, which) },
    namespaces: "of-state",
    steps: [],
    parts: of.sections,
    rules: rulesOfKind(of, machineDetailsRules(state)),
    window: of.marks,
    expects: [],
    shots: [{ part, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

const HEALTH_CHECK_STATES = "health-check-states";
const UNHEALTHY_SECTION = "capi-machine-health-check-section-unhealthy";
const WATCHED_MACHINE = machineDetails(HEALTH_CHECK_STATES, "watched");
// The open menu of the marks of the Machine that skips its remediation, over its details (SPEC-0021, P1, P4, P7): an item
// that is off with its reason under it, one that takes a mark off, and the row Marks.
const MARKED_MACHINE = machineDetails(HEALTH_CHECK_STATES, "marks");

// The entries of the page of the health checks of SPEC-0013 on the cluster of the definitions, which the pull request
// of its sessions adds (SPEC-0013, "In Freelens, on the definitions and the fixtures"), with those of the views of
// other kinds that name a check: the states that are not the happy one; the page with every check of every state, under
// the chip of the Cluster of `healthy` (P3), and with the nine of `health-check-states` alone; the details of the
// checks of `WALKED_HEALTH_CHECKS`; the panel in the details of the host and the node of the tree of one of them (P6);
// the page of the Machines under the chip of that check, its targets (P8); and the details of a Machine with the row of
// the checks that watch it and that of the rules that apply to it (P12);
// and those of the Machine there that skips its remediation, with the open menu of its marks (SPEC-0021). None of these states is one whose references
// the walk follows on this cluster (P10): it follows those of the check of the demo.
export const HEALTH_CHECKS_ENTRIES: readonly Entry[] = [
  ...checksNotHappy(HEALTH_CHECKS, "address-with-no-check"),
  checksPage(HEALTH_CHECKS, "healthy", true),
  checksPage(HEALTH_CHECKS, HEALTH_CHECK_STATES, false),
  checksPage(HEALTH_CHECKS, "every-state", false),
  checkDetails(HEALTH_CHECKS, HEALTH_CHECK_STATES, "at-the-bound", [UNHEALTHY_SECTION]),
  checkDetails(HEALTH_CHECKS, HEALTH_CHECK_STATES, "above-the-limit", [UNHEALTHY_SECTION]),
  checkDetails(HEALTH_CHECKS, HEALTH_CHECK_STATES, "external", [UNHEALTHY_SECTION]),
  checkDetails(HEALTH_CHECKS, HEALTH_CHECK_STATES, "own-pause"),
  checkDetails(HEALTH_CHECKS, HEALTH_CHECK_STATES, "not-shown"),
  checkDetails(HEALTH_CHECKS, HEALTH_CHECK_STATES, "no-targets"),
  checkDetails(HEALTH_CHECKS, "paused", "workers"),
  checkDetails(HEALTH_CHECKS, "provisioning", "workers"),
  checkDetails(HEALTH_CHECKS, "remediation", "workers", [UNHEALTHY_SECTION]),
  checkPanel(HEALTH_CHECKS, HEALTH_CHECK_STATES, "at-the-bound", "machine-health-check"),
  {
    view: TREE_PAGE,
    place: "node-details",
    state: HEALTH_CHECK_STATES,
    cluster: "definitions",
    way: {
      page: "cluster-tree",
      cluster: clusterAddressOf(HEALTH_CHECK_STATES),
      details: `cluster.x-k8s.io/MachineHealthCheck/${WALKED_HEALTH_CHECKS[HEALTH_CHECK_STATES]?.["at-the-bound"]}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: [...nodePartsOf("MachineHealthCheck"), { testId: UNHEALTHY_SECTION }],
    rules: machineDetailsRules(HEALTH_CHECK_STATES),
    window: true,
    expects: [],
    // Kept in view by the page of the tree, as the node of the Machine above (P12).
    shots: [{ part: "machine-health-check", widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
    judgment: [WORDS],
  },
  machinesUnder("health-check", { healthCheck: healthCheckAddressOf(HEALTH_CHECK_STATES, "at-the-bound") }),
  {
    ...WATCHED_MACHINE,
    parts: [
      ...WATCHED_MACHINE.parts.filter((part) => part !== EVENTS_SECTION),
      { testId: "capi-machine-place-health-checks" },
      { testId: "capi-machine-place-drain-rules" },
      EVENTS_SECTION,
    ],
  },
  {
    ...MARKED_MACHINE,
    steps: [{ marks: true }],
    parts: [
      ...MARKED_MACHINE.parts.filter((part) => part !== EVENTS_SECTION),
      { testId: "capi-machine-place-marks" },
      { testId: "capi-machine-mark-first" },
      { testId: "capi-machine-mark-remediate" },
      { testId: "capi-machine-mark-skip" },
      EVENTS_SECTION,
    ],
  },
];

// The page of the Machines under the filter by a health check or by a drain rule of `health-check-states`, with its
// chip (SPEC-0013, P8).
function machinesUnder(
  filter: "health-check" | "drain-rule",
  by: { readonly healthCheck: string } | { readonly drainRule: string },
): Entry {
  return {
    view: MACHINES_PAGE,
    place: "machines",
    state: HEALTH_CHECK_STATES,
    cluster: "definitions",
    way: { page: "machines", ...by },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }, { testId: `capi-machines-${filter}-chip` }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: filter, widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  };
}

// The entries of the page of the drain rules of SPEC-0013 on the cluster of the definitions, the same way: the page
// with every rule of every state and with those of the Cluster of `health-check-states` under its chip (P3), the
// details of every rule of the fixtures (P10), the panel in the details of the host of one, and the page of the
// Machines under its chip (P8). A rule is a node of no tree (P10).
export const DRAIN_RULES_ENTRIES: readonly Entry[] = [
  ...checksNotHappy(DRAIN_RULES, "address-with-no-rule"),
  checksPage(DRAIN_RULES, HEALTH_CHECK_STATES, true),
  checksPage(DRAIN_RULES, "every-state", false, true),
  checkDetails(DRAIN_RULES, HEALTH_CHECK_STATES, "logging-first"),
  checkDetails(DRAIN_RULES, HEALTH_CHECK_STATES, "skip-monitoring"),
  checkDetails(DRAIN_RULES, HEALTH_CHECK_STATES, "wait-jobs"),
  checkDetails(DRAIN_RULES, HEALTH_CHECK_STATES, "drain-rest"),
  checkDetails(DRAIN_RULES, "no-status", "rule"),
  checkPanel(DRAIN_RULES, HEALTH_CHECK_STATES, "skip-monitoring", "machine-drain-rule"),
  machinesUnder("drain-rule", { drainRule: drainRuleAddressOf(HEALTH_CHECK_STATES, "skip-monitoring") }),
];

// The provider whose details the walk opens, by its manifest label, on both clusters: the one whose `Provider` of
// `clusterctl` the fixtures of `no-status` hold, and the infrastructure provider of the demo (SPEC-0016, "In Freelens").
export const WALKED_PROVIDER = "infrastructure-docker";

// The sections of the details of a provider that no object of the operator records, each by its test id, since their
// titles are also those of rows and of the title of the drawer (SPEC-0016, "The details").
const PROVIDER_SECTIONS: readonly Part[] = [
  { testId: "capi-provider-details-view" },
  { testId: "capi-provider-details-deployments" },
  { testId: "capi-provider-details-inventory" },
  { testId: "capi-provider-details-kinds" },
  { testId: "capi-provider-details-clusters" },
];

// The entries of the page of the providers of SPEC-0016 on the cluster of the definitions, which the pull request of its
// sessions adds: the page with the namespaces of every state selected, whose filter counts Clusters and leaves out no
// provider, so that its rows are the providers of the definitions, with the entry of `clusterctl` of `no-status`, and the
// place opens no state of the fixtures (P12); the search that matches nothing; the details of a label that no row holds;
// and those of the provider of that entry, whose references the walk follows on the demo cluster, where it serves two
// Clusters and not one for each state.
export const PROVIDERS_ENTRIES: readonly Entry[] = [
  {
    view: PROVIDERS_PAGE,
    place: "providers",
    state: "no-status",
    cluster: "definitions",
    way: { page: "providers" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: PROVIDERS_COLUMNS }, { testId: "capi-providers-list" }],
    rules: MACHINE_LIST_RULES,
    window: false,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: PROVIDERS_PAGE,
    place: "providers",
    state: "no-match",
    cluster: "definitions",
    way: { page: "providers" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ testId: "capi-providers-no-match" }],
    // No `a` and no `button`: no row, and the words of the page in the place of those of the host, which hold a link.
    rules: ["empty-state", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  notHappy(
    PROVIDERS_PAGE,
    "provider-details",
    "not-found",
    { page: "providers", details: "pre-review" },
    [{ testId: "capi-details-not-found" }],
    false,
  ),
  {
    view: PROVIDERS_PAGE,
    place: "provider-details",
    state: "no-status",
    cluster: "definitions",
    way: { page: "providers", details: WALKED_PROVIDER },
    namespaces: "every-state",
    steps: [],
    parts: PROVIDER_SECTIONS,
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
];

// The details of the ClusterResourceSet of a state that the walk opens, over the page of the ClusterResourceSets, the
// namespace of the state alone in the filter: the title of the drawer, the Status, the selection, the Clusters, the
// resources and the events (SPEC-0017, P1), each found once (SPEC-0014, P5). Its table is read for its overlap by no
// rule, as those of a ClusterClass: its session reads it row by row.
function clusterResourceSetDetails(state: (typeof WALKED_CLUSTER_RESOURCE_SETS)[number]): Entry {
  const address = clusterResourceSetAddressOf(state);

  return {
    view: CLUSTER_RESOURCE_SETS_PAGE,
    place: "cluster-resource-set-details",
    state,
    cluster: "definitions",
    way: { page: "cluster-resource-sets", details: address },
    namespaces: "of-state",
    steps: [],
    parts: [{ text: `ClusterResourceSet: ${address.split("/")[1]}` }, ...CLUSTER_RESOURCE_SET_PARTS, EVENTS_SECTION],
    rules: machineDetailsRules(state),
    window: true,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The sections of the details of a ClusterResourceSet that are there for each, over the page and in the panel.
const CLUSTER_RESOURCE_SET_PARTS: readonly Part[] = [
  { testId: "capi-details-section-status" },
  { testId: "capi-details-section-selection" },
  { testId: "capi-details-section-clusters" },
  { testId: "capi-details-section-resources" },
];

const MISSING_CLUSTER_RESOURCE_SET = "freelens-capi-healthy/pre-review-not-found";

// The entries of the page of the ClusterResourceSets of SPEC-0014 on the cluster of the definitions, which the pull
// request of its details adds (SPEC-0014, "Pull requests", 3), in the order of those of the ClusterClasses and for the
// same reasons: the page with no ClusterResourceSet, its words those of the page (`capi-cluster-resource-sets-empty`), in
// a namespace with no Cluster, where no set of the fixtures is; the search of the page that matches nothing; the page
// with every set of every state; the page under the chip of the Cluster of `healthy`, as the section Add-ons of its
// details opens it (P3); the details of a set not found and of an address that names none; the details of the sets of
// `WALKED_CLUSTER_RESOURCE_SETS`, that of `healthy` last, whose references the walk follows; the panel in the details of
// the host of that set; and that set as a node of the tree of its Cluster, with the sections that the node shares with
// the details of the page (P5).
export const CLUSTER_RESOURCE_SETS_ENTRIES: readonly Entry[] = [
  {
    view: CLUSTER_RESOURCE_SETS_PAGE,
    place: "cluster-resource-sets",
    state: "empty",
    cluster: "definitions",
    way: { page: "cluster-resource-sets" },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [{ columns: CLUSTER_RESOURCE_SETS_COLUMNS }, { testId: "capi-cluster-resource-sets-empty" }],
    // No `a` and no `button`: no row, and no filter.
    rules: ["overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CLUSTER_RESOURCE_SETS_PAGE,
    place: "cluster-resource-sets",
    state: "no-match",
    cluster: "definitions",
    way: { page: "cluster-resource-sets" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: CLUSTER_RESOURCE_SETS_COLUMNS }],
    // The links of the host for the filter of the search, as on the page of the Machines.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: CLUSTER_RESOURCE_SETS_PAGE,
    place: "cluster-resource-sets",
    state: "every-state",
    cluster: "definitions",
    way: { page: "cluster-resource-sets" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: CLUSTER_RESOURCE_SETS_COLUMNS }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: CLUSTER_RESOURCE_SETS_PAGE,
    place: "cluster-resource-sets",
    state: "healthy",
    cluster: "definitions",
    way: { page: "cluster-resource-sets", cluster: clusterAddressOf("healthy") },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: CLUSTER_RESOURCE_SETS_COLUMNS }, { testId: "capi-cluster-resource-sets-cluster-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "filter", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
  notHappy(
    CLUSTER_RESOURCE_SETS_PAGE,
    "cluster-resource-set-details",
    "not-found",
    { page: "cluster-resource-sets", details: MISSING_CLUSTER_RESOURCE_SET },
    [{ text: "ClusterResourceSet: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    CLUSTER_RESOURCE_SETS_PAGE,
    "cluster-resource-set-details",
    "address-with-no-set",
    { page: "cluster-resource-sets", details: "pre-review" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  clusterResourceSetDetails("paused"),
  clusterResourceSetDetails("provisioning"),
  clusterResourceSetDetails("healthy"),
  // The panel of the ClusterResourceSets in the details of the host of a set, from the list of the host for them (P7;
  // SPEC-0014, P5): told from the panels of the other kinds by the part of its screenshot.
  {
    view: CLUSTER_RESOURCE_SET_PANEL,
    place: "host-details",
    state: "healthy",
    cluster: "definitions",
    way: {
      hostList: "clusterresourcesets.addons.cluster.x-k8s.io",
      details: clusterResourceSetAddressOf("healthy"),
    },
    namespaces: "of-state",
    steps: [],
    parts: CLUSTER_RESOURCE_SET_PARTS,
    rules: machineDetailsRules("healthy"),
    window: true,
    expects: [],
    shots: [{ part: "cluster-resource-set", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: TREE_PAGE,
    place: "node-details",
    state: "healthy",
    cluster: "definitions",
    way: {
      page: "cluster-tree",
      cluster: clusterAddressOf("healthy"),
      details: `addons.cluster.x-k8s.io/ClusterResourceSet/${NETWORK_ADD_ON}`,
    },
    namespaces: "of-state",
    steps: [],
    parts: [...nodePartsOf("ClusterResourceSet"), { testId: "capi-details-section-selection" }],
    rules: machineDetailsRules("healthy"),
    window: true,
    expects: [],
    // Kept in view by the page of the tree, as the node of the Machine above (P12).
    shots: [{ part: "cluster-resource-set", widths: BASE_WIDTH, keep: { selector: SELECTED_NODE, by: "page" } }],
    judgment: [WORDS],
  },
  // The nodes of the bootstrap kinds, after the views of the ClusterResourceSets, the other kind of SPEC-0014 ("In
  // Freelens", 5).
  bootstrapNodeDetails("kubeadmconfig-ready"),
  bootstrapNodeDetails("kubeadmconfig-failed"),
  bootstrapNodeDetails("kubeadmconfig-waiting"),
  bootstrapNodeDetails("kubeadmconfigtemplate"),
];

// The rules of the details of an IPAddressClaim, of an IPAddress or of an ExtensionConfig, over the page or in the panel,
// as those of the details of a Machine; the references are followed where the entry says so, since the one state that
// holds these objects is none of those of `REFERENCE_STATES`.
function ipamDetailsRules(references: boolean): readonly Rule[] {
  return [...(references ? (["references"] as const) : []), ...machineDetailsRules(IP_ADDRESSES_STATE)];
}

// The sections of the details of a claim, and those of an address, which has no Status unless it is being deleted
// (SPEC-0015, P7).
const IP_ADDRESS_CLAIM_PARTS: readonly Part[] = [
  { testId: "capi-details-section-status" },
  { testId: "capi-ip-address-claim-section-place" },
  { testId: "capi-ip-address-claim-section-pool" },
  { testId: "capi-ip-address-claim-section-address" },
];
const IP_ADDRESS_PARTS: readonly Part[] = [
  { testId: "capi-ip-address-section-place" },
  { testId: "capi-ip-address-section-address" },
];

// The details of a claim or of an address that the walk opens, over the page of the IP addresses with no filter by a
// Cluster, the namespace of its state alone in the filter of the host: the title of the one drawer of the page, which
// names the kind, its sections and the events (SPEC-0017, P1), each found once.
function ipAddressDetails(which: keyof typeof WALKED_IP_ADDRESSES, references: boolean): Entry {
  const { kind, name } = WALKED_IP_ADDRESSES[which];

  return {
    view: IP_ADDRESSES_PAGE,
    place: "ip-address-details",
    state: IP_ADDRESSES_STATE,
    cluster: "definitions",
    way: { page: "ip-addresses", details: ipAddressDetailsOf(which) },
    namespaces: "of-state",
    steps: [],
    parts: [
      { text: `${kind}: ${name}` },
      ...(kind === "IPAddress" ? IP_ADDRESS_PARTS : IP_ADDRESS_CLAIM_PARTS),
      EVENTS_SECTION,
    ],
    rules: ipamDetailsRules(references),
    window: true,
    expects: [],
    shots: [{ part: which, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

const MISSING_IP_ADDRESS_CLAIM = "freelens-capi-healthy/pre-review-not-found";

// The entries of the page of the IP addresses of SPEC-0015 on the cluster of the definitions, which the pull request of
// its sessions adds (SPEC-0015, "Pull requests", 5), in the order of those of the ClusterResourceSets and for the same
// reasons: the page with no claim, its words those of the page (`capi-ip-addresses-empty`), in a namespace with no
// Cluster; the search of the page that matches nothing; the page with every claim of every state, under the notice of
// the addresses with no claim (P9); the page under the chip of the Cluster of `ip-addresses`, as the details of a
// Cluster open it; the details of a claim not found and of an address that names none; the details of
// `WALKED_IP_ADDRESSES`; and the panels of a claim and of an address in the details of the host, whose references their
// details over the page have followed. No rule reads the tone of a mark as one word or another, so that a claim that
// waits, whose tone changes ten minutes after its creation when it names no Cluster, is read the same before and after.
export const IP_ADDRESSES_ENTRIES: readonly Entry[] = [
  {
    view: IP_ADDRESSES_PAGE,
    place: "ip-addresses",
    state: "empty",
    cluster: "definitions",
    way: { page: "ip-addresses" },
    namespaces: "with-no-cluster",
    steps: [],
    parts: [{ columns: IP_ADDRESSES_COLUMNS }, { testId: "capi-ip-addresses-empty" }],
    // No `a` and no `button`: no row, no notice and no filter.
    rules: ["overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: IP_ADDRESSES_PAGE,
    place: "ip-addresses",
    state: "no-match",
    cluster: "definitions",
    way: { page: "ip-addresses" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: IP_ADDRESSES_COLUMNS }],
    // The links of the host for the filter of the search, as on the page of the Machines.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  {
    view: IP_ADDRESSES_PAGE,
    place: "ip-addresses",
    state: "every-state",
    cluster: "definitions",
    way: { page: "ip-addresses" },
    namespaces: "every-state",
    steps: [],
    parts: [{ testId: "capi-unclaimed-addresses" }, { columns: IP_ADDRESSES_COLUMNS }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: IP_ADDRESSES_PAGE,
    place: "ip-addresses",
    state: IP_ADDRESSES_STATE,
    cluster: "definitions",
    way: { page: "ip-addresses", cluster: clusterAddressOf(IP_ADDRESSES_STATE) },
    namespaces: "of-state",
    steps: [],
    parts: [{ columns: IP_ADDRESSES_COLUMNS }, { testId: "capi-ip-addresses-cluster-chip" }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ part: "filter", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
  },
  notHappy(
    IP_ADDRESSES_PAGE,
    "ip-address-details",
    "not-found",
    { page: "ip-addresses", details: MISSING_IP_ADDRESS_CLAIM },
    [{ text: "IPAddressClaim: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    IP_ADDRESSES_PAGE,
    "ip-address-details",
    "address-with-no-claim",
    { page: "ip-addresses", details: "pre-review" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  ipAddressDetails("exhausted", false),
  ipAddressDetails("fulfilled", true),
  ipAddressDetails("other", true),
  {
    view: IP_ADDRESS_CLAIM_PANEL,
    place: "host-details",
    state: IP_ADDRESSES_STATE,
    cluster: "definitions",
    way: { hostList: "ipaddressclaims.ipam.cluster.x-k8s.io", details: ipAddressDetailsOf("fulfilled") },
    namespaces: "of-state",
    steps: [],
    parts: IP_ADDRESS_CLAIM_PARTS,
    rules: ipamDetailsRules(false),
    window: true,
    expects: [],
    shots: [{ part: "ip-address-claim", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  // The address of the claim, which has its name.
  {
    view: IP_ADDRESS_PANEL,
    place: "host-details",
    state: IP_ADDRESSES_STATE,
    cluster: "definitions",
    way: { hostList: "ipaddresses.ipam.cluster.x-k8s.io", details: ipAddressDetailsOf("fulfilled") },
    namespaces: "of-state",
    steps: [],
    parts: IP_ADDRESS_PARTS,
    rules: ipamDetailsRules(false),
    window: true,
    expects: [],
    shots: [{ part: "ip-address", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
];

// The sections of the details of an ExtensionConfig that are there for each, over the page and in the panel (SPEC-0015,
// P11).
const EXTENSION_CONFIG_PARTS: readonly Part[] = [
  { testId: "capi-details-section-status" },
  { testId: "capi-extension-config-section-endpoint" },
  { testId: "capi-extension-config-section-handlers" },
  { testId: "capi-extension-config-section-namespaces" },
];

// The details of an ExtensionConfig that the walk opens, by its name. The namespaces of every state are in the filter of
// the host, since the kind has none and the classes of its upgrade plan are read in those of the filter.
function extensionConfigDetails(name: (typeof WALKED_EXTENSION_CONFIGS)[number], references: boolean): Entry {
  return {
    view: RUNTIME_EXTENSIONS_PAGE,
    place: "extension-config-details",
    state: IP_ADDRESSES_STATE,
    cluster: "definitions",
    way: { page: "runtime-extensions", details: name },
    namespaces: "every-state",
    steps: [],
    parts: [{ text: `ExtensionConfig: ${name}` }, ...EXTENSION_CONFIG_PARTS, EVENTS_SECTION],
    rules: ipamDetailsRules(references),
    window: true,
    expects: [],
    shots: [{ part: name, widths: BASE_WIDTH }],
    judgment: [WORDS],
  };
}

// The entries of the page of the runtime extensions of SPEC-0015 on the cluster of the definitions, with those of the page
// of the IP addresses: the seven ExtensionConfigs, which `ip-addresses` brings and which no namespace of the filter
// leaves out, so that the page is opened once and is none of `EVERY_STATE_PLACES`; the search that matches nothing; the
// details of one not found and of an address that names none; the details of `WALKED_EXTENSION_CONFIGS`; and the panel
// in the details of the host. The page with no ExtensionConfig is that of the demo cluster.
export const RUNTIME_EXTENSIONS_ENTRIES: readonly Entry[] = [
  {
    view: RUNTIME_EXTENSIONS_PAGE,
    place: "runtime-extensions",
    state: IP_ADDRESSES_STATE,
    cluster: "definitions",
    way: { page: "runtime-extensions" },
    namespaces: "every-state",
    steps: [],
    parts: [{ columns: RUNTIME_EXTENSIONS_COLUMNS }],
    rules: MACHINE_LIST_RULES,
    window: true,
    expects: [],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
  },
  {
    view: RUNTIME_EXTENSIONS_PAGE,
    place: "runtime-extensions",
    state: "no-match",
    cluster: "definitions",
    way: { page: "runtime-extensions" },
    namespaces: "every-state",
    steps: [{ search: NO_MATCH_WORDS }],
    parts: [{ columns: RUNTIME_EXTENSIONS_COLUMNS }],
    // The links of the host for the filter of the search, as on the page of the Machines.
    rules: ["empty-state", "nested-links", "overlap"],
    window: false,
    expects: [],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  notHappy(
    RUNTIME_EXTENSIONS_PAGE,
    "extension-config-details",
    "not-found",
    { page: "runtime-extensions", details: "pre-review-not-found" },
    [{ text: "ExtensionConfig: pre-review-not-found" }, { testId: "capi-details-not-found" }],
    false,
  ),
  notHappy(
    RUNTIME_EXTENSIONS_PAGE,
    "extension-config-details",
    "address-with-no-extension",
    { page: "runtime-extensions", details: "pre-review/no-extension" },
    [{ testId: "capi-details-invalid" }],
    false,
  ),
  extensionConfigDetails("not-discovered", false),
  extensionConfigDetails("discovered", true),
  {
    view: EXTENSION_CONFIG_PANEL,
    place: "host-details",
    state: IP_ADDRESSES_STATE,
    cluster: "definitions",
    way: { hostList: "extensionconfigs.runtime.cluster.x-k8s.io", details: "discovered" },
    namespaces: "every-state",
    steps: [],
    parts: EXTENSION_CONFIG_PARTS,
    rules: ipamDetailsRules(false),
    window: true,
    expects: [],
    shots: [{ part: "extension-config", widths: BASE_WIDTH }],
    judgment: [WORDS],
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
      parts: [
        { text: `Cluster: ${address.split("/")[1]}` },
        { role: "button", name: "Open the tree of this Cluster" },
        ACCESS_SECTION,
        ADD_ONS_SECTION,
        EVENTS_SECTION,
      ],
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
      parts: [{ role: "button", name: "Open the tree of this Cluster" }, ACCESS_SECTION],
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

// The entry of a group of the sidebar on the demo cluster, by its id, its title and the id of its first page, which is
// open so that the group is active; its parent, the root entry, expanded, and its pages drawn under it by the walk, which
// expands every group at its start (SPEC-0008, P10).
function sidebarGroup(
  id: string,
  title: string,
  page: "machine-deployments" | "machine-health-checks" | "cluster-classes",
  walkthrough: string,
): Entry {
  return demo({
    view: { field: "clusterPageMenus", id, parentId: "cluster-api" },
    place: "sidebar",
    state: "demo",
    way: { page },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: title }],
    rules: [],
    shots: [{ part: id, widths: BASE_WIDTH }],
    judgment: [],
    walkthrough,
  });
}

// The three groups of the sidebar (SPEC-0008, P10), whose pages have the entries of their own specs.
export const SIDEBAR_GROUPS_DEMO_ENTRIES: readonly Entry[] = [
  sidebarGroup(
    "workers",
    "Workers",
    "machine-deployments",
    "Walk through the MachineDeployments and the MachineSets 1",
  ),
  sidebarGroup(
    "machine-rules",
    "Machine Rules",
    "machine-health-checks",
    "Walk through the health checks and the drain rules 1",
  ),
  sidebarGroup("platform", "Platform", "cluster-classes", "Walk through the ClusterClasses 1"),
];

const SIDEBAR_MACHINES: ViewRef = { field: "clusterPageMenus", id: "machines", parentId: "cluster-api" };
const MD = DEMO_CLUSTERS["demo-md"] ?? "";
const MP = DEMO_CLUSTERS["demo-mp"] ?? "";

// The details of a Machine of the demo, by its Cluster and its role (`machineOf`), over the page of the Machines in the
// namespace of the demo, or in the panel of the host: the Status and the Place found once, with the events over the
// page alone (SPEC-0017, P1, P7), the title of the drawer holding a name that differs from one demo cluster to the
// next.
function demoMachine(
  place: "machine-details" | "host-details",
  state: string,
  role: MachineRole,
  part: string,
  rules: readonly Rule[],
): Entry {
  return demo({
    view: place === "machine-details" ? MACHINES_PAGE : MACHINE_PANEL,
    place,
    state,
    way: place === "machine-details" ? { page: "machines" } : { hostList: "machines.cluster.x-k8s.io" },
    namespaces: "demo",
    steps: [{ machineOf: { cluster: state === "demo-mp" ? MP : MD, role } }],
    parts: [
      { testId: "capi-details-section-status" },
      { testId: "capi-machine-section-place" },
      ...(place === "machine-details" ? [EVENTS_SECTION] : []),
    ],
    rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", ...rules],
    shots: [{ part, widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: place === "machine-details" ? "Walk through the Machines 2" : "Walk through the Machines 4",
  });
}

// The entries of the page of the Machines of SPEC-0008 on the demo cluster (P7), which the pull request of its sessions
// adds: its entry of the sidebar, the third child of the root entry (SPEC-0008, P10), its parent expanded; the page in
// the namespace of the demo, with the keyboard path; the filter of P2 on `freelens-capi-md`, as the row of its workers
// in the details of the Cluster opens it; the details of a worker of `freelens-capi-md`, of the Machine of the pool of
// `freelens-capi-mp` and of the control plane Machine of `freelens-capi-md`, with the keyboard path on the last, each
// by its role; and the panel in the details of the host of that control plane Machine. The keyboard path runs on one
// entry of each new place, last in it, after the entries that follow the references alone.
export const MACHINES_DEMO_ENTRIES: readonly Entry[] = [
  demo({
    view: SIDEBAR_MACHINES,
    place: "sidebar",
    state: "demo",
    way: { page: "machines" },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: "Machines" }],
    rules: [],
    shots: [{ part: "machines", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the Machines 1",
  }),
  demo({
    view: MACHINES_PAGE,
    place: "machines",
    state: "demo-md",
    way: { page: "machines", cluster: MD },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }, { testId: "capi-machines-cluster-chip" }],
    rules: MACHINE_LIST_RULES,
    shots: [{ part: "filter", widths: BASE_WIDTH }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the Machines 3",
  }),
  demo({
    view: MACHINES_PAGE,
    place: "machines",
    state: "demo",
    way: { page: "machines" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: MACHINES_COLUMNS }],
    rules: [...MACHINE_LIST_RULES, "keyboard"],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the Machines 1",
  }),
  demoMachine("machine-details", "demo-md", "Worker", "worker", []),
  demoMachine("machine-details", "demo-mp", "Worker", "worker", []),
  demoMachine("machine-details", "demo-md", "Control plane", "control-plane", ["keyboard"]),
  demoMachine("host-details", "demo-md", "Control plane", "machine", []),
];

// The entries of the page of a kind of SPEC-0009 on the demo cluster (P7): its entry of the sidebar, its parent
// expanded; the page in the namespace of the demo; and the details of the one object of the kind of `freelens-capi-md`,
// opened from its row since its name is random, whose references the walk follows; the keyboard path on the page and on
// the details. The walk of the MachineDeployments and of the MachineSets of TRY-IT.md opens the first page and its
// details in two steps and the second page with its details in the one after them.
function replicasDemoEntries(
  of: ReplicasKind,
  sidebar: string,
  section: string,
  part: string,
  steps: readonly [page: number, details: number],
): readonly Entry[] {
  const walk = "Walk through the MachineDeployments and the MachineSets";

  return [
    demo({
      view: { field: "clusterPageMenus", id: of.list, parentId: "workers" },
      place: "sidebar",
      state: "demo",
      way: { page: of.list },
      namespaces: "demo",
      steps: [{ expandParent: true }],
      parts: [{ text: sidebar }],
      rules: [],
      shots: [{ part: of.list, widths: BASE_WIDTH }],
      judgment: [],
      walkthrough: `${walk} ${steps[0]}`,
    }),
    demo({
      view: of.page,
      place: of.list,
      state: "demo",
      way: { page: of.list },
      namespaces: "demo",
      steps: [],
      parts: [{ columns: of.columns }],
      rules: [...MACHINE_LIST_RULES, "keyboard"],
      shots: [{ widths: PAGE_WIDTHS }],
      judgment: [CUT_VALUES, WORDS],
      walkthrough: `${walk} ${steps[0]}`,
    }),
    demo({
      view: of.page,
      place: of.details,
      state: "demo-md",
      way: { page: of.list },
      namespaces: "demo",
      steps: [{ replicasOf: { kind: of.kind, cluster: MD } }],
      parts: [
        { testId: "capi-details-section-status" },
        { testId: `${of.testIds}-section-place` },
        { testId: `${of.testIds}-section-${section}` },
        EVENTS_SECTION,
      ],
      rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", "keyboard"],
      shots: [{ part, widths: BASE_WIDTH }],
      judgment: [WORDS],
      walkthrough: `${walk} ${steps[1]}`,
    }),
  ];
}

export const MACHINE_DEPLOYMENTS_DEMO_ENTRIES: readonly Entry[] = replicasDemoEntries(
  MACHINE_DEPLOYMENTS,
  "Machine Deployments",
  "rollout",
  "deployment",
  [1, 2],
);
export const MACHINE_SETS_DEMO_ENTRIES: readonly Entry[] = replicasDemoEntries(
  MACHINE_SETS,
  "Machine Sets",
  "machines",
  "set",
  [3, 3],
);

// The entries of the page of the MachinePools of SPEC-0010 on the demo cluster (P7), which the pull request of its
// sessions adds: its entry of the sidebar (SPEC-0010, P10), its parent expanded; the page in the namespace of the demo;
// and the details of the pool of `freelens-capi-mp`, the only one of the demo, opened from its row since its name is
// random, whose references the walk follows; the keyboard path on the page and on the details.
export const MACHINE_POOLS_DEMO_ENTRIES: readonly Entry[] = [
  demo({
    view: { field: "clusterPageMenus", id: "machine-pools", parentId: "workers" },
    place: "sidebar",
    state: "demo",
    way: { page: "machine-pools" },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: "Machine Pools" }],
    rules: [],
    shots: [{ part: "machine-pools", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the MachinePools 1",
  }),
  demo({
    view: MACHINE_POOLS_PAGE,
    place: "machine-pools",
    state: "demo",
    way: { page: "machine-pools" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: MACHINE_POOLS_COLUMNS }],
    rules: [...MACHINE_LIST_RULES, "keyboard"],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the MachinePools 1",
  }),
  demo({
    view: MACHINE_POOLS_PAGE,
    place: "machine-pool-details",
    state: "demo-mp",
    way: { page: "machine-pools" },
    namespaces: "demo",
    steps: [{ machinePoolOf: { cluster: MP } }],
    parts: [
      { testId: "capi-details-section-status" },
      { testId: "capi-machine-pool-section-place" },
      { testId: "capi-machine-pool-section-machines" },
      EVENTS_SECTION,
    ],
    rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", "keyboard"],
    shots: [{ part: "pool", widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: "Walk through the MachinePools 2",
  }),
];

// The entries of the page of the control planes of SPEC-0011 on the demo cluster (P7), which the pull request of its
// sessions adds: its entry of the sidebar (SPEC-0011, P6), its parent expanded, opened here alone as that of the other
// pages is; the page in the namespace of the demo; and the details of the control plane of `freelens-capi-md`, by its
// Cluster, whose references the walk follows; the keyboard path on the page and on the details.
export const CONTROL_PLANES_DEMO_ENTRIES: readonly Entry[] = [
  demo({
    view: { field: "clusterPageMenus", id: "control-planes", parentId: "cluster-api" },
    place: "sidebar",
    state: "demo",
    way: { page: "control-planes" },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: "Control Planes" }],
    rules: [],
    shots: [{ part: "control-planes", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the control planes 1",
  }),
  demo({
    view: CONTROL_PLANES_PAGE,
    place: "control-planes",
    state: "demo",
    way: { page: "control-planes" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: CONTROL_PLANES_COLUMNS }],
    rules: [...MACHINE_LIST_RULES, "keyboard"],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the control planes 1",
  }),
  demo({
    view: CONTROL_PLANES_PAGE,
    place: "control-plane-details",
    state: "demo-md",
    way: { page: "control-planes" },
    namespaces: "demo",
    steps: [{ controlPlaneOf: { cluster: MD } }],
    parts: [
      { testId: "capi-details-section-status" },
      { testId: "capi-control-plane-section-place" },
      { testId: "capi-control-plane-section-members" },
      { testId: "capi-control-plane-section-template" },
      EVENTS_SECTION,
    ],
    rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", "keyboard"],
    shots: [{ part: "control-plane", widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: "Walk through the control planes 2",
  }),
];

// The ClusterClass of the demo, which both Clusters of the demo use: the one of the template of the release, in their
// namespace, whose name holds no random suffix (TRY-IT.md).
export const DEMO_CLUSTER_CLASS = `${DEMO_NAMESPACE}/quick-start`;

// The entries of the page of the ClusterClasses of SPEC-0012 on the demo cluster (P7), which the pull request of its
// sessions adds: its entry of the sidebar (SPEC-0012, P3), its parent expanded, opened here alone as that of the other
// pages is; the page in the namespace of the demo; and the details of its one class, whose references the walk follows;
// the keyboard path on the page and on the details.
export const CLUSTER_CLASSES_DEMO_ENTRIES: readonly Entry[] = [
  demo({
    view: { field: "clusterPageMenus", id: "cluster-classes", parentId: "platform" },
    place: "sidebar",
    state: "demo",
    way: { page: "cluster-classes" },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: "Cluster Classes" }],
    rules: [],
    shots: [{ part: "cluster-classes", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the ClusterClasses 1",
  }),
  demo({
    view: CLUSTER_CLASSES_PAGE,
    place: "cluster-classes",
    state: "demo",
    way: { page: "cluster-classes" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: CLUSTER_CLASSES_COLUMNS }],
    rules: [...MACHINE_LIST_RULES, "keyboard"],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the ClusterClasses 1",
  }),
  demo({
    view: CLUSTER_CLASSES_PAGE,
    place: "cluster-class-details",
    state: "demo",
    way: { page: "cluster-classes", details: DEMO_CLUSTER_CLASS },
    namespaces: "demo",
    steps: [],
    parts: [
      { text: `ClusterClass: ${DEMO_CLUSTER_CLASS.split("/")[1]}` },
      { testId: "capi-details-section-status" },
      { testId: "capi-class-details-clusters" },
      { testId: "capi-class-details-variables" },
      { testId: "capi-class-details-patches" },
      EVENTS_SECTION,
    ],
    rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", "keyboard"],
    shots: [{ part: "class", widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: "Walk through the ClusterClasses 2",
  }),
];

// The entries of the page of the providers of SPEC-0016 on the demo cluster, which the pull request of its sessions adds:
// its entry of the sidebar (SPEC-0016, P12), its parent expanded, opened here alone as that of the other pages is; the
// page with the namespace of the demo, where every provider that `clusterctl` installed has its row; and the details of
// the infrastructure provider, whose references the walk follows; the keyboard path on the page and on the details.
export const PROVIDERS_DEMO_ENTRIES: readonly Entry[] = [
  demo({
    view: { field: "clusterPageMenus", id: "providers", parentId: "platform" },
    place: "sidebar",
    state: "demo",
    way: { page: "providers" },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: "Providers" }],
    rules: [],
    shots: [{ part: "providers", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the providers 1",
  }),
  demo({
    view: PROVIDERS_PAGE,
    place: "providers",
    state: "demo",
    way: { page: "providers" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: PROVIDERS_COLUMNS }, { testId: "capi-providers-list" }],
    rules: [...MACHINE_LIST_RULES, "keyboard"],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the providers 1",
  }),
  demo({
    view: PROVIDERS_PAGE,
    place: "provider-details",
    state: "demo",
    way: { page: "providers", details: WALKED_PROVIDER },
    namespaces: "demo",
    steps: [],
    parts: PROVIDER_SECTIONS,
    rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", "keyboard"],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: "Walk through the providers 2",
  }),
];

const HEALTH_CHECKS_WALK = "Walk through the health checks and the drain rules";

// The entry of the sidebar of one of the two kinds on the demo cluster, its parent expanded (SPEC-0013, P1).
function checksSidebar(of: CheckKind, title: string, step: number): Entry {
  return demo({
    view: { field: "clusterPageMenus", id: of.list, parentId: "machine-rules" },
    place: "sidebar",
    state: "demo",
    way: { page: of.list },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: title }],
    rules: [],
    shots: [{ part: of.list, widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: `${HEALTH_CHECKS_WALK} ${step}`,
  });
}

// The entries of the pages of SPEC-0013 on the demo cluster (P7), which the pull request of their sessions adds: the
// entry of the sidebar of each; the page of the health checks in the namespace of the demo; the details of the check of
// the workers of `freelens-capi-md`, by its Cluster, whose references the walk follows; the keyboard path on both; and
// the page of the drain rules, of which the demo has none, so that it says so and what a drain does then, and draws no
// control for the keyboard path (SPEC-0013, "The states that are not the happy one").
export const HEALTH_CHECKS_DEMO_ENTRIES: readonly Entry[] = [
  checksSidebar(HEALTH_CHECKS, "Machine Health Checks", 1),
  checksSidebar(DRAIN_RULES, "Machine Drain Rules", 3),
  demo({
    view: MACHINE_HEALTH_CHECKS_PAGE,
    place: "machine-health-checks",
    state: "demo",
    way: { page: "machine-health-checks" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: MACHINE_HEALTH_CHECKS_COLUMNS }],
    rules: [...MACHINE_LIST_RULES, "keyboard"],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: `${HEALTH_CHECKS_WALK} 1`,
  }),
  demo({
    view: MACHINE_HEALTH_CHECKS_PAGE,
    place: "machine-health-check-details",
    state: "demo",
    way: { page: "machine-health-checks" },
    namespaces: "demo",
    steps: [{ healthCheckOf: { cluster: MD } }],
    parts: [...HEALTH_CHECKS.sections, EVENTS_SECTION],
    rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", "keyboard"],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: `${HEALTH_CHECKS_WALK} 2`,
  }),
  demo({
    view: MACHINE_DRAIN_RULES_PAGE,
    place: "machine-drain-rules",
    state: "demo",
    way: { page: "machine-drain-rules" },
    namespaces: "demo",
    steps: [],
    parts: [
      { columns: MACHINE_DRAIN_RULES_COLUMNS },
      { testId: "capi-machine-drain-rules-empty" },
      { testId: "capi-machine-drain-rules-no-rules" },
    ],
    rules: ["overlap"],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: `${HEALTH_CHECKS_WALK} 3`,
  }),
];

// The ClusterResourceSet of the demo, which applies the network add-on of `freelens-capi-md`, by the template
// `development` of the release (TRY-IT.md): its name holds no random suffix.
export const DEMO_CLUSTER_RESOURCE_SET = `${DEMO_NAMESPACE}/${NETWORK_ADD_ON}`;

// The entries of the page of the ClusterResourceSets of SPEC-0014 on the demo cluster (P7), which the pull request of its
// details adds: its entry of the sidebar (SPEC-0014, P1), its parent expanded, opened here alone as that of the other
// pages is; the page in the namespace of the demo; and the details of its one set, whose references the walk follows; the
// keyboard path on the page and on the details.
export const CLUSTER_RESOURCE_SETS_DEMO_ENTRIES: readonly Entry[] = [
  demo({
    view: { field: "clusterPageMenus", id: "cluster-resource-sets", parentId: "platform" },
    place: "sidebar",
    state: "demo",
    way: { page: "cluster-resource-sets" },
    namespaces: "demo",
    steps: [{ expandParent: true }],
    parts: [{ text: "Cluster Resource Sets" }],
    rules: [],
    shots: [{ part: "cluster-resource-sets", widths: BASE_WIDTH }],
    judgment: [],
    walkthrough: "Walk through the ClusterResourceSets 1",
  }),
  demo({
    view: CLUSTER_RESOURCE_SETS_PAGE,
    place: "cluster-resource-sets",
    state: "demo",
    way: { page: "cluster-resource-sets" },
    namespaces: "demo",
    steps: [],
    parts: [{ columns: CLUSTER_RESOURCE_SETS_COLUMNS }],
    rules: [...MACHINE_LIST_RULES, "keyboard"],
    shots: [{ widths: PAGE_WIDTHS }],
    judgment: [CUT_VALUES, WORDS],
    walkthrough: "Walk through the ClusterResourceSets 1",
  }),
  demo({
    view: CLUSTER_RESOURCE_SETS_PAGE,
    place: "cluster-resource-set-details",
    state: "demo",
    way: { page: "cluster-resource-sets", details: DEMO_CLUSTER_RESOURCE_SET },
    namespaces: "demo",
    steps: [],
    parts: [
      { text: `ClusterResourceSet: ${DEMO_CLUSTER_RESOURCE_SET.split("/")[1]}` },
      ...CLUSTER_RESOURCE_SET_PARTS,
      EVENTS_SECTION,
    ],
    rules: ["references", "nested-links", "empty-rows", "raw-digits", "overlap", "colors", "contrast", "keyboard"],
    shots: [{ widths: BASE_WIDTH }],
    judgment: [WORDS],
    walkthrough: "Walk through the ClusterResourceSets 2",
  }),
];

// The entries of the pages of the IP addresses and of the runtime extensions of SPEC-0015 on the demo cluster (P7), which
// the pull request of their sessions adds: the entry of the sidebar of each, its parent expanded, opened here alone as
// that of the other pages is, and the page, which says that it is empty: the demo runs an IPAM provider and a runtime
// extension, and nobody makes a claim or an ExtensionConfig there (SPEC-0015, P16). A page with no row draws no control,
// so the keyboard path has nothing to read there.
function emptyDemoEntries(of: {
  readonly page: "ip-addresses" | "runtime-extensions";
  readonly view: ViewRef;
  readonly title: string;
  readonly columns: readonly string[];
  readonly walkthrough: string;
}): readonly Entry[] {
  return [
    demo({
      view: { field: "clusterPageMenus", id: of.page, parentId: "platform" },
      place: "sidebar",
      state: "demo",
      way: { page: of.page },
      namespaces: "demo",
      steps: [{ expandParent: true }],
      parts: [{ text: of.title }],
      rules: [],
      shots: [{ part: of.page, widths: BASE_WIDTH }],
      judgment: [],
      walkthrough: `${of.walkthrough} 1`,
    }),
    demo({
      view: of.view,
      place: of.page,
      state: "demo",
      way: { page: of.page },
      namespaces: "demo",
      steps: [],
      parts: [{ columns: of.columns }, { testId: `capi-${of.page}-empty` }],
      rules: ["overlap"],
      shots: [{ widths: PAGE_WIDTHS }],
      judgment: [WORDS],
      walkthrough: `${of.walkthrough} 2`,
    }),
  ];
}

export const IP_ADDRESSES_DEMO_ENTRIES: readonly Entry[] = emptyDemoEntries({
  page: "ip-addresses",
  view: IP_ADDRESSES_PAGE,
  title: "IP Addresses",
  columns: IP_ADDRESSES_COLUMNS,
  walkthrough: "Walk through the IP addresses",
});

export const RUNTIME_EXTENSIONS_DEMO_ENTRIES: readonly Entry[] = emptyDemoEntries({
  page: "runtime-extensions",
  view: RUNTIME_EXTENSIONS_PAGE,
  title: "Runtime Extensions",
  columns: RUNTIME_EXTENSIONS_COLUMNS,
  walkthrough: "Walk through the runtime extensions",
});

// The confirmation of an action as it opens (SPEC-0018, "The confirmation"; P17): that of the button Scale in the details
// of the MachineDeployment of `without-topology`, whose number nothing else sets, over the page of its kind. Its parts
// are its title, the field with the number of now beside it, and its two buttons; it draws no mark of state.
export const ACTION_ENTRIES: readonly Entry[] = [
  {
    view: MACHINE_DEPLOYMENTS.page,
    place: "action",
    state: "without-topology",
    cluster: "definitions",
    way: { page: "machine-deployments", details: machineDeploymentAddressOf("without-topology", "deployment") },
    namespaces: "of-state",
    steps: [{ scale: true }],
    parts: [
      { text: `Scale MachineDeployment ${machineDeploymentAddressOf("without-topology", "deployment").split("/")[1]}` },
      { testId: "capi-scale-replicas" },
      { testId: "capi-scale-now" },
      { testId: "capi-action-cancel" },
      { testId: "capi-action-confirm" },
    ],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap"],
    window: false,
    expects: [],
    shots: [{ part: "scale", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  // That of the bin in the details of the Cluster of `without-topology`, over the page of the Clusters (SPEC-0026, "The
  // confirmation"): its title, what goes and what stays, the field for its name, which is there while nothing refuses the
  // deletion, and its two buttons.
  {
    view: CLUSTERS_PAGE,
    place: "action",
    state: "without-topology",
    cluster: "definitions",
    way: { page: "clusters", details: clusterAddressOf("without-topology") },
    namespaces: "of-state",
    steps: [{ deletion: true }],
    parts: [
      { text: `Delete Cluster ${clusterAddressOf("without-topology").split("/")[1]}` },
      { text: "What goes" },
      { text: "What stays" },
      { testId: "capi-action-name" },
      { testId: "capi-action-cancel" },
      { testId: "capi-action-confirm" },
    ],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap"],
    window: false,
    expects: [],
    shots: [{ part: "deletion", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  // That of the button Upgrade in the details of the Cluster of `healthy` (SPEC-0025, "Changes to the approved
  // specs"), whose class lists no version: its field is empty, with the version of now beside it.
  {
    view: CLUSTERS_PAGE,
    place: "action",
    state: "healthy",
    cluster: "definitions",
    way: { page: "clusters", details: clusterAddressOf("healthy") },
    namespaces: "of-state",
    steps: [{ upgrade: true }],
    parts: [
      { text: `Upgrade Cluster ${clusterAddressOf("healthy").split("/")[1]}` },
      { testId: "capi-upgrade-version" },
      { testId: "capi-upgrade-now" },
      { testId: "capi-action-cancel" },
      { testId: "capi-action-confirm" },
    ],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap"],
    window: false,
    expects: [],
    shots: [{ part: "upgrade", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
  // That of the form that creates a Cluster, from the round button of the page of the Clusters, with the ClusterClass of
  // the state, the one of its namespace, whose object it shows (SPEC-0024, P1, P2). Its parts are the form, that object
  // and its two buttons, by their test ids: the title of the dialog is the word of its button too.
  {
    view: CLUSTERS_PAGE,
    place: "action",
    state: "healthy",
    cluster: "definitions",
    way: { page: "clusters" },
    namespaces: "of-state",
    steps: [{ create: true }],
    parts: [
      { testId: "capi-creation" },
      { testId: "capi-creation-object" },
      { testId: "capi-creation-yaml" },
      { testId: "capi-action-cancel" },
      { testId: "capi-action-confirm" },
    ],
    rules: ["nested-links", "empty-rows", "raw-digits", "overlap"],
    window: false,
    expects: [],
    shots: [{ part: "create", widths: BASE_WIDTH }],
    judgment: [WORDS],
  },
];

// Every entry of the catalog: those of the cluster of the definitions, the overview, the Machines, the
// MachineDeployments, the MachineSets, the MachinePools, the control planes, the ClusterClasses, the health checks, the
// drain rules, the providers, the ClusterResourceSets, the IP addresses, the runtime extensions and the confirmation of
// an action among them, then those of the demo cluster (P7).
export const CATALOG: readonly Entry[] = [
  ...DEFINITIONS_ENTRIES,
  ...OVERVIEW_ENTRIES,
  ...MACHINES_ENTRIES,
  ...MACHINE_DEPLOYMENTS_ENTRIES,
  ...MACHINE_SETS_ENTRIES,
  ...MACHINE_POOLS_ENTRIES,
  ...CONTROL_PLANES_ENTRIES,
  ...CLUSTER_CLASSES_ENTRIES,
  ...HEALTH_CHECKS_ENTRIES,
  ...DRAIN_RULES_ENTRIES,
  ...PROVIDERS_ENTRIES,
  ...CLUSTER_RESOURCE_SETS_ENTRIES,
  ...IP_ADDRESSES_ENTRIES,
  ...RUNTIME_EXTENSIONS_ENTRIES,
  ...ACTION_ENTRIES,
  ...DEMO_ENTRIES,
  ...SIDEBAR_GROUPS_DEMO_ENTRIES,
  ...MACHINES_DEMO_ENTRIES,
  ...MACHINE_DEPLOYMENTS_DEMO_ENTRIES,
  ...MACHINE_SETS_DEMO_ENTRIES,
  ...MACHINE_POOLS_DEMO_ENTRIES,
  ...CONTROL_PLANES_DEMO_ENTRIES,
  ...CLUSTER_CLASSES_DEMO_ENTRIES,
  ...HEALTH_CHECKS_DEMO_ENTRIES,
  ...PROVIDERS_DEMO_ENTRIES,
  ...CLUSTER_RESOURCE_SETS_DEMO_ENTRIES,
  ...IP_ADDRESSES_DEMO_ENTRIES,
  ...RUNTIME_EXTENSIONS_DEMO_ENTRIES,
];

// The places that are opened on every state of the fixtures: the page of the Clusters, that of the Machines, that of the
// MachineDeployments, that of the MachineSets, that of the MachinePools, that of the control planes, that of the
// ClusterClasses, that of the health checks, that of the drain rules, that of the ClusterResourceSets and that of the IP
// addresses, each through its one entry `every-state`, the details of a Cluster and the tree (P5, P7). Not the page of
// the providers, whose rows are the providers of the cluster and no object of a state, nor that of the runtime
// extensions, whose kind has no namespace.
export const EVERY_STATE_PLACES: readonly Place[] = [
  "clusters",
  "cluster-details",
  "cluster-tree",
  "machines",
  "machine-deployments",
  "machine-sets",
  "machine-pools",
  "control-planes",
  "cluster-classes",
  "machine-health-checks",
  "machine-drain-rules",
  "cluster-resource-sets",
  "ip-addresses",
];

// The seconds that an entry of each place of the walk on the cluster of the definitions takes at most: what the place
// took in a slow full run in CI on 26 December 2026, over the entries that it opened there, rounded up. The slowest of the
// first three runs that opened the 156 entries of then, in 597 seconds, gives those of ten places: the details of a Cluster
// took 126.9 seconds for 38 entries, the tree 140.7 for 43, the details of a node 23.4 for 11, the overview 42.5 for 4,
// the page of the Machines 73.5 for 5, the details of a Machine 34.2 for 11, the page of the MachinePools 18.6 for 4 and
// their details 10.4 for 13, and the page of the ClusterClasses 20.7 for 3 and their details 14.5 for 12 (SPEC-0012,
// "Notes and deviations"). The page of the Clusters took 29.7 for 5 there, less for each than the 28 for 3 of a run
// before it, whose three were not those of a chip: 6.6 holds those 28 and a second and a half for each of the other
// two. The page of the Machines has two entries more, 5 seconds for each: that under the chip of a
// MachineDeployment, which draws three rows, and that under the chip of a control plane, which draws one; and the
// panel, which took 61.4 seconds for 7, has three more, those of a MachineDeployment, of a MachineSet and of a
// KubeadmControlPlane, each with its references to follow, 10 for each, what an entry of it took in a run before with
// 5. The ten places of the MachineDeployments, of the MachineSets, of the control planes, of the providers and of the
// ClusterResourceSets are measured by a full run in CI of 27 December 2026, which was a quick one: the twelve places
// that had their seconds before took 0.68 of them there, so each of the ten has what an entry of it took divided by
// 0.68, rounded up. The page of the MachineDeployments took 19.0 seconds for 4 entries and their details 25.5 for 14,
// the page of the MachineSets 26.6 for 4 and their details 3.4 for 6, the page of the control planes 21.3 for 4 and
// their details 24.8 for 12, the page of the providers 2.5 for 2 and their details 0.6 for 2, and the page of the
// ClusterResourceSets 8.2 for 4 and their details 4.1 for 5. The four nodes of the bootstrap kinds count as the other
// details of a node, 2.2 seconds each, where the 15 that the full run of the evening of 27 December 2026 opened took
// 1.9: a tree of 20 rows and one drawer. The eight places of SPEC-0013 and of SPEC-0015 come from a full run in CI of
// 28 December 2026 in the same way: the twenty-two places before them took 0.96 of their seconds there. The page of the
// health checks took 29.5 seconds for 5 entries and their details 6.8 for 11, the page of the drain rules 5.4 for 4 and
// their details 3.2 for 7, the page of the IP addresses 17.2 for 4 and their details 23.0 for 5, and the page of the
// runtime extensions 4.9 for 2 and their details 3.6 for 4. The confirmation of an action is not measured yet: it has
// the seconds of the page of the MachineDeployments, which it opens, and three more for the details and the dialog.
// They hold those of the page of the Clusters and of the details of one too, for the confirmation of an upgrade,
// and the seconds of the form that creates a Cluster and of its reads. The entry of the open menu of the marks of a
// Machine is not measured yet either: it has the seconds of the details of a Machine, over which the menu opens.
export const DEFINITIONS_ENTRY_SECONDS: Readonly<Partial<Record<Place, number>>> = {
  clusters: 6.6,
  "cluster-details": 3.4,
  "host-details": 9.2,
  "cluster-tree": 3.3,
  "node-details": 2.2,
  overview: 10.7,
  machines: 12,
  "machine-details": 3.2,
  "machine-deployments": 7,
  "machine-deployment-details": 2.7,
  "machine-sets": 9.8,
  "machine-set-details": 0.9,
  "machine-pools": 4.7,
  "machine-pool-details": 0.9,
  "control-planes": 7.9,
  "control-plane-details": 3.1,
  "cluster-classes": 6.9,
  "cluster-class-details": 1.3,
  "machine-health-checks": 6.2,
  "machine-health-check-details": 0.7,
  "machine-drain-rules": 1.5,
  "machine-drain-rule-details": 0.5,
  providers: 1.9,
  "provider-details": 0.5,
  "cluster-resource-sets": 3,
  "cluster-resource-set-details": 1.3,
  "ip-addresses": 4.5,
  "ip-address-details": 4.8,
  "runtime-extensions": 2.6,
  "extension-config-details": 1,
  action: 10,
};

// The place that begins the second lap of the walk on the cluster of the definitions: the places from it on open after
// an apply of the fixtures of their own, since the window of one apply no longer holds them all (P6; SPEC-0013, "Notes
// and deviations"). The catalog names the places in the order of the walk, so a place that it names after this one for
// the first time joins that lap.
export const SECOND_LAP_FROM: Place = "machines";

// The entries of the two laps of the walk, each in the order given (P6). The walk opens a place whole, with the entries
// that stand with those of another kind, such as the panel of a Machine beside the page of the Machines: a place is of
// the first lap when an entry of it comes before the first of `SECOND_LAP_FROM`, and then every entry of it is. With no
// entry of that place there is no second lap.
export function lapsOf<Of extends Pick<Entry, "place">>(
  entries: readonly Of[],
): readonly [first: readonly Of[], second: readonly Of[]] {
  const start = entries.findIndex((entry) => entry.place === SECOND_LAP_FROM);
  const first = new Set((start < 0 ? entries : entries.slice(0, start)).map((entry) => entry.place));

  return [entries.filter((entry) => first.has(entry.place)), entries.filter((entry) => !first.has(entry.place))];
}

// The second of a walk until which each place opens its entries, counted from the start of the walk (P4; F7): the
// seconds that the places share, less those that the last entry may take, divided by the seconds that the entries of each
// take, one place after the other. So a place has its own share and what the places before it left of theirs, and none can
// take the share of one after it. Each end is that of the nearest second: rounded down, the first place, whose share is
// the smallest, lost up to a second of it, and with it the least that the unit case asks of every place (SPEC-0014,
// "Notes and deviations"). With a limit for each alone, two places did not open their last entry in a walk that
// used 489 seconds of its 900: what a place takes changes from run to run, 64 seconds and 115 for the details of a Cluster
// in two of one day. A share by the number of the entries gives a page with few entries, each slow, less than it takes: it
// is that of the walk on the demo cluster, whose entries were measured by place and not each, and whose details of the
// nodes take most of the time.
export function placeEnds(
  entries: readonly Pick<Entry, "place">[],
  entrySeconds: Readonly<Partial<Record<Place, number>>> | "by number",
  shared: number,
  lastEntry: number,
): ReadonlyMap<Place, number> {
  const taken = new Map<Place, number>();

  for (const { place } of entries) {
    const seconds = entrySeconds === "by number" ? 1 : entrySeconds[place];

    if (seconds === undefined) throw new Error(`No seconds of an entry of the place ${place} of the walk`);
    taken.set(place, (taken.get(place) ?? 0) + seconds);
  }

  const total = [...taken.values()].reduce((sum, seconds) => sum + seconds, 0);
  let upTo = 0;

  return new Map(
    [...taken].map(([place, seconds]) => {
      upTo += seconds;

      return [place, Math.round(((shared - lastEntry) * upTo) / total)];
    }),
  );
}

// The registrations that no entry opens yet, each with the pull request that brings its entries. The cases of the
// registrations accept them with no entry, and fail on one of them that has an entry, or that is not registered; and
// the list ends with the session of the walk of the demo, `PENDING_UNTIL`, whose file fails a unit case while a view of
// M1 is pending. None of M1 is: the walk of the demo, joined with the sessions of the overview, opens the page of the
// overview and its entry of the sidebar on the demo cluster (P7, P17), and the pull request of the sessions of the
// Machines opens the page of the Machines, its entry of the sidebar (SPEC-0008, P10) and the panel of the Machines in
// the details of the host (SPEC-0008, "The details") on both clusters. So does the pull request of the sessions of the
// MachinePools, the third of SPEC-0010, for the page of the MachinePools, its entry of the sidebar (SPEC-0010, P10) and
// the panel of the MachinePools in the details of the host (SPEC-0010, P1), the panel on the cluster of the definitions
// alone (SPEC-0010, "The pass of SPEC-0007"), and so does that of the sessions of the ClusterClasses, the fifth of
// SPEC-0012, for the page of the ClusterClasses, its entry of the sidebar (SPEC-0012, P3) and the panel of the
// ClusterClasses in the details of the host (SPEC-0012, P7), the panel on the cluster of the definitions alone too
// (SPEC-0012, "The pass of SPEC-0007"), so does that of the sessions of the health checks and of the drain rules, the
// fifth of SPEC-0013, for the page of each, the entry of the sidebar of each (SPEC-0013, P1) and the panel of each in
// the details of the host (P6, P10), the panels on the cluster of the definitions alone too, so does that of the
// sessions of the MachineDeployments and of the MachineSets,
// the seventh of SPEC-0009, for the page of each, the entry of the sidebar of each and the panel of each in the details
// of the host, the panels on the cluster of the definitions alone too (SPEC-0009, P7; "Pull requests", 7), so does that
// of the sessions of the control planes, the ninth of SPEC-0011, for the page of the control planes, its entry of the
// sidebar (SPEC-0011, P6) and the panel of the KubeadmControlPlanes in the details of the host (SPEC-0011, P15), the
// panel on the cluster of the definitions alone too (SPEC-0011, "The pass of SPEC-0007"), so does that of the sessions
// of the providers, the fourth of SPEC-0016, for their page and its entry of the sidebar (SPEC-0016, P12), which have
// no panel, and so does that of the details of the ClusterResourceSets, the third of SPEC-0014, for their page, its
// entry of the sidebar and their panel in the details of the host, the panel on the cluster of the definitions alone
// too, and so do that of the sessions of the health checks and of the drain rules, the fifth of SPEC-0013, for the page of
// each, the entry of the sidebar of each and the panel of each in the details of the host (SPEC-0013, P1, P6, P10), and
// that of the sessions of the IP addresses and of the runtime extensions, the fifth of SPEC-0015, for the page of each,
// the entry of the sidebar of each and the panels of the IPAddressClaims, of the IPAddresses and of the ExtensionConfigs
// in the details of the host (SPEC-0015, P7, P11), the panels of both on the cluster of the definitions alone too. No view
// is pending.
export const PENDING_UNTIL = "integration/__tests__/pre-review-real.tests.ts";

export const PENDING_VIEWS: Readonly<Record<string, string>> = {};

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
    why: "They need an API server that fails, or a list that is not followed",
    proofs: [
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "say Failed in the place of the rows when every namespace failed, not all refused",
      },
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "keep the rows of a refresh that failed, and say over them when and why until it works (P26)",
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
      {
        file: "src/renderer/pages/cluster-tree-page.test.tsx",
        test: "keeps the tree when the reload of the watch of the Clusters fails, and says above it when and why, until the reload works",
      },
    ],
  },
  {
    state: "A render error",
    why: "It needs a defect",
    proofs: [
      {
        file: "src/renderer/pages/clusters-page-v1beta2.test.tsx",
        test: "show the error view of the host in the details alone when they throw, and leave the list",
      },
      {
        file: "src/renderer/pages/cluster-tree-page.test.tsx",
        test: "shows the error view of the host in the place of the tree when it throws, the header kept",
      },
      {
        file: "src/renderer/details/cluster-details-v1beta2.test.tsx",
        test: "shows the error view of the host in the place of its section alone, leaves the other sections and the list, and draws the section again once the Cluster has a new resourceVersion",
      },
      {
        file: "src/renderer/pages/overview-page.test.tsx",
        test: "shows the error view of the host in that part alone, the others drawn",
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
  silent: Readonly<Record<string, string>> = SILENT_VIEWS,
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
    if (!named.has(name) && pending[name] === undefined && silent[name] === undefined) {
      problems.push(`The registration ${name} has no entry`);
    }
    if (named.has(name) && silent[name] !== undefined) {
      problems.push(`The registration ${name} has an entry and is still listed as silent: ${silent[name]}`);
    }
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

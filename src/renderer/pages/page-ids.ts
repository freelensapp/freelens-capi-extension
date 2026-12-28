/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pages of the extension, by their ids in the address of the frame, `/extension/<name>/<id>`, which the views
// navigate to with the navigation of the extension: the page of the Clusters (SPEC-0004), the page of the tree of a
// Cluster (SPEC-0005, P1), the overview of the management cluster (SPEC-0006, P1), the page of the Machines
// (SPEC-0008, "The page and its sidebar entry"), the pages of the MachineDeployments and of the MachineSets (SPEC-0009,
// "The pages and their sidebar entries"), the page of the MachinePools (SPEC-0010, "The page and its sidebar entry"),
// the page of the control planes of every provider (SPEC-0011, "The page and its sidebar entry"), the page of the
// ClusterClasses (SPEC-0012, P2), the page of the health checks (SPEC-0013, P1), the page of the ClusterResourceSets
// (SPEC-0014, P1), the page of the IP addresses (SPEC-0015, "Two pages") and the page of the providers (SPEC-0016,
// P12).
export const CLUSTERS_PAGE = "clusters";

export const OVERVIEW_PAGE = "overview";

export const TREE_PAGE = "cluster-tree";

export const MACHINES_PAGE = "machines";

export const MACHINE_DEPLOYMENTS_PAGE = "machine-deployments";

export const MACHINE_SETS_PAGE = "machine-sets";

export const MACHINE_POOLS_PAGE = "machine-pools";

export const CONTROL_PLANES_PAGE = "control-planes";

export const CLUSTER_CLASSES_PAGE = "cluster-classes";

export const MACHINE_HEALTH_CHECKS_PAGE = "machine-health-checks";

export const MACHINE_DRAIN_RULES_PAGE = "machine-drain-rules";

export const CLUSTER_RESOURCE_SETS_PAGE = "cluster-resource-sets";

export const IP_ADDRESSES_PAGE = "ip-addresses";

export const RUNTIME_EXTENSIONS_PAGE = "runtime-extensions";

export const PROVIDERS_PAGE = "providers";

// The root entry of the sidebar of the extension, "Cluster API" (SPEC-0004, P4).
export const ROOT_MENU = "cluster-api";

// An entry of the sidebar under the root entry: a page, whose entry has the id of the page, or a group of pages, which
// has the id of no page.
export interface SidebarEntry {
  readonly id: string;
  readonly title: string;
  readonly orderNumber: number;
  // The entries of the pages of a group; absent on the entry of a page.
  readonly pages?: readonly [SidebarEntry, ...SidebarEntry[]];
}

// The entries under the root entry, in the order of the sidebar (SPEC-0008, P10, as amended): first the four pages that
// an operator opens every day, one click away, then three groups. Workers holds what is not the control plane, as
// Cluster API calls it (cluster-api-v1.15.1:api/core/v1beta2/cluster_types.go, `spec.topology.workers`); Machine Rules
// the rules on the Machines of any role; Platform what one team keeps for all the Clusters. This is the one place that
// says where a page is: the registrations of `src/renderer/index.tsx` come from it, and the sessions in Freelens read the
// entries against it and find in it the group to expand. The page of the tree of a Cluster alone has no entry, since it
// is of one Cluster (SPEC-0005, P1). The orders go by tens, so that a page added between two renumbers none.
export const SIDEBAR_ENTRIES: readonly SidebarEntry[] = [
  { id: OVERVIEW_PAGE, title: "Management Cluster", orderNumber: 10 },
  { id: CLUSTERS_PAGE, title: "Workload Clusters", orderNumber: 20 },
  { id: MACHINES_PAGE, title: "Machines", orderNumber: 30 },
  { id: CONTROL_PLANES_PAGE, title: "Control Planes", orderNumber: 40 },
  {
    id: "workers",
    title: "Workers",
    orderNumber: 50,
    pages: [
      { id: MACHINE_DEPLOYMENTS_PAGE, title: "Machine Deployments", orderNumber: 10 },
      { id: MACHINE_SETS_PAGE, title: "Machine Sets", orderNumber: 20 },
      { id: MACHINE_POOLS_PAGE, title: "Machine Pools", orderNumber: 30 },
    ],
  },
  {
    id: "machine-rules",
    title: "Machine Rules",
    orderNumber: 60,
    pages: [
      { id: MACHINE_HEALTH_CHECKS_PAGE, title: "Machine Health Checks", orderNumber: 10 },
      { id: MACHINE_DRAIN_RULES_PAGE, title: "Machine Drain Rules", orderNumber: 20 },
    ],
  },
  {
    id: "platform",
    title: "Platform",
    orderNumber: 70,
    pages: [
      { id: CLUSTER_CLASSES_PAGE, title: "Cluster Classes", orderNumber: 10 },
      { id: CLUSTER_RESOURCE_SETS_PAGE, title: "Cluster Resource Sets", orderNumber: 20 },
      { id: IP_ADDRESSES_PAGE, title: "IP Addresses", orderNumber: 30 },
      { id: RUNTIME_EXTENSIONS_PAGE, title: "Runtime Extensions", orderNumber: 40 },
      { id: PROVIDERS_PAGE, title: "Providers", orderNumber: 50 },
    ],
  },
];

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

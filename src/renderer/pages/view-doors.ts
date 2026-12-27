/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The ways from a view of the extension to the others, in one place, so that every view opens them alike: the pages of
// the lists, the overview, the page of the tree and the panels in the details of the host. A page puts its own way in
// the place of the one that it opens in itself, as the details of an object of its list, through its own parameter.
//
// Each opens a page with the parameters that it names. The navigation of the extension builds the address from the
// parameters that it is given alone, so a door clears the others of that page, a filter or the details that were open,
// also when it opens the page that it is pressed on, and it adds one entry to the history of the frame. None passes a
// parameter with an empty value, which the history of the host would add once more without it (SPEC-0006, P2;
// `treeParams`).

import { detailsAddressOf, ipAddressDetailsAddressOf, objectAddressOf } from "../../common/views/details-address";
import { OBJECT_FILTERS } from "../../common/views/object-filter";
import { ownerAddressOf } from "../../common/views/owner-address";
import { treeParams } from "../../common/views/tree-address";
import {
  CLUSTER_CLASSES_PAGE,
  CLUSTERS_PAGE,
  CONTROL_PLANES_PAGE,
  IP_ADDRESSES_PAGE,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_DRAIN_RULES_PAGE,
  MACHINE_HEALTH_CHECKS_PAGE,
  MACHINE_POOLS_PAGE,
  MACHINE_SETS_PAGE,
  MACHINES_PAGE,
  PROVIDERS_PAGE,
  RUNTIME_EXTENSIONS_PAGE,
  TREE_PAGE,
} from "./page-ids";

import type { Renderer } from "@freelensapp/extensions";

import type { ViewHost } from "../details/cluster-details-v1beta2";

export function viewDoors(extension: Renderer.LensExtension): ViewHost {
  return {
    // The details of a Cluster on the page of the Clusters (SPEC-0004, P6).
    openCluster: (namespace, name) =>
      void extension.navigate(CLUSTERS_PAGE, { details: detailsAddressOf(namespace, name) }),
    // The tree of a Cluster, at a node with its details when one is named (SPEC-0005, P2, P3, P5).
    openTree: (namespace, name, node) => void extension.navigate(TREE_PAGE, treeParams(namespace, name, node)),
    // The details of a Machine on the page of the Machines (SPEC-0008, "Changes to the approved specs"; SPEC-0004, P6),
    // and those of a MachinePool on the page of the MachinePools (SPEC-0010, P14).
    openMachine: (namespace, name) =>
      void extension.navigate(MACHINES_PAGE, { details: detailsAddressOf(namespace, name) }),
    openMachinePool: (namespace, name) =>
      void extension.navigate(MACHINE_POOLS_PAGE, { details: detailsAddressOf(namespace, name) }),
    // The details of a MachineDeployment on the page of the MachineDeployments (SPEC-0009, P4, P11).
    openMachineDeployment: (namespace, name) =>
      void extension.navigate(MACHINE_DEPLOYMENTS_PAGE, { details: detailsAddressOf(namespace, name) }),
    // Those of a MachineSet on the page of the MachineSets (SPEC-0009, P11).
    openMachineSet: (namespace, name) =>
      void extension.navigate(MACHINE_SETS_PAGE, { details: detailsAddressOf(namespace, name) }),
    // Those of a MachineHealthCheck on the page of the health checks (SPEC-0013, P12).
    openMachineHealthCheck: (namespace, name) =>
      void extension.navigate(MACHINE_HEALTH_CHECKS_PAGE, { details: detailsAddressOf(namespace, name) }),
    // Those of a MachineDrainRule on the page of the drain rules (SPEC-0013, P12).
    openMachineDrainRule: (namespace, name) =>
      void extension.navigate(MACHINE_DRAIN_RULES_PAGE, { details: detailsAddressOf(namespace, name) }),
    // Those of an IPAddressClaim and of an IPAddress on the page of the IP addresses (SPEC-0015, P13).
    openIPAddressClaim: (namespace, name) =>
      void extension.navigate(IP_ADDRESSES_PAGE, { details: detailsAddressOf(namespace, name) }),
    openIPAddress: (namespace, name) =>
      void extension.navigate(IP_ADDRESSES_PAGE, { details: ipAddressDetailsAddressOf(namespace, name) }),
    // The details of a control plane, or of a KubeadmControlPlaneTemplate, on the page of the control planes, whose
    // parameter names the kind too (SPEC-0011, P7, P11, P13; SPEC-0012, P8).
    openControlPlane: (controlPlane) =>
      void extension.navigate(CONTROL_PLANES_PAGE, { details: objectAddressOf(controlPlane) }),
    // The page of a kind with the filter by a Cluster, by the id of the page (SPEC-0008, P2; SPEC-0009, P5; SPEC-0010,
    // "The page and its sidebar entry").
    openList: (page, namespace, cluster) =>
      void extension.navigate(page, { cluster: detailsAddressOf(namespace, cluster) }),
    // The page of the Machines with the filter by their owner (SPEC-0009, P10; SPEC-0010, P3, P9).
    openOwnedMachines: (owner) => void extension.navigate(MACHINES_PAGE, { owner: ownerAddressOf(owner) }),
    // The same with the filter by a MachineHealthCheck (SPEC-0013, P8, P12).
    openHealthCheckMachines: (namespace, name) =>
      void extension.navigate(MACHINES_PAGE, { [OBJECT_FILTERS.healthCheck.param]: detailsAddressOf(namespace, name) }),
    // The same with the filter by a MachineDrainRule (SPEC-0013, P8, P12).
    openDrainRuleMachines: (namespace, name) =>
      void extension.navigate(MACHINES_PAGE, { [OBJECT_FILTERS.drainRule.param]: detailsAddressOf(namespace, name) }),
    // The page of the Clusters with the filter by a ClusterClass (SPEC-0012, P4).
    openClustersOfClass: (namespace, name) =>
      void extension.navigate(CLUSTERS_PAGE, { class: detailsAddressOf(namespace, name) }),
    // The details of a ClusterClass on the page of the ClusterClasses (SPEC-0012, P9).
    openClusterClass: (namespace, name) =>
      void extension.navigate(CLUSTER_CLASSES_PAGE, { details: detailsAddressOf(namespace, name) }),
    // The details of an ExtensionConfig on the page of the runtime extensions (SPEC-0015, P13).
    openExtensionConfig: (name) => void extension.navigate(RUNTIME_EXTENSIONS_PAGE, { details: name }),
    // The details of a provider on the page of the providers, and the page of a kind alone (SPEC-0016, P14).
    openProvider: (label) => void extension.navigate(PROVIDERS_PAGE, { details: label }),
    openPage: (page) => void extension.navigate(page),
  };
}

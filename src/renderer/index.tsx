/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Renderer } from "@freelensapp/extensions";
import { detailsAddressOf } from "../common/views/details-address";
import { treeParams } from "../common/views/tree-address";
import { Cluster } from "./api/cluster/cluster-v1beta2";
import { Machine } from "./api/machine/machine-v1beta2";
import { MachineDeployment } from "./api/machine-deployment/machine-deployment-v1beta2";
import { MachinePool } from "./api/machine-pool/machine-pool-v1beta2";
import { ClusterPanel } from "./details/cluster-details-v1beta2";
import { MachinePanel } from "./details/machine-details";
import { ClusterApiIcon } from "./icons/cluster-api";
import { ClusterTreePage } from "./pages/cluster-tree-page";
import { ClustersPage } from "./pages/clusters-page-v1beta2";
import { MachineDeploymentsPage } from "./pages/machine-deployments-page-v1beta2";
import { MachinePoolsPage } from "./pages/machine-pools-page-v1beta2";
import { MachinesPage } from "./pages/machines-page-v1beta2";
import { OVERVIEW_TITLE, OverviewPage } from "./pages/overview-page";
import {
  CLUSTERS_PAGE,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_POOLS_PAGE,
  MACHINES_PAGE,
  OVERVIEW_PAGE,
  TREE_PAGE,
} from "./pages/page-ids";

import type { Common } from "@freelensapp/extensions";

import type { ViewHost } from "./details/cluster-details-v1beta2";

// The page of the Clusters, its id in the address of the page and the target of its sidebar entries; the page of the
// tree of a Cluster (SPEC-0005, P1); the overview of the management cluster (SPEC-0006, P1); the page of the Machines
// (SPEC-0008, "The page and its sidebar entry"); the page of the MachineDeployments (SPEC-0009, "The pages and their
// sidebar entries"); and the page of the MachinePools (SPEC-0010, "The page and its sidebar entry").
export { CLUSTERS_PAGE, MACHINE_DEPLOYMENTS_PAGE, MACHINE_POOLS_PAGE, MACHINES_PAGE, OVERVIEW_PAGE, TREE_PAGE };

// The root entry of the sidebar of the extension (SPEC-0004, P4).
export const ROOT_MENU = "cluster-api";

// The host puts an error boundary of its own around every component that an extension registers, from Freelens 2.2 on
// (freelens:packages/core/src/renderer/extension-loader/guard-extension-components.injectable.tsx, at v2.2.0), so each
// registration is a plain entry of its field, with no boundary around it here: an error that a page or a panel throws
// leaves the view of the host around it, with the error view of the host in its place, and the host logs it with the
// name of the extension. The parts of a view that fail alone have boundaries of their own, inside the view (AGENTS.md,
// "Renderer Components").
export default class CapiRenderer extends Renderer.LensExtension {
  // The details of a Cluster at v1beta2 in the details of the host, after its metadata and before its custom resource
  // section and its events: priority 250, so order 50 (SPEC-0004, P16). The panel opens the details of another
  // Cluster through the parameter of the page (P6), the tree of its Cluster, at a node or at its root, through the
  // parameters of the page of the tree (SPEC-0005, P3, P5), the page of the Machines, at the details of a Machine or
  // with the filter by its Cluster (SPEC-0008, P2), and the page of the MachineDeployments with that filter (SPEC-0009,
  // P5). The details of a Machine at v1beta2, the same way, at the same priority: the content of the details of the
  // extension, without the metadata, which the host shows above it (SPEC-0008, "The details"; SPEC-0004, P16, S5).
  kubeObjectDetailItems: Renderer.LensExtension["kubeObjectDetailItems"] = [
    Renderer.K8sApi.detailsFor(Cluster, {
      priority: 250,
      Details: (props) => (
        <ClusterPanel
          {...props}
          openCluster={this.openCluster}
          openTree={this.openTree}
          openMachine={this.openMachine}
          openMachines={this.openMachines}
          openList={this.openList}
        />
      ),
    }),
    Renderer.K8sApi.detailsFor(Machine, {
      priority: 250,
      Details: (props) => (
        <MachinePanel
          {...props}
          openCluster={this.openCluster}
          openTree={this.openTree}
          openMachine={this.openMachine}
          openMachines={this.openMachines}
          openList={this.openList}
        />
      ),
    }),
  ];

  // The page of the Clusters (SPEC-0004, "The page and its sidebar entry"), its component made once, here, and given
  // the extension from the registration, since the host passes a page its parameters alone (AGENTS.md, "Renderer
  // Components"), with the parameter `details`, the address of the Cluster whose details are open (P6). The page of the
  // tree of a Cluster, with no entry in the sidebar, and its parameters `cluster`, the address of its Cluster, and
  // `details`, the node whose details are open (SPEC-0005, P1, P2).
  clusterPages: Renderer.LensExtension["clusterPages"] = [
    {
      id: CLUSTERS_PAGE,
      params: { details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <ClustersPage {...props} extension={this} />,
      },
    },
    {
      id: TREE_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <ClusterTreePage {...props} extension={this} />,
      },
    },
    // The overview of the management cluster, with its parameters `details`, the address of the Cluster whose details
    // are open over it, and `show`, what its list shows (SPEC-0006, P1, P2).
    {
      id: OVERVIEW_PAGE,
      params: { details: "", show: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <OverviewPage {...props} extension={this} />,
      },
    },
    // The page of the Machines, with its parameters `cluster`, the address of the Cluster whose Machines alone its
    // list shows (SPEC-0008, P2), and `details`, the address of the Machine whose details are open over its list
    // (SPEC-0008, "The page and its sidebar entry"; SPEC-0004, P6).
    {
      id: MACHINES_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachinesPage {...props} extension={this} />,
      },
    },
    // The page of the MachineDeployments, with the two parameters of the page of the Machines: `cluster`, the address
    // of the Cluster whose MachineDeployments alone its list shows (SPEC-0009, P5), and `details`, the address of the
    // MachineDeployment whose details are open over its list (SPEC-0009, "The pages and their sidebar entries";
    // SPEC-0004, P6). The details of a Cluster open it with the filter by that Cluster (SPEC-0009, P5); its panel in
    // the details of the host comes with the fourth pull request of the spec.
    {
      id: MACHINE_DEPLOYMENTS_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachineDeploymentsPage {...props} extension={this} />,
      },
    },
    // The page of the MachinePools, with the two parameters of the page of the Machines: `cluster`, the address of the
    // Cluster whose MachinePools alone its list shows (SPEC-0008, P2), and `details`, the address of the MachinePool
    // whose details are open over its list (SPEC-0010, "The page and its sidebar entry"; SPEC-0004, P6). It has no
    // panel in the details of the host and no opener from another view yet: they come with the second pull request of
    // the spec.
    {
      id: MACHINE_POOLS_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachinePoolsPage {...props} extension={this} />,
      },
    },
  ];

  // The root entry, "Cluster API", with its icon and the page of the Clusters as its target, on every cluster, so
  // that the page says why a cluster has none (SPEC-0004, P4); and its five children, text only: the overview,
  // "Management Cluster", with the order 10, the page of the Clusters, "Workload Clusters", with the order 20, the
  // page of the Machines, "Machines", with the order 30, the page of the MachineDeployments, "Machine Deployments",
  // with the order 40 (SPEC-0009, "The pages and their sidebar entries"), and the page of the MachinePools, "Machine
  // Pools", with the order 60, which leaves 50 to the page of the MachineSets of SPEC-0009 (SPEC-0010, P10), the
  // numbers saying the order whatever the order of the registrations, by tens, so that a page that M2 adds between two
  // renumbers none (SPEC-0006, P1; SPEC-0008, P10; H8).
  clusterPageMenus: Renderer.LensExtension["clusterPageMenus"] = [
    {
      id: ROOT_MENU,
      title: "Cluster API",
      target: { pageId: CLUSTERS_PAGE },
      components: {
        Icon: ClusterApiIcon,
      },
    },
    {
      id: OVERVIEW_PAGE,
      parentId: ROOT_MENU,
      title: OVERVIEW_TITLE,
      target: { pageId: OVERVIEW_PAGE },
      orderNumber: 10,
      components: {},
    },
    {
      id: CLUSTERS_PAGE,
      parentId: ROOT_MENU,
      title: Cluster.crd.title,
      target: { pageId: CLUSTERS_PAGE },
      orderNumber: 20,
      components: {},
    },
    {
      id: MACHINES_PAGE,
      parentId: ROOT_MENU,
      title: Machine.crd.title,
      target: { pageId: MACHINES_PAGE },
      orderNumber: 30,
      components: {},
    },
    {
      id: MACHINE_DEPLOYMENTS_PAGE,
      parentId: ROOT_MENU,
      title: MachineDeployment.crd.title,
      target: { pageId: MACHINE_DEPLOYMENTS_PAGE },
      orderNumber: 40,
      components: {},
    },
    {
      id: MACHINE_POOLS_PAGE,
      parentId: ROOT_MENU,
      title: MachinePool.crd.title,
      target: { pageId: MACHINE_POOLS_PAGE },
      orderNumber: 60,
      components: {},
    },
  ];

  // The models of Cluster, of Machine, of MachineDeployment and of MachinePool at v1beta2, the kinds that have a page,
  // so that the Custom Resources tree of the host does not list them a second time next to their pages; their lists and
  // details of the host stay reachable by their address (SPEC-0001, A7, R7.13; SPEC-0008, "The model of a Machine";
  // SPEC-0009, "The models of the two kinds"; SPEC-0010, "The model of a MachinePool"). The models of the context of
  // SPEC-0004, P1 have no page and stay out of it.
  customResources = [Cluster, Machine, MachineDeployment, MachinePool];

  kubeObjectMenuItems: Renderer.LensExtension["kubeObjectMenuItems"] = [];

  // Opens the details of a Cluster, from a view that is not on the page of the Clusters (P6).
  readonly openCluster = (namespace: string, name: string): void => {
    void this.navigate(CLUSTERS_PAGE, { details: detailsAddressOf(namespace, name) });
  };

  // Opens the details of a Machine on the page of the Machines, from a view that is not on it (SPEC-0008, "Changes to
  // the approved specs"; SPEC-0004, P6): a row of the details of a Cluster, or a Machine named in a message.
  readonly openMachine = (namespace: string, name: string): void => {
    void this.navigate(MACHINES_PAGE, { details: detailsAddressOf(namespace, name) });
  };

  // Opens the page of the Machines with the filter by a Cluster, from a view that is not on it (SPEC-0008, P2): the
  // parameter `cluster` alone, and no parameter with an empty value, which the history of the host would add once
  // more (SPEC-0006, P2).
  readonly openMachines = (namespace: string, cluster: string): void => {
    void this.navigate(MACHINES_PAGE, { cluster: detailsAddressOf(namespace, cluster) });
  };

  // Opens the page of another kind with the filter by a Cluster, from a view that is not on it (SPEC-0009, P5): the
  // parameter `cluster` alone, as for the page of the Machines.
  readonly openList: ViewHost["openList"] = (page, namespace, cluster) => {
    void this.navigate(page, { cluster: detailsAddressOf(namespace, cluster) });
  };

  // Opens the tree of a Cluster, at a node with its details when one is named (SPEC-0005, P2, P3, P5). The navigation
  // of the extension builds the address of the page from these parameters alone, with no empty one, which the history
  // of the host would add once more without it (`treeParams`).
  readonly openTree = (namespace: string, name: string, node = ""): void => {
    void this.navigate(TREE_PAGE, treeParams(namespace, name, node));
  };
}

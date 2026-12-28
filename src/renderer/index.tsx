/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import { OBJECT_FILTERS } from "../common/views/object-filter";
import { Cluster } from "./api/cluster/cluster-v1beta2";
import { ClusterClass } from "./api/cluster-class/cluster-class-v1beta2";
import { ClusterResourceSet } from "./api/cluster-resource-set/cluster-resource-set-v1beta2";
import { ExtensionConfig } from "./api/extension-config/extension-config-v1beta2";
import { IPAddress } from "./api/ip-address/ip-address-v1beta2";
import { IPAddressClaim } from "./api/ip-address-claim/ip-address-claim-v1beta2";
import { KubeadmControlPlane } from "./api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { Machine } from "./api/machine/machine-v1beta2";
import { MachineDeployment } from "./api/machine-deployment/machine-deployment-v1beta2";
import { MachineDrainRule } from "./api/machine-drain-rule/machine-drain-rule-v1beta2";
import { MachineHealthCheck } from "./api/machine-health-check/machine-health-check-v1beta2";
import { MachinePool } from "./api/machine-pool/machine-pool-v1beta2";
import { MachineSet } from "./api/machine-set/machine-set-v1beta2";
import { installCatalogMenu, tellDroppedClusters } from "./catalog-menu";
import { ClusterClassPanel } from "./details/cluster-class-details";
import { ClusterPanel } from "./details/cluster-details-v1beta2";
import { ClusterResourceSetPanel } from "./details/cluster-resource-set-details";
import { ControlPlanePanel } from "./details/control-plane-details-drawer";
import { ExtensionConfigPanel } from "./details/extension-config-details";
import { IPAddressClaimPanel, IPAddressPanel } from "./details/ip-address-details";
import { MachineDeploymentPanel } from "./details/machine-deployment-details";
import { MachinePanel } from "./details/machine-details";
import { MachineDrainRulePanel } from "./details/machine-drain-rule-details";
import { MachineHealthCheckPanel } from "./details/machine-health-check-details";
import { MachinePoolPanel } from "./details/machine-pool-details";
import { MachineSetPanel } from "./details/machine-set-details";
import { NodePanel } from "./details/node-panel";
import { ClusterApiIcon } from "./icons/cluster-api";
import { ClusterClassesPage } from "./pages/cluster-classes-page-v1beta2";
import { ClusterResourceSetsPage } from "./pages/cluster-resource-sets-page-v1beta2";
import { ClusterTreePage } from "./pages/cluster-tree-page";
import { ClustersPage } from "./pages/clusters-page-v1beta2";
import { ControlPlanesPage } from "./pages/control-planes-page";
import { IPAddressesPage } from "./pages/ip-addresses-page-v1beta2";
import { MachineDeploymentsPage } from "./pages/machine-deployments-page-v1beta2";
import { MachineDrainRulesPage } from "./pages/machine-drain-rules-page-v1beta2";
import { MachineHealthChecksPage } from "./pages/machine-health-checks-page-v1beta2";
import { MachinePoolsPage } from "./pages/machine-pools-page-v1beta2";
import { MachineSetsPage } from "./pages/machine-sets-page-v1beta2";
import { MachinesPage } from "./pages/machines-page-v1beta2";
import { OverviewPage } from "./pages/overview-page";
import {
  CLUSTER_CLASSES_PAGE,
  CLUSTER_RESOURCE_SETS_PAGE,
  CLUSTERS_PAGE,
  CONTROL_PLANES_PAGE,
  IP_ADDRESSES_PAGE,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_DRAIN_RULES_PAGE,
  MACHINE_HEALTH_CHECKS_PAGE,
  MACHINE_POOLS_PAGE,
  MACHINE_SETS_PAGE,
  MACHINES_PAGE,
  OVERVIEW_PAGE,
  PROVIDERS_PAGE,
  ROOT_MENU,
  RUNTIME_EXTENSIONS_PAGE,
  SIDEBAR_ENTRIES,
  TREE_PAGE,
} from "./pages/page-ids";
import { ProvidersPage } from "./pages/providers-page";
import { RuntimeExtensionsPage } from "./pages/runtime-extensions-page-v1beta2";
import { viewDoors } from "./pages/view-doors";
import { VisitArrival } from "./visits/arrival";
import { startVisits } from "./visits/channel";
import { ActionDialog } from "./writes/action-dialog";
import { MainChannel } from "./writes/cluster-writes";

import type { Common } from "@freelensapp/extensions";

import type { SidebarEntry } from "./pages/page-ids";

// The page of the Clusters, its id in the address of the page and the target of its sidebar entries; the page of the
// tree of a Cluster (SPEC-0005, P1); the overview of the management cluster (SPEC-0006, P1); the page of the Machines
// (SPEC-0008, "The page and its sidebar entry"); the pages of the MachineDeployments and of the MachineSets (SPEC-0009,
// "The pages and their sidebar entries"); the page of the MachinePools (SPEC-0010, "The page and its sidebar entry");
// the page of the control planes (SPEC-0011, "The page and its sidebar entry"); the page of the ClusterClasses
// (SPEC-0012, P2); the pages of the health checks and of the drain rules (SPEC-0013, P1); the page of the
// ClusterResourceSets (SPEC-0014, P1);
// the page of the IP addresses and that of the runtime extensions (SPEC-0015, "Two pages"); and the page of the
// providers (SPEC-0016, P12); and the root entry of the sidebar (SPEC-0004, P4).
export {
  CLUSTER_CLASSES_PAGE,
  CLUSTER_RESOURCE_SETS_PAGE,
  CLUSTERS_PAGE,
  CONTROL_PLANES_PAGE,
  IP_ADDRESSES_PAGE,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_DRAIN_RULES_PAGE,
  MACHINE_HEALTH_CHECKS_PAGE,
  MACHINE_POOLS_PAGE,
  MACHINE_SETS_PAGE,
  MACHINES_PAGE,
  OVERVIEW_PAGE,
  PROVIDERS_PAGE,
  ROOT_MENU,
  RUNTIME_EXTENSIONS_PAGE,
  TREE_PAGE,
};

// The registration of an entry of the sidebar under another, text only. The target of a group is its first page: a click
// on its entry of the sidebar expands or collapses it and opens nothing, but the strip of tabs that the host draws over a
// page has a tab for each entry under the root entry, and a click on the tab of a group goes to its target, or nowhere
// without one (freelens:packages/core/src/renderer/routes/sibling-tabs.injectable.ts:18-23;
// freelens:packages/core/src/renderer/components/layout/tab-layout-2.tsx:34-44, at v2.2.0; SPEC-0008, P10).
function menuOf({ id, title, orderNumber, pages }: SidebarEntry, parentId: string) {
  return { id, parentId, title, target: { pageId: pages?.[0].id ?? id }, orderNumber, components: {} };
}

// The host puts an error boundary of its own around every component that an extension registers, from Freelens 2.2 on
// (freelens:packages/core/src/renderer/extension-loader/guard-extension-components.injectable.tsx, at v2.2.0), so each
// registration is a plain entry of its field, with no boundary around it here: an error that a page or a panel throws
// leaves the view of the host around it, with the error view of the host in its place, and the host logs it with the
// name of the extension. The parts of a view that fail alone have boundaries of their own, inside the view (AGENTS.md,
// "Renderer Components").
export default class CapiRenderer extends Renderer.LensExtension {
  // The details of a Cluster at v1beta2 in the details of the host, after its metadata and before its custom resource
  // section and its events: priority 250, so order 50 (SPEC-0004, P16). The panel opens the details of another Cluster
  // through the parameter of the page (P6), the tree of its Cluster, at a node or at its root, through the parameters
  // of the page of the tree (SPEC-0005, P3, P5), the page of the Machines, at the details of a Machine, and the page
  // of each kind with the filter by its Cluster (SPEC-0008, P2; SPEC-0009, P5; SPEC-0010, "The page and its sidebar
  // entry"). The details of a Machine at v1beta2, the same way, at the same priority: the content of the details of
  // the extension, without the metadata, which the host shows above it (SPEC-0008, "The details"; SPEC-0004, P16, S5).
  // Those of a MachineDeployment and of a MachineSet (SPEC-0009, "The details", P7) and of a MachinePool (SPEC-0010,
  // "The details", P1) at v1beta2 too, those of a KubeadmControlPlane (SPEC-0011, P15), those of a ClusterClass
  // (SPEC-0012, "The details of a ClusterClass"), those of a MachineHealthCheck (SPEC-0013, P6) and of a
  // MachineDrainRule (SPEC-0013, P10), and those of an IPAddressClaim, of an IPAddress and of an ExtensionConfig
  // (SPEC-0015, P7, P11). Each opens the other views as the pages do (`view-doors.ts`).
  kubeObjectDetailItems: Renderer.LensExtension["kubeObjectDetailItems"] = [
    Renderer.K8sApi.detailsFor(Cluster, {
      priority: 250,
      Details: (props) => <ClusterPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(Machine, {
      priority: 250,
      Details: (props) => <MachinePanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(MachineDeployment, {
      priority: 250,
      Details: (props) => <MachineDeploymentPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(MachineSet, {
      priority: 250,
      Details: (props) => <MachineSetPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(MachinePool, {
      priority: 250,
      Details: (props) => <MachinePoolPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(KubeadmControlPlane, {
      priority: 250,
      Details: (props) => <ControlPlanePanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(ClusterClass, {
      priority: 250,
      Details: (props) => <ClusterClassPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(MachineHealthCheck, {
      priority: 250,
      Details: (props) => <MachineHealthCheckPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(MachineDrainRule, {
      priority: 250,
      Details: (props) => <MachineDrainRulePanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(ClusterResourceSet, {
      priority: 250,
      Details: (props) => <ClusterResourceSetPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(IPAddressClaim, {
      priority: 250,
      Details: (props) => <IPAddressClaimPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(IPAddress, {
      priority: 250,
      Details: (props) => <IPAddressPanel {...props} {...viewDoors(this)} />,
    }),
    Renderer.K8sApi.detailsFor(ExtensionConfig, {
      priority: 250,
      Details: (props) => <ExtensionConfigPanel {...props} {...viewDoors(this)} />,
    }),
    // The section "Cluster API" on a Node of the host, which draws nothing on a Node of no Cluster (SPEC-0023, P2).
    Renderer.K8sApi.detailsFor(Renderer.K8sApi.Node, {
      priority: 250,
      Details: (props) => <NodePanel {...props} {...viewDoors(this)} />,
    }),
  ];

  // The page of the Clusters (SPEC-0004, "The page and its sidebar entry"), its component made once, here, and given
  // the extension from the registration, since the host passes a page its parameters alone (AGENTS.md, "Renderer
  // Components"), with its parameters `details`, the address of the Cluster whose details are open (P6), and `class`, the
  // address of the ClusterClass whose Clusters alone its list shows (SPEC-0012, P4). The page of the tree of a Cluster,
  // with no entry in the sidebar, and its parameters `cluster`, the address of its Cluster, and `details`, the node whose
  // details are open (SPEC-0005, P1, P2).
  clusterPages: Renderer.LensExtension["clusterPages"] = [
    {
      id: CLUSTERS_PAGE,
      params: { details: "", class: "" },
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
    // The page of the Machines, with its parameters `cluster`, the address of the Cluster whose Machines alone its list
    // shows (SPEC-0008, P2), `owner`, the address of the owner whose Machines alone it shows, a MachinePool or a
    // control plane (SPEC-0009, P10; SPEC-0010, P3; SPEC-0011, P11), `health-check`, the address of the
    // MachineHealthCheck whose targets alone it shows, `drain-rule`, the address of the MachineDrainRule whose
    // Machines alone it shows (SPEC-0013, P8), and `details`, the address of the Machine whose
    // details are open over its list (SPEC-0008, "The page and its sidebar entry"; SPEC-0004, P6).
    {
      id: MACHINES_PAGE,
      params: {
        cluster: "",
        owner: "",
        [OBJECT_FILTERS.healthCheck.param]: "",
        [OBJECT_FILTERS.drainRule.param]: "",
        details: "",
      },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachinesPage {...props} extension={this} />,
      },
    },
    // The page of the MachineDeployments, with two parameters of the page of the Machines: `cluster`, the address of the
    // Cluster whose MachineDeployments alone its list shows (SPEC-0009, P5), and `details`, the address of the
    // MachineDeployment whose details are open over its list (SPEC-0009, "The pages and their sidebar entries";
    // SPEC-0004, P6). The details of a Cluster open it with the filter by that Cluster (SPEC-0009, P5).
    {
      id: MACHINE_DEPLOYMENTS_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachineDeploymentsPage {...props} extension={this} />,
      },
    },
    // The page of the MachineSets, with the same two parameters: `cluster`, the address of the Cluster whose
    // MachineSets alone its list shows (SPEC-0009, P5), and `details`, the address of the MachineSet whose details are
    // open over its list (SPEC-0009, "The pages and their sidebar entries"; SPEC-0004, P6).
    {
      id: MACHINE_SETS_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachineSetsPage {...props} extension={this} />,
      },
    },
    // The page of the MachinePools, with the same two parameters: `cluster`, the address of the Cluster whose
    // MachinePools alone its list shows (SPEC-0008, P2), and `details`, the address of the MachinePool whose details are
    // open over its list (SPEC-0010, "The page and its sidebar entry"; SPEC-0004, P6).
    {
      id: MACHINE_POOLS_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachinePoolsPage {...props} extension={this} />,
      },
    },
    // The page of the control planes of every provider, with its two parameters: `cluster`, the Cluster whose control
    // plane alone the list shows, as on the pages of the other kinds of a Cluster, which no view opens it with (SPEC-0011,
    // P2, "The page and its sidebar entry"); and `details`, which holds the kind of the control plane next to its
    // address, since two rows of a namespace can share a name (P7). Its panel in
    // the details of the host is that of a KubeadmControlPlane, above. The details of a control plane Machine, on their
    // page and in their panel, open it at the control plane that owns the Machine (P11).
    {
      id: CONTROL_PLANES_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <ControlPlanesPage {...props} extension={this} />,
      },
    },
    // The page of the ClusterClasses, with one parameter, `details`, the address of the ClusterClass whose details are
    // open over its list (SPEC-0012, "The page and its sidebar entry"; SPEC-0004, P6): a class is of no Cluster, so its
    // list has no filter by one. The number of the Clusters of a class opens the page of the Clusters with the filter by
    // that class (SPEC-0012, P4), and the ClusterClass column of that page opens this one at the details of the class
    // (P9).
    {
      id: CLUSTER_CLASSES_PAGE,
      params: { details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <ClusterClassesPage {...props} extension={this} />,
      },
    },
    // The page of the health checks, with two parameters: `cluster`, the address of the Cluster whose
    // MachineHealthChecks alone its list shows (SPEC-0013, P3), and `details`, the address of the check whose details
    // are open over its list (SPEC-0013, P1; SPEC-0004, P6). The details of a Machine open the details of a check, and
    // those of a Cluster the list with the filter by it (SPEC-0013, P12).
    {
      id: MACHINE_HEALTH_CHECKS_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachineHealthChecksPage {...props} extension={this} />,
      },
    },
    // The page of the drain rules, with two parameters: `cluster`, the address of the Cluster whose MachineDrainRules
    // alone its list shows, those that can apply to a Machine of it (SPEC-0013, P3), and `details`, the address of the
    // rule whose details are open over its list (SPEC-0013, P1; SPEC-0004, P6). The details of a Machine open the details
    // of a rule, and those of a Cluster the list with the filter by it (SPEC-0013, P12).
    {
      id: MACHINE_DRAIN_RULES_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <MachineDrainRulesPage {...props} extension={this} />,
      },
    },
    // The page of the ClusterResourceSets, with two parameters: `cluster`, the address of the Cluster whose sets alone its
    // list shows (SPEC-0014, P3), and `details`, the address of the set whose details are open over its list (SPEC-0014,
    // P1; SPEC-0004, P6). The section Add-ons of the details of a Cluster opens it with the first.
    {
      id: CLUSTER_RESOURCE_SETS_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <ClusterResourceSetsPage {...props} extension={this} />,
      },
    },
    // The page of the IP addresses, with two parameters: `cluster`, the address of the Cluster whose IPAddressClaims
    // alone its list shows (SPEC-0008, P2), and `details`, the address of the claim whose details are open over its
    // list, or that of an IPAddress, `address/<namespace>/<name>`, which has no page of its own (SPEC-0015, "Two
    // pages"; SPEC-0004, P6).
    {
      id: IP_ADDRESSES_PAGE,
      params: { cluster: "", details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <IPAddressesPage {...props} extension={this} />,
      },
    },
    // The page of the runtime extensions, with its one parameter `details`, the name of the ExtensionConfig whose details
    // are open over its list, since the kind has no namespace and is of no Cluster (SPEC-0015, "Two pages"; SPEC-0004,
    // P6).
    {
      id: RUNTIME_EXTENSIONS_PAGE,
      params: { details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <RuntimeExtensionsPage {...props} extension={this} />,
      },
    },
    // The page of the providers, with its one parameter `details`, the manifest label of the provider whose details are
    // open over its list (SPEC-0016, P12). It lists providers and not the objects of a kind, so none of its kinds is in
    // `customResources` and none has a panel in the details of the host.
    {
      id: PROVIDERS_PAGE,
      params: { details: "" },
      components: {
        Page: (props: Common.Types.PageComponentProps) => <ProvidersPage {...props} extension={this} />,
      },
    },
  ];

  // The root entry, "Cluster API", with its icon and the page of the Clusters as its target, on every cluster, so that
  // the page says why a cluster has none (SPEC-0004, P4), and under it the entries of `SIDEBAR_ENTRIES`, text only: the
  // pages that are opened every day and the groups, each group followed by its pages (SPEC-0008, P10; H8). The root
  // entry comes last, and the sidebar shows no trace of it: the host draws the strip of tabs over a page when the first
  // entry of this list with that page as its target stands under another, and the page of the Clusters is the target of
  // the root entry too (freelens:packages/core/src/renderer/routes/extension-route-registrator.injectable.tsx:91-106,
  // at v2.2.0).
  clusterPageMenus: Renderer.LensExtension["clusterPageMenus"] = [
    ...SIDEBAR_ENTRIES.flatMap((entry) => [
      menuOf(entry, ROOT_MENU),
      ...(entry.pages ?? []).map((page) => menuOf(page, entry.id)),
    ]),
    {
      id: ROOT_MENU,
      title: "Cluster API",
      target: { pageId: CLUSTERS_PAGE },
      components: {
        Icon: ClusterApiIcon,
      },
    },
  ];

  // The models of Cluster, of Machine, of MachineDeployment, of MachineSet, of MachinePool, of KubeadmControlPlane, of
  // ClusterClass, of MachineHealthCheck, of MachineDrainRule, of ClusterResourceSet, of IPAddressClaim and of
  // ExtensionConfig at v1beta2, the kinds that have a page, so that the Custom Resources tree of the host does not list
  // them a second time next to their pages; their lists and details of the host stay reachable by their address
  // (SPEC-0001, A7, R7.13; SPEC-0008, "The model of a Machine"; SPEC-0009, "The models of the two kinds"; SPEC-0010,
  // "The model of a MachinePool"; SPEC-0011, "The models"; SPEC-0012, "The model of a ClusterClass"; SPEC-0013, P13;
  // SPEC-0014, P1; SPEC-0015, "Scope"). The models of the context of SPEC-0004, P1 have no page and stay out of it, and
  // so does a kind of control plane of another provider, which the extension has no class of (SPEC-0011, P6), and the
  // IPAddress, whose objects the page of the IP addresses joins to the claims (SPEC-0015, P1).
  customResources = [
    Cluster,
    Machine,
    MachineDeployment,
    MachineSet,
    MachinePool,
    KubeadmControlPlane,
    ClusterClass,
    MachineHealthCheck,
    MachineDrainRule,
    ClusterResourceSet,
    IPAddressClaim,
    ExtensionConfig,
  ];

  kubeObjectMenuItems: Renderer.LensExtension["kubeObjectMenuItems"] = [];

  // The one confirmation of the actions, mounted once for the frame and outside its pages, so that the outcome of a
  // write depends on no page that may be gone (SPEC-0018, H7). It draws nothing until an action opens it.
  clusterFrameComponents: Renderer.LensExtension["clusterFrameComponents"] = [
    { id: "capi-action-dialog", Component: ActionDialog, shouldRender: computed(() => true) },
    // What receives a visit from the frame of another cluster, and draws nothing (SPEC-0023, "Going there").
    {
      id: "capi-visit-arrival",
      Component: () => <VisitArrival doors={viewDoors(this)} />,
      shouldRender: computed(() => true),
    },
  ];

  #takeMenuAway: (() => void) | undefined;

  // The channels to main in every window, before anything asks for them (SPEC-0022, SPEC-0023); the menu of the catalog, and the word on the
  // clusters that main dropped, in the root window alone (SPEC-0022, P8, P12, P13). A frame of a cluster has a parent.
  // `getActiveCluster()` does not tell the two apart: the root window has a cluster too, while it shows one.
  protected onActivate(): void {
    MainChannel.createInstance(this);
    startVisits(this);
    if (window.parent !== window) return;
    this.#takeMenuAway = installCatalogMenu();
    void tellDroppedClusters();
  }

  protected onDeactivate(): void {
    this.#takeMenuAway?.();
    this.#takeMenuAway = undefined;
  }
}

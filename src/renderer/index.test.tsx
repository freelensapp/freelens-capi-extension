// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Common } from "@freelensapp/extensions";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { Component } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CATALOG,
  everyStateProblems,
  PENDING_VIEWS,
  registrationProblems,
  viewName,
} from "../../e2e/scripts/pre-review-catalog.mts";
import { entryBeforeOpening, extensionName, extensionPageAddress } from "../../integration/__tests__/extension-pages";
import { host } from "../../test/freelens-extensions";
import { KIND_PAGES, kindPageOf } from "../common/views/kind-pages";
import { Cluster } from "./api/cluster/cluster-v1beta2";
import { ClusterClass } from "./api/cluster-class/cluster-class-v1beta2";
import { ClusterResourceSet } from "./api/cluster-resource-set/cluster-resource-set-v1beta2";
import { ClusterctlProvider, OPERATOR_MODELS } from "./api/context/context-models";
import { ExtensionConfig } from "./api/extension-config/extension-config-v1beta2";
import { IPAddressClaim } from "./api/ip-address-claim/ip-address-claim-v1beta2";
import { KubeadmControlPlane } from "./api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { Machine } from "./api/machine/machine-v1beta2";
import { MachineDeployment } from "./api/machine-deployment/machine-deployment-v1beta2";
import { MachineDrainRule } from "./api/machine-drain-rule/machine-drain-rule-v1beta2";
import { MachineHealthCheck } from "./api/machine-health-check/machine-health-check-v1beta2";
import { MachinePool } from "./api/machine-pool/machine-pool-v1beta2";
import { MachineSet } from "./api/machine-set/machine-set-v1beta2";
import CapiRenderer, {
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
} from "./index";
import { OVERVIEW_TITLE } from "./pages/overview-page";
import { SIDEBAR_ENTRIES } from "./pages/page-ids";
import { PAGE_TITLE as PROVIDERS_TITLE } from "./pages/providers-page";
import { viewDoors } from "./pages/view-doors";
import { ActionDialog } from "./writes/action-dialog";
import { MainChannel } from "./writes/cluster-writes";

import type { Renderer, Common as Sdk } from "@freelensapp/extensions";

import type { ComponentType, ReactNode } from "react";

import type * as ClusterClassDetailsModule from "./details/cluster-class-details";
import type * as ClusterResourceSetDetailsModule from "./details/cluster-resource-set-details";
import type * as ControlPlaneDetailsModule from "./details/control-plane-details-drawer";
import type * as ExtensionConfigDetailsModule from "./details/extension-config-details";
import type * as IPAddressDetailsModule from "./details/ip-address-details";
import type * as MachineDeploymentDetailsModule from "./details/machine-deployment-details";
import type * as MachineDrainRuleDetailsModule from "./details/machine-drain-rule-details";
import type * as MachineHealthCheckDetailsModule from "./details/machine-health-check-details";
import type * as MachinePoolDetailsModule from "./details/machine-pool-details";
import type * as MachineSetDetailsModule from "./details/machine-set-details";
import type * as ClusterClassesModule from "./pages/cluster-classes-page-v1beta2";
import type * as ClusterResourceSetsModule from "./pages/cluster-resource-sets-page-v1beta2";
import type * as TreeModule from "./pages/cluster-tree-page";
import type * as PageModule from "./pages/clusters-page-v1beta2";
import type * as ControlPlanesModule from "./pages/control-planes-page";
import type * as IPAddressesModule from "./pages/ip-addresses-page-v1beta2";
import type * as MachineDeploymentsModule from "./pages/machine-deployments-page-v1beta2";
import type * as MachineDrainRulesModule from "./pages/machine-drain-rules-page-v1beta2";
import type * as MachineHealthChecksModule from "./pages/machine-health-checks-page-v1beta2";
import type * as MachinePoolsModule from "./pages/machine-pools-page-v1beta2";
import type * as MachineSetsModule from "./pages/machine-sets-page-v1beta2";
import type * as MachinesModule from "./pages/machines-page-v1beta2";
import type * as OverviewModule from "./pages/overview-page";
import type * as ProvidersModule from "./pages/providers-page";
import type * as RuntimeExtensionsModule from "./pages/runtime-extensions-page-v1beta2";

// The props that the registration gives the page of the Clusters and the page of the tree, recorded around each page.
const pageProps = vi.hoisted(() => [] as unknown[]);
const treeProps = vi.hoisted(() => [] as unknown[]);
const overviewProps = vi.hoisted(() => [] as unknown[]);
const machinesProps = vi.hoisted(() => [] as unknown[]);
const machineDeploymentsProps = vi.hoisted(() => [] as unknown[]);
const machineSetsProps = vi.hoisted(() => [] as unknown[]);
const machinePoolsProps = vi.hoisted(() => [] as unknown[]);
const clusterClassesProps = vi.hoisted(() => [] as unknown[]);
// The props that the registration gives the panels of the MachineDeployments, of the MachineSets, of the MachinePools,
// of the KubeadmControlPlanes and of the ClusterClasses, recorded around each.
const machineDeploymentPanelProps = vi.hoisted(() => [] as unknown[]);
const machineSetPanelProps = vi.hoisted(() => [] as unknown[]);
const clusterResourceSetPanelProps = vi.hoisted(() => [] as unknown[]);
const machineHealthCheckPanelProps = vi.hoisted(() => [] as unknown[]);
const machineDrainRulePanelProps = vi.hoisted(() => [] as unknown[]);
const machinePoolPanelProps = vi.hoisted(() => [] as unknown[]);
const controlPlanePanelProps = vi.hoisted(() => [] as unknown[]);
const clusterClassPanelProps = vi.hoisted(() => [] as unknown[]);
const ipAddressClaimPanelProps = vi.hoisted(() => [] as unknown[]);
const ipAddressPanelProps = vi.hoisted(() => [] as unknown[]);
const extensionConfigPanelProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./details/extension-config-details", async (importOriginal) => {
  const actual = await importOriginal<typeof ExtensionConfigDetailsModule>();

  return {
    ...actual,
    ExtensionConfigPanel: (props: ExtensionConfigDetailsModule.ExtensionConfigPanelProps) => {
      extensionConfigPanelProps.push(props);
      return <actual.ExtensionConfigPanel {...props} />;
    },
  };
});

vi.mock("./details/cluster-class-details", async (importOriginal) => {
  const actual = await importOriginal<typeof ClusterClassDetailsModule>();

  return {
    ...actual,
    ClusterClassPanel: (props: ClusterClassDetailsModule.ClusterClassPanelProps) => {
      clusterClassPanelProps.push(props);
      return <actual.ClusterClassPanel {...props} />;
    },
  };
});

vi.mock("./details/ip-address-details", async (importOriginal) => {
  const actual = await importOriginal<typeof IPAddressDetailsModule>();

  return {
    ...actual,
    IPAddressClaimPanel: (props: IPAddressDetailsModule.IPAddressClaimPanelProps) => {
      ipAddressClaimPanelProps.push(props);
      return <actual.IPAddressClaimPanel {...props} />;
    },
    IPAddressPanel: (props: IPAddressDetailsModule.IPAddressPanelProps) => {
      ipAddressPanelProps.push(props);
      return <actual.IPAddressPanel {...props} />;
    },
  };
});

vi.mock("./details/control-plane-details-drawer", async (importOriginal) => {
  const actual = await importOriginal<typeof ControlPlaneDetailsModule>();

  return {
    ...actual,
    ControlPlanePanel: (props: ControlPlaneDetailsModule.ControlPlanePanelProps) => {
      controlPlanePanelProps.push(props);
      return <actual.ControlPlanePanel {...props} />;
    },
  };
});

vi.mock("./details/machine-deployment-details", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineDeploymentDetailsModule>();

  return {
    ...actual,
    MachineDeploymentPanel: (props: MachineDeploymentDetailsModule.MachineDeploymentPanelProps) => {
      machineDeploymentPanelProps.push(props);
      return <actual.MachineDeploymentPanel {...props} />;
    },
  };
});

vi.mock("./details/machine-set-details", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineSetDetailsModule>();

  return {
    ...actual,
    MachineSetPanel: (props: MachineSetDetailsModule.MachineSetPanelProps) => {
      machineSetPanelProps.push(props);
      return <actual.MachineSetPanel {...props} />;
    },
  };
});

vi.mock("./details/machine-drain-rule-details", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineDrainRuleDetailsModule>();

  return {
    ...actual,
    MachineDrainRulePanel: (props: MachineDrainRuleDetailsModule.MachineDrainRulePanelProps) => {
      machineDrainRulePanelProps.push(props);
      return <actual.MachineDrainRulePanel {...props} />;
    },
  };
});

vi.mock("./details/machine-health-check-details", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineHealthCheckDetailsModule>();

  return {
    ...actual,
    MachineHealthCheckPanel: (props: MachineHealthCheckDetailsModule.MachineHealthCheckPanelProps) => {
      machineHealthCheckPanelProps.push(props);
      return <actual.MachineHealthCheckPanel {...props} />;
    },
  };
});

vi.mock("./details/cluster-resource-set-details", async (importOriginal) => {
  const actual = await importOriginal<typeof ClusterResourceSetDetailsModule>();

  return {
    ...actual,
    ClusterResourceSetPanel: (props: ClusterResourceSetDetailsModule.ClusterResourceSetPanelProps) => {
      clusterResourceSetPanelProps.push(props);
      return <actual.ClusterResourceSetPanel {...props} />;
    },
  };
});

vi.mock("./details/machine-pool-details", async (importOriginal) => {
  const actual = await importOriginal<typeof MachinePoolDetailsModule>();

  return {
    ...actual,
    MachinePoolPanel: (props: MachinePoolDetailsModule.MachinePoolPanelProps) => {
      machinePoolPanelProps.push(props);
      return <actual.MachinePoolPanel {...props} />;
    },
  };
});

vi.mock("./pages/cluster-classes-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof ClusterClassesModule>();

  return {
    ...actual,
    ClusterClassesPage: (props: ClusterClassesModule.ClusterClassesPageProps) => {
      clusterClassesProps.push(props);
      return <actual.ClusterClassesPage {...props} />;
    },
  };
});

vi.mock("./pages/machine-deployments-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineDeploymentsModule>();

  return {
    ...actual,
    MachineDeploymentsPage: (props: MachineDeploymentsModule.MachineDeploymentsPageProps) => {
      machineDeploymentsProps.push(props);
      return <actual.MachineDeploymentsPage {...props} />;
    },
  };
});

vi.mock("./pages/machine-sets-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineSetsModule>();

  return {
    ...actual,
    MachineSetsPage: (props: MachineSetsModule.MachineSetsPageProps) => {
      machineSetsProps.push(props);
      return <actual.MachineSetsPage {...props} />;
    },
  };
});

const controlPlanesProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./pages/control-planes-page", async (importOriginal) => {
  const actual = await importOriginal<typeof ControlPlanesModule>();

  return {
    ...actual,
    ControlPlanesPage: (props: ControlPlanesModule.ControlPlanesPageProps) => {
      controlPlanesProps.push(props);
      return <actual.ControlPlanesPage {...props} />;
    },
  };
});

const clusterResourceSetsProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./pages/cluster-resource-sets-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof ClusterResourceSetsModule>();

  return {
    ...actual,
    ClusterResourceSetsPage: (props: ClusterResourceSetsModule.ClusterResourceSetsPageProps) => {
      clusterResourceSetsProps.push(props);
      return <actual.ClusterResourceSetsPage {...props} />;
    },
  };
});

const ipAddressesProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./pages/ip-addresses-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof IPAddressesModule>();

  return {
    ...actual,
    IPAddressesPage: (props: IPAddressesModule.IPAddressesPageProps) => {
      ipAddressesProps.push(props);
      return <actual.IPAddressesPage {...props} />;
    },
  };
});

const runtimeExtensionsProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./pages/runtime-extensions-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof RuntimeExtensionsModule>();

  return {
    ...actual,
    RuntimeExtensionsPage: (props: RuntimeExtensionsModule.RuntimeExtensionsPageProps) => {
      runtimeExtensionsProps.push(props);
      return <actual.RuntimeExtensionsPage {...props} />;
    },
  };
});

const machineHealthChecksProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./pages/machine-health-checks-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineHealthChecksModule>();

  return {
    ...actual,
    MachineHealthChecksPage: (props: MachineHealthChecksModule.MachineHealthChecksPageProps) => {
      machineHealthChecksProps.push(props);
      return <actual.MachineHealthChecksPage {...props} />;
    },
  };
});

const machineDrainRulesProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./pages/machine-drain-rules-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof MachineDrainRulesModule>();

  return {
    ...actual,
    MachineDrainRulesPage: (props: MachineDrainRulesModule.MachineDrainRulesPageProps) => {
      machineDrainRulesProps.push(props);
      return <actual.MachineDrainRulesPage {...props} />;
    },
  };
});

const providersProps = vi.hoisted(() => [] as unknown[]);

vi.mock("./pages/providers-page", async (importOriginal) => {
  const actual = await importOriginal<typeof ProvidersModule>();

  return {
    ...actual,
    ProvidersPage: (props: ProvidersModule.ProvidersPageProps) => {
      providersProps.push(props);
      return <actual.ProvidersPage {...props} />;
    },
  };
});

vi.mock("./pages/machine-pools-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof MachinePoolsModule>();

  return {
    ...actual,
    MachinePoolsPage: (props: MachinePoolsModule.MachinePoolsPageProps) => {
      machinePoolsProps.push(props);
      return <actual.MachinePoolsPage {...props} />;
    },
  };
});

vi.mock("./pages/machines-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof MachinesModule>();

  return {
    ...actual,
    MachinesPage: (props: MachinesModule.MachinesPageProps) => {
      machinesProps.push(props);
      return <actual.MachinesPage {...props} />;
    },
  };
});

vi.mock("./pages/overview-page", async (importOriginal) => {
  const actual = await importOriginal<typeof OverviewModule>();

  return {
    ...actual,
    OverviewPage: (props: OverviewModule.OverviewPageProps) => {
      overviewProps.push(props);
      return <actual.OverviewPage {...props} />;
    },
  };
});

vi.mock("./pages/clusters-page-v1beta2", async (importOriginal) => {
  const actual = await importOriginal<typeof PageModule>();

  return {
    ...actual,
    ClustersPage: (props: PageModule.ClustersPageProps) => {
      pageProps.push(props);
      return <actual.ClustersPage {...props} />;
    },
  };
});

vi.mock("./pages/cluster-tree-page", async (importOriginal) => {
  const actual = await importOriginal<typeof TreeModule>();

  return {
    ...actual,
    ClusterTreePage: (props: TreeModule.ClusterTreePageProps) => {
      treeProps.push(props);
      return <actual.ClusterTreePage {...props} />;
    },
  };
});

// The cases of SPEC-0004, "Tests", "Unit", `index.test.tsx`: one page with the parameter `details` (P6); the root entry
// of the sidebar with its icon and its one child of text (P4); the details of Cluster at v1beta2 alone, at priority 250
// (P16); `customResources` with the model of Cluster alone (SPEC-0001, A7); and no API registered by the extension, at
// any version (SPEC-0001, R7.31). The page and the details were inside the error boundary of the template until the
// host had one of its own around each registered component: the cases now say that every page and every panel is
// registered as it is (SPEC-0001 and SPEC-0004, "Notes and deviations"). And those of SPEC-0005, "Tests", "Unit",
// `index.test.tsx` (P1): two pages, that of the tree with the parameters `cluster` and `details`; no new entry of the
// sidebar, no new panel, `customResources` with the model of Cluster alone; and the root entry that the sessions wait
// for in the sidebar of a frame before they open a page of the extension, by the id that the host gives it ("Notes and
// deviations"). And those of SPEC-0010, "Tests", "Unit", for its first pull request: the page of the MachinePools with
// the parameters `cluster` and `details`; its entry of the sidebar, "Machine Pools" (P10). For its second one:
// the panel of the MachinePools, the fifth, at priority 250, registered as it is too and given the ways to the other
// views (P1, P3, P9, P14); and the parameter `owner` of the page of the Machines (SPEC-0009, P10; SPEC-0010, P3). For
// its third one: the three registrations out of `PENDING_VIEWS`, each with its entries in the catalog of the walk
// (SPEC-0010, "The pass of SPEC-0007"). And those of SPEC-0009, "Tests", "Unit", for its second pull request: the page
// of the MachineDeployments with the parameters `cluster` and `details`; its entry of the sidebar, "Machine
// Deployments"; `customResources` with its model; and its two registrations among those of `PENDING_VIEWS`. For
// its third one: the page of the MachineSets with the same parameters; its entry of the sidebar, "Machine
// Sets"; `customResources` with its model; no panel of it yet; and its two registrations among the pending ones.
// For its fourth one: the panel of the MachineDeployments, the third, before that of the MachinePools as in the
// sidebar, at priority 250, registered as it is too and given the ways to the other views (P7, P11), and pending in the
// catalog. For its fifth one: the panel of the MachineSets, the fourth, after that one, the same way (P7, P11). Those
// of SPEC-0011, "Tests", "Unit", for its first pull request: the page of the control planes with the parameter
// `details` alone (P7); its entry of the sidebar, "Control Planes" (P6); the model of
// KubeadmControlPlane in `customResources`; no panel of the control planes yet, and no page, no entry and no model of
// the KubeadmControlPlaneTemplates (P13); and its two registrations among those of `PENDING_VIEWS`. For its sixth one:
// the panel of the KubeadmControlPlanes, between that of the MachinePools and that of the ClusterClasses, at priority
// 250, registered as it is too and given the ways to the other views (P15), and pending in the catalog. And those of
// SPEC-0012, "Tests", "Unit", for its second pull request: the page of the ClusterClasses with the parameter `details`
// alone (P2); its entry of the sidebar, "Cluster Classes" (P3); `customResources` with its model; and
// the parameter `class` of the page of the Clusters (P4). For its third one: the panel of the ClusterClasses,
// at priority 250, registered as it is too and given the ways to the other views (P7, P9). For its fifth one: the three
// registrations out of `PENDING_VIEWS`, each with its entries in the catalog of the walk (SPEC-0012, "The pass of
// SPEC-0007"). And those of SPEC-0015, "Tests", "Unit", for its second pull request: the page of the IP addresses with
// the parameters `cluster` and `details`; its entry of the sidebar, "IP Addresses"; the model of
// IPAddressClaim in `customResources`, and never that of IPAddress; and its two registrations among those of
// `PENDING_VIEWS`. For its third one: the panels of the two kinds, the last, at priority 250, registered as they are too,
// given the ways to the other views (P7, P13), and pending with the page. For its fourth one: the page of the runtime
// extensions with the parameter `details` alone; its entry of the sidebar, "Runtime Extensions"; the model of
// ExtensionConfig in `customResources`; and its panel, the last, the same way (P11, P13), pending with the page.
// And those of SPEC-0016, "Tests", "Unit", for its second pull request: the last page,
// that of the providers, with the parameter `details` alone; its entry of the sidebar, "Providers"; no
// kind of the operator and no `Provider` of `clusterctl` in `customResources` or with a panel (P12); and its two
// registrations among those of `PENDING_VIEWS`. And those of SPEC-0013, for its second pull request: the page of the
// health checks with the parameters `cluster` and `details` (P1, P3); its entry of the sidebar, "Machine Health
// Checks"; the model of MachineHealthCheck in `customResources` (P13); and its two
// registrations among those of `PENDING_VIEWS`. For its third one: the panel of the MachineHealthChecks, the last, at
// priority 250, registered as it is too and given the ways to the other views (P6, P12), and pending in the catalog;
// and the parameter `health-check` of the page of the Machines (P8). For its fourth
// one, the same of the drain rules: their page, their entry "Machine Drain Rules", their model, their panel after
// that of the health checks (P1, P10, P13), the three pending, and the parameter `drain-rule` of the page of the
// Machines (P8). For its fifth one: the six registrations out of `PENDING_VIEWS`, each with its entries in the catalog of
// the walk ("In Freelens, on the definitions and the fixtures"). And those of SPEC-0014, "Tests", "Unit", for its
// second pull request: the page of the ClusterResourceSets with the parameters `cluster` and `details`; its entry of the
// sidebar, "Cluster Resource Sets"; the model of
// ClusterResourceSet in `customResources`, and never that of its binding. For its third one: the panel of the
// ClusterResourceSets, after that of the MachineHealthChecks, at priority 250, registered as it is too and given the ways
// to the other views (P4); and no view of it pending, each with its entries in the catalog of the walk ("Pull requests",
// 3). Where each entry stands in the sidebar, under the root entry or in one of its three groups, is that of
// `SIDEBAR_ENTRIES` (SPEC-0008, P10, as amended): the case "register the entries of the sidebar as a tree" holds it.

function extension(): Renderer.LensExtension {
  return new (CapiRenderer as unknown as new (manifest: { name: string }) => Renderer.LensExtension)({
    name: "@freelensapp/capi-extension",
  });
}

// The boundary that the host puts around each component that an extension registers, from 2.2.0 on, which logs what it
// catches with the name of the extension and draws the error view of the host, or nothing
// (freelens:packages/core/src/renderer/extension-loader/guard-extension-components.injectable.tsx, at v2.2.0): here
// what reaches it, and nothing drawn. An error that a boundary of the extension around the component caught first would
// not reach it.
class HostGuard extends Component<{ caught: unknown[]; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.caught.push(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the registrations of the renderer", () => {
  it("register the pages of the extension in their order, the first the page of the Clusters, with the parameters details and class, given the extension from the registration", () => {
    const renderer = extension();
    const { Page } = renderer.clusterPages[0].components;
    const params = { details: { get: () => "" } } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(renderer.clusterPages.map((page) => page.id)).toEqual([
      CLUSTERS_PAGE,
      TREE_PAGE,
      OVERVIEW_PAGE,
      MACHINES_PAGE,
      MACHINE_DEPLOYMENTS_PAGE,
      MACHINE_SETS_PAGE,
      MACHINE_POOLS_PAGE,
      CONTROL_PLANES_PAGE,
      CLUSTER_CLASSES_PAGE,
      MACHINE_HEALTH_CHECKS_PAGE,
      MACHINE_DRAIN_RULES_PAGE,
      CLUSTER_RESOURCE_SETS_PAGE,
      IP_ADDRESSES_PAGE,
      RUNTIME_EXTENSIONS_PAGE,
      PROVIDERS_PAGE,
    ]);
    expect(CLUSTERS_PAGE).toBe("clusters");
    // The address of the Cluster whose details are open, and that of the ClusterClass whose Clusters alone the list
    // shows (SPEC-0012, P4), each `<namespace>/<name>`, empty while none is (P6).
    expect(renderer.clusterPages[0].params).toEqual({ details: "", class: "" });

    pageProps.length = 0;
    render(<Page params={params} />);

    expect(pageProps).toEqual([{ params, extension: renderer }]);
    expect((pageProps[0] as PageModule.ClustersPageProps).extension).toBe(renderer);
    expect((pageProps[0] as PageModule.ClustersPageProps).params).toBe(params);
  });

  it("register the page of the tree, with the parameters cluster and details, given the extension from the registration (SPEC-0005, P1)", () => {
    const renderer = extension();
    const [, tree] = renderer.clusterPages;
    const { Page } = tree.components;
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(TREE_PAGE).toBe("cluster-tree");
    // The address of the Cluster, `<namespace>/<name>`, and the node whose details are open, empty while none is (P2).
    expect(tree.params).toEqual({ cluster: "", details: "" });

    treeProps.length = 0;
    render(<Page params={params} />);

    expect(treeProps).toEqual([{ params, extension: renderer }]);
    expect((treeProps[0] as TreeModule.ClusterTreePageProps).extension).toBe(renderer);
  });

  it("register the overview, with the parameters details and show, given the extension from the registration (SPEC-0006, P1, P2)", () => {
    const renderer = extension();
    const [, , overview] = renderer.clusterPages;
    const { Page } = overview.components;
    const params = {
      details: { get: () => "" },
      show: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(OVERVIEW_PAGE).toBe("overview");
    // The address of the Cluster whose details are open over it, and what its list shows, empty for the Clusters that
    // need a look (P2).
    expect(overview.params).toEqual({ details: "", show: "" });

    overviewProps.length = 0;
    render(<Page params={params} />);

    expect(overviewProps).toEqual([{ params, extension: renderer }]);
    expect((overviewProps[0] as OverviewModule.OverviewPageProps).extension).toBe(renderer);
  });

  it("register the page of the Machines, with the parameters cluster, owner, health-check, drain-rule and details, given the extension from the registration (SPEC-0008, P2, P10; SPEC-0004, P6; SPEC-0010, P3)", () => {
    const renderer = extension();
    const [, , , machines] = renderer.clusterPages;
    const { Page } = machines.components;
    const params = {
      cluster: { get: () => "" },
      owner: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(MACHINES_PAGE).toBe("machines");
    // The address of the Cluster whose Machines alone the list shows (P2), that of the owner whose Machines alone it
    // shows, `<group>/<Kind>/<namespace>/<name>` (SPEC-0010, P3), that of the MachineHealthCheck whose targets alone
    // it shows and that of the MachineDrainRule to whose Machines alone it applies (SPEC-0013, P8), and that of the
    // Machine whose details are open, each `<namespace>/<name>` as that of the Cluster, empty while none is.
    expect(machines.params).toEqual({ cluster: "", owner: "", "health-check": "", "drain-rule": "", details: "" });

    machinesProps.length = 0;
    render(<Page params={params} />);

    expect(machinesProps).toEqual([{ params, extension: renderer }]);
    expect((machinesProps[0] as MachinesModule.MachinesPageProps).extension).toBe(renderer);
  });

  it("register the page of the MachineDeployments, with the parameters cluster and details, given the extension from the registration (SPEC-0009, The pages and their sidebar entries, P5; SPEC-0004, P6)", () => {
    const renderer = extension();
    const [, , , , deployments] = renderer.clusterPages;
    const { Page } = deployments.components;
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(MACHINE_DEPLOYMENTS_PAGE).toBe("machine-deployments");
    expect(deployments.id).toBe("machine-deployments");
    // The address of the Cluster whose MachineDeployments alone the list shows, and that of the MachineDeployment whose
    // details are open, each `<namespace>/<name>`, empty while none is.
    expect(deployments.params).toEqual({ cluster: "", details: "" });

    machineDeploymentsProps.length = 0;
    render(<Page params={params} />);

    expect(machineDeploymentsProps).toEqual([{ params, extension: renderer }]);
    expect((machineDeploymentsProps[0] as MachineDeploymentsModule.MachineDeploymentsPageProps).extension).toBe(
      renderer,
    );
  });

  it("register the page of the MachineSets, with the parameters cluster and details, given the extension from the registration (SPEC-0009, The pages and their sidebar entries, P5; SPEC-0004, P6)", () => {
    const renderer = extension();
    const [, , , , , sets] = renderer.clusterPages;
    const { Page } = sets.components;
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(MACHINE_SETS_PAGE).toBe("machine-sets");
    expect(sets.id).toBe("machine-sets");
    // The address of the Cluster whose MachineSets alone the list shows, and that of the MachineSet whose details are
    // open, each `<namespace>/<name>`, empty while none is.
    expect(sets.params).toEqual({ cluster: "", details: "" });

    machineSetsProps.length = 0;
    render(<Page params={params} />);

    expect(machineSetsProps).toEqual([{ params, extension: renderer }]);
    expect((machineSetsProps[0] as MachineSetsModule.MachineSetsPageProps).extension).toBe(renderer);
  });

  it("register the page of the MachinePools, with the parameters cluster and details, given the extension from the registration (SPEC-0010, The page and its sidebar entry; SPEC-0008, P2; SPEC-0004, P6)", () => {
    const renderer = extension();
    const [, , , , , , pools] = renderer.clusterPages;
    const { Page } = pools.components;
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(MACHINE_POOLS_PAGE).toBe("machine-pools");
    expect(pools.id).toBe("machine-pools");
    // The address of the Cluster whose MachinePools alone the list shows, and that of the MachinePool whose details
    // are open, each `<namespace>/<name>`, empty while none is.
    expect(pools.params).toEqual({ cluster: "", details: "" });

    machinePoolsProps.length = 0;
    render(<Page params={params} />);

    expect(machinePoolsProps).toEqual([{ params, extension: renderer }]);
    expect((machinePoolsProps[0] as MachinePoolsModule.MachinePoolsPageProps).extension).toBe(renderer);
  });

  it("register the page of the control planes, with its two parameters, given the extension from the registration (SPEC-0011, P2, P6, P7)", () => {
    const renderer = extension();
    const planes = renderer.clusterPages[7];
    const { Page } = planes.components;
    const params = { details: { get: () => "" } } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(CONTROL_PLANES_PAGE).toBe("control-planes");
    expect(planes.id).toBe("control-planes");
    // The address of the Cluster whose control plane alone the list shows, `<namespace>/<name>`, and that of the control
    // plane whose details are open, `<group>/<Kind>/<namespace>/<name>`, each empty while there is none.
    expect(planes.params).toEqual({ cluster: "", details: "" });

    controlPlanesProps.length = 0;
    render(<Page params={params} />);

    expect(controlPlanesProps).toEqual([{ params, extension: renderer }]);
    expect((controlPlanesProps[0] as ControlPlanesModule.ControlPlanesPageProps).extension).toBe(renderer);
  });

  it("register the page of the ClusterClasses, with the parameter details alone, given the extension from the registration (SPEC-0012, P2; SPEC-0004, P6)", () => {
    const renderer = extension();
    const classes = renderer.clusterPages[8];
    const { Page } = classes.components;
    const params = { details: { get: () => "" } } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(CLUSTER_CLASSES_PAGE).toBe("cluster-classes");
    expect(classes.id).toBe("cluster-classes");
    // The address of the ClusterClass whose details are open, `<namespace>/<name>`, empty while none is; a class is of
    // no Cluster, so the page has no filter by one.
    expect(classes.params).toEqual({ details: "" });

    clusterClassesProps.length = 0;
    render(<Page params={params} />);

    expect(clusterClassesProps).toEqual([{ params, extension: renderer }]);
    expect((clusterClassesProps[0] as ClusterClassesModule.ClusterClassesPageProps).extension).toBe(renderer);
  });

  it("register the page of the ClusterResourceSets, with the parameters cluster and details, given the extension from the registration (SPEC-0014, P1, P3; SPEC-0004, P6)", () => {
    const renderer = extension();
    const page = renderer.clusterPages.find(({ id }) => id === CLUSTER_RESOURCE_SETS_PAGE);
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    if (page === undefined) throw new Error("No page of the ClusterResourceSets");

    const { Page } = page.components;

    expect(CLUSTER_RESOURCE_SETS_PAGE).toBe("cluster-resource-sets");
    // The address of the Cluster whose sets alone the list shows, and that of the set whose details are open, each
    // `<namespace>/<name>`, empty while none is.
    expect(page.params).toEqual({ cluster: "", details: "" });

    clusterResourceSetsProps.length = 0;
    render(<Page params={params} />);

    expect(clusterResourceSetsProps).toEqual([{ params, extension: renderer }]);
    expect((clusterResourceSetsProps[0] as ClusterResourceSetsModule.ClusterResourceSetsPageProps).extension).toBe(
      renderer,
    );
  });

  it("register the page of the IP addresses, with the parameters cluster and details, given the extension from the registration (SPEC-0015, Two pages; SPEC-0008, P2; SPEC-0004, P6)", () => {
    const renderer = extension();
    const page = renderer.clusterPages.find(({ id }) => id === IP_ADDRESSES_PAGE);
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    if (page === undefined) throw new Error("No page of the IP addresses");

    const { Page } = page.components;

    expect(IP_ADDRESSES_PAGE).toBe("ip-addresses");
    // The address of the Cluster whose claims alone the list shows, and that of the claim whose details are open, each
    // `<namespace>/<name>`, empty while none is.
    expect(page.params).toEqual({ cluster: "", details: "" });

    ipAddressesProps.length = 0;
    render(<Page params={params} />);

    expect(ipAddressesProps).toEqual([{ params, extension: renderer }]);
    expect((ipAddressesProps[0] as IPAddressesModule.IPAddressesPageProps).extension).toBe(renderer);
  });

  it("register the page of the runtime extensions, with the parameter details alone, given the extension from the registration (SPEC-0015, Two pages; SPEC-0004, P6)", () => {
    const renderer = extension();
    const page = renderer.clusterPages.find(({ id }) => id === RUNTIME_EXTENSIONS_PAGE);
    const params = { details: { get: () => "" } } as unknown as Sdk.Types.PageComponentProps["params"];

    if (page === undefined) throw new Error("No page of the runtime extensions");

    const { Page } = page.components;

    expect(RUNTIME_EXTENSIONS_PAGE).toBe("runtime-extensions");
    // The name of the ExtensionConfig whose details are open, empty while none is; no parameter `cluster`, since the kind
    // is of no Cluster.
    expect(page.params).toEqual({ details: "" });

    runtimeExtensionsProps.length = 0;
    render(<Page params={params} />);

    expect(runtimeExtensionsProps).toEqual([{ params, extension: renderer }]);
    expect((runtimeExtensionsProps[0] as RuntimeExtensionsModule.RuntimeExtensionsPageProps).extension).toBe(renderer);
  });

  it("register the page of the health checks, with the parameters cluster and details, given the extension from the registration (SPEC-0013, P1, P3; SPEC-0004, P6)", () => {
    const renderer = extension();
    const page = renderer.clusterPages.find(({ id }) => id === MACHINE_HEALTH_CHECKS_PAGE);
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    if (page === undefined) throw new Error("No page of the health checks");

    const { Page } = page.components;

    expect(MACHINE_HEALTH_CHECKS_PAGE).toBe("machine-health-checks");
    // The address of the Cluster whose checks alone the list shows, and that of the check whose details are open, each
    // `<namespace>/<name>`, empty while none is.
    expect(page.params).toEqual({ cluster: "", details: "" });

    machineHealthChecksProps.length = 0;
    render(<Page params={params} />);

    expect(machineHealthChecksProps).toEqual([{ params, extension: renderer }]);
    expect((machineHealthChecksProps[0] as MachineHealthChecksModule.MachineHealthChecksPageProps).extension).toBe(
      renderer,
    );
  });

  it("register the page of the drain rules, with the parameters cluster and details, given the extension from the registration (SPEC-0013, P1, P3; SPEC-0004, P6)", () => {
    const renderer = extension();
    const page = renderer.clusterPages.find(({ id }) => id === MACHINE_DRAIN_RULES_PAGE);
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    if (page === undefined) throw new Error("No page of the drain rules");

    const { Page } = page.components;

    expect(MACHINE_DRAIN_RULES_PAGE).toBe("machine-drain-rules");
    // The address of the Cluster whose rules alone the list shows, and that of the rule whose details are open, each
    // `<namespace>/<name>`, empty while none is.
    expect(page.params).toEqual({ cluster: "", details: "" });

    machineDrainRulesProps.length = 0;
    render(<Page params={params} />);

    expect(machineDrainRulesProps).toEqual([{ params, extension: renderer }]);
    expect((machineDrainRulesProps[0] as MachineDrainRulesModule.MachineDrainRulesPageProps).extension).toBe(renderer);
  });

  it("register the page of the providers, the last, with the parameter details alone, given the extension from the registration (SPEC-0016, P12)", () => {
    const renderer = extension();
    const providers = renderer.clusterPages[renderer.clusterPages.length - 1];
    const { Page } = providers.components;
    const params = { details: { get: () => "" } } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(PROVIDERS_PAGE).toBe("providers");
    expect(providers.id).toBe("providers");
    // The manifest label of the provider whose details are open, empty while none is.
    expect(providers.params).toEqual({ details: "" });

    providersProps.length = 0;
    render(<Page params={params} />);

    expect(providersProps[0]).toEqual({ params, extension: renderer });
    expect((providersProps[0] as ProvidersModule.ProvidersPageProps).extension).toBe(renderer);
  });

  it.each([
    CLUSTERS_PAGE,
    TREE_PAGE,
    OVERVIEW_PAGE,
    MACHINES_PAGE,
    MACHINE_DEPLOYMENTS_PAGE,
    MACHINE_SETS_PAGE,
    MACHINE_POOLS_PAGE,
    CONTROL_PLANES_PAGE,
    CLUSTER_CLASSES_PAGE,
    MACHINE_HEALTH_CHECKS_PAGE,
    MACHINE_DRAIN_RULES_PAGE,
    CLUSTER_RESOURCE_SETS_PAGE,
    IP_ADDRESSES_PAGE,
    PROVIDERS_PAGE,
  ])(
    "leave to the boundary of the host what the page %s throws, registered as it is, with none of the extension around it",
    (id) => {
      const page = extension().clusterPages.find((each) => each.id === id);
      const caught: unknown[] = [];

      if (page === undefined) throw new Error(`No page ${id}`);

      const { Page } = page.components;

      // A definition that the page cannot read makes it throw as it renders.
      runInAction(() => {
        host.crdStore.items = [{}];
      });
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      const { container } = render(
        <HostGuard caught={caught}>
          <Page params={{}} />
        </HostGuard>,
      );

      expect(caught).toEqual([expect.any(TypeError)]);
      expect(container.textContent).toBe("");
    },
  );

  // The tree of the entries of the sidebar, as the host makes it from the registrations: the entries whose `parentId` is
  // the id of another under it, by their order number
  // (freelens:packages/cluster-sidebar/src/sidebar-items.injectable.ts:50-112, at v2.2.0).
  type Menu = CapiRenderer["clusterPageMenus"][number];

  const menusUnder = (menus: readonly Menu[], parentId: string | undefined) =>
    menus
      .filter((menu) => menu.parentId === parentId)
      .sort((one, other) => (one.orderNumber ?? 9999) - (other.orderNumber ?? 9999));
  // A line for each entry, its title, its id, the page of its target and its order, with those under it indented.
  const linesUnder = (menus: readonly Menu[], parentId: string | undefined, indent = ""): string[] =>
    menusUnder(menus, parentId).flatMap((menu) => [
      `${indent}${menu.title}: ${menu.id}, opens ${menu.target?.pageId}, ${menu.orderNumber ?? "no order"}`,
      ...linesUnder(menus, menu.id, `${indent}  `),
    ]);

  it("register the entries of the sidebar as a tree: the root entry, Cluster API, which opens the page of the Clusters; under it the four pages of every day and three groups, Workers, Machine Rules and Platform, each with the page of its first child as its target; and the pages of each group under it, in the order of their numbers, by tens (SPEC-0006, P1; SPEC-0008, P10)", () => {
    const menus = extension().clusterPageMenus;

    expect(linesUnder(menus, undefined)).toEqual([
      "Cluster API: cluster-api, opens clusters, no order",
      "  Management Cluster: overview, opens overview, 10",
      "  Workload Clusters: clusters, opens clusters, 20",
      "  Machines: machines, opens machines, 30",
      "  Control Planes: control-planes, opens control-planes, 40",
      "  Workers: workers, opens machine-deployments, 50",
      "    Machine Deployments: machine-deployments, opens machine-deployments, 10",
      "    Machine Sets: machine-sets, opens machine-sets, 20",
      "    Machine Pools: machine-pools, opens machine-pools, 30",
      "  Machine Rules: machine-rules, opens machine-health-checks, 60",
      "    Machine Health Checks: machine-health-checks, opens machine-health-checks, 10",
      "    Machine Drain Rules: machine-drain-rules, opens machine-drain-rules, 20",
      "  Platform: platform, opens cluster-classes, 70",
      "    Cluster Classes: cluster-classes, opens cluster-classes, 10",
      "    Cluster Resource Sets: cluster-resource-sets, opens cluster-resource-sets, 20",
      "    IP Addresses: ip-addresses, opens ip-addresses, 30",
      "    Runtime Extensions: runtime-extensions, opens runtime-extensions, 40",
      "    Providers: providers, opens providers, 50",
    ]);
    // None is left out of the tree, by a parent that is not there.
    expect(menus).toHaveLength(18);
  });

  it("register one entry of the sidebar for each page, by the id of the page, but that of the tree, which is of one Cluster (SPEC-0005, P1), and no group with the id of a page (SPEC-0008, P10)", () => {
    const { clusterPages, clusterPageMenus: menus } = extension();
    const pages = clusterPages.map(({ id }) => id ?? "no id").filter((id) => id !== TREE_PAGE);
    const groups = menus.filter(({ id }) => menusUnder(menus, id).length > 0).map(({ id }) => id);
    const leaves = menus.filter(({ id }) => !groups.includes(id));

    expect(leaves.map(({ id }) => id).sort()).toEqual([...pages].sort());
    for (const leaf of leaves) expect(leaf.target?.pageId, leaf.id).toBe(leaf.id);
    expect(groups).toEqual(["workers", "machine-rules", "platform", ROOT_MENU]);
    for (const group of groups) expect(pages, group).not.toContain(group);
  });

  it("give the host, for every page of the sidebar, a first entry that stands under another, that of the Clusters too, which the root entry also opens, since it draws its strip of tabs over such a page alone (SPEC-0008, P10)", () => {
    const menus = extension().clusterPageMenus;
    // The entries of the strip over a page, as the host finds them when it registers the page
    // (freelens:packages/core/src/renderer/routes/extension-route-registrator.injectable.tsx:91-106, at v2.2.0).
    const siblingsOver = (page: string | undefined) => {
      const first = menus.find((menu) => menu.target?.pageId === page);

      return first?.parentId === undefined ? [] : menusUnder(menus, first.parentId);
    };

    for (const { id, target } of menus) expect(siblingsOver(target?.pageId).length, id).toBeGreaterThan(1);
  });

  it("give the root entry alone an icon, and hide no entry (SPEC-0004, P4; SPEC-0008, P10)", () => {
    const menus = extension().clusterPageMenus;
    const [root] = menusUnder(menus, undefined);
    const others = menus.filter((menu) => menu !== root);

    expect(root.id).toBe(ROOT_MENU);
    expect(root.components.Icon).toBeTypeOf("function");
    expect(root.visible).toBeUndefined();
    for (const { id, components, visible } of others) {
      expect(components.Icon, id).toBeUndefined();
      expect(visible, id).toBeUndefined();
    }
  });

  it("title the entry of each page as its page is titled, by the title of its kind, or by that of the overview and of the providers (SPEC-0008, P10)", () => {
    const titles = new Map(
      SIDEBAR_ENTRIES.flatMap(
        ({ id, title, pages }) =>
          (pages ? pages.map((page) => [page.id, page.title]) : [[id, title]]) as [string, string][],
      ),
    );

    expect(Object.fromEntries(titles)).toEqual({
      [OVERVIEW_PAGE]: OVERVIEW_TITLE,
      [CLUSTERS_PAGE]: Cluster.crd.title,
      [MACHINES_PAGE]: Machine.crd.title,
      [CONTROL_PLANES_PAGE]: KubeadmControlPlane.crd.title,
      [MACHINE_DEPLOYMENTS_PAGE]: MachineDeployment.crd.title,
      [MACHINE_SETS_PAGE]: MachineSet.crd.title,
      [MACHINE_POOLS_PAGE]: MachinePool.crd.title,
      [MACHINE_HEALTH_CHECKS_PAGE]: MachineHealthCheck.crd.title,
      [MACHINE_DRAIN_RULES_PAGE]: MachineDrainRule.crd.title,
      [CLUSTER_CLASSES_PAGE]: ClusterClass.crd.title,
      [CLUSTER_RESOURCE_SETS_PAGE]: ClusterResourceSet.crd.title,
      [IP_ADDRESSES_PAGE]: IPAddressClaim.crd.title,
      [RUNTIME_EXTENSIONS_PAGE]: ExtensionConfig.crd.title,
      [PROVIDERS_PAGE]: PROVIDERS_TITLE,
    });
  });

  it("give the sessions the root entry to wait for in the sidebar of a frame before they open a page, by the id that the host gives it, and no entry before another address", () => {
    const renderer = extension();
    const [root] = menusUnder(renderer.clusterPageMenus, undefined);
    const { name } = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as { name: string };
    // The id of the root entry of an extension in the sidebar of a frame, as the host makes it from the name of its
    // package and the id of the entry (freelens:packages/core/src/extensions/lens-extension.ts:128-142;
    // freelens:packages/core/src/renderer/components/layout/extension-sidebar-item-registrator.injectable.tsx:57-59,
    // at v2.2.0).
    const shown = `sidebar-item-${name.replace("@", "").replace("/", "--")}-${root.id}`;
    const pages = [
      CLUSTERS_PAGE,
      TREE_PAGE,
      OVERVIEW_PAGE,
      MACHINES_PAGE,
      MACHINE_DEPLOYMENTS_PAGE,
      MACHINE_SETS_PAGE,
      MACHINE_POOLS_PAGE,
      CONTROL_PLANES_PAGE,
      CLUSTER_CLASSES_PAGE,
      MACHINE_HEALTH_CHECKS_PAGE,
      MACHINE_DRAIN_RULES_PAGE,
      CLUSTER_RESOURCE_SETS_PAGE,
      IP_ADDRESSES_PAGE,
      RUNTIME_EXTENSIONS_PAGE,
      PROVIDERS_PAGE,
    ];

    expect(extensionName).toBe(name);
    // Every page that the extension registers is one of these, so that a page to come cannot be left out here.
    expect(renderer.clusterPages.map(({ id }) => id)).toEqual(pages);
    for (const id of pages) {
      expect(entryBeforeOpening(extensionPageAddress(id))).toBe(shown);
      expect(entryBeforeOpening(`${extensionPageAddress(id)}?cluster=a%2Fb&details=c`)).toBe(shown);
    }
    expect(entryBeforeOpening("/crd/cluster.x-k8s.io/clusters")).toBeUndefined();
    expect(entryBeforeOpening("/overview")).toBeUndefined();
    expect(entryBeforeOpening(extensionPageAddress("clusters", "@freelensapp/other-extension"))).toBeUndefined();
  });

  it("list in customResources the models of Cluster, of Machine, of MachineDeployment, of MachineSet, of MachinePool, of KubeadmControlPlane, of ClusterClass, of MachineHealthCheck, of MachineDrainRule, of ClusterResourceSet, of IPAddressClaim and of ExtensionConfig, the kinds with a page, and no model of the context, nor of the KubeadmControlPlaneTemplates, of the ClusterResourceSetBindings and of the IPAddresses, which no page lists (SPEC-0001, A7; SPEC-0008; SPEC-0009; SPEC-0010; SPEC-0011, P13; SPEC-0012; SPEC-0013, P13; SPEC-0014, P1; SPEC-0015, P1)", () => {
    expect(extension().customResources).toEqual([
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
    ]);
  });

  it("leave every kind of the operator and the Provider of clusterctl out of customResources, in the tree of the host, and give none a panel, since the page of the providers lists providers and not their objects (SPEC-0016, P12)", () => {
    const renderer = extension();
    const kinds: readonly string[] = [...OPERATOR_MODELS, ClusterctlProvider].map((model) => model.kind);

    expect(kinds).toHaveLength(8);
    expect(renderer.customResources.map((model) => model.kind).filter((kind) => kinds.includes(kind ?? ""))).toEqual(
      [],
    );
    expect(renderer.kubeObjectDetailItems.map((item) => item.kind).filter((kind) => kinds.includes(kind))).toEqual([]);
  });

  it("register the details of Cluster, of Machine, of MachineDeployment, of MachineSet, of MachinePool, of KubeadmControlPlane, of ClusterClass, of MachineHealthCheck, of MachineDrainRule, of ClusterResourceSet, of IPAddressClaim, of IPAddress and of ExtensionConfig at v1beta2 alone, each at priority 250, and no menu item (SPEC-0004, P16; SPEC-0008, The details; SPEC-0009, P7; SPEC-0010, P1; SPEC-0011, P13, P15; SPEC-0012, The details of a ClusterClass; SPEC-0013, P6, P10; SPEC-0014, P4; SPEC-0015, P7)", () => {
    const renderer = extension();
    const [
      details,
      machine,
      deployment,
      set,
      pool,
      controlPlane,
      clusterClass,
      healthCheck,
      drainRule,
      resourceSet,
      claim,
      address,
      runtimeExtension,
      node,
      ...others
    ] = renderer.kubeObjectDetailItems;

    expect(others).toEqual([]);
    expect(details).toMatchObject({ kind: "Cluster", apiVersions: ["cluster.x-k8s.io/v1beta2"], priority: 250 });
    // The host orders the items of its details by 300 less the priority: 50, after its metadata, at 0, and before its
    // custom resource section, at 100, and its events, last (P16).
    expect(300 - (details.priority ?? 50)).toBe(50);
    // The panel of the Machines, the same way (SPEC-0008, "The details"; SPEC-0004, S5).
    expect(machine).toMatchObject({ kind: "Machine", apiVersions: ["cluster.x-k8s.io/v1beta2"], priority: 250 });
    expect(300 - (machine.priority ?? 50)).toBe(50);
    // That of the MachineDeployments (SPEC-0009, "The details", P7).
    expect(deployment).toMatchObject({
      kind: "MachineDeployment",
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      priority: 250,
    });
    expect(300 - (deployment.priority ?? 50)).toBe(50);
    // That of the MachineSets, the same way.
    expect(set).toMatchObject({ kind: "MachineSet", apiVersions: ["cluster.x-k8s.io/v1beta2"], priority: 250 });
    expect(300 - (set.priority ?? 50)).toBe(50);
    // And that of the MachinePools (SPEC-0010, "The details", P1).
    expect(pool).toMatchObject({ kind: "MachinePool", apiVersions: ["cluster.x-k8s.io/v1beta2"], priority: 250 });
    expect(300 - (pool.priority ?? 50)).toBe(50);
    // That of the KubeadmControlPlanes (SPEC-0011, P15).
    expect(controlPlane).toMatchObject({
      kind: "KubeadmControlPlane",
      apiVersions: ["controlplane.cluster.x-k8s.io/v1beta2"],
      priority: 250,
    });
    expect(300 - (controlPlane.priority ?? 50)).toBe(50);
    // And that of the ClusterClasses (SPEC-0012, "The details of a ClusterClass").
    expect(clusterClass).toMatchObject({
      kind: "ClusterClass",
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      priority: 250,
    });
    expect(300 - (clusterClass.priority ?? 50)).toBe(50);
    // And that of the MachineHealthChecks (SPEC-0013, P6).
    expect(healthCheck).toMatchObject({
      kind: "MachineHealthCheck",
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      priority: 250,
    });
    expect(300 - (healthCheck.priority ?? 50)).toBe(50);
    // And that of the MachineDrainRules (SPEC-0013, P10).
    expect(drainRule).toMatchObject({
      kind: "MachineDrainRule",
      apiVersions: ["cluster.x-k8s.io/v1beta2"],
      priority: 250,
    });
    expect(300 - (drainRule.priority ?? 50)).toBe(50);
    // That of the ClusterResourceSets (SPEC-0014, P4).
    expect(resourceSet).toMatchObject({
      kind: "ClusterResourceSet",
      apiVersions: ["addons.cluster.x-k8s.io/v1beta2"],
      priority: 250,
    });
    expect(300 - (resourceSet.priority ?? 50)).toBe(50);
    // And those of the IPAddressClaims and of the IPAddresses (SPEC-0015, P7).
    for (const [item, kind] of [
      [claim, "IPAddressClaim"],
      [address, "IPAddress"],
    ] as const) {
      expect(item).toMatchObject({ kind, apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"], priority: 250 });
      expect(300 - (item.priority ?? 50)).toBe(50);
    }
    // And that of the ExtensionConfigs (SPEC-0015, P11).
    expect(runtimeExtension).toMatchObject({
      kind: "ExtensionConfig",
      apiVersions: ["runtime.cluster.x-k8s.io/v1beta2"],
      priority: 250,
    });
    expect(300 - (runtimeExtension.priority ?? 50)).toBe(50);
    // And the section on a Node of the host, a kind that is not of Cluster API (SPEC-0023, P2).
    expect(node).toMatchObject({ kind: "Node", apiVersions: ["v1"], priority: 250 });
    expect(300 - (node.priority ?? 50)).toBe(50);
    // In the order of their entries of the sidebar, the address after the claim, with which it shares a page. None of the
    // ClusterResourceSetBindings (SPEC-0014, P1) and none of the KubeadmControlPlaneTemplates, which have no entry of the
    // sidebar and no model either (SPEC-0011, P13).
    expect(renderer.kubeObjectDetailItems.map((item) => item.kind)).toEqual([
      "Cluster",
      "Machine",
      "MachineDeployment",
      "MachineSet",
      "MachinePool",
      "KubeadmControlPlane",
      "ClusterClass",
      "MachineHealthCheck",
      "MachineDrainRule",
      "ClusterResourceSet",
      "IPAddressClaim",
      "IPAddress",
      "ExtensionConfig",
      "Node",
    ]);
    expect(renderer.kubeObjectMenuItems).toEqual([]);
  });

  it.each([
    "Cluster",
    "Machine",
    "MachineDeployment",
    "MachineSet",
    "MachinePool",
    "KubeadmControlPlane",
    "ClusterClass",
    "MachineHealthCheck",
    "MachineDrainRule",
    "IPAddressClaim",
    "IPAddress",
    "ExtensionConfig",
  ])(
    "leave to the boundary of the host what the panel of a %s throws, registered as it is, with none of the extension around it",
    (kind) => {
      const item = extension().kubeObjectDetailItems.find((each) => each.kind === kind);
      const caught: unknown[] = [];
      const unread = () => {
        throw new TypeError("no namespace");
      };
      // An object whose namespace cannot be read makes the panel throw as it renders, and so does one whose name cannot
      // be for a kind that has no namespace.
      const object = {
        getNs: unread,
        getName: kind === "ExtensionConfig" ? unread : () => "an-object",
      } as unknown as Renderer.K8sApi.KubeObject;

      if (item === undefined) throw new Error(`No panel of ${kind}`);

      const { Details } = item.components;

      vi.spyOn(console, "error").mockImplementation(() => undefined);

      const { container } = render(
        <HostGuard caught={caught}>
          <Details object={object} />
        </HostGuard>,
      );

      expect(caught).toEqual([new TypeError("no namespace")]);
      expect(container.textContent).toBe("");
    },
  );

  it("give the panel of the MachineDeployments the object of the host and the ways to the other views, a MachineSet at its details on the page of the MachineSets and the Machines of an owner among them (SPEC-0009, P7, P9, P10, P11, P12)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "MachineDeployment");
    const rolling = "freelens-capi-rolling-out";
    const object = { getNs: () => rolling, getName: () => `${rolling}-md-0` } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of MachineDeployment");

    const { Details } = item.components;

    machineDeploymentPanelProps.length = 0;
    render(<Details object={object} />);

    const given = machineDeploymentPanelProps[0] as MachineDeploymentDetailsModule.MachineDeploymentPanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openCluster(rolling, rolling);
    given.openMachineSet(rolling, `${rolling}-md-0-abc`);
    given.openMachine(rolling, `${rolling}-md-0-abc-xyz`);
    given.openOwnedMachines({
      group: "cluster.x-k8s.io",
      kind: "MachineDeployment",
      namespace: rolling,
      name: `${rolling}-md-0`,
    });
    given.openTree(rolling, rolling, "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/template");
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { details: `${rolling}/${rolling}` }],
      [MACHINE_SETS_PAGE, { details: `${rolling}/${rolling}-md-0-abc` }],
      [MACHINES_PAGE, { details: `${rolling}/${rolling}-md-0-abc-xyz` }],
      [MACHINES_PAGE, { owner: `cluster.x-k8s.io/MachineDeployment/${rolling}/${rolling}-md-0` }],
      [
        TREE_PAGE,
        { cluster: `${rolling}/${rolling}`, details: "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/template" },
      ],
    ]);
  });

  it("give the panel of the MachineSets the object of the host and the ways to the other views, the MachineDeployment that controls it at its details on the page of the MachineDeployments and the Machines of an owner among them (SPEC-0009, P7, P10, P11, P12)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "MachineSet");
    const rolling = "freelens-capi-rolling-out";
    const object = {
      getNs: () => rolling,
      getName: () => `${rolling}-md-0-abc`,
    } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of MachineSet");

    const { Details } = item.components;

    machineSetPanelProps.length = 0;
    render(<Details object={object} />);

    const given = machineSetPanelProps[0] as MachineSetDetailsModule.MachineSetPanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openCluster(rolling, rolling);
    given.openMachineDeployment(rolling, `${rolling}-md-0`);
    given.openOwnedMachines({
      group: "cluster.x-k8s.io",
      kind: "MachineSet",
      namespace: rolling,
      name: `${rolling}-md-0-abc`,
    });
    given.openTree(rolling, rolling, "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/template");
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { details: `${rolling}/${rolling}` }],
      [MACHINE_DEPLOYMENTS_PAGE, { details: `${rolling}/${rolling}-md-0` }],
      [MACHINES_PAGE, { owner: `cluster.x-k8s.io/MachineSet/${rolling}/${rolling}-md-0-abc` }],
      [
        TREE_PAGE,
        { cluster: `${rolling}/${rolling}`, details: "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/template" },
      ],
    ]);
  });

  it("give the panel of the ClusterResourceSets the object of the host and the ways to the other views (SPEC-0014, P4)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "ClusterResourceSet");
    const states = "freelens-capi-add-on-states";
    const object = { getNs: () => states, getName: () => "complete" } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of ClusterResourceSet");

    const { Details } = item.components;

    clusterResourceSetPanelProps.length = 0;
    render(<Details object={object} />);

    const given = clusterResourceSetPanelProps[0] as ClusterResourceSetDetailsModule.ClusterResourceSetPanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openCluster(states, "add-on-a");
    given.openTree(states, "add-on-a", "addons.cluster.x-k8s.io/ClusterResourceSet/complete");
    given.openList(CLUSTER_RESOURCE_SETS_PAGE, states, "add-on-a");
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { details: `${states}/add-on-a` }],
      [TREE_PAGE, { cluster: `${states}/add-on-a`, details: "addons.cluster.x-k8s.io/ClusterResourceSet/complete" }],
      [CLUSTER_RESOURCE_SETS_PAGE, { cluster: `${states}/add-on-a` }],
    ]);
  });

  it("give the panel of the MachineHealthChecks the object of the host and the ways to the other views, the page of the Machines under the filter by the check, alone, and the details of another check among them (SPEC-0013, P6, P8, P12)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "MachineHealthCheck");
    const states = "freelens-capi-health-check-states";
    const object = { getNs: () => states, getName: () => "at-the-bound" } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of MachineHealthCheck");

    const { Details } = item.components;

    machineHealthCheckPanelProps.length = 0;
    render(<Details object={object} />);

    const given = machineHealthCheckPanelProps[0] as MachineHealthCheckDetailsModule.MachineHealthCheckPanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openCluster(states, states);
    given.openMachine(states, "a-machine");
    given.openMachineHealthCheck(states, "external");
    given.openHealthCheckMachines(states, "at-the-bound");
    given.openList(MACHINE_HEALTH_CHECKS_PAGE, states, states);
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { details: `${states}/${states}` }],
      [MACHINES_PAGE, { details: `${states}/a-machine` }],
      [MACHINE_HEALTH_CHECKS_PAGE, { details: `${states}/external` }],
      [MACHINES_PAGE, { "health-check": `${states}/at-the-bound` }],
      [MACHINE_HEALTH_CHECKS_PAGE, { cluster: `${states}/${states}` }],
    ]);
  });

  it("give the panel of the MachineDrainRules the object of the host and the ways to the other views, the page of the Machines under the filter by the rule, alone, and the details of another rule among them (SPEC-0013, P8, P10, P12)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "MachineDrainRule");
    const states = "freelens-capi-health-check-states";
    const object = { getNs: () => states, getName: () => "30-wait-jobs" } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of MachineDrainRule");

    const { Details } = item.components;

    machineDrainRulePanelProps.length = 0;
    render(<Details object={object} />);

    const given = machineDrainRulePanelProps[0] as MachineDrainRuleDetailsModule.MachineDrainRulePanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openCluster(states, states);
    given.openMachineDrainRule(states, "10-logging-first");
    given.openDrainRuleMachines(states, "30-wait-jobs");
    given.openList(MACHINE_DRAIN_RULES_PAGE, states, states);
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { details: `${states}/${states}` }],
      [MACHINE_DRAIN_RULES_PAGE, { details: `${states}/10-logging-first` }],
      [MACHINES_PAGE, { "drain-rule": `${states}/30-wait-jobs` }],
      [MACHINE_DRAIN_RULES_PAGE, { cluster: `${states}/${states}` }],
    ]);
  });

  it("give the panel of the MachinePools the object of the host and the ways to the other views, each to its page with the one parameter that it sets (SPEC-0010, P1, P3, P9, P14)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "MachinePool");
    const pool = "freelens-capi-machine-pools";
    const object = { getNs: () => pool, getName: () => `${pool}-mp-0` } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of MachinePool");

    const { Details } = item.components;

    machinePoolPanelProps.length = 0;
    render(<Details object={object} />);

    const given = machinePoolPanelProps[0] as MachinePoolDetailsModule.MachinePoolPanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openCluster(pool, pool);
    given.openMachine(pool, `${pool}-mp-0-xyz`);
    given.openMachinePool(pool, `${pool}-mp-0`);
    given.openMachineDeployment(pool, `${pool}-md-0`);
    given.openList(MACHINE_POOLS_PAGE, pool, pool);
    given.openOwnedMachines({ group: "cluster.x-k8s.io", kind: "MachinePool", namespace: pool, name: `${pool}-mp-0` });
    given.openClustersOfClass(pool, "quick-start");
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { details: `${pool}/${pool}` }],
      [MACHINES_PAGE, { details: `${pool}/${pool}-mp-0-xyz` }],
      [MACHINE_POOLS_PAGE, { details: `${pool}/${pool}-mp-0` }],
      [MACHINE_DEPLOYMENTS_PAGE, { details: `${pool}/${pool}-md-0` }],
      [MACHINE_POOLS_PAGE, { cluster: `${pool}/${pool}` }],
      [MACHINES_PAGE, { owner: `cluster.x-k8s.io/MachinePool/${pool}/${pool}-mp-0` }],
      [CLUSTERS_PAGE, { class: `${pool}/quick-start` }],
    ]);
  });

  it("give the panel of the KubeadmControlPlanes the object of the host and the ways to the other views, the page of the Machines under the filter by the control plane that owns them and the details of the template that it was made from among them (SPEC-0011, P2, P10, P11, P13, P15)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "KubeadmControlPlane");
    const namespace = "freelens-capi-control-plane-remediating";
    const name = `${namespace}-r8m2q`;
    const object = { getNs: () => namespace, getName: () => name } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of KubeadmControlPlane");

    const { Details } = item.components;

    controlPlanePanelProps.length = 0;
    render(<Details object={object} />);

    const given = controlPlanePanelProps[0] as ControlPlaneDetailsModule.ControlPlanePanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openCluster(namespace, namespace);
    given.openMachine(namespace, `${name}-c4w7d`);
    given.openOwnedMachines({
      group: "controlplane.cluster.x-k8s.io",
      kind: "KubeadmControlPlane",
      namespace,
      name,
    });
    // The template that it was made from (P13).
    given.openControlPlane({
      group: "controlplane.cluster.x-k8s.io",
      kind: "KubeadmControlPlaneTemplate",
      namespace,
      name: "quick-start-control-plane",
    });
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { details: `${namespace}/${namespace}` }],
      [MACHINES_PAGE, { details: `${namespace}/${name}-c4w7d` }],
      [MACHINES_PAGE, { owner: `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${namespace}/${name}` }],
      [
        CONTROL_PLANES_PAGE,
        { details: `controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate/${namespace}/quick-start-control-plane` },
      ],
    ]);
  });

  it("give the panel of the ClusterClasses the object of the host and the ways to the page of the Clusters, with the filter by the class or at the details of a Cluster, to the page of the ClusterClasses, and to a KubeadmControlPlaneTemplate on the page of the control planes, each with the one parameter that it sets (SPEC-0012, P4, P8, P9, P14)", () => {
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "ClusterClass");
    const namespace = "freelens-capi-healthy";
    const object = { getNs: () => namespace, getName: () => "quick-start" } as unknown as Renderer.K8sApi.KubeObject;

    if (item === undefined) throw new Error("No panel of ClusterClass");

    const { Details } = item.components;

    clusterClassPanelProps.length = 0;
    render(<Details object={object} />);

    const given = clusterClassPanelProps[0] as ClusterClassDetailsModule.ClusterClassPanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openClustersOfClass(namespace, "quick-start");
    given.openCluster(namespace, namespace);
    given.openClusterClass(namespace, "quick-start");
    given.openControlPlane({
      group: "controlplane.cluster.x-k8s.io",
      kind: "KubeadmControlPlaneTemplate",
      namespace,
      name: "quick-start-control-plane",
    });
    expect(host.navigateExtension.mock.calls).toEqual([
      [CLUSTERS_PAGE, { class: `${namespace}/quick-start` }],
      [CLUSTERS_PAGE, { details: `${namespace}/${namespace}` }],
      [CLUSTER_CLASSES_PAGE, { details: `${namespace}/quick-start` }],
      [
        CONTROL_PLANES_PAGE,
        {
          details: `controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate/${namespace}/quick-start-control-plane`,
        },
      ],
    ]);
  });

  it("give the panels of the IPAddressClaims and of the IPAddresses the object of the host and the ways to the other views, a claim and an address each at its details on the page of the IP addresses, with the one parameter that it sets (SPEC-0015, P7, P13)", () => {
    const namespace = "freelens-capi-ip-addresses";
    const object = { getNs: () => namespace, getName: () => "fulfilled" } as unknown as Renderer.K8sApi.KubeObject;

    for (const [kind, props] of [
      ["IPAddressClaim", ipAddressClaimPanelProps],
      ["IPAddress", ipAddressPanelProps],
    ] as const) {
      const item = extension().kubeObjectDetailItems.find((each) => each.kind === kind);

      if (item === undefined) throw new Error(`No panel of ${kind}`);

      const { Details } = item.components;

      props.length = 0;
      render(<Details object={object} />);

      const given = props[0] as IPAddressDetailsModule.IPAddressClaimPanelProps;

      expect(given.object, kind).toBe(object);
      host.navigateExtension.mockClear();
      given.openIPAddress(namespace, "fulfilled");
      given.openIPAddressClaim(namespace, "fulfilled");
      given.openMachine(namespace, "a-machine");
      given.openCluster(namespace, namespace);
      expect(host.navigateExtension.mock.calls, kind).toEqual([
        [IP_ADDRESSES_PAGE, { details: `address/${namespace}/fulfilled` }],
        [IP_ADDRESSES_PAGE, { details: `${namespace}/fulfilled` }],
        [MACHINES_PAGE, { details: `${namespace}/a-machine` }],
        [CLUSTERS_PAGE, { details: `${namespace}/${namespace}` }],
      ]);
    }
  });

  it("give the panel of the ExtensionConfigs the object of the host and the ways to the other views, an ExtensionConfig at its details on its page, by its name alone, and a ClusterClass at its own (SPEC-0015, P11, P13)", () => {
    const object = { getName: () => "discovered" } as unknown as Renderer.K8sApi.KubeObject;
    const item = extension().kubeObjectDetailItems.find((each) => each.kind === "ExtensionConfig");

    if (item === undefined) throw new Error("No panel of ExtensionConfig");

    const { Details } = item.components;

    extensionConfigPanelProps.length = 0;
    render(<Details object={object} />);

    const given = extensionConfigPanelProps[0] as ExtensionConfigDetailsModule.ExtensionConfigPanelProps;

    expect(given.object).toBe(object);
    host.navigateExtension.mockClear();
    given.openExtensionConfig("discovered");
    given.openClusterClass("team-a", "a-class");
    expect(host.navigateExtension.mock.calls).toEqual([
      [RUNTIME_EXTENSIONS_PAGE, { details: "discovered" }],
      [CLUSTER_CLASSES_PAGE, { details: "team-a/a-class" }],
    ]);
  });

  it("open the details of another Cluster from the panel through the parameter of the page (P6)", () => {
    viewDoors(extension()).openCluster("freelens-capi-healthy", "freelens-capi-healthy");

    expect(host.navigateExtension).toHaveBeenCalledWith(CLUSTERS_PAGE, {
      details: "freelens-capi-healthy/freelens-capi-healthy",
    });
  });

  it("open the details of a Machine on the page of the Machines through its parameter (SPEC-0008; SPEC-0004, P6)", () => {
    viewDoors(extension()).openMachine("freelens-capi-healthy", "freelens-capi-healthy-d2lgq-zqlcx");

    expect(host.navigateExtension).toHaveBeenCalledWith(MACHINES_PAGE, {
      details: "freelens-capi-healthy/freelens-capi-healthy-d2lgq-zqlcx",
    });
  });

  it("open the details of a MachineDeployment on the page of the MachineDeployments through its parameter details alone (SPEC-0009, P4, P11)", () => {
    host.navigateExtension.mockClear();
    viewDoors(extension()).openMachineDeployment("a-namespace", "a-deployment");

    expect(host.navigateExtension.mock.calls).toEqual([
      [MACHINE_DEPLOYMENTS_PAGE, { details: "a-namespace/a-deployment" }],
    ]);
  });

  it("open the page of the Machines with the filter by a Cluster through its parameter cluster, and no parameter details (SPEC-0008, P2)", () => {
    host.navigateExtension.mockClear();
    viewDoors(extension()).openList(MACHINES_PAGE, "freelens-capi-healthy", "freelens-capi-healthy");

    // The parameter of the filter alone: no parameter with an empty value, which the history of the host would add
    // once more (SPEC-0006, P2).
    expect(host.navigateExtension.mock.calls).toEqual([
      [MACHINES_PAGE, { cluster: "freelens-capi-healthy/freelens-capi-healthy" }],
    ]);
  });

  it("open the page of another kind with the filter by a Cluster through its parameter cluster, and no parameter details (SPEC-0009, P5)", () => {
    // Two names, where every set of the fixtures has one for the namespace and the Cluster: each keeps its place.
    host.navigateExtension.mockClear();
    viewDoors(extension()).openList(MACHINE_DEPLOYMENTS_PAGE, "a-namespace", "a-cluster");

    expect(host.navigateExtension.mock.calls).toEqual([
      [MACHINE_DEPLOYMENTS_PAGE, { cluster: "a-namespace/a-cluster" }],
    ]);
  });

  it("open the tree of a Cluster from the panel through the parameters of the page of the tree (SPEC-0005, P3, P5)", () => {
    const { openTree } = viewDoors(extension());

    openTree("freelens-capi-healthy", "freelens-capi-healthy");
    openTree(
      "freelens-capi-healthy",
      "freelens-capi-healthy",
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
    );

    expect(host.navigateExtension.mock.calls).toStrictEqual([
      [TREE_PAGE, { cluster: "freelens-capi-healthy/freelens-capi-healthy" }],
      [
        TREE_PAGE,
        {
          cluster: "freelens-capi-healthy/freelens-capi-healthy",
          details: "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
        },
      ],
    ]);
  });

  it("open the details of a provider on the page of the providers through its parameter details alone, and the page of a kind with no parameter (SPEC-0016, P14)", () => {
    host.navigateExtension.mockClear();
    viewDoors(extension()).openProvider("control-plane-kubeadm");
    viewDoors(extension()).openPage("machine-sets");

    expect(host.navigateExtension.mock.calls).toEqual([
      [PROVIDERS_PAGE, { details: "control-plane-kubeadm" }],
      // No parameters given: the host builds the address of the page alone.
      [MACHINE_SETS_PAGE, undefined],
    ]);
  });

  it("have a page registered for every kind that the details of a provider link, and a link for every kind of customResources (SPEC-0016, P14)", () => {
    const renderer = extension();
    const pages = renderer.clusterPages.map((page) => page.id);

    for (const [kind, page] of Object.entries(KIND_PAGES)) expect(pages, kind).toContain(page);
    expect(
      renderer.customResources
        .filter((model) => kindPageOf((model.apiBase ?? "").split("/")[2], model.kind ?? "") === undefined)
        .map((model) => model.kind),
    ).toEqual([]);
  });

  // The history of the host adds an address that holds an empty parameter once more without it, so a way to the tree
  // that gave an empty `details` took two Backs to come back, where one is the way back of a page (SPEC-0005, "Notes and
  // deviations").
  it("open the tree of a Cluster at its root with one entry of the history of the frame, so that one Back comes back (SPEC-0005, P3)", () => {
    const { openTree } = viewDoors(extension());

    openTree("freelens-capi-healthy", "freelens-capi-healthy");
    openTree(
      "freelens-capi-healthy",
      "freelens-capi-healthy",
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
    );

    expect(host.history).toEqual([
      `/${TREE_PAGE}?cluster=freelens-capi-healthy%2Ffreelens-capi-healthy`,
      `/${TREE_PAGE}?cluster=freelens-capi-healthy%2Ffreelens-capi-healthy&details=controlplane.cluster.x-k8s.io%2FKubeadmControlPlane%2Ffreelens-capi-healthy-d2lgq`,
    ]);
  });

  it("register no API, at v1beta1 or at any other version", () => {
    extension();

    expect(host.builtApis).toEqual([]);
    expect(host.apis.size).toBe(0);
  });
});

// U4 of SPEC-0022: what starts and stops with the extension, in the root window and in the frame of a cluster.
describe("the extension as it starts and stops (SPEC-0022, P8, P12, P13)", () => {
  type Started = { onActivate(): void; onDeactivate(): void };
  const started = () => {
    const renderer = extension() as unknown as Started;

    renderer.onActivate();
    return renderer;
  };
  const listeners = () => Common.Catalog.kubernetesClusterCategory.listenerCount("contextMenuOpen");

  afterEach(() => {
    vi.unstubAllGlobals();
    MainChannel.resetInstance();
  });

  // The root window has an active cluster while it shows one, so that is no sign of a frame.
  it.each([undefined, { id: "frame-cluster", name: "management" }])(
    "adds the menu of the catalog and asks which clusters main dropped in the root window, with the active cluster %o",
    async (active) => {
      host.activeCluster = active;
      host.invoke.mockResolvedValue({ state: "dropped", copies: [{ name: "md", was: "entry" }] });

      const renderer = started();

      expect(listeners()).toBe(1);
      expect(host.invoke.mock.calls).toEqual([["kubeconfig", { verb: "kubeconfig", act: "dropped" }]]);
      await vi.waitFor(() => expect(host.notifications).toHaveLength(1));

      renderer.onDeactivate();
      expect(listeners()).toBe(0);
    },
  );

  it("has the channel to main alone in the frame of a cluster", () => {
    vi.stubGlobal("parent", {});

    const renderer = started();

    expect(MainChannel.getInstance()).toBeInstanceOf(MainChannel);
    expect(listeners()).toBe(0);
    expect(host.invoke).not.toHaveBeenCalled();
    renderer.onDeactivate();
  });
});

// The cases of SPEC-0007, "Tests", "Unit", `index.test.tsx` (P5): the registrations against the catalog of the walk.
// The fields are read from the extension that the case builds, every array that it holds, and not from a list.
function fieldsOf(renderer: Renderer.LensExtension): Record<string, unknown[]> {
  return Object.fromEntries(Object.entries(renderer).filter(([, value]) => Array.isArray(value))) as Record<
    string,
    unknown[]
  >;
}

describe("the registrations against the catalog of the walk (SPEC-0007, P5)", () => {
  it("read the twenty fields of the registrations of a renderer extension of 2.2.0 from the extension (H6)", () => {
    expect(Object.keys(fieldsOf(extension())).sort()).toEqual(
      [
        "additionalCategoryColumns",
        "appPreferenceTabs",
        "appPreferences",
        "catalogEntityDetailItems",
        "clusterFrameComponents",
        "clusterPageMenus",
        "clusterPages",
        "commands",
        "customCategoryViews",
        "customResourceColumns",
        "customResources",
        "entitySettings",
        "globalPages",
        "kubeObjectDetailItems",
        "kubeObjectHandlers",
        "kubeObjectMenuItems",
        "kubeWorkloadsOverviewItems",
        "statusBarItems",
        "topBarItems",
        "welcomeMenus",
      ].sort(),
    );
  });

  it("mount the one confirmation of the actions in the frame of a cluster, outside its pages, always (SPEC-0018, H7)", () => {
    const { clusterFrameComponents } = extension();

    expect(clusterFrameComponents.map(({ id, Component }) => ({ id, Component }))).toEqual([
      { id: "capi-action-dialog", Component: ActionDialog },
      { id: "capi-visit-arrival", Component: expect.any(Function) },
    ]);
    expect(clusterFrameComponents[0].shouldRender.get()).toBe(true);
  });

  it("mount there what receives a visit, always, on the channel that starts with the extension, and with its own doors (SPEC-0023, Going there)", async ({
    onTestFinished,
  }) => {
    const renderer = extension();
    const arrival = renderer.clusterFrameComponents[1];
    const target = { kind: "Machine", namespace: "default", name: "md-0-abc" };
    const taken = [{ visit: { cluster: "frame-cluster", target }, late: false }];
    const navigate = vi.fn();

    // The frame of a cluster has a parent.
    vi.stubGlobal("parent", {});
    onTestFinished(() => void vi.unstubAllGlobals());
    renderer.navigate = navigate;
    (renderer as unknown as { onActivate(): void }).onActivate();
    globalThis.history.replaceState(undefined, "", "/overview");
    host.ipc.handlers.set("take", () => taken.pop());
    expect(arrival.shouldRender.get()).toBe(true);
    const { container } = render(<arrival.Component />);

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledTimes(1));
    expect(navigate).toHaveBeenCalledWith("machines", { details: "default/md-0-abc" });
    expect(host.ipc.sent).toEqual([{ way: "invoke", channel: "take", args: ["frame-cluster"] }]);
    expect(container.innerHTML).toBe("");
  });

  it("draw the section on a Node of a Cluster, whose name of the Machine opens it through the doors of the extension (SPEC-0023, P2)", async () => {
    const renderer = extension();
    const item = renderer.kubeObjectDetailItems.find(({ kind }) => kind === "Node");
    const Details = item?.components.Details as ComponentType<{ object: unknown }>;
    const navigate = vi.fn();
    const providerID = "docker:////worker-0";
    const nodeInfo = { machineID: "machine-id", systemUUID: "system-uuid" };
    const annotations = {
      "cluster.x-k8s.io/cluster-name": "md",
      "cluster.x-k8s.io/cluster-namespace": "default",
      "cluster.x-k8s.io/machine": "md-0-abc",
    };

    renderer.navigate = navigate;
    host.setClusters([{ id: "frame-cluster", name: "here", status: "connected", labels: {} }]);
    host.getResource.mockResolvedValue({
      metadata: { namespace: "default", name: "md-0-abc", uid: "uid-machine" },
      spec: { clusterName: "md", providerID },
      status: { nodeRef: { name: "worker-0" }, nodeInfo },
    });
    render(
      <Details
        object={{
          metadata: { name: "worker-0", uid: "uid-node", annotations },
          spec: { providerID },
          status: { nodeInfo },
        }}
      />,
    );
    expect(screen.getByTestId("capi-node-panel").textContent).toContain("default/md");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "md-0-abc" })));

    expect(navigate.mock.calls).toEqual([["machines", { details: "default/md-0-abc" }]]);
  });

  it("find no problem with the registrations as they are, the entry of the sidebar clusters under cluster-api told from the page clusters", () => {
    expect(registrationProblems(fieldsOf(extension()))).toEqual([]);
    expect(viewName({ field: "clusterPageMenus", id: "clusters", parentId: "cluster-api" })).toBe(
      "clusterPageMenus clusters under cluster-api",
    );
    expect(viewName({ field: "clusterPages", id: "clusters" })).toBe("clusterPages clusters");
    // The entries of the sidebar that have their entries are opened on the demo cluster alone, each by an entry of
    // the demo, and the page of the overview on both clusters, its entries on the demo cluster with the walk of the
    // demo, joined with the sessions of the overview (SPEC-0007, P7, P17), and the page of the Machines and the panel
    // of the Machines on both clusters, with the pull request of their sessions (SPEC-0008), and so the pages of the
    // MachineDeployments, of the MachineSets, of the MachinePools, of the control planes, of the ClusterClasses, of the
    // health checks, of the drain rules, of the ClusterResourceSets, of the IP addresses and of the runtime extensions,
    // and their panels on the cluster of the definitions, each with that of theirs (SPEC-0009, "Pull requests", 7;
    // SPEC-0010, SPEC-0011 and SPEC-0012, "The pass of SPEC-0007"; SPEC-0013, "Pull requests", 5; SPEC-0014, "Pull
    // requests", 3; SPEC-0015, "Pull requests", 5), and the page of the providers on both clusters, with that of theirs,
    // the fourth of SPEC-0016: no view is pending.
    expect(Object.keys(PENDING_VIEWS)).toEqual([]);
    for (const view of [
      viewName({ field: "clusterPages", id: "machine-pools" }),
      viewName({ field: "clusterPageMenus", id: "machine-pools", parentId: "workers" }),
      viewName({ field: "kubeObjectDetailItems", kind: "MachinePool", apiVersions: ["cluster.x-k8s.io/v1beta2"] }),
      viewName({ field: "clusterPages", id: CONTROL_PLANES_PAGE }),
      viewName({ field: "clusterPageMenus", id: CONTROL_PLANES_PAGE, parentId: ROOT_MENU }),
      viewName({
        field: "kubeObjectDetailItems",
        kind: "KubeadmControlPlane",
        apiVersions: ["controlplane.cluster.x-k8s.io/v1beta2"],
      }),
      viewName({ field: "clusterPages", id: CLUSTER_CLASSES_PAGE }),
      viewName({ field: "clusterPageMenus", id: CLUSTER_CLASSES_PAGE, parentId: "platform" }),
      viewName({ field: "kubeObjectDetailItems", kind: "ClusterClass", apiVersions: ["cluster.x-k8s.io/v1beta2"] }),
      viewName({ field: "clusterPages", id: MACHINE_HEALTH_CHECKS_PAGE }),
      viewName({ field: "clusterPageMenus", id: MACHINE_HEALTH_CHECKS_PAGE, parentId: "machine-rules" }),
      viewName({
        field: "kubeObjectDetailItems",
        kind: "MachineHealthCheck",
        apiVersions: ["cluster.x-k8s.io/v1beta2"],
      }),
      viewName({ field: "clusterPages", id: MACHINE_DRAIN_RULES_PAGE }),
      viewName({ field: "clusterPageMenus", id: MACHINE_DRAIN_RULES_PAGE, parentId: "machine-rules" }),
      viewName({ field: "kubeObjectDetailItems", kind: "MachineDrainRule", apiVersions: ["cluster.x-k8s.io/v1beta2"] }),
      viewName({ field: "clusterPages", id: PROVIDERS_PAGE }),
      viewName({ field: "clusterPageMenus", id: PROVIDERS_PAGE, parentId: "platform" }),
      viewName({ field: "clusterPages", id: CLUSTER_RESOURCE_SETS_PAGE }),
      viewName({ field: "clusterPageMenus", id: CLUSTER_RESOURCE_SETS_PAGE, parentId: "platform" }),
      viewName({
        field: "kubeObjectDetailItems",
        kind: "ClusterResourceSet",
        apiVersions: ["addons.cluster.x-k8s.io/v1beta2"],
      }),
      ...[IP_ADDRESSES_PAGE, RUNTIME_EXTENSIONS_PAGE].flatMap((id) => [
        viewName({ field: "clusterPages", id }),
        viewName({ field: "clusterPageMenus", id, parentId: "platform" }),
      ]),
      ...["IPAddressClaim", "IPAddress"].map((kind) =>
        viewName({ field: "kubeObjectDetailItems", kind, apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"] }),
      ),
      viewName({
        field: "kubeObjectDetailItems",
        kind: "ExtensionConfig",
        apiVersions: ["runtime.cluster.x-k8s.io/v1beta2"],
      }),
    ]) {
      expect(view in PENDING_VIEWS, view).toBe(false);
      expect(
        CATALOG.some((entry) => viewName(entry.view) === view),
        view,
      ).toBe(true);
    }
    expect(
      viewName({ field: "kubeObjectDetailItems", kind: "Machine", apiVersions: ["cluster.x-k8s.io/v1beta2"] }),
    ).toBe("kubeObjectDetailItems Machine cluster.x-k8s.io/v1beta2");
    expect(CATALOG.some((entry) => viewName(entry.view) === "clusterPages machines")).toBe(true);
    expect(
      CATALOG.some((entry) => viewName(entry.view) === "kubeObjectDetailItems Machine cluster.x-k8s.io/v1beta2"),
    ).toBe(true);
    expect(CATALOG.filter((entry) => entry.place === "sidebar").map((entry) => viewName(entry.view))).toEqual([
      "clusterPageMenus cluster-api",
      "clusterPageMenus clusters under cluster-api",
      "clusterPageMenus overview under cluster-api",
      "clusterPageMenus workers under cluster-api",
      "clusterPageMenus machine-rules under cluster-api",
      "clusterPageMenus platform under cluster-api",
      "clusterPageMenus machines under cluster-api",
      "clusterPageMenus machine-deployments under workers",
      "clusterPageMenus machine-sets under workers",
      "clusterPageMenus machine-pools under workers",
      "clusterPageMenus control-planes under cluster-api",
      "clusterPageMenus cluster-classes under platform",
      "clusterPageMenus machine-health-checks under machine-rules",
      "clusterPageMenus machine-drain-rules under machine-rules",
      "clusterPageMenus providers under platform",
      "clusterPageMenus cluster-resource-sets under platform",
      "clusterPageMenus ip-addresses under platform",
      "clusterPageMenus runtime-extensions under platform",
    ]);
    expect(CATALOG.some((entry) => viewName(entry.view) in PENDING_VIEWS)).toBe(false);
    expect(CATALOG.some((entry) => viewName(entry.view) === "clusterPages overview")).toBe(true);
  });

  it("report a page more, by its field and its id", () => {
    const fields = fieldsOf(extension());

    fields.clusterPages = [...fields.clusterPages, { id: "planted-page", components: {} }];

    expect(registrationProblems(fields)).toEqual(["The registration clusterPages planted-page has no entry"]);
  });

  it("report a panel of another kind, and one of other versions, by its field, its kind and its versions", () => {
    const fields = fieldsOf(extension());

    fields.kubeObjectDetailItems = [
      ...fields.kubeObjectDetailItems,
      { kind: "ClusterResourceSetBinding", apiVersions: ["addons.cluster.x-k8s.io/v1beta2"], components: {} },
      { kind: "Cluster", apiVersions: ["cluster.x-k8s.io/v1beta1"], components: {} },
    ];

    expect(registrationProblems(fields)).toEqual([
      "The registration kubeObjectDetailItems ClusterResourceSetBinding addons.cluster.x-k8s.io/v1beta2 has no entry",
      "The registration kubeObjectDetailItems Cluster cluster.x-k8s.io/v1beta1 has no entry",
    ]);
  });

  it("report the section on a Node, which no cluster of the walk shows, once no list says so (SPEC-0023, P2)", () => {
    expect(registrationProblems(fieldsOf(extension()), CATALOG, PENDING_VIEWS, {})).toEqual([
      "The registration kubeObjectDetailItems Node v1 has no entry",
    ]);
  });

  it("report a menu item, and a second menu item of the same kind, by its field, its kind, its versions and its place", () => {
    const fields = fieldsOf(extension());
    const item = { kind: "Cluster", apiVersions: ["cluster.x-k8s.io/v1beta2"], components: {} };

    fields.kubeObjectMenuItems = [item, item];

    expect(registrationProblems(fields)).toEqual([
      "The registration kubeObjectMenuItems Cluster cluster.x-k8s.io/v1beta2 has no entry",
      "The registration kubeObjectMenuItems Cluster cluster.x-k8s.io/v1beta2 #2 has no entry",
    ]);
  });

  it("name a page with no id by its field and no id, and report a second one by its field", () => {
    const fields = fieldsOf(extension());

    fields.clusterPages = [...fields.clusterPages, { components: {} }];
    expect(registrationProblems(fields)).toEqual(["The registration clusterPages with no id has no entry"]);

    fields.clusterPages = [...fields.clusterPages, { components: {} }];
    expect(registrationProblems(fields)).toEqual([
      "clusterPages holds a second registration with no id, which would share the address or the id of the extension",
      "The registration clusterPages with no id has no entry",
    ]);
  });

  it("report a field that the catalog does not know and that is not empty, a status bar item, by the name of the field", () => {
    const fields = fieldsOf(extension());

    fields.statusBarItems = [{ components: {} }];

    expect(registrationProblems(fields)).toEqual([
      "The field statusBarItems registers 1, and the catalog does not know it",
    ]);
  });

  it("report an entry whose registration is gone, and a view still listed as pending that has an entry", () => {
    const fields = fieldsOf(extension());

    // The panel of the Clusters gone, that of the Machines kept, which has its entries.
    fields.kubeObjectDetailItems = fields.kubeObjectDetailItems.slice(1);
    expect(registrationProblems(fields)).toEqual([
      "An entry names the registration kubeObjectDetailItems Cluster cluster.x-k8s.io/v1beta2, which is not there",
    ]);

    const [entry] = CATALOG;

    expect(
      registrationProblems(
        fieldsOf(extension()),
        [...CATALOG, { ...entry, view: { field: "clusterPageMenus", id: "cluster-api" } }],
        { ...PENDING_VIEWS, "clusterPageMenus cluster-api": "a later pull request" },
      ),
    ).toEqual([
      "The registration clusterPageMenus cluster-api has an entry and is still listed as pending: a later pull request",
    ]);
  });

  it("open every state of the fixtures in every place that the catalog lists as opened on every state", () => {
    expect(everyStateProblems()).toEqual([]);
    expect(everyStateProblems(CATALOG.filter((entry) => entry.state !== "paused"))).toEqual([
      "The place cluster-details does not open the state paused",
      "The place cluster-tree does not open the state paused",
    ]);
  });
});

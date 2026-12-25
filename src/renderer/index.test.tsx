// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CATALOG,
  everyStateProblems,
  PENDING_VIEWS,
  registrationProblems,
  viewName,
} from "../../e2e/scripts/pre-review-catalog.mts";
import { entryBeforeOpening, extensionName, extensionPageAddress } from "../../integration/__tests__/extension-pages";
import { Common, host } from "../../test/freelens-extensions";
import { Cluster } from "./api/cluster/cluster-v1beta2";
import { Machine } from "./api/machine/machine-v1beta2";
import { MachineDeployment } from "./api/machine-deployment/machine-deployment-v1beta2";
import { MachinePool } from "./api/machine-pool/machine-pool-v1beta2";
import CapiRenderer, {
  CLUSTERS_PAGE,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_POOLS_PAGE,
  MACHINES_PAGE,
  OVERVIEW_PAGE,
  ROOT_MENU,
  TREE_PAGE,
} from "./index";

import type { Renderer, Common as Sdk } from "@freelensapp/extensions";

import type * as TreeModule from "./pages/cluster-tree-page";
import type * as PageModule from "./pages/clusters-page-v1beta2";
import type * as MachineDeploymentsModule from "./pages/machine-deployments-page-v1beta2";
import type * as MachinePoolsModule from "./pages/machine-pools-page-v1beta2";
import type * as MachinesModule from "./pages/machines-page-v1beta2";
import type * as OverviewModule from "./pages/overview-page";

// The props that the registration gives the page of the Clusters and the page of the tree, recorded around each page.
const pageProps = vi.hoisted(() => [] as unknown[]);
const treeProps = vi.hoisted(() => [] as unknown[]);
const overviewProps = vi.hoisted(() => [] as unknown[]);
const machinesProps = vi.hoisted(() => [] as unknown[]);
const machineDeploymentsProps = vi.hoisted(() => [] as unknown[]);
const machinePoolsProps = vi.hoisted(() => [] as unknown[]);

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

// The cases of SPEC-0004, "Tests", "Unit", `index.test.tsx`: one page with the parameter `details` (P6), inside the
// error boundary of the template; the root entry of the sidebar with its icon and its one child of text (P4); the
// details of Cluster at v1beta2 alone, at priority 250, through `withDetailsErrorBoundary` (P16); `customResources`
// with the model of Cluster alone (SPEC-0001, A7); and no API registered by the extension, at any version (SPEC-0001,
// R7.31). And those of SPEC-0005, "Tests", "Unit", `index.test.tsx` (P1): two pages, that of the tree with the
// parameters `cluster` and `details`; no new entry of the sidebar, no new panel, `customResources` with the model of
// Cluster alone; and the root entry that the sessions wait for in the sidebar of a frame before they open a page of the
// extension, by the id that the host gives it ("Notes and deviations"). And those of SPEC-0010, "Tests", "Unit", for
// its first pull request: the page of the MachinePools with the parameters `cluster` and `details`, inside the error
// boundary of the template; the last child of the root entry, "Machine Pools", at 60 (P10); no panel of the
// MachinePools yet; and its two registrations among those of `PENDING_VIEWS`. And those of SPEC-0009, "Tests", "Unit",
// for its second pull request: six pages, that of the MachineDeployments with the same two parameters, inside the error
// boundary of the template; the fourth child of the root entry, "Machine Deployments", at 40; `customResources` with
// its model; no panel of the MachineDeployments yet; and its two registrations among those of `PENDING_VIEWS`.

function extension(): Renderer.LensExtension {
  return new (CapiRenderer as unknown as new (manifest: { name: string }) => Renderer.LensExtension)({
    name: "@freelensapp/capi-extension",
  });
}

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the registrations of the renderer", () => {
  it("register six pages, the page of the Clusters, with the parameter details, given the extension from the registration", () => {
    const renderer = extension();
    const { Page } = renderer.clusterPages[0].components;
    const params = { details: { get: () => "" } } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(renderer.clusterPages.map((page) => page.id)).toEqual([
      CLUSTERS_PAGE,
      TREE_PAGE,
      OVERVIEW_PAGE,
      MACHINES_PAGE,
      MACHINE_DEPLOYMENTS_PAGE,
      MACHINE_POOLS_PAGE,
    ]);
    expect(CLUSTERS_PAGE).toBe("clusters");
    // The address of the Cluster whose details are open, `<namespace>/<name>`, empty while none is (P6).
    expect(renderer.clusterPages[0].params).toEqual({ details: "" });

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

  it("register the page of the Machines, with the parameters cluster and details, given the extension from the registration (SPEC-0008, P2, P10; SPEC-0004, P6)", () => {
    const renderer = extension();
    const [, , , machines] = renderer.clusterPages;
    const { Page } = machines.components;
    const params = {
      cluster: { get: () => "" },
      details: { get: () => "" },
    } as unknown as Sdk.Types.PageComponentProps["params"];

    expect(MACHINES_PAGE).toBe("machines");
    // The address of the Cluster whose Machines alone the list shows (P2), and that of the Machine whose details are
    // open, each `<namespace>/<name>`, empty while none is.
    expect(machines.params).toEqual({ cluster: "", details: "" });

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

  it("render the page of the MachineDeployments inside the error boundary of the template", () => {
    const [, , , , deployments] = extension().clusterPages;
    const { Page } = deployments.components;

    // A definition that the page cannot read makes it throw as it renders.
    runInAction(() => {
      host.crdStore.items = [{}];
    });
    Common.logger.error.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <Page params={{}} />
        <p>sidebar</p>
      </>,
    );

    expect(screen.getByText(/^TypeError: /)).toBeDefined();
    expect(screen.getByText("sidebar")).toBeDefined();
    expect(Common.logger.error).toHaveBeenCalledTimes(1);
  });

  it("register the page of the MachinePools, with the parameters cluster and details, given the extension from the registration (SPEC-0010, The page and its sidebar entry; SPEC-0008, P2; SPEC-0004, P6)", () => {
    const renderer = extension();
    const [, , , , , pools] = renderer.clusterPages;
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

  it("render the page of the MachinePools inside the error boundary of the template", () => {
    const [, , , , , pools] = extension().clusterPages;
    const { Page } = pools.components;

    // A definition that the page cannot read makes it throw as it renders.
    runInAction(() => {
      host.crdStore.items = [{}];
    });
    Common.logger.error.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <Page params={{}} />
        <p>sidebar</p>
      </>,
    );

    expect(screen.getByText(/^TypeError: /)).toBeDefined();
    expect(screen.getByText("sidebar")).toBeDefined();
    expect(Common.logger.error).toHaveBeenCalledTimes(1);
  });

  it("render the page of the Machines inside the error boundary of the template", () => {
    const [, , , machines] = extension().clusterPages;
    const { Page } = machines.components;

    // A definition that the page cannot read makes it throw as it renders.
    runInAction(() => {
      host.crdStore.items = [{}];
    });
    Common.logger.error.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <Page params={{}} />
        <p>sidebar</p>
      </>,
    );

    expect(screen.getByText(/^TypeError: /)).toBeDefined();
    expect(screen.getByText("sidebar")).toBeDefined();
    expect(Common.logger.error).toHaveBeenCalledTimes(1);
  });

  it("register no entry of the sidebar for the page of the tree, which is that of one Cluster (SPEC-0005, P1)", () => {
    const menus = extension().clusterPageMenus;

    expect(menus.map((menu) => menu.target?.pageId)).toEqual([
      CLUSTERS_PAGE,
      OVERVIEW_PAGE,
      CLUSTERS_PAGE,
      MACHINES_PAGE,
      MACHINE_DEPLOYMENTS_PAGE,
      MACHINE_POOLS_PAGE,
    ]);
  });

  it("render the page of the tree inside the error boundary of the template", () => {
    const [, tree] = extension().clusterPages;
    const { Page } = tree.components;

    // A definition that the page cannot read makes it throw as it renders.
    runInAction(() => {
      host.crdStore.items = [{}];
    });
    Common.logger.error.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <Page params={{}} />
        <p>sidebar</p>
      </>,
    );

    expect(screen.getByText(/^TypeError: /)).toBeDefined();
    expect(screen.getByText("sidebar")).toBeDefined();
    expect(Common.logger.error).toHaveBeenCalledTimes(1);
  });

  it("register the root entry, Cluster API, with its icon and the page of the Clusters as its target, and five children of text, the overview first, the Machines third, the MachineDeployments fourth at 40, the MachinePools last at 60 (SPEC-0006, P1; SPEC-0008, P10; SPEC-0009, The pages and their sidebar entries; SPEC-0010, P10)", () => {
    const [root, ...children] = extension().clusterPageMenus;

    expect(root).toMatchObject({ id: ROOT_MENU, title: "Cluster API", target: { pageId: CLUSTERS_PAGE } });
    expect(root.components.Icon).toBeTypeOf("function");
    expect(root.parentId).toBeUndefined();
    expect(root.visible).toBeUndefined();
    expect(children).toHaveLength(5);
    expect(children[0]).toMatchObject({
      parentId: ROOT_MENU,
      title: "Management Cluster",
      target: { pageId: OVERVIEW_PAGE },
      orderNumber: 10,
    });
    expect(children[1]).toMatchObject({
      parentId: ROOT_MENU,
      title: "Workload Clusters",
      target: { pageId: CLUSTERS_PAGE },
      orderNumber: 20,
    });
    // The third child, text only, with the order 30: each kind that M2 gives a page takes the next child, by tens (P10).
    expect(children[2]).toMatchObject({
      id: MACHINES_PAGE,
      parentId: ROOT_MENU,
      title: "Machines",
      target: { pageId: MACHINES_PAGE },
      orderNumber: 30,
    });
    // The fourth child, text only, with the order 40 (SPEC-0009, "The pages and their sidebar entries").
    expect(children[3]).toMatchObject({
      id: MACHINE_DEPLOYMENTS_PAGE,
      parentId: ROOT_MENU,
      title: "Machine Deployments",
      target: { pageId: MACHINE_DEPLOYMENTS_PAGE },
      orderNumber: 40,
    });
    // The fifth child, text only, with the order 60, which leaves 50 to the page of the MachineSets of SPEC-0009
    // (SPEC-0010, P10).
    expect(children[4]).toMatchObject({
      id: MACHINE_POOLS_PAGE,
      parentId: ROOT_MENU,
      title: "Machine Pools",
      target: { pageId: MACHINE_POOLS_PAGE },
      orderNumber: 60,
    });
    expect(children.map((child) => child.orderNumber)).toEqual([10, 20, 30, 40, 60]);
    for (const child of children) expect(child.components.Icon).toBeUndefined();
  });

  it("give the sessions the root entry to wait for in the sidebar of a frame before they open a page, by the id that the host gives it, and no entry before another address", () => {
    const renderer = extension();
    const [root] = renderer.clusterPageMenus;
    const { name } = JSON.parse(readFileSync(join(process.cwd(), "package.json"), "utf8")) as { name: string };
    // The id of the root entry of an extension in the sidebar of a frame, as the host makes it from the name of its
    // package and the id of the entry (freelens:packages/core/src/extensions/lens-extension.ts:125-139;
    // freelens:packages/core/src/renderer/components/layout/extension-sidebar-item-registrator.injectable.tsx:46-48).
    const shown = `sidebar-item-${name.replace("@", "").replace("/", "--")}-${root.id}`;
    const pages = [
      CLUSTERS_PAGE,
      TREE_PAGE,
      OVERVIEW_PAGE,
      MACHINES_PAGE,
      MACHINE_DEPLOYMENTS_PAGE,
      MACHINE_POOLS_PAGE,
    ];

    expect(extensionName).toBe(name);
    expect(renderer.clusterPages.map(({ id }) => id)).toEqual(pages);
    for (const id of pages) {
      expect(entryBeforeOpening(extensionPageAddress(id))).toBe(shown);
      expect(entryBeforeOpening(`${extensionPageAddress(id)}?cluster=a%2Fb&details=c`)).toBe(shown);
    }
    expect(entryBeforeOpening("/crd/cluster.x-k8s.io/clusters")).toBeUndefined();
    expect(entryBeforeOpening("/overview")).toBeUndefined();
    expect(entryBeforeOpening(extensionPageAddress("clusters", "@freelensapp/other-extension"))).toBeUndefined();
  });

  it("render the page inside the error boundary of the template, which keeps an error of the page in its place", () => {
    const { Page } = extension().clusterPages[0].components;

    // A definition that the page cannot read makes it throw as it renders.
    runInAction(() => {
      host.crdStore.items = [{}];
    });
    Common.logger.error.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <Page params={{}} />
        <p>sidebar</p>
      </>,
    );

    expect(screen.getByText(/^TypeError: /)).toBeDefined();
    expect(screen.getByText("sidebar")).toBeDefined();
    expect(Common.logger.error).toHaveBeenCalledTimes(1);
  });

  it("list in customResources the models of Cluster, of Machine, of MachineDeployment and of MachinePool, the kinds with a page, and no model of the context (SPEC-0001, A7; SPEC-0008; SPEC-0009; SPEC-0010)", () => {
    expect(extension().customResources).toEqual([Cluster, Machine, MachineDeployment, MachinePool]);
  });

  it("register the details of Cluster and of Machine at v1beta2 alone, each at priority 250, and no menu item (SPEC-0004, P16; SPEC-0008, The details)", () => {
    const renderer = extension();
    const [details, machine, ...others] = renderer.kubeObjectDetailItems;

    expect(others).toEqual([]);
    expect(details).toMatchObject({ kind: "Cluster", apiVersions: ["cluster.x-k8s.io/v1beta2"], priority: 250 });
    // The host orders the items of its details by 300 less the priority: 50, after its metadata, at 0, and before its
    // custom resource section, at 100, and its events, last (P16).
    expect(300 - (details.priority ?? 50)).toBe(50);
    // The panel of the Machines, the same way (SPEC-0008, "The details"; SPEC-0004, S5).
    expect(machine).toMatchObject({ kind: "Machine", apiVersions: ["cluster.x-k8s.io/v1beta2"], priority: 250 });
    expect(300 - (machine.priority ?? 50)).toBe(50);
    // No panel of the MachineDeployments yet, which comes with the fourth pull request of SPEC-0009 ("Pull requests", 4),
    // and none of the MachinePools, which comes with the second pull request of SPEC-0010 ("Pull requests", 1).
    expect(renderer.kubeObjectDetailItems.map((item) => item.kind)).toEqual(["Cluster", "Machine"]);
    expect(renderer.kubeObjectMenuItems).toEqual([]);
  });

  it("render the panel of the Machines inside the error boundary of the template, which keeps an error of the panel in its place", () => {
    const { Details } = extension().kubeObjectDetailItems[1].components;
    // An object whose namespace cannot be read makes the panel throw as it renders.
    const object = {
      getNs: () => {
        throw new TypeError("no namespace of the Machine");
      },
      getName: () => "a-machine",
    } as unknown as Renderer.K8sApi.KubeObject;

    Common.logger.error.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <Details object={object} />
        <p>the details of the host</p>
      </>,
    );

    expect(screen.getByText("TypeError: no namespace of the Machine")).toBeDefined();
    expect(screen.getByText("the details of the host")).toBeDefined();
    expect(Common.logger.error).toHaveBeenCalledTimes(1);
  });

  it("render the panel inside the error boundary of the template, which keeps an error of the panel in its place", () => {
    const { Details } = extension().kubeObjectDetailItems[0].components;
    // An object whose namespace cannot be read makes the panel throw as it renders.
    const object = {
      getNs: () => {
        throw new TypeError("no namespace");
      },
      getName: () => "a-cluster",
    } as unknown as Renderer.K8sApi.KubeObject;

    Common.logger.error.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <Details object={object} />
        <p>the details of the host</p>
      </>,
    );

    expect(screen.getByText("TypeError: no namespace")).toBeDefined();
    expect(screen.getByText("the details of the host")).toBeDefined();
    expect(Common.logger.error).toHaveBeenCalledTimes(1);
  });

  it("open the details of another Cluster from the panel through the parameter of the page (P6)", () => {
    const renderer = extension() as Renderer.LensExtension & { openCluster(namespace: string, name: string): void };

    renderer.openCluster("freelens-capi-healthy", "freelens-capi-healthy");

    expect(host.navigateExtension).toHaveBeenCalledWith(CLUSTERS_PAGE, {
      details: "freelens-capi-healthy/freelens-capi-healthy",
    });
  });

  it("open the details of a Machine on the page of the Machines through its parameter (SPEC-0008; SPEC-0004, P6)", () => {
    const renderer = extension() as Renderer.LensExtension & { openMachine(namespace: string, name: string): void };

    renderer.openMachine("freelens-capi-healthy", "freelens-capi-healthy-d2lgq-zqlcx");

    expect(host.navigateExtension).toHaveBeenCalledWith(MACHINES_PAGE, {
      details: "freelens-capi-healthy/freelens-capi-healthy-d2lgq-zqlcx",
    });
  });

  it("open the page of the Machines with the filter by a Cluster through its parameter cluster, and no parameter details (SPEC-0008, P2)", () => {
    const renderer = extension() as Renderer.LensExtension & { openMachines(namespace: string, cluster: string): void };

    host.navigateExtension.mockClear();
    renderer.openMachines("freelens-capi-healthy", "freelens-capi-healthy");

    // The parameter of the filter alone: no parameter with an empty value, which the history of the host would add
    // once more (SPEC-0006, P2).
    expect(host.navigateExtension.mock.calls).toEqual([
      [MACHINES_PAGE, { cluster: "freelens-capi-healthy/freelens-capi-healthy" }],
    ]);
  });

  it("open the tree of a Cluster from the panel through the parameters of the page of the tree (SPEC-0005, P3, P5)", () => {
    const renderer = extension() as Renderer.LensExtension & {
      openTree(namespace: string, name: string, node?: string): void;
    };

    renderer.openTree("freelens-capi-healthy", "freelens-capi-healthy");
    renderer.openTree(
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

  // The history of the host adds an address that holds an empty parameter once more without it, so a way to the tree
  // that gave an empty `details` took two Backs to come back, where one is the way back of a page (SPEC-0005, "Notes and
  // deviations").
  it("open the tree of a Cluster at its root with one entry of the history of the frame, so that one Back comes back (SPEC-0005, P3)", () => {
    const renderer = extension() as Renderer.LensExtension & {
      openTree(namespace: string, name: string, node?: string): void;
    };

    renderer.openTree("freelens-capi-healthy", "freelens-capi-healthy");
    renderer.openTree(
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

// The cases of SPEC-0007, "Tests", "Unit", `index.test.tsx` (P5): the registrations against the catalog of the walk.
// The fields are read from the extension that the case builds, every array that it holds, and not from a list.
function fieldsOf(renderer: Renderer.LensExtension): Record<string, unknown[]> {
  return Object.fromEntries(Object.entries(renderer).filter(([, value]) => Array.isArray(value))) as Record<
    string,
    unknown[]
  >;
}

describe("the registrations against the catalog of the walk (SPEC-0007, P5)", () => {
  it("read the nineteen fields of the registrations of a renderer extension of 2.1.0 from the extension (H6)", () => {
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

  it("find no problem with the registrations as they are, the entry of the sidebar clusters under cluster-api told from the page clusters", () => {
    expect(registrationProblems(fieldsOf(extension()))).toEqual([]);
    expect(viewName({ field: "clusterPageMenus", id: "clusters", parentId: "cluster-api" })).toBe(
      "clusterPageMenus clusters under cluster-api",
    );
    expect(viewName({ field: "clusterPages", id: "clusters" })).toBe("clusterPages clusters");
    // The four entries of the sidebar that have their entries are opened on the demo cluster alone, each by an entry of
    // the demo, and the page of the overview on both clusters, its entries on the demo cluster with the walk of the
    // demo, joined with the sessions of the overview (SPEC-0007, P7, P17), and the page of the Machines and the panel of
    // the Machines on both clusters, with the pull request of their sessions (SPEC-0008): of those no view is pending.
    // The page of the MachineDeployments and its entry of the sidebar are pending until the seventh pull request of
    // SPEC-0009 brings the sessions of its two pages, and the page of the MachinePools and its entry until the third
    // pull request of SPEC-0010 brings theirs.
    expect(Object.keys(PENDING_VIEWS)).toEqual([
      "clusterPages machine-deployments",
      "clusterPageMenus machine-deployments under cluster-api",
      "clusterPages machine-pools",
      "clusterPageMenus machine-pools under cluster-api",
    ]);
    expect(viewName({ field: "clusterPages", id: "machine-deployments" }) in PENDING_VIEWS).toBe(true);
    expect(
      viewName({ field: "clusterPageMenus", id: "machine-deployments", parentId: "cluster-api" }) in PENDING_VIEWS,
    ).toBe(true);
    expect(viewName({ field: "clusterPages", id: "machine-pools" }) in PENDING_VIEWS).toBe(true);
    expect(viewName({ field: "clusterPageMenus", id: "machine-pools", parentId: "cluster-api" }) in PENDING_VIEWS).toBe(
      true,
    );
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
      "clusterPageMenus machines under cluster-api",
    ]);
    expect(CATALOG.some((entry) => viewName(entry.view) in PENDING_VIEWS)).toBe(false);
    expect(CATALOG.some((entry) => viewName(entry.view) === "clusterPages overview")).toBe(true);
  });

  it("report a page more, by its field and its id", () => {
    const fields = fieldsOf(extension());

    fields.clusterPages = [...fields.clusterPages, { id: "machine-sets", components: {} }];

    expect(registrationProblems(fields)).toEqual(["The registration clusterPages machine-sets has no entry"]);
  });

  it("report a panel of another kind, and one of other versions, by its field, its kind and its versions", () => {
    const fields = fieldsOf(extension());

    fields.kubeObjectDetailItems = [
      ...fields.kubeObjectDetailItems,
      { kind: "MachineSet", apiVersions: ["cluster.x-k8s.io/v1beta2"], components: {} },
      { kind: "Cluster", apiVersions: ["cluster.x-k8s.io/v1beta1"], components: {} },
    ];

    expect(registrationProblems(fields)).toEqual([
      "The registration kubeObjectDetailItems MachineSet cluster.x-k8s.io/v1beta2 has no entry",
      "The registration kubeObjectDetailItems Cluster cluster.x-k8s.io/v1beta1 has no entry",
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

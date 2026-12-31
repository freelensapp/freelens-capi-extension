// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  definition,
  FakeStore,
  hostObject,
  INVENTORY_API,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { inventoryEntry, operatorOfVersions } from "../../../test/provider-sources";
import { statusOf } from "../../common/status/index";
import { changeRows } from "../../common/views/overview-changes";
import { OVERVIEW_GROUPS } from "../../common/views/overview-counts";
import { filterButtons, filteredClusters } from "../../common/views/overview-filter";
import { reasonsOf } from "../../common/views/overview-reasons";
import { DELETE_CLUSTER } from "../details/delete-cluster-button";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { ClustersPage } from "./clusters-page-v1beta2";
import { nextChangeOf, OVERVIEW_COLUMNS, OVERVIEW_TABLE_ID, OVERVIEW_TITLE, OverviewPage } from "./overview-page";
import styles from "./overview-page.module.scss";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";
import type * as Status from "../../common/status/index";
import type * as Changes from "../../common/views/overview-changes";
import type * as Filter from "../../common/views/overview-filter";
import type * as Reasons from "../../common/views/overview-reasons";

// The model, the groups of "Why", the filter and the rows of "What is changing", counted where the page calls them
// (P12).
vi.mock("../../common/status/index", async (importOriginal) => {
  const actual = await importOriginal<typeof Status>();

  return { ...actual, statusOf: vi.fn(actual.statusOf) };
});

vi.mock("../../common/views/overview-reasons", async (importOriginal) => {
  const actual = await importOriginal<typeof Reasons>();

  return { ...actual, reasonsOf: vi.fn(actual.reasonsOf) };
});

vi.mock("../../common/views/overview-filter", async (importOriginal) => {
  const actual = await importOriginal<typeof Filter>();

  return { ...actual, filterButtons: vi.fn(actual.filterButtons), filteredClusters: vi.fn(actual.filteredClusters) };
});

vi.mock("../../common/views/overview-changes", async (importOriginal) => {
  const actual = await importOriginal<typeof Changes>();

  return { ...actual, changeRows: vi.fn(actual.changeRows) };
});

// The cases of SPEC-0006, "Tests", "Unit", `overview-page.test.tsx` (P1 to P16), on the stub of the SDK, which gives
// the `StatusCard`, the `PieChart`, `getOverviewStyle()` and the active theme as the host declares them: the page with
// its title and its header; the states of P15; the list with the spinner of the host and no row until the first pass
// of the evaluation of the Machines ends; the panels as charts and as cards, by the choice of the user; the props of
// each card and the datasets of each ring, in the colors of the active theme; the list layout with its id, its stores,
// no selection and no menu, sorted at first by Condition, its header with no namespace filter; the buttons of the
// filter and the address that each door writes; the door of each panel to the list of its kind; "Why", "What is
// changing" and the providers; the details over the
// page, with their door to the MachinePools of the Cluster (SPEC-0010, "The page and its sidebar entry"); and an error
// held in its part. The slices of the evaluation are queued through the function that the case gives in the place of a
// frame of the browser.

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isReady: boolean;
  isSelectable: boolean;
  onDetails?: (cluster: HostObject) => void;
  renderItemMenu: unknown;
  addRemoveButtons: { onRemove?: unknown };
  tableId: string;
  renderTableHeader: unknown[];
  tableProps: { sortByDefault?: { sortBy?: string; orderBy?: string }; noItems?: unknown };
  sortingCallbacks: Record<string, (cluster: HostObject) => unknown>;
};

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
  subscribe(opts: unknown): () => void;
}

const layout = Renderer.Component.KubeObjectListLayout;
const statusCard = Renderer.Component.StatusCard;
const pieChart = Renderer.Component.PieChart;

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

// A parameter of the page as the host gives it: its value in the address of the frame (P2).
function param(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

// The slices of the evaluation of the Machines, held until the case runs them (P12).
const tasks: (() => void)[] = [];

function queue(task: () => void): void {
  tasks.push(task);
}

async function runSlices() {
  await act(async () => {
    while (tasks.length > 0) tasks.shift()?.();
    await Promise.resolve();
  });
}

function pageOf(details = param(), show = param()) {
  return (
    <OverviewPage
      params={{
        details: details as unknown as Extensions.Navigation.PageParam<string>,
        show: show as unknown as Extensions.Navigation.PageParam<string>,
      }}
      extension={EXTENSION}
      queue={queue}
    />
  );
}

function lastLayout(): LayoutProps {
  const calls = layout.mock.calls;

  return calls[calls.length - 1][0] as unknown as LayoutProps;
}

async function loadEvery(namespaces: string[], onlyKinds?: string[]) {
  const props = lastLayout();

  await act(async () => {
    await Promise.all(
      [props.store, ...props.dependentStores]
        .filter((adapter) => onlyKinds === undefined || onlyKinds.includes(adapter.api.kind))
        .map((adapter) =>
          adapter.loadAll({ namespaces, reqInit: { signal: new AbortController().signal }, onLoadFailure: vi.fn() }),
        ),
    );
  });
  // The read of the providers ends its first loads.
  await act(async () => {
    for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  });
}

function select(namespaces: string[], selectedAll = false) {
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = selectedAll ? namespaces : [...new Set([...namespaces, "default"])];
    host.context.hasSelectedAll = selectedAll;
  });
}

function hold(stores: Partial<Record<ApiName, FakeStore>>, states: string[]) {
  const objects = states.flatMap((state) => fixtureSet(state));
  const kinds: Record<string, ApiName> = {
    Cluster: "clusters",
    Machine: "machines",
    MachineSet: "machineSets",
    MachineDeployment: "machineDeployments",
    MachinePool: "machinePools",
    KubeadmControlPlane: "kubeadmControlPlanes",
    MachineHealthCheck: "healthChecks",
    ClusterClass: "clusterClasses",
    DevCluster: "devClusters",
  };

  for (const [kind, name] of Object.entries(kinds)) {
    stores[name]?.set(
      ofKind<KubeObject>(objects, kind).map((object) => hostObject(object as unknown as Record<string, unknown>)),
    );
  }
}

// The page on the fixtures of some states, every first load ended.
async function opened(states: string[], show = param(), details = param()) {
  const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
  const namespaces = states.map((state) => `freelens-capi-${state}`);

  hold(stores, states);
  select(namespaces);
  render(pageOf(details, show));
  await loadEvery(namespaces);
  // The kinds of a provider that the references of the Clusters name join the stores of the list once the Clusters are
  // read, and the host loads them as the layout mounts again with them.
  await loadEvery(namespaces);
  return { stores, show, details };
}

beforeEach(() => {
  host.reset();
  layout.mockClear();
  statusCard.mockClear();
  pieChart.mockClear();
  tasks.length = 0;
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the page (P1, P14)", () => {
  it("is titled Management Cluster, with the namespace filter of the host in its header, and holds the read of the providers with the inventory", async () => {
    await opened(["healthy"]);

    const page = screen.getByTestId("capi-overview-page");

    expect(OVERVIEW_TITLE).toBe("Management Cluster");
    expect(within(page).getAllByRole("heading")[0].textContent).toBe("Management Cluster");
    expect(screen.getByTestId("host-namespace-filter").id).toBe("capi-overview-namespace-filter");
    expect(heldProvidersRead()?.holders).toBe(1);
    expect(heldProvidersRead()?.inventoryHolders).toBe(1);
  });
});

describe("the states that are not the happy one (P15)", () => {
  it("shows the spinner of the host in the place of What is changing until the first load of the Clusters ends, never a part that says nothing", () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    hold(stores, ["rolling-out"]);
    select(["freelens-capi-rolling-out"]);
    render(pageOf());

    expect(screen.getByTestId("capi-overview-changes-spinner")).toBeDefined();
    expect(screen.queryByTestId("capi-overview-changes-none")).toBeNull();
  });

  it("says that Cluster API is not installed, what installs it, whether the operator is served, and the providers from the definitions alone, with no read of the providers", () => {
    runInAction(() => {
      host.crdStore.isLoaded = true;
      host.crdStore.items = [];
    });
    render(pageOf());

    const state = screen.getByTestId("capi-overview-not-installed");

    expect(state.textContent).toContain("Cluster API is not installed in this cluster");
    expect(state.textContent).toContain("clusterctl init, or the Cluster API Operator, installs it.");
    expect(state.textContent).toContain("This cluster serves no kind of the Cluster API Operator.");
    expect(screen.getByTestId("capi-overview-providers")).toBeDefined();
    expect(heldProvidersRead()).toBeUndefined();
    // No definition carries the label of a provider: the part says what it looked for in the place of its rows, never
    // an empty table, and names the definitions alone, since the read of the providers does not start here (P15).
    expect(screen.queryAllByTestId("capi-overview-provider")).toHaveLength(0);
    expect(screen.getByTestId("capi-overview-providers-none").textContent).toBe(
      "No provider was found: no definition carries the label cluster.x-k8s.io/provider.",
    );
    expect(within(screen.getByTestId("capi-overview-providers")).queryByText("Provider")).toBeNull();
  });

  it("says, when the definitions could not be listed, so with the message of the answer and the permission, in the place of the kinds of the operator and of the providers, never an empty part", async () => {
    const message =
      'customresourcedefinitions.apiextensions.k8s.io is forbidden: cannot list resource "customresourcedefinitions" in API group "apiextensions.k8s.io" at the cluster scope';

    runInAction(() => {
      host.crdStore.failedLoading = true;
      host.crdStore.items = [];
    });
    host.crdList.mockRejectedValue(
      new Error("Failed to list the definitions", { cause: { kind: "Status", code: 403, message } }),
    );
    render(pageOf());
    await act(async () => {
      for (let turn = 0; turn < 5; turn++) await Promise.resolve();
    });

    const state = screen.getByTestId("capi-overview-not-installed");

    expect(state.textContent).toContain("clusterctl init, or the Cluster API Operator, installs it.");
    expect(state.textContent).not.toMatch(/This cluster serves (no kind|the kinds) of the Cluster API Operator/);
    expect(screen.getByTestId("capi-overview-definitions-not-listed").textContent).toBe(
      `The definitions of this cluster could not be listed, so whether it serves the kinds of the Cluster API Operator, and its providers, are not known: ${message} Listing them takes list on customresourcedefinitions of apiextensions.k8s.io.`,
    );
    expect(host.crdList).toHaveBeenCalledWith({ limit: 1 });
    expect(screen.queryByTestId("capi-overview-providers")).toBeNull();
  });

  it("says, with no Cluster served, that the cluster serves the kinds of the Cluster API Operator when it does, and gives the providers of the definitions their N/A and Not known with why", () => {
    runInAction(() => {
      host.crdStore.isLoaded = true;
      host.crdStore.items = [
        ...DEFINITIONS.filter((each) => each.getName() !== "clusters.cluster.x-k8s.io"),
        definition("coreproviders.operator.cluster.x-k8s.io", "operator.cluster.x-k8s.io", "CoreProvider"),
      ];
    });
    render(pageOf());

    expect(screen.getByTestId("capi-overview-not-installed").textContent).toContain(
      "This cluster serves the kinds of the Cluster API Operator.",
    );

    const row = screen
      .getAllByTestId("capi-overview-provider")
      .find((each) => within(each).getByTestId("capi-overview-provider-label").textContent === "control-plane-kubeadm");
    const said = row?.textContent ?? "";

    // The providers are read only where the cluster serves the Clusters at v1beta2 (P15).
    expect(said).toContain("The providers are read only where the cluster serves the Clusters at v1beta2.");
    expect(within(row as HTMLElement).getByTestId("capi-overview-controller").dataset.word).toBe("Not known");

    // The page of the providers reads them from the definitions too, so the part keeps its doors (SPEC-0016, P14).
    host.navigateExtension.mockClear();
    fireEvent.click(screen.getByTestId("capi-overview-providers-title"));
    fireEvent.click(within(row as HTMLElement).getByTestId("capi-overview-provider-label"));
    fireEvent.click(row as HTMLElement);
    expect(host.navigateExtension.mock.calls).toEqual([
      ["providers", undefined],
      ["providers", { details: "control-plane-kubeadm" }],
      ["providers", { details: "control-plane-kubeadm" }],
    ]);
  });

  it("says that it is checking while the host has not registered the API of the Clusters", () => {
    render(pageOf());

    expect(screen.getByTestId("capi-overview-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
  });
});

describe("the states of the reads of the Clusters (P15)", () => {
  it("says a refusal of the Clusters in every namespace in the place of the rows, and in the place of every part but the providers, never a zero", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const refusal = (namespace: string) =>
      new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/clusters", {
        cause: {
          kind: "Status",
          code: 403,
          message: `clusters.cluster.x-k8s.io is forbidden: cannot list resource "clusters" in the namespace "${namespace}"`,
        },
      });

    // The cluster gives no Cluster for a list that it refuses.
    select(["freelens-capi-healthy"]);
    if (stores.clusters !== undefined) stores.clusters.failures = [refusal("freelens-capi-healthy")];
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);
    await runSlices();

    expect(screen.getAllByTestId("capi-overview-clusters-unread")).toHaveLength(3);
    expect(screen.queryByTestId("capi-overview-panels")).toBeNull();
    expect(screen.getByTestId("capi-overview-providers")).toBeDefined();
    expect(screen.getByTestId("capi-overview-not-counted").textContent).toBe("not counted");
    expect(screen.getByText(/clusters\.cluster\.x-k8s\.io is forbidden/)).toBeDefined();
  });

  it("says Partial over the parts, and Not counted in the panel of the Machines, never a zero, when the Machines are refused in one namespace of two, which holds them back in both", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const refusal = new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machines", {
      cause: {
        kind: "Status",
        code: 403,
        message:
          'machines.cluster.x-k8s.io is forbidden: cannot list resource "machines" in the namespace "freelens-capi-rolling-out"',
      },
    });

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy", "freelens-capi-rolling-out"]);
    if (stores.machines !== undefined) stores.machines.failures = [refusal];
    render(pageOf());
    await loadEvery(["freelens-capi-healthy", "freelens-capi-rolling-out"]);
    await loadEvery(["freelens-capi-healthy", "freelens-capi-rolling-out"], ["DevCluster"]);
    await runSlices();

    expect(document.querySelector('[data-testid^="capi-notice-"]')?.textContent).toMatch(/Machines/);
    // The store names no namespace in a failure, so the page holds the Machines back in both (SPEC-0004, P25).
    expect(screen.getByTestId("capi-overview-panel-Machine-state").textContent).toBe(
      'Not counted: machines.cluster.x-k8s.io is forbidden: cannot list resource "machines" in the namespace "freelens-capi-rolling-out" Reading them takes list and watch on machines of cluster.x-k8s.io.',
    );
    expect(screen.queryByTestId("capi-overview-panel-Machine-title")).toBeNull();
  });

  it("gives in a panel whose kind could not be read again the reason that its notice gives, and counts the kind once the reload works (P4; SPEC-0004, P25)", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const state = () => screen.queryByTestId("capi-overview-panel-Machine-state")?.textContent;

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);
    await loadEvery(["freelens-capi-healthy"], ["DevCluster"]);
    await runSlices();
    expect(state()).toBeUndefined();

    lastLayout()
      .dependentStores.find((adapter) => adapter.api.kind === "Machine")
      ?.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.machines?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));
    await runSlices();

    expect(screen.getByTestId("capi-notice-kind-Machine").textContent).toMatch(/^The Machines could not be read again/);
    expect(state()).toBe("Not counted: Failed to load: socket hang up");

    act(() => stores.machines?.recoverReload());
    await runSlices();
    expect(state()).toBeUndefined();
    expect(screen.queryByTestId("capi-notice-kind-Machine")).toBeNull();
  });

  it("titles a panel read in part so, its kind refused in a namespace that a later load added and read in the first", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const refusal = new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machines", {
      cause: {
        kind: "Status",
        code: 403,
        message:
          'machines.cluster.x-k8s.io is forbidden: cannot list resource "machines" in the namespace "freelens-capi-rolling-out"',
      },
    });

    hold(stores, ["healthy", "rolling-out"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);
    await loadEvery(["freelens-capi-healthy"]);
    if (stores.machines !== undefined) stores.machines.failures = [refusal];
    select(["freelens-capi-healthy", "freelens-capi-rolling-out"]);
    await loadEvery(["freelens-capi-rolling-out"]);
    await loadEvery(["freelens-capi-rolling-out"], ["DevCluster"]);
    await runSlices();

    expect(screen.getByTestId("capi-overview-panel-Machine-title").textContent).toMatch(
      /^Machines, read in part \(\d+\)$/,
    );
    expect(screen.getByTestId("capi-overview-panel-Cluster-title").textContent).toBe("Clusters (2)");
    // The long title wraps, and the others keep to one line ("The overview in the window that Freelens opens").
    expect(screen.getByTestId("capi-overview-panel-Machine-title").classList).not.toContain(styles.ringTitle);
    expect(screen.getByTestId("capi-overview-panel-Cluster-title").classList).toContain(styles.ringTitle);
  });

  it("says, on a cluster that serves the Clusters at an older version alone, what the page of the Clusters says, with the providers from the definitions", () => {
    runInAction(() => {
      host.crdStore.isLoaded = true;
      host.crdStore.items = [...DEFINITIONS];
    });
    host.registerApi({
      ...APIS.clusters,
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/clusters",
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
    } as never);
    render(pageOf());

    expect(screen.getByTestId("capi-overview-older").textContent).toContain("v1beta1 alone");
    expect(screen.getByTestId("capi-overview-providers")).toBeDefined();
    expect(heldProvidersRead()).toBeUndefined();
  });
});

describe("the list (P6, P7, P12)", () => {
  it("shows the spinner of the host and no row until the first pass of the evaluation of the Machines ends, whatever the value of show, then the rows of its filter", async () => {
    const show = param("all");

    await opened(["healthy", "rolling-out"], show);

    // The first pass waits for its slices; the part of the changes, which reads the Clusters alone, draws first.
    expect(screen.getAllByTestId("capi-overview-change").length).toBeGreaterThan(0);
    expect(lastLayout().items).toEqual([]);
    expect(lastLayout().isReady).toBe(false);
    expect(screen.queryAllByTestId("host-row")).toHaveLength(0);
    expect(screen.getAllByTestId("capi-overview-filter-spinner").length).toBeGreaterThan(0);

    await runSlices();

    expect(lastLayout().isReady).toBe(true);
    expect(lastLayout().items.map((cluster) => cluster.getName())).toEqual([
      "freelens-capi-healthy",
      "freelens-capi-rolling-out",
    ]);
  });

  it("gets its id, its stores from the adapters, no selection and no menu, the sort by Condition at first, and no namespace filter in its header", async () => {
    await opened(["healthy"]);
    await runSlices();

    const props = lastLayout();

    expect(props.tableId).toBe(OVERVIEW_TABLE_ID);
    expect(props.tableId).toBe("clusterApiOverviewTable");
    expect(props.store.api.kind).toBe("Cluster");
    expect(props.dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Machine",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "MachineHealthCheck",
      "ClusterClass",
      "DevCluster",
    ]);
    expect(props.isSelectable).toBe(false);
    expect((props.renderItemMenu as () => unknown)()).toBeNull();
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "condition", orderBy: "asc" });
    expect(props.renderTableHeader).toBe(OVERVIEW_COLUMNS);
    // Its title, the words of the filter (P6).
    expect((props as unknown as { renderHeaderTitle: string }).renderHeaderTitle).toBe("Clusters that need a look");
    expect(screen.queryByTestId("host-list-namespace-filter")).toBeNull();
  });

  it("counts no row in its header until the list is ready, then the rows that its filter keeps (P6, P12)", async () => {
    await opened(["healthy", "rolling-out"], param("all"));

    expect(screen.getByTestId("host-header").textContent).not.toMatch(/\d+ items?/);
    await runSlices();
    expect(screen.getByTestId("host-header").textContent).toContain("2 items");
  });

  it("sorts by Where, the most objects that need a look first, and by the text of Status, and searches the words of Where (P6)", async () => {
    await opened(["healthy", "rolling-out"], param("all"));
    await runSlices();

    const props = lastLayout() as LayoutProps & { searchFilters: ((cluster: HostObject) => unknown)[] };
    const clusterNamed = (name: string) => props.items.find((cluster) => cluster.getName() === name) as HostObject;
    const healthy = clusterNamed("freelens-capi-healthy");
    const rolling = clusterNamed("freelens-capi-rolling-out");
    const where = (cluster: HostObject) => props.sortingCallbacks.where(cluster) as number[];
    const row = screen
      .getAllByTestId("host-row")
      .find((each) => within(each).queryByRole("button", { name: "freelens-capi-rolling-out" }) !== null);
    const whereText = within(row as HTMLElement).getByTestId("capi-overview-where").textContent ?? "";

    // The Cluster that needs a look sorts before the one that needs none, which has no object in its cell.
    expect(where(rolling)[0]).toBeLessThan(0);
    expect(where(healthy)[0]).toBe(0);
    expect(props.sortingCallbacks.status(rolling)).not.toBe("");
    expect(row?.textContent).toContain(props.sortingCallbacks.status(rolling) as string);
    expect(whereText).toMatch(/^(Control plane|MachineDeployments|MachineSets|Machines): /);
    expect((props.searchFilters[1](rolling) as string[]).join(" ")).toContain(whereText);
  });

  it("draws no row while a count of the filter waits: the counts end their wait with the list, at the end of the first pass, and then count the rows that the list shows, a Cluster that waits for an input left out of both (P7, P12)", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const first = ["freelens-capi-rolling-out"];
    const both = ["freelens-capi-rolling-out", "freelens-capi-healthy"];
    const drawn = () => ({
      rows: screen.queryAllByTestId("host-row").length,
      spinners: screen.queryAllByTestId("capi-overview-filter-spinner").length,
    });
    const counts = () =>
      Object.fromEntries(
        screen.getAllByTestId("capi-overview-filter").map((button) => {
          const [, words, count] = /^(.*?) ?(\d*)$/.exec(button.textContent ?? "") ?? [];

          return [words, count];
        }),
      );

    hold(stores, ["healthy", "rolling-out"]);
    select(first);
    render(pageOf());
    await loadEvery(first);
    await loadEvery(first);

    // Before the first pass: no row, and the spinner in the place of every count that rests on a result.
    expect(drawn().rows).toBe(0);
    expect(drawn().spinners).toBe(7);
    expect(counts()["Every Cluster"]).toBe("1");

    await runSlices();
    expect(drawn()).toEqual({ rows: 1, spinners: 0 });

    // The filter adds the namespace of healthy, where the frame has read the Clusters and not yet the other kinds: its
    // Cluster waits for its inputs, and the list and the counts leave it out alike, with no spinner beside the row of
    // rolling-out; Every Cluster, which rests on no result, counts it.
    act(() => select(both));
    await loadEvery(both, ["Cluster"]);
    await runSlices();
    expect(drawn()).toEqual({ rows: 1, spinners: 0 });
    expect(counts()).toMatchObject({ "Need a look": "1", Healthy: "0", "Every Cluster": "2" });

    // Its kinds read, the next pass takes it, in the counts and in the list alike.
    await loadEvery(both);
    await loadEvery(both);
    await runSlices();
    expect(drawn()).toEqual({ rows: 1, spinners: 0 });
    expect(counts()).toMatchObject({ "Need a look": "1", Healthy: "1", "Every Cluster": "2" });
  });

  it("keeps, with show empty, the Clusters that need a look, and gives each its cell Where", async () => {
    await opened(["healthy", "rolling-out"]);
    await runSlices();

    const names = lastLayout().items.map((cluster) => cluster.getName());

    expect(names).not.toContain("freelens-capi-healthy");
    expect(names).toContain("freelens-capi-rolling-out");
    expect(screen.getAllByTestId("capi-overview-where").length).toBeGreaterThan(0);
  });
});

describe("the panels of the numbers (P4, P16; H2, H3, H5, H6)", () => {
  it("are rings while the user chose charts, each title a button with its noun and its total, the arcs in the values of the active theme, drawn again when the theme changes", async () => {
    await opened(["healthy"]);
    await runSlices();

    const title = screen.getByTestId("capi-overview-panel-Cluster-title");

    expect(title.tagName).toBe("BUTTON");
    expect(title.textContent).toBe("Clusters (1)");

    const colors = () =>
      JSON.parse(screen.getByTestId("capi-overview-panel-Cluster-chart").dataset.colors ?? "[]") as string[];

    expect(colors()).toEqual(["#4caf50"]);
    act(() => host.setThemeColors({ colorOk: "#00aa00" }));
    expect(colors()).toEqual(["#00aa00"]);
  });

  it("are the cards of the host while the user chose cards, with their title, total, statuses in the variables of the tokens and their tones, empty text, click and test id, rendered again when the user switches", async () => {
    await opened(["healthy"]);
    await runSlices();
    statusCard.mockClear();
    // The columns of the cards are wider than those of the rings.
    expect(screen.getByTestId("capi-overview-panels").classList).not.toContain(styles.cards);
    act(() => host.setOverviewStyle("cards"));
    expect(screen.getByTestId("capi-overview-panels").classList).toContain(styles.cards);

    const calls = statusCard.mock.calls.map(([props]) => props);
    const clusters = calls.findLast((props) => props.title === "Clusters");

    expect(clusters).toMatchObject({
      title: "Clusters",
      total: 1,
      statuses: [{ label: "Healthy", count: 1, color: "var(--colorOk)", tone: "healthy" }],
      emptyText: "None in this namespace",
      "data-testid": "capi-overview-panel-Cluster",
    });
    expect(clusters?.onClick).toBeTypeOf("function");
    for (const props of calls) {
      for (const status of props.statuses) {
        expect(OVERVIEW_GROUPS.map((group) => group.token)).toContain(status.color);
      }
    }
    act(() => host.setOverviewStyle("charts"));
    expect(screen.getByTestId("capi-overview-panel-Cluster-title")).toBeDefined();
    expect(screen.getByTestId("capi-overview-panels").classList).not.toContain(styles.cards);
  });

  it("make a card a door that writes show holds:<kind> and moves the focus to the button of the filter that it pressed", async () => {
    const { show } = await opened(["healthy", "rolling-out"]);

    await runSlices();
    fireEvent.click(screen.getByTestId("capi-overview-panel-Machine-title"));

    expect(show.set).toHaveBeenLastCalledWith("holds:Machine");
    expect(document.activeElement?.getAttribute("data-capi-filter")).toBe("holds:Machine");
    expect(document.activeElement?.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("the panel of the control planes with one that two Clusters name (P4)", () => {
  // Another Cluster of the namespace of healthy, paused, names the same KubeadmControlPlane: read with it, the control
  // plane is stale, and with the Cluster of the fixture it is not, so the group says which of the two it was read with.
  it.each([
    ["a-paused", "Healthy, stale: 1"],
    ["z-paused", "Healthy: 1"],
  ])("counts it once, as that of the first Cluster by name, with %s beside the other", async (name, group) => {
    const { stores } = await opened(["healthy"], param("all"));
    const [cluster] = ofKind<KubeObject>(fixtureSet("healthy"), "Cluster");
    const second = structuredClone(cluster) as unknown as {
      metadata: { name: string; uid: string };
      spec: { paused?: boolean };
    };

    second.metadata.name = name;
    second.metadata.uid = `uid-of-${name}`;
    second.spec.paused = true;
    act(() => {
      stores.clusters?.set([cluster, second].map((object) => hostObject(object as unknown as Record<string, unknown>)));
    });
    await runSlices();

    expect(screen.getByTestId("capi-overview-panel-Cluster-title").textContent).toBe("Clusters (2)");
    expect(screen.getByTestId("capi-overview-panel-ControlPlane-title").textContent).toBe("Control planes (1)");
    expect(screen.getByTestId("capi-overview-panel-ControlPlane-chart").textContent).toBe(group);
  });
});

describe("the doors of the panels to the lists of their kinds (P4, Notes and deviations, the doors of the cards)", () => {
  // Each panel in its order, the page that its door opens, and the plural that its accessible name says.
  const DOORS = [
    ["Cluster", "clusters", "Clusters"],
    ["ControlPlane", "control-planes", "control planes"],
    ["MachineDeployment", "machine-deployments", "MachineDeployments"],
    ["MachinePool", "machine-pools", "MachinePools"],
    ["Machine", "machines", "Machines"],
    ["ClusterClass", "cluster-classes", "ClusterClasses"],
  ] as const;

  it.each(["charts", "cards"] as const)(
    "stand under each panel as %s, a count of 0 included, each a button beside the door of the panel that opens the page of the kind with no parameter and leaves the overview as it is",
    async (style) => {
      const { show, details } = await opened(["healthy", "rolling-out"]);

      await runSlices();
      act(() => host.setOverviewStyle(style));

      const panels = screen.getByTestId("capi-overview-panels");

      expect([...panels.querySelectorAll<HTMLElement>("[data-capi-opens]")].map((door) => door.dataset.testid)).toEqual(
        DOORS.map(([kind]) => `capi-overview-panel-${kind}-list`),
      );
      // Neither state has a MachinePool: the page of the kind is there to be opened all the same.
      expect(screen.getByTestId("capi-overview-panel-MachinePool").textContent).toContain("None in these namespaces");

      for (const [kind, page, plural] of DOORS) {
        const door = screen.getByTestId(`capi-overview-panel-${kind}-list`);
        const panel = screen.getByTestId(
          style === "cards" ? `capi-overview-panel-${kind}` : `capi-overview-panel-${kind}-chart`,
        );

        expect(door.tagName, kind).toBe("BUTTON");
        expect(door.textContent, kind).toBe("Open the list");
        expect(door.getAttribute("aria-label"), kind).toBe(`Open the list of the ${plural}`);
        expect(door.dataset.capiOpens, kind).toBe(`page:${page}`);
        // After the card or the ring, in the same cell of the grid, and inside no other button.
        expect(panel.compareDocumentPosition(door) & Node.DOCUMENT_POSITION_FOLLOWING, kind).toBeGreaterThan(0);
        expect(door.parentElement?.contains(panel), kind).toBe(true);
        expect(door.parentElement?.parentElement, kind).toBe(panels);
        expect(door.parentElement?.closest("button"), kind).toBeNull();
        host.navigateExtension.mockClear();
        fireEvent.click(door);
        expect(host.navigateExtension.mock.calls, kind).toEqual([[page, undefined]]);
      }
      for (const { set, clear } of [show, details]) {
        expect(set).not.toHaveBeenCalled();
        expect(clear).not.toHaveBeenCalled();
      }
    },
  );

  it("are not there while a kind waits for its count, is not served or could not be read, the others kept", async () => {
    const names = (Object.keys(APIS) as ApiName[]).filter((name) => name !== "machinePools");
    const stores = serve(names, [...DEFINITIONS, DEV_CLUSTERS]);
    const doors = () =>
      DOORS.map(([kind]) => kind).filter((kind) => screen.queryByTestId(`capi-overview-panel-${kind}-list`) !== null);

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    if (stores.machineDeployments !== undefined) {
      stores.machineDeployments.failures = [
        new Error("Failed to load", { cause: { kind: "Status", code: 403, message: "forbidden" } }),
      ];
    }
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);
    await loadEvery(["freelens-capi-healthy"], ["DevCluster"]);

    // The Machines wait for the first pass of their evaluation (P12).
    expect(screen.getByTestId("capi-overview-panel-Machine-spinner")).toBeDefined();
    expect(doors()).toEqual(["Cluster", "ControlPlane", "ClusterClass"]);
    await runSlices();
    expect(screen.getByTestId("capi-overview-panel-MachinePool-state").textContent).toBe(
      "This cluster serves no such kind at cluster.x-k8s.io/v1beta2.",
    );
    expect(screen.getByTestId("capi-overview-panel-MachineDeployment-state").textContent).toMatch(/^Not counted: /);
    expect(doors()).toEqual(["Cluster", "ControlPlane", "Machine", "ClusterClass"]);
  });
});

describe("the panel of the control planes with a kind that has no store (P4)", () => {
  const KAMAJI = "kamajicontrolplanes.controlplane.cluster.x-k8s.io";
  const refused = new Error("Failed to get", {
    cause: { kind: "Status", code: 403, message: `customresourcedefinitions "${KAMAJI}" is forbidden` },
  });
  const failed = new Error("Failed to get", { cause: { kind: "Status", code: 500, message: "etcdserver: timeout" } });
  const known = new Map([...DEFINITIONS, DEV_CLUSTERS].map((each) => [each.metadata?.name, each]));
  // The API that the host registers for the kind, from its definition or from the discovery of the cluster.
  const registered = () =>
    host.registerApi(TREE_APIS.kamajiControlPlanes, new FakeStore(TREE_APIS.kamajiControlPlanes) as never);
  // The definitions listed with the kind, or not listed, its own then read by its name.
  const ways: [string, () => void, readonly string[] | undefined][] = [
    [
      "its definition being read",
      () => {
        registered();
        host.crdStore.failedLoading = true;
        host.crdGet.mockImplementation((name) =>
          name === KAMAJI ? new Promise(() => undefined) : Promise.resolve(known.get(name) ?? null),
        );
      },
      undefined,
    ],
    [
      "its definition refused",
      () => {
        registered();
        host.crdStore.failedLoading = true;
        host.crdGet.mockImplementation((name) =>
          name === KAMAJI ? Promise.reject(refused) : Promise.resolve(known.get(name) ?? null),
        );
      },
      [
        "Not read",
        "Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.",
      ],
    ],
    [
      "its definition failed",
      () => {
        registered();
        host.crdStore.failedLoading = true;
        host.crdGet.mockImplementation((name) =>
          name === KAMAJI ? Promise.reject(failed) : Promise.resolve(known.get(name) ?? null),
        );
      },
      ["Not read", "Its definition could not be read."],
    ],
    [
      "its definition naming no version that the extension knows",
      () => {
        registered();
        host.crdStore.items = [
          ...DEFINITIONS,
          DEV_CLUSTERS,
          definition(KAMAJI, "controlplane.cluster.x-k8s.io", "KamajiControlPlane", {
            "cluster.x-k8s.io/provider": "control-plane-kamaji",
          }),
        ];
      },
      ["Not read", "Its definition names no version of the contract that this extension knows."],
    ],
    ["its kind not served by the cluster", () => undefined, ["Not read", "This cluster serves no such kind."]],
  ];

  it.each(ways)(
    "counts, with %s, the control planes of the kinds read and that of the kind alone as P4 says, never the words of a kind not served",
    async (_way, stage, expected) => {
      const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
      const namespaces = ["freelens-capi-healthy", "freelens-capi-kamaji-healthy"];

      hold(stores, ["healthy", "kamaji-healthy"]);
      runInAction(stage);
      select(namespaces);
      render(pageOf(param(), param("all")));
      await loadEvery(namespaces);
      await loadEvery(namespaces);
      await runSlices();

      const panel = screen.getByTestId("capi-overview-panel-ControlPlane");

      expect(screen.queryByTestId("capi-overview-panel-ControlPlane-state")).toBeNull();
      expect(panel.textContent).not.toMatch(/serves no such kind|cluster\.x-k8s\.io/);
      if (expected === undefined) {
        // The control plane of the kind waits for its definition: the panel waits, as for any input (P4).
        expect(screen.getByTestId("capi-overview-panel-ControlPlane-spinner")).toBeDefined();
        return;
      }

      const [group, reason] = expected;

      expect(screen.getByTestId("capi-overview-panel-ControlPlane-title").textContent).toBe("Control planes (2)");
      expect(panel.textContent).toContain("Healthy: 1");
      expect(panel.textContent).toContain(`${group}: 1`);

      const rows = screen.getAllByTestId("capi-overview-why-row").map((row) => row.textContent ?? "");

      expect(rows.find((row) => row.startsWith("KamajiControlPlane"))).toContain(`${group}${reason}`);
    },
  );
});

describe("the search of the list (P14)", () => {
  // The kind of a provider that the Clusters name joins the list once they are read, and the list mounts again (P3).
  it("takes no focus as the list mounts, nor as it mounts again, so that the page stays at its top", async () => {
    await opened(["healthy"]);

    expect(host.layoutMounts).toBe(2);
    expect(document.activeElement).toBe(document.body);
  });

  it("keeps the focus that it has as the list mounts again", async () => {
    hold(serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]), ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());

    const before = screen.getByTestId("host-search");

    before.focus();
    await loadEvery(["freelens-capi-healthy"]);

    expect(host.layoutMounts).toBe(2);
    expect(screen.getByTestId("host-search")).not.toBe(before);
    expect(document.activeElement).toBe(screen.getByTestId("host-search"));
  });
});

describe("the filter of the list (P7)", () => {
  it("has its buttons with their counts, the one of the value shown pressed, a press writing show, and a press of the pressed one giving the first value back", async () => {
    const { show } = await opened(["healthy", "rolling-out"]);

    await runSlices();

    const buttons = screen.getAllByTestId("capi-overview-filter");

    expect(buttons.map((button) => button.textContent)).toEqual([
      "Need a look 1",
      "Unhealthy 0",
      "Degraded 1",
      "Unknown 0",
      "Healthy 1",
      "Stale 0",
      "Changing 1",
      "Every Cluster 2",
    ]);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    // The header counts the rows that the filter keeps (P6).
    expect(screen.getByTestId("host-header").textContent).toContain("1 item");
    fireEvent.click(buttons[7]);
    expect(show.set).toHaveBeenLastCalledWith("all");
    fireEvent.click(screen.getAllByTestId("capi-overview-filter")[7]);
    expect(show.clear).toHaveBeenCalled();
  });
});

describe("the doors of the parts (P8, P10, P14)", () => {
  it("show eight groups in Why, then a button that shows every group in its place", async () => {
    await opened([...STATES], param("all"));
    await runSlices();

    expect(screen.getAllByTestId("capi-overview-why-row")).toHaveLength(8);
    fireEvent.click(screen.getByTestId("capi-overview-why-all"));
    expect(screen.getAllByTestId("capi-overview-why-row").length).toBeGreaterThan(8);
    expect(screen.queryByTestId("capi-overview-why-all")).toBeNull();
  });

  it("write show with the group of a row of Why, from the count of its Clusters and from a click on the row, and with the label of a provider from the count of its Clusters alone", async () => {
    const { show } = await opened(["healthy", "rolling-out"]);

    await runSlices();
    fireEvent.click(screen.getAllByTestId("capi-overview-why-clusters")[0]);
    expect(show.set).toHaveBeenLastCalledWith(expect.stringMatching(/^reason:/));
    fireEvent.click(screen.getAllByTestId("capi-overview-why-row")[0]);
    expect(show.set).toHaveBeenLastCalledWith(expect.stringMatching(/^reason:/));

    const core = screen
      .getAllByTestId("capi-overview-provider")
      .find((row) => within(row).getByTestId("capi-overview-provider-label").textContent === "control-plane-kubeadm");

    host.navigateExtension.mockClear();
    show.set.mockClear();
    fireEvent.click(within(core as HTMLElement).getByTestId("capi-overview-provider-clusters"));
    expect(show.set.mock.calls).toEqual([["provider:control-plane-kubeadm"]]);
    // The count stops its click, which would open the details of its row as well.
    expect(host.navigateExtension).not.toHaveBeenCalled();
  });

  it("open the page of the providers from the title of their part, and the details of a provider from its label and from a click on its row, each once and with no filter written (SPEC-0016, P14)", async () => {
    const { show } = await opened(["healthy"]);
    const outside = vi.fn();
    const pressed = (element: Element) => {
      host.navigateExtension.mockClear();
      fireEvent.click(element);
      return host.navigateExtension.mock.calls;
    };

    await runSlices();

    const part = screen.getByTestId("capi-overview-providers");
    const rows = within(part).getAllByTestId("capi-overview-provider");
    const title = within(part).getByTestId("capi-overview-providers-title");

    // The title keeps its words, in the heading of the part.
    expect(title.closest("h6")?.textContent).toBe(`Providers (${rows.length})`);
    expect(pressed(title)).toEqual([["providers", undefined]]);

    window.addEventListener("click", outside);
    for (const row of rows) {
      const name = within(row).getByTestId("capi-overview-provider-label");
      const details = [["providers", { details: name.textContent }]];

      expect(name.tagName).toBe("BUTTON");
      expect(pressed(name)).toEqual(details);
      // The row of a provider whose Clusters are not counted opens them too.
      expect(pressed(row)).toEqual(details);
    }
    window.removeEventListener("click", outside);
    // Neither click reaches the window, where it would close the details that it has just opened.
    expect(outside).not.toHaveBeenCalled();
    expect(show.set).not.toHaveBeenCalled();
    // The buttons of the overview say no word of what they open.
    expect(part.querySelectorAll("[data-capi-opens]")).toHaveLength(0);
  });
});

describe("the doors of What is changing and of a card (P4, P9, P11, P14)", () => {
  it("open the details of a Cluster from its name, the tree at the part that makes the activity hold, show every Cluster that is changing, and write holds:<kind> from a card", async () => {
    const details = param();
    const { show } = await opened(["remediation"], param(), details);

    await runSlices();

    // On remediation the Cluster provisions through its MachineDeployment (the expectations of "What is changing").
    const [row] = screen.getAllByTestId("capi-overview-change");

    fireEvent.click(within(row).getByRole("button", { name: "freelens-capi-remediation" }));
    expect(details.set).toHaveBeenLastCalledWith("freelens-capi-remediation/freelens-capi-remediation");
    fireEvent.click(within(row).getByTestId("capi-overview-change-through"));
    expect(host.navigateExtension).toHaveBeenLastCalledWith("cluster-tree", {
      cluster: "freelens-capi-remediation/freelens-capi-remediation",
      details: "cluster.x-k8s.io/MachineDeployment/freelens-capi-remediation-md-0-qrjs5",
    });
    fireEvent.click(screen.getByTestId("capi-overview-changes-all"));
    expect(show.set).toHaveBeenLastCalledWith("changing");

    act(() => host.setOverviewStyle("cards"));
    fireEvent.click(screen.getByTestId("capi-overview-panel-MachineDeployment"));
    expect(show.set).toHaveBeenLastCalledWith("holds:MachineDeployment");
  });
});

describe("the doors of the details over the overview (P11; SPEC-0010, The page and its sidebar entry)", () => {
  it("open the page of the MachinePools of the Cluster from its workers, by the filter of that page alone", async () => {
    const address = "freelens-capi-machine-pools/freelens-capi-machine-pools";
    const { show, details } = await opened(["machine-pools"], param(), param(address));
    const door = screen.getByTestId("capi-details-workers-machine-pools-link");

    expect(door.textContent).toBe("1 MachinePool");
    host.navigateExtension.mockClear();
    fireEvent.click(door);

    expect(host.navigateExtension.mock.calls).toStrictEqual([["machine-pools", { cluster: address }]]);
    // The door leaves the parameters of the overview as they are, for the Back of the frame.
    for (const { set, clear } of [show, details]) {
      expect(set).not.toHaveBeenCalled();
      expect(clear).not.toHaveBeenCalled();
    }
  });
});

describe("the cells of the tables of the parts (P8, P9, P10)", () => {
  it("draw words that can be cut in the badge of the host, which ends them with an ellipsis and shows them whole in its tooltip: the kind in Why, the start in What is changing, and the type, the version, the namespace, the kinds and the contract of a provider", async () => {
    await opened(["remediation", "rolling-out"], param("all"));
    await runSlices();

    const cellsOf = (row: string, cells: readonly string[]) => {
      for (const each of screen.getAllByTestId(row)) {
        // The badge shows its own words in its tooltip where it is given none
        // (freelens:packages/core/src/renderer/components/with-tooltip/with-tooltip.tsx:22-30, at v2.2.0).
        for (const cell of cells) expect(within(each).getByTestId(cell).textContent, cell).not.toBe("");
      }
    };

    cellsOf("capi-overview-why-row", ["capi-overview-why-kind"]);
    cellsOf("capi-overview-change", ["capi-overview-change-since"]);
    cellsOf("capi-overview-provider", [
      "capi-overview-provider-type",
      "capi-overview-provider-version",
      "capi-overview-provider-namespace",
      "capi-overview-provider-kinds",
      "capi-overview-provider-contract",
    ]);
  });
});

describe("a row of What is changing (P9, P11)", () => {
  it("gives an activity the length of its threshold in its tooltip, or the instant of its warning while the first 30 minutes of its Cluster end after that (P9; SPEC-0003, P2)", async () => {
    await opened(["deleting", "rolling-out"], param(), param());
    await runSlices();

    const tooltips = new Map(
      screen
        .getAllByTestId("capi-overview-change")
        .map((row) => [
          within(row).getAllByRole("button")[0].textContent,
          within(row).getByTestId("capi-overview-change-activity-tooltip").textContent,
        ]),
    );
    const [young] = ofKind<KubeObject>(fixtureSet("rolling-out"), "Cluster");
    const passesAt = Date.parse(young.metadata.creationTimestamp ?? "") + 30 * 60 * 1000;

    expect(tooltips.get("freelens-capi-deleting")).toBe("A warning after 15m");
    expect(tooltips.get("freelens-capi-rolling-out")).toBe(`A warning at ${new Date(passesAt).toISOString()}`);
  });

  it("says N/A in Since for a start that is not valid, with the tooltip that the project wrote a time that is not valid", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const [cluster] = ofKind<KubeObject>(fixtureSet("paused"), "Cluster");
    const status = cluster.status as { conditions?: { type: string; lastTransitionTime?: string }[] };

    hold(stores, ["paused"]);
    stores.clusters?.set([
      hostObject({
        ...(cluster as unknown as Record<string, unknown>),
        status: {
          ...status,
          conditions: (status.conditions ?? []).map((condition) =>
            condition.type === "Paused" ? { ...condition, lastTransitionTime: "yesterday" } : condition,
          ),
        },
      }),
    ]);
    select(["freelens-capi-paused"]);
    render(pageOf());
    await loadEvery(["freelens-capi-paused"]);
    await loadEvery(["freelens-capi-paused"]);

    const [row] = screen.getAllByTestId("capi-overview-change");

    expect(within(row).getByTestId("capi-overview-change-since-na").textContent).toBe("N/A");
    expect(within(row).getByTestId("capi-overview-change-since-na-tooltip").textContent).toBe(
      "The project wrote a time that is not valid.",
    );
  });

  it("opens the details of its Cluster from a click anywhere on the row", async () => {
    const details = param();

    await opened(["remediation"], param(), details);
    await runSlices();
    fireEvent.click(screen.getAllByTestId("capi-overview-change")[0]);
    expect(details.set).toHaveBeenLastCalledWith("freelens-capi-remediation/freelens-capi-remediation");
  });
});

describe("the parts (P8 to P10)", () => {
  it("show Why, What is changing and the providers, each with its words", async () => {
    await opened(["healthy", "rolling-out"]);
    await runSlices();

    expect(screen.getByTestId("capi-overview-why")).toBeDefined();
    expect(screen.getAllByTestId("capi-overview-why-row").length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("capi-overview-change").length).toBeGreaterThan(0);
    expect(screen.getAllByTestId("capi-overview-provider").length).toBeGreaterThan(0);
  });
});

describe("the read of the providers in the part of the providers (P3, P15, P20)", () => {
  it("says in the part the namespaces that a read made namespace by namespace covered, and the permission that covers the rest", async () => {
    await opened(["healthy"]);
    await runSlices();

    const said = screen
      .getAllByTestId("capi-overview-providers-notice")
      .map((notice) => notice.textContent)
      .join("\n");

    expect(said).toContain("The Deployments of the providers were read in freelens-capi-healthy, default alone.");
    expect(said).toContain(
      "Reading the rest takes list and watch on deployments of apps over the whole cluster, with list on namespaces.",
    );
  });

  it("says in the part a read made once over the whole cluster and not followed, with its time, and the notice for the controllers over the parts", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    runInAction(() => {
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);
    await loadEvery(["freelens-capi-healthy"], ["DevCluster"]);
    await runSlices();

    const said = screen
      .getAllByTestId("capi-overview-providers-notice")
      .map((notice) => notice.textContent)
      .join("\n");

    expect(said).toMatch(
      /The Deployments of the providers were read once, at \S.*, over the whole cluster, and are not followed\./,
    );
    expect(document.querySelector('[data-testid^="capi-notice-"]')?.textContent).toMatch(/not followed/);
  });
});

describe("the column Controller of the providers (P10, P21)", () => {
  it("says Not available, with the instant and the reason that the cluster wrote, and names the Deployment and its namespace in its tooltip", async () => {
    host.cluster.set("/apis/apps/v1/deployments", {
      items: [
        {
          apiVersion: "apps/v1",
          kind: "Deployment",
          metadata: {
            name: "capi-controller-manager",
            // A namespace that the read covers, which reads the namespaces that the frame of the case knows.
            namespace: "default",
            uid: "uid-deployment",
            resourceVersion: "1",
            selfLink: "/apis/apps/v1/namespaces/default/deployments/capi-controller-manager",
            labels: { "cluster.x-k8s.io/provider": "cluster-api" },
          },
          status: {
            unavailableReplicas: 1,
            conditions: [
              {
                type: "Available",
                status: "False",
                reason: "MinimumReplicasUnavailable",
                lastTransitionTime: "2026-01-01T00:00:00Z",
              },
            ],
          },
        },
      ],
      failures: [],
    });
    await opened(["healthy"]);
    await runSlices();

    const row = screen
      .getAllByTestId("capi-overview-provider")
      .find((each) => each.textContent?.startsWith("cluster-api")) as HTMLElement;
    const controller = within(row).getByTestId("capi-overview-controller");
    const tooltip = within(row).getByTestId("capi-overview-controller-tooltip").textContent ?? "";

    expect(controller.dataset.word).toBe("Not available");
    expect(tooltip).toContain("Not available, since 2026-01-01T00:00:00Z: MinimumReplicasUnavailable");
    expect(tooltip).toContain("Deployment default/capi-controller-manager: Available False");
  });
});

describe("the versions, the namespaces and the objects of a provider in its row (SPEC-0016, P1, P2)", () => {
  const INFRASTRUCTURE = {
    kind: "InfrastructureProvider",
    apiVersionWithGroup: "operator.cluster.x-k8s.io/v1alpha2",
    apiBase: "/apis/operator.cluster.x-k8s.io/v1alpha2/infrastructureproviders",
    isNamespaced: true,
  };
  const READY = ["PreflightCheckPassed", "ProviderInstalled", "Ready"].map((type) => ({ type, status: "True" }));

  // A provider that a definition alone names.
  const KUBEADM = definition(
    "kubeadmconfigs.bootstrap.cluster.x-k8s.io",
    "bootstrap.cluster.x-k8s.io",
    "KubeadmConfig",
    {
      "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
    },
  );

  // The page on a cluster that serves the inventory and the InfrastructureProviders, with the objects given in their
  // namespaces, every namespace selected, so that the providers are read over the whole cluster.
  async function openedWith(operators: readonly unknown[], entries: readonly unknown[], namespaces: string[]) {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, KUBEADM]);

    host.registerApi(INVENTORY_API, new FakeStore(INVENTORY_API));
    host.registerApi(INFRASTRUCTURE);
    host.cluster.set(INVENTORY_API.apiBase, { items: [...entries], failures: [] });
    host.cluster.set(INFRASTRUCTURE.apiBase, { items: [...operators], failures: [] });
    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy", ...namespaces], true);
    host.context.isLoadingAll = () => true;
    render(pageOf());
    await loadEvery(["freelens-capi-healthy", ...namespaces]);
    await runSlices();
  }

  function rowOf(label: string): HTMLElement {
    return screen
      .getByText(label, { selector: '[data-testid="capi-overview-provider-label"]' })
      .closest('[data-testid="capi-overview-provider"]') as HTMLElement;
  }

  // The text of a cell by its place, and the lines of its tooltip.
  function cellOf(row: HTMLElement, place: number): { text: string; tooltip: string[] } {
    const cell = row.children[place];

    return {
      text: cell.querySelector("[data-expandable]")?.textContent ?? cell.textContent ?? "",
      tooltip: (cell.querySelector("span[hidden]")?.textContent ?? "").split("\n").filter((line) => line !== ""),
    };
  }

  it("say the version of the object of the operator, the one it wants and that of an entry that differs, never an activity, and N/A with why of another provider", async () => {
    await openedWith(
      [
        operatorOfVersions(
          "InfrastructureProvider",
          "docker",
          "docker-system",
          { installed: "v1.14.3", wanted: "v1.14.4" },
          READY,
        ),
      ],
      [
        inventoryEntry("infrastructure-docker", "capd-system", {
          providerName: "docker",
          type: "InfrastructureProvider",
          version: "v1.13.2",
        }),
      ],
      ["docker-system", "capd-system"],
    );

    const row = rowOf("infrastructure-docker");
    const updated =
      "clusterctl wrote the entry of the inventory, and the Cluster API Operator does not update the entry.";

    expect(cellOf(row, 2)).toEqual({
      text: "v1.14.3, wanted v1.14.4, inventory v1.13.2",
      tooltip: ["v1.14.3, wanted v1.14.4, inventory v1.13.2", updated],
    });
    expect(cellOf(row, 3)).toEqual({
      text: "docker-system, inventory capd-system",
      tooltip: ["docker-system, inventory capd-system", updated],
    });
    expect(row.textContent).not.toContain("Upgrading");

    const other = rowOf("bootstrap-kubeadm");

    expect(cellOf(other, 2)).toEqual({
      text: "N/A",
      tooltip: ["No object of the inventory of clusterctl or of the Cluster API Operator names this provider."],
    });
    expect(cellOf(other, 3)).toEqual({
      text: "N/A",
      tooltip: ["No object that the read of the providers holds names this provider."],
    });
  });

  it("draw a line of the tooltip of Controller for each of two objects of the operator of one name, with no repeated key", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);

    onTestFinished(() => errors.mockRestore());

    const versions = { installed: "v1.14.4", wanted: "v1.14.4" };

    await openedWith(
      ["team-b", "team-a"].map((namespace) =>
        operatorOfVersions("InfrastructureProvider", "docker", namespace, versions, READY),
      ),
      [],
      ["team-a", "team-b"],
    );

    const tooltip = within(rowOf("infrastructure-docker")).getByTestId("capi-overview-controller-tooltip");

    expect([...(tooltip.firstElementChild?.children ?? [])].map((line) => line.textContent)).toEqual([
      "Available, since 2026-01-01T00:00:00Z",
      "InfrastructureProvider team-a/docker: Ready True, Healthy",
      "InfrastructureProvider team-b/docker: Ready True, Healthy",
    ]);
    expect(errors.mock.calls.filter(([message]) => String(message).includes("same key"))).toEqual([]);
  });
});

describe("the details over the page (P11)", () => {
  it("open from the name of a Cluster in the list, with the address in the parameter details, the focus back on the name on Escape", async () => {
    const { details } = await opened(["healthy", "rolling-out"], param("all"));

    await runSlices();

    const [row] = screen.getAllByTestId("host-row");
    const name = within(row).getByRole("button", { name: "freelens-capi-healthy" });

    name.focus();
    fireEvent.click(name);
    expect(details.set).toHaveBeenLastCalledWith("freelens-capi-healthy/freelens-capi-healthy");
    expect(within(screen.getByTestId("capi-cluster-details")).getByTestId("host-drawer-title").textContent).toContain(
      "freelens-capi-healthy",
    );
    // The focus elsewhere, on another control of the page, as Escape is pressed.
    screen.getAllByTestId("capi-overview-filter")[0].focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(details.get()).toBe("");
    expect(document.activeElement).toBe(name);
  });

  it("have no bin, since no action is in the overview (SPEC-0018, G11; SPEC-0026, P1)", async () => {
    await opened(["healthy"], param(), param("freelens-capi-healthy/freelens-capi-healthy"));
    await runSlices();

    expect(within(screen.getByTestId("capi-cluster-details")).getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.queryByTestId(DELETE_CLUSTER)).toBeNull();
  });

  it("open the page of the MachineDeployments with the filter by the Cluster from the number of its workers (SPEC-0009, P5)", async () => {
    await opened(["healthy"], param(), param("freelens-capi-healthy/freelens-capi-healthy"));
    await runSlices();

    host.navigateExtension.mockClear();
    fireEvent.click(screen.getByTestId("capi-details-workers-machine-deployments-link"));

    expect(host.navigateExtension.mock.calls).toEqual([
      ["machine-deployments", { cluster: "freelens-capi-healthy/freelens-capi-healthy" }],
    ]);
  });
});

describe("the section Add-ons of the details over the page (SPEC-0014, P3)", () => {
  it("is a door with no number, since the overview does not read the ClusterResourceSets", async () => {
    await opened(["healthy"], param(), param("freelens-capi-healthy/freelens-capi-healthy"));
    await runSlices();

    const door = screen.getByTestId("capi-details-add-ons-cluster-resource-sets-link");

    expect(door.textContent).toBe("ClusterResourceSets");
    host.navigateExtension.mockClear();
    fireEvent.click(door);
    expect(host.navigateExtension.mock.calls).toEqual([
      ["cluster-resource-sets", { cluster: "freelens-capi-healthy/freelens-capi-healthy" }],
    ]);
  });

  it("is a door with its number for a Cluster outside the filter, whose details read the two kinds in its namespace by themselves", async () => {
    const built = host.builtStores.length;

    // The stores of the details are theirs, not of the frame.
    onTestFinished(() => {
      host.builtStores.splice(built);
    });
    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, {
        items: fixtureSet("healthy")
          .filter((object) => object.kind === api.kind)
          .map((object) => hostObject(object as unknown as Record<string, unknown>)),
        failures: [],
      });
    }
    await opened(["paused"], param(), param("freelens-capi-healthy/freelens-capi-healthy"));
    await runSlices();

    expect(screen.getByTestId("capi-details-add-ons-cluster-resource-sets-link").textContent).toBe(
      "1 ClusterResourceSet",
    );
  });
});

describe("the details opened from a row of the list (P11)", () => {
  it("open from a click on a row, with no name pressed, and give the focus back on Escape to the name in that row of the list, never to the same Cluster in What is changing", async () => {
    const { details } = await opened(["healthy", "rolling-out"], param("all"));

    await runSlices();

    const rolling = lastLayout().items.find((cluster) => cluster.getName() === "freelens-capi-rolling-out");
    const changes = screen.getByTestId("capi-overview-changes");

    // The Cluster is in What is changing too, whose name gives the same address.
    expect(within(changes).getAllByRole("button", { name: "freelens-capi-rolling-out" }).length).toBeGreaterThan(0);
    act(() => lastLayout().onDetails?.(rolling as HostObject));
    expect(details.set).toHaveBeenLastCalledWith("freelens-capi-rolling-out/freelens-capi-rolling-out");
    screen.getAllByTestId("capi-overview-filter")[0].focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(details.get()).toBe("");

    const row = screen
      .getAllByTestId("host-row")
      .find((each) => within(each).queryByRole("button", { name: "freelens-capi-rolling-out" }) !== null);

    expect(document.activeElement).toBe(
      within(row as HTMLElement).getByRole("button", { name: "freelens-capi-rolling-out" }),
    );
    expect(changes.contains(document.activeElement)).toBe(false);
  });
});

describe("the reads of the page (P3, P20)", () => {
  it("are the kinds of the list of the page of the Clusters, without those that its details alone take, and the source of the mounted page while it is mounted", async () => {
    // The ClusterResourceSets and their bindings are the kinds that the details of the page of the Clusters count
    // (SPEC-0014, P3), which the overview does not read (P3).
    const addOns = [TREE_APIS.clusterResourceSets, TREE_APIS.clusterResourceSetBindings];

    for (const api of addOns) host.registerApi(api, new FakeStore(api));
    await opened(["healthy"]);

    const overview = lastLayout().dependentStores.map((adapter) => adapter.api.apiBase);
    const source = mountedPageSource();

    expect(source).toBeDefined();
    cleanup();
    expect(mountedPageSource()).toBeUndefined();
    layout.mockClear();
    render(<ClustersPage params={{}} extension={EXTENSION} />);
    await loadEvery(["freelens-capi-healthy"]);

    const ofClusters = lastLayout().dependentStores.map((adapter) => adapter.api.apiBase);
    const added = addOns.map(({ apiBase }) => apiBase);

    expect(ofClusters.filter((base) => added.includes(base))).toEqual(added);
    expect(ofClusters.filter((base) => !added.includes(base))).toEqual(overview);
  });

  it("say over the parts which kinds the page read once and does not follow, past the budget of its watches, and what the user can do about it, with every part drawn (SPEC-0004, P19, P34)", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const filter = ["freelens-capi-healthy", ...Array.from({ length: 25 }, (_, index) => `more-${index + 1}`)];

    hold(stores, ["healthy"]);
    select(filter);
    // A user who may not watch the whole cluster, for whom the page reads the namespaces of the filter one by one.
    runInAction(() => {
      const known = host.context.allNamespaces;

      host.context.isLoadingAll = (asked) => known.every((namespace) => asked.includes(namespace));
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery(filter);
    // The DevClusters, which the Clusters name, join the stores of the list, and the host loads every store again.
    await loadEvery(filter);
    await runSlices();

    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toBe(
      "The ClusterClasses and the DevCluster objects were read once, at 2026-01-01T00:00:00.000Z, and are not followed" +
        "A change of them reaches this page when the namespace filter changes or the page opens again." +
        "Freelens watches each kind in each namespace selected: 9 kinds in 26 namespaces take more watches than one page may hold open." +
        "Select 22 namespaces or fewer to have every kind followed.",
    );
    expect(screen.getByTestId("capi-overview-panel-Cluster-title").textContent).toBe("Clusters (1)");
    expect(screen.getByTestId("capi-overview-panel-Machine-title").textContent).toBe("Machines (3)");
  });

  it("say a refusal of the read of the providers in the part of the providers alone, the other parts drawn, never over the page", async () => {
    const refusal = new Error("Failed to load /apis/apps/v1/deployments", {
      cause: {
        kind: "Status",
        code: 403,
        message: 'deployments.apps is forbidden: cannot list resource "deployments"',
      },
    });

    host.cluster.set("/apis/apps/v1/deployments", {
      items: [],
      failures: [
        { namespace: "", error: refusal },
        { namespace: "freelens-capi-healthy", error: refusal },
      ],
    });
    await opened(["healthy"]);
    await runSlices();

    const notices = screen.getAllByTestId("capi-overview-providers-notice");

    expect(notices.map((notice) => notice.textContent).join(" ")).toContain("Deployments of the providers");
    expect(notices.map((notice) => notice.textContent).join(" ")).toContain("deployments.apps is forbidden");
    expect(screen.getByTestId("capi-overview-why")).toBeDefined();
    expect(screen.getByTestId("capi-overview-panel-Cluster-title").textContent).toBe("Clusters (1)");
    // No notice over the parts for it: the notices of a list carry a test id of their own.
    expect(document.querySelector('[data-testid^="capi-notice-"]')).toBeNull();
  });

  it("say, with no row, that whether the cluster holds a provider is not known when the definitions could not be listed, never that none was found (P15)", async () => {
    const known = new Map([...DEFINITIONS, DEV_CLUSTERS].map((each) => [each.metadata?.name, each]));
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const namespaces = ["freelens-capi-healthy"];

    runInAction(() => {
      host.crdStore.failedLoading = true;
    });
    host.crdList.mockRejectedValue(
      new Error("Failed to list the definitions", { cause: { kind: "Status", code: 403, message: "forbidden" } }),
    );
    host.crdGet.mockImplementation((name: string) => Promise.resolve(known.get(name) ?? null));
    hold(stores, ["healthy"]);
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces);
    await runSlices();

    expect(screen.queryAllByTestId("capi-overview-provider")).toHaveLength(0);
    expect(screen.getByTestId("capi-overview-providers-none").textContent).toBe(
      "Whether this cluster holds a provider is not known: the definitions could not be listed. Nothing that was read names a provider.",
    );
  });

  it("say, with no row, what could not be read when every source of the read was refused, never that none was found (P15)", async () => {
    for (const [path, resource] of [
      ["/apis/apps/v1/deployments", "deployments.apps"],
      ["/apis/operator.cluster.x-k8s.io/v1alpha2/coreproviders", "coreproviders.operator.cluster.x-k8s.io"],
    ]) {
      const error = new Error(`Failed to load ${path}`, {
        cause: { kind: "Status", code: 403, message: `${resource} is forbidden: cannot list resource` },
      });

      host.cluster.set(path, {
        items: [],
        failures: ["", "freelens-capi-healthy", "default"].map((namespace) => ({ namespace, error })),
      });
    }

    // The definitions read, none with the label of a provider, so that the part has no row.
    const stores = serve(undefined, [definition("clusters.cluster.x-k8s.io", "cluster.x-k8s.io", "Cluster")]);
    const namespaces = ["freelens-capi-healthy"];

    hold(stores, ["healthy"]);
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces);
    await runSlices();

    expect(screen.queryAllByTestId("capi-overview-provider")).toHaveLength(0);
    expect(
      screen.getAllByTestId("capi-overview-providers-notice").map((notice) => notice.textContent?.split(".")[0]),
    ).toEqual(["The Deployments of the providers could not be read", "The CoreProviders could not be read"]);
    expect(screen.getByTestId("capi-overview-providers-none").textContent).toBe(
      "Whether this cluster holds a provider is not known: the Deployments of the providers and CoreProviders could not be read. Nothing that was read names a provider.",
    );
  });

  it("send the GETs of the definitions when the store of definitions fails after the page mounted, loaded before or not, once each (SPEC-0004, P3)", async () => {
    for (const isLoaded of [true, false]) {
      const known = new Map([...DEFINITIONS, DEV_CLUSTERS].map((each) => [each.metadata?.name, each]));
      const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
      const namespaces = ["freelens-capi-healthy"];

      host.crdGet.mockClear();
      host.crdGet.mockImplementation(async (name: string) => known.get(name) ?? null);
      runInAction(() => {
        host.crdStore.isLoaded = true;
        host.crdStore.failedLoading = false;
      });
      hold(stores, ["healthy"]);
      select(namespaces);
      render(pageOf());
      await loadEvery(namespaces);
      if (!isLoaded) {
        await act(async () =>
          runInAction(() => {
            host.crdStore.isLoaded = false;
          }),
        );
      }
      expect(host.crdGet).not.toHaveBeenCalled();

      await act(async () =>
        runInAction(() => {
          host.crdStore.items = [];
          host.crdStore.failedLoading = true;
        }),
      );
      await loadEvery(namespaces);
      await runSlices();

      expect(host.crdGet.mock.calls, `loaded: ${isLoaded}`).toEqual([
        ["kubeadmcontrolplanes.controlplane.cluster.x-k8s.io"],
        ["devclusters.infrastructure.cluster.x-k8s.io"],
      ]);
      cleanup();
    }
  });

  it("send one GET of a definition for a kind of a provider whose API the host registers after the page mounted, and list its store then (SPEC-0004, P3)", async () => {
    const known = new Map([...DEFINITIONS, DEV_CLUSTERS].map((each) => [each.metadata?.name, each]));
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const namespaces = ["freelens-capi-healthy"];

    host.crdGet.mockImplementation(async (name: string) => known.get(name) ?? null);
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
      host.apis.delete(APIS.devClusters.apiBase);
    });
    hold(stores, ["healthy"]);
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces);

    const asked = () => host.crdGet.mock.calls.map(([name]) => name);
    const listed = () => lastLayout().dependentStores.map((store) => store.api.kind);

    expect(asked()).toEqual(["kubeadmcontrolplanes.controlplane.cluster.x-k8s.io"]);
    expect(listed()).not.toContain("DevCluster");

    await act(async () => host.registerApi(APIS.devClusters));
    await loadEvery(namespaces);
    await runSlices();

    expect(asked()).toEqual([
      "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
      "devclusters.infrastructure.cluster.x-k8s.io",
    ]);
    expect(listed()).toContain("DevCluster");
  });
});

// The refusals of the read of the providers for an identity that may read none of its sources, the Provider objects of
// clusterctl among them: refused over the whole cluster, and again in the namespace of the filter (SPEC-0006, P3, P15).
describe("the refusals of the read of the providers, whatever the order in which its reads end (P15)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";
  // The words of the notices of the part in their order: the inventory first, then the sources of the read.
  const WORDS = [
    "The Provider objects of clusterctl could not be read.",
    "The Deployments of the providers could not be read.",
  ];

  function refuse(path: string, resource: string) {
    const error = new Error(`Failed to load ${path}`, {
      cause: { kind: "Status", code: 403, message: `${resource} is forbidden: cannot list resource` },
    });

    host.cluster.set(path, {
      items: [],
      failures: ["", "freelens-capi-healthy"].map((namespace) => ({ namespace, error })),
    });
  }

  function notices(): string[] {
    return screen
      .queryAllByTestId("capi-overview-providers-notice")
      .map((notice) => `${(notice.textContent ?? "").split(".")[0]}.`);
  }

  it.each([
    ["the Provider objects of clusterctl", INVENTORY_API.apiBase],
    ["the Deployments", DEPLOYMENTS],
  ])("say both refusals, in their order, when %s end last, and neither before", async (_last, path) => {
    host.registerApi(INVENTORY_API, new FakeStore(INVENTORY_API));
    refuse(INVENTORY_API.apiBase, "providers.clusterctl.cluster.x-k8s.io");
    refuse(DEPLOYMENTS, "deployments.apps");

    const release = host.deferLoadsOf(path);

    await opened(["healthy"]);
    await runSlices();

    // One read ended, the other waits: the part says neither, the spinner in its place.
    expect(notices()).toEqual([]);
    expect(screen.getByTestId("capi-overview-providers-spinner")).toBeDefined();

    release();
    await act(async () => {
      for (let turn = 0; turn < 10; turn++) await Promise.resolve();
    });
    await runSlices();

    expect(notices().filter((words) => WORDS.includes(words))).toEqual(WORDS);
    expect(notices().slice(0, 2)).toEqual(WORDS);
    expect(screen.queryByTestId("capi-overview-providers-spinner")).toBeNull();
  });
});

describe("an error in one part (P15)", () => {
  it("shows the error view of the host in that part alone, the others drawn", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Common.logger.error.mockClear();
    const original = pieChart.getMockImplementation();

    pieChart.mockImplementation(() => {
      throw new TypeError("a ring that throws");
    });
    onTestFinished(() => {
      if (original !== undefined) pieChart.mockImplementation(original);
    });
    await opened(["healthy"]);
    await runSlices();

    expect(screen.getAllByText(/a ring that throws/).length).toBeGreaterThan(0);
    expect(screen.getByTestId("capi-overview-providers")).toBeDefined();
    expect(screen.getByTestId("capi-overview-why")).toBeDefined();
  });
});

describe("the boundary of a part (P15)", () => {
  it("holds an error of the header in its own boundary, the parts drawn", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const filter = vi.mocked(Renderer.Component.NamespaceSelectFilter);
    const original = filter.getMockImplementation();

    filter.mockImplementation(() => {
      throw new TypeError("a filter that throws");
    });
    onTestFinished(() => {
      if (original !== undefined) filter.mockImplementation(original);
    });
    await opened(["healthy"]);
    await runSlices();

    expect(screen.getAllByText(/a filter that throws/).length).toBeGreaterThan(0);
    expect(screen.getByTestId("capi-overview-panels")).toBeDefined();
    expect(screen.getByTestId("capi-overview-providers")).toBeDefined();
  });

  it("holds an error of the part of the providers of a state before the list in its own boundary, the state drawn, and draws the part again in another state", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const table = vi.mocked(Renderer.Component.Table);
    const original = table.getMockImplementation();

    table.mockImplementation(() => {
      throw new TypeError("a table that throws");
    });
    onTestFinished(() => {
      if (original !== undefined) table.mockImplementation(original);
    });
    runInAction(() => {
      host.crdStore.isLoaded = true;
      host.crdStore.items = DEFINITIONS.filter((each) => each.getName() !== "clusters.cluster.x-k8s.io");
    });
    render(pageOf());

    expect(screen.getAllByText(/a table that throws/).length).toBeGreaterThan(0);
    expect(screen.getByTestId("capi-overview-not-installed").textContent).toContain("Cluster API is not installed");

    // What made the part throw is gone: another state of the page draws it again.
    if (original !== undefined) table.mockImplementation(original);
    act(() => {
      runInAction(() => {
        host.crdStore.items = [...DEFINITIONS];
      });
      host.registerApi({
        ...APIS.clusters,
        apiBase: "/apis/cluster.x-k8s.io/v1beta1/clusters",
        apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      } as never);
    });
    expect(screen.getByTestId("capi-overview-older")).toBeDefined();
    expect(screen.queryAllByText(/a table that throws/)).toHaveLength(0);
    expect(screen.getByTestId("capi-overview-providers")).toBeDefined();
  });

  it("draws the part again once the address of the page changes, its boundary keyed by the address", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const original = pieChart.getMockImplementation();

    pieChart.mockImplementation(() => {
      throw new TypeError("a ring that throws");
    });
    onTestFinished(() => {
      if (original !== undefined) pieChart.mockImplementation(original);
    });

    const { show } = await opened(["healthy"]);

    await runSlices();
    expect(screen.queryByTestId("capi-overview-panels")).toBeNull();
    if (original !== undefined) pieChart.mockImplementation(original);
    act(() => show.set("all"));
    expect(screen.getByTestId("capi-overview-panels")).toBeDefined();
    expect(screen.queryAllByText(/a ring that throws/)).toHaveLength(0);
  });
});

describe("the evaluation of the Machines when the page unmounts (P12)", () => {
  it("stops, its queued slice cancelled, so that no Machine is evaluated after the page is left", async () => {
    await opened(["healthy", "rolling-out"]);

    const evaluated = vi.mocked(statusOf);

    expect(tasks.length).toBeGreaterThan(0);
    cleanup();
    evaluated.mockClear();
    await runSlices();
    expect(evaluated).not.toHaveBeenCalled();
  });

  it("ends its first pass under StrictMode, which stops it and starts it again on the same model, as Freelens dev renders", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const namespaces = ["freelens-capi-healthy", "freelens-capi-rolling-out"];

    hold(stores, ["healthy", "rolling-out"]);
    select(namespaces);
    render(<StrictMode>{pageOf(param(), param("all"))}</StrictMode>);
    await loadEvery(namespaces);
    await loadEvery(namespaces);
    await runSlices();

    expect(lastLayout().isReady).toBe(true);
    expect(lastLayout().items).toHaveLength(2);
  });
});

// The two cases of `overview-counts.test.ts` that the second pull request left to the page, which need its computation
// (SPEC-0006, "Notes and deviations"): they are here, with the page that computes.
describe("the computation of the page (P3, P12; H19)", () => {
  it("evaluates no Machine, MachineSet or MachineHealthCheck before the slices run, and draws the panels of the kinds evaluated first", async () => {
    const evaluated = vi.mocked(statusOf);

    evaluated.mockClear();
    await opened(["healthy", "rolling-out"]);

    const kinds = new Set(evaluated.mock.calls.map(([object]) => (object as { kind?: string }).kind ?? ""));

    // No slice ran: the Machines, their sets and their health checks wait for them (P12).
    expect(tasks.length).toBeGreaterThan(0);
    expect([...kinds].filter((kind) => ["Machine", "MachineSet", "MachineHealthCheck"].includes(kind))).toEqual([]);
    expect(kinds).toContain("Cluster");
    expect(screen.getByTestId("capi-overview-panel-Cluster-title").textContent).toBe("Clusters (2)");
    expect(screen.getByTestId("capi-overview-panel-ControlPlane-title").textContent).toBe("Control planes (2)");
    expect(screen.getByTestId("capi-overview-panel-MachineDeployment-title").textContent).toBe(
      "MachineDeployments (2)",
    );
    expect(screen.getByTestId("capi-overview-panel-Machine-spinner")).toBeDefined();
  });

  it("evaluates again, for a change of one Machine, that Machine and the objects whose context holds it, and no other, and computes the groups, the filter and the rows for that change and never at a render", async () => {
    const details = param();
    const { stores } = await opened(["healthy"], param(), details);

    await runSlices();

    const objects = fixtureSet("healthy");
    const worker = ofKind<KubeObject>(objects, "Machine").find(
      (machine) => machine.metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined,
    ) as KubeObject;
    const set = ofKind<KubeObject>(objects, "MachineSet").find((each) =>
      worker.metadata.ownerReferences?.some((owner) => owner.name === each.metadata.name),
    ) as KubeObject;
    const deployment = set.metadata.ownerReferences?.find((owner) => owner.kind === "MachineDeployment")?.name;
    const checks = ofKind<KubeObject>(objects, "MachineHealthCheck")
      .filter((check) =>
        ((check.status as { targets?: string[] } | undefined)?.targets ?? []).includes(worker.metadata.name),
      )
      .map((check) => `MachineHealthCheck/${check.metadata.name}`);
    const evaluated = vi.mocked(statusOf);
    const counted = [
      vi.mocked(reasonsOf),
      vi.mocked(filterButtons),
      vi.mocked(filteredClusters),
      vi.mocked(changeRows),
    ];

    evaluated.mockClear();
    for (const spy of counted) spy.mockClear();
    act(() => {
      stores.machines?.set(
        (stores.machines?.items ?? []).map((machine) =>
          machine.getName() === worker.metadata.name
            ? hostObject({
                ...(worker as unknown as Record<string, unknown>),
                metadata: {
                  ...worker.metadata,
                  resourceVersion: "changed",
                  labels: { ...worker.metadata.labels, a: "b" },
                },
              })
            : machine,
        ),
      );
    });
    await runSlices();

    const names = evaluated.mock.calls.map(
      ([object]) => `${String(object.kind)}/${String((object.metadata as { name?: string }).name)}`,
    );

    expect(new Set(names)).toEqual(
      new Set([
        `Machine/${worker.metadata.name}`,
        `MachineSet/${set.metadata.name}`,
        `MachineDeployment/${deployment}`,
        "Cluster/freelens-capi-healthy",
        ...checks,
      ]),
    );

    // Once for each change of the results, the change of the Cluster and the end of the pass that took the Machine.
    const calls = counted.map((spy) => spy.mock.calls.length);

    for (const count of calls) expect(count).toBeLessThanOrEqual(2);
    // A render that changes no result, as the details opening over the page, computes none of them again.
    act(() => details.set("freelens-capi-healthy/freelens-capi-healthy"));
    expect(screen.getByTestId("capi-cluster-details")).toBeDefined();
    expect(counted.map((spy) => spy.mock.calls.length)).toEqual(calls);
  });

  it("follows a change of a Cluster itself, which no index of the context holds, in its panel and in the list", async () => {
    const { stores } = await opened(["healthy"]);

    await runSlices();
    expect(screen.getByTestId("capi-overview-panel-Cluster-chart").textContent).toBe("Healthy: 1");

    const [cluster] = ofKind<KubeObject>(fixtureSet("healthy"), "Cluster");
    const status = cluster.status as { conditions: { type: string; status: string; reason: string }[] };

    act(() => {
      stores.clusters?.set([
        hostObject({
          ...(cluster as unknown as Record<string, unknown>),
          metadata: { ...cluster.metadata, resourceVersion: "changed" },
          status: {
            ...status,
            conditions: status.conditions.map((condition) =>
              condition.type === "Available" ? { ...condition, status: "False", reason: "NotAvailable" } : condition,
            ),
          },
        }),
      ]);
    });
    await runSlices();

    expect(screen.getByTestId("capi-overview-panel-Cluster-chart").textContent).not.toBe("Healthy: 1");
    expect(lastLayout().items.map((each) => each.getName())).toEqual(["freelens-capi-healthy"]);
  });

  it("counts a copy that a store keeps of a namespace that the filter left in no panel, in no count of the filter, in no group of Why and in no row", async () => {
    await opened(["healthy", "rolling-out"], param("all"));
    await runSlices();
    expect(screen.getByTestId("capi-overview-panel-Cluster-title").textContent).toBe("Clusters (2)");

    // The filter leaves the namespace of rolling-out; the stores still hold its objects, as the host keeps them (H19).
    act(() => select(["freelens-capi-healthy"]));
    // While the pass that follows the change runs, the values of the last complete pass leave the Cluster out too.
    expect(screen.getByTestId("capi-overview-panel-Machine-title").textContent).toBe("Machines (3)");
    await runSlices();

    expect(screen.getByTestId("capi-overview-panel-Cluster-title").textContent).toBe("Clusters (1)");
    expect(screen.getByTestId("capi-overview-panel-Machine-title").textContent).toBe("Machines (3)");
    expect(screen.getAllByTestId("capi-overview-filter").map((button) => button.textContent)).toContain(
      "Every Cluster 1",
    );
    expect(lastLayout().items.map((cluster) => cluster.getName())).toEqual(["freelens-capi-healthy"]);
    expect(screen.getByTestId("capi-overview-why-none")).toBeDefined();
    expect(screen.queryByTestId("capi-overview-change")).toBeNull();
  });
});

describe("the time of the next evaluation (P13)", () => {
  // An object whose result changes at an instant, with the passing of time alone.
  const at = (changesAt: number | undefined) =>
    ({
      kind: "Machine",
      name: "m",
      namespace: "n",
      cluster: "n/c",
      read: { state: "read", status: { changesAt } as never, pausedByAnnotation: false },
    }) as const;

  it("is the earliest instant after the evaluation that a result of a Cluster or of one of its objects names, a Machine passing its threshold before its Cluster among them", () => {
    expect(nextChangeOf(3000, [at(2000), at(undefined), at(500)], 1000)).toBe(2000);
    expect(nextChangeOf(3000, [], 1000)).toBe(3000);
    expect(nextChangeOf(undefined, [at(4000)], 1000)).toBe(4000);
    expect(nextChangeOf(900, [at(1000)], 1000)).toBeUndefined();
  });
});

// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import { DEFINITIONS, DEV_CLUSTERS, hostObject, serve } from "../../../test/host-stores";
import { OVERVIEW_GROUPS } from "../../common/views/overview-counts";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { ClustersPage } from "./clusters-page-v1beta2";
import { OVERVIEW_COLUMNS, OVERVIEW_TABLE_ID, OVERVIEW_TITLE, OverviewPage } from "./overview-page";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, FakeStore, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0006, "Tests", "Unit", `overview-page.test.tsx` (P1 to P16), on the stub of the SDK, which gives
// the `StatusCard`, the `PieChart`, `getOverviewStyle()` and the active theme as the host declares them: the page with
// its title and its header; the states of P15; the list with the spinner of the host and no row until the first pass
// of the evaluation of the Machines ends; the panels as charts and as cards, by the choice of the user; the props of
// each card and the datasets of each ring, in the colors of the active theme; the list layout with its id, its stores,
// no selection and no menu, sorted at first by Condition, its header with no namespace filter; the buttons of the
// filter and the address that each door writes; "Why", "What is changing" and the providers; the details over the
// page; and an error held in its part. The slices of the evaluation are queued through the function that the case
// gives in the place of a frame of the browser.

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

async function loadEvery(namespaces: string[]) {
  const props = lastLayout();

  await act(async () => {
    await Promise.all(
      [props.store, ...props.dependentStores].map((adapter) =>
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
  });

  it("says that it is checking while the host has not registered the API of the Clusters", () => {
    render(pageOf());

    expect(screen.getByTestId("capi-overview-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
  });
});

describe("the list (P6, P7, P12)", () => {
  it("shows the spinner of the host and no row until the first pass of the evaluation of the Machines ends, whatever the value of show, then the rows of its filter", async () => {
    const show = param("all");

    await opened(["healthy", "rolling-out"], show);

    // The first pass waits for its slices.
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
    expect(screen.queryByTestId("host-list-namespace-filter")).toBeNull();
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
    act(() => host.setOverviewStyle("cards"));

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
    fireEvent.click(buttons[7]);
    expect(show.set).toHaveBeenLastCalledWith("all");
    fireEvent.click(screen.getAllByTestId("capi-overview-filter")[7]);
    expect(show.clear).toHaveBeenCalled();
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
});

describe("the reads of the page (P3, P20)", () => {
  it("are the kinds of the list of the page of the Clusters, from the one function of page-stores.ts, and the source of the mounted page while it is mounted", async () => {
    await opened(["healthy"]);

    const overview = lastLayout().dependentStores.map((adapter) => adapter.api.apiBase);
    const source = mountedPageSource();

    expect(source).toBeDefined();
    cleanup();
    expect(mountedPageSource()).toBeUndefined();
    layout.mockClear();
    render(<ClustersPage params={{}} extension={EXTENSION} />);
    await loadEvery(["freelens-capi-healthy"]);
    expect(lastLayout().dependentStores.map((adapter) => adapter.api.apiBase)).toEqual(overview);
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
});

describe("an error in one part (P15)", () => {
  it("shows the error page in that part alone, the others drawn", async () => {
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

// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  DEV_DEFINITIONS,
  definition,
  FakeStore,
  hostObject,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { heldProvidersRead } from "../reads/providers-read";
import { COLUMNS, MachinesPage, TABLE_ID } from "./machines-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0008, "Tests", "Unit", `machines-page-v1beta2.test.tsx`, the part of the first pull request: the
// props that the layout of the host gets, the reads through the adapters of the page, the rows of the fixtures in the
// default order of P3, the four cases of SPEC-0004, P20 for the kind Machine, the states that are not the happy one,
// the read of the providers, the links of the Cluster column, and the minimal details that the name opens with their
// focus (SPEC-0004, P6, P13, P15). The filter of P2, the sections of P1 and the stores of P7 come with the second pull
// request. The layout of the stub records its props and renders the parts where the host calls back into the page; the
// subscription is the host's, which the stub does not run: the test drives the loads through the adapters, as the host
// would.

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isReady: boolean;
  isSelectable: boolean;
  hasDetailsView?: boolean;
  onDetails?: (machine: HostObject) => void;
  renderItemMenu: unknown;
  addRemoveButtons: { onRemove?: unknown };
  subscribeStores?: boolean;
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((machine: HostObject) => unknown[])[];
  sortingCallbacks: Record<string, (machine: HostObject) => unknown>;
  renderTableHeader: unknown[];
  tableProps: { sortByDefault?: { sortBy?: string; orderBy?: string }; noItems?: unknown };
  customizeHeader?: unknown;
};

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
  subscribe(opts: unknown): () => void;
}

const layout = Renderer.Component.KubeObjectListLayout;

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const HEALTHY = "freelens-capi-healthy";
const WITHOUT_NODE = "freelens-capi-without-node";
const NO_STATUS = "freelens-capi-no-status";
// The Machines of healthy and of machine-without-node, in the default order of P3: the Machines of one Cluster
// together, its control plane first, then by name.
const ORDER = [
  "freelens-capi-healthy-d2lgq-zqlcx",
  "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
  "freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
  "freelens-capi-without-node-glvg7-tjzjx",
  "freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn",
  "freelens-capi-without-node-without-node-h5zrd",
];
const CONTROL_PLANE = `${HEALTHY}/freelens-capi-healthy-d2lgq-zqlcx`;

function detailsParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: () => runInAction(() => value.set("")),
  };
}

function pageOf(param = detailsParam()) {
  return (
    <MachinesPage
      params={{ details: param as unknown as Extensions.Navigation.PageParam<string> }}
      extension={EXTENSION}
    />
  );
}

function lastLayout(): LayoutProps {
  const calls = layout.mock.calls;

  return calls[calls.length - 1][0] as unknown as LayoutProps;
}

function adaptersOf(props: LayoutProps): Adapter[] {
  return [props.store, ...props.dependentStores];
}

async function loadEvery(namespaces: string[], onlyKinds?: string[]) {
  const props = lastLayout();

  await act(async () => {
    await Promise.all(
      adaptersOf(props)
        .filter((adapter) => onlyKinds === undefined || onlyKinds.includes(adapter.api.kind))
        .map((adapter) =>
          adapter.loadAll({ namespaces, reqInit: { signal: new AbortController().signal }, onLoadFailure: vi.fn() }),
        ),
    );
  });
}

function select(namespaces: string[], selectedAll = false) {
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = selectedAll ? namespaces : [...new Set([...namespaces, "default"])];
    host.context.hasSelectedAll = selectedAll;
  });
}

// The objects of a state of the fixtures in the stores of the host, as it holds them.
function hold(stores: Partial<Record<ApiName, FakeStore>>, states: string[]) {
  const objects = states.flatMap((state) => fixtureSet(state));
  const kinds: Record<string, ApiName> = {
    Cluster: "clusters",
    Machine: "machines",
    MachineHealthCheck: "healthChecks",
  };

  for (const [kind, name] of Object.entries(kinds)) {
    stores[name]?.set(
      ofKind<KubeObject>(objects, kind).map((object) => hostObject(object as unknown as Record<string, unknown>)),
    );
  }
}

const refused = (namespace: string) =>
  new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machines", {
    cause: {
      kind: "Status",
      code: 403,
      message: `machines.cluster.x-k8s.io is forbidden: cannot list resource "machines" in the namespace "${namespace}"`,
    },
  });

// The page with the Machines of healthy and of machine-without-node read, every store loaded.
async function opened(value = "", states = ["healthy", "machine-without-node"], namespaces = [HEALTHY, WITHOUT_NODE]) {
  const stores = serve();
  const param = detailsParam(value);

  hold(stores, states);
  select(namespaces);
  render(pageOf(param));
  await loadEvery(namespaces);
  return { stores, param };
}

function nameOf(address: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-machine]")].find(
    (button) => button.dataset.capiMachine === address,
  );

  if (found === undefined) throw new Error(`No name ${address}`);
  return found;
}

function title(): string | null {
  return within(screen.getByTestId("capi-machine-details")).getByTestId("host-drawer-title").textContent;
}

function cellsOf(testId: string): string[] {
  return screen.getAllByTestId("host-row").map((row) => within(row).getByTestId(testId).textContent ?? "");
}

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (SPEC-0008, The list; SPEC-0004, P5, P19)", () => {
  it("gets no selection, no menu of the host but an empty cell of the menu in each row, the details of the extension on a click, and the Cluster column as its default sort (P3)", async () => {
    await opened();

    const props = lastLayout();
    const [row] = screen.getAllByTestId("host-row");

    expect(props.tableId).toBe(TABLE_ID);
    expect(props.tableId).toBe("clusterApiMachinesTable");
    expect(props.renderHeaderTitle).toBe("Machines");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu).toBeTypeOf("function");
    expect((props.renderItemMenu as (item: HostObject) => unknown)(props.items[0])).toBeNull();
    expect(within(row).getByTestId("host-row-menu").childNodes).toHaveLength(0);
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(props.hasDetailsView).toBeUndefined();
    expect(props.onDetails).toBeTypeOf("function");
    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "cluster", orderBy: "asc" });
  });

  it("gets a title for each column in a flat badge of the host, the ten columns of the spec in their order (SPEC-0004, P7)", () => {
    const titles = [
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
    ];

    expect(COLUMNS.map(({ title }) => [title.type, title.props])).toEqual(
      titles.map((title) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-machines-head", children: title },
      ]),
    );
  });

  it("gets as its stores the adapters of the Machines, of the Clusters, of the MachineHealthChecks and of the kinds of P8 that the rows name, no owner and no kind of the operator among them, and loads nothing itself", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
    const devMachines = new FakeStore(TREE_APIS.devMachines);

    host.registerApi(TREE_APIS.devMachines, devMachines);
    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    // The page loads and subscribes nothing itself: the layout does, through the host (SPEC-0004, P19).
    for (const store of Object.values(stores)) {
      expect(store?.loadAll).not.toHaveBeenCalled();
      expect(store?.subscribe).not.toHaveBeenCalled();
    }
    expect(devMachines.loadAll).not.toHaveBeenCalled();
    await loadEvery([HEALTHY], ["Machine"]);

    const props = lastLayout();

    expect(props.store.api.kind).toBe("Machine");
    expect(props.dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "DevMachine",
    ]);
    expect(props.subscribeStores).toBeUndefined();
    expect(adaptersOf(props).some((adapter) => adapter.api.kind === "CustomResourceDefinition")).toBe(false);
  });

  it("searches the fields that getSearchFields() of the host gives and the words that the columns show (P3)", async () => {
    await opened("", ["healthy"], [HEALTHY]);

    const props = lastLayout();
    const machine = props.items.find((item) => item.getName() === ORDER[0]) as HostObject;
    const words = props.searchFilters.flatMap((filter) => filter(machine));

    expect(words).toEqual(expect.arrayContaining(machine.getSearchFields()));
    expect(words).toEqual(
      expect.arrayContaining([HEALTHY, "Control plane", "freelens-capi-healthy-d2lgq-zqlcx", "v1.37.0", "Healthy"]),
    );
  });
});

describe("the rows of the list (SPEC-0008, The list, P3, P4)", () => {
  it("show the Machines of the namespaces loaded, sorted by the Cluster column in the triple Cluster, Role, name, the control plane first", async () => {
    await opened();

    const props = lastLayout();
    const sorted = [...props.items].sort((a, b) => {
      const [x, y] = [a, b].map((item) => props.sortingCallbacks.cluster(item) as string[]);

      for (let index = 0; index < 3; index++) if (x[index] !== y[index]) return x[index] < y[index] ? -1 : 1;
      return 0;
    });

    expect(props.items).toHaveLength(6);
    expect(sorted.map((item) => item.getName())).toEqual(ORDER);
    expect(props.sortingCallbacks.cluster(sorted[0])).toEqual([HEALTHY, "0", ORDER[0]]);
    expect(props.sortingCallbacks.role(sorted[0])).toBe(0);
    expect(props.sortingCallbacks.role(sorted[1])).toBe(1);
  });

  it("show each cell on one line with its tooltip: the Cluster as a link, the role, the Node or N/A with why, the version, the marks of the status model and the headline of Ready", async () => {
    await opened();

    const rows = screen.getAllByTestId("host-row");
    const byName = Object.fromEntries(
      rows.map((row) => [within(row).getByTestId("capi-machine-name").textContent, row] as const),
    );
    const noNode = byName[ORDER[5]];
    const controlPlane = byName[ORDER[0]];

    expect(cellsOf("capi-machine-role").sort()).toEqual([
      "Control plane",
      "Control plane",
      "Worker",
      "Worker",
      "Worker",
      "Worker",
    ]);
    expect(within(controlPlane).getByTestId("capi-machine-cluster-link").textContent).toBe(HEALTHY);
    expect(within(controlPlane).getByTestId("capi-machine-node").textContent).toBe(ORDER[0]);
    expect(within(controlPlane).getByTestId("capi-machine-version").textContent).toBe("v1.37.0");
    expect(within(controlPlane).getByTestId("capi-machine-health").textContent).toBe("Healthy");
    expect(within(controlPlane).getByTestId("capi-machine-status").textContent).toBe("Ready");
    expect(
      within(controlPlane)
        .getAllByTestId("capi-machine-activity")
        .map((mark) => mark.textContent),
    ).toEqual(["Idle"]);
    // The Machine without a Node: N/A, with the reason and the message of NodeReady (fact 5).
    expect(within(noNode).getByTestId("capi-machine-node").textContent).toBe("N/A");
    expect(within(noNode).getByTestId("capi-machine-node-tooltip").textContent).toMatch(/^No Node: NodeReady is /);
    expect(within(noNode).getByTestId("capi-machine-node-tooltip").textContent).toMatch(/Waiting for a Node/);
  });

  it("say N/A in the Status of a Machine with no Ready, with not written yet in its tooltip (SPEC-0008, The list)", async () => {
    await opened("", ["no-status"], [NO_STATUS]);

    const [row] = screen.getAllByTestId("host-row");

    expect(within(row).getByTestId("capi-machine-status").textContent).toBe("N/A");
    expect(within(row).getByTestId("capi-machine-status-tooltip").textContent).toBe("Ready is not written yet");
  });

  it("sort the Node by its name with none last, the Version by its rank, the Condition by the order of the healths and the Status by its text, through the callbacks (P3; SPEC-0004, P28)", async () => {
    await opened();

    const props = lastLayout();
    const byName = Object.fromEntries(props.items.map((item) => [item.getName(), item] as const));
    const controlPlane = byName[ORDER[0]];
    const noNode = byName[ORDER[5]];

    expect(props.sortingCallbacks.node(controlPlane)).toBe(ORDER[0]);
    expect(props.sortingCallbacks.node(noNode)).toBe("\uffff");
    expect(props.sortingCallbacks.version(controlPlane)).toBe(0);
    expect(props.sortingCallbacks.activity(controlPlane)).toBeTypeOf("number");
    // Healthy last among the healths; the Machine without a Node reads Unknown (SPEC-0004, P28).
    expect(props.sortingCallbacks.condition(controlPlane)).toBe(3);
    expect(props.sortingCallbacks.condition(noNode)).toBe(2);
    expect(props.sortingCallbacks.status(controlPlane)).toBe("Ready");
    expect(props.sortingCallbacks.status(noNode)).toMatch(/^NodeHealthy: Waiting for a Node/);
  });

  it("sort the Version on the version wanted, not on the one that the kubelet reports (SPEC-0008, P9)", async () => {
    const states = "freelens-capi-machine-states";
    const upgrading = "freelens-capi-upgrading";

    await opened("", ["machine-states", "upgrading"], [states, upgrading]);

    const props = lastLayout();
    const byName = Object.fromEntries(props.items.map((item) => [item.getName(), item] as const));
    const version = (name: string) => props.sortingCallbacks.version(byName[name]);

    // The worker whose kubelet reports v1.36.4 under v1.37.0 ranks with the Machines that want v1.37.0, after a
    // Machine that wants v1.36.4.
    expect(version(`${states}-md-0-h6t4w-n8vkb-9tqlz`)).toBe(version(`${states}-x7k2p-s2dzf`));
    expect(version(`${upgrading}-52g8b-2xtlv`)).toBe(version(`${states}-x7k2p-s2dzf`));
    expect(version(`${upgrading}-52g8b-xr8w4`)).toBe(0);
    expect(version(`${states}-md-0-h6t4w-n8vkb-9tqlz`)).toBe(1);
  });

  it("open the details of the Cluster on the page of the Clusters from the link of the Cluster column, and stop the click at it (SPEC-0004, P6)", async () => {
    const { param } = await opened();
    const [row] = screen.getAllByTestId("host-row");

    fireEvent.click(within(row).getByTestId("capi-machine-cluster-link"));

    expect(host.navigateExtension.mock.calls).toStrictEqual([["clusters", { details: `${HEALTHY}/${HEALTHY}` }]]);
    expect(param.set).not.toHaveBeenCalled();
  });

  it("show the Cluster as text with why, and the spinner in the place of the marks of state, while the Clusters of the namespace load (SPEC-0004, P19)", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY], ["Machine", "MachineHealthCheck"]);

    const [row] = screen.getAllByTestId("host-row");

    expect(within(row).queryByTestId("capi-machine-cluster-link")).toBeNull();
    expect(within(row).getByTestId("capi-machine-cluster").textContent).toBe(HEALTHY);
    expect(within(row).getByTestId("capi-machine-cluster-tooltip").textContent).toBe(
      "The Clusters of this namespace are still loading.",
    );
    expect(within(row).queryByTestId("capi-machine-health")).toBeNull();
    expect(within(row).queryAllByTestId("capi-machine-activity")).toEqual([]);
  });

  it("show the Cluster as text when the cluster serves no Cluster, and keep the cells of the domain", async () => {
    const stores = serve(["machines", "healthChecks"]);

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);

    const [row] = screen.getAllByTestId("host-row");

    expect(lastLayout().dependentStores.map((adapter) => adapter.api.kind)).toEqual(["MachineHealthCheck"]);
    expect(within(row).getByTestId("capi-machine-cluster-tooltip").textContent).toBe(
      "This cluster serves no Cluster at cluster.x-k8s.io/v1beta2.",
    );
    expect(within(row).getByTestId("capi-machine-role").textContent).toBe("Control plane");
    expect(within(row).getByTestId("capi-machine-node").textContent).toBe(ORDER[0]);
    // The read of the providers waits for the API of the Clusters (SPEC-0006, P20): the marks of state show the
    // spinner, never a mark computed without the controllers.
    expect(within(row).queryByTestId("capi-machine-health")).toBeNull();
  });
});

describe("the details of the extension (SPEC-0004, P6, P13, P15; decided while implementing)", () => {
  it("make the name of a row a button, which opens the details of its Machine with the metadata of the host and the Status section, and stops at it", async () => {
    const { param } = await opened();
    const name = nameOf(CONTROL_PLANE);

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    expect(screen.queryByTestId("capi-machine-details")).toBeNull();

    fireEvent.click(name);

    expect(param.get()).toBe(CONTROL_PLANE);
    expect(param.set).toHaveBeenCalledTimes(1);
    expect(title()).toBe("Machine: freelens-capi-healthy-d2lgq-zqlcx");
    expect(screen.getByTestId("capi-details-section-metadata")).toBeDefined();
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.getByTestId("capi-details-ready").textContent).toContain("Ready: True, Ready");
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(
      "KubeadmControlPlane freelens-capi-healthy-d2lgq",
    );

    fireEvent.click(screen.getByTestId("capi-machine-details-close"));

    expect(param.get()).toBe("");
    expect(screen.queryByTestId("capi-machine-details")).toBeNull();
  });

  it("open the details on a click on a row, and the Machine that the parameter names", async () => {
    const { param } = await opened(CONTROL_PLANE);

    expect(title()).toBe("Machine: freelens-capi-healthy-d2lgq-zqlcx");

    fireEvent.click(screen.getAllByTestId("host-row")[1]);

    expect(param.get()).toMatch(new RegExp(`^${HEALTHY}/`));
    expect(screen.getAllByTestId("capi-machine-details")).toHaveLength(1);
  });

  it("say that a value that is not <namespace>/<name> names no Machine, as written, that a Machine of a namespace outside the filter is not read, and that a Machine not found in a namespace read is not there", async () => {
    const { param } = await opened("not-a-machine");

    expect(title()).toBe("Machine");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no Machine: the value of details is "not-a-machine", which is not <namespace>/<name>.',
    );

    act(() => param.set("freelens-capi-paused/some-machine"));
    expect(screen.getByTestId("capi-details-outside").textContent).toBe(
      "The namespace freelens-capi-paused is not selected in the namespace filter, so the page has not read it.",
    );

    act(() => param.set(`${HEALTHY}/some-machine`));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No Machine ${HEALTHY}/some-machine is in the namespace ${HEALTHY}, which was read.`,
    );
  });

  it("keep what the details showed of a Machine that is not there any more, and say so", async () => {
    const { stores } = await opened(CONTROL_PLANE);

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");

    act(() => stores.machines?.set(stores.machines.items.filter((item) => item.getName() !== ORDER[0])));

    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.getAllByTestId("host-row")).toHaveLength(5);
  });

  it("give the focus back to the name on the close icon, on Escape, and on a click outside that leaves the focus on the body", async () => {
    await opened();
    nameOf(CONTROL_PLANE).focus();
    fireEvent.click(nameOf(CONTROL_PLANE));

    const close = screen.getByTestId("capi-machine-details-close");

    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);
    expect(screen.queryByTestId("capi-machine-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(CONTROL_PLANE));

    fireEvent.click(nameOf(`${HEALTHY}/${ORDER[1]}`));
    nameOf(CONTROL_PLANE).focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-machine-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(`${HEALTHY}/${ORDER[1]}`));

    fireEvent.click(nameOf(CONTROL_PLANE));
    (document.activeElement as HTMLElement | null)?.blur();

    const heading = within(screen.getByTestId("host-header")).getByRole("heading");

    fireEvent.mouseDown(heading);
    fireEvent.click(heading);
    expect(screen.queryByTestId("capi-machine-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(CONTROL_PLANE));
  });

  it("keep the focus on the search after a click on it, which closes the details", async () => {
    await opened();
    fireEvent.click(nameOf(CONTROL_PLANE));

    const search = screen.getByTestId("host-search") as HTMLInputElement;

    fireEvent.mouseDown(search);
    search.focus();
    fireEvent.click(search);

    expect(screen.queryByTestId("capi-machine-details")).toBeNull();
    expect(document.activeElement).toBe(search);
  });

  it("show the error page in the details alone when they throw, and leave the list", async () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation(() => {
      throw new TypeError("the metadata failed");
    });
    onTestFinished(() => {
      if (metadata !== undefined) Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });
    await opened(CONTROL_PLANE);

    expect(
      within(screen.getByTestId("capi-machine-details")).getByText("TypeError: the metadata failed"),
    ).toBeDefined();
    expect(screen.getAllByTestId("host-row")).toHaveLength(6);
  });
});

describe("the states of the page (SPEC-0004, P20, P25, P26, P34)", () => {
  it("say, under the title alone, that the host is checking, that Cluster API is not installed, or that it serves Machines at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-machines-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Machines");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    runInAction(() => {
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machines-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no Machine at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [definition("machines.cluster.x-k8s.io", "cluster.x-k8s.io", "Machine")];
    });
    host.registerApi({
      ...APIS.machines,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/machines",
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machines-older").textContent).toMatch(/serves Machines at v1beta1 alone/);
  });

  it("follows when the host registers the API of Machines after the page rendered", () => {
    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, definition("machines.cluster.x-k8s.io", "cluster.x-k8s.io", "Machine")];
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machines-checking")).toBeDefined();

    act(() => {
      serve();
    });

    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("say Empty with the words of the spec once the list is ready with no row, and the spinner of the host before", async () => {
    const stores = serve();

    select([HEALTHY]);
    render(pageOf());
    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(lastLayout().tableProps.noItems).toBeUndefined();

    await loadEvery([HEALTHY]);

    expect(screen.getByTestId("capi-machines-empty").textContent).toBe("No Machines in the selected namespaces");
    expect(stores.machines?.items).toHaveLength(0);
  });

  it("say Restricted once in the place of the rows, with the permission on machines, and not counted in the header", async () => {
    const stores = serve();

    select([HEALTHY, WITHOUT_NODE]);
    render(pageOf());
    stores.machines && (stores.machines.failures = [refused(HEALTHY), refused(WITHOUT_NODE)]);
    await loadEvery([HEALTHY, WITHOUT_NODE], ["Machine"]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /You may not list the Machines of the namespaces that the filter selects/,
    );
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /get, list and watch on machines of cluster.x-k8s.io/,
    );
    expect(within(screen.getByTestId("host-header")).getByTestId("capi-machines-not-counted").textContent).toBe(
      "not counted",
    );
  });

  it("say Partial over the list when rows remain, and Failed in the place of the rows when every namespace failed", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select([HEALTHY, WITHOUT_NODE]);
    render(pageOf());
    stores.machines && (stores.machines.failures = [refused(WITHOUT_NODE)]);
    await loadEvery([HEALTHY, WITHOUT_NODE]);

    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(/The Machines could not all be read/);
    expect(screen.getAllByTestId("host-row")).toHaveLength(3);
    cleanup();

    const again = serve();

    select([HEALTHY, WITHOUT_NODE]);
    render(pageOf());
    again.machines && (again.machines.failures = [refused(HEALTHY), new Error("Failed to load: timeout")]);
    await loadEvery([HEALTHY, WITHOUT_NODE], ["Machine"]);

    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/The Machines could not be read/);
    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/timeout/);
  });

  it("leave out of a refresh that failed, the reload after a 410, what it could not read, and say when and why (P26)", async () => {
    const { stores } = await opened("", ["healthy"], [HEALTHY]);

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });

    const subscribed = stores.machines?.subscribe.mock.calls[0][0] as { onLoadFailure: (error: unknown) => void };

    act(() => {
      stores.machines?.set([]);
      subscribed.onLoadFailure(new Error("Failed to load", { cause: new Error("socket hang up") }));
    });

    expect(screen.queryAllByTestId("host-row")).toHaveLength(0);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(
      /The Machines could not be read again, at/,
    );
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/socket hang up/);
  });

  it("say what the model leaves out when the Clusters are held back, and keep the rows with the Cluster column as text", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    stores.clusters &&
      (stores.clusters.failures = [
        new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/clusters", {
          cause: { kind: "Status", code: 403, message: "clusters.cluster.x-k8s.io is forbidden" },
        }),
      ]);
    await loadEvery([HEALTHY]);

    const [row] = screen.getAllByTestId("host-row");

    expect(screen.getAllByTestId("host-row")).toHaveLength(3);
    expect(screen.getByTestId("capi-notice-kind-Cluster").textContent).toMatch(/the Cluster column is text/);
    expect(within(row).queryByTestId("capi-machine-cluster-link")).toBeNull();
    expect(within(row).getByTestId("capi-machine-cluster-tooltip").textContent).toMatch(/held back/);
  });
});

describe("the read of the providers on the page (SPEC-0006, P20)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";

  function deploymentOf(available: "True" | "False", availableReplicas?: number) {
    return {
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: {
        name: "capi-controller-manager",
        namespace: "capi-system",
        uid: "uid-capi-controller-manager",
        resourceVersion: "1",
        selfLink: "/apis/apps/v1/namespaces/capi-system/deployments/capi-controller-manager",
        labels: { "cluster.x-k8s.io/provider": "cluster-api" },
      },
      status: {
        ...(availableReplicas === undefined ? {} : { availableReplicas }),
        conditions: [
          {
            type: "Available",
            status: available,
            reason: available === "True" ? "MinimumReplicasAvailable" : "MinimumReplicasUnavailable",
            lastTransitionTime: "2025-12-31T23:30:00Z",
          },
        ],
      },
    };
  }

  async function withProviders(deployments: object[], failures: { namespace: string; error: unknown }[] = []) {
    const stores = serve();

    hold(stores, ["healthy"]);
    runInAction(() => {
      host.context.contextNamespaces = [HEALTHY];
      host.context.allNamespaces = ["capi-system", "default", HEALTHY];
      host.context.hasSelectedAll = false;
      host.context.isLoadingAll = (namespaces: string[]) =>
        ["capi-system", "default", HEALTHY].every((namespace) => namespaces.includes(namespace));
      host.context.isGlobalWatchEnabled = () => true;
    });
    host.cluster.set(DEPLOYMENTS, { items: deployments, failures });
    render(pageOf());
    await loadEvery([HEALTHY]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
  }

  const condition = () => within(screen.getAllByTestId("host-row")[0]).getByTestId("capi-machine-condition-tooltip");

  it("is held while the page is mounted and let go as it unmounts", async () => {
    await withProviders([deploymentOf("True", 1)]);

    expect(heldProvidersRead()).toBeDefined();
    expect(heldProvidersRead()?.holders).toBe(1);
    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });

  it("marks the rows stale for a Deployment of cluster-api not available, with the provider and the reason in the tooltip", async () => {
    await withProviders([deploymentOf("False")]);

    expect(within(screen.getAllByTestId("host-row")[0]).getByTestId("capi-machine-stale")).toBeDefined();
    expect(condition().textContent).toContain(
      "Stale: Controller not available, cluster-api: MinimumReplicasUnavailable, since 2025-12-31T23:30:00Z",
    );
  });

  it("marks nothing for a Deployment that is available", async () => {
    await withProviders([deploymentOf("True", 1)]);

    expect(within(screen.getAllByTestId("host-row")[0]).queryByTestId("capi-machine-stale")).toBeNull();
  });

  it("draws every row, with no mark and no notice over the list, when the read is refused", async () => {
    const refusal = () =>
      new Error(`Failed to load ${DEPLOYMENTS}`, {
        cause: { kind: "Status", code: 403, message: "deployments.apps is forbidden", reason: "Forbidden" },
      });

    await withProviders(
      [deploymentOf("False")],
      [
        { namespace: "", error: refusal() },
        { namespace: HEALTHY, error: refusal() },
      ],
    );

    expect(screen.getAllByTestId("host-row")).toHaveLength(3);
    expect(cellsOf("capi-machine-health")).toEqual(["Healthy", "Healthy", "Healthy"]);
    expect(screen.queryAllByTestId("capi-machine-stale")).toEqual([]);
    expect(
      screen.queryAllByRole("status").filter((notice) => notice.dataset.testid?.startsWith("capi-notice-")),
    ).toEqual([]);
  });
});

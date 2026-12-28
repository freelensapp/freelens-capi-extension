// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { DEFAULT_ORDER, EXPECTED_MACHINES, MACHINE_STATES } from "../../../integration/__tests__/machine-expectations";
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
  OTHER_CONTROL_PLANE_API,
  OTHER_CONTROL_PLANE_DEFINITION,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { machineDetailsOf } from "../../common/views/machine-details";
import { OWNER_KINDS } from "../../common/views/owner-address";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import styles from "./machines-page.module.scss";
import { COLUMNS, MachinePageSource, MachinesPage, TABLE_ID } from "./machines-page-v1beta2";
import { viewDoors } from "./view-doors";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ExpectedMachine } from "../../../integration/__tests__/machine-expectations";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The function of the details of a Machine, as its view imports it, which a case makes throw (SPEC-0004, P15).
vi.mock("../../common/views/machine-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-details")>();

  return { ...actual, machineDetailsOf: vi.fn(actual.machineDetailsOf) };
});

// The cases of SPEC-0008, "Tests", "Unit", `machines-page-v1beta2.test.tsx`, the part of the first pull request: the
// props that the layout of the host gets, the reads through the adapters of the page, the rows of the fixtures in the
// default order of P3, the four cases of SPEC-0004, P20 for the kind Machine, the states that are not the happy one,
// the read of the providers, the links of the Cluster column, and the details that the name opens with their focus
// (SPEC-0004, P6, P13, P15). And the part of the second: the filter of P2, by the parameter `cluster`, with its
// chip in the header, removed by a click and by the press that Enter and Space make of a button, the words of the Empty
// state with the filter, the owner kinds and the control planes among the stores of the layout, the reads that the
// page publishes for the panel of a Machine (P7), the marks of the Node and of the Version before their text, the
// sections of the details in the drawer, the details of a Machine whose namespace the page does not read, by their
// address, through the stores of P7, and their end when the Machine is deleted, and the links of the sections Place,
// Bootstrap and Infrastructure, to the details of the host when the object is in a store of P8 (SPEC-0004, P18). The
// layout of the stub records its props and renders the parts where the host calls back into the page; the subscription
// is the host's, which the stub does not run: the test drives the loads through the adapters, as the host would. And
// the part of the third: the rows of the fixture set of P9, `machine-states`, in the default order, with the cells that
// the session of the Machines expects of them, the filter of P2 on its Cluster, and the marks of the Node and of the
// Version on its Machines.
//
// And the cases that SPEC-0010 adds with its second pull request (P3, P14; SPEC-0009, P10, P15): the filter by the
// owner of the Machines, by the parameter `owner`, with the MachinePools of the fixture sets `machine-pools` and
// `machine-pool-without-machines`, its chip beside that of the Cluster, both filters together, what the list says for
// each value that gives no row, the owner of a Machine that is a MachinePool, a link to the details of that pool on
// its page, and the doors that every view of the extension takes from `view-doors.ts`.
//
// And those of SPEC-0011 with its fourth pull request (P11): the same filter with a KubeadmControlPlane and with a
// control plane of another provider that a Cluster names, and the owner of a control plane Machine, a link to the
// details of that control plane on its page.
//
// And those of SPEC-0009 with its sixth pull request (P10, P11, P15): the same filter with a MachineDeployment, whose
// Machines are found through the MachineSets that the page read, and what the page says while it has not read them, and
// with a MachineSet, and the owner of a worker Machine, a link to the details of that MachineSet on its page.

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

// A parameter of the page as the host gives it, with its writes recorded: `details`, `cluster` (P2), and `owner`
// (SPEC-0009, P10).
function detailsParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

type Param = ReturnType<typeof detailsParam>;

// The page with its parameter `details` alone, as a case of the list gives it, or with `cluster`, `owner`,
// `health-check` and `drain-rule` too.
function pageOf(param = detailsParam(), cluster?: Param, owner?: Param, check?: Param, rule?: Param) {
  return (
    <MachinesPage
      params={{
        details: param as unknown as Extensions.Navigation.PageParam<string>,
        ...(cluster === undefined ? {} : { cluster: cluster as unknown as Extensions.Navigation.PageParam<string> }),
        ...(owner === undefined ? {} : { owner: owner as unknown as Extensions.Navigation.PageParam<string> }),
        ...(check === undefined ? {} : { "health-check": check as unknown as Extensions.Navigation.PageParam<string> }),
        ...(rule === undefined ? {} : { "drain-rule": rule as unknown as Extensions.Navigation.PageParam<string> }),
      }}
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
    MachineDrainRule: "drainRules",
    MachineSet: "machineSets",
    MachineDeployment: "machineDeployments",
    MachinePool: "machinePools",
    KubeadmControlPlane: "kubeadmControlPlanes",
  };

  for (const [kind, name] of Object.entries(kinds)) {
    stores[name]?.set(
      ofKind<KubeObject>(objects, kind).map((object) => hostObject(object as unknown as Record<string, unknown>)),
    );
  }
}

// The kinds of owner that the page takes whatever it read, as the words of a value that names another kind list them.
const TAKEN = OWNER_KINDS.map(({ group, kind }) => `${kind} of ${group}`).join(", ");

// Namespaces that a filter selects beside that of healthy: with them the stores of the page, seven and one more once the
// Clusters are read, would take more watches than its budget (SPEC-0004, P19).
const MORE = Array.from({ length: 39 }, (_, index) => `more-${index + 1}`);

// The namespaces that the frame knows, and those of them that the filter selects, with what the host answers from them.
function selectAmong(known: string[], namespaces: string[]) {
  runInAction(() => {
    host.context.allNamespaces = known;
    host.context.contextNamespaces = namespaces;
    host.context.hasSelectedAll = false;
    host.context.isLoadingAll = (asked) => known.length > 1 && known.every((namespace) => asked.includes(namespace));
  });
}

const refused = (namespace: string) =>
  new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machines", {
    cause: {
      kind: "Status",
      code: 403,
      message: `machines.cluster.x-k8s.io is forbidden: cannot list resource "machines" in the namespace "${namespace}"`,
    },
  });

// The page with the Machines of healthy and of machine-without-node read, every store loaded; with a value of
// `cluster`, the page with the filter of P2.
async function opened(
  value = "",
  states = ["healthy", "machine-without-node"],
  namespaces = [HEALTHY, WITHOUT_NODE],
  filter?: string,
) {
  const stores = serve();
  const param = detailsParam(value);
  const cluster = detailsParam(filter ?? "");

  hold(stores, states);
  select(namespaces);
  render(pageOf(param, filter === undefined ? undefined : cluster));
  await loadEvery(namespaces);
  // The kinds of control plane join the stores of the layout once the Clusters are read: their first load.
  await loadEvery(namespaces, ["KubeadmControlPlane"]);
  return { stores, param, cluster };
}

function chip(): HTMLButtonElement | null {
  return screen.queryByTestId("capi-machines-cluster-chip") as HTMLButtonElement | null;
}

function rowNames(): string[] {
  return screen.queryAllByTestId("host-row").map((row) => within(row).getByTestId("capi-machine-name").textContent);
}

function nameOf(address: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-machine]")].find(
    (button) => button.dataset.capiMachine === address,
  );

  if (found === undefined) throw new Error(`No name ${address}`);
  return found;
}

// Without the toolbar, which stands after the title.
function title(): string | null | undefined {
  return within(screen.getByTestId("capi-machine-details")).getByTestId("host-drawer-title").firstChild?.textContent;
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

    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((title) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-machines-head", children: title },
      ]),
    );
  });

  it("gets as its stores the adapters of the Machines, of the Clusters, of the MachineHealthChecks, of the MachineDrainRules, of the owner kinds, of the kinds of control plane that the Clusters read name and of the kinds of P8 that the rows name, no kind of the operator among them, and loads nothing itself (SPEC-0008, What the view reads)", async () => {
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
    // The owner kinds of a Machine among them, whatever the rows; no control plane yet, since no Cluster is read.
    expect(props.dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "MachineDrainRule",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "DevMachine",
    ]);
    expect(props.subscribeStores).toBeUndefined();
    expect(adaptersOf(props).some((adapter) => adapter.api.kind === "CustomResourceDefinition")).toBe(false);

    // The Cluster of healthy, once read, names its control plane, a KubeadmControlPlane, at the version of its contract.
    await loadEvery([HEALTHY], ["Cluster"]);

    expect(lastLayout().dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Cluster",
      "MachineHealthCheck",
      "MachineDrainRule",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "DevMachine",
    ]);
    expect(lastLayout().dependentStores.every((adapter) => adapter.api.kind !== "CoreProvider")).toBe(true);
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
    // `Ready` with its message, under the id of the summary that every view of the extension gives the condition that
    // sums an object up.
    expect(screen.getByTestId("capi-details-summary").textContent).toContain("Ready: True, Ready");
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(
      "KubeadmControlPlane freelens-capi-healthy-d2lgq",
    );
    // After the metadata, the sections that every view of a Machine shares (SPEC-0008, P1), those that have something
    // to show of a control plane Machine that runs: no Deletion and no Taints.
    expect(
      [...screen.getByTestId("capi-machine-details-view").querySelectorAll("[data-testid*='-section-']")].map(
        (section) => section.getAttribute("data-testid"),
      ),
    ).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-machine-section-place",
      "capi-machine-section-node",
      "capi-machine-section-versions",
      "capi-machine-section-certificates",
      "capi-machine-section-bootstrap",
      "capi-machine-section-infrastructure",
      "capi-machine-section-gates",
      "capi-details-section-conditions",
      // The events of the Machine, which the details read as they open (SPEC-0017, P1, P2).
      "capi-details-section-events",
    ]);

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

  it("say that a value that is not <namespace>/<name> names no Machine, as written, and that a Machine not found in a namespace read is not there", async () => {
    const { param } = await opened("not-a-machine");

    expect(title()).toBe("Machine");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no Machine: the value of details is "not-a-machine", which is not <namespace>/<name>.',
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

  it("say, as the list does over its rows, when and why the Machines could not be read again, of a Machine shown as it was last read, until the reload works (SPEC-0004, P25, P26)", async () => {
    const { stores } = await opened(CONTROL_PLANE);
    const details = within(screen.getByTestId("capi-machine-details-view"));

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.machines?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(details.getByTestId("capi-details-freshness").textContent).toMatch(
      /^FreshnessThe Machines could not be read again, at .*socket hang up$/,
    );
    expect(details.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.getByTestId("capi-notice-list-refresh")).toBeDefined();

    act(() => stores.machines?.recoverReload());

    expect(details.queryByTestId("capi-details-freshness")).toBeNull();
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();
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

  it("show the error view of the host in the details alone when they throw, and leave the list", async () => {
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

  it("show the details of another Machine once it is opened after a first whose view threw, the boundary of the drawer being keyed by the address", async () => {
    const detailsOf = vi.mocked(machineDetailsOf);
    const real = detailsOf.getMockImplementation() as typeof machineDetailsOf;

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    detailsOf.mockImplementation((index, row, ...rest) => {
      if (row.machine.metadata.name === ORDER[0]) throw new TypeError("the details failed");
      return real(index, row, ...rest);
    });
    onTestFinished(() => {
      detailsOf.mockImplementation(real);
    });

    const { param } = await opened(CONTROL_PLANE);
    const drawer = () => within(screen.getByTestId("capi-machine-details"));

    expect(drawer().getByText("TypeError: the details failed").className).toBe("ErrorBoundary");
    expect(screen.queryByTestId("capi-machine-details-view")).toBeNull();

    act(() => param.set(`${HEALTHY}/${ORDER[1]}`));

    expect(drawer().queryByText("TypeError: the details failed")).toBeNull();
    expect(drawer().getByTestId("capi-machine-details-view")).toBeDefined();
  });
});

// The details of a Machine whose namespace the page does not read (SPEC-0008, P7): opened by their address, they read
// through stores of their own, as a view of one Cluster does (SPEC-0004, P31), and the state that said that the
// namespace is not selected is gone.
describe("the details of a Machine outside the namespaces of the filter (SPEC-0008, P7)", () => {
  const PAUSED = "freelens-capi-paused";
  const KUBEADM_CONFIGS = definition(
    "kubeadmconfigs.bootstrap.cluster.x-k8s.io",
    "bootstrap.cluster.x-k8s.io",
    "KubeadmConfig",
    {
      "cluster.x-k8s.io/v1beta1": "v1beta1",
      "cluster.x-k8s.io/v1beta2": "v1beta2",
      "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
    },
  );
  const settle = async () => {
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);
  };
  // The first worker Machine of the set of paused, by its name.
  const pausedWorker = () => {
    const worker = ofKind<KubeObject>(fixtureSet("paused"), "Machine").find(
      (machine) => machine.metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined,
    );

    if (worker === undefined) throw new Error("No worker Machine in the set of paused");
    return worker.metadata.name;
  };

  // The page with the namespace of healthy alone in the filter, and the cluster holding the objects of paused too,
  // which the stores of a view of its own read, each kind through the API that the host registered for it.
  async function openedOutside(value: string) {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, KUBEADM_CONFIGS]);
    const param = detailsParam(value);
    const objects = fixtureSet("paused").map((object) => hostObject(object as unknown as Record<string, unknown>));

    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf(param));
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["KubeadmControlPlane"]);
    await settle();
    return { stores, param };
  }

  it("read the Machine, its Cluster and what they name through stores of their own, in its namespace alone, and show its sections as those of any Machine, with no load of a store of the page", async () => {
    const name = pausedWorker();
    const built = host.builtStores.length;
    const { stores } = await openedOutside(`${PAUSED}/${name}`);
    const view = screen.getByTestId("capi-machine-details-view");

    expect(title()).toBe(`Machine: ${name}`);
    // The state of the first pull request, which read nothing for a Machine outside the filter, is gone.
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(within(view).getByTestId("capi-details-section-metadata")).toBeDefined();
    expect(within(view).getByTestId("capi-details-section-status")).toBeDefined();
    expect(within(view).getByTestId("capi-machine-place-cluster").textContent).toBe(`Cluster${PAUSED}`);
    expect(within(view).getByTestId("capi-machine-place-role").textContent).toBe("RoleWorker");
    expect(within(view).getByTestId("capi-machine-section-node")).toBeDefined();
    // The infrastructure machine that it names, read by the view, links to the details of the host (SPEC-0004, P18);
    // its KubeadmConfig, which the view does not read, is a button to its node in the tree of its Cluster (decided by
    // the maintainer on 2026-12-08).
    expect(within(view).getByTestId("capi-machine-infrastructure-reference").querySelector("a")?.textContent).toBe(
      name,
    );
    expect(within(view).getByTestId("capi-machine-bootstrap-reference").querySelector("a")).toBeNull();
    expect(
      within(within(view).getByTestId("capi-machine-bootstrap-reference"))
        .getByRole("button")
        .getAttribute("data-capi-opens"),
    ).toBe(`node:bootstrap.cluster.x-k8s.io/KubeadmConfig/${name}`);

    // Stores of its own, built for the view, each loaded on the namespace of the Machine alone and then subscribed.
    const own = host.builtStores.slice(built) as {
      api: { kind: string };
      loadAll: ReturnType<typeof vi.fn>;
      subscribe: ReturnType<typeof vi.fn>;
    }[];
    // The kinds of P7, and no other: the read of the providers, which every view holds, has stores of its own too, on
    // the namespaces of the filter.
    const kinds = [
      "Machine",
      "Cluster",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "MachineHealthCheck",
      "MachineDrainRule",
      "DevMachine",
    ];
    const read = own.filter((store) => kinds.includes(store.api.kind) && store.loadAll.mock.calls.length > 0);

    expect(read.map((store) => store.api.kind).sort()).toEqual([...kinds].sort());
    for (const store of read) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[PAUSED]]);
      expect(store.subscribe, store.api.kind).toHaveBeenCalledTimes(1);
    }
    // No ClusterClass, no infrastructure cluster, no TenantControlPlane, and no KubeadmConfig, whose definition the
    // cluster holds and whose API the host registered.
    expect(
      own.some((store) =>
        ["ClusterClass", "DevCluster", "TenantControlPlane", "KubeadmConfig"].includes(store.api.kind),
      ),
    ).toBe(false);
    // The page loads nothing for it: the stores of the layout are loaded on the namespaces of the filter alone.
    for (const store of Object.values(stores)) {
      for (const [options] of store?.loadAll.mock.calls ?? []) {
        expect((options as { namespaces?: string[] } | undefined)?.namespaces, store?.api.kind).toEqual([HEALTHY]);
      }
    }
    expect(rowNames()).toHaveLength(3);
  });

  it("say when and why the Machines of its namespace could not be read again, which no notice of the page says, until the reload works (SPEC-0004, P25, P26)", async () => {
    const built = host.builtStores.length;

    await openedOutside(`${PAUSED}/${pausedWorker()}`);

    const machines = (
      host.builtStores.slice(built) as {
        api: { kind: string };
        items: HostObject[];
        failReload(error: Error): void;
        recoverReload(): void;
      }[]
    ).find((store) => store.api.kind === "Machine" && store.items.length > 0);
    const said = () => screen.queryAllByTestId("capi-details-read-failure").map((read) => read.textContent);

    expect(said()).toEqual([]);

    act(() => machines?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(said()).toEqual([expect.stringMatching(/^The Machines could not be read again, at .*socket hang up$/)]);
    expect(within(screen.getByTestId("capi-details-freshness")).getByTestId("capi-details-read-failure")).toBeDefined();
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();

    act(() => machines?.recoverReload());

    expect(said()).toEqual([]);
  });

  it("keep what the details showed when that Machine is deleted, and say so, and say of an address that names none that its namespace, which was read, holds none", async () => {
    const name = pausedWorker();
    const built = host.builtStores.length;
    const { param } = await openedOutside(`${PAUSED}/${name}`);
    const link = () =>
      within(screen.getByTestId("capi-machine-details-view"))
        .getByTestId("capi-machine-infrastructure-reference")
        .querySelector("a");

    expect(link()?.textContent).toBe(name);

    const machines = (host.builtStores.slice(built) as { api: { kind: string }; items: HostObject[] }[]).find(
      (store) => store.api.kind === "Machine" && store.items.length > 0,
    ) as unknown as { items: HostObject[] & { replace(items: HostObject[]): void } };

    // The watch of the view takes its Machine away.
    act(() => machines.items.replace(machines.items.filter((machine) => machine.getName() !== name)));
    await settle();

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This Machine is not there any more: what it showed is kept until the details close.",
    );
    // What it showed is kept as it was, the link of an object that the view no longer reads included: nothing is
    // computed again from the reads, which let go of the kinds that the Machine named.
    expect(link()?.textContent).toBe(name);
    expect(screen.getByTestId("capi-machine-place-role").textContent).toBe("RoleWorker");

    act(() => param.set(`${PAUSED}/no-such-machine`));
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No Machine ${PAUSED}/no-such-machine is in the namespace ${PAUSED}, which was read.`,
    );
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
  });
});

// The sections of the details that read what the page read beside its Machines (SPEC-0008, "The details", 3, 8; P8).
describe("the references of the details of the extension (SPEC-0008, The details; SPEC-0004, P18)", () => {
  it("link the infrastructure machine to the details of the host when it is in a store of P8, and show an object whose kind the cluster does not serve as text with why", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
    const devMachines = new FakeStore(TREE_APIS.devMachines);
    const param = detailsParam(CONTROL_PLANE);

    host.registerApi(TREE_APIS.devMachines, devMachines);
    devMachines.set(
      ofKind<KubeObject>(fixtureSet("healthy"), "DevMachine").map((object) =>
        hostObject(object as unknown as Record<string, unknown>),
      ),
    );
    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf(param));
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["KubeadmControlPlane", "DevMachine"]);

    const infrastructure = screen.getByTestId("capi-machine-infrastructure-reference");
    const link = infrastructure.querySelector("a");

    expect(infrastructure.textContent).toBe(`DevMachine ${ORDER[0]}`);
    expect(link?.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(devMachines.items.find((item) => item.getName() === ORDER[0])?.metadata?.selfLink ?? "")}`,
    );
    // A click on it stops at it: the details of the host open over these, which stay.
    fireEvent.click(link as HTMLElement);
    expect(title()).toBe(`Machine: ${ORDER[0]}`);

    // The KubeadmConfig, which the page does not read: a button that opens the tree of the Cluster of the Machine at
    // its node, never a link to the details of the host (decided by the maintainer on 2026-12-08).
    const bootstrap = screen.getByTestId("capi-machine-bootstrap-reference");
    const config = within(bootstrap).getByRole("button");

    expect(bootstrap.textContent).toBe(`KubeadmConfig ${ORDER[0]}`);
    expect(bootstrap.querySelector("a")).toBeNull();
    expect(screen.queryByTestId("capi-machine-bootstrap-reference-unread")).toBeNull();
    expect(config.getAttribute("data-capi-opens")).toBe(`node:bootstrap.cluster.x-k8s.io/KubeadmConfig/${ORDER[0]}`);
    host.navigateExtension.mockClear();
    fireEvent.click(config);
    expect(host.navigateExtension.mock.calls).toEqual([
      [
        "cluster-tree",
        { cluster: `${HEALTHY}/${HEALTHY}`, details: `bootstrap.cluster.x-k8s.io/KubeadmConfig/${ORDER[0]}` },
      ],
    ]);
    // The data Secret is named, and never read; the two flags of its initialization.
    expect(screen.getByTestId("capi-machine-data-secret").textContent).toMatch(
      /^Data Secret.+, not read: this extension never reads the Secret of the bootstrap data$/,
    );
    expect(screen.getByTestId("capi-machine-bootstrap-flag").textContent).toBe("Data Secret createdYes");
    expect(screen.getByTestId("capi-machine-infrastructure-flag").textContent).toBe("ProvisionedYes");
  });

  it("link the bootstrap object of another provider to the details of the host when the page read its kind through its definition, and say it as text with why when the cluster does not serve the kind", async () => {
    const devConfigs = new FakeStore({
      kind: "DevConfig",
      apiVersionWithGroup: "bootstrap.dev.example/v1beta2",
      apiBase: "/apis/bootstrap.dev.example/v1beta2/devconfigs",
      isNamespaced: true,
    });
    const [namespace, name] = CONTROL_PLANE.split("/");
    const withDevConfig = (stores: ReturnType<typeof serve>) => {
      hold(stores, ["healthy"]);
      stores.machines?.set(
        ofKind<KubeObject>(fixtureSet("healthy"), "Machine").map((object) =>
          hostObject({
            ...(object as unknown as Record<string, unknown>),
            ...(object.metadata.name === name
              ? {
                  spec: {
                    ...(object as unknown as { spec: object }).spec,
                    bootstrap: { configRef: { apiGroup: "bootstrap.dev.example", kind: "DevConfig", name } },
                  },
                }
              : {}),
          }),
        ),
      );
    };
    const DEV_CONFIGS = definition("devconfigs.bootstrap.dev.example", "bootstrap.dev.example", "DevConfig", {
      "cluster.x-k8s.io/v1beta2": "v1beta2",
    });

    withDevConfig(serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, DEV_CONFIGS]));
    host.registerApi(devConfigs.api, devConfigs);
    devConfigs.set([
      hostObject({ apiVersion: "bootstrap.dev.example/v1beta2", kind: "DevConfig", metadata: { name, namespace } }),
    ]);
    select([HEALTHY]);
    render(pageOf(detailsParam(CONTROL_PLANE)));
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["KubeadmControlPlane", "DevMachine", "DevConfig"]);

    const bootstrap = () => screen.getByTestId("capi-machine-bootstrap-reference");

    expect(bootstrap().textContent).toBe(`DevConfig ${name}`);
    expect(bootstrap().querySelector("a")?.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(devConfigs.items[0]?.metadata?.selfLink ?? "")}`,
    );
    expect(within(bootstrap()).queryByRole("button")).toBeNull();
    cleanup();

    // The cluster serves no DevConfig: no definition, so the page reads no such kind, and the reference is text.
    host.reset();
    withDevConfig(serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]));
    select([HEALTHY]);
    render(pageOf(detailsParam(CONTROL_PLANE)));
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["KubeadmControlPlane", "DevMachine"]);

    expect(bootstrap().textContent).toBe(`DevConfig ${name}`);
    expect(bootstrap().querySelector("a")).toBeNull();
    expect(screen.getByTestId("capi-machine-bootstrap-reference-unread").textContent).not.toBe("");
  });

  it("open the Cluster and the MachineSet that owns the Machine at their details, each on the page of its kind (SPEC-0009, P11), and say an owner whose kind is held back as not read, with the answer of the cluster", async () => {
    const stores = serve();
    const param = detailsParam(`${HEALTHY}/${ORDER[1]}`);

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf(param));
    await loadEvery([HEALTHY]);

    const cluster = within(screen.getByTestId("capi-machine-place-cluster")).getByRole("button");
    const owner = within(screen.getByTestId("capi-machine-place-owner")).getByRole("button");
    const machineSet = "freelens-capi-healthy-md-0-m9x7h-m5gtb";

    expect(cluster.getAttribute("data-capi-opens")).toBe(`cluster:${HEALTHY}/${HEALTHY}`);
    expect(owner.getAttribute("data-capi-opens")).toBe(`machine-set:${HEALTHY}/${machineSet}`);
    expect(screen.getByTestId("capi-machine-place-owner").textContent).toBe(`OwnerMachineSet ${machineSet}`);
    // The owner of the metadata is the same link (SPEC-0008, "The details", 1).
    expect(within(screen.getByTestId("capi-details-owners")).getByRole("button").getAttribute("data-capi-opens")).toBe(
      `machine-set:${HEALTHY}/${machineSet}`,
    );
    host.navigateExtension.mockClear();
    fireEvent.click(cluster);
    expect(host.navigateExtension.mock.calls).toEqual([["clusters", { details: `${HEALTHY}/${HEALTHY}` }]]);
    host.navigateExtension.mockClear();
    fireEvent.click(owner);
    expect(host.navigateExtension.mock.calls).toEqual([["machine-sets", { details: `${HEALTHY}/${machineSet}` }]]);
    cleanup();
    host.reset();

    // The MachineSets refused: the section Place says the owner as not read, with the message of the answer.
    const refusedStores = serve();

    hold(refusedStores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf(detailsParam(`${HEALTHY}/${ORDER[1]}`)));
    refusedStores.machineSets &&
      (refusedStores.machineSets.failures = [
        new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machinesets", {
          cause: { kind: "Status", code: 403, message: "machinesets.cluster.x-k8s.io is forbidden" },
        }),
      ]);
    await loadEvery([HEALTHY]);

    const place = screen.getByTestId("capi-machine-place-owner");

    expect(within(place).queryByRole("button")).toBeNull();
    expect(place.textContent).toContain(`MachineSet ${machineSet}`);
    expect(screen.getByTestId("capi-machine-place-owner-unread").textContent).toMatch(/^Not read\. /);
    expect(place.textContent).toContain("machinesets.cluster.x-k8s.io is forbidden");
    // The rest of the details shows: the Status keeps its marks, since the model of a Machine takes no owner.
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });
});

describe("the filter by Cluster (SPEC-0008, P2)", () => {
  const FILTER = `${HEALTHY}/${HEALTHY}`;

  it("shows no chip without the parameter, and every Machine that the page read", async () => {
    await opened();

    expect(chip()).toBeNull();
    expect(rowNames()).toHaveLength(6);
    // With nothing to add to the header, the page gives the layout no customizer (SPEC-0004, P25).
    expect(lastLayout().customizeHeader).toBeUndefined();
  });

  it("shows the Machines of the Cluster of the parameter alone, counted in the header, under a chip that names the Cluster, a button after the namespace filter of the host", async () => {
    const { cluster, param } = await opened("", undefined, undefined, FILTER);
    const header = screen.getByTestId("host-header");
    const button = chip() as HTMLButtonElement;

    expect(rowNames().sort()).toEqual(ORDER.slice(0, 3));
    expect(
      lastLayout()
        .items.map((item) => item.getName())
        .sort(),
    ).toEqual(ORDER.slice(0, 3));
    // The header counts the rows that the list shows, and keeps the mark of the host after the count.
    expect(header.textContent).toContain("3 items");
    expect(within(header).getByTestId("host-mark")).toBeDefined();
    expect(button.tagName).toBe("BUTTON");
    expect(button.type).toBe("button");
    expect(button.textContent).toBe(`Cluster ${HEALTHY}`);
    expect(button.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${HEALTHY}`);
    expect(button.querySelector('[data-icon="close"]')).not.toBeNull();
    expect(header.contains(button)).toBe(true);
    expect(
      within(header).getByTestId("host-list-namespace-filter").compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // The page shows the address, and writes none.
    expect(cluster.set).not.toHaveBeenCalled();
    expect(cluster.clear).not.toHaveBeenCalled();
    expect(param.set).not.toHaveBeenCalled();
  });

  it("keeps the Machines of a Cluster of that name in another namespace out: the address is the namespace and the name", async () => {
    await opened("", undefined, undefined, `${WITHOUT_NODE}/${HEALTHY}`);

    expect(rowNames()).toEqual([]);
    expect(chip()?.textContent).toBe(`Cluster ${HEALTHY}`);
  });

  it("removes the chip on a click, which clears the parameter, once, and nothing else: every Machine is a row again, with the stores of the layout as they were", async () => {
    const { cluster, param } = await opened("", undefined, undefined, FILTER);
    const mounts = host.layoutMounts;
    const adapters = adaptersOf(lastLayout());

    fireEvent.click(chip() as HTMLButtonElement);

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(cluster.set).not.toHaveBeenCalled();
    expect(param.set).not.toHaveBeenCalled();
    expect(param.clear).not.toHaveBeenCalled();
    expect(cluster.get()).toBe("");
    expect(chip()).toBeNull();
    expect(rowNames()).toHaveLength(6);
    expect(screen.getByTestId("host-header").textContent).toContain("6 items");
    // The filter changes no store of the layout, so the layout mounts, and subscribes, nothing again (SPEC-0004, P19).
    expect(host.layoutMounts).toBe(mounts);
    expect(adaptersOf(lastLayout())).toHaveLength(adapters.length);
    adaptersOf(lastLayout()).forEach((adapter, index) => {
      expect(adapter).toBe(adapters[index]);
    });
    expect(host.navigateExtension).not.toHaveBeenCalled();
  });

  // The browser presses a button on the keydown of Enter and on the keyup of Space, unless a handler takes that default
  // away; jsdom runs no default of a key, so the case checks that the keys reach the chip untouched, with no handler of
  // the page that removes it a second time, and makes the press of the browser itself. The sessions in Freelens press
  // the keys (SPEC-0008, "Tests", "In Freelens").
  it.each([
    ["Enter", { key: "Enter", code: "Enter" }],
    ["Space", { key: " ", code: "Space" }],
  ])(
    "removes the chip on the press that %s makes of a button, and gives the focus that the chip held to the search of the layout",
    async (_name, key) => {
      const { cluster } = await opened("", undefined, undefined, FILTER);
      const button = chip() as HTMLButtonElement;

      button.focus();
      expect(document.activeElement).toBe(button);
      expect(button.tabIndex).toBe(0);
      expect(fireEvent.keyDown(button, key)).toBe(true);
      expect(fireEvent.keyUp(button, key)).toBe(true);
      expect(cluster.clear).not.toHaveBeenCalled();

      act(() => button.click());

      expect(cluster.clear).toHaveBeenCalledTimes(1);
      expect(chip()).toBeNull();
      expect(rowNames()).toHaveLength(6);
      expect(document.activeElement).toBe(screen.getByTestId("host-search"));
    },
  );

  it("leaves the focus where it is when the chip that a click removes did not hold it", async () => {
    await opened("", undefined, undefined, FILTER);

    const name = nameOf(CONTROL_PLANE);

    name.focus();
    fireEvent.click(chip() as HTMLButtonElement);

    expect(chip()).toBeNull();
    expect(document.activeElement).toBe(nameOf(CONTROL_PLANE));
  });

  it("says that a value that is not <namespace>/<name> names no Cluster, as written, under a chip that holds it and removes it, and shows no row", async () => {
    const { cluster } = await opened("", undefined, undefined, "not-a-cluster");

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-machines-filter-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "not-a-cluster", which is not <namespace>/<name>.',
    );
    expect(chip()?.textContent).toBe("Cluster not-a-cluster");
    expect(chip()?.getAttribute("aria-label")).toBe("Remove the filter by Cluster not-a-cluster");

    fireEvent.click(chip() as HTMLButtonElement);

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-machines-filter-invalid")).toBeNull();
    expect(rowNames()).toHaveLength(6);
  });

  it("opens the details of a Machine that the page read whatever the filter shows of it", async () => {
    await opened(CONTROL_PLANE, undefined, undefined, `${WITHOUT_NODE}/${WITHOUT_NODE}`);

    expect(rowNames().sort()).toEqual(ORDER.slice(3));
    expect(title()).toBe("Machine: freelens-capi-healthy-d2lgq-zqlcx");
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });

  it("follows the parameter as the host changes it, an address of the frame that Back and a view that opens the page write", async () => {
    const { cluster } = await opened("", undefined, undefined, FILTER);

    act(() => cluster.set(`${WITHOUT_NODE}/${WITHOUT_NODE}`));

    expect(rowNames().sort()).toEqual(ORDER.slice(3));
    expect(chip()?.textContent).toBe(`Cluster ${WITHOUT_NODE}`);

    act(() => cluster.clear());

    expect(chip()).toBeNull();
    expect(rowNames()).toHaveLength(6);
  });
});

describe("the Empty state with the filter by Cluster (SPEC-0008, The states that are not the happy one; P2)", () => {
  it("says that the Cluster has no Machines in its namespace, once the list is ready with no row, and nothing before", async () => {
    const stores = serve();
    const cluster = detailsParam(`${HEALTHY}/another`);

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    stores.machines && (stores.machines.holdLoads = true);
    render(pageOf(detailsParam(), cluster));

    // The first load of the Machines runs: the spinner of the host, and no words of the page.
    let loads: Promise<unknown> = Promise.resolve();

    await act(async () => {
      loads = Promise.all(
        adaptersOf(lastLayout()).map((adapter) =>
          adapter.loadAll({
            namespaces: [HEALTHY],
            reqInit: { signal: new AbortController().signal },
            onLoadFailure: vi.fn(),
          }),
        ),
      );
    });
    expect(lastLayout().isReady).toBe(false);
    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(lastLayout().tableProps.noItems).toBeUndefined();
    expect(screen.queryByTestId("capi-machines-empty")).toBeNull();

    await act(async () => {
      stores.machines?.finishLoads();
      await loads;
    });

    expect(screen.getByTestId("capi-machines-empty").textContent).toBe(`No Machines of another in ${HEALTHY}`);
    expect(screen.getByTestId("capi-machines-empty").getAttribute("role")).toBe("status");
    expect(screen.getByTestId("host-header").textContent).toContain("0 items");
    expect(chip()?.textContent).toBe("Cluster another");
    // The Machines of the namespace are read, and none is a row.
    expect(stores.machines?.items).toHaveLength(3);
    expect(rowNames()).toEqual([]);
  });

  it("keeps the words of the list with no filter, and gives them again once the chip is removed", async () => {
    const stores = serve();
    const cluster = detailsParam(`${HEALTHY}/${HEALTHY}`);

    select([HEALTHY]);
    render(pageOf(detailsParam(), cluster));
    await loadEvery([HEALTHY]);

    expect(stores.machines?.items).toHaveLength(0);
    expect(screen.getByTestId("capi-machines-empty").textContent).toBe(`No Machines of ${HEALTHY} in ${HEALTHY}`);

    fireEvent.click(chip() as HTMLButtonElement);

    expect(screen.getByTestId("capi-machines-empty").textContent).toBe("No Machines in the selected namespaces");
  });

  it("says that the page did not read the namespace of the Cluster, when the namespace filter does not select it, and never that the Cluster has no Machines", async () => {
    await opened("", ["healthy"], [HEALTHY], `${WITHOUT_NODE}/${WITHOUT_NODE}`);

    expect(rowNames()).toEqual([]);
    expect(screen.queryByTestId("capi-machines-empty")).toBeNull();
    expect(screen.getByTestId("capi-machines-filter-outside").textContent).toBe(
      `The namespace ${WITHOUT_NODE} of the Cluster ${WITHOUT_NODE} is not selected in the namespace filter, so the page has not read its Machines.`,
    );
    expect(screen.getByTestId("capi-machines-filter-outside").getAttribute("role")).toBe("status");
  });

  it("says that the Machines of the namespace of the Cluster are held back after a read that failed there, under the notice of the read, while the rows of the other namespaces are read", async () => {
    const stores = serve();
    const cluster = detailsParam(`${WITHOUT_NODE}/${WITHOUT_NODE}`);

    hold(stores, ["healthy"]);
    select([HEALTHY, WITHOUT_NODE]);
    render(pageOf(detailsParam(), cluster));
    stores.machines && (stores.machines.failures = [refused(WITHOUT_NODE)]);
    await loadEvery([HEALTHY, WITHOUT_NODE]);

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(/The Machines could not all be read/);
    expect(screen.queryByTestId("capi-machines-empty")).toBeNull();
    expect(screen.getByTestId("capi-machines-filter-held").textContent).toBe(
      `The Machines of the namespace ${WITHOUT_NODE} could not be read, and are held back until a load of them ends well.`,
    );
  });

  it("keeps the notice of a read that left no Machine at all in the place of the rows, whatever the filter", async () => {
    const stores = serve();
    const cluster = detailsParam(`${HEALTHY}/${HEALTHY}`);

    select([HEALTHY, WITHOUT_NODE]);
    render(pageOf(detailsParam(), cluster));
    stores.machines && (stores.machines.failures = [refused(HEALTHY), refused(WITHOUT_NODE)]);
    await loadEvery([HEALTHY, WITHOUT_NODE], ["Machine"]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.queryByTestId("capi-machines-filter-held")).toBeNull();
    expect(chip()).not.toBeNull();
    expect(within(screen.getByTestId("host-header")).getByTestId("capi-machines-not-counted").textContent).toBe(
      "not counted",
    );
  });
});

describe("the filter by the owner of the Machines (SPEC-0010, P3; SPEC-0009, P10, P15)", () => {
  const POOLS = "freelens-capi-machine-pools";
  const POOL = "freelens-capi-machine-pools-mp-0-th24z";
  // The one Machine that the pool controls; the other of its Cluster is of its control plane.
  const WORKER = "worker-bpnyd0";
  const OWNER = `cluster.x-k8s.io/MachinePool/${POOLS}/${POOL}`;
  const CLUSTER = `${POOLS}/${POOLS}`;
  const NAMESPACES = [HEALTHY, POOLS];

  // The page over the Machines of healthy and of machine-pools, or of the states of a case, with nothing loaded yet.
  function mounted(
    value: string,
    { filter = "", states = ["healthy", "machine-pools"], namespaces = NAMESPACES } = {},
  ) {
    const stores = serve();
    const details = detailsParam();
    const cluster = detailsParam(filter);
    const owner = detailsParam(value);

    hold(stores, states);
    select(namespaces);
    render(pageOf(details, cluster, owner));
    return { stores, details, cluster, owner, load: (kinds?: string[]) => loadEvery(namespaces, kinds) };
  }

  // The same page with every store loaded, the kinds of control plane once the Clusters are read.
  async function openedOf(value: string, options: Parameters<typeof mounted>[1] = {}) {
    const page = mounted(value, options);

    await page.load();
    await page.load(["KubeadmControlPlane"]);
    return page;
  }

  function ownerChip(): HTMLButtonElement | null {
    return screen.queryByTestId("capi-machines-owner-chip") as HTMLButtonElement | null;
  }

  // The words that stand in the place of the rows, by the id of their case, and no others of the page.
  function wordsOf(testId: string): string | null {
    const shown = screen.queryAllByTestId(/^capi-machines-(empty|filter-|owner-(?!chip))/);

    expect(shown.map((words) => words.dataset.testid)).toEqual([testId]);
    expect(rowNames()).toEqual([]);
    return shown[0].textContent;
  }

  it("shows the Machines that the owner controls alone, counted in the header, under a chip that names its kind and its name, a button after the namespace filter of the host", async () => {
    const { details, cluster, owner } = await openedOf(OWNER);
    const header = screen.getByTestId("host-header");
    const button = ownerChip() as HTMLButtonElement;

    expect(rowNames()).toEqual([WORKER]);
    expect(header.textContent).toContain("1 item");
    expect(chip()).toBeNull();
    expect(button.tagName).toBe("BUTTON");
    expect(button.type).toBe("button");
    expect(button.textContent).toBe(`MachinePool ${POOL}`);
    expect(button.getAttribute("aria-label")).toBe(`Remove the filter by MachinePool ${POOL}`);
    expect(button.querySelector('[data-icon="close"]')).not.toBeNull();
    expect(header.contains(button)).toBe(true);
    expect(
      within(header).getByTestId("host-list-namespace-filter").compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // The page shows the address, and writes none.
    for (const param of [details, cluster, owner]) {
      expect(param.set).not.toHaveBeenCalled();
      expect(param.clear).not.toHaveBeenCalled();
    }
  });

  it("shows no chip for an empty value, and every Machine that the page read", async () => {
    await openedOf("");

    expect(ownerChip()).toBeNull();
    expect(rowNames()).toHaveLength(5);
    expect(lastLayout().customizeHeader).toBeUndefined();
  });

  it("holds both filters at once, under both chips, that of the Cluster first, and each chip removes its own", async () => {
    const { cluster, owner } = await openedOf(OWNER, { filter: CLUSTER });
    const [ofCluster, ofOwner] = [chip(), ownerChip()] as [HTMLButtonElement, HTMLButtonElement];

    expect(rowNames()).toEqual([WORKER]);
    expect(ofCluster.textContent).toBe(`Cluster ${POOLS}`);
    expect(ofCluster.nextElementSibling).toBe(ofOwner);
    expect(ofOwner.textContent).toBe(`MachinePool ${POOL}`);

    fireEvent.click(ofOwner);

    expect(owner.clear).toHaveBeenCalledTimes(1);
    expect(cluster.clear).not.toHaveBeenCalled();
    expect(ownerChip()).toBeNull();
    expect(chip()).not.toBeNull();
    expect(rowNames().sort()).toEqual(["freelens-capi-machine-pools-ft5nz-q58rs", WORKER]);

    act(() => owner.set(OWNER));
    fireEvent.click(chip() as HTMLButtonElement);

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(owner.clear).toHaveBeenCalledTimes(1);
    expect(chip()).toBeNull();
    expect(ownerChip()).not.toBeNull();
    expect(rowNames()).toEqual([WORKER]);

    // A Cluster that the owner is not of: both filters hold, and no Machine is of the two.
    act(() => cluster.set(`${HEALTHY}/${HEALTHY}`));

    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of ${HEALTHY} in ${HEALTHY} are of MachinePool ${POOL} in ${POOLS}`,
    );
  });

  it("removes the chip on a click, which clears the parameter, once, and nothing else: every Machine is a row again, with the stores of the layout as they were", async () => {
    const { details, cluster, owner } = await openedOf(OWNER);
    const mounts = host.layoutMounts;
    const adapters = adaptersOf(lastLayout());

    fireEvent.click(ownerChip() as HTMLButtonElement);

    expect(owner.clear).toHaveBeenCalledTimes(1);
    for (const write of [owner.set, cluster.set, cluster.clear, details.set, details.clear]) {
      expect(write).not.toHaveBeenCalled();
    }
    expect(owner.get()).toBe("");
    expect(ownerChip()).toBeNull();
    expect(rowNames()).toHaveLength(5);
    expect(screen.getByTestId("host-header").textContent).toContain("5 items");
    // The filter changes no store of the layout, so the layout mounts, and subscribes, nothing again (SPEC-0004, P19).
    expect(host.layoutMounts).toBe(mounts);
    expect(adaptersOf(lastLayout())).toEqual(adapters);
    expect(host.navigateExtension).not.toHaveBeenCalled();
  });

  // As the chip of the Cluster above: the press that the browser makes of a button on each key.
  it.each([
    ["Enter", { key: "Enter", code: "Enter" }],
    ["Space", { key: " ", code: "Space" }],
  ])(
    "removes the chip on the press that %s makes of a button, and gives the focus that the chip held to the search of the layout",
    async (_name, key) => {
      const { owner } = await openedOf(OWNER, { filter: CLUSTER });
      const button = ownerChip() as HTMLButtonElement;

      button.focus();
      expect(document.activeElement).toBe(button);
      expect(button.tabIndex).toBe(0);
      expect(fireEvent.keyDown(button, key)).toBe(true);
      expect(fireEvent.keyUp(button, key)).toBe(true);
      expect(owner.clear).not.toHaveBeenCalled();

      act(() => button.click());

      expect(owner.clear).toHaveBeenCalledTimes(1);
      expect(ownerChip()).toBeNull();
      expect(document.activeElement).toBe(screen.getByTestId("host-search"));
    },
  );

  it("follows the parameter as the host changes it, an address of the frame that Back and a view that opens the page write", async () => {
    const { owner } = await openedOf("");

    act(() => owner.set(OWNER));

    expect(rowNames()).toEqual([WORKER]);
    expect(ownerChip()?.textContent).toBe(`MachinePool ${POOL}`);

    act(() => owner.clear());

    expect(ownerChip()).toBeNull();
    expect(rowNames()).toHaveLength(5);
  });

  it("says that an owner with no Machine has none, by its kind and its name, whatever other Machines its Cluster has", async () => {
    const namespace = "freelens-capi-pool-without-machines";
    const name = `${namespace}-mp-0-th24z`;
    const { stores } = await openedOf(`cluster.x-k8s.io/MachinePool/${namespace}/${name}`, {
      states: ["machine-pool-without-machines"],
      namespaces: [namespace],
    });

    // The pool is there, and so is a Machine of its namespace, of the control plane.
    expect(stores.machinePools?.items.map((pool) => pool.getName())).toEqual([name]);
    expect(stores.machines?.items).toHaveLength(1);
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachinePool ${name} in ${namespace}`);
    expect(screen.getByTestId("capi-machines-empty").getAttribute("role")).toBe("status");
    expect(screen.getByTestId("host-header").textContent).toContain("0 items");
    expect(ownerChip()?.textContent).toBe(`MachinePool ${name}`);
  });

  it("says that the page did not read the namespace of the owner, when the namespace filter does not select it, and never that the owner has no Machines or is not there", async () => {
    await openedOf(OWNER, { states: ["healthy"], namespaces: [HEALTHY] });

    expect(wordsOf("capi-machines-owner-outside")).toBe(
      `The namespace ${POOLS} of the MachinePool ${POOL} is not selected in the namespace filter, so the page has not read its Machines.`,
    );
    expect(screen.getByTestId("capi-machines-owner-outside").getAttribute("role")).toBe("status");
  });

  it("says that the Machines of the namespace of the owner are held back after a read that failed there, under the notice of the read, while the rows of the other namespaces are read", async () => {
    const { stores, load } = mounted(OWNER);
    const { machines, machinePools } = stores;
    const held = `The Machines of the namespace ${POOLS} could not be read, and are held back until a load of them ends well.`;

    machines?.set(machines.items.filter((machine) => machine.getNs() === HEALTHY));
    machines && (machines.failures = [refused(POOLS)]);
    await load();

    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(/The Machines could not all be read/);
    expect(wordsOf("capi-machines-filter-held")).toBe(held);

    // Nor does it say that the owner is not there, while the Machines that may name it are held back.
    act(() => machinePools?.set([]));
    expect(wordsOf("capi-machines-filter-held")).toBe(held);
  });

  it("says that a value names no owner that the page read once it read the owners of that namespace, and shows no row, not even of a Machine that still names it", async () => {
    const missing = `cluster.x-k8s.io/MachinePool/${POOLS}/another`;
    const { stores, owner, load } = mounted(missing);
    const { machinePools } = stores;

    // While the MachinePools load, the page does not know whether the pool is there, and says what it knows alone: no
    // Machine that it read is of it.
    await load(["Machine", "Cluster"]);
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachinePool another in ${POOLS}`);

    await load(["MachinePool"]);
    expect(wordsOf("capi-machines-owner-missing")).toBe(
      `The address names no owner that the page read: no MachinePool another in the namespace ${POOLS}, which it read.`,
    );
    expect(screen.getByTestId("capi-machines-owner-missing").getAttribute("role")).toBe("status");
    expect(ownerChip()?.textContent).toBe("MachinePool another");

    // The pool itself, deleted while its Machine is still there.
    act(() => owner.set(OWNER));
    expect(rowNames()).toEqual([WORKER]);
    act(() => machinePools?.set([]));
    expect(wordsOf("capi-machines-owner-missing")).toBe(
      `The address names no owner that the page read: no MachinePool ${POOL} in the namespace ${POOLS}, which it read.`,
    );
    expect(screen.getByTestId("host-header").textContent).toContain("0 items");
  });

  it("shows the Machines that name the owner, and never says that it is not there, while the page could not read its kind, or the cluster does not serve it", async () => {
    const { stores, owner, load } = mounted(OWNER);

    stores.machinePools?.set([]);
    stores.machinePools &&
      (stores.machinePools.failures = [
        new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machinepools", {
          cause: { kind: "Status", code: 403, message: "machinepools.cluster.x-k8s.io is forbidden" },
        }),
      ]);
    await load();
    expect(rowNames()).toEqual([WORKER]);

    act(() => owner.set(`cluster.x-k8s.io/MachinePool/${POOLS}/another`));
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachinePool another in ${POOLS}`);
    cleanup();
    host.reset();

    const unserved = serve(["clusters", "machines"]);

    hold(unserved, ["machine-pools"]);
    select([POOLS]);
    render(pageOf(detailsParam(), detailsParam(), detailsParam(OWNER)));
    await loadEvery([POOLS]);
    expect(rowNames()).toEqual([WORKER]);
  });

  it.each([
    [
      "a value of another form",
      "not-an-owner",
      "capi-machines-owner-invalid",
      'The address names no owner: the value of owner is "not-an-owner", which is not <group>/<Kind>/<namespace>/<name>.',
    ],
    [
      "a kind that the page takes no owner of",
      `cluster.x-k8s.io/Cluster/${POOLS}/${POOLS}`,
      "capi-machines-owner-unknown-kind",
      `The address names no owner that this page takes: the value of owner is "cluster.x-k8s.io/Cluster/${POOLS}/${POOLS}", and it takes ${TAKEN} and the control planes that the Clusters read name.`,
    ],
  ])(
    "says that %s names no owner, as written, under a chip that holds it and removes it, and shows no row",
    async (_case, value, testId, words) => {
      const { owner } = await openedOf(value);

      expect(wordsOf(testId)).toBe(words);
      expect(screen.getByTestId(testId).getAttribute("role")).toBe("status");
      expect(ownerChip()?.textContent).toBe(value);
      expect(ownerChip()?.getAttribute("aria-label")).toBe(`Remove the filter by owner ${value}`);

      fireEvent.click(ownerChip() as HTMLButtonElement);

      expect(owner.clear).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId(testId)).toBeNull();
      expect(rowNames()).toHaveLength(5);
    },
  );

  it("says first why the filter by Cluster gives no row, with both filters on: a value that names no Cluster, and a namespace of the Cluster that the page did not read", async () => {
    const { cluster } = await openedOf(OWNER, { filter: "not-a-cluster" });

    expect(wordsOf("capi-machines-filter-invalid")).toMatch(/^The address names no Cluster: /);

    act(() => cluster.set(`${WITHOUT_NODE}/${WITHOUT_NODE}`));

    expect(wordsOf("capi-machines-filter-outside")).toMatch(
      new RegExp(`^The namespace ${WITHOUT_NODE} of the Cluster ${WITHOUT_NODE} is not selected`),
    );
    expect([chip(), ownerChip()].map((button) => button?.textContent)).toEqual([
      `Cluster ${WITHOUT_NODE}`,
      `MachinePool ${POOL}`,
    ]);
  });

  it("opens the MachinePool that owns a Machine on the page of its kind, from the metadata and from the section Place (SPEC-0010, P14)", async () => {
    const stores = serve();

    hold(stores, ["machine-pools"]);
    select([POOLS]);
    render(pageOf(detailsParam(`${POOLS}/${WORKER}`)));
    await loadEvery([POOLS]);

    const links = ["capi-details-owners", "capi-machine-place-owner"].map((testId) =>
      within(screen.getByTestId(testId)).getByRole("button"),
    );

    for (const link of links) {
      expect(link.textContent).toBe(POOL);
      expect(link.getAttribute("data-capi-opens")).toBe(`machine-pool:${POOLS}/${POOL}`);
      host.navigateExtension.mockClear();
      fireEvent.click(link);
      expect(host.navigateExtension.mock.calls).toEqual([["machine-pools", { details: `${POOLS}/${POOL}` }]]);
    }
  });
});

describe("the filter by a control plane, and the control plane that owns a Machine (SPEC-0011, P11)", () => {
  const POOLS = "freelens-capi-machine-pools";
  const NAME = `${POOLS}-ft5nz`;
  // The one Machine that the control plane controls; the other of its Cluster is of its MachinePool.
  const MACHINE = `${NAME}-q58rs`;
  const NAMESPACES = [HEALTHY, POOLS];
  const KUBEADM = { group: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane" };
  const OTHER = { group: "controlplane.dev.example", kind: "ExampleControlPlane" };

  type Kind = typeof KUBEADM;

  const addressOf = ({ group, kind }: Kind, name = NAME, namespace = POOLS) => `${group}/${kind}/${namespace}/${name}`;

  // The objects of machine-pools with the control plane of its Cluster of another kind, as its Cluster names it and as
  // its Machine is owned by it.
  function objectsOf({ group, kind }: Kind): KubeObject[] {
    const objects = structuredClone(fixtureSet("machine-pools")) as KubeObject[];

    for (const object of objects) {
      if (object.kind === "Cluster") {
        (object.spec as { controlPlaneRef: object }).controlPlaneRef = { apiGroup: group, kind, name: NAME };
      }
      for (const owner of (object.metadata.ownerReferences ?? []) as { kind: string; apiVersion: string }[]) {
        if (owner.kind === KUBEADM.kind) Object.assign(owner, { apiVersion: `${group}/v1alpha3`, kind });
      }
      if (object.kind === KUBEADM.kind) Object.assign(object, { apiVersion: `${group}/v1alpha3`, kind });
    }
    return objects;
  }

  // The page over the Machines of healthy and of machine-pools, whose control plane is of the kind given, with nothing
  // loaded yet.
  function mounted(of: Kind, value: string, { namespaces = NAMESPACES, details = "" } = {}) {
    const stores = serve(undefined, [...DEFINITIONS, OTHER_CONTROL_PLANE_DEFINITION]);
    const others = new FakeStore(OTHER_CONTROL_PLANE_API);
    const objects = [...fixtureSet("healthy"), ...objectsOf(of)];
    const held = (kind: string) =>
      ofKind<KubeObject>(objects, kind).map((object) => hostObject(object as unknown as Record<string, unknown>));
    const owner = detailsParam(value);

    host.registerApi(OTHER_CONTROL_PLANE_API, others);
    stores.clusters?.set(held("Cluster"));
    stores.machines?.set(held("Machine"));
    stores.machinePools?.set(held("MachinePool"));
    stores.machineSets?.set(held("MachineSet"));
    stores.kubeadmControlPlanes?.set(held(KUBEADM.kind));
    others.set(held(OTHER.kind));
    select(namespaces);
    render(pageOf(detailsParam(details), detailsParam(), owner));
    return {
      stores,
      controlPlanes: of.kind === KUBEADM.kind ? (stores.kubeadmControlPlanes as FakeStore) : others,
      owner,
      load: (kinds?: string[]) => loadEvery(namespaces, kinds),
    };
  }

  // The same page with every store loaded, the kinds of control plane once the Clusters are read.
  async function openedOf(of: Kind, value: string, options: Parameters<typeof mounted>[2] = {}) {
    const page = mounted(of, value, options);

    await page.load();
    await page.load([KUBEADM.kind, OTHER.kind]);
    return page;
  }

  const ownerChip = () => screen.queryByTestId("capi-machines-owner-chip") as HTMLButtonElement | null;

  // The words that stand in the place of the rows, by the id of their case, and no others of the page.
  function wordsOf(testId: string): string | null {
    const shown = screen.queryAllByTestId(/^capi-machines-(empty|filter-|owner-(?!chip))/);

    expect(shown.map((words) => words.dataset.testid)).toEqual([testId]);
    expect(rowNames()).toEqual([]);
    return shown[0].textContent;
  }

  const EACH = [
    ["a KubeadmControlPlane", KUBEADM],
    ["a control plane of another provider that a Cluster names", OTHER],
  ] as const;

  it.each(EACH)(
    "lists the Machines that the control plane controls alone, under a chip with its kind and its name, which a click removes with the parameter: %s",
    async (_case, of) => {
      const { owner } = await openedOf(of, addressOf(of));
      const button = ownerChip() as HTMLButtonElement;

      expect(rowNames()).toEqual([MACHINE]);
      expect(screen.getByTestId("host-header").textContent).toContain("1 item");
      expect(button.textContent).toBe(`${of.kind} ${NAME}`);
      expect(button.getAttribute("aria-label")).toBe(`Remove the filter by ${of.kind} ${NAME}`);

      fireEvent.click(button);

      expect(owner.clear).toHaveBeenCalledTimes(1);
      expect(ownerChip()).toBeNull();
      expect(rowNames()).toHaveLength(5);
    },
  );

  it.each(EACH)(
    "says that there is no such control plane once the page read those of its namespace, that its namespace is not selected, and that it has no Machines, as of any owner: %s",
    async (_case, of) => {
      const { controlPlanes, stores, owner } = await openedOf(of, addressOf(of, "another"));

      expect(wordsOf("capi-machines-owner-missing")).toBe(
        `The address names no owner that the page read: no ${of.kind} another in the namespace ${POOLS}, which it read.`,
      );

      // The control plane itself, deleted while its Machine is still there.
      act(() => owner.set(addressOf(of)));
      expect(rowNames()).toEqual([MACHINE]);

      const items = [...controlPlanes.items];

      act(() => controlPlanes.set([]));
      expect(wordsOf("capi-machines-owner-missing")).toMatch(new RegExp(`no ${of.kind} ${NAME} in the namespace`));
      act(() => controlPlanes.set(items));

      act(() => owner.set(addressOf(of, "another", "default")));
      expect(wordsOf("capi-machines-owner-outside")).toBe(
        `The namespace default of the ${of.kind} another is not selected in the namespace filter, so the page has not read its Machines.`,
      );

      act(() => {
        owner.set(addressOf(of));
        stores.machines?.set(stores.machines.items.filter((machine) => machine.getName() !== MACHINE));
      });
      expect(wordsOf("capi-machines-empty")).toBe(`No Machines of ${of.kind} ${NAME} in ${POOLS}`);
    },
  );

  it("takes a kind of another provider until the Clusters of its namespace are read, and refuses it, as written, once they are and none names it", async () => {
    const value = `controlplane.dev.example/UnnamedControlPlane/${POOLS}/another`;
    const { load, owner } = mounted(KUBEADM, value);

    await load(["Machine"]);
    expect(ownerChip()?.textContent).toBe("UnnamedControlPlane another");
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of UnnamedControlPlane another in ${POOLS}`);

    await load(["Cluster"]);
    expect(ownerChip()?.textContent).toBe(value);
    expect(wordsOf("capi-machines-owner-unknown-kind")).toBe(
      `The address names no owner that this page takes: the value of owner is "${value}", and it takes ${TAKEN} and the control planes that the Clusters read name.`,
    );

    // The kind that a Cluster names stays an owner once the Clusters are read, as it was before.
    act(() => owner.set(addressOf(KUBEADM)));
    expect(rowNames()).toEqual([MACHINE]);
  });

  it("keeps a kind of another provider that a Cluster names before and after the Clusters are read, and takes it again once a Cluster names it", async () => {
    const { stores, load } = mounted(OTHER, addressOf(OTHER));

    await load(["Machine"]);
    expect(rowNames()).toEqual([MACHINE]);
    await load(["Cluster"]);
    expect(rowNames()).toEqual([MACHINE]);

    // No Cluster names the kind any more, as the namespace, which was read, says; then one does again.
    const clusters = [...(stores.clusters?.items ?? [])];

    act(() => stores.clusters?.set(clusters.filter((cluster) => cluster.getNs() === HEALTHY)));
    expect(wordsOf("capi-machines-owner-unknown-kind")).toContain(addressOf(OTHER));
    act(() => stores.clusters?.set(clusters));
    expect(rowNames()).toEqual([MACHINE]);
    expect(ownerChip()?.textContent).toBe(`${OTHER.kind} ${NAME}`);
  });

  it("shows the Machines that name the control plane, and refuses no kind, while the Clusters of its namespace could not be read", async () => {
    const { stores, owner, load } = mounted(OTHER, addressOf(OTHER));

    stores.clusters &&
      (stores.clusters.failures = [
        new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/clusters", {
          cause: { kind: "Status", code: 403, message: "clusters.cluster.x-k8s.io is forbidden" },
        }),
      ]);
    await load();

    expect(ownerChip()?.textContent).toBe(`${OTHER.kind} ${NAME}`);
    expect(rowNames()).toEqual([MACHINE]);

    // A kind that no Cluster read names: a Cluster that the page could not read may name it.
    act(() => owner.set(`controlplane.dev.example/UnnamedControlPlane/${POOLS}/another`));
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of UnnamedControlPlane another in ${POOLS}`);
  });

  it.each(EACH)("reads no store more with the filter than without it: %s", async (_case, of) => {
    const kindsOf = () => adaptersOf(lastLayout()).map((adapter) => adapter.api.kind);
    const { owner } = await openedOf(of, "");
    const without = kindsOf();
    const mounts = host.layoutMounts;

    expect(without).toContain(of.kind);
    act(() => owner.set(addressOf(of)));

    expect(rowNames()).toEqual([MACHINE]);
    expect(kindsOf()).toEqual(without);
    expect(host.layoutMounts).toBe(mounts);
  });

  it.each(EACH)(
    "opens the control plane that owns a Machine on the page of the control planes, from the metadata and from the section Place: %s",
    async (_case, of) => {
      await openedOf(of, "", { details: `${POOLS}/${MACHINE}` });

      for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
        const link = within(screen.getByTestId(testId)).getByRole("button");

        expect(link.textContent, testId).toBe(NAME);
        expect(link.getAttribute("data-capi-opens"), testId).toBe(`control-plane:${addressOf(of)}`);
        host.navigateExtension.mockClear();
        fireEvent.click(link);
        expect(host.navigateExtension.mock.calls, testId).toEqual([["control-planes", { details: addressOf(of) }]]);
      }
    },
  );
});

describe("the filter by a MachineDeployment and by a MachineSet (SPEC-0009, P10, P15)", () => {
  const ROLLING = "freelens-capi-rolling-out";
  const CLUSTER = `${ROLLING}/${ROLLING}`;
  const NAMESPACES = [HEALTHY, ROLLING];
  const DEPLOYMENT = `${ROLLING}-md-0-t96dp`;
  // The two MachineSets of the rollout, with the Machines that each controls.
  const OF_NEW = [`${DEPLOYMENT}-k525t-b5t8n`];
  const OF_OLD = [`${DEPLOYMENT}-xkg62-kkdsc`, `${DEPLOYMENT}-xkg62-tfl6d`];
  // Every Machine that the page reads: the three of healthy, and the control plane and the three workers of this Cluster.
  const EVERY = 7;

  interface Case {
    readonly kind: "MachineDeployment" | "MachineSet";
    readonly name: string;
    readonly rows: readonly string[];
  }

  const EACH: readonly (readonly [string, Case])[] = [
    ["a MachineDeployment", { kind: "MachineDeployment", name: DEPLOYMENT, rows: [...OF_NEW, ...OF_OLD] }],
    ["its new MachineSet", { kind: "MachineSet", name: `${DEPLOYMENT}-k525t`, rows: OF_NEW }],
    ["its old MachineSet", { kind: "MachineSet", name: `${DEPLOYMENT}-xkg62`, rows: OF_OLD }],
  ];
  const [[, OF_DEPLOYMENT]] = EACH;

  const addressOf = (kind: Case["kind"], name: string, namespace = ROLLING) =>
    `cluster.x-k8s.io/${kind}/${namespace}/${name}`;

  // The page over the Machines of healthy and of rolling-out, or of the states of a case, with nothing loaded yet.
  function mounted(
    value: string,
    {
      filter = "",
      states = ["healthy", "rolling-out"],
      namespaces = NAMESPACES,
      serving,
    }: { filter?: string; states?: string[]; namespaces?: string[]; serving?: ApiName[] } = {},
  ) {
    const stores = serve(serving);
    const cluster = detailsParam(filter);
    const owner = detailsParam(value);

    hold(stores, states);
    select(namespaces);
    render(pageOf(detailsParam(), cluster, owner));
    return { stores, cluster, owner, load: (kinds?: string[]) => loadEvery(namespaces, kinds) };
  }

  // The same page with every store loaded, the kinds of control plane once the Clusters are read.
  async function openedOf(value: string, options: Parameters<typeof mounted>[1] = {}) {
    const page = mounted(value, options);

    await page.load();
    await page.load(["KubeadmControlPlane"]);
    return page;
  }

  const ownerChip = () => screen.queryByTestId("capi-machines-owner-chip") as HTMLButtonElement | null;
  const headerText = () => screen.getByTestId("host-header").textContent;

  // The words that stand in the place of the rows, by the id of their case, and no others of the page.
  function wordsOf(testId: string): string | null {
    const shown = screen.queryAllByTestId(/^capi-machines-(empty|filter-|owner-(?!chip))/);

    expect(shown.map((words) => words.dataset.testid)).toEqual([testId]);
    expect(rowNames()).toEqual([]);
    return shown[0].textContent;
  }

  it.each(EACH)(
    "shows the Machines of %s alone, counted in the header, under a chip that names its kind and its name, and every Machine again once a click removes it",
    async (_case, { kind, name, rows }) => {
      const { owner, cluster } = await openedOf(addressOf(kind, name));
      const mounts = host.layoutMounts;

      expect(rowNames()).toEqual(rows);
      expect(headerText()).toContain(rows.length === 1 ? "1 item" : `${rows.length} items`);
      expect(chip()).toBeNull();
      expect(ownerChip()?.textContent).toBe(`${kind} ${name}`);
      expect(ownerChip()?.getAttribute("aria-label")).toBe(`Remove the filter by ${kind} ${name}`);
      expect(owner.set).not.toHaveBeenCalled();
      expect(owner.clear).not.toHaveBeenCalled();

      fireEvent.click(ownerChip() as HTMLButtonElement);

      expect(owner.clear).toHaveBeenCalledTimes(1);
      expect(cluster.clear).not.toHaveBeenCalled();
      expect(ownerChip()).toBeNull();
      expect(rowNames()).toHaveLength(EVERY);
      expect(host.layoutMounts).toBe(mounts);
    },
  );

  it.each(EACH)(
    "holds with the filter by Cluster, under both chips, and leaves it on when the press that Enter and Space make of a button removes the chip of %s",
    async (_case, { kind, name, rows }) => {
      const { owner, cluster } = await openedOf(addressOf(kind, name), { filter: CLUSTER });

      expect(rowNames()).toEqual(rows);
      expect(chip()?.nextElementSibling).toBe(ownerChip());
      for (const key of ["Enter", " "]) {
        const button = ownerChip() as HTMLButtonElement;

        button.focus();
        expect(document.activeElement).toBe(button);
        // Nothing stops the key, of which the browser then makes the press.
        expect(fireEvent.keyDown(button, { key })).toBe(true);
        expect(fireEvent.keyUp(button, { key })).toBe(true);
        owner.clear.mockClear();
        act(() => button.click());
        expect(owner.clear).toHaveBeenCalledTimes(1);
        expect(ownerChip()).toBeNull();
        expect(document.activeElement).toBe(screen.getByTestId("host-search"));
        expect(chip()?.textContent).toBe(`Cluster ${ROLLING}`);
        expect(rowNames()).toHaveLength(4);
        act(() => owner.set(addressOf(kind, name)));
        expect(rowNames()).toEqual(rows);
      }

      // A Cluster that the owner is not of: both filters hold, and no Machine is of the two.
      act(() => cluster.set(`${HEALTHY}/${HEALTHY}`));
      expect(wordsOf("capi-machines-empty")).toBe(
        `No Machines of ${HEALTHY} in ${HEALTHY} are of ${kind} ${name} in ${ROLLING}`,
      );
    },
  );

  it.each(["MachineDeployment", "MachineSet"] as const)(
    "says that a value names no %s that the page read, one deleted while its Machines are still there among them, and that its namespace is not selected",
    async (kind) => {
      const { stores, owner } = await openedOf(addressOf(kind, "another"));
      const missing = (name: string) =>
        `The address names no owner that the page read: no ${kind} ${name} in the namespace ${ROLLING}, which it read.`;
      const [, { name, rows }] = EACH.find(([, each]) => each.kind === kind) as (typeof EACH)[number];
      const store = kind === "MachineSet" ? stores.machineSets : stores.machineDeployments;

      expect(wordsOf("capi-machines-owner-missing")).toBe(missing("another"));
      expect(ownerChip()?.textContent).toBe(`${kind} another`);

      act(() => owner.set(addressOf(kind, name)));
      expect(rowNames()).toEqual(rows);
      act(() => store?.set(store.items.filter((item) => item.getName() !== name)));
      expect(wordsOf("capi-machines-owner-missing")).toBe(missing(name));

      act(() => owner.set(addressOf(kind, "another", "default")));
      expect(wordsOf("capi-machines-owner-outside")).toBe(
        `The namespace default of the ${kind} another is not selected in the namespace filter, so the page has not read its Machines.`,
      );
    },
  );

  it("says that a MachineSet with no Machine has none, beside another of its MachineDeployment that has two, and that a MachineDeployment has none once those are gone", async () => {
    const STATES = "freelens-capi-rollout-states";
    const { stores, owner } = await openedOf(addressOf("MachineSet", `${STATES}-on-delete-9tgkt`, STATES), {
      states: ["rollout-states"],
      namespaces: [STATES],
    });

    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineSet ${STATES}-on-delete-9tgkt in ${STATES}`);
    expect(headerText()).toContain("0 items");

    act(() => owner.set(addressOf("MachineDeployment", `${STATES}-on-delete`, STATES)));
    expect(rowNames()).toEqual([`${STATES}-on-delete-wrd8d-44cgs`, `${STATES}-on-delete-wrd8d-dfvcj`]);

    act(() =>
      stores.machines?.set(stores.machines.items.filter((machine) => !machine.getName().includes("on-delete"))),
    );
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineDeployment ${STATES}-on-delete in ${STATES}`);
    expect(headerText()).toContain("0 items");
  });

  it("shows the spinner and no count while the MachineSets that tell the Machines of a MachineDeployment load, and its Machines once they are read, with no other change", async () => {
    const { owner, load } = mounted(addressOf("MachineDeployment", DEPLOYMENT));

    await load(["Machine", "Cluster", "MachineDeployment"]);
    await load(["KubeadmControlPlane"]);
    expect(within(screen.getByTestId("capi-machines-filter-pending")).getByTestId("host-cell-spinner")).toBeDefined();
    wordsOf("capi-machines-filter-pending");
    expect(headerText()).not.toMatch(/item/);
    expect(screen.queryByTestId("capi-machines-not-counted")).toBeNull();
    expect(ownerChip()?.textContent).toBe(`MachineDeployment ${DEPLOYMENT}`);

    // A MachineSet controls its Machines itself, so its own rows wait for nothing, and neither does the answer that it has
    // none.
    act(() => owner.set(addressOf("MachineSet", `${DEPLOYMENT}-xkg62`)));
    expect(rowNames()).toEqual(OF_OLD);
    act(() => owner.set(addressOf("MachineSet", "another")));
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineSet another in ${ROLLING}`);
    expect(headerText()).toContain("0 items");
    act(() => owner.set(addressOf("MachineDeployment", DEPLOYMENT)));

    // A MachineDeployment that is not there is said before its MachineSets are read, and counted as none.
    act(() => owner.set(addressOf("MachineDeployment", "another")));
    expect(wordsOf("capi-machines-owner-missing")).toContain("no MachineDeployment another");
    expect(headerText()).toContain("0 items");
    act(() => owner.set(addressOf("MachineDeployment", DEPLOYMENT)));
    wordsOf("capi-machines-filter-pending");

    await load(["MachineSet"]);
    expect(rowNames()).toEqual(OF_DEPLOYMENT.rows);
    expect(headerText()).toContain("3 items");
  });

  it("says that the MachineSets of a MachineDeployment are held back after a read that failed, not counted, and never that it has no Machine", async () => {
    const { stores, owner, load } = mounted(addressOf("MachineDeployment", DEPLOYMENT));

    const sets = stores.machineSets as FakeStore;

    // A first load that the cluster refused: the store holds none of them.
    sets.set([]);
    sets.failures = [
      new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machinesets", {
        cause: { kind: "Status", code: 403, message: "machinesets.cluster.x-k8s.io is forbidden" },
      }),
    ];
    await load();
    await load(["KubeadmControlPlane"]);

    expect(wordsOf("capi-machines-owner-sets-held")).toBe(
      `The MachineSets of the namespace ${ROLLING}, which tell the Machines of the MachineDeployment ${DEPLOYMENT}, could not be read, and are held back until a load of them ends well.`,
    );
    expect(screen.getByTestId("capi-machines-owner-sets-held").getAttribute("role")).toBe("status");
    expect(screen.getByTestId("capi-machines-not-counted").textContent).toBe("not counted");
    expect(headerText()).not.toMatch(/item/);

    act(() => owner.set(addressOf("MachineSet", `${DEPLOYMENT}-k525t`)));
    expect(rowNames()).toEqual(OF_NEW);
    expect(headerText()).toContain("1 item");
  });

  it("says that a MachineDeployment has no Machine on a cluster that serves no MachineSets, where there is none", async () => {
    await openedOf(addressOf("MachineDeployment", DEPLOYMENT), {
      serving: ["clusters", "machines", "machineDeployments"],
    });

    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineDeployment ${DEPLOYMENT} in ${ROLLING}`);
  });

  it("keeps the Machines of a MachineDeployment through its MachineSets as last read, after a refresh of them that failed", async () => {
    const { stores } = await openedOf(addressOf("MachineDeployment", DEPLOYMENT));
    const sets = adaptersOf(lastLayout()).find((adapter) => adapter.api.kind === "MachineSet");

    sets?.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.machineSets?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    // The refresh did fail for the page, which says so over the list.
    expect(screen.getByTestId("capi-machines-page").textContent).toMatch(/MachineSets could not be read again/);
    expect(rowNames()).toEqual(OF_DEPLOYMENT.rows);
    expect(headerText()).toContain("3 items");
  });

  it("brings the Machines of a MachineSet that arrives, and takes away those of one that goes, with no change of the Machines", async () => {
    const { stores, load } = mounted(addressOf("MachineDeployment", DEPLOYMENT));
    const sets = stores.machineSets as FakeStore;
    const every = [...sets.items];

    sets.set(every.filter((set) => set.getName() !== `${DEPLOYMENT}-xkg62`));
    await load();
    await load(["KubeadmControlPlane"]);
    expect(rowNames()).toEqual(OF_NEW);

    act(() => sets.set(every));
    expect(rowNames()).toEqual([...OF_NEW, ...OF_OLD]);

    act(() => sets.set(every.filter((set) => set.getName() !== `${DEPLOYMENT}-k525t`)));
    expect(rowNames()).toEqual(OF_OLD);
  });

  it.each(EACH)("reads no store more with the filter than without it: %s", async (_case, { kind, name, rows }) => {
    const kindsOf = () => adaptersOf(lastLayout()).map((adapter) => adapter.api.kind);
    const { owner } = await openedOf("");
    const without = kindsOf();
    const mounts = host.layoutMounts;

    expect(without).toEqual(expect.arrayContaining(["MachineDeployment", "MachineSet"]));
    act(() => owner.set(addressOf(kind, name)));

    expect(rowNames()).toEqual(rows);
    expect(kindsOf()).toEqual(without);
    expect(host.layoutMounts).toBe(mounts);
  });
});

describe("the filter by a health check (SPEC-0013, P8)", () => {
  const STATES = "freelens-capi-health-check-states";
  const CLUSTER = `${STATES}/${STATES}`;
  const WORKERS = `${STATES}-workers`;
  const OWNER = `cluster.x-k8s.io/MachineSet/${STATES}/${WORKERS}`;
  const NAMESPACES = [HEALTHY, STATES];
  // The targets of three checks of the set, as the controller wrote them in `status.targets`, in the order of the list.
  const AT_THE_BOUND = [`${WORKERS}-bk4zt`, `${WORKERS}-c7fpx`, `${WORKERS}-g5rnd`];
  const EXTERNAL = [`${WORKERS}-c7fpx`, `${WORKERS}-q3cyr`, `${WORKERS}-r5snk`];
  const ALONE = [`${STATES}-alone`];
  const EVERY =
    ofKind(fixtureSet("healthy"), "Machine").length + ofKind(fixtureSet("health-check-states"), "Machine").length;

  const addressOf = (name: string, namespace = STATES) => `${namespace}/${name}`;

  // The page over the Machines of healthy and of health-check-states, with nothing loaded yet.
  function mounted(
    value: string,
    {
      filter = "",
      by = "",
      namespaces = NAMESPACES,
      serving,
    }: { filter?: string; by?: string; namespaces?: string[]; serving?: ApiName[] } = {},
  ) {
    const stores = serve(serving);
    const cluster = detailsParam(filter);
    const owner = detailsParam(by);
    const check = detailsParam(value);

    hold(stores, ["healthy", "health-check-states"]);
    select(namespaces);
    render(pageOf(detailsParam(), cluster, owner, check));
    return { stores, cluster, owner, check, load: (kinds?: string[]) => loadEvery(namespaces, kinds) };
  }

  // The same page with every store loaded, the kinds of control plane once the Clusters are read.
  async function openedOf(value: string, options: Parameters<typeof mounted>[1] = {}) {
    const page = mounted(value, options);

    await page.load();
    await page.load(["KubeadmControlPlane"]);
    return page;
  }

  const checkChip = () => screen.queryByTestId("capi-machines-health-check-chip") as HTMLButtonElement | null;
  const ownerChip = () => screen.queryByTestId("capi-machines-owner-chip") as HTMLButtonElement | null;
  const headerText = () => screen.getByTestId("host-header").textContent;

  // The words that stand in the place of the rows, by the id of their case, and no others of the page.
  function wordsOf(testId: string): string | null {
    const shown = screen.queryAllByTestId(/^capi-machines-(empty|filter-|owner-(?!chip)|health-check-(?!chip))/);

    expect(shown.map((words) => words.dataset.testid)).toEqual([testId]);
    expect(rowNames()).toEqual([]);
    return shown[0].textContent;
  }

  it.each([
    ["at-the-bound", AT_THE_BOUND],
    ["external", EXTERNAL],
    ["no-owner", ALONE],
  ])(
    "shows the targets of the health check %s alone, counted in the header, under a chip that names it, and every Machine again once a click removes it",
    async (name, rows) => {
      const { check, cluster, owner } = await openedOf(addressOf(name));
      const mounts = host.layoutMounts;

      expect(rowNames().sort()).toEqual(rows);
      expect(headerText()).toContain(rows.length === 1 ? "1 item" : `${rows.length} items`);
      expect(chip()).toBeNull();
      expect(ownerChip()).toBeNull();
      expect(checkChip()?.textContent).toBe(`MachineHealthCheck ${name}`);
      expect(checkChip()?.getAttribute("aria-label")).toBe(`Remove the filter by MachineHealthCheck ${name}`);
      expect(check.set).not.toHaveBeenCalled();
      expect(check.clear).not.toHaveBeenCalled();

      fireEvent.click(checkChip() as HTMLButtonElement);

      expect(check.clear).toHaveBeenCalledTimes(1);
      expect(cluster.clear).not.toHaveBeenCalled();
      expect(owner.clear).not.toHaveBeenCalled();
      expect(checkChip()).toBeNull();
      expect(rowNames()).toHaveLength(EVERY);
      expect(host.layoutMounts).toBe(mounts);
    },
  );

  it("shows the targets that the controller wrote, and never a Machine that the selector alone names", async () => {
    // The check selects this worker by its labels too, which an annotation takes out of its targets.
    await openedOf(addressOf("at-the-bound"));

    expect(rowNames()).not.toContain(`${WORKERS}-h8wqj`);
    expect(rowNames()).toHaveLength(AT_THE_BOUND.length);
  });

  it("holds with the filters by Cluster and by owner, under the three chips, and leaves them on when the press that Enter and Space make of a button removes its chip", async () => {
    const { check, cluster, owner } = await openedOf(addressOf("at-the-bound"), { filter: CLUSTER, by: OWNER });
    const ofBoth = rowNames().length;

    expect(rowNames().sort()).toEqual(AT_THE_BOUND);
    expect(chip()?.nextElementSibling).toBe(ownerChip());
    expect(ownerChip()?.nextElementSibling).toBe(checkChip());
    for (const key of ["Enter", " "]) {
      const button = checkChip() as HTMLButtonElement;

      button.focus();
      expect(document.activeElement).toBe(button);
      // Nothing stops the key, of which the browser then makes the press.
      expect(fireEvent.keyDown(button, { key })).toBe(true);
      expect(fireEvent.keyUp(button, { key })).toBe(true);
      check.clear.mockClear();
      act(() => button.click());
      expect(check.clear).toHaveBeenCalledTimes(1);
      expect(checkChip()).toBeNull();
      expect(document.activeElement).toBe(screen.getByTestId("host-search"));
      expect(chip()?.textContent).toBe(`Cluster ${STATES}`);
      expect(ownerChip()?.textContent).toBe(`MachineSet ${WORKERS}`);
      expect(rowNames().length).toBeGreaterThan(ofBoth);
      act(() => check.set(addressOf("at-the-bound")));
      expect(rowNames().sort()).toEqual(AT_THE_BOUND);
    }

    // A check whose only target has no owner: no Machine is of the check and of the owner, with the Cluster and
    // without.
    act(() => check.set(addressOf("no-owner")));
    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of ${STATES} in ${STATES} and of MachineSet ${WORKERS} are of MachineHealthCheck no-owner in ${STATES}`,
    );
    act(() => cluster.clear());
    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of MachineSet ${WORKERS} are of MachineHealthCheck no-owner in ${STATES}`,
    );
    act(() => owner.clear());
    expect(rowNames()).toEqual(ALONE);
    act(() => cluster.set(`${HEALTHY}/${HEALTHY}`));
    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of ${HEALTHY} in ${HEALTHY} are of MachineHealthCheck no-owner in ${STATES}`,
    );
  });

  it("shows every Machine and no chip for an empty value, and says of a check with no target that it has none", async () => {
    const { check } = await openedOf("");

    expect(rowNames()).toHaveLength(EVERY);
    expect(checkChip()).toBeNull();

    act(() => check.set(addressOf("no-targets")));
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineHealthCheck no-targets in ${STATES}`);
    expect(headerText()).toContain("0 items");
  });

  it("says that a value names no health check, as written in the chip, that names one that the page did not read, one deleted while its targets are still there among them, and that its namespace is not selected", async () => {
    const { stores, check } = await openedOf("external");
    const missing = (name: string) =>
      `The address names no health check that the page read: no MachineHealthCheck ${name} in the namespace ${STATES}, which it read.`;
    const checks = stores.healthChecks as FakeStore;

    expect(wordsOf("capi-machines-health-check-invalid")).toBe(
      'The address names no health check: the value of health-check is "external", which is not <namespace>/<name>.',
    );
    expect(screen.getByTestId("capi-machines-health-check-invalid").getAttribute("role")).toBe("status");
    expect(checkChip()?.textContent).toBe("external");

    act(() => check.set(addressOf("another")));
    expect(wordsOf("capi-machines-health-check-missing")).toBe(missing("another"));
    expect(checkChip()?.textContent).toBe("MachineHealthCheck another");
    // A check of this name is in another namespace alone, which is not the one of the address.
    act(() => check.set(addressOf("external", HEALTHY)));
    expect(wordsOf("capi-machines-health-check-missing")).toContain(`in the namespace ${HEALTHY}`);

    act(() => check.set(addressOf("external")));
    expect(rowNames().sort()).toEqual(EXTERNAL);
    act(() => checks.set(checks.items.filter((item) => item.getName() !== "external")));
    expect(wordsOf("capi-machines-health-check-missing")).toBe(missing("external"));

    act(() => check.set(addressOf("external", "default")));
    expect(wordsOf("capi-machines-health-check-outside")).toBe(
      "The namespace default of the MachineHealthCheck external is not selected in the namespace filter, so the page has not read its Machines.",
    );
  });

  it("shows the spinner and no count while the health checks load, and the targets once they are read, with no other change", async () => {
    const { load } = mounted(addressOf("external"));

    await load(["Machine", "Cluster", "MachineSet", "MachineDeployment", "MachinePool"]);
    await load(["KubeadmControlPlane"]);
    expect(within(screen.getByTestId("capi-machines-filter-pending")).getByTestId("host-cell-spinner")).toBeDefined();
    wordsOf("capi-machines-filter-pending");
    expect(headerText()).not.toMatch(/item/);
    expect(screen.queryByTestId("capi-machines-not-counted")).toBeNull();
    expect(checkChip()?.textContent).toBe("MachineHealthCheck external");

    await load(["MachineHealthCheck"]);
    expect(rowNames().sort()).toEqual(EXTERNAL);
    expect(headerText()).toContain("3 items");
  });

  it("says that the health checks are held back after a read that failed, not counted, and never that the check has no Machine", async () => {
    const { stores, load } = mounted(addressOf("external"));
    const checks = stores.healthChecks as FakeStore;

    // A first load that the cluster refused: the store holds none of them.
    checks.set([]);
    checks.failures = [
      new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machinehealthchecks", {
        cause: { kind: "Status", code: 403, message: "machinehealthchecks.cluster.x-k8s.io is forbidden" },
      }),
    ];
    await load();
    await load(["KubeadmControlPlane"]);

    expect(wordsOf("capi-machines-health-check-held")).toBe(
      `The MachineHealthChecks of the namespace ${STATES}, which tell the Machines of the MachineHealthCheck external, could not be read, and are held back until a load of them ends well.`,
    );
    expect(screen.getByTestId("capi-machines-not-counted").textContent).toBe("not counted");
    expect(headerText()).not.toMatch(/item/);
  });

  it("says that the check has no Machine on a cluster that serves no health checks, where there is none, and that its namespace is not selected", async () => {
    const { check } = await openedOf(addressOf("external"), { serving: ["clusters", "machines", "machineSets"] });

    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineHealthCheck external in ${STATES}`);
    act(() => check.set(addressOf("external", "default")));
    expect(wordsOf("capi-machines-health-check-outside")).toContain("The namespace default of the MachineHealthCheck");
  });

  it("keeps the targets as last read after a refresh of the health checks that failed", async () => {
    const { stores } = await openedOf(addressOf("external"));
    const checks = adaptersOf(lastLayout()).find((adapter) => adapter.api.kind === "MachineHealthCheck");

    checks?.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.healthChecks?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    // The refresh did fail for the page, which says so over the list.
    expect(screen.getByTestId("capi-machines-page").textContent).toMatch(/could not be read again/);
    expect(rowNames().sort()).toEqual(EXTERNAL);
    expect(headerText()).toContain("3 items");
  });

  it("follows the targets of the check as its status changes, with no change of the Machines", async () => {
    const { stores } = await openedOf(addressOf("external"));
    const checks = stores.healthChecks as FakeStore;
    const every = [...checks.items];
    const changed = structuredClone(
      ofKind<KubeObject>(fixtureSet("health-check-states"), "MachineHealthCheck").find(
        (item) => item.metadata.name === "external",
      ),
    ) as KubeObject & { metadata: { resourceVersion?: string }; status: { targets: string[] } };

    changed.status.targets = [`${WORKERS}-c7fpx`];
    changed.metadata.resourceVersion = `${changed.metadata.resourceVersion}1`;
    act(() =>
      checks.set([
        ...every.filter((item) => item.getName() !== "external"),
        hostObject(changed as unknown as Record<string, unknown>),
      ]),
    );
    expect(rowNames()).toEqual([`${WORKERS}-c7fpx`]);
    expect(headerText()).toContain("1 item");

    act(() => checks.set(every));
    expect(rowNames().sort()).toEqual(EXTERNAL);
  });

  it("reads no store more with the filter than without it", async () => {
    const kindsOf = () => adaptersOf(lastLayout()).map((adapter) => adapter.api.kind);
    const { check } = await openedOf("");
    const without = kindsOf();
    const mounts = host.layoutMounts;

    expect(without).toContain("MachineHealthCheck");
    act(() => check.set(addressOf("external")));

    expect(rowNames().sort()).toEqual(EXTERNAL);
    expect(kindsOf()).toEqual(without);
    expect(host.layoutMounts).toBe(mounts);
  });
});

describe("the filter by a drain rule (SPEC-0013, P8, P10)", () => {
  const STATES = "freelens-capi-health-check-states";
  const CLUSTER = `${STATES}/${STATES}`;
  const WORKERS = `${STATES}-workers`;
  const OWNER = `cluster.x-k8s.io/MachineSet/${STATES}/${WORKERS}`;
  const NAMESPACES = [HEALTHY, STATES];
  const SET = ofKind<KubeObject>(fixtureSet("health-check-states"), "Machine");
  const OF_SET = SET.map((machine) => machine.metadata.name).sort();
  // The Machines of the set with the one label that 20-skip-monitoring selects.
  const LABELLED = SET.filter((machine) => machine.metadata.labels?.["health-check"] === "at-the-bound")
    .map((machine) => machine.metadata.name)
    .sort();
  const EVERY = ofKind(fixtureSet("healthy"), "Machine").length + OF_SET.length;
  const SPINNER = "capi-machines-filter-pending";

  const addressOf = (name: string, namespace = STATES) => `${namespace}/${name}`;

  // A rule of the set with another spec, or another name, as the host gives a change of it.
  const changed = (stores: Partial<Record<ApiName, FakeStore>>, name: string, spec: Record<string, unknown>) => {
    const rules = stores.drainRules as FakeStore;
    const rule = structuredClone(
      ofKind<KubeObject>(fixtureSet("health-check-states"), "MachineDrainRule").find(
        (item) => item.metadata.name === name,
      ),
    ) as KubeObject & { metadata: { resourceVersion?: string } };

    rule.metadata.resourceVersion = `${rule.metadata.resourceVersion ?? ""}1`;
    rules.set([
      ...rules.items.filter((item) => item.getName() !== name),
      hostObject({ ...rule, spec: { ...rule.spec, ...spec } } as unknown as Record<string, unknown>),
    ]);
  };

  function mounted(
    value: string,
    {
      filter = "",
      by = "",
      watched = "",
      namespaces = NAMESPACES,
      serving,
    }: { filter?: string; by?: string; watched?: string; namespaces?: string[]; serving?: ApiName[] } = {},
  ) {
    const stores = serve(serving);
    const cluster = detailsParam(filter);
    const owner = detailsParam(by);
    const check = detailsParam(watched);
    const rule = detailsParam(value);

    hold(stores, ["healthy", "health-check-states"]);
    select(namespaces);
    render(pageOf(detailsParam(), cluster, owner, check, rule));
    return { stores, cluster, owner, check, rule, load: (kinds?: string[]) => loadEvery(namespaces, kinds) };
  }

  async function openedOf(value: string, options: Parameters<typeof mounted>[1] = {}) {
    const page = mounted(value, options);

    await page.load();
    await page.load(["KubeadmControlPlane"]);
    return page;
  }

  const ruleChip = () => screen.queryByTestId("capi-machines-drain-rule-chip") as HTMLButtonElement | null;
  const headerText = () => screen.getByTestId("host-header").textContent;

  // The words that stand in the place of the rows, by the id of their case, and no others of the page.
  function wordsOf(testId: string): string | null {
    const shown = screen.queryAllByTestId(
      /^capi-machines-(empty|filter-|owner-(?!chip)|health-check-(?!chip)|drain-rule-(?!chip))/,
    );

    expect(shown.map((words) => words.dataset.testid)).toEqual([testId]);
    expect(rowNames()).toEqual([]);
    return shown[0].textContent;
  }

  it.each([
    ["20-skip-monitoring", "the labels of the Machines", LABELLED],
    ["30-wait-jobs", "the labels of their Cluster", OF_SET],
    ["40-drain-rest", "none, every Machine of its namespace and no other", OF_SET],
  ])(
    "shows the Machines to which %s applies, by %s, counted in the header, under a chip that names it, and every Machine again once a click removes it",
    async (name, _by, machines) => {
      const { rule, cluster, owner, check } = await openedOf(addressOf(name));
      const mounts = host.layoutMounts;

      expect(machines.length).toBeGreaterThan(1);
      expect(rowNames().sort()).toEqual(machines);
      expect(headerText()).toContain(`${machines.length} items`);
      expect(chip()).toBeNull();
      expect(ruleChip()?.textContent).toBe(`MachineDrainRule ${name}`);
      expect(ruleChip()?.getAttribute("aria-label")).toBe(`Remove the filter by MachineDrainRule ${name}`);
      expect(rule.set).not.toHaveBeenCalled();
      expect(rule.clear).not.toHaveBeenCalled();

      fireEvent.click(ruleChip() as HTMLButtonElement);

      expect(rule.clear).toHaveBeenCalledTimes(1);
      for (const other of [cluster, owner, check]) expect(other.clear).not.toHaveBeenCalled();
      expect(ruleChip()).toBeNull();
      expect(rowNames()).toHaveLength(EVERY);
      expect(host.layoutMounts).toBe(mounts);
    },
  );

  it("holds with the filters by Cluster, by owner and by health check, under the four chips, and gives the focus to the search when its chip that had it is removed", async () => {
    const { rule, cluster, owner, check } = await openedOf(addressOf("20-skip-monitoring"), {
      filter: CLUSTER,
      by: OWNER,
      watched: addressOf("external"),
    });
    const targets = rowNames();

    // Of the three targets of external, the one that has the label of the rule too.
    expect(targets).toEqual([`${WORKERS}-c7fpx`]);
    expect(LABELLED).toContain(targets[0]);
    expect(screen.getByTestId("capi-machines-health-check-chip").nextElementSibling).toBe(ruleChip());
    expect(chip()?.textContent).toBe(`Cluster ${STATES}`);

    (ruleChip() as HTMLButtonElement).focus();
    act(() => ruleChip()?.click());
    expect(rule.clear).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByTestId("host-search"));
    expect(rowNames().length).toBeGreaterThan(targets.length);

    // The Machine alone has no owner and is the target of another check: no Machine is of all that the filters name.
    act(() => rule.set(addressOf("20-skip-monitoring")));
    act(() => check.set(addressOf("no-owner")));
    act(() => owner.clear());
    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of ${STATES} in ${STATES} and of MachineHealthCheck no-owner are of MachineDrainRule 20-skip-monitoring in ${STATES}`,
    );
    act(() => cluster.clear());
    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of MachineHealthCheck no-owner are of MachineDrainRule 20-skip-monitoring in ${STATES}`,
    );
    act(() => check.clear());
    expect(rowNames().sort()).toEqual(LABELLED);
    act(() => cluster.set(`${HEALTHY}/${HEALTHY}`));
    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of ${HEALTHY} in ${HEALTHY} are of MachineDrainRule 20-skip-monitoring in ${STATES}`,
    );
    // A check that names nothing comes before the rule, since no rule gives a row there.
    act(() => check.set(addressOf("another")));
    expect(wordsOf("capi-machines-health-check-missing")).toContain("no MachineHealthCheck another");
    act(() => check.set("another"));
    expect(wordsOf("capi-machines-health-check-invalid")).toContain('health-check is "another"');
    act(() => check.clear());
    act(() => cluster.clear());
    act(() => owner.set(`cluster.x-k8s.io/MachineSet/${HEALTHY}/freelens-capi-healthy-md-0-m9x7h-m5gtb`));
    expect(wordsOf("capi-machines-empty")).toBe(
      `No Machines of MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb are of MachineDrainRule 20-skip-monitoring in ${STATES}`,
    );
  });

  it("says that a value names no drain rule, as written in the chip, that names one that the page did not read, that its namespace is not selected, and of a rule that applies to no Machine that it has none", async () => {
    const { stores, rule } = await openedOf("40-drain-rest");

    expect(wordsOf("capi-machines-drain-rule-invalid")).toBe(
      'The address names no drain rule: the value of drain-rule is "40-drain-rest", which is not <namespace>/<name>.',
    );
    expect(screen.getByTestId("capi-machines-drain-rule-invalid").getAttribute("role")).toBe("status");
    expect(ruleChip()?.textContent).toBe("40-drain-rest");

    // A rule of this name is in another namespace alone, which is not the one of the address.
    act(() => rule.set(addressOf("40-drain-rest", HEALTHY)));
    expect(wordsOf("capi-machines-drain-rule-missing")).toBe(
      `The address names no drain rule that the page read: no MachineDrainRule 40-drain-rest in the namespace ${HEALTHY}, which it read.`,
    );
    act(() => rule.set(addressOf("40-drain-rest", "default")));
    expect(wordsOf("capi-machines-drain-rule-outside")).toBe(
      "The namespace default of the MachineDrainRule 40-drain-rest is not selected in the namespace filter, so the page has not read its Machines.",
    );

    act(() => rule.set(addressOf("40-drain-rest")));
    expect(rowNames().sort()).toEqual(OF_SET);
    act(() => changed(stores, "40-drain-rest", { machines: [{ selector: { matchLabels: { a: "b" } } }] }));
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineDrainRule 40-drain-rest in ${STATES}`);
    expect(headerText()).toContain("0 items");
    // The rule changes again, with no change of the Machines.
    act(() =>
      changed(stores, "40-drain-rest", {
        machines: [{ selector: { matchLabels: { "health-check": "at-the-bound" } } }],
      }),
    );
    expect(rowNames().sort()).toEqual(LABELLED);
  });

  it("says of a rule with a selector that is not valid, of its Machines or of its Pods, that it selects no Machine and that the drain fails (P11)", async () => {
    const { stores } = await openedOf(addressOf("40-drain-rest"));
    const selector = { matchExpressions: [{ key: "a", operator: "Near" }] };

    for (const spec of [{ machines: [{ selector }] }, { machines: [], pods: [{ namespaceSelector: selector }] }]) {
      act(() => changed(stores, "40-drain-rest", spec));
      expect(wordsOf("capi-machines-drain-rule-not-valid")).toBe(
        `A selector of the MachineDrainRule 40-drain-rest in ${STATES} is not valid, so it selects no Machine, and the drain of a Machine of the namespace fails.`,
      );
    }
  });

  it.each([
    ["the drain rules", "MachineDrainRule"],
    ["the Clusters", "Cluster"],
    ["the Machines", "Machine"],
  ])(
    "shows the spinner and no count while %s load, never that the rule has no Machine, and its Machines once they are read",
    async (_kind, last) => {
      const { load } = mounted(addressOf("30-wait-jobs"));
      const kinds = ["Machine", "Cluster", "MachineDrainRule", "MachineHealthCheck", "MachineSet"];

      await load(kinds.filter((kind) => kind !== last));
      expect(rowNames()).toEqual([]);
      if (last !== "Machine") {
        wordsOf(SPINNER);
        expect(within(screen.getByTestId(SPINNER)).getByTestId("host-cell-spinner")).toBeDefined();
      }
      expect(screen.queryByTestId("capi-machines-empty")).toBeNull();
      expect(headerText()).not.toMatch(/item/);
      expect(screen.queryByTestId("capi-machines-not-counted")).toBeNull();

      await load([last]);
      expect(rowNames().sort()).toEqual(OF_SET);
      expect(headerText()).toContain(`${OF_SET.length} items`);
    },
  );

  it.each([
    [
      "the drain rules",
      "drainRules" as const,
      "held",
      `The MachineDrainRules of the namespace ${STATES}, which tell the Machines of the MachineDrainRule 30-wait-jobs, could not be read, and are held back until a load of them ends well.`,
    ],
    [
      "the Clusters",
      "clusters" as const,
      "unread-clusters",
      `The Clusters of the namespace ${STATES}, whose labels the MachineDrainRule 30-wait-jobs asks, could not be read.`,
    ],
  ])(
    "says that %s could not be read, not counted, and never that the rule has no Machine",
    async (_kind, name, state, words) => {
      const { stores, load } = mounted(addressOf("30-wait-jobs"));
      const store = stores[name] as FakeStore;

      // A first load that the cluster refused: the store holds none of them.
      store.set([]);
      store.failures = [
        new Error(`Failed to load ${store.api.apiBase}`, {
          cause: { kind: "Status", code: 403, message: `${name} is forbidden` },
        }),
      ];
      await load();

      expect(wordsOf(`capi-machines-drain-rule-${state}`)).toBe(words);
      expect(screen.getByTestId("capi-machines-not-counted").textContent).toBe("not counted");
      expect(headerText()).not.toMatch(/item/);
    },
  );

  it.each([
    ["20-skip-monitoring", LABELLED],
    ["40-drain-rest", OF_SET],
  ])(
    "shows and counts the Machines of %s, which asks no label of a Cluster, with the Clusters refused",
    async (name, machines) => {
      const { stores, load } = mounted(addressOf(name));
      const store = stores.clusters as FakeStore;

      store.set([]);
      store.failures = [
        new Error(`Failed to load ${store.api.apiBase}`, {
          cause: { kind: "Status", code: 403, message: "clusters is forbidden" },
        }),
      ];
      await load();

      expect(rowNames().sort()).toEqual(machines);
      expect(headerText()).toContain(`${machines.length} items`);
      expect(screen.queryByTestId("capi-machines-not-counted")).toBeNull();
      expect(screen.queryByTestId("capi-machines-drain-rule-unread-clusters")).toBeNull();
    },
  );

  it("says that the rule has no Machine on a cluster that serves no drain rules, where there is none", async () => {
    await openedOf(addressOf("30-wait-jobs"), { serving: ["clusters", "machines", "machineSets"] });

    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineDrainRule 30-wait-jobs in ${STATES}`);
  });

  it("follows the labels of the Cluster of the Machines, and mounts nothing again as the filter comes and goes: the page reads the rules with and without it (P13)", async () => {
    const kindsOf = () => adaptersOf(lastLayout()).map((adapter) => adapter.api.kind);
    const { stores, rule } = await openedOf("");
    const without = kindsOf();
    const mounts = host.layoutMounts;
    const clusters = stores.clusters as FakeStore;
    const [plain] = ofKind<KubeObject>(fixtureSet("health-check-states"), "Cluster");

    expect(rowNames()).toHaveLength(EVERY);
    expect(ruleChip()).toBeNull();
    expect(without).toContain("MachineDrainRule");
    act(() => rule.set(addressOf("30-wait-jobs")));
    expect(rowNames().sort()).toEqual(OF_SET);
    act(() =>
      clusters.set([
        ...clusters.items.filter((item) => item.getName() !== STATES),
        hostObject({
          ...plain,
          metadata: { ...plain.metadata, resourceVersion: "another", labels: { stage: "test" } },
        } as unknown as Record<string, unknown>),
      ]),
    );
    expect(wordsOf("capi-machines-empty")).toBe(`No Machines of MachineDrainRule 30-wait-jobs in ${STATES}`);
    expect(kindsOf()).toEqual(without);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("gives the rules to the details of a Machine, whose row Drain rules opens one on its page (P12)", async () => {
    const stores = serve();
    const [machine] = LABELLED;

    hold(stores, ["health-check-states"]);
    select([STATES]);
    render(pageOf(detailsParam(`${STATES}/${machine}`)));
    await loadEvery([STATES]);
    await loadEvery([STATES], ["KubeadmControlPlane"]);

    const lines = screen.getAllByTestId("capi-machine-place-drain-rule");

    expect(lines.map((line) => line.textContent)).toEqual([
      "10-logging-first",
      "20-skip-monitoring",
      "30-wait-jobs",
      "40-drain-rest",
    ]);
    fireEvent.click(within(lines[1]).getByRole("button"));
    expect(host.navigateExtension.mock.calls).toEqual([
      ["machine-drain-rules", { details: `${STATES}/20-skip-monitoring` }],
    ]);
  });
});

describe("the doors to the MachinePools, to a control plane, to the MachineHealthChecks, to the MachineDrainRules, to the Machines of an owner, of a check or of a rule, to the IP addresses and to an ExtensionConfig (SPEC-0010, P3, P9, P14; SPEC-0011, P7, P11; SPEC-0013, P8, P12; SPEC-0015, P13; view-doors.ts)", () => {
  it("each open one page with one parameter, which clears the others of that page, and one entry of the history", () => {
    const doors = viewDoors(EXTENSION);

    doors.openMachinePool("team-a", "blue");
    doors.openList("machine-pools", "team-a", "prod");
    doors.openOwnedMachines({ group: "cluster.x-k8s.io", kind: "MachinePool", namespace: "team-a", name: "blue" });
    doors.openControlPlane({ group: "a.example", kind: "ExampleControlPlane", namespace: "team-a", name: "blue" });
    // The doors of a health check (SPEC-0013, P8, P12).
    doors.openMachineHealthCheck("team-a", "blue");
    doors.openHealthCheckMachines("team-a", "blue");
    doors.openList("machine-health-checks", "team-a", "prod");
    // Those of a drain rule (SPEC-0013, P8, P12).
    doors.openMachineDrainRule("team-a", "blue");
    doors.openDrainRuleMachines("team-a", "blue");
    doors.openList("machine-drain-rules", "team-a", "prod");
    doors.openIPAddressClaim("team-a", "blue");
    doors.openIPAddress("team-a", "blue");
    doors.openExtensionConfig("blue");

    expect(host.navigateExtension.mock.calls).toEqual([
      ["machine-pools", { details: "team-a/blue" }],
      ["machine-pools", { cluster: "team-a/prod" }],
      ["machines", { owner: "cluster.x-k8s.io/MachinePool/team-a/blue" }],
      ["control-planes", { details: "a.example/ExampleControlPlane/team-a/blue" }],
      ["machine-health-checks", { details: "team-a/blue" }],
      ["machines", { "health-check": "team-a/blue" }],
      ["machine-health-checks", { cluster: "team-a/prod" }],
      ["machine-drain-rules", { details: "team-a/blue" }],
      ["machines", { "drain-rule": "team-a/blue" }],
      ["machine-drain-rules", { cluster: "team-a/prod" }],
      ["ip-addresses", { details: "team-a/blue" }],
      ["ip-addresses", { details: "address/team-a/blue" }],
      ["runtime-extensions", { details: "blue" }],
    ]);
  });
});

describe("the reads that the page publishes (SPEC-0008, P7; SPEC-0004, P16)", () => {
  it("publishes its reads while it is mounted, with the Machines of the page, the owner kinds, the control planes that the Clusters name and the objects of P8, and withdraws them as it unmounts", async () => {
    // The cluster serves the KubeadmConfigs, with their definition and an API that the host registered, and the page
    // reads none of them all the same (decided by the maintainer on 2026-12-08).
    const kubeadmConfigs = definition(
      "kubeadmconfigs.bootstrap.cluster.x-k8s.io",
      "bootstrap.cluster.x-k8s.io",
      "KubeadmConfig",
      { "cluster.x-k8s.io/v1beta2": "v1beta2", "cluster.x-k8s.io/provider": "bootstrap-kubeadm" },
    );
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, kubeadmConfigs]);
    const devMachines = new FakeStore(TREE_APIS.devMachines);
    const configs = new FakeStore(TREE_APIS.kubeadmConfigs);

    host.registerApi(TREE_APIS.devMachines, devMachines);
    host.registerApi(TREE_APIS.kubeadmConfigs, configs);
    hold(stores, ["healthy", "machine-without-node"]);
    select([HEALTHY, WITHOUT_NODE]);
    expect(mountedPageSource()).toBeUndefined();
    // The filter by Cluster changes nothing of what the page reads and publishes.
    render(pageOf(detailsParam(), detailsParam(`${WITHOUT_NODE}/${WITHOUT_NODE}`)));
    await loadEvery([HEALTHY, WITHOUT_NODE]);
    await loadEvery([HEALTHY, WITHOUT_NODE], ["KubeadmControlPlane"]);

    const source = mountedPageSource() as MachinePageSource;

    expect(source).toBeInstanceOf(MachinePageSource);
    expect(source.reads.filter?.namespaces).toEqual([HEALTHY, WITHOUT_NODE]);
    expect(source.machines().items).toHaveLength(6);
    expect(source.machines().key).toBe(source.kinds()[0].key);
    expect(source.kinds().map((kind) => kind.kind)).toEqual([
      "Machine",
      "Cluster",
      "MachineHealthCheck",
      "MachineDrainRule",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "DevMachine",
    ]);
    expect(
      source
        .clusters()
        .items.map((cluster) => cluster.metadata?.name)
        .sort(),
    ).toEqual([HEALTHY, WITHOUT_NODE]);
    // The kinds of P8 that the Machines name, by `group/kind`: the infrastructure machine, whose definition the store of
    // definitions holds and whose API the host registered, with its objects under the key of their reads, and no
    // KubeadmConfig, which the page does not read (decided by the maintainer on 2026-12-08).
    expect([...source.providerObjects().keys()].sort()).toEqual(["infrastructure.cluster.x-k8s.io/DevMachine"]);
    expect(source.providerObjects().get("infrastructure.cluster.x-k8s.io/DevMachine")?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    });
    expect(source.providerObjects().get("infrastructure.cluster.x-k8s.io/DevMachine")?.key).toBeDefined();
    expect(configs.loadAll).not.toHaveBeenCalled();

    const objects = source.objects();
    const index = source.index();

    // The context of the page: the Machines, the owner kinds and the control planes, for the sections of the details
    // that read them; no ClusterClass.
    expect(objects.machines.key).toBe(source.machines().key);
    expect(objects.machineSets.items).toHaveLength(stores.machineSets?.items.length ?? -1);
    expect(objects.machineSets.items.length).toBeGreaterThan(0);
    expect(objects.machineDeployments.key).toBeDefined();
    expect(objects.machinePools.key).toBeDefined();
    expect(objects.clusterClasses.key).toBeUndefined();
    expect([...objects.controlPlanes.keys()]).toEqual(["controlplane.cluster.x-k8s.io/KubeadmControlPlane"]);
    expect(
      index.machinesByCluster
        .get(`${HEALTHY}/${HEALTHY}`)
        ?.map((machine) => machine.metadata?.name)
        .sort(),
    ).toEqual(ORDER.slice(0, 3));
    expect(
      index.controlPlanes
        .get("controlplane.cluster.x-k8s.io/KubeadmControlPlane")
        ?.get(`${HEALTHY}/freelens-capi-healthy-d2lgq`),
    ).toBeDefined();
    // The indexes are those of the list, built once for each change of what they read.
    expect(source.index()).toBe(index);

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });

  it("give no row, and no view of a Machine, an object of a namespace that the filter does not select, though every store reads every namespace past the budget of the watches of the page (SPEC-0004, P19)", async () => {
    const stores = serve();
    const filter = [HEALTHY, ...MORE];
    const known = [...filter, WITHOUT_NODE, "default"];
    const outside = `${WITHOUT_NODE}/${ORDER[3]}`;
    const param = detailsParam();

    hold(stores, ["healthy", "machine-without-node"]);
    selectAmong(known, [HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["KubeadmControlPlane"]);

    const rows = () => screen.getAllByTestId("host-row").map((row) => row.innerHTML);
    const alone = rows();

    cleanup();
    for (const store of Object.values(stores)) store.loadAll.mockClear();
    selectAmong(known, filter);
    render(pageOf(param));
    await loadEvery(filter);
    await loadEvery(filter, ["KubeadmControlPlane"]);

    expect(
      Object.values(stores)
        .filter((store) => store.loadAll.mock.calls.length > 0)
        .map((store) => store.loadAll.mock.calls.map(([options]) => options?.namespaces)),
    ).toEqual(Array(8).fill([known]));
    expect(stores.machines?.items).toHaveLength(6);
    expect(rowNames().sort()).toEqual(ORDER.slice(0, 3));
    expect(rows()).toEqual(alone);
    expect(screen.getByTestId("host-header").textContent).toMatch(/3 items/);
    expect(document.querySelector('[data-testid^="capi-notice-"]')).toBeNull();

    // The store of the page holds this Machine, and nothing of the page follows its namespace for a view: the view
    // reads it through stores of its own, where the cluster of the case holds none.
    act(() => param.set(outside));
    await act(async () => undefined);
    await act(async () => undefined);
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No Machine ${outside} is in the namespace ${WITHOUT_NODE}, which was read.`,
    );
  });

  it("are not those of a view of a Machine while the page does not follow one of its kinds, past that budget: the view reads the namespace of its Machine through stores of its own (SPEC-0004, P16, P19)", async () => {
    const stores = serve();
    const filter = [HEALTHY, ...MORE];
    const param = detailsParam();
    const healthy = fixtureSet("healthy").map((object) => hostObject(object as unknown as Record<string, unknown>));

    for (const api of Object.values(APIS)) {
      host.cluster.set(api.apiBase, { items: healthy.filter((object) => object.kind === api.kind), failures: [] });
    }
    hold(stores, ["healthy"]);
    selectAmong([...filter, "default"], filter);
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf(param));
    await loadEvery(filter);
    await loadEvery(filter, ["KubeadmControlPlane"]);

    // The Machines and the Clusters are among the kinds that the page follows.
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toMatch(
      /^The MachineDeployments, the MachinePools and the KubeadmControlPlane objects were read once, at \S+, and are not followed/,
    );

    const built = host.builtStores.length;

    act(() => param.set(CONTROL_PLANE));
    await act(async () => undefined);
    await act(async () => undefined);

    const own = (
      host.builtStores.slice(built) as { api: { kind: string }; loadAll: ReturnType<typeof vi.fn> }[]
    ).filter((store) => store.loadAll.mock.calls.length > 0);

    expect(own.map((store) => store.api.kind)).toEqual(expect.arrayContaining(["Machine", "KubeadmControlPlane"]));
    for (const store of own) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[HEALTHY]]);
    }
    expect(title()).toBe("Machine: freelens-capi-healthy-d2lgq-zqlcx");
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });
});

describe("the marks of the Node and of the Version (SPEC-0008, The list, P4; DESIGN.md, The status model in lists and details)", () => {
  // The set of P9 holds a Node that was deleted, as the controller writes it (SPEC-0001, R2.44), and a kubelet that
  // reports an older version while the owner of the Machine updates it (P4).
  async function rowOf(name: string): Promise<HTMLElement> {
    await opened("", [MACHINE_STATES.state], [MACHINE_STATES.namespace]);

    const row = screen
      .getAllByTestId("host-row")
      .find((each) => within(each).getByTestId("capi-machine-name").textContent === name);

    if (row === undefined) throw new Error(`No row of ${name}`);
    return row;
  }

  it("put the mark Gone before the name of the Node, its note, so that a column that cuts the name keeps the mark in view", async () => {
    const { nodeGone } = MACHINE_STATES.machines;
    const row = await rowOf(nodeGone);
    const cell = within(row).getByTestId("capi-machine-node");
    const mark = within(cell).getByTestId("capi-machine-node-gone");

    expect(mark.textContent).toBe("Gone");
    expect(mark.getAttribute("data-tone")).toBe("error");
    expect(cell.textContent).toBe(`Gone${nodeGone}`);
    expect(cell.firstElementChild).toBe(mark);
    expect(mark.nextElementSibling?.textContent).toBe(nodeGone);
    // The name is a note of the cell, which stands apart from the mark before it.
    expect(mark.nextElementSibling?.className).not.toBe("");
  });

  it("put the mark of UpToDate before the two versions, its note", async () => {
    const row = await rowOf(MACHINE_STATES.machines.outdated);
    const cell = within(row).getByTestId("capi-machine-version");
    const mark = within(cell).getByTestId("capi-machine-version-mark");

    expect(mark.textContent).toBe("Updating");
    expect(cell.firstElementChild).toBe(mark);
    expect(mark.nextElementSibling?.textContent).toBe("wanted v1.37.0, reported v1.36.4");
    // The tooltip gives a line to each version and to the mark, in the class of the page that keeps the lines.
    const lines = within(row).getByTestId("capi-machine-version-tooltip").querySelector(`.${styles.tooltip}`);

    expect(lines).not.toBeNull();
    expect(lines?.textContent?.split("\n").length).toBeGreaterThan(2);
    expect(mark.nextElementSibling?.className).not.toBe("");
  });
});

describe("the rows of the set of P9 (SPEC-0008, P2 to P4, P9)", () => {
  const { namespace, cluster } = MACHINE_STATES;
  const NAMESPACES = [HEALTHY, namespace];
  const SET = EXPECTED_MACHINES[MACHINE_STATES.state].map((machine) => machine.name);

  // A row as the expectations write what the list shows, read from its cells: an activity by its word, which its mark
  // carries beside the time that it shows.
  function readRow(row: HTMLElement): ExpectedMachine {
    const node = within(row).getByTestId("capi-machine-node");
    const gone = within(node).queryByTestId("capi-machine-node-gone");
    const version = within(row).getByTestId("capi-machine-version");
    const mark = within(version).queryByTestId("capi-machine-version-mark");

    return {
      name: within(row).getByTestId("capi-machine-name").textContent ?? "",
      role: within(row).getByTestId("capi-machine-role").textContent as ExpectedMachine["role"],
      node: { text: (node.textContent ?? "").slice(gone?.textContent?.length ?? 0), gone: gone !== null },
      version: {
        text: (version.textContent ?? "").slice(mark?.textContent?.length ?? 0),
        ...(mark === null ? {} : { mark: mark.textContent as ExpectedMachine["version"]["mark"] }),
      },
      condition: within(row).getByTestId("capi-machine-health").textContent ?? "",
      activities: within(row)
        .queryAllByTestId("capi-machine-activity")
        .map((activity) => activity.dataset.word ?? ""),
    };
  }

  function listed(machine: ExpectedMachine): ExpectedMachine {
    const { certificates: _certificates, stages: _stages, drainLines: _drainLines, ...row } = machine;

    return row;
  }

  it("show the five Machines of the set after those of healthy in the default order, each with the cells that the session expects", async () => {
    await opened("", ["machine-states", "healthy"], NAMESPACES);

    const props = lastLayout();
    const sorted = [...props.items].sort((a, b) => {
      const [x, y] = [a, b].map((item) => props.sortingCallbacks.cluster(item) as string[]);

      for (let index = 0; index < 3; index++) if (x[index] !== y[index]) return x[index] < y[index] ? -1 : 1;
      return 0;
    });
    const rows = Object.fromEntries(
      screen.getAllByTestId("host-row").map((row) => [within(row).getByTestId("capi-machine-name").textContent, row]),
    );

    expect(sorted.map((item) => `${item.getNs()}/${item.getName()}`)).toEqual(
      DEFAULT_ORDER.filter((address) => NAMESPACES.includes(address.split("/")[0])),
    );
    expect(sorted.slice(3).map((item) => item.getName())).toEqual(SET);
    expect(SET.map((name) => readRow(rows[name]))).toEqual(EXPECTED_MACHINES[MACHINE_STATES.state].map(listed));
    for (const name of SET) {
      expect(within(rows[name]).getByTestId("capi-machine-cluster-link").textContent, name).toBe(cluster);
    }
  });

  it("filter by the Cluster of the set (P2): its five Machines alone under the chip, every row again once the chip is removed", async () => {
    const { cluster: filter } = await opened("", ["machine-states", "healthy"], NAMESPACES, `${namespace}/${cluster}`);

    expect(rowNames().sort()).toEqual([...SET].sort());
    expect(screen.getByTestId("host-header").textContent).toContain("5 items");
    expect(chip()?.textContent).toBe(`Cluster ${cluster}`);
    expect(chip()?.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${cluster}`);

    fireEvent.click(chip() as HTMLButtonElement);

    expect(filter.clear).toHaveBeenCalledTimes(1);
    expect(chip()).toBeNull();
    expect(rowNames()).toHaveLength(SET.length + 3);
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

  it("keep the rows of a refresh that failed, the reload after a 410, and say over them when and why until it works (P26)", async () => {
    const { stores } = await opened("", ["healthy"], [HEALTHY]);
    const rows = screen.getAllByTestId("host-row").length;

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.machines?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(screen.getAllByTestId("host-row")).toHaveLength(rows);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(
      /The Machines could not be read again, at/,
    );
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/socket hang up/);

    act(() => stores.machines?.recoverReload());

    expect(screen.getAllByTestId("host-row")).toHaveLength(rows);
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();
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

  it("say over the list what the details leave out when an owner kind is held back, the section Place, and keep every row with its marks, since the model of a Machine takes no owner (SPEC-0008, What the view reads)", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    stores.machineSets &&
      (stores.machineSets.failures = [
        new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machinesets", {
          cause: { kind: "Status", code: 403, message: "machinesets.cluster.x-k8s.io is forbidden" },
        }),
      ]);
    await loadEvery([HEALTHY]);

    expect(screen.getAllByTestId("host-row")).toHaveLength(3);
    expect(screen.getByTestId("capi-notice-kind-MachineSet").textContent).toMatch(
      /show an owner of this kind as not read, in the section Place/,
    );
    expect(screen.queryByTestId("capi-notice-kind-MachineDeployment")).toBeNull();
    expect(cellsOf("capi-machine-health")).toEqual(["Healthy", "Healthy", "Healthy"]);
    expect(within(screen.getByTestId("host-header")).queryByTestId("capi-machines-not-counted")).toBeNull();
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

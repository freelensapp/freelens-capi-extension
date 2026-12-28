// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { listedRows, searchProblems } from "../../../integration/__tests__/list-search";
import { EXPECTED_MACHINE_POOLS, MACHINE_POOL_STATES } from "../../../integration/__tests__/machine-pool-expectations";
import { poolRowProblems } from "../../../integration/__tests__/machine-pools-checks";
import {
  MACHINE_POOL_LIST,
  machinePoolDrawer,
  machinePoolRows,
} from "../../../integration/__tests__/machine-pools-page";
import { locatorOf } from "../../../test/dom-locator";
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
  OTHER_BOOTSTRAP_API,
  OTHER_BOOTSTRAP_DEFINITION,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { machinePoolDetailsOf } from "../../common/views/machine-pool-details";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { COLUMNS, MachinePoolPageSource, MachinePoolsPage, TABLE_ID } from "./machine-pools-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { Frame } from "playwright";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The function of the details of a MachinePool, as its view imports it, which a case makes throw (SPEC-0004, P15).
vi.mock("../../common/views/machine-pool-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-pool-details")>();

  return { ...actual, machinePoolDetailsOf: vi.fn(actual.machinePoolDetailsOf) };
});

// The cases of SPEC-0010, "Tests", "Unit", `machine-pools-page-v1beta2.test.tsx`: the props that the layout of the host
// gets, the reads through the adapters of the page, the dependent stores with the kinds of a provider that the pools
// name, those of their infrastructure pools and those of their bootstrap configs, and no KubeadmConfig (P11), the rows
// of the fixtures in the default order of P13, the four cases of SPEC-0004, P20 for the kind MachinePool, the states
// that are not the happy one, the spinner in the place of what a read that is pending would say (P4, P6), the read of
// the providers, the details that the name opens with their focus (SPEC-0004, P6, P13, P15) and where their controls
// lead and the events that they end with (SPEC-0017, P1), those of a pool whose namespace the page does not read, through stores of their own, the reads that the page
// publishes for the panel of a pool ("The reads"), and the filter by Cluster with its chip and its Empty words. The
// sections of the details are the cases of `machine-pool-details.test.tsx`.
// The layout of the stub records its props and renders the parts where the host calls back into the page; the
// subscription is the host's, which the stub does not run: the test drives the loads through the adapters, as the host
// would.

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isReady: boolean;
  isSelectable: boolean;
  hasDetailsView?: boolean;
  onDetails?: (pool: HostObject) => void;
  renderItemMenu: unknown;
  addRemoveButtons: { onRemove?: unknown };
  subscribeStores?: boolean;
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((pool: HostObject) => unknown[])[];
  sortingCallbacks: Record<string, (pool: HostObject) => unknown>;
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

const POOLS = "freelens-capi-machine-pools";
const WITHOUT = "freelens-capi-pool-without-machines";
const NO_STATUS = "freelens-capi-no-status";
// The pools of machine-pools and of machine-pool-without-machines, in the default order of P13: the Cluster, then the
// name.
const WITH_MACHINES = "freelens-capi-machine-pools-mp-0-th24z";
const WITHOUT_MACHINES = "freelens-capi-pool-without-machines-mp-0-th24z";
const ORDER = [WITH_MACHINES, WITHOUT_MACHINES];
const FIRST = `${POOLS}/${WITH_MACHINES}`;
const FILTER = `${POOLS}/${POOLS}`;
// The namespace of each state that a case opens.
const NAMESPACES: Readonly<Record<string, string>> = {
  "machine-pools": POOLS,
  "machine-pool-without-machines": WITHOUT,
  "no-status": NO_STATUS,
  [MACHINE_POOL_STATES.state]: MACHINE_POOL_STATES.namespace,
};
const EVERY_DEFINITION = [
  ...DEFINITIONS,
  definition("machinepools.cluster.x-k8s.io", "cluster.x-k8s.io", "MachinePool"),
  DEV_CLUSTERS,
  ...DEV_DEFINITIONS,
];

// A parameter of the page as the host gives it, with its writes recorded: `details`, and `cluster`.
function detailsParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

type Param = ReturnType<typeof detailsParam>;

function pageOf(param = detailsParam(), cluster?: Param) {
  return (
    <MachinePoolsPage
      params={{
        details: param as unknown as Extensions.Navigation.PageParam<string>,
        ...(cluster === undefined ? {} : { cluster: cluster as unknown as Extensions.Navigation.PageParam<string> }),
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

function select(namespaces: string[]) {
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = [...new Set([...namespaces, "default"])];
    host.context.hasSelectedAll = false;
  });
}

type Stores = Partial<Record<ApiName, FakeStore>> & { devMachinePools: FakeStore };

// The host of a cluster that serves Cluster API and the infrastructure pools of the development provider.
function serving(definitions = EVERY_DEFINITION): Stores {
  const stores = serve(undefined, definitions);
  const devMachinePools = new FakeStore(TREE_APIS.devMachinePools);

  host.registerApi(TREE_APIS.devMachinePools, devMachinePools);
  return { ...stores, devMachinePools };
}

function objectsOf(states: string[], kind: string): HostObject[] {
  return ofKind<KubeObject>(
    states.flatMap((state) => fixtureSet(state)),
    kind,
  ).map((object) => hostObject(object as unknown as Record<string, unknown>));
}

// The objects of a state of the fixtures in the stores of the host, as it holds them.
function hold(stores: Stores, states: string[]) {
  const kinds: Record<string, ApiName> = {
    Cluster: "clusters",
    Machine: "machines",
    MachineHealthCheck: "healthChecks",
    MachinePool: "machinePools",
  };

  for (const [kind, name] of Object.entries(kinds)) stores[name]?.set(objectsOf(states, kind));
  stores.devMachinePools.set(objectsOf(states, "DevMachinePool"));
}

const refusal = (resource: string, namespace: string) =>
  new Error(`Failed to load /apis/cluster.x-k8s.io/v1beta2/${resource}`, {
    cause: {
      kind: "Status",
      code: 403,
      message: `${resource}.cluster.x-k8s.io is forbidden: cannot list resource "${resource}" in the namespace "${namespace}"`,
    },
  });

// The page with the pools of machine-pools and of machine-pool-without-machines read, every store loaded, the store of
// the infrastructure pools after the pools that name its kind; with a value of `cluster`, the page with the filter.
async function opened(value = "", states = ["machine-pools", "machine-pool-without-machines"], filter?: string) {
  const namespaces = states.map((state) => NAMESPACES[state]);
  const stores = serving();
  const param = detailsParam(value);
  const cluster = detailsParam(filter ?? "");

  hold(stores, states);
  select(namespaces);
  render(pageOf(param, filter === undefined ? undefined : cluster));
  await loadEvery(namespaces);
  // The kinds of a provider join the stores of the layout once the pools are read: their first load.
  await loadEvery(namespaces, ["DevMachinePool"]);
  return { stores, param, cluster, namespaces };
}

function chip(): HTMLButtonElement | null {
  return screen.queryByTestId("capi-machine-pools-cluster-chip") as HTMLButtonElement | null;
}

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-machine-pool-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-machine-pool-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

function nameOf(address: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-machine-pool]")].find(
    (button) => button.dataset.capiMachinePool === address,
  );

  if (found === undefined) throw new Error(`No name ${address}`);
  return found;
}

function title(): string | null {
  return within(screen.getByTestId("capi-machine-pool-details")).getByTestId("host-drawer-title").textContent;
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

describe("the list layout of the page (SPEC-0010, The list; SPEC-0004, P5, P19)", () => {
  it("gets no selection, no menu of the host but an empty cell of the menu in each row, no remove button, the details of the extension on a click, the id of its list and the Cluster column as its default sort (P13)", async () => {
    await opened();

    const props = lastLayout();
    const [row] = screen.getAllByTestId("host-row");

    expect(props.tableId).toBe(TABLE_ID);
    expect(props.tableId).toBe("clusterApiMachinePoolsTable");
    expect(props.renderHeaderTitle).toBe("Machine Pools");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu).toBeTypeOf("function");
    expect((props.renderItemMenu as (item: HostObject) => unknown)(props.items[0])).toBeNull();
    expect(within(row).getByTestId("host-row-menu").childNodes).toHaveLength(0);
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(screen.queryByTestId("host-remove")).toBeNull();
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
      "Replicas",
      "Nodes",
      "Version",
      "Activity",
      "Condition",
      "Status",
      "Age",
    ];

    expect(COLUMNS.map(({ id }) => id)).toEqual([
      "name",
      "namespace",
      "cluster",
      "replicas",
      "nodes",
      "version",
      "activity",
      "condition",
      "status",
      "age",
    ]);
    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((title) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-machine-pools-head", children: title },
      ]),
    );
  });

  it("gets as its stores the adapters of the MachinePools, of the Clusters, of the Machines, of the MachineHealthChecks and of the infrastructure pools that the pools read name, each store once, no KubeadmConfig among them, and loads nothing itself (SPEC-0010, The reads, P11)", async () => {
    // The definition of the KubeadmConfigs, with the labels of the release, so that the kind resolves and has a store:
    // the page reads it all the same for no pool.
    const stores = serving([
      ...EVERY_DEFINITION,
      definition("kubeadmconfigs.bootstrap.cluster.x-k8s.io", "bootstrap.cluster.x-k8s.io", "KubeadmConfig", {
        "cluster.x-k8s.io/v1beta1": "v1beta1",
        "cluster.x-k8s.io/v1beta2": "v1beta2",
        "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
      }),
    ]);
    const kubeadmConfigs = new FakeStore(TREE_APIS.kubeadmConfigs);

    host.registerApi(TREE_APIS.kubeadmConfigs, kubeadmConfigs);
    hold(stores, ["machine-pools", "machine-pool-without-machines"]);
    select([POOLS, WITHOUT]);
    render(pageOf());
    // The page loads and subscribes nothing itself: the layout does, through the host (SPEC-0004, P19).
    for (const store of Object.values(stores)) {
      expect(store?.loadAll).not.toHaveBeenCalled();
      expect(store?.subscribe).not.toHaveBeenCalled();
    }

    // No kind of a provider before a pool is read: the pools name them.
    expect(lastLayout().store.api.kind).toBe("MachinePool");
    expect(lastLayout().dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Cluster",
      "Machine",
      "MachineHealthCheck",
    ]);
    await loadEvery([POOLS, WITHOUT], ["MachinePool"]);

    const props = lastLayout();

    // The two pools name one kind of infrastructure pool, one store, and each a KubeadmConfig, which the page lists
    // nowhere (P11).
    expect(props.dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Cluster",
      "Machine",
      "MachineHealthCheck",
      "DevMachinePool",
    ]);
    expect(new Set(adaptersOf(props)).size).toBe(adaptersOf(props).length);
    expect(props.subscribeStores).toBeUndefined();
    await loadEvery([POOLS, WITHOUT]);
    expect(kubeadmConfigs.loadAll).not.toHaveBeenCalled();
    expect(kubeadmConfigs.subscribe).not.toHaveBeenCalled();
    expect(adaptersOf(lastLayout()).map((adapter) => adapter.api.kind)).not.toContain("KubeadmConfig");
    expect(adaptersOf(lastLayout()).map((adapter) => adapter.api.kind)).not.toContain("MachineSet");
    expect(adaptersOf(lastLayout()).map((adapter) => adapter.api.kind)).not.toContain("MachineDeployment");
    expect(adaptersOf(lastLayout()).map((adapter) => adapter.api.kind)).not.toContain("CoreProvider");
  });

  it("gets a store of the bootstrap config of another provider that a pool names too, after that of its infrastructure pool, and gives the details what it read of the object, a link to the details of the host with its mark (SPEC-0010, The reads, P11, P15)", async () => {
    const stores = serving([...EVERY_DEFINITION, OTHER_BOOTSTRAP_DEFINITION]);
    const others = new FakeStore(OTHER_BOOTSTRAP_API);
    const config = hostObject({
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: "ExampleConfig",
      metadata: { name: "example", namespace: POOLS },
      status: {
        conditions: [
          { type: "Ready", status: "True", reason: "Ready", lastTransitionTime: new Date(CAPTURE).toISOString() },
        ],
      },
    });

    host.registerApi(OTHER_BOOTSTRAP_API, others);
    hold(stores, ["machine-pools"]);
    others.set([config]);
    stores.machinePools?.set(
      ofKind<KubeObject>(fixtureSet("machine-pools"), "MachinePool").map((object) => {
        const pool = structuredClone(object) as unknown as {
          spec: { template: { spec: { bootstrap: { configRef: object } } } };
        };

        pool.spec.template.spec.bootstrap.configRef = {
          apiGroup: "bootstrap.cluster.x-k8s.io",
          kind: "ExampleConfig",
          name: "example",
        };
        return hostObject(pool as unknown as Record<string, unknown>);
      }),
    );
    select([POOLS]);
    render(pageOf(detailsParam(FIRST)));
    await loadEvery([POOLS], ["MachinePool"]);

    expect(lastLayout().dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Cluster",
      "Machine",
      "MachineHealthCheck",
      "DevMachinePool",
      "ExampleConfig",
    ]);
    await loadEvery([POOLS]);
    expect(others.loadAll).toHaveBeenCalledTimes(1);

    const reference = screen.getByTestId("capi-machine-pool-bootstrap-reference");

    expect(reference.textContent).toBe("ExampleConfig example");
    expect(reference.querySelector("a")?.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(config.metadata?.selfLink ?? "")}`,
    );
    expect(screen.getByTestId("capi-machine-pool-bootstrap-mark").textContent).toBe("Healthy");
  });

  it("sends the GET of the definition of the kind of an infrastructure pool by its name, from an effect, when the store of definitions fails after the page mounted (SPEC-0004, P3)", async () => {
    await opened("", ["machine-pools"]);
    host.crdGet.mockResolvedValue(DEV_DEFINITIONS[2]);

    expect(host.crdGet).not.toHaveBeenCalled();

    await act(async () => {
      runInAction(() => {
        host.crdStore.items = [];
        host.crdStore.failedLoading = true;
      });
    });

    expect(host.crdGet.mock.calls).toEqual([["devmachinepools.infrastructure.cluster.x-k8s.io"]]);
  });

  it("searches the fields that getSearchFields() of the host gives, the words that the columns show, and the names of the Nodes and the provider IDs of the pool, each list as one text (P13)", async () => {
    await opened();

    const props = lastLayout();
    const pool = props.items.find((item) => item.getName() === WITHOUT_MACHINES) as HostObject;
    const words = props.searchFilters.flatMap((filter) => filter(pool));

    expect(props.searchFilters).toHaveLength(3);
    expect(words).toEqual(expect.arrayContaining(pool.getSearchFields()));
    expect(words).toEqual(
      expect.arrayContaining([
        WITHOUT,
        "v1.37.0",
        "Unknown",
        "set by the topology of its Cluster",
        "Ready Nodes: 0 of 1",
        "freelens-capi-pool-without-machines-worker-bpnyd0",
        "docker:////freelens-capi-pool-without-machines-worker-bpnyd0",
      ]),
    );
    // The same texts at the next call, joined once for a version of the pool.
    expect(props.searchFilters[2](pool)[0]).toBe(lastLayout().searchFilters[2](pool)[0]);
  });
});

describe("the rows of the list (SPEC-0010, The list, P4, P5, P13)", () => {
  it("show the MachinePools of the namespaces loaded, sorted by the Cluster column in the pair Cluster, name", async () => {
    await opened();

    const props = lastLayout();
    const sorted = [...props.items].sort((a, b) => {
      const [x, y] = [a, b].map((item) => props.sortingCallbacks.cluster(item) as string[]);

      for (let index = 0; index < 2; index++) if (x[index] !== y[index]) return x[index] < y[index] ? -1 : 1;
      return 0;
    });

    expect(props.items).toHaveLength(2);
    expect(sorted.map((item) => item.getName())).toEqual(ORDER);
    expect(props.sortingCallbacks.cluster(sorted[0])).toEqual([POOLS, WITH_MACHINES]);
    expect(props.sortingCallbacks.replicas(sorted[0])).toEqual([0, 1]);
    expect(props.sortingCallbacks.nodes(sorted[0])).toBe(1);
    expect(props.sortingCallbacks.status(sorted[0])).toBe("0 of 1 Machines available");
    expect(props.sortingCallbacks.name(sorted[0])).toBe(WITH_MACHINES);
    expect(props.sortingCallbacks.namespace(sorted[0])).toBe(POOLS);
    expect(props.sortingCallbacks.version(sorted[0])).toBe(0);
  });

  it("show each cell on one line with its tooltip: the Cluster as a link, the Replicas with every counter in the word that the infrastructure pool gives them, the Nodes, the Version, the marks of the status model and what the health rests on (P4)", async () => {
    await opened();

    const row = rowOf(WITH_MACHINES);

    expect(within(row).getByTestId("capi-machine-pool-cluster-link").textContent).toBe(POOLS);
    expect(within(row).getByTestId("capi-machine-pool-replicas").textContent).toBe("0/1");
    expect(within(row).getByTestId("capi-machine-pool-replicas-tooltip").textContent).toBe(
      "Desired: 1 Machine, set by the topology of its ClusterCurrent: 1 MachineReady: 0 MachinesAvailable: 0 MachinesUp to date: 1 MachineReady, Available and Up to date count the Machines of the pool whose Ready, Available and UpToDate is True.Current is the count that its infrastructure pool reports.",
    );
    expect(within(row).getByTestId("capi-machine-pool-nodes").textContent).toBe("1");
    expect(within(row).getByTestId("capi-machine-pool-nodes-tooltip").textContent).toBe(
      "freelens-capi-machine-pools-worker-bpnyd0",
    );
    expect(within(row).getByTestId("capi-machine-pool-version").textContent).toBe("v1.37.0");
    expect(within(row).getByTestId("capi-machine-pool-version-tooltip").textContent).toBe(
      "Wanted: v1.37.0\nReported: v1.37.0: 1 Machine",
    );
    expect(
      within(row)
        .getAllByTestId("capi-machine-pool-activity")
        .map((mark) => mark.textContent),
    ).toEqual([expect.stringMatching(/^Provisioning/), "Unknown"]);
    expect(within(row).getByTestId("capi-machine-pool-activities-tooltip").textContent).toMatch(
      /Unknown: A MachinePool writes neither RollingOut nor Remediating/,
    );
    expect(within(row).getByTestId("capi-machine-pool-health").textContent).toBe("Unhealthy");
    expect(within(row).getByTestId("capi-machine-pool-status").textContent).toBe("0 of 1 Machines available");
    expect(within(row).queryByTestId("capi-machine-pool-status-pending")).toBeNull();
  });

  it("word the counters of a pool whose infrastructure pool names no kind in replicas, with the row of the ready Nodes, and say the note of the model in the words of that case (P4, P16)", async () => {
    await opened();

    const row = rowOf(WITHOUT_MACHINES);
    const tooltip = within(row).getByTestId("capi-machine-pool-replicas-tooltip").textContent ?? "";

    expect(within(row).getByTestId("capi-machine-pool-replicas").textContent).toBe("1/1");
    expect(tooltip).toMatch(/^Desired: 1 replica, set by the topology of its ClusterCurrent: 1 replica/);
    expect(tooltip).toMatch(/Its provider keeps no Machines for the pool\./);
    expect(tooltip).toMatch(/Ready Nodes: 0 of 1 \(deprecated\)/);
    expect(within(row).getByTestId("capi-machine-pool-health").textContent).toBe("Unknown");
    expect(within(row).getByTestId("capi-machine-pool-condition-tooltip").textContent).toBe(
      "UnknownThis MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
    );
    expect(within(row).getByTestId("capi-machine-pool-status").textContent).toBe(
      "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
    );
    expect(within(row).getByTestId("capi-machine-pool-status-tooltip").textContent).toMatch(
      /Ready \(deprecated\): False, WaitingForReplicasReady$/,
    );
  });

  it("show the eight pools of machine-pool-states in the order of the list, each with its counters, its Nodes, its version, its activities, its health and what it rests on", async () => {
    await opened("", [MACHINE_POOL_STATES.state]);

    const props = lastLayout();
    const textOf = (row: HTMLElement, cell: string) =>
      within(row).queryByTestId(`capi-machine-pool-${cell}`)?.textContent ?? "N/A";
    const names = [...props.items]
      .map((item) => (props.sortingCallbacks.cluster(item) as string[])[1])
      .sort((one, other) => (one < other ? -1 : 1));

    expect(names).toEqual(EXPECTED_MACHINE_POOLS[MACHINE_POOL_STATES.state].map(({ name }) => name));
    for (const expected of EXPECTED_MACHINE_POOLS[MACHINE_POOL_STATES.state]) {
      const row = rowOf(expected.name);

      expect(
        {
          name: expected.name,
          replicas: textOf(row, "replicas"),
          nodes: textOf(row, "nodes"),
          condition: textOf(row, "health"),
          status: textOf(row, "status"),
        },
        expected.name,
      ).toEqual({
        name: expected.name,
        replicas: expected.replicas,
        nodes: expected.nodes,
        condition: expected.condition,
        status: expected.status,
      });
      expect(textOf(row, "version")).toContain(expected.version);
      expect(
        within(row)
          .getAllByTestId("capi-machine-pool-activity")
          .map((mark) => expected.activities.find((word) => mark.textContent?.startsWith(word))),
      ).toEqual(expected.activities);
    }
  });

  it("are read by the readers of the session of the MachinePools, by the test ids and the attribute that the page writes, as the session expects them", async () => {
    const states = Object.keys(NAMESPACES);

    await opened("", states);

    const page = locatorOf(document.body).getByTestId(`${MACHINE_POOL_LIST.pageTestId}-page`);
    const rows = await machinePoolRows(page);
    const expected = states.flatMap((state) =>
      EXPECTED_MACHINE_POOLS[state].map((pool) => ({ namespace: NAMESPACES[state], pool })),
    );

    expect(rows).toHaveLength(expected.length);
    for (const { namespace, pool } of expected) {
      const read = rows.find((row) => row.namespace === namespace && row.name === pool.name);

      if (read === undefined) throw new Error(`No row of ${namespace}/${pool.name}`);
      expect(poolRowProblems(read, pool)).toEqual([]);
      expect([read.cluster === "", read.clusterIsLink]).toEqual([false, true]);
    }
    // What the search of a row by its name reads of it (`rowBySearch` of `list-page.ts`).
    expect(await page.locator(`[${MACHINE_POOL_LIST.nameAttribute}]`).count()).toBe(rows.length);
    expect(await page.getByTestId(`${MACHINE_POOL_LIST.cellTestId}-activities`).count()).toBe(rows.length);
  });

  it("are, of the rows that the search of the name of a pool keeps, those that the wait of the session ends with, and the whole list never", async () => {
    const states = Object.keys(NAMESPACES);

    await opened("", states);

    const props = lastLayout();
    const listed = await listedRows(
      locatorOf(document.body).getByTestId(`${MACHINE_POOL_LIST.pageTestId}-page`),
      MACHINE_POOL_LIST.nameAttribute,
    );

    expect(listed.map((row) => row.address).sort()).toEqual(
      props.items.map((pool) => `${pool.getNs()}/${pool.getName()}`).sort(),
    );
    for (const { address } of listed) {
      const name = address.slice(address.indexOf("/") + 1);
      // The host keeps the rows of the objects one of whose words, those of the filters of the page, holds the text.
      const kept = props.items
        .filter((pool) =>
          props.searchFilters.flatMap((filter) => filter(pool)).some((word) => `${word}`.includes(name)),
        )
        .map((pool) => `${pool.getNs()}/${pool.getName()}`);

      expect(
        searchProblems(
          listed.filter((row) => kept.includes(row.address)),
          name,
        ),
        address,
      ).toEqual([]);
      expect(searchProblems(listed, name), address).not.toEqual([]);
    }
  });

  it("open the drawer that the session finds, with the view of its details", async () => {
    await opened(FIRST);

    const drawer = machinePoolDrawer(locatorOf(document.body) as unknown as Frame);

    expect(await drawer.count()).toBe(1);
    // Where the readers of a list wait for the details (`drawerDetailsOf` of `list-page.ts`).
    expect(await locatorOf(document.body).getByTestId(`${MACHINE_POOL_LIST.cellTestId}-details`).count()).toBe(1);
    expect(await drawer.getByTestId(`${MACHINE_POOL_LIST.cellTestId}-details-view`).count()).toBe(1);
  });

  it("find by Unknown the seven pools of machine-pool-states of unknown health, never the one that is deleting (P13)", async () => {
    await opened("", [MACHINE_POOL_STATES.state]);

    const props = lastLayout();
    const found = props.items
      .filter((item) => props.searchFilters.flatMap((filter) => filter(item)).includes("Unknown"))
      .map((item) => item.getName());
    const { deleting, ...others } = MACHINE_POOL_STATES.pools;

    expect(found.sort()).toEqual(Object.values(others).sort());
    expect(rowNames()).toContain(deleting);
  });

  it("say N/A with not written yet for a pool with no status, in its Nodes and its Status, and no cell empty", async () => {
    await opened("", ["no-status"]);

    const [row] = screen.getAllByTestId("host-row");

    expect(within(row).getByTestId("capi-machine-pool-nodes").textContent).toBe("N/A");
    expect(within(row).getByTestId("capi-machine-pool-nodes-tooltip").textContent).toBe("not written yet");
    expect(within(row).getByTestId("capi-machine-pool-status").textContent).toBe("N/A");
    expect(within(row).getByTestId("capi-machine-pool-status-tooltip").textContent).toBe("not written yet");
    expect(within(row).getByTestId("capi-machine-pool-health").textContent).toBe("Unknown");
    for (const cell of [...row.children].filter((child) => child.getAttribute("data-testid") !== "host-row-menu")) {
      expect(cell.textContent === "" && cell.children.length === 0).toBe(false);
    }
  });

  it("open the details of the Cluster on the page of the Clusters from the link of the Cluster column, and stop the click at it (SPEC-0004, P6)", async () => {
    const { param } = await opened();

    fireEvent.click(within(rowOf(WITH_MACHINES)).getByTestId("capi-machine-pool-cluster-link"));

    expect(host.navigateExtension).toHaveBeenCalledTimes(1);
    expect(host.navigateExtension).toHaveBeenCalledWith("clusters", { details: `${POOLS}/${POOLS}` });
    expect(param.set).not.toHaveBeenCalled();
  });
});

describe("what a read that is pending shows (SPEC-0010, The states that are not the happy one, Loading; P4, P6)", () => {
  it("shows the spinner in the cells of state while the Machines of the namespace load, never Unknown, and keeps the cells of the domain", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    select([POOLS]);
    render(pageOf());
    await loadEvery([POOLS], ["MachinePool", "Cluster", "MachineHealthCheck"]);
    await loadEvery([POOLS], ["DevMachinePool"]);

    const [row] = screen.getAllByTestId("host-row");

    expect(within(row).queryByTestId("capi-machine-pool-health")).toBeNull();
    expect(within(row).queryByTestId("capi-machine-pool-activities")).toBeNull();
    expect(within(row).queryByTestId("capi-machine-pool-status")).toBeNull();
    expect(within(row).getAllByTestId("host-cell-spinner")).toHaveLength(3);
    expect(row.textContent).not.toMatch(/Unknown/);
    expect(within(row).getByTestId("capi-machine-pool-replicas").textContent).toBe("0/1");
    expect(lastLayout().sortingCallbacks.condition(lastLayout().items[0])).toBe(Number.MAX_SAFE_INTEGER);

    await loadEvery([POOLS], ["Machine"]);
    expect(within(screen.getAllByTestId("host-row")[0]).getByTestId("capi-machine-pool-health").textContent).toBe(
      "Unhealthy",
    );
  });

  it("shows the spinner in the place of the word of the counters, of the line of what they count and of the word of the Status while the store of the infrastructure pools loads, never Not read. and never replicas", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    select([POOLS]);
    // With the details of the pool open, for their row "Rests on".
    render(pageOf(detailsParam(FIRST)));
    await loadEvery([POOLS]);

    const [row] = screen.getAllByTestId("host-row");
    const tooltip = within(row).getByTestId("capi-machine-pool-replicas-tooltip");

    expect(tooltip.textContent).toBe(
      "Desired: 1, set by the topology of its ClusterCurrent: 1Ready: 0Available: 0Up to date: 1",
    );
    expect(within(tooltip).getAllByTestId("capi-machine-pool-word-pending")).toHaveLength(5);
    expect(within(tooltip).getByTestId("capi-machine-pool-line-pending")).toBeDefined();
    // The spinner stands where the word goes, between the two numbers and "available", in the cell and in its tooltip
    // (SPEC-0010, "The list", Status; P4).
    for (const id of ["capi-machine-pool-status-pending", "capi-machine-pool-status-tooltip-pending"]) {
      const spinner = within(row).getByTestId(id);

      expect(spinner.previousSibling?.textContent).toBe("0 of 1 ");
      expect(spinner.nextSibling?.textContent).toBe(" available");
    }
    expect(within(row).getByTestId("capi-machine-pool-status").textContent).toBe("0 of 1  available");
    expect(within(row).getByTestId("capi-machine-pool-version-word-pending")).toBeDefined();
    expect(row.textContent).not.toMatch(/Not read|replica/);

    // The row "Rests on" of the details has the spinner in the same place.
    const restsOn = within(screen.getByTestId("capi-details-rests-on")).getByTestId("capi-details-spinner");

    expect(restsOn.previousSibling?.textContent).toBe("0 of 1 ");
    expect(restsOn.nextSibling?.textContent).toBe(" available");

    await loadEvery([POOLS], ["DevMachinePool"]);

    const read = screen.getAllByTestId("host-row")[0];

    expect(within(read).getByTestId("capi-machine-pool-status").textContent).toBe("0 of 1 Machines available");
    expect(within(read).queryByTestId("capi-machine-pool-word-pending")).toBeNull();
  });

  it("shows the spinner in the place of the sentence of the note of a pool with no Machines while its infrastructure pool loads, and the sentence once it is read", async () => {
    const stores = serving();

    hold(stores, ["machine-pool-without-machines"]);
    select([WITHOUT]);
    render(pageOf());
    await loadEvery([WITHOUT]);

    const [row] = screen.getAllByTestId("host-row");

    expect(within(row).getByTestId("capi-machine-pool-status").textContent).toBe("");
    expect(within(row).getByTestId("capi-machine-pool-status-pending")).toBeDefined();
    expect(within(row).getByTestId("capi-machine-pool-note-pending")).toBeDefined();
    expect(row.textContent).not.toMatch(/This MachinePool has no Machines|Not read/);

    await loadEvery([WITHOUT], ["DevMachinePool"]);
    expect(within(screen.getAllByTestId("host-row")[0]).getByTestId("capi-machine-pool-status").textContent).toMatch(
      /^This MachinePool has no Machines: its counters count the instances of its provider/,
    );
  });
});

describe("the details of the extension (SPEC-0010, The details; SPEC-0004, P6, P13, P15)", () => {
  it("make the name of a row a button, which opens the details of its MachinePool, titled as the host writes the kind, with every section of the spec, and stops at it", async () => {
    const { param } = await opened();
    const name = nameOf(FIRST);

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    expect(screen.queryByTestId("capi-machine-pool-details")).toBeNull();

    fireEvent.click(name);

    expect(param.get()).toBe(FIRST);
    expect(param.set).toHaveBeenCalledTimes(1);
    expect(title()).toBe(`MachinePool: ${WITH_MACHINES}`);
    expect(
      [...screen.getByTestId("capi-machine-pool-details-view").querySelectorAll("[data-testid*='-section-']")].map(
        (section) => section.getAttribute("data-testid"),
      ),
    ).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-machine-pool-section-place",
      "capi-machine-pool-section-replicas",
      "capi-machine-pool-section-nodes",
      "capi-machine-pool-section-machines",
      "capi-machine-pool-section-versions",
      "capi-machine-pool-section-bootstrap",
      "capi-machine-pool-section-infrastructure",
      "capi-machine-pool-section-template",
      "capi-machine-pool-section-provider-ids",
      "capi-details-section-conditions",
      // The events of the MachinePool, which the details read as they open, come last (SPEC-0017, P1, P2).
      "capi-details-section-events",
    ]);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(`Cluster ${POOLS}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.getByTestId("capi-details-rests-on").textContent).toContain("0 of 1 Machines available");

    fireEvent.click(screen.getByTestId("capi-machine-pool-details-close"));

    expect(param.get()).toBe("");
    expect(param.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-machine-pool-details")).toBeNull();
  });

  it("lead from their controls to the other views of the extension: the details of the Cluster, the Machines of the pool by their owner alone, the details of a Machine and the node of the KubeadmConfig in the tree (SPEC-0010, P3, P9, P11)", async () => {
    await opened(FIRST);

    // What the pool names: its Machine, and its bootstrap config.
    const machine = objectsOf(["machine-pools"], "Machine").find((object) =>
      object.getOwnerRefs().some((owner) => owner.kind === "MachinePool"),
    );
    const config = objectsOf(["machine-pools"], "KubeadmConfig").find((object) => object.getName().includes("-mp-"));
    const press = (testId: string) => {
      host.navigateExtension.mockClear();
      fireEvent.click(within(screen.getByTestId(testId)).getByRole("button"));
      return host.navigateExtension.mock.calls;
    };

    expect(press("capi-machine-pool-place-cluster")).toEqual([["clusters", { details: `${POOLS}/${POOLS}` }]]);
    expect(press("capi-machine-pool-machine-counts")).toEqual([
      ["machines", { owner: `cluster.x-k8s.io/MachinePool/${FIRST}` }],
    ]);
    expect(press("capi-details-issue")).toEqual([["machines", { details: `${POOLS}/${machine?.getName()}` }]]);
    expect(press("capi-machine-pool-bootstrap-reference")).toEqual([
      [
        "cluster-tree",
        { cluster: `${POOLS}/${POOLS}`, details: `bootstrap.cluster.x-k8s.io/KubeadmConfig/${config?.getName()}` },
      ],
    ]);
    // None of them closes the details, or opens those of the host.
    expect(title()).toBe(`MachinePool: ${WITH_MACHINES}`);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("give their place to those of another MachinePool that a message names and that the page read, with the parameter of this page (SPEC-0010, P14)", async () => {
    const stores = serving();
    const param = detailsParam(FIRST);
    const other = `${WITH_MACHINES}-other`;

    hold(stores, ["machine-pools"]);
    stores.machinePools?.set(
      ofKind<KubeObject>(fixtureSet("machine-pools"), "MachinePool").flatMap((object) => {
        const pool = structuredClone(object) as unknown as {
          metadata: { name: string; uid: string };
          status: { conditions: object[] };
        };
        const named = structuredClone(pool);

        Object.assign(named.metadata, { name: other, uid: other });
        pool.status.conditions.push({
          type: "PoolsSettled",
          status: "False",
          reason: "Waiting",
          message: `* MachinePool ${other}: waiting`,
          lastTransitionTime: new Date(CAPTURE).toISOString(),
        });
        return [pool, named].map((each) => hostObject(each as unknown as Record<string, unknown>));
      }),
    );
    select([POOLS]);
    render(pageOf(param));
    await loadEvery([POOLS]);
    await loadEvery([POOLS], ["DevMachinePool"]);
    expect(title()).toBe(`MachinePool: ${WITH_MACHINES}`);

    fireEvent.click(within(screen.getByTestId("capi-details-section-conditions")).getByRole("button", { name: other }));

    expect(param.get()).toBe(`${POOLS}/${other}`);
    expect(title()).toBe(`MachinePool: ${other}`);
    expect(host.navigateExtension).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("open the details on a click on a row, and say the note of a pool with no Machines in the words of the list", async () => {
    const { param } = await opened();

    fireEvent.click(rowOf(WITHOUT_MACHINES));

    expect(param.get()).toBe(`${WITHOUT}/${WITHOUT_MACHINES}`);
    expect(title()).toBe(`MachinePool: ${WITHOUT_MACHINES}`);
    expect(screen.getByTestId("capi-details-notes").textContent).toContain(
      "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
    );
  });

  it("give the focus back to the name on the close icon and on Escape", async () => {
    await opened();
    nameOf(FIRST).focus();
    fireEvent.click(nameOf(FIRST));

    const close = screen.getByTestId("capi-machine-pool-details-close");

    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);
    expect(screen.queryByTestId("capi-machine-pool-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));

    fireEvent.click(nameOf(`${WITHOUT}/${WITHOUT_MACHINES}`));
    nameOf(FIRST).focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-machine-pool-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(`${WITHOUT}/${WITHOUT_MACHINES}`));
  });

  it("say that a value that is not <namespace>/<name> names no MachinePool, and that a pool not found in a namespace read is not there", async () => {
    const { param } = await opened("no-slash");

    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no MachinePool: the value of details is "no-slash", which is not <namespace>/<name>.',
    );

    act(() => param.set(`${POOLS}/gone`));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachinePool ${POOLS}/gone is in the namespace ${POOLS}, which was read.`,
    );
  });

  it("keep what the details showed of a MachinePool that is not there any more, and say so", async () => {
    const { stores } = await opened(FIRST);

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    act(() => stores.machinePools?.set([]));

    expect(screen.getByTestId("capi-details-gone").textContent).toMatch(/This MachinePool is not there any more/);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
  });

  it("end with the events of the MachinePool, under the line of its newest Warning, and keep them, still live, once it is not there any more (SPEC-0017, P1, P4, P6)", async () => {
    const { stores, param } = await opened();
    const uid = lastLayout()
      .items.find((pool) => pool.getName() === WITH_MACHINES)
      ?.getId();
    const eventOf = (name: string, type: string) => ({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name, namespace: POOLS, uid: `uid-of-${name}` },
      involvedObject: { kind: "MachinePool", name: WITH_MACHINES, uid },
      type,
      reason: "Refused",
      message: name,
    });
    const messages = () => screen.getAllByTestId("capi-event-message").map((message) => message.textContent);
    const view = () => screen.getByTestId("capi-machine-pool-details-view");

    host.cluster.set("/api/v1/events", { items: [eventOf("before", "Warning")], failures: [] });
    act(() => param.set(FIRST));
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);

    const [events] = (host.builtStores as { api: { apiBase: string }; items: unknown[] }[])
      .filter(({ api }) => api.apiBase === "/api/v1/events")
      .slice(-1);

    expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
    expect(messages()).toEqual(["before"]);

    act(() => stores.machinePools?.set([]));
    act(() => runInAction(() => events.items.push(eventOf("long after", "Normal"))));

    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
    expect(messages()).toEqual(["before", "long after"]);
  });

  it("show the error view of the host in the details alone when they throw, leave the list, and show the details of another MachinePool once it is opened, the boundary being keyed by the address", async () => {
    // What the view computes throws, outside the boundaries that it draws itself.
    const detailsOf = vi.mocked(machinePoolDetailsOf);
    const real = detailsOf.getMockImplementation() as typeof machinePoolDetailsOf;

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    detailsOf.mockImplementation((inputs) => {
      if (inputs.row.pool.metadata.name === WITH_MACHINES) throw new TypeError("the details failed");
      return real(inputs);
    });
    onTestFinished(() => {
      detailsOf.mockImplementation(real);
    });

    const { param } = await opened(FIRST);
    const drawer = () => within(screen.getByTestId("capi-machine-pool-details"));

    expect(drawer().getByText("TypeError: the details failed").className).toBe("ErrorBoundary");
    expect(screen.queryByTestId("capi-machine-pool-details-view")).toBeNull();
    expect(screen.getAllByTestId("host-row")).toHaveLength(2);

    act(() => param.set(`${WITHOUT}/${WITHOUT_MACHINES}`));

    expect(drawer().queryByText("TypeError: the details failed")).toBeNull();
    expect(drawer().getByTestId("capi-machine-pool-details-view")).toBeDefined();
  });

  it("say, as the list does over its rows, when and why the MachinePools could not be read again, of a pool shown as it was last read, until the reload works (SPEC-0004, P25, P26)", async () => {
    const { stores } = await opened(FIRST);
    const details = within(screen.getByTestId("capi-machine-pool-details-view"));

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.machinePools?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(details.getByTestId("capi-details-freshness").textContent).toMatch(
      /^FreshnessThe MachinePools could not be read again, at .*socket hang up$/,
    );
    expect(details.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.getByTestId("capi-notice-list-refresh")).toBeDefined();

    act(() => stores.machinePools?.recoverReload());

    expect(details.queryByTestId("capi-details-freshness")).toBeNull();
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();
  });
});

// The details of a MachinePool whose namespace the page does not read (SPEC-0010, "The reads"): opened by their address,
// they read through stores of their own, as a view of one Cluster does (SPEC-0004, P31), and the state that said that
// the namespace is not selected is gone.
describe("the details of a MachinePool outside the namespaces of the filter (SPEC-0010, The reads)", () => {
  interface OwnStore {
    readonly api: { kind: string };
    readonly loadAll: ReturnType<typeof vi.fn>;
    readonly subscribe: ReturnType<typeof vi.fn>;
    readonly items: HostObject[] & { replace(items: HostObject[]): void };
    // The reload of a watch of the store, which fails, and which works when the store tries it again.
    failReload(error: Error): void;
    recoverReload(): void;
  }

  const settle = async () => {
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);
  };

  // The page with the namespace of machine-pool-without-machines alone in the filter, and the cluster holding the
  // objects of machine-pools too, which the stores of a view of its own read, each kind through the API that the host
  // registered for it, the KubeadmConfigs and the kinds that the view does not read among them.
  async function openedOutside(value: string) {
    const built = host.builtStores.length;
    const stores = serving([
      ...EVERY_DEFINITION,
      definition("kubeadmconfigs.bootstrap.cluster.x-k8s.io", "bootstrap.cluster.x-k8s.io", "KubeadmConfig", {
        "cluster.x-k8s.io/v1beta1": "v1beta1",
        "cluster.x-k8s.io/v1beta2": "v1beta2",
        "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
      }),
    ]);
    const param = detailsParam(value);
    const objects = fixtureSet("machine-pools").map((object) =>
      hostObject(object as unknown as Record<string, unknown>),
    );

    for (const [name, api] of Object.entries(TREE_APIS)) if (name !== "devMachinePools") host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    hold(stores, ["machine-pool-without-machines"]);
    select([WITHOUT]);
    render(pageOf(param));
    await loadEvery([WITHOUT]);
    await loadEvery([WITHOUT], ["DevMachinePool"]);
    await settle();
    return { stores, param, own: () => host.builtStores.slice(built) as unknown as OwnStore[] };
  }

  it("read the pool, its Cluster, its Machines, their MachineHealthChecks and its infrastructure pool through stores of their own, in its namespace alone, and show its sections as those of any pool, with no load of a store of the page", async () => {
    const { stores, own } = await openedOutside(FIRST);
    const view = screen.getByTestId("capi-machine-pool-details-view");

    expect(title()).toBe(`MachinePool: ${WITH_MACHINES}`);
    // The state of the first pull request, which read nothing for a pool outside the filter, is gone.
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(within(view).getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(within(view).getByTestId("capi-details-rests-on").textContent).toContain("0 of 1 Machines available");
    expect(within(view).getByTestId("capi-machine-pool-machine-counts").textContent).toBe("1 Machine: 1 Unhealthy");
    expect(within(view).getByTestId("capi-machine-pool-infrastructure-reference").querySelector("a")).not.toBeNull();
    expect(within(view).getByTestId("capi-machine-pool-infrastructure-mark").textContent).toBe("Healthy");
    expect(within(view).getByTestId("capi-machine-pool-bootstrap-reference").querySelector("a")).toBeNull();

    // Stores of its own, built for the view, each loaded on the namespace of the pool alone and then subscribed.
    const kinds = ["MachinePool", "Cluster", "Machine", "MachineHealthCheck", "DevMachinePool"];
    const read = own().filter((store) => kinds.includes(store.api.kind) && store.loadAll.mock.calls.length > 0);

    expect(read.map((store) => store.api.kind).sort()).toEqual([...kinds].sort());
    for (const store of read) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[POOLS]]);
      expect(store.subscribe, store.api.kind).toHaveBeenCalledTimes(1);
    }
    // No other kind, whose APIs the host registered all the same.
    expect(
      own()
        .map((store) => store.api.kind)
        .filter((kind) =>
          [
            "MachineSet",
            "MachineDeployment",
            "KubeadmControlPlane",
            "KamajiControlPlane",
            "ClusterClass",
            "KubeadmConfig",
            "DevCluster",
            "DevMachine",
          ].includes(kind),
        ),
    ).toEqual([]);
    // The page loads nothing for it: the stores of the layout are loaded on the namespaces of the filter alone.
    for (const store of Object.values(stores)) {
      for (const [options] of store?.loadAll.mock.calls ?? []) {
        expect((options as { namespaces?: string[] } | undefined)?.namespaces, store?.api.kind).toEqual([WITHOUT]);
      }
    }
    expect(rowNames()).toEqual([WITHOUT_MACHINES]);
  });

  it("say when and why the MachinePools of its namespace could not be read again, which no notice of the page says, until the reload works (SPEC-0004, P25, P26)", async () => {
    const { own } = await openedOutside(FIRST);
    const pools = own().find((store) => store.api.kind === "MachinePool" && store.items.length > 0);
    const said = () => screen.queryAllByTestId("capi-details-read-failure").map((read) => read.textContent);

    expect(said()).toEqual([]);

    act(() => pools?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(said()).toEqual([expect.stringMatching(/^The MachinePools could not be read again, at .*socket hang up$/)]);
    expect(within(screen.getByTestId("capi-details-freshness")).getByTestId("capi-details-read-failure")).toBeDefined();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();

    act(() => pools?.recoverReload());

    expect(said()).toEqual([]);
  });

  it("keep what the details showed when that pool is deleted, and say so, and say of an address that names none that its namespace, which was read, holds none", async () => {
    const { param, own } = await openedOutside(FIRST);
    const link = () => screen.getByTestId("capi-machine-pool-infrastructure-reference").querySelector("a");
    const shown = link()?.textContent;
    const pools = own().find((store) => store.api.kind === "MachinePool" && store.items.length > 0);

    expect(shown).toMatch(/-mp-0-/);
    // The watch of the view takes its pool away.
    act(() => pools?.items.replace([]));
    await settle();

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachinePool is not there any more: what it showed is kept until the details close.",
    );
    // What it showed is kept as it was, the link of an object that the view no longer reads included: nothing is
    // computed again from the reads, which let go of the kinds that the pool named.
    expect(link()?.textContent).toBe(shown);
    expect(screen.getByTestId("capi-details-rests-on").textContent).toContain("0 of 1 Machines available");

    act(() => param.set(`${POOLS}/no-such-pool`));
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachinePool ${POOLS}/no-such-pool is in the namespace ${POOLS}, which was read.`,
    );
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
  });
});

describe("the reads that the page publishes (SPEC-0010, The reads; SPEC-0004, P16)", () => {
  it("are not those of a view of a MachinePool while the page does not follow one of its kinds, past the budget of its watches, which it says over the list: the view reads the namespace of its pool through stores of its own (SPEC-0004, P16, P19, P34)", async () => {
    const stores = serving();
    const filter = [POOLS, ...Array.from({ length: 49 }, (_, index) => `more-${index + 1}`)];
    const param = detailsParam();

    for (const api of [...Object.values(APIS), TREE_APIS.devMachinePools]) {
      host.cluster.set(api.apiBase, { items: objectsOf(["machine-pools"], api.kind), failures: [] });
    }
    hold(stores, ["machine-pools"]);
    select(filter);
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf(param));
    await loadEvery(filter);
    await loadEvery(filter, ["DevMachinePool"]);

    // The MachinePools, the Clusters and the Machines are among the kinds that the page follows.
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toMatch(
      /^The DevMachinePool objects were read once, at \S+, and are not followed.*5 kinds in 50 namespaces/,
    );

    const built = host.builtStores.length;

    act(() => param.set(`${POOLS}/${WITH_MACHINES}`));
    await act(async () => undefined);
    await act(async () => undefined);

    const own = (
      host.builtStores.slice(built) as { api: { kind: string }; loadAll: ReturnType<typeof vi.fn> }[]
    ).filter((store) => store.loadAll.mock.calls.length > 0);

    expect(own.map((store) => store.api.kind)).toEqual(expect.arrayContaining(["MachinePool", "DevMachinePool"]));
    for (const store of own) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[POOLS]]);
    }
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });

  it("are published while the page is mounted, with its MachinePools, the kinds of a provider that they name and no member of another page, whatever the filter by Cluster, and withdrawn as it unmounts", async () => {
    expect(mountedPageSource()).toBeUndefined();
    await opened("", undefined, FILTER);

    const source = mountedPageSource() as MachinePoolPageSource;

    expect(source).toBeInstanceOf(MachinePoolPageSource);
    expect(source.reads.filter?.namespaces).toEqual([POOLS, WITHOUT]);
    expect(
      source
        .machinePools()
        .items.map((pool) => pool.metadata.name)
        .sort(),
    ).toEqual([...ORDER].sort());
    expect(source.machinePools().key).toBe(source.kinds()[0].key);
    expect(source.kinds().map((kind) => kind.kind)).toEqual([
      "MachinePool",
      "Cluster",
      "Machine",
      "MachineHealthCheck",
      "DevMachinePool",
    ]);
    expect([...source.providerObjects().keys()]).toEqual(["infrastructure.cluster.x-k8s.io/DevMachinePool"]);
    // A view of one Machine takes the reads of a page by their member `machines`, which these have not.
    expect("machines" in source).toBe(false);

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });
});

describe("the filter by Cluster (SPEC-0008, P2; SPEC-0010, The page and its sidebar entry)", () => {
  it("shows no chip without the parameter, and every MachinePool that the page read", async () => {
    await opened();

    expect(chip()).toBeNull();
    expect(rowNames().sort()).toEqual([...ORDER].sort());
  });

  it("shows the MachinePools of the Cluster of the parameter alone, counted in the header, under a chip that names the Cluster, a button after the namespace filter of the host, with the stores of every pool that the page read", async () => {
    await opened("", undefined, FILTER);

    const button = chip() as HTMLButtonElement;
    const header = screen.getByTestId("host-header");

    expect(rowNames()).toEqual([WITH_MACHINES]);
    expect(button.tagName).toBe("BUTTON");
    expect(button.type).toBe("button");
    expect(button.textContent).toContain(`Cluster ${POOLS}`);
    expect(button.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${POOLS}`);
    expect(
      within(header).getByTestId("host-list-namespace-filter").compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(lastLayout().items).toHaveLength(1);
    expect(lastLayout().dependentStores.map((adapter) => adapter.api.kind)).toContain("DevMachinePool");
  });

  it("removes the chip on a click, which clears the parameter, once, and nothing else: every MachinePool is a row again, with the stores of the layout as they were", async () => {
    const { cluster, param } = await opened("", undefined, FILTER);
    const mounts = host.layoutMounts;
    const adapters = adaptersOf(lastLayout());

    fireEvent.click(chip() as HTMLButtonElement);

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(cluster.set).not.toHaveBeenCalled();
    expect(param.set).not.toHaveBeenCalled();
    expect(param.clear).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
    expect(rowNames()).toHaveLength(2);
    // The filter changes no store of the layout, so the layout mounts, and subscribes, nothing again (SPEC-0004, P19).
    expect(host.layoutMounts).toBe(mounts);
    adaptersOf(lastLayout()).forEach((adapter, index) => {
      expect(adapter).toBe(adapters[index]);
    });
  });

  // jsdom runs no default of a key, so the case checks that the keys reach the chip untouched, with no handler of the
  // page that removes it a second time, and makes the press of the browser itself, as the case of the Machines does.
  it.each([
    ["Enter", { key: "Enter", code: "Enter" }],
    ["Space", { key: " ", code: "Space" }],
  ])(
    "removes the chip on the press that %s makes of a button, and gives the focus that the chip held to the search of the layout",
    async (_name, key) => {
      const { cluster } = await opened("", undefined, FILTER);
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
      expect(document.activeElement).toBe(screen.getByTestId("host-search"));
    },
  );

  it("says that a value that is not <namespace>/<name> names no Cluster, as written, under a chip that holds it, and shows no row", async () => {
    await opened("", undefined, "no-slash");

    expect(rowNames()).toEqual([]);
    expect((chip() as HTMLButtonElement).textContent).toContain("Cluster no-slash");
    expect(screen.getByTestId("capi-machine-pools-filter-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
  });

  it("says that the Cluster has no MachinePools in its namespace, with no word of the feature gate, and that the page did not read a namespace that the filter does not select (SPEC-0009, P15)", async () => {
    const { cluster } = await opened("", undefined, `${POOLS}/another`);

    expect(screen.getByTestId("capi-machine-pools-empty").textContent).toBe(`No MachinePools of another in ${POOLS}`);
    expect(screen.queryByTestId("capi-machine-pools-gate")).toBeNull();

    act(() => cluster.set("freelens-capi-healthy/freelens-capi-healthy"));
    expect(screen.getByTestId("capi-machine-pools-filter-outside").textContent).toBe(
      "The namespace freelens-capi-healthy of the Cluster freelens-capi-healthy is not selected in the namespace filter, so the page has not read its MachinePools.",
    );
  });

  it("says that the MachinePools of the namespace of the Cluster are held back after a read that failed there, under the notice of the read, and never that the Cluster has none", async () => {
    const stores = serving();
    const cluster = detailsParam(`${WITHOUT}/${WITHOUT}`);

    hold(stores, ["machine-pools"]);
    select([POOLS, WITHOUT]);
    render(pageOf(detailsParam(), cluster));
    stores.machinePools && (stores.machinePools.failures = [refusal("machinepools", WITHOUT)]);
    await loadEvery([POOLS, WITHOUT]);

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(
      /The MachinePools could not all be read/,
    );
    expect(screen.queryByTestId("capi-machine-pools-empty")).toBeNull();
    expect(screen.getByTestId("capi-machine-pools-filter-held").textContent).toBe(
      `The MachinePools of the namespace ${WITHOUT} could not be read, and are held back until a load of them ends well.`,
    );
  });
});

describe("the states of the page (SPEC-0004, P20, P25, P26; SPEC-0010, The states that are not the happy one)", () => {
  it("say, under the title alone, that the host is checking, that Cluster API is not installed, or that it serves MachinePools at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-machine-pools-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Machine Pools");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    runInAction(() => {
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-pools-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no MachinePool at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [definition("machinepools.cluster.x-k8s.io", "cluster.x-k8s.io", "MachinePool")];
    });
    host.registerApi({
      ...APIS.machinePools,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/machinepools",
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-pools-older").textContent).toBe(
      "This cluster serves MachinePools at v1beta1 alone, which this extension does not read: it reads cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("follows when the host registers the API of MachinePools after the page rendered", () => {
    runInAction(() => {
      host.crdStore.items = EVERY_DEFINITION;
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-pools-checking")).toBeDefined();

    act(() => {
      serve();
    });

    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("say Empty with the words of the spec and the sentence on the feature gate once the list is ready with no row, the spinner of the host before, and give the host no words of its own to replace while a pool is a row", async () => {
    const stores = serving();

    select([POOLS]);
    render(pageOf());
    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(lastLayout().tableProps.noItems).toBeUndefined();

    await loadEvery([POOLS]);

    expect(screen.getByTestId("capi-machine-pools-empty").textContent).toBe(
      "No MachinePools in the selected namespacesMachinePools need the feature gate MachinePool of Cluster API, which is on by default.",
    );
    expect(screen.getByTestId("capi-machine-pools-gate").textContent).toBe(
      "MachinePools need the feature gate MachinePool of Cluster API, which is on by default.",
    );
    cleanup();

    // With a pool as a row the page gives the host no words for an empty list: a search that matches no row shows the
    // words of the host, with no word of the gate.
    hold(stores, ["machine-pools"]);
    render(pageOf());
    await loadEvery([POOLS]);
    expect(lastLayout().items).toHaveLength(1);
    expect(lastLayout().tableProps.noItems).toBeUndefined();
  });

  it("say Restricted once in the place of the rows, with the permission on machinepools, and not counted in the header", async () => {
    const stores = serving();

    select([POOLS, WITHOUT]);
    render(pageOf());
    stores.machinePools &&
      (stores.machinePools.failures = [refusal("machinepools", POOLS), refusal("machinepools", WITHOUT)]);
    await loadEvery([POOLS, WITHOUT], ["MachinePool"]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /You may not list the MachinePools of the namespaces that the filter selects/,
    );
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /get, list and watch on machinepools of cluster.x-k8s.io/,
    );
    expect(within(screen.getByTestId("host-header")).getByTestId("capi-machine-pools-not-counted").textContent).toBe(
      "not counted",
    );
  });

  it("say Partial over the list when rows remain, and Failed in the place of the rows, with the error of the client of the host, when every namespace failed", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    select([POOLS, WITHOUT]);
    render(pageOf());
    stores.machinePools && (stores.machinePools.failures = [refusal("machinepools", WITHOUT)]);
    await loadEvery([POOLS, WITHOUT]);

    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(
      /The MachinePools could not all be read/,
    );
    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    cleanup();

    const again = serving();

    select([POOLS, WITHOUT]);
    render(pageOf());
    again.machinePools &&
      (again.machinePools.failures = [refusal("machinepools", POOLS), new Error("Failed to load: timeout")]);
    await loadEvery([POOLS, WITHOUT], ["MachinePool"]);

    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/The MachinePools could not be read/);
    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/timeout/);
  });

  it("keep the rows of a refresh that failed, the reload after a 410, and say over them when and why until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened("", ["machine-pools"]);
    const rows = screen.getAllByTestId("host-row").length;

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.machinePools?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(screen.getAllByTestId("host-row")).toHaveLength(rows);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(
      /The MachinePools could not be read again, at/,
    );
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/socket hang up/);

    act(() => stores.machinePools?.recoverReload());

    expect(screen.getAllByTestId("host-row")).toHaveLength(rows);
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();
  });

  it("say in the notice of the page what the rows leave out when the Clusters are refused, and keep the rows with the Cluster column as text and who sets the replicas as Not read.", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    select([POOLS]);
    render(pageOf());
    stores.clusters && (stores.clusters.failures = [refusal("clusters", POOLS)]);
    await loadEvery([POOLS]);
    await loadEvery([POOLS], ["DevMachinePool"]);

    const [row] = screen.getAllByTestId("host-row");

    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-kind-Cluster").textContent).toMatch(
      /the MachinePools of those namespaces are evaluated without them, which the status model notes: their pause is not read, the Cluster column is text, and who sets their replicas reads Not read where it needs the topology\./,
    );
    expect(screen.getByTestId("capi-notice-kind-Cluster").textContent).toMatch(
      /get, list and watch on clusters of cluster.x-k8s.io/,
    );
    expect(within(row).queryByTestId("capi-machine-pool-cluster-link")).toBeNull();
    expect(within(row).getByTestId("capi-machine-pool-cluster").textContent).toBe(POOLS);
    expect(within(row).getByTestId("capi-machine-pool-replicas-tooltip").textContent).toMatch(
      /^Desired: 1 Machine, Not read\./,
    );
  });

  it("say in the notice of the page what the rows leave out when the Machines are refused, and keep the rows, their health Unknown with the note that the Machines were not read and their counters in the word that the infrastructure pool gives", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    select([POOLS]);
    render(pageOf());
    stores.machines && (stores.machines.failures = [refusal("machines", POOLS)]);
    await loadEvery([POOLS]);
    await loadEvery([POOLS], ["DevMachinePool"]);

    const [row] = screen.getAllByTestId("host-row");

    expect(screen.getByTestId("capi-notice-kind-Machine").textContent).toMatch(
      /their Condition and their Activity read Unknown, with the note that their Machines were not read\./,
    );
    expect(within(row).getByTestId("capi-machine-pool-health").textContent).toBe("Unknown");
    expect(within(row).getByTestId("capi-machine-pool-condition-tooltip").textContent).toMatch(
      /Not read, so not given to the status model: its Machines\./,
    );
    expect(within(row).getByTestId("capi-machine-pool-replicas-tooltip").textContent).toMatch(/Current: 1 Machine/);
  });

  it("say in the notice of the page what the rows leave out when the infrastructure pools are refused, and keep the rows with their counters in replicas and Not read. with the answer of the cluster in their tooltip, the third case of P4", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    select([POOLS]);
    render(pageOf());
    await loadEvery([POOLS]);
    stores.devMachinePools.failures = [
      new Error("Failed to load /apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinepools", {
        cause: { kind: "Status", code: 403, message: "devmachinepools.infrastructure.cluster.x-k8s.io is forbidden" },
      }),
    ];
    await loadEvery([POOLS], ["DevMachinePool"]);

    const [row] = screen.getAllByTestId("host-row");
    const tooltip = within(row).getByTestId("capi-machine-pool-replicas-tooltip").textContent ?? "";

    expect(screen.getByTestId("capi-notice-kind-DevMachinePool").textContent).toMatch(
      /Until they can be read, the counters of the MachinePools of those namespaces whose infrastructure pool is of this kind read in replicas, with Not read in their tooltip\./,
    );
    expect(tooltip).toMatch(/Current: 1 replica/);
    expect(tooltip).toMatch(
      /Not read\. Its kind could not be read in the namespace of the Cluster\. devmachinepools.infrastructure.cluster.x-k8s.io is forbidden/,
    );
    expect(tooltip).toMatch(/The infrastructure pool tells what these counters count\./);
    expect(tooltip).not.toMatch(/copy|Machines of the pool/);
    expect(within(row).getByTestId("capi-machine-pool-status").textContent).toBe("0 of 1 replicas available");
  });

  it("word the counters in replicas, with Not read., that its definition could not be read and the answer of the cluster, for a pool whose infrastructure pool has its definition refused, with no row of the ready Nodes and no store of the kind (The states that are not the happy one, Restricted)", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    // The user may not list the definitions, and the GET of the definition of the kind, by its name, is refused too.
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    host.crdGet.mockRejectedValue(
      new Error("Failed to get the definition", {
        cause: {
          kind: "Status",
          code: 403,
          message: "customresourcedefinitions.apiextensions.k8s.io is forbidden: cannot get the definition",
        },
      }),
    );
    select([POOLS]);
    render(pageOf());
    await loadEvery([POOLS]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);

    const [row] = screen.getAllByTestId("host-row");
    const tooltip = within(row).getByTestId("capi-machine-pool-replicas-tooltip").textContent ?? "";

    expect(host.crdGet.mock.calls).toEqual([["devmachinepools.infrastructure.cluster.x-k8s.io"]]);
    expect(tooltip).toMatch(/Current: 1 replica/);
    expect(tooltip).toMatch(
      /Not read\. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions\.k8s\.io, for that definition\. customresourcedefinitions\.apiextensions\.k8s\.io is forbidden: cannot get the definition/,
    );
    expect(tooltip).toMatch(/The infrastructure pool tells what these counters count\./);
    expect(tooltip).not.toMatch(/Ready Nodes|copy|Machines of the pool/);
    expect(within(row).getByTestId("capi-machine-pool-status").textContent).toBe("0 of 1 replicas available");
    // The kind has no store without its definition, so the page lists none of it and says no notice of its kind.
    expect(lastLayout().dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Cluster",
      "Machine",
      "MachineHealthCheck",
    ]);
    expect(stores.devMachinePools.loadAll).not.toHaveBeenCalled();
    expect(screen.queryByTestId("capi-notice-kind-DevMachinePool")).toBeNull();
  });

  it("word the counters in replicas, with Not read. and why, for a pool whose infrastructure pool its namespace, which was read, does not hold", async () => {
    const stores = serving();

    hold(stores, ["machine-pools"]);
    stores.devMachinePools.set([]);
    select([POOLS]);
    render(pageOf());
    await loadEvery([POOLS]);
    await loadEvery([POOLS], ["DevMachinePool"]);

    expect(
      within(screen.getAllByTestId("host-row")[0]).getByTestId("capi-machine-pool-replicas-tooltip").textContent,
    ).toMatch(/Not read\. No such object is in the namespace of the Cluster\./);
  });
});

describe("the read of the providers on the page (SPEC-0006, P20)", () => {
  it("is held while the page is mounted and let go as it unmounts", async () => {
    await opened("", ["machine-pools"]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);

    expect(heldProvidersRead()).toBeDefined();
    expect(heldProvidersRead()?.holders).toBe(1);
    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });
});

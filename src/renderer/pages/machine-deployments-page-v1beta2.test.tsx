// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { StrictMode } from "react";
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
import { withoutProvidersRead } from "../../../test/provider-sources";
import { withCondition, withMetadata, withSpec } from "../../../test/status-objects";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import {
  COLUMNS,
  MachineDeploymentPageSource,
  MachineDeploymentsPage,
  TABLE_ID,
} from "./machine-deployments-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0009, "Tests", "Unit", `machine-deployments-page-v1beta2.test.tsx`, the part of the second pull
// request: the props that the layout of the host gets, the reads through the adapters of the page, the dependent stores
// with the templates of a provider that the MachineDeployments name and no KubeadmConfigTemplate (P12), the rows of the
// fixtures in the default order of P6, their cells with their tooltips (P2, P3, P8), the four cases of SPEC-0004, P20
// for the kind MachineDeployment, the states that are not the happy one, each kind refused with what the rows leave out,
// the spinner in the place of what a read that is pending would say, the time that a result of the status model names,
// the read of the providers, the filter by Cluster with its chip and its words (P5, P15), and the details that the name
// opens, with their states and their focus (SPEC-0004, P6, P13, P15). And the part of the fourth pull request: the whole
// content of the details with the ways that lead from them to the other views, the links of the Template section with no
// store of the KubeadmConfigTemplates (P11, P12), the details of a MachineDeployment outside the namespaces of the
// filter through stores of their own, with their end when the object is deleted (P13), and the reads that the page
// publishes for the panel in the details of the host. The values of the cells
// have their cases in `machine-deployment-cells.test.ts` and in `replica-cells.test.ts`, on every set of the fixtures.
//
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
  onDetails?: (deployment: HostObject) => void;
  renderItemMenu: unknown;
  addRemoveButtons: { onRemove?: unknown };
  subscribeStores?: boolean;
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((deployment: HostObject) => unknown[])[];
  sortingCallbacks: Record<string, (deployment: HostObject) => unknown>;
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
const ROLLOUTS = "freelens-capi-rollout-states";
const ROLLING = "freelens-capi-rolling-out";
const PROVISIONING = "freelens-capi-provisioning";

// The MachineDeployments of the sets that the cases open.
const WORKERS = `${HEALTHY}-md-0-m9x7h`;
const ON_DELETE = `${ROLLOUTS}-on-delete`;
const ROLLOUT_PAUSED = `${ROLLOUTS}-paused`;
const PERCENTAGES = `${ROLLOUTS}-percentages`;
const ROLLED = `${ROLLING}-md-0-t96dp`;
const PROVISIONED = `${PROVISIONING}-md-0-5cs96`;

// Those of `healthy` and of `rollout-states`, in the default order of P6: the Cluster, then the name.
const ORDER = [WORKERS, ON_DELETE, ROLLOUT_PAUSED, PERCENTAGES];
const FIRST = `${HEALTHY}/${WORKERS}`;
const FILTER = `${HEALTHY}/${HEALTHY}`;

const EVERY_DEFINITION = [
  ...DEFINITIONS,
  definition("machinedeployments.cluster.x-k8s.io", "cluster.x-k8s.io", "MachineDeployment"),
  DEV_CLUSTERS,
  ...DEV_DEFINITIONS,
];

// The kinds that the page reads beside its rows, in the order of its stores: those of the context of the model, then
// the infrastructure template that the MachineDeployments of the fixtures name.
const CONTEXT_KINDS = ["Cluster", "MachineSet", "Machine", "MachineHealthCheck"];
const EVERY_KIND = [...CONTEXT_KINDS, "DevMachineTemplate"];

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
    <MachineDeploymentsPage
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

const kindsOf = (adapters: readonly Adapter[]) => adapters.map((adapter) => adapter.api.kind);

async function loadEvery(namespaces: readonly string[], onlyKinds?: readonly string[]) {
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

function select(namespaces: readonly string[], selectedAll = false) {
  runInAction(() => {
    host.context.contextNamespaces = [...namespaces];
    host.context.allNamespaces = [...new Set([...namespaces, "default"])];
    host.context.hasSelectedAll = selectedAll;
  });
}

type Stores = Partial<Record<ApiName, FakeStore>> & { devMachineTemplates: FakeStore };

// The host of a cluster that serves Cluster API and the infrastructure templates of the development provider.
function serving(definitions = EVERY_DEFINITION): Stores {
  const stores = serve(undefined, definitions);
  const devMachineTemplates = new FakeStore(TREE_APIS.devMachineTemplates);

  host.registerApi(TREE_APIS.devMachineTemplates, devMachineTemplates);
  return { ...stores, devMachineTemplates };
}

// A change of the objects of the fixtures, for what no set of them holds.
type Change = (object: KubeObject) => KubeObject;

function changing(kind: string, name: string, change: Change): Change {
  return (object) => (object.kind === kind && object.metadata.name === name ? change(object) : object);
}

// The stores of the kinds of the page, by the kind of their objects.
const STORES = {
  Cluster: "clusters",
  MachineSet: "machineSets",
  MachineDeployment: "machineDeployments",
  Machine: "machines",
  MachineHealthCheck: "healthChecks",
  DevMachineTemplate: "devMachineTemplates",
} as const;

// The objects of some states of the fixtures in the stores of the host, as it holds them.
function hold(stores: Stores, states: readonly string[], change: Change = (object) => object) {
  const objects = states.flatMap((state) => fixtureSet(state));

  for (const [kind, name] of Object.entries(STORES)) {
    stores[name]?.set(
      ofKind<KubeObject>(objects, kind).map((object) =>
        hostObject(change(object) as unknown as Record<string, unknown>),
      ),
    );
  }
}

const refusal = (resource: string, namespace: string, group = "cluster.x-k8s.io") =>
  new Error(`Failed to load /apis/${group}/v1beta2/${resource}`, {
    cause: {
      kind: "Status",
      code: 403,
      message: `${resource}.${group} is forbidden: cannot list resource "${resource}" in the namespace "${namespace}"`,
    },
  });

interface Opening {
  // The states whose objects the stores hold, and whose namespaces the filter of the host selects.
  readonly states?: readonly string[];
  readonly change?: Change;
  // The values of the parameters of the page.
  readonly details?: string;
  readonly cluster?: string;
}

// The page with the MachineDeployments of the states read, those of `healthy` and of `rollout-states` when the case
// names none, every store loaded, that of the infrastructure templates after the MachineDeployments that name its kind.
async function opened({ states = ["healthy", "rollout-states"], change, details = "", cluster }: Opening = {}) {
  const namespaces = states.map((state) => `freelens-capi-${state}`);
  const stores = serving();
  const param = detailsParam(details);
  const filter = detailsParam(cluster ?? "");

  hold(stores, states, change);
  select(namespaces);
  render(pageOf(param, cluster === undefined ? undefined : filter));
  await loadEvery(namespaces);
  // The kinds of a provider join the stores of the layout once the MachineDeployments are read: their first load.
  await loadEvery(namespaces, ["DevMachineTemplate"]);
  return { stores, param, cluster: filter, namespaces };
}

function chip(): HTMLButtonElement | null {
  return screen.queryByTestId("capi-machine-deployments-cluster-chip") as HTMLButtonElement | null;
}

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-machine-deployment-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-machine-deployment-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

// A cell of a row, by its test id, and its tooltip.
const cellOf = (name: string, cell: string) => within(rowOf(name)).getByTestId(`capi-machine-deployment-${cell}`);
const textOf = (name: string, cell: string) => cellOf(name, cell).textContent;
const tooltipOf = (name: string, cell: string) => cellOf(name, `${cell}-tooltip`);

// The words of the activities of a row.
const activitiesOf = (name: string) =>
  within(rowOf(name))
    .getAllByTestId("capi-machine-deployment-activity")
    .map((mark) => mark.dataset.word);

// The object of a row, as the layout holds it.
function itemOf(name: string): HostObject {
  const found = lastLayout().items.find((item) => item.getName() === name);

  if (found === undefined) throw new Error(`No item ${name}`);
  return found;
}

function nameOf(address: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-machine-deployment]")].find(
    (button) => button.dataset.capiMachineDeployment === address,
  );

  if (found === undefined) throw new Error(`No name ${address}`);
  return found;
}

function title(): string | null {
  return within(screen.getByTestId("capi-machine-deployment-details")).getByTestId("host-drawer-title").textContent;
}

const headerText = () => screen.getByTestId("host-header").textContent;

// The stores that the details of a MachineDeployment outside the filter built for themselves and loaded, in every case
// of this file: the stub keeps the stores of a frame, and a file is one frame.
const OUTSIDE_STORES = new Set<unknown>();

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (SPEC-0009, The lists; SPEC-0004, P5, P19)", () => {
  it("gets no selection, no menu of the host but an empty cell of the menu in each row, no remove button, the details of the extension on a click, the id of its list and the Cluster column as its default sort (P6)", async () => {
    await opened();

    const props = lastLayout();
    const [row] = screen.getAllByTestId("host-row");

    expect(props.tableId).toBe(TABLE_ID);
    expect(props.tableId).toBe("clusterApiMachineDeploymentsTable");
    expect(props.renderHeaderTitle).toBe("Machine Deployments");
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

  it("gets a title for each column in a flat badge of the host, the ten columns of the spec in their order, each with a callback that sorts it (SPEC-0004, P7)", async () => {
    const titles = [
      "Name",
      "Namespace",
      "Cluster",
      "Replicas",
      "Up to date",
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
      "up-to-date",
      "version",
      "activity",
      "condition",
      "status",
      "age",
    ]);
    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((title) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-machine-deployments-head", children: title },
      ]),
    );
    await opened();
    expect(COLUMNS.map(({ sortBy }) => sortBy)).toEqual(Object.keys(lastLayout().sortingCallbacks));
    // A cell for each column in every row, in the same order.
    for (const row of screen.getAllByTestId("host-row")) {
      expect([...row.children].filter((cell) => cell.getAttribute("data-testid") !== "host-row-menu")).toHaveLength(
        COLUMNS.length,
      );
    }
  });

  it("gets as its stores the adapters of the MachineDeployments, of the Clusters, of the MachineSets, of the Machines, of the MachineHealthChecks and of the infrastructure templates that the MachineDeployments read name, each store once, no KubeadmConfigTemplate among them, and loads nothing itself (The reads, P12)", async () => {
    // The definition of the KubeadmConfigTemplates, with the labels of the release, so that the kind resolves and has a
    // store: every MachineDeployment of the two sets names one, and the page reads it all the same for none of them.
    const stores = serving([
      ...EVERY_DEFINITION,
      definition(
        "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io",
        "bootstrap.cluster.x-k8s.io",
        "KubeadmConfigTemplate",
        {
          "cluster.x-k8s.io/v1beta1": "v1beta1",
          "cluster.x-k8s.io/v1beta2": "v1beta2",
          "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
        },
      ),
    ]);
    const kubeadmConfigTemplates = new FakeStore(TREE_APIS.kubeadmConfigTemplates);

    host.registerApi(TREE_APIS.kubeadmConfigTemplates, kubeadmConfigTemplates);
    hold(stores, ["healthy", "rollout-states"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    // The page loads and subscribes nothing itself: the layout does, through the host (SPEC-0004, P19).
    for (const store of Object.values(stores)) {
      expect(store?.loadAll).not.toHaveBeenCalled();
      expect(store?.subscribe).not.toHaveBeenCalled();
    }
    expect(lastLayout().subscribeStores).toBeUndefined();

    // No kind of a provider before a MachineDeployment is read: the MachineDeployments name them.
    expect(lastLayout().store.api.kind).toBe("MachineDeployment");
    expect(kindsOf(lastLayout().dependentStores)).toEqual(CONTEXT_KINDS);

    const mounts = host.layoutMounts;

    await loadEvery([HEALTHY, ROLLOUTS], ["MachineDeployment"]);
    expect(kindsOf(lastLayout().dependentStores)).toEqual(EVERY_KIND);
    // One new mount, in which the host subscribes the store that joins (SPEC-0004, P19).
    expect(host.layoutMounts).toBe(mounts + 1);

    await loadEvery([HEALTHY, ROLLOUTS]);
    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["MachineDeployment", ...EVERY_KIND]);
    expect(stores.devMachineTemplates.loadAll).toHaveBeenCalledTimes(1);
    expect(kubeadmConfigTemplates.loadAll).not.toHaveBeenCalled();
    expect(kubeadmConfigTemplates.subscribe).not.toHaveBeenCalled();
  });

  it("sends the GET of the definition of the kind of an infrastructure template by its name, from an effect, when the store of definitions fails after the page mounted, and none for the KubeadmConfigTemplates (SPEC-0004, P3)", async () => {
    await opened();
    host.crdGet.mockResolvedValue(DEV_DEFINITIONS[1]);

    expect(host.crdGet).not.toHaveBeenCalled();

    await act(async () => {
      runInAction(() => {
        host.crdStore.items = [];
        host.crdStore.failedLoading = true;
      });
    });

    expect(host.crdGet.mock.calls).toEqual([["devmachinetemplates.infrastructure.cluster.x-k8s.io"]]);
  });

  it("searches the fields that getSearchFields() of the host gives and the words that the columns show, with paused by spec.paused for a MachineDeployment whose rollouts are paused (P6)", async () => {
    await opened();

    const { searchFilters } = lastLayout();
    const [fields, words] = searchFilters;

    expect(searchFilters).toHaveLength(2);
    expect(fields(itemOf(ROLLOUT_PAUSED))).toEqual(itemOf(ROLLOUT_PAUSED).getSearchFields());
    expect(words(itemOf(ROLLOUT_PAUSED))).toEqual([
      ROLLOUTS,
      "v1.37.0",
      "v1.37.0",
      "Healthy",
      "Rollout paused",
      "Available",
      "paused by spec.paused",
    ]);
    expect(words(itemOf(WORKERS))).toEqual([HEALTHY, "v1.37.0", "v1.37.0", "Healthy", "Idle", "Available"]);
  });
});

describe("the rows of the list (SPEC-0009, The lists, P2, P3, P6, P8)", () => {
  // The rows sorted by the callback of a column, as the table of the host sorts them, an array by its first value that
  // differs and rows that compare equal in the order that they had.
  function sortedBy(column: string): string[] {
    const { items, sortingCallbacks } = lastLayout();
    const keyOf = (item: HostObject) => [sortingCallbacks[column](item)].flat() as (string | number)[];

    return [...items]
      .sort((one, other) => {
        const [mine, theirs] = [keyOf(one), keyOf(other)];
        const index = mine.findIndex((value, at) => value !== theirs[at]);

        return index === -1 ? 0 : mine[index] < theirs[index] ? -1 : 1;
      })
      .map((item) => item.getName());
  }

  it("show the MachineDeployments of the namespaces loaded, sorted by the Cluster column in the pair Cluster, name", async () => {
    // One MachineDeployment of rollout-states names a Cluster that comes before every other: its row leaves its name.
    const moved = changing("MachineDeployment", PERCENTAGES, (deployment) => ({
      ...deployment,
      spec: { ...deployment.spec, clusterName: "a-cluster" },
    }));

    const { stores } = await opened();

    // The host may hold them in any order.
    act(() => stores.machineDeployments?.set([...stores.machineDeployments.items].reverse()));
    expect(rowNames()).toEqual([...ORDER].reverse());
    expect(sortedBy("cluster")).toEqual(ORDER);
    expect(lastLayout().sortingCallbacks.cluster(itemOf(ON_DELETE))).toEqual([ROLLOUTS, ON_DELETE]);
    cleanup();

    await opened({ change: moved });
    expect(sortedBy("cluster")).toEqual([PERCENTAGES, WORKERS, ON_DELETE, ROLLOUT_PAUSED]);
  });

  it("show no MachineDeployment of a namespace that the page has not loaded, which a view of the host may have left in the store (SPEC-0004, P19)", async () => {
    const stores = serving();

    hold(stores, ["healthy", "rollout-states"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);

    expect(rowNames()).toEqual([WORKERS]);
    expect(headerText()).toMatch(/^Machine Deployments1 item/);
  });

  it("sort by the Name and by the Namespace as each row writes them", async () => {
    await opened();

    const { sortingCallbacks } = lastLayout();

    expect(sortingCallbacks.name(itemOf(ON_DELETE))).toBe(ON_DELETE);
    expect(sortingCallbacks.namespace(itemOf(ON_DELETE))).toBe(ROLLOUTS);
  });

  // Five MachineDeployments, one of each of five sets, by the columns that tell them apart (SPEC-0004, P28): available
  // 0/2, 2/2, none written, 2/2 and 1/2, up to date 1/2, 2/2, none written, 1/2 and 1/2, the last at v1.36.4, that of
  // `healthy` given v1.9.11, which a sort by the text would put last, and the others at v1.37.0.
  const older = changing("MachineDeployment", WORKERS, (deployment) => {
    const template = deployment.spec?.template as { spec: Record<string, unknown> };

    return withSpec(deployment, { template: { ...template, spec: { ...template.spec, version: "v1.9.11" } } });
  });

  it.each([
    ["replicas", ["deleting", "scaling-up-held", "healthy", "rolling-out", "no-status"]],
    ["upToDate", ["deleting", "rolling-out", "scaling-up-held", "healthy", "no-status"]],
    ["version", ["healthy", "scaling-up-held", "deleting", "no-status", "rolling-out"]],
    // The first activity of each in the order of the model, Unknown after them, then Idle.
    ["activity", ["deleting", "rolling-out", "scaling-up-held", "no-status", "healthy"]],
    // The worst health first, N/A last.
    ["condition", ["scaling-up-held", "rolling-out", "no-status", "healthy", "deleting"]],
    ["status", ["scaling-up-held", "healthy", "rolling-out", "deleting", "no-status"]],
    // The youngest first, as the lists of the host sort the age: 00:00:00, then 23:58:32, :27 and :20, then 23:55:32.
    ["age", ["no-status", "deleting", "healthy", "rolling-out", "scaling-up-held"]],
  ])("sort by the column %s through its callback", async (column, states) => {
    await opened({ states: ["deleting", "healthy", "no-status", "rolling-out", "scaling-up-held"], change: older });

    expect(sortedBy(column).map((name) => name.replace(/^freelens-capi-(.+)-md-0.*$/, "$1"))).toEqual(states);
  });

  it("show each cell on one line with its tooltip: the name, the namespace and the age as the host shows them, the Cluster as a link, the Replicas with every counter in Machines and who sets them, Up to date, the Version, the marks of the status model and the Status", async () => {
    await opened({ states: ["rolling-out"] });

    expect(tooltipOf(ROLLED, "name").textContent).toBe(ROLLED);
    expect(within(rowOf(ROLLED)).getByTestId("host-namespace").textContent).toBe(ROLLING);
    expect(within(rowOf(ROLLED)).getByTestId("host-age").textContent).toBe("2025-12-31T23:58:20Z");
    expect(textOf(ROLLED, "cluster-link")).toBe(ROLLING);
    expect(within(rowOf(ROLLED)).queryByTestId("capi-machine-deployment-cluster-tooltip")).toBeNull();
    expect(textOf(ROLLED, "replicas")).toBe("2/2");
    expect([...tooltipOf(ROLLED, "replicas").children[0].children].map((line) => line.textContent)).toEqual([
      "Desired: 2 Machines, set by the topology of its Cluster",
      "Current: 3 Machines",
      "Ready: 2 Machines",
      "Available: 2 Machines",
      "Up to date: 1 Machine",
    ]);
    expect(textOf(ROLLED, "up-to-date")).toBe("1/2");
    expect(textOf(ROLLED, "version")).toBe("v1.37.0");
    expect(tooltipOf(ROLLED, "version").textContent).toBe("Wanted: v1.37.0Reported: v1.37.0: 3 Machines");
    expect(activitiesOf(ROLLED)).toEqual(["Provisioning", "Rolling out", "Scaling down"]);
    for (const word of ["Provisioning", "Rolling out", "Scaling down"]) {
      expect(tooltipOf(ROLLED, "activities").textContent).toMatch(new RegExp(`${word}, for .+, since 2025-12-31T23`));
    }
    expect(cellOf(ROLLED, "health").dataset.word).toBe("Degraded");
    expect(tooltipOf(ROLLED, "condition").textContent).toBe("Degraded");
    expect(textOf(ROLLED, "status")).toBe("Available");
    expect(tooltipOf(ROLLED, "status").textContent).toBe("Available");
  });

  it("show in the tooltip of Up to date the activity Rolling out over its message, and under Current MachineSet the message of its Scaling up, which holds the preflight checks that hold a rollout (P2)", async () => {
    const lines = () =>
      [...tooltipOf(ROLLED, "up-to-date").children[0].children].map((part) =>
        [...part.children].map((line) => line.textContent),
      );
    const rolling = [
      "Rolling out",
      "Rolling out 2 not up-to-date replicas",
      "* MachineDeployment spec.rolloutAfter expired",
    ];

    await opened({ states: ["rolling-out"] });
    expect(lines()).toEqual([rolling]);
    cleanup();

    // No set of the fixtures holds a rollout together with a Scaling up of its current MachineSet: the case gives that
    // of `rolling-out` one, in the form of the message of `scaling-up-held`.
    await opened({
      states: ["rolling-out"],
      change: changing("MachineSet", `${ROLLED}-k525t`, (set) =>
        withCondition(set, "ScalingUp", {
          status: "True",
          reason: "ScalingUp",
          message: [
            "Scaling up from 1 to 2 replicas is blocked because:",
            '* KubeadmControlPlane freelens-capi-rolling-out-kcp is upgrading ("ControlPlaneIsStable" preflight check failed)',
          ].join("\n"),
        }),
      ),
    });
    expect(lines()).toEqual([
      rolling,
      [
        "Current MachineSet",
        "Scaling up from 1 to 2 replicas is blocked because:",
        '* KubeadmControlPlane freelens-capi-rolling-out-kcp is upgrading ("ControlPlaneIsStable" preflight check failed)',
      ],
    ]);
  });

  it("show in the tooltip of Up to date why nothing rolls out the Machines that are not up to date, and no tooltip where the model says nothing of them (P2)", async () => {
    await opened();

    expect(ORDER.map((name) => textOf(name, "up-to-date"))).toEqual(["2/2", "0/2", "0/1", "2/2"]);
    expect(tooltipOf(ON_DELETE, "up-to-date").textContent).toBe(
      "Its Machines differ from its spec while nothing rolls them out.",
    );
    expect(tooltipOf(ROLLOUT_PAUSED, "up-to-date").textContent).toBe(
      "Rollout paused* MachineDeployment spec.rolloutAfter expired",
    );
    for (const name of [WORKERS, PERCENTAGES]) {
      expect(within(rowOf(name)).queryByTestId("capi-machine-deployment-up-to-date-tooltip")).toBeNull();
    }
  });

  it("nest the lines of a message by their indentation in the tooltips of Up to date and of the Status (SPEC-0004, P11)", async () => {
    const message = ["2 Machines are not ready", "* Machine one:", "  * NodeHealthy: the Node is gone"].join("\n");

    await opened({
      states: ["rolling-out"],
      change: changing("MachineDeployment", ROLLED, (deployment) =>
        withCondition(withCondition(deployment, "RollingOut", { message }), "Available", { message }),
      ),
    });

    for (const cell of ["up-to-date", "status"]) {
      const lines = [...tooltipOf(ROLLED, cell).querySelectorAll<HTMLElement>("div[style]")];

      expect(lines.map((line) => [line.style.paddingLeft, line.textContent])).toEqual([
        ["0em", "2 Machines are not ready"],
        ["0em", "* Machine one:"],
        ["1em", "* NodeHealthy: the Node is gone"],
      ]);
    }
    expect(textOf(ROLLED, "status")).toBe("2 Machines are not ready");
  });

  it("say in the tooltip of the Replicas who sets them, with why when the view found no entry of the topology, and the bounds of an autoscaler with the note that the view reads no autoscaler (P8)", async () => {
    const named = "topology.cluster.x-k8s.io/deployment-name";
    const desired = (name: string) => tooltipOf(name, "replicas").children[0].children[0].textContent;

    await opened({ states: ["healthy", "rollout-states", "scaling-up-held"] });
    expect(desired(WORKERS)).toBe("Desired: 2 Machines, set by the topology of its Cluster");
    expect(desired("freelens-capi-scaling-up-held-md-0-fn7vm")).toBe("Desired: 2 Machines, not set by the topology");
    // No topology owns it: nothing is said of one.
    expect(desired(ON_DELETE)).toBe("Desired: 2 Machines");
    expect(desired(PERCENTAGES)).toBe(
      "Desired: 2 MachinesAutoscaler bounds: 1 to 5The bounds are those that the annotations of the object give to an autoscaler. The view does not read whether one runs.",
    );
    cleanup();

    await opened({
      states: ["healthy"],
      change: changing("MachineDeployment", WORKERS, (deployment) =>
        withMetadata(deployment, { labels: { ...deployment.metadata.labels, [named]: "md-9" } }),
      ),
    });
    expect(desired(WORKERS)).toBe(
      "Desired: 2 Machines, no entry of the topology foundNo item of spec.topology.workers.machineDeployments of its Cluster is named md-9.",
    );
  });

  it("say N/A with not written yet for a MachineDeployment with no status, in its counters and in its Status, and leave no cell empty", async () => {
    await opened({ states: ["no-status"] });

    const [row] = screen.getAllByTestId("host-row");
    const name = "freelens-capi-no-status-md-0";

    expect(textOf(name, "replicas")).toBe("N/A/2");
    expect([...tooltipOf(name, "replicas").children[0].children].map((line) => line.textContent)).toEqual([
      "Desired: 2 Machines",
      "Current: N/A, not written yet",
      "Ready: N/A, not written yet",
      "Available: N/A, not written yet",
      "Up to date: N/A, not written yet",
    ]);
    expect(textOf(name, "up-to-date")).toBe("N/A/2");
    expect(tooltipOf(name, "up-to-date").textContent).toBe("Up to date: N/A, not written yet");
    expect(tooltipOf(name, "version").textContent).toBe("Wanted: v1.37.0Reported: N/A, not written yet");
    expect(activitiesOf(name)).toEqual(["Unknown"]);
    expect(cellOf(name, "health").dataset.word).toBe("Unknown");
    expect(textOf(name, "status")).toBe("N/A");
    expect(tooltipOf(name, "status").textContent).toBe("not written yet");
    for (const cell of [...row.children].filter((child) => child.getAttribute("data-testid") !== "host-row-menu")) {
      expect(cell.textContent === "" && cell.children.length === 0).toBe(false);
    }
  });

  it("say N/A in the Condition of a MachineDeployment that is deleting, with the first line of the message of its Deleting in the tooltip", async () => {
    await opened({ states: ["deleting"] });

    const name = "freelens-capi-deleting-md-0-8dcql";

    expect(textOf(name, "health")).toBe("N/A");
    expect(tooltipOf(name, "health").textContent).toBe("Deleting 1 Machine");
    expect(activitiesOf(name)).toEqual(["Deleting"]);
    expect(textOf(name, "status")).toBe("Deletion in progress");
  });

  it("open the details of the Cluster on the page of the Clusters from the link of the Cluster column, and stop the click at it (SPEC-0004, P6)", async () => {
    const { param } = await opened();

    fireEvent.click(cellOf(ON_DELETE, "cluster-link"));

    expect(host.navigateExtension).toHaveBeenCalledTimes(1);
    expect(host.navigateExtension).toHaveBeenCalledWith("clusters", { details: `${ROLLOUTS}/${ROLLOUTS}` });
    expect(param.set).not.toHaveBeenCalled();
  });
});

describe("what a read that is pending shows (SPEC-0009, The states that are not the happy one, Loading)", () => {
  it.each(CONTEXT_KINDS)(
    "shows the spinner in the three columns of state while the %ss of the namespace load, never Unknown, sorts the row after every other, and keeps the cells of the domain",
    async (kind) => {
      const stores = serving();

      hold(stores, ["rolling-out"]);
      select([ROLLING]);
      render(pageOf());
      await loadEvery([ROLLING], ["MachineDeployment", ...CONTEXT_KINDS.filter((other) => other !== kind)]);
      await loadEvery([ROLLING], ["DevMachineTemplate"]);

      const row = rowOf(ROLLED);
      const { items, sortingCallbacks } = lastLayout();

      for (const cell of ["health", "activities", "status"]) {
        expect(within(row).queryByTestId(`capi-machine-deployment-${cell}`)).toBeNull();
      }
      expect(within(row).getAllByTestId("host-cell-spinner")).toHaveLength(3);
      expect(row.textContent).not.toMatch(/Unknown|Idle/);
      expect(textOf(ROLLED, "replicas")).toBe("2/2");
      expect(textOf(ROLLED, "up-to-date")).toBe("1/2");
      // What the model says of the Machines that are not up to date waits with the marks.
      expect(within(row).queryByTestId("capi-machine-deployment-up-to-date-tooltip")).toBeNull();
      expect(sortingCallbacks.condition(items[0])).toBe(Number.MAX_SAFE_INTEGER);
      expect(sortingCallbacks.activity(items[0])).toBe(Number.MAX_SAFE_INTEGER);

      await loadEvery([ROLLING], [kind]);
      expect(within(rowOf(ROLLED)).queryByTestId("host-cell-spinner")).toBeNull();
      expect(cellOf(ROLLED, "health").dataset.word).toBe("Degraded");
    },
  );

  it("shows the spinner in the place of who sets the replicas while the Clusters of a MachineDeployment that a topology owns load, never Not read., and its Cluster as text, with why", async () => {
    const stores = serving();

    hold(stores, ["healthy", "rollout-states"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    await loadEvery([HEALTHY, ROLLOUTS], ["MachineDeployment", "MachineSet", "Machine", "MachineHealthCheck"]);

    const pending = "capi-machine-deployment-set-by-pending";
    const desired = tooltipOf(WORKERS, "replicas").children[0].children[0] as HTMLElement;

    expect(desired.textContent).toBe("Desired: 2 Machines");
    expect(within(desired).getByTestId(pending)).toBeDefined();
    expect(rowOf(WORKERS).textContent).not.toMatch(/Not read/);
    // No topology owns this one: nothing of it waits for a Cluster.
    expect(within(rowOf(ON_DELETE)).queryByTestId(pending)).toBeNull();
    expect(textOf(WORKERS, "cluster")).toBe(HEALTHY);
    expect(within(rowOf(WORKERS)).queryByTestId("capi-machine-deployment-cluster-link")).toBeNull();
    expect(tooltipOf(WORKERS, "cluster").textContent).toBe("The Clusters of this namespace are still loading.");

    await loadEvery([HEALTHY, ROLLOUTS], ["Cluster"]);
    expect(within(rowOf(WORKERS)).queryByTestId(pending)).toBeNull();
    expect(tooltipOf(WORKERS, "replicas").textContent).toMatch(/^Desired: 2 Machines, set by the topology/);
    expect(textOf(WORKERS, "cluster-link")).toBe(HEALTHY);
  });
});

describe("the clock of the page (SPEC-0003, What it takes and returns)", () => {
  // The first provisioning of the Cluster of this set has 30 minutes from 23:59:34, when it began: until then its
  // MachineDeployment, Unhealthy, reads in the tone of progress, and in that of a warning after it.
  const BEFORE = 29 * 60 * 1000;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);
  });

  it("evaluates a row again at the time that its result names", async () => {
    await opened({ states: ["provisioning"] });

    const tone = () => cellOf(PROVISIONED, "health").dataset.tone;

    expect(tone()).toBe("info");
    act(() => {
      vi.advanceTimersByTime(BEFORE);
    });
    expect(tone()).toBe("info");
    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(tone()).toBe("warning");
  });

  it("evaluates again the MachineDeployment of the details too, which the filter by Cluster may keep out of the rows", async () => {
    await opened({
      states: ["healthy", "provisioning"],
      details: `${PROVISIONING}/${PROVISIONED}`,
      cluster: FILTER,
    });

    const tone = () => screen.getByTestId("capi-details-health").dataset.tone;

    expect(rowNames()).toEqual([WORKERS]);
    expect(tone()).toBe("info");
    act(() => {
      vi.advanceTimersByTime(BEFORE);
    });
    expect(tone()).toBe("info");
    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(tone()).toBe("warning");
  });
});

describe("the details of the extension (SPEC-0009, The details, P7; SPEC-0004, P6, P13, P15)", () => {
  it("make the name of a row a button, which opens the details of its MachineDeployment, titled as the host writes the kind, with every section of the spec, and stops at it", async () => {
    const { param } = await opened();
    const name = nameOf(FIRST);

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    expect(screen.queryByTestId("capi-machine-deployment-details")).toBeNull();

    fireEvent.click(name);

    expect(param.get()).toBe(FIRST);
    // Once, by the button, and not again by its row.
    expect(param.set).toHaveBeenCalledTimes(1);
    expect(title()).toBe(`MachineDeployment: ${WORKERS}`);
    expect(
      [
        ...screen.getByTestId("capi-machine-deployment-details-view").querySelectorAll("[data-testid*='-section-']"),
      ].map((section) => section.getAttribute("data-testid")),
    ).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-machine-deployment-section-place",
      "capi-machine-deployment-section-replicas",
      "capi-machine-deployment-section-versions",
      "capi-machine-deployment-section-rollout",
      "capi-machine-deployment-section-machines",
      "capi-machine-deployment-section-template",
      "capi-machine-deployment-section-remediation",
      "capi-details-section-conditions",
      // The events of the MachineDeployment, which the details read as they open, come last (SPEC-0017, P1, P2).
      "capi-details-section-events",
    ]);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(`Cluster ${HEALTHY}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");

    fireEvent.click(screen.getByTestId("capi-machine-deployment-details-close"));

    expect(param.get()).toBe("");
    expect(param.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-machine-deployment-details")).toBeNull();
  });

  it("open on a click on a row, with the health and the activities that its cells show, the condition Available, which sums it up, and the phase, which no column shows (SPEC-0004, P10)", async () => {
    const { param } = await opened({ states: ["rolling-out"] });

    fireEvent.click(rowOf(ROLLED));

    expect(param.get()).toBe(`${ROLLING}/${ROLLED}`);
    expect(title()).toBe(`MachineDeployment: ${ROLLED}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Degraded");
    expect(screen.getAllByTestId("capi-details-activity").map((mark) => mark.dataset.word)).toEqual(
      activitiesOf(ROLLED),
    );
    expect(screen.getByTestId("capi-details-summary").textContent).toContain("Available: True, Available");
    expect(screen.getByTestId("capi-details-phase").textContent).toContain("ScalingDown");
    expect(rowOf(ROLLED).textContent).not.toContain("ScalingDown");
  });

  it("give the focus back to the name on the close icon, on Escape, and on a click outside that leaves the focus on the body", async () => {
    await opened();
    nameOf(FIRST).focus();
    fireEvent.click(nameOf(FIRST));

    const close = screen.getByTestId("capi-machine-deployment-details-close");

    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);
    expect(screen.queryByTestId("capi-machine-deployment-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));

    fireEvent.click(nameOf(`${ROLLOUTS}/${ON_DELETE}`));
    nameOf(FIRST).focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-machine-deployment-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(`${ROLLOUTS}/${ON_DELETE}`));

    fireEvent.click(nameOf(FIRST));
    (document.activeElement as HTMLElement | null)?.blur();

    const heading = within(screen.getByTestId("host-header")).getByRole("heading");

    fireEvent.mouseDown(heading);
    fireEvent.click(heading);
    expect(screen.queryByTestId("capi-machine-deployment-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));
  });

  it("lead from their controls to the other views of the extension, each to its page with the one parameter that it sets: the details of the Cluster, those of a MachineSet of the rollout, the node of the KubeadmConfigTemplate in the tree, and the Machines of the object and of each MachineSet (P9, P10, P11, P12)", async () => {
    await opened({ states: ["rolling-out"], details: `${ROLLING}/${ROLLED}` });

    const press = (element: HTMLElement) => {
      host.navigateExtension.mockClear();
      fireEvent.click(within(element).getByRole("button"));
      return host.navigateExtension.mock.calls;
    };
    const cluster = [["clusters", { details: `${ROLLING}/${ROLLING}` }]];

    expect(press(screen.getByTestId("capi-details-owners"))).toEqual(cluster);
    expect(press(screen.getByTestId("capi-machine-deployment-place-cluster"))).toEqual(cluster);

    const sets = screen.getAllByTestId("capi-machine-deployment-set-name");

    expect(sets.map((set) => set.textContent).sort()).toEqual([`${ROLLED}-k525t`, `${ROLLED}-xkg62`]);
    for (const set of sets) {
      expect(press(set)).toEqual([["machine-sets", { details: `${ROLLING}/${set.textContent}` }]]);
    }
    expect(press(screen.getByTestId("capi-machine-deployment-section-machines"))).toEqual([
      ["machines", { owner: `cluster.x-k8s.io/MachineDeployment/${ROLLING}/${ROLLED}` }],
    ]);

    // The count of each row, under the name of its MachineSet.
    const counts = screen.getAllByTestId("capi-machine-deployment-set-machine-counts");

    expect(counts).toHaveLength(sets.length);
    for (const [row, count] of counts.entries()) {
      expect(press(count)).toEqual([
        ["machines", { owner: `cluster.x-k8s.io/MachineSet/${ROLLING}/${sets[row].textContent}` }],
      ]);
    }
    expect(press(screen.getByTestId("capi-machine-deployment-bootstrap-reference"))).toEqual([
      [
        "cluster-tree",
        {
          cluster: `${ROLLING}/${ROLLING}`,
          details: `bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/${ROLLING}-md-0-zq7j4`,
        },
      ],
    ]);
    // None of them closes the details, or opens those of the host.
    expect(title()).toBe(`MachineDeployment: ${ROLLED}`);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("link the infrastructure template to the details of the host when the page read it, and show it as text with why when its namespace, which was read, does not hold it, with no store of the KubeadmConfigTemplates (P12; SPEC-0004, P18)", async () => {
    const built = host.builtStores.length;
    const { stores } = await opened({ states: ["rolling-out"], details: `${ROLLING}/${ROLLED}` });
    const reference = () => screen.getByTestId("capi-machine-deployment-infrastructure-reference");

    expect(reference().querySelector("a")?.textContent).toContain(`${ROLLING}-md-0-hcxz5`);
    expect(kindsOf(adaptersOf(lastLayout()))).not.toContain("KubeadmConfigTemplate");
    // The namespace is one that the page reads: the details read it from the page, with no store of their own but that
    // of the events of the MachineDeployment, which no page reads (SPEC-0017, P2).
    expect(
      withoutProvidersRead(host.builtStores.slice(built) as { api: { kind: string } }[]).map(({ api }) => api.kind),
    ).toEqual(["Event"]);

    act(() => stores.devMachineTemplates.set([]));

    expect(reference().querySelector("a")).toBeNull();
    expect(reference().textContent).toContain(`${ROLLING}-md-0-hcxz5`);
    expect(screen.getByTestId("capi-machine-deployment-section-template").textContent).toContain(
      "No such object is in the namespace of the Cluster.",
    );
  });

  it("say that a value that is not <namespace>/<name> names no MachineDeployment, and that one not found in a namespace read is not there", async () => {
    const { param } = await opened({ details: "no-slash" });

    expect(title()).toBe("MachineDeployment");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no MachineDeployment: the value of details is "no-slash", which is not <namespace>/<name>.',
    );

    act(() => param.set(`${HEALTHY}/gone`));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineDeployment ${HEALTHY}/gone is in the namespace ${HEALTHY}, which was read.`,
    );
  });

  it("show the spinner while the MachineDeployments of the namespace load, and say that they could not be read, and why, after a load that failed there", async () => {
    const stores = serving();

    hold(stores, ["rollout-states"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf(detailsParam(FIRST)));

    expect(
      within(screen.getByTestId("capi-machine-deployment-details")).getByTestId("capi-details-loading"),
    ).toBeDefined();
    expect(title()).toBe(`MachineDeployment: ${WORKERS}`);

    stores.machineDeployments &&
      (stores.machineDeployments.failures = [new Error("Failed to load", { cause: new Error("socket hang up") })]);
    await loadEvery([HEALTHY, ROLLOUTS]);

    expect(screen.queryByTestId("capi-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The MachineDeployments of the namespace ${HEALTHY} could not be readFailed to load: socket hang up`,
    );
  });

  it("keep what the details showed of a MachineDeployment that is not there any more, and say so", async () => {
    const { stores } = await opened({ details: FIRST });

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    act(() => stores.machineDeployments?.set([]));

    expect(screen.getByTestId("capi-details-gone").textContent).toMatch(/This MachineDeployment is not there any more/);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });

  it("end with the events of the MachineDeployment, under the line of its newest Warning, and keep them, still live, once it is not there any more (SPEC-0017, P1, P4, P6)", async () => {
    const { stores, param } = await opened();
    const uid = itemOf(WORKERS).getId();
    const eventOf = (name: string, type: string) => ({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name, namespace: HEALTHY, uid: `uid-of-${name}` },
      involvedObject: { kind: "MachineDeployment", name: WORKERS, uid },
      type,
      reason: "Refused",
      message: name,
    });
    const messages = () => screen.getAllByTestId("capi-event-message").map((message) => message.textContent);
    const view = () => screen.getByTestId("capi-machine-deployment-details-view");

    host.cluster.set("/api/v1/events", { items: [eventOf("before", "Warning")], failures: [] });
    act(() => param.set(FIRST));
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);

    const [events] = (host.builtStores as { api: { apiBase: string }; items: unknown[] }[])
      .filter(({ api }) => api.apiBase === "/api/v1/events")
      .slice(-1);

    expect(uid).toBeTruthy();
    expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
    expect(messages()).toEqual(["before"]);

    act(() => stores.machineDeployments?.set([]));
    act(() => runInAction(() => events.items.push(eventOf("long after", "Normal"))));

    expect(view().children[1]).toBe(screen.getByTestId("capi-details-gone"));
    expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
    expect(messages()).toEqual(["before", "long after"]);
  });

  it("show a MachineDeployment that the page read whatever the filter by Cluster keeps of it", async () => {
    await opened({ details: `${ROLLOUTS}/${ON_DELETE}`, cluster: FILTER });

    expect(rowNames()).toEqual([WORKERS]);
    expect(title()).toBe(`MachineDeployment: ${ON_DELETE}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });

  it("show the error view of the host in the details alone when they throw, leave the list, and show the details of another MachineDeployment once it is opened", async () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    if (metadata === undefined) throw new Error("The stub of the metadata of the host draws nothing.");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation((props) => {
      if (props.object.getName() === WORKERS) throw new TypeError("the metadata failed");
      return metadata(props);
    });
    onTestFinished(() => {
      vi.mocked(console.error).mockRestore();
      Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });

    const { param } = await opened({ details: FIRST });
    const drawer = () => within(screen.getByTestId("capi-machine-deployment-details"));

    expect(drawer().getByText("TypeError: the metadata failed").className).toBe("ErrorBoundary");
    expect(rowNames()).toEqual(ORDER);

    act(() => param.set(`${ROLLOUTS}/${ON_DELETE}`));

    expect(drawer().queryByText("TypeError: the metadata failed")).toBeNull();
    expect(drawer().getByTestId("capi-machine-deployment-details-view")).toBeDefined();
  });

  it("take away the error view of what their view itself threw once another MachineDeployment is opened, the boundary of the drawer being keyed by the address", async () => {
    const { param } = await opened();
    const { machineDeployments } = MachineDeploymentPageSource.prototype;

    // The page takes its rows from its model, so its list does not see what the reads of the details throw.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(MachineDeploymentPageSource.prototype, "machineDeployments").mockImplementation(function (
      this: MachineDeploymentPageSource,
    ) {
      if (param.get() === FIRST) throw new TypeError("the reads failed");
      return machineDeployments.call(this);
    });
    onTestFinished(() => {
      vi.mocked(console.error).mockRestore();
      vi.mocked(MachineDeploymentPageSource.prototype.machineDeployments).mockRestore();
    });

    const drawer = () => screen.getByTestId("capi-machine-deployment-details");

    act(() => param.set(FIRST));
    expect(within(drawer()).getByText("TypeError: the reads failed").className).toBe("ErrorBoundary");
    expect(rowNames()).toEqual(ORDER);

    act(() => param.set(`${ROLLOUTS}/${ON_DELETE}`));
    expect(drawer().querySelector(".ErrorBoundary")).toBeNull();
    expect(within(drawer()).getByTestId("capi-details-health").textContent).toBe("Healthy");
  });
});

// The details of a MachineDeployment whose namespace the page does not read (SPEC-0009, P13): opened by their address,
// they read through stores of their own, as a view of one Cluster does (SPEC-0004, P31), and the state that said that the
// namespace is not selected is gone.
describe("the details of a MachineDeployment outside the namespaces of the filter (SPEC-0009, P13)", () => {
  interface OwnStore {
    readonly api: { kind: string };
    readonly loadAll: ReturnType<typeof vi.fn>;
    readonly subscribe: ReturnType<typeof vi.fn>;
    readonly items: HostObject[] & { replace(items: HostObject[]): void };
    // The reload of a watch of the store, which fails, and which works when the store tries it again.
    failReload(error: Error): void;
    recoverReload(): void;
  }

  const OUTSIDE = `${ROLLING}/${ROLLED}`;

  const settle = async () => {
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);
  };

  // The page with the namespace of `healthy` alone in the filter, and the cluster holding the objects of `rolling-out`
  // too, which the stores of a view of its own read, each kind through the API that the host registered for it, the
  // KubeadmConfigTemplates and the kinds that the view does not read among them.
  async function openedOutside(value: string) {
    const built = host.builtStores.length;
    const stores = serving([
      ...EVERY_DEFINITION,
      definition(
        "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io",
        "bootstrap.cluster.x-k8s.io",
        "KubeadmConfigTemplate",
        {
          "cluster.x-k8s.io/v1beta1": "v1beta1",
          "cluster.x-k8s.io/v1beta2": "v1beta2",
          "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
        },
      ),
    ]);
    const param = detailsParam(value);
    const objects = fixtureSet("rolling-out").map((object) => hostObject(object as unknown as Record<string, unknown>));

    for (const [name, api] of Object.entries(TREE_APIS)) if (name !== "devMachineTemplates") host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf(param));
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["DevMachineTemplate"]);
    await settle();
    return { stores, param, own: () => host.builtStores.slice(built) as unknown as OwnStore[] };
  }

  // The store of the context of the frame, which one of these cases may be the first to build, is never loaded.
  afterEach(() => {
    for (const store of host.builtStores as unknown as OwnStore[]) {
      if (store.loadAll.mock.calls.length > 0) OUTSIDE_STORES.add(store);
    }
  });

  const ownDeployments = (own: () => OwnStore[]) =>
    own().find((store) => store.api.kind === "MachineDeployment" && store.items.length > 0);

  it("read the MachineDeployment, its MachineSets, their Machines, its Cluster, the MachineHealthChecks and its infrastructure template through stores of their own, in its namespace alone, and show its sections as those of any, with no load of a store of the page", async () => {
    const { stores, own } = await openedOutside(OUTSIDE);
    const view = within(screen.getByTestId("capi-machine-deployment-details-view"));

    expect(title()).toBe(`MachineDeployment: ${ROLLED}`);
    // The state of the second pull request, which read nothing for one outside the filter, is gone.
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(view.getByTestId("capi-details-health").textContent).toBe("Degraded");
    expect(view.getAllByTestId("capi-machine-deployment-set")).toHaveLength(2);
    expect(view.getByTestId("capi-machine-deployment-machine-counts").textContent).toMatch(/^3 Machines: /);
    expect(view.getByTestId("capi-machine-deployment-infrastructure-reference").querySelector("a")).not.toBeNull();
    // The KubeadmConfigTemplate opens its node in the tree, never the details of the host, with no read of it (P12).
    expect(view.getByTestId("capi-machine-deployment-bootstrap-reference").querySelector("a")).toBeNull();
    expect(
      within(view.getByTestId("capi-machine-deployment-bootstrap-reference")).getByRole("button").textContent,
    ).toContain(`${ROLLING}-md-0-zq7j4`);

    // Stores of its own, built for the view, each loaded on the namespace of the object alone and then subscribed: that
    // of its events among them, which every drawer of one object has (SPEC-0017, P2).
    const kinds = [
      "MachineDeployment",
      "MachineSet",
      "Machine",
      "Cluster",
      "MachineHealthCheck",
      "DevMachineTemplate",
      "Event",
    ];
    const read = (withoutProvidersRead(own() as never) as unknown as OwnStore[]).filter(
      (store) => store.loadAll.mock.calls.length > 0,
    );

    // No other kind, whose APIs the host registered all the same.
    expect(read.map((store) => store.api.kind).sort()).toEqual([...kinds].sort());
    for (const store of read) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[ROLLING]]);
      expect(store.subscribe, store.api.kind).toHaveBeenCalledTimes(1);
    }
    // The page loads nothing for it: the stores of the layout are loaded on the namespaces of the filter alone.
    for (const store of Object.values(stores)) {
      for (const [options] of store?.loadAll.mock.calls ?? []) {
        expect((options as { namespaces?: string[] } | undefined)?.namespaces, store?.api.kind).toEqual([HEALTHY]);
      }
    }
    expect(rowNames()).toEqual([WORKERS]);
  });

  it("say when and why the MachineDeployments of its namespace could not be read again, which no notice of the page says, until the reload works (SPEC-0004, P25, P26)", async () => {
    const { own } = await openedOutside(OUTSIDE);
    const deployments = ownDeployments(own);
    const said = () => screen.queryAllByTestId("capi-details-read-failure").map((read) => read.textContent);

    expect(said()).toEqual([]);

    act(() => deployments?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(said()).toEqual([
      expect.stringMatching(/^The MachineDeployments could not be read again, at .*socket hang up$/),
    ]);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Degraded");
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();

    act(() => deployments?.recoverReload());

    expect(said()).toEqual([]);
  });

  it("keep what the details showed when that MachineDeployment is deleted, and say so, and say of an address that names none that its namespace, which was read, holds none", async () => {
    const { param, own } = await openedOutside(OUTSIDE);
    const link = () => screen.getByTestId("capi-machine-deployment-infrastructure-reference").querySelector("a");
    const shown = link()?.textContent;

    expect(shown).toContain(`${ROLLING}-md-0-hcxz5`);
    // The watch of the view takes its MachineDeployment away.
    act(() => ownDeployments(own)?.items.replace([]));
    await settle();

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachineDeployment is not there any more: what it showed is kept until the details close.",
    );
    // What it showed is kept as it was, the link of a template that the view no longer reads included.
    expect(link()?.textContent).toBe(shown);
    expect(screen.getAllByTestId("capi-machine-deployment-set")).toHaveLength(2);

    act(() => param.set(`${ROLLING}/no-such-deployment`));
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineDeployment ${ROLLING}/no-such-deployment is in the namespace ${ROLLING}, which was read.`,
    );
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
  });

  it("end their subscriptions, and let go of the read of the providers that they held beside the page, when they close", async () => {
    const { param, own } = await openedOutside(OUTSIDE);
    const signals = (withoutProvidersRead(own() as never) as unknown as OwnStore[]).flatMap((store) =>
      store.subscribe.mock.calls.map(
        ([options]) => (options as { abortController: AbortController }).abortController.signal,
      ),
    );

    // One for each of the six kinds, and that of the events (SPEC-0017, P2).
    expect(signals).toHaveLength(7);
    expect(signals.some((signal) => signal.aborted)).toBe(false);
    expect(heldProvidersRead()?.holders).toBe(2);

    act(() => param.clear());
    await settle();

    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(heldProvidersRead()?.holders).toBe(1);
  });
});

describe("the reads that the page publishes (SPEC-0009, P13; SPEC-0004, P16)", () => {
  it("are published while the page is mounted, with its MachineDeployments, the templates of a provider that they name and no member of another page, whatever the filter by Cluster, and withdrawn as it unmounts", async () => {
    expect(mountedPageSource()).toBeUndefined();
    await opened({ cluster: FILTER });

    const source = mountedPageSource() as MachineDeploymentPageSource;

    expect(source).toBeInstanceOf(MachineDeploymentPageSource);
    expect(source.reads.filter?.namespaces).toEqual([HEALTHY, ROLLOUTS]);
    expect(rowNames()).toEqual([WORKERS]);
    expect(
      source
        .machineDeployments()
        .items.map((deployment) => deployment.metadata.name)
        .sort(),
    ).toEqual([...ORDER].sort());
    expect(source.machineDeployments().key).toBe(source.kinds()[0].key);
    expect(source.kinds().map((kind) => kind.kind)).toEqual(["MachineDeployment", ...EVERY_KIND]);
    expect(
      source
        .clusters()
        .items.map((cluster) => cluster.metadata.name)
        .sort(),
    ).toEqual([HEALTHY, ROLLOUTS]);
    expect([...source.providerObjects().keys()]).toEqual(["infrastructure.cluster.x-k8s.io/DevMachineTemplate"]);
    // The indexes of the list, built once for the list and for the details.
    expect(source.index()).toBe(source.index());
    // The views of one Machine, of one MachinePool, of one MachineSet and of one KubeadmControlPlane take the reads of
    // a page by their members `machines`, `machinePools`, `machineSets` and `controlPlanes`, which these have not.
    expect("machines" in source).toBe(false);
    expect("machinePools" in source).toBe(false);
    expect("machineSets" in source).toBe(false);
    expect("controlPlanes" in source).toBe(false);

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });
});

describe("the filter by Cluster (SPEC-0009, P5, P15)", () => {
  it("shows no chip without the parameter, and every MachineDeployment that the page read", async () => {
    await opened();

    expect(chip()).toBeNull();
    expect(rowNames()).toEqual(ORDER);
    expect(headerText()).toMatch(/^Machine Deployments4 items/);
  });

  it("shows the MachineDeployments of the Cluster of the parameter alone, counted in the header, under a chip that names the Cluster, a button after the namespace filter of the host", async () => {
    await opened({ cluster: FILTER });

    const button = chip() as HTMLButtonElement;
    const header = screen.getByTestId("host-header");

    expect(rowNames()).toEqual([WORKERS]);
    expect(headerText()).toContain("1 item");
    expect(headerText()).not.toContain("items");
    expect(button.tagName).toBe("BUTTON");
    expect(button.type).toBe("button");
    expect(button.textContent).toBe(`Cluster ${HEALTHY}`);
    expect(button.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${HEALTHY}`);
    expect(
      within(header).getByTestId("host-list-namespace-filter").compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps the stores of every MachineDeployment that the page read while the filter keeps none of them, so that a change of the filter mounts, and subscribes, nothing again (SPEC-0004, P19)", async () => {
    const { cluster } = await opened({ cluster: `${HEALTHY}/another` });
    const mounts = host.layoutMounts;

    expect(rowNames()).toEqual([]);
    expect(kindsOf(lastLayout().dependentStores)).toEqual(EVERY_KIND);

    act(() => cluster.clear());
    expect(rowNames()).toEqual(ORDER);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("keeps out the MachineDeployments of a Cluster of that name in another namespace: the address is the namespace and the name", async () => {
    await opened({ cluster: `${ROLLOUTS}/${HEALTHY}` });

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-machine-deployments-empty").textContent).toBe(
      `No MachineDeployments of ${HEALTHY} in ${ROLLOUTS}`,
    );
  });

  it("removes the chip on a click, which clears the parameter, once, and nothing else: every MachineDeployment is a row again", async () => {
    const { cluster, param } = await opened({ cluster: FILTER });

    fireEvent.click(chip() as HTMLButtonElement);

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(cluster.set).not.toHaveBeenCalled();
    expect(param.set).not.toHaveBeenCalled();
    expect(param.clear).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
    expect(rowNames()).toEqual(ORDER);
  });

  // jsdom runs no default of a key, so the case checks that the keys reach the chip untouched, with no handler of the
  // page that removes it a second time, and makes the press of the browser itself, as the case of the Machines does.
  it.each([
    ["Enter", { key: "Enter", code: "Enter" }],
    ["Space", { key: " ", code: "Space" }],
  ])(
    "removes the chip on the press that %s makes of a button, and gives the focus that the chip held to the search of the layout",
    async (_name, key) => {
      const { cluster } = await opened({ cluster: FILTER });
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

  it("leaves the focus where it is when the chip that a click removes did not hold it", async () => {
    await opened({ cluster: FILTER });
    nameOf(FIRST).focus();

    fireEvent.click(chip() as HTMLButtonElement);

    expect(chip()).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));
  });

  it("follows the parameter as the host changes it, an address of the frame that Back and a view that opens the page write", async () => {
    const { cluster } = await opened({ cluster: FILTER });

    act(() => cluster.set(`${ROLLOUTS}/${ROLLOUTS}`));
    expect(rowNames()).toEqual(ORDER.slice(1));
    expect(chip()?.textContent).toBe(`Cluster ${ROLLOUTS}`);

    act(() => cluster.clear());
    expect(chip()).toBeNull();
    expect(rowNames()).toEqual(ORDER);
  });

  it("says that a value that is not <namespace>/<name> names no Cluster, as written, under a chip that holds it, and shows no row", async () => {
    await opened({ cluster: "no-slash" });

    expect(rowNames()).toEqual([]);
    expect(chip()?.textContent).toBe("Cluster no-slash");
    expect(chip()?.getAttribute("aria-label")).toBe("Remove the filter by Cluster no-slash");
    expect(screen.getByTestId("capi-machine-deployments-filter-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
  });

  it("says that a Cluster has no MachineDeployments in its namespace, which was read, and that the page did not read a namespace that the filter of the host does not select, never then that the Cluster has none (P15)", async () => {
    const { cluster } = await opened({ cluster: `${HEALTHY}/another` });

    expect(screen.getByTestId("capi-machine-deployments-empty").textContent).toBe(
      `No MachineDeployments of another in ${HEALTHY}`,
    );

    act(() => cluster.set("freelens-capi-paused/freelens-capi-paused"));
    expect(screen.queryByTestId("capi-machine-deployments-empty")).toBeNull();
    expect(chip()?.textContent).toBe("Cluster freelens-capi-paused");
    expect(screen.getByTestId("capi-machine-deployments-filter-outside").textContent).toBe(
      "The namespace freelens-capi-paused of the Cluster freelens-capi-paused is not selected in the namespace filter, so the page has not read its MachineDeployments.",
    );
  });

  it("shows the spinner while the MachineDeployments of the namespace of the Cluster are still to load, and says none of the words", async () => {
    const stores = serving();

    hold(stores, ["healthy", "rollout-states"]);
    select([HEALTHY]);
    render(pageOf(detailsParam(), detailsParam(`${ROLLOUTS}/${ROLLOUTS}`)));
    await loadEvery([HEALTHY]);
    // The filter of the host selects the namespace of the Cluster, which no load has reached yet.
    act(() => select([HEALTHY, ROLLOUTS]));

    expect(
      within(screen.getByTestId("capi-machine-deployments-filter-pending")).getByTestId("host-cell-spinner"),
    ).toBeDefined();
    for (const words of ["empty", "filter-outside", "filter-held"]) {
      expect(screen.queryByTestId(`capi-machine-deployments-${words}`)).toBeNull();
    }

    await loadEvery([HEALTHY, ROLLOUTS]);
    expect(rowNames()).toEqual(ORDER.slice(1));
  });

  it("says that the MachineDeployments of the namespace of the Cluster are held back after a read that failed there, under the notice of the read, and never that the Cluster has none", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf(detailsParam(), detailsParam(`${ROLLOUTS}/${ROLLOUTS}`)));
    stores.machineDeployments && (stores.machineDeployments.failures = [refusal("machinedeployments", ROLLOUTS)]);
    await loadEvery([HEALTHY, ROLLOUTS]);

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(
      /The MachineDeployments could not all be read/,
    );
    expect(screen.queryByTestId("capi-machine-deployments-empty")).toBeNull();
    expect(screen.getByTestId("capi-machine-deployments-filter-held").textContent).toBe(
      `The MachineDeployments of the namespace ${ROLLOUTS} could not be read, and are held back until a load of them ends well.`,
    );
  });

  it("keeps the notice of a read that left no MachineDeployment at all in the place of the rows, whatever the filter", async () => {
    const stores = serving();

    select([HEALTHY]);
    render(pageOf(detailsParam(), detailsParam(FILTER)));
    stores.machineDeployments && (stores.machineDeployments.failures = [refusal("machinedeployments", HEALTHY)]);
    await loadEvery([HEALTHY]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.queryByTestId("capi-machine-deployments-filter-held")).toBeNull();
    expect(chip()).not.toBeNull();
  });
});

describe("the states of the page (SPEC-0004, P20, P25, P26, P34; SPEC-0009, The states that are not the happy one)", () => {
  it("say, under the title alone, that the host is checking, that Cluster API is not installed, or that it serves MachineDeployments at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-machine-deployments-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Machine Deployments");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    runInAction(() => {
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-deployments-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no MachineDeployment at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [
        definition("machinedeployments.cluster.x-k8s.io", "cluster.x-k8s.io", "MachineDeployment"),
      ];
    });
    host.registerApi({
      ...APIS.machineDeployments,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/machinedeployments",
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-deployments-older").textContent).toBe(
      "This cluster serves MachineDeployments at v1beta1 alone, which this extension does not read: it reads cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("follows when the host registers the API of MachineDeployments after the page rendered", () => {
    runInAction(() => {
      host.crdStore.items = EVERY_DEFINITION;
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-deployments-checking")).toBeDefined();

    act(() => {
      serve();
    });

    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("start a new list, with the rows that it reads anew, when the host replaces the store of the MachineDeployments under the same base (SPEC-0004, P19)", async () => {
    const { stores } = await opened();
    const replacing = new FakeStore(APIS.machineDeployments);

    expect(rowNames()).toEqual(ORDER);

    // The host registers the APIs of the definitions again, each with a new store, as when its store of definitions
    // fails: the page of the Clusters has the same case for a store of the context.
    replacing.set((stores.machineDeployments?.items ?? []).filter((item) => item.getName() === WORKERS));
    act(() => host.registerApi({ ...APIS.machineDeployments }, replacing));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery([HEALTHY, ROLLOUTS]);
    expect(rowNames()).toEqual([WORKERS]);
  });

  it("say Empty with the words of the spec once the list is ready with no row, the spinner of the host before, and give the host no words of the page while a MachineDeployment is a row", async () => {
    const stores = serving();

    select([HEALTHY]);
    render(pageOf());
    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(lastLayout().tableProps.noItems).toBeUndefined();
    expect(headerText()).not.toMatch(/\d+ items?/);

    await loadEvery([HEALTHY]);

    expect(screen.getByTestId("capi-machine-deployments-empty").textContent).toBe(
      "No MachineDeployments in the selected namespaces",
    );
    expect(headerText()).toContain("0 items");
    cleanup();

    // With a row the page gives the host no words for an empty list: a search that matches no row shows those of the
    // host.
    hold(stores, ["healthy"]);
    render(pageOf());
    await loadEvery([HEALTHY]);
    expect(rowNames()).toEqual([WORKERS]);
    expect(lastLayout().tableProps.noItems).toBeUndefined();
  });

  it("say Restricted once in the place of the rows, with the permission on machinedeployments, and not counted in the header", async () => {
    const stores = serving();

    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    stores.machineDeployments &&
      (stores.machineDeployments.failures = [
        refusal("machinedeployments", HEALTHY),
        refusal("machinedeployments", ROLLOUTS),
      ]);
    await loadEvery([HEALTHY, ROLLOUTS], ["MachineDeployment"]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /You may not list the MachineDeployments of the namespaces that the filter selects/,
    );
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /get, list and watch on machinedeployments of cluster.x-k8s.io/,
    );
    expect(
      within(screen.getByTestId("host-header")).getByTestId("capi-machine-deployments-not-counted").textContent,
    ).toBe("not counted");
  });

  it("say Partial over the list when rows remain, and Failed in the place of the rows, with the error of the client of the host, when every namespace failed", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    stores.machineDeployments && (stores.machineDeployments.failures = [refusal("machinedeployments", ROLLOUTS)]);
    await loadEvery([HEALTHY, ROLLOUTS]);

    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(
      /The MachineDeployments could not all be read/,
    );
    expect(rowNames()).toEqual([WORKERS]);
    cleanup();

    const again = serving();

    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    again.machineDeployments &&
      (again.machineDeployments.failures = [
        refusal("machinedeployments", HEALTHY),
        new Error("Failed to load: timeout"),
      ]);
    await loadEvery([HEALTHY, ROLLOUTS], ["MachineDeployment"]);

    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(
      /The MachineDeployments could not be read/,
    );
    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/timeout/);
  });

  it("keep the rows of a refresh that failed, the reload after a 410, and say over them when and why until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened();

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() =>
      stores.machineDeployments?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })),
    );

    expect(rowNames()).toEqual(ORDER);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(
      /The MachineDeployments could not be read again, at/,
    );
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/socket hang up/);

    act(() => stores.machineDeployments?.recoverReload());

    expect(rowNames()).toEqual(ORDER);
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();
  });

  it("say over the list, with rows and without, that the host reads it once and does not follow it (P34)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, "default"], true);
    runInAction(() => {
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery([HEALTHY, "default"]);

    // The read of the providers, read over the whole cluster by the same identity, is not followed either: one notice
    // says both (SPEC-0006, P20).
    expect(screen.getByTestId("capi-notice-list-not-followed").textContent).toMatch(
      /This list and the controllers of the providers were read once, at 2026-01-01T00:00:00.000Z, over the whole cluster, and are not followed/,
    );
    expect(rowNames()).toEqual([WORKERS]);

    act(() => stores.machineDeployments?.set([]));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-notice-list-not-followed")).toBeDefined();
  });

  it("say over the list which kinds the page read once and does not follow, past the budget of its watches (SPEC-0004, P19, P34)", async () => {
    const stores = serving();
    const filter = [HEALTHY, ...Array.from({ length: 49 }, (_, index) => `more-${index + 1}`)];

    hold(stores, ["healthy"]);
    select(filter);
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery(filter);
    await loadEvery(filter, ["DevMachineTemplate"]);

    expect(rowNames()).toEqual([WORKERS]);
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toMatch(
      /^The MachineHealthChecks and the DevMachineTemplate objects were read once, at \S+, and are not followed.*6 kinds in 50 namespaces.*Select 33 namespaces or fewer/,
    );
  });

  it("read the context of the frame from the one store that the frame builds for it, also when the page mounts twice, and never load, register or subscribe it (P34)", () => {
    serving();
    render(<StrictMode>{pageOf()}</StrictMode>);
    cleanup();
    render(pageOf());

    // The stores of the read of the providers, which the page holds, are the read's own (SPEC-0006, P20), those of the
    // events are of the details that the cases before this one opened (SPEC-0017, P2), and those of the details outside
    // the filter, which the cases of P13 above opened, are of those details. A test file is one frame: every case above
    // and below shares this one store.
    const frameStores = (
      withoutProvidersRead(host.builtStores) as {
        api: { kind?: string };
        loadAll: ReturnType<typeof vi.fn>;
        subscribe: ReturnType<typeof vi.fn>;
      }[]
    ).filter((store) => store.api.kind !== "Event" && !OUTSIDE_STORES.has(store));

    expect(frameStores.map(({ api }) => api.kind)).toEqual(["Cluster"]);
    expect(frameStores[0].loadAll).not.toHaveBeenCalled();
    expect(frameStores[0].subscribe).not.toHaveBeenCalled();
    expect(host.registerStore).not.toHaveBeenCalled();
  });
});

describe("a kind of the context that the user may not list (SPEC-0004, P25; SPEC-0009, The states that are not the happy one, Restricted)", () => {
  // The page with a kind of the set of `rolling-out` refused.
  async function refused(kind: keyof typeof STORES, resource: string, group?: string) {
    const stores = serving();

    hold(stores, ["rolling-out"]);
    select([ROLLING]);
    render(pageOf());
    await loadEvery([ROLLING], ["MachineDeployment"]);

    const store = stores[STORES[kind]];

    if (store === undefined) throw new Error(`No store of ${kind}`);
    store.failures = [refusal(resource, ROLLING, group)];
    await loadEvery([ROLLING], EVERY_KIND);
    return stores;
  }

  const LEFT_OUT = "Until they can be read, the MachineDeployments of those namespaces are evaluated without them";

  it.each([
    [
      "Cluster",
      "clusters",
      "their pause is not read, the Cluster column is text, and who sets their replicas reads Not read where it needs the topology.",
    ],
    [
      "MachineSet",
      "machinesets",
      "their activities read Unknown where their Machines count, never Idle, since their Machines are found through their MachineSets.",
    ],
    ["Machine", "machines", "their activities read Unknown where their Machines count, never Idle."],
    [
      "MachineHealthCheck",
      "machinehealthchecks",
      "the threshold of their Machines is the default of the project, 10 minutes.",
    ],
  ] as const)(
    "says over the list what the rows leave out without the %ss, with the answer of the cluster and the permission, and keeps the rows",
    async (kind, resource, words) => {
      await refused(kind, resource);

      expect(
        [...screen.getByTestId(`capi-notice-kind-${kind}`).querySelectorAll("p")].map((line) => line.textContent),
      ).toEqual([
        `${resource}.cluster.x-k8s.io is forbidden: cannot list resource "${resource}" in the namespace "${ROLLING}"`,
        `Reading them takes get, list and watch on ${resource} of cluster.x-k8s.io, in those namespaces or over the whole cluster.`,
        `${LEFT_OUT}, which the status model notes: ${words}`,
      ]);
      expect(rowNames()).toEqual([ROLLED]);
      expect(textOf(ROLLED, "replicas")).toBe("2/2");
      expect(cellOf(ROLLED, "health").dataset.word).toBe("Degraded");
    },
  );

  it("shows the Cluster as text and who sets the replicas as Not read., each with why, without the Clusters", async () => {
    const why = "The Clusters of this namespace could not be read, and are held back until a load of them ends well.";

    await refused("Cluster", "clusters");

    expect(within(rowOf(ROLLED)).queryByTestId("capi-machine-deployment-cluster-link")).toBeNull();
    expect(textOf(ROLLED, "cluster")).toBe(ROLLING);
    expect(tooltipOf(ROLLED, "cluster").textContent).toBe(why);
    expect(tooltipOf(ROLLED, "replicas").children[0].children[0].textContent).toBe(
      `Desired: 2 Machines, Not read.${why}`,
    );
  });

  it.each([
    ["MachineSet", "machinesets"],
    ["Machine", "machines"],
  ] as const)(
    "reads Unknown in the Activity of a MachineDeployment at rest, never Idle, without the %ss",
    async (kind, resource) => {
      const stores = serving();
      const store = stores[STORES[kind]];

      hold(stores, ["healthy"]);
      select([HEALTHY]);
      render(pageOf());
      if (store !== undefined) store.failures = [refusal(resource, HEALTHY)];
      await loadEvery([HEALTHY]);

      expect(activitiesOf(WORKERS)).toEqual(["Unknown"]);
      expect(cellOf(WORKERS, "health").dataset.word).toBe("Healthy");
    },
  );

  it("says the permission alone for the infrastructure templates, which no cell shows, and changes no row", async () => {
    await refused("DevMachineTemplate", "devmachinetemplates", "infrastructure.cluster.x-k8s.io");

    const notice = screen.getByTestId("capi-notice-kind-DevMachineTemplate");

    expect(notice.textContent).toMatch(/The DevMachineTemplate objects could not all be read/);
    expect([...notice.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      `devmachinetemplates.infrastructure.cluster.x-k8s.io is forbidden: cannot list resource "devmachinetemplates" in the namespace "${ROLLING}"`,
      "Reading them takes get, list and watch on devmachinetemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
    expect(activitiesOf(ROLLED)).toEqual(["Provisioning", "Rolling out", "Scaling down"]);
  });

  it("reads no store of the infrastructure templates, and says nothing of them, while their definition is refused, by its list and by its name (SPEC-0004, P3)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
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
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);

    expect(host.crdGet.mock.calls).toEqual([["devmachinetemplates.infrastructure.cluster.x-k8s.io"]]);
    expect(kindsOf(lastLayout().dependentStores)).toEqual(CONTEXT_KINDS);
    expect(stores.devMachineTemplates.loadAll).not.toHaveBeenCalled();
    expect(screen.queryByTestId("capi-notice-kind-DevMachineTemplate")).toBeNull();
    expect(activitiesOf(WORKERS)).toEqual(["Idle"]);
  });
});

describe("the read of the providers on the page (SPEC-0006, P20)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";
  const KNOWN = ["capi-system", "default", HEALTHY];

  // The Deployment of the controller of `cluster-api`, not available.
  const CONTROLLER = {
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
      conditions: [
        {
          type: "Available",
          status: "False",
          reason: "MinimumReplicasUnavailable",
          lastTransitionTime: "2025-12-31T23:30:00Z",
        },
      ],
    },
  };

  // The page on a frame that knows three namespaces, reads them over the whole cluster in one request, and has its
  // filter on that of `healthy`, with the details of its MachineDeployment open.
  async function withProviders(failures: { namespace: string; error: unknown }[] = []) {
    const stores = serving();

    hold(stores, ["healthy"]);
    runInAction(() => {
      host.context.contextNamespaces = [HEALTHY];
      host.context.allNamespaces = KNOWN;
      host.context.hasSelectedAll = false;
      host.context.isLoadingAll = (namespaces: string[]) => KNOWN.every((namespace) => namespaces.includes(namespace));
      host.context.isGlobalWatchEnabled = () => true;
    });
    host.cluster.set(DEPLOYMENTS, { items: [CONTROLLER], failures });
    render(pageOf(detailsParam(FIRST)));
    await loadEvery([HEALTHY]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
  }

  it("is held by the page alone while it is mounted, its details open over it, and let go as it unmounts", async () => {
    await withProviders();

    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(heldProvidersRead()?.holders).toBe(1);
    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });

  it("marks a row stale for a controller of cluster-api that is not available, with the provider, the reason and the time in the tooltip, and in the details", async () => {
    const cause = "Controller not available, cluster-api: MinimumReplicasUnavailable";

    await withProviders();

    expect(textOf(WORKERS, "stale")).toBe("stale");
    expect(tooltipOf(WORKERS, "condition").textContent).toBe(`HealthyStale: ${cause}, since 2025-12-31T23:30:00Z`);
    expect(screen.getByTestId("capi-details-stale").textContent).toContain(cause);
  });

  it("draws every row, with no mark and no notice over the list, when the read is refused, which the details say with the permission", async () => {
    const error = () =>
      new Error(`Failed to load ${DEPLOYMENTS}`, {
        cause: { kind: "Status", code: 403, message: "deployments.apps is forbidden", reason: "Forbidden" },
      });

    await withProviders([
      { namespace: "", error: error() },
      { namespace: HEALTHY, error: error() },
    ]);

    expect(rowNames()).toEqual([WORKERS]);
    expect(cellOf(WORKERS, "health").dataset.word).toBe("Healthy");
    expect(within(rowOf(WORKERS)).queryByTestId("capi-machine-deployment-stale")).toBeNull();
    expect(
      screen.queryAllByRole("status").filter((notice) => notice.dataset.testid?.startsWith("capi-notice-")),
    ).toEqual([]);
    expect(screen.getAllByTestId("capi-details-providers-held").map((line) => line.textContent)).toEqual([
      "The Deployments of the providers could not be read.deployments.apps is forbiddenReading them takes list and watch on deployments of apps.",
    ]);
  });
});

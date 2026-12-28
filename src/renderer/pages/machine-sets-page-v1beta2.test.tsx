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
import { COLUMNS, MachineSetPageSource, MachineSetsPage, TABLE_ID } from "./machine-sets-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0009, "Tests", "Unit", `machine-sets-page-v1beta2.test.tsx`: the props that the layout of the host
// gets, the reads through the adapters of the page, the dependent stores with the templates of a provider that the
// MachineSets name and no KubeadmConfigTemplate (P12), the rows of the fixtures in the default order of P6, their cells
// with their tooltips (P3, P4, P8), the links to the Cluster and to the MachineDeployment (P11), the four cases of
// SPEC-0004, P20 for the kind MachineSet, the states that are not the happy one, each kind refused with what the rows
// leave out, the kinds that are read once past the budget of the watches of the page (SPEC-0004, P19), the spinner in
// the place of what a read that is pending would say, the time that a result of the status model names, the read of the
// providers, the filter by Cluster with its chip and its words (P5, P15), the details that the name opens, over the
// reads of the page or over stores of their own for a MachineSet outside the namespaces of the filter (P13), with their
// links (P11, P12), their states, their focus (SPEC-0004, P6, P13, P15) and the events that they end with (SPEC-0017,
// P1), and the reads that the page publishes. They follow those of the page of the MachineDeployments, whose list is
// the same component (`replica-list.tsx`), so that each page proves what it gives that component. The values of the
// cells have their cases in `machine-set-cells.test.ts` and in `replica-cells.test.ts`, on every set of the fixtures.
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
// The Cluster of the set `machine-without-node`, and its namespace.
const WITHOUT_NODE = "freelens-capi-without-node";

// The MachineSets of the sets that the cases open, and the MachineDeployments that control them.
const WORKERS = `${HEALTHY}-md-0-m9x7h-m5gtb`;
const ON_DELETE = `${ROLLOUTS}-on-delete`;
const ON_DELETE_NEW = `${ON_DELETE}-9tgkt`;
const ON_DELETE_OLD = `${ON_DELETE}-wrd8d`;
const ROLLOUT_PAUSED = `${ROLLOUTS}-paused-jvgt4`;
const PERCENTAGES = `${ROLLOUTS}-percentages-6zn7d`;
const ROLLED = `${ROLLING}-md-0-t96dp`;
const ROLLED_NEW = `${ROLLED}-k525t`;
const ROLLED_OLD = `${ROLLED}-xkg62`;
const PROVISIONED = `${PROVISIONING}-md-0-5cs96-hbvpm`;
const ALONE = `${WITHOUT_NODE}-without-node`;
const NO_STATUS = "freelens-capi-no-status-set";

// Those of `healthy` and of `rollout-states`, in the default order of P6: the Cluster, the MachineDeployment, the
// revision, the highest first, then the name.
const ORDER = [WORKERS, ON_DELETE_NEW, ON_DELETE_OLD, ROLLOUT_PAUSED, PERCENTAGES];
const FIRST = `${HEALTHY}/${WORKERS}`;
const FILTER = `${HEALTHY}/${HEALTHY}`;

const EVERY_DEFINITION = [
  ...DEFINITIONS,
  definition("machinesets.cluster.x-k8s.io", "cluster.x-k8s.io", "MachineSet"),
  DEV_CLUSTERS,
  ...DEV_DEFINITIONS,
];

// The kinds that the page reads beside its rows, in the order of its stores: those of the context of the model, then
// the infrastructure template that the MachineSets of the fixtures name.
const CONTEXT_KINDS = ["Cluster", "MachineDeployment", "Machine", "MachineHealthCheck"];
const EVERY_KIND = [...CONTEXT_KINDS, "DevMachineTemplate"];
// Those of them that the model of a MachineSet takes, for which the marks of a row wait.
const MODEL_KINDS = CONTEXT_KINDS.filter((kind) => kind !== "MachineDeployment");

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
    <MachineSetsPage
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

// The namespaces that the frame knows, and those of them that the filter selects, with what the host answers from them.
function selectAmong(known: string[], namespaces: string[]) {
  runInAction(() => {
    host.context.allNamespaces = known;
    host.context.contextNamespaces = namespaces;
    host.context.hasSelectedAll = false;
    host.context.isLoadingAll = (asked) => known.length > 1 && known.every((namespace) => asked.includes(namespace));
  });
}

// Namespaces that a filter selects beside those that hold the objects of a case, and that hold none.
const more = (count: number) => Array.from({ length: count }, (_, index) => `more-${index + 1}`);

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
  MachineDeployment: "machineDeployments",
  MachineSet: "machineSets",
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

// The page with the MachineSets of the states read, those of `healthy` and of `rollout-states` when the case
// names none, every store loaded, that of the infrastructure templates after the MachineSets that name its kind.
async function opened({ states = ["healthy", "rollout-states"], change, details = "", cluster }: Opening = {}) {
  const namespaces = [
    ...new Set(
      states.flatMap((state) =>
        ofKind<KubeObject>(fixtureSet(state), "MachineSet").map((set) => set.metadata.namespace ?? ""),
      ),
    ),
  ];
  const stores = serving();
  const param = detailsParam(details);
  const filter = detailsParam(cluster ?? "");

  hold(stores, states, change);
  select(namespaces);
  render(pageOf(param, cluster === undefined ? undefined : filter));
  await loadEvery(namespaces);
  // The kinds of a provider join the stores of the layout once the MachineSets are read: their first load.
  await loadEvery(namespaces, ["DevMachineTemplate"]);
  return { stores, param, cluster: filter, namespaces };
}

function chip(): HTMLButtonElement | null {
  return screen.queryByTestId("capi-machine-sets-cluster-chip") as HTMLButtonElement | null;
}

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-machine-set-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-machine-set-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

// A cell of a row, by its test id, and its tooltip.
const cellOf = (name: string, cell: string) => within(rowOf(name)).getByTestId(`capi-machine-set-${cell}`);
const textOf = (name: string, cell: string) => cellOf(name, cell).textContent;
const tooltipOf = (name: string, cell: string) => cellOf(name, `${cell}-tooltip`);
// The lines of a tooltip that holds one block for each.
const linesOf = (name: string, cell: string) =>
  [...tooltipOf(name, cell).children[0].children].map((line) => line.textContent);

// The words of the activities of a row.
const activitiesOf = (name: string) =>
  within(rowOf(name))
    .getAllByTestId("capi-machine-set-activity")
    .map((mark) => mark.dataset.word);

// The object of a row, as the layout holds it.
function itemOf(name: string): HostObject {
  const found = lastLayout().items.find((item) => item.getName() === name);

  if (found === undefined) throw new Error(`No item ${name}`);
  return found;
}

function nameOf(address: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-machine-set]")].find(
    (button) => button.dataset.capiMachineSet === address,
  );

  if (found === undefined) throw new Error(`No name ${address}`);
  return found;
}

// The names of the two templates that a MachineSet of the set `rolling-out` names.
function templateOf(name: string): { readonly bootstrap: string; readonly infrastructure: string } {
  const set = ofKind<
    KubeObject & {
      spec: {
        template: { spec: { bootstrap: { configRef: { name: string } }; infrastructureRef: { name: string } } };
      };
    }
  >(fixtureSet("rolling-out"), "MachineSet").find((each) => each.metadata.name === name);

  if (set === undefined) throw new Error(`No MachineSet ${name}`);

  const { bootstrap, infrastructureRef } = set.spec.template.spec;

  return { bootstrap: bootstrap.configRef.name, infrastructure: infrastructureRef.name };
}

function title(): string | null {
  return within(screen.getByTestId("capi-machine-set-details")).getByTestId("host-drawer-title").textContent;
}

const headerText = () => screen.getByTestId("host-header").textContent;

// The stores that the details of a MachineSet outside the filter built for themselves and loaded, in every case of this
// file: the stub keeps the stores of a frame, and a file is one frame.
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
    expect(props.tableId).toBe("clusterApiMachineSetsTable");
    expect(props.renderHeaderTitle).toBe("Machine Sets");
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

  it("gets a title for each column in a flat badge of the host, the eleven columns of the spec in their order, each with a callback that sorts it (SPEC-0004, P7)", async () => {
    const titles = [
      "Name",
      "Namespace",
      "Cluster",
      "MachineDeployment",
      "Revision",
      "Replicas",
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
      "machine-deployment",
      "revision",
      "replicas",
      "version",
      "activity",
      "condition",
      "status",
      "age",
    ]);
    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((title) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-machine-sets-head", children: title },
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

  it("gets as its stores the adapters of the MachineSets, of the Clusters, of the MachineDeployments, of the Machines, of the MachineHealthChecks and of the infrastructure templates that the MachineSets read name, each store once, no KubeadmConfigTemplate among them, and loads nothing itself (The reads, P12)", async () => {
    // The definition of the KubeadmConfigTemplates, with the labels of the release, so that the kind resolves and has a
    // store: every MachineSet of the two sets names one, and the page reads it all the same for none of them.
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

    // No kind of a provider before a MachineSet is read: the MachineSets name them.
    expect(lastLayout().store.api.kind).toBe("MachineSet");
    expect(kindsOf(lastLayout().dependentStores)).toEqual(CONTEXT_KINDS);

    const mounts = host.layoutMounts;

    await loadEvery([HEALTHY, ROLLOUTS], ["MachineSet"]);
    expect(kindsOf(lastLayout().dependentStores)).toEqual(EVERY_KIND);
    // One new mount, in which the host subscribes the store that joins (SPEC-0004, P19).
    expect(host.layoutMounts).toBe(mounts + 1);

    await loadEvery([HEALTHY, ROLLOUTS]);
    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["MachineSet", ...EVERY_KIND]);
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

  it("searches the fields that getSearchFields() of the host gives and the words that the columns show, the MachineDeployment or Stand-alone and Current or Old among them (P6)", async () => {
    await opened({ states: ["rollout-states", "machine-without-node"] });

    const { searchFilters } = lastLayout();
    const [fields, words] = searchFilters;

    expect(searchFilters).toHaveLength(2);
    expect(fields(itemOf(ON_DELETE_OLD))).toEqual(itemOf(ON_DELETE_OLD).getSearchFields());
    expect(words(itemOf(ON_DELETE_OLD))).toEqual([
      ROLLOUTS,
      "v1.37.0",
      "v1.37.0",
      "Healthy",
      "Idle",
      "2 of 2 Machines available",
      ON_DELETE,
      "Old",
    ]);
    expect(words(itemOf(ON_DELETE_NEW)).slice(-2)).toEqual([ON_DELETE, "Current"]);
    expect(words(itemOf(ALONE)).slice(-1)).toEqual(["Stand-alone"]);
  });
});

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

describe("the rows of the list (SPEC-0009, The lists, P3, P4, P6, P8)", () => {
  it("show the MachineSets of the namespaces loaded, sorted by the Cluster column: the Cluster, the MachineDeployment, Stand-alone last, the revision, the highest first, then the name", async () => {
    const { stores } = await opened();

    // The host may hold them in any order.
    act(() => stores.machineSets?.set([...stores.machineSets.items].reverse()));
    expect([...rowNames()].sort()).toEqual([...ORDER].sort());
    expect(rowNames()).not.toEqual(ORDER);
    expect(sortedBy("cluster")).toEqual(ORDER);
    expect(lastLayout().sortingCallbacks.cluster(itemOf(ON_DELETE_NEW))).toEqual([
      ROLLOUTS,
      ON_DELETE,
      -2,
      ON_DELETE_NEW,
    ]);
    cleanup();

    // One with no owner goes after those of every MachineDeployment of its Cluster, whatever its name.
    await opened({
      states: ["rollout-states"],
      change: changing("MachineSet", ON_DELETE_NEW, (set) => withMetadata(set, { ownerReferences: [] })),
    });
    expect(sortedBy("cluster")).toEqual([ON_DELETE_OLD, ROLLOUT_PAUSED, PERCENTAGES, ON_DELETE_NEW]);
    cleanup();

    // The revision is a number: 10 before 9, which a sort by the text would not say.
    await opened({
      states: ["rolling-out"],
      change: (object) =>
        object.kind === "MachineSet"
          ? withMetadata(object, {
              annotations: {
                ...object.metadata.annotations,
                "machinedeployment.clusters.x-k8s.io/revision": object.metadata.name === ROLLED_NEW ? "9" : "10",
              },
            })
          : object,
    });
    expect(sortedBy("cluster")).toEqual([ROLLED_OLD, ROLLED_NEW]);
  });

  it("show no MachineSet of a namespace that the page has not loaded, which a view of the host may have left in the store (SPEC-0004, P19)", async () => {
    const stores = serving();

    hold(stores, ["healthy", "rollout-states"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);

    expect(rowNames()).toEqual([WORKERS]);
    expect(headerText()).toMatch(/^Machine Sets1 item/);
  });

  it("sort by the Name and by the Namespace as each row writes them", async () => {
    await opened();

    const { sortingCallbacks } = lastLayout();

    expect(sortingCallbacks.name(itemOf(ON_DELETE_NEW))).toBe(ON_DELETE_NEW);
    expect(sortingCallbacks.namespace(itemOf(ON_DELETE_NEW))).toBe(ROLLOUTS);
  });

  // Five MachineSets of four sets, by the columns that tell them apart (SPEC-0004, P28), each by the end of its name:
  // the MachineSet with no status, that of `scaling-up-held`, that of `deleting` and the two of `rolling-out`, whose
  // older one is given v1.9.11, which a sort by the text would put last.
  const older = changing("MachineSet", ROLLED_OLD, (set) => {
    const template = set.spec?.template as { spec: Record<string, unknown> };

    return withSpec(set, { template: { ...template, spec: { ...template.spec, version: "v1.9.11" } } });
  });

  it.each([
    // By the name, Stand-alone last.
    ["machineDeployment", ["vp49h", "k525t", "xkg62", "v7kvn", "set"]],
    // The highest first, a missing one last, and those that are equal as the store holds them.
    ["revision", ["k525t", "vp49h", "xkg62", "v7kvn", "set"]],
    // Available of desired: 0/1, 0/2, 1/2, 2/2, then none written.
    ["replicas", ["k525t", "vp49h", "v7kvn", "xkg62", "set"]],
    ["version", ["xkg62", "v7kvn", "vp49h", "set", "k525t"]],
    // The first activity of each in the order of the model, Unknown after them, then Idle.
    ["activity", ["vp49h", "k525t", "v7kvn", "set", "xkg62"]],
    // The worst health first, N/A last.
    ["condition", ["k525t", "v7kvn", "set", "xkg62", "vp49h"]],
    // By the text, N/A after the counts.
    ["status", ["k525t", "v7kvn", "xkg62", "vp49h", "set"]],
  ])("sort by the column %s through its callback", async (column, ends) => {
    await opened({ states: ["deleting", "no-status", "rolling-out", "scaling-up-held"], change: older });

    expect(sortedBy(column).map((name) => name.replace(/^.*-/, ""))).toEqual(ends);
  });

  it("sort by the Age as the lists of the host do, the youngest first", async () => {
    await opened({ states: ["rolling-out"] });

    const created = (name: string) => itemOf(name).getCreationTimestamp();

    expect(created(ROLLED_NEW)).toBeGreaterThan(created(ROLLED_OLD));
    expect(sortedBy("age")).toEqual([ROLLED_NEW, ROLLED_OLD]);
  });

  it("show each cell on one line with its tooltip: the name, the namespace and the age as the host shows them, the Cluster and the MachineDeployment as links, the Revision with its word, the Replicas with every counter in Machines and who sets them, the Version, the marks of the status model and the Status", async () => {
    await opened({ states: ["rolling-out"] });

    expect(tooltipOf(ROLLED_NEW, "name").textContent).toBe(ROLLED_NEW);
    expect(within(rowOf(ROLLED_NEW)).getByTestId("host-namespace").textContent).toBe(ROLLING);
    expect(within(rowOf(ROLLED_NEW)).getByTestId("host-age").textContent).toBe(
      new Date(itemOf(ROLLED_NEW).getCreationTimestamp()).toISOString().replace(".000Z", "Z"),
    );
    expect(textOf(ROLLED_NEW, "cluster-link")).toBe(ROLLING);
    expect(within(rowOf(ROLLED_NEW)).queryByTestId("capi-machine-set-cluster-tooltip")).toBeNull();
    expect(textOf(ROLLED_NEW, "machine-deployment-link")).toBe(ROLLED);
    expect(linesOf(ROLLED_NEW, "machine-deployment")).toEqual([ROLLED]);
    expect(textOf(ROLLED_NEW, "revision")).toBe("2 Current");
    expect(linesOf(ROLLED_NEW, "revision")).toEqual(["Its MachineDeployment is at this revision."]);
    expect(textOf(ROLLED_NEW, "replicas")).toBe("0/1");
    expect(linesOf(ROLLED_NEW, "replicas")).toEqual([
      "Desired: 1 Machine, set by its MachineDeployment",
      "Current: 1 Machine",
      "Ready: 0 Machines",
      "Available: 0 Machines",
      "Up to date: 1 Machine",
    ]);
    expect(textOf(ROLLED_NEW, "version")).toBe("v1.37.0");
    expect(linesOf(ROLLED_NEW, "version")).toEqual(["Wanted: v1.37.0", "Reported: v1.37.0: 1 Machine"]);
    expect(activitiesOf(ROLLED_NEW)).toEqual(["Provisioning"]);
    expect(tooltipOf(ROLLED_NEW, "activities").textContent).toMatch(/^Provisioning/);
    expect(cellOf(ROLLED_NEW, "health").dataset.word).toBe("Unhealthy");
    expect(tooltipOf(ROLLED_NEW, "condition").textContent).toMatch(/^Unhealthy/);
    expect(textOf(ROLLED_NEW, "status")).toBe("0 of 1 Machines available");
    expect(linesOf(ROLLED_NEW, "status").slice(0, 2)).toEqual([
      "0 of 1 Machines available",
      "MachinesReady: False, NotReady",
    ]);

    // The other one of its MachineDeployment, of the revision before.
    expect(textOf(ROLLED_OLD, "revision")).toBe("1 Old");
    expect(linesOf(ROLLED_OLD, "revision")).toEqual(["Its MachineDeployment is at revision 2."]);
    expect(textOf(ROLLED_OLD, "status")).toBe("2 of 2 Machines available");
  });

  it("show Current and Old as words of the cell and no mark of state (P4)", async () => {
    await opened({ states: ["rolling-out"] });

    for (const name of [ROLLED_NEW, ROLLED_OLD]) {
      expect(cellOf(name, "revision").querySelector("[data-tone]")).toBeNull();
      expect(tooltipOf(name, "revision").querySelector("[data-tone]")).toBeNull();
    }
    // The marks of state have one.
    expect(cellOf(ROLLED_OLD, "health").dataset.tone).toBeDefined();
  });

  it("nest the lines of the message of MachinesReady by their indentation in the tooltip of the Status (SPEC-0004, P11)", async () => {
    await opened({
      states: ["rolling-out"],
      change: changing("MachineSet", ROLLED_OLD, (set) =>
        withCondition(set, "MachinesReady", {
          status: "False",
          reason: "NotReady",
          message: ["* Machine one:", "  * NodeHealthy: the Node is gone"].join("\n"),
        }),
      ),
    });

    const lines = [...tooltipOf(ROLLED_OLD, "status").querySelectorAll<HTMLElement>("div[style]")];

    expect(lines.map((line) => [line.style.paddingLeft, line.textContent])).toEqual([
      ["0em", "2 of 2 Machines available"],
      ["0em", "MachinesReady: False, NotReady"],
      ["0em", "* Machine one:"],
      ["1em", "* NodeHealthy: the Node is gone"],
    ]);
  });

  it("show Stand-alone as text for a MachineSet that no MachineDeployment controls, with who owns it in the tooltip, no word beside its revision, and the bounds of an autoscaler of its own (P4, P8)", async () => {
    const scaled = changing("MachineSet", ALONE, (set) =>
      withMetadata(set, {
        annotations: {
          ...set.metadata.annotations,
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size": "1",
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size": "5",
        },
      }),
    );

    await opened({ states: ["machine-without-node"], change: scaled });

    expect(textOf(ALONE, "machine-deployment")).toBe("Stand-alone");
    expect(within(rowOf(ALONE)).queryByTestId("capi-machine-set-machine-deployment-link")).toBeNull();
    expect(linesOf(ALONE, "machine-deployment")).toEqual(["No MachineDeployment controls it: its Cluster owns it."]);
    expect(textOf(ALONE, "revision")).toBe("N/A");
    expect(linesOf(ALONE, "revision")).toEqual(["No MachineDeployment controls it."]);
    expect(linesOf(ALONE, "replicas")[0]).toBe(
      "Desired: 1 MachineAutoscaler bounds: 1 to 5The bounds are those that the annotations of the object give to an autoscaler. The view does not read whether one runs.",
    );
  });

  it("say N/A with not written yet for a MachineSet with no status, in its counters, and leave no cell empty", async () => {
    await opened({ states: ["no-status"] });

    const [row] = screen.getAllByTestId("host-row");

    expect(textOf(NO_STATUS, "replicas")).toBe("N/A/1");
    expect(linesOf(NO_STATUS, "replicas")).toEqual([
      "Desired: 1 Machine",
      "Current: N/A, not written yet",
      "Ready: N/A, not written yet",
      "Available: N/A, not written yet",
      "Up to date: N/A, not written yet",
    ]);
    expect(linesOf(NO_STATUS, "machine-deployment")).toEqual([
      "No MachineDeployment controls it: it has no owner yet.",
    ]);
    expect(linesOf(NO_STATUS, "version")).toEqual(["Wanted: v1.37.0", "Reported: N/A, not written yet"]);
    expect(activitiesOf(NO_STATUS)).toEqual(["Unknown"]);
    expect(cellOf(NO_STATUS, "health").dataset.word).toBe("Unknown");
    expect(textOf(NO_STATUS, "status")).toBe("N/A of 1 Machines available");
    for (const cell of [...row.children].filter((child) => child.getAttribute("data-testid") !== "host-row-menu")) {
      expect(cell.textContent === "" && cell.children.length === 0).toBe(false);
    }
  });

  it("say N/A in the Condition of a MachineSet that is deleting, with the first line of the message of its Deleting in the tooltip, and N/A in its Status, with why", async () => {
    await opened({ states: ["deleting"] });

    const name = "freelens-capi-deleting-md-0-8dcql-vp49h";

    expect(textOf(name, "health")).toBe("N/A");
    expect(tooltipOf(name, "health").textContent).toBe("Deleting 1 Machine");
    expect(activitiesOf(name)).toEqual(["Deleting"]);
    expect(textOf(name, "status")).toBe("N/A");
    expect(linesOf(name, "status")).toEqual([
      "No health: it is deleting. The stage of its deletion is in its details.",
    ]);
  });

  it("open the details of the Cluster on the page of the Clusters from the link of the Cluster column, and stop the click at it (SPEC-0004, P6)", async () => {
    const { param } = await opened();

    fireEvent.click(cellOf(ON_DELETE_NEW, "cluster-link"));

    expect(host.navigateExtension).toHaveBeenCalledTimes(1);
    expect(host.navigateExtension).toHaveBeenCalledWith("clusters", { details: `${ROLLOUTS}/${ROLLOUTS}` });
    expect(param.set).not.toHaveBeenCalled();
  });

  it("open the details of the MachineDeployment on the page of the MachineDeployments from the link of its column, a button in the color of the links, and stop the click at it (P11; SPEC-0004, P6)", async () => {
    const { param } = await opened();
    const link = cellOf(ON_DELETE_OLD, "machine-deployment-link") as HTMLButtonElement;

    expect(link.tagName).toBe("BUTTON");
    expect(link.type).toBe("button");
    fireEvent.click(link);

    expect(host.navigateExtension).toHaveBeenCalledTimes(1);
    expect(host.navigateExtension).toHaveBeenCalledWith("machine-deployments", {
      details: `${ROLLOUTS}/${ON_DELETE}`,
    });
    expect(param.set).not.toHaveBeenCalled();
  });

  it("show as text, with why, a MachineDeployment that is not in the namespace, which was read, and no word beside the revision (P4, P11)", async () => {
    const { stores } = await opened({ states: ["rolling-out"] });

    act(() => stores.machineDeployments?.set([]));

    expect(textOf(ROLLED_NEW, "machine-deployment")).toBe(ROLLED);
    expect(within(rowOf(ROLLED_NEW)).queryByTestId("capi-machine-set-machine-deployment-link")).toBeNull();
    expect(linesOf(ROLLED_NEW, "machine-deployment")).toEqual([
      ROLLED,
      `No MachineDeployment named ${ROLLED} in the namespace ${ROLLING}, which was read.`,
    ]);
    expect(textOf(ROLLED_NEW, "revision")).toBe("2");
  });
});

describe("what a read that is pending shows (SPEC-0009, The states that are not the happy one, Loading)", () => {
  it.each(MODEL_KINDS)(
    "shows the spinner in the three columns of state while the %ss of the namespace load, never Unknown, sorts the row after every other, and keeps the cells of the domain",
    async (kind) => {
      const stores = serving();

      hold(stores, ["rolling-out"]);
      select([ROLLING]);
      render(pageOf());
      await loadEvery([ROLLING], ["MachineSet", ...CONTEXT_KINDS.filter((other) => other !== kind)]);
      await loadEvery([ROLLING], ["DevMachineTemplate"]);

      const row = rowOf(ROLLED_NEW);
      const { sortingCallbacks } = lastLayout();

      for (const cell of ["health", "activities", "status"]) {
        expect(within(row).queryByTestId(`capi-machine-set-${cell}`)).toBeNull();
      }
      expect(within(row).getAllByTestId("host-cell-spinner")).toHaveLength(3);
      expect(row.textContent).not.toMatch(/Unknown|Idle/);
      expect(textOf(ROLLED_NEW, "replicas")).toBe("0/1");
      expect(textOf(ROLLED_NEW, "revision")).toBe("2 Current");
      expect(sortingCallbacks.condition(itemOf(ROLLED_NEW))).toBe(Number.MAX_SAFE_INTEGER);
      expect(sortingCallbacks.activity(itemOf(ROLLED_NEW))).toBe(Number.MAX_SAFE_INTEGER);

      await loadEvery([ROLLING], [kind]);
      expect(within(rowOf(ROLLED_NEW)).queryByTestId("host-cell-spinner")).toBeNull();
      expect(cellOf(ROLLED_NEW, "health").dataset.word).toBe("Unhealthy");
    },
  );

  it("shows the MachineDeployment as text, with why, and the revision with no word, while the MachineDeployments load, and the marks of state all the same, of which they are no input", async () => {
    const stores = serving();

    hold(stores, ["rolling-out"]);
    select([ROLLING]);
    render(pageOf());
    await loadEvery([ROLLING], ["MachineSet", ...MODEL_KINDS]);

    expect(textOf(ROLLED_NEW, "machine-deployment")).toBe(ROLLED);
    expect(within(rowOf(ROLLED_NEW)).queryByTestId("capi-machine-set-machine-deployment-link")).toBeNull();
    expect(linesOf(ROLLED_NEW, "machine-deployment")).toEqual([
      ROLLED,
      "The MachineDeployments of this namespace are still loading.",
    ]);
    expect(textOf(ROLLED_NEW, "revision")).toBe("2");
    expect(textOf(ROLLED_OLD, "revision")).toBe("1");
    expect(within(rowOf(ROLLED_NEW)).queryByTestId("host-cell-spinner")).toBeNull();
    expect(cellOf(ROLLED_NEW, "health").dataset.word).toBe("Unhealthy");
    // Who sets its replicas is said by its owner reference, and waits for no read (P8).
    expect(linesOf(ROLLED_NEW, "replicas")[0]).toBe("Desired: 1 Machine, set by its MachineDeployment");

    await loadEvery([ROLLING], ["MachineDeployment"]);
    expect(textOf(ROLLED_NEW, "machine-deployment-link")).toBe(ROLLED);
    expect(textOf(ROLLED_NEW, "revision")).toBe("2 Current");
    expect(textOf(ROLLED_OLD, "revision")).toBe("1 Old");
  });

  it("changes Current and Old when the MachineDeployment changes its revision, as a rollout back does", async () => {
    const { stores } = await opened({ states: ["rolling-out"] });
    const items = ofKind<KubeObject>(fixtureSet("rolling-out"), "MachineDeployment");

    act(() =>
      stores.machineDeployments?.set(
        items.map((deployment) =>
          hostObject(
            withMetadata(deployment, {
              resourceVersion: "99999999",
              annotations: {
                ...deployment.metadata.annotations,
                "machinedeployment.clusters.x-k8s.io/revision": "1",
              },
            }) as unknown as Record<string, unknown>,
          ),
        ),
      ),
    );

    expect(textOf(ROLLED_NEW, "revision")).toBe("2 Old");
    expect(textOf(ROLLED_OLD, "revision")).toBe("1 Current");
  });
});

describe("the clock of the page (SPEC-0003, What it takes and returns)", () => {
  // The first provisioning of the Cluster of this set has 30 minutes from 23:59:34, when it began: until then its
  // MachineSet, Unhealthy, reads in the tone of progress, and in that of a warning after it.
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

  it("evaluates again the MachineSet of the details too, which the filter by Cluster may keep out of the rows", async () => {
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
  it("make the name of a row a button, which opens the details of its MachineSet, titled as the host writes the kind, with the metadata of the host and the sections of a MachineSet in their order, and stops at it", async () => {
    const { param } = await opened();
    const name = nameOf(FIRST);

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    expect(screen.queryByTestId("capi-machine-set-details")).toBeNull();

    fireEvent.click(name);

    expect(param.get()).toBe(FIRST);
    // Once, by the button, and not again by its row.
    expect(param.set).toHaveBeenCalledTimes(1);
    expect(title()).toBe(`MachineSet: ${WORKERS}`);
    expect(
      [...screen.getByTestId("capi-machine-set-details-view").querySelectorAll("[data-testid*='-section-']")].map(
        (section) => section.getAttribute("data-testid"),
      ),
      // The events of the MachineSet, which the details read as they open, come last (SPEC-0017, P1, P2).
    ).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-machine-set-section-place",
      "capi-machine-set-section-replicas",
      "capi-machine-set-section-versions",
      "capi-machine-set-section-machines",
      "capi-machine-set-section-template",
      "capi-machine-set-section-remediation",
      "capi-details-section-conditions",
      "capi-details-section-events",
    ]);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(`MachineDeployment ${HEALTHY}-md-0-m9x7h`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");

    fireEvent.click(screen.getByTestId("capi-machine-set-details-close"));

    expect(param.get()).toBe("");
    expect(param.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-machine-set-details")).toBeNull();
  });

  it("open on a click on a row, with the health, what it rests on and the activities that its cells show, no phase and no summary of a condition, which a MachineSet has not (The details, Status)", async () => {
    const { param } = await opened({ states: ["rolling-out"] });

    fireEvent.click(rowOf(ROLLED_NEW));

    expect(param.get()).toBe(`${ROLLING}/${ROLLED_NEW}`);
    expect(title()).toBe(`MachineSet: ${ROLLED_NEW}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.getByTestId("capi-details-section-status").textContent).toContain("0 of 1 Machines available");
    expect(screen.getAllByTestId("capi-details-activity").map((mark) => mark.dataset.word)).toEqual(
      activitiesOf(ROLLED_NEW),
    );
    expect(screen.queryByTestId("capi-details-phase")).toBeNull();
    expect(screen.queryByTestId("capi-details-summary")).toBeNull();
  });

  it("give the focus back to the name on the close icon, on Escape, and on a click outside that leaves the focus on the body", async () => {
    await opened();
    nameOf(FIRST).focus();
    fireEvent.click(nameOf(FIRST));

    const close = screen.getByTestId("capi-machine-set-details-close");

    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);
    expect(screen.queryByTestId("capi-machine-set-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));

    fireEvent.click(nameOf(`${ROLLOUTS}/${ON_DELETE_NEW}`));
    nameOf(FIRST).focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-machine-set-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(`${ROLLOUTS}/${ON_DELETE_NEW}`));

    fireEvent.click(nameOf(FIRST));
    (document.activeElement as HTMLElement | null)?.blur();

    const heading = within(screen.getByTestId("host-header")).getByRole("heading");

    fireEvent.mouseDown(heading);
    fireEvent.click(heading);
    expect(screen.queryByTestId("capi-machine-set-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));
  });

  it("lead from their controls to the other views of the extension, each to its page with the one parameter that it sets: the details of the Cluster, those of the MachineDeployment that controls it, from the metadata, the Place, the Replicas and the Template, the node of the KubeadmConfigTemplate in the tree, and the Machines that it controls (P10, P11, P12)", async () => {
    await opened({ states: ["rolling-out"], details: `${ROLLING}/${ROLLED_NEW}` });

    const press = (element: HTMLElement, name?: string) => {
      host.navigateExtension.mockClear();
      fireEvent.click(within(element).getByRole("button", name === undefined ? {} : { name }));
      return host.navigateExtension.mock.calls;
    };
    const deployment = [["machine-deployments", { details: `${ROLLING}/${ROLLED}` }]];

    expect(press(screen.getByTestId("capi-machine-set-place-cluster"))).toEqual([
      ["clusters", { details: `${ROLLING}/${ROLLING}` }],
    ]);
    expect(press(screen.getByTestId("capi-details-owners"))).toEqual(deployment);
    expect(press(screen.getByTestId("capi-machine-set-place-machine-deployment"))).toEqual(deployment);
    // Beside the button that scales it.
    expect(press(screen.getByTestId("capi-machine-set-section-replicas"), "set by its MachineDeployment")).toEqual(
      deployment,
    );
    expect(press(screen.getByTestId("capi-machine-set-template-written-by"))).toEqual(deployment);
    expect(press(screen.getByTestId("capi-machine-set-bootstrap-reference"))).toEqual([
      [
        "cluster-tree",
        {
          cluster: `${ROLLING}/${ROLLING}`,
          details: `bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/${templateOf(ROLLED_NEW).bootstrap}`,
        },
      ],
    ]);
    expect(press(screen.getByTestId("capi-machine-set-section-machines"))).toEqual([
      ["machines", { owner: `cluster.x-k8s.io/MachineSet/${ROLLING}/${ROLLED_NEW}` }],
    ]);
    // None of them closes the details, or opens those of the host.
    expect(title()).toBe(`MachineSet: ${ROLLED_NEW}`);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("link the infrastructure template to the details of the host when the page read it, and show it as text with why when its namespace, which was read, does not hold it, with no store of the KubeadmConfigTemplates (P12; SPEC-0004, P18)", async () => {
    const built = host.builtStores.length;
    const { stores } = await opened({ states: ["rolling-out"], details: `${ROLLING}/${ROLLED_NEW}` });
    const reference = () => screen.getByTestId("capi-machine-set-infrastructure-reference");

    expect(reference().querySelector("a")?.textContent).toContain(templateOf(ROLLED_NEW).infrastructure);
    expect(kindsOf(adaptersOf(lastLayout()))).not.toContain("KubeadmConfigTemplate");
    // The namespace is one that the page reads: the details read it from the page, with no store of their own but that
    // of the events of the MachineSet, which no page reads (SPEC-0017, P2).
    expect(
      withoutProvidersRead(host.builtStores.slice(built) as { api: { kind: string } }[]).map(({ api }) => api.kind),
    ).toEqual(["Event"]);

    act(() => stores.devMachineTemplates.set([]));

    expect(reference().querySelector("a")).toBeNull();
    expect(reference().textContent).toContain(templateOf(ROLLED_NEW).infrastructure);
    expect(screen.getByTestId("capi-machine-set-section-template").textContent).toContain(
      "No such object is in the namespace of the Cluster.",
    );
  });

  it("say that a value that is not <namespace>/<name> names no MachineSet, and that one not found in a namespace read is not there", async () => {
    const { param } = await opened({ details: "no-slash" });

    expect(title()).toBe("MachineSet");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no MachineSet: the value of details is "no-slash", which is not <namespace>/<name>.',
    );

    act(() => param.set(`${HEALTHY}/gone`));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineSet ${HEALTHY}/gone is in the namespace ${HEALTHY}, which was read.`,
    );
  });

  it("show the spinner while the MachineSets of the namespace load, and say that they could not be read, and why, after a load that failed there", async () => {
    const stores = serving();

    hold(stores, ["rollout-states"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf(detailsParam(FIRST)));

    expect(within(screen.getByTestId("capi-machine-set-details")).getByTestId("capi-details-loading")).toBeDefined();
    expect(title()).toBe(`MachineSet: ${WORKERS}`);

    stores.machineSets &&
      (stores.machineSets.failures = [new Error("Failed to load", { cause: new Error("socket hang up") })]);
    await loadEvery([HEALTHY, ROLLOUTS]);

    expect(screen.queryByTestId("capi-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The MachineSets of the namespace ${HEALTHY} could not be readFailed to load: socket hang up`,
    );
  });

  it("keep what the details showed of a MachineSet that is not there any more, and say so", async () => {
    const { stores } = await opened({ details: FIRST });

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    act(() => stores.machineSets?.set([]));

    expect(screen.getByTestId("capi-details-gone").textContent).toMatch(/This MachineSet is not there any more/);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });

  it("end with the events of the MachineSet, under the line of its newest Warning, and keep them, still live, once it is not there any more (SPEC-0017, P1, P4, P6)", async () => {
    const { stores, param } = await opened();
    const uid = itemOf(WORKERS).getId();
    const eventOf = (name: string, type: string) => ({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name, namespace: HEALTHY, uid: `uid-of-${name}` },
      involvedObject: { kind: "MachineSet", name: WORKERS, uid },
      type,
      reason: "Refused",
      message: name,
    });
    const messages = () => screen.getAllByTestId("capi-event-message").map((message) => message.textContent);
    const view = () => screen.getByTestId("capi-machine-set-details-view");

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

    act(() => stores.machineSets?.set([]));
    act(() => runInAction(() => events.items.push(eventOf("long after", "Normal"))));

    expect(view().children[1]).toBe(screen.getByTestId("capi-details-gone"));
    expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
    expect(messages()).toEqual(["before", "long after"]);
  });

  it("show a MachineSet that the page read whatever the filter by Cluster keeps of it", async () => {
    await opened({ details: `${ROLLOUTS}/${ON_DELETE_NEW}`, cluster: FILTER });

    expect(rowNames()).toEqual([WORKERS]);
    expect(title()).toBe(`MachineSet: ${ON_DELETE_NEW}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });

  it("show the error view of the host in the details alone when they throw, leave the list, and show the details of another MachineSet once it is opened, the boundary being keyed by the address", async () => {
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
    const drawer = () => within(screen.getByTestId("capi-machine-set-details"));

    expect(drawer().getByText("TypeError: the metadata failed").className).toBe("ErrorBoundary");
    expect(rowNames()).toEqual(ORDER);

    act(() => param.set(`${ROLLOUTS}/${ON_DELETE_NEW}`));

    expect(drawer().queryByText("TypeError: the metadata failed")).toBeNull();
    expect(drawer().getByTestId("capi-machine-set-details-view")).toBeDefined();
  });

  it("take away the error view of what their view itself threw once another MachineSet is opened, the boundary of the drawer being keyed by the address", async () => {
    const { param } = await opened();
    const { machineSets } = MachineSetPageSource.prototype;

    // The page takes its rows from its model, so its list does not see what the reads of the details throw.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(MachineSetPageSource.prototype, "machineSets").mockImplementation(function (this: MachineSetPageSource) {
      if (param.get() === FIRST) throw new TypeError("the reads failed");
      return machineSets.call(this);
    });
    onTestFinished(() => {
      vi.mocked(console.error).mockRestore();
      vi.mocked(MachineSetPageSource.prototype.machineSets).mockRestore();
    });

    const drawer = () => screen.getByTestId("capi-machine-set-details");

    act(() => param.set(FIRST));
    expect(within(drawer()).getByText("TypeError: the reads failed").className).toBe("ErrorBoundary");
    expect(rowNames()).toEqual(ORDER);

    act(() => param.set(`${ROLLOUTS}/${ON_DELETE_NEW}`));
    expect(drawer().querySelector(".ErrorBoundary")).toBeNull();
    expect(within(drawer()).getByTestId("capi-details-health").textContent).toBe("Healthy");
  });
});

// The details of a MachineSet whose namespace the page does not read (SPEC-0009, P13): opened by their address, they read
// through stores of their own, as a view of one Cluster does (SPEC-0004, P31), and no state says that the namespace is
// not selected.
describe("the details of a MachineSet outside the namespaces of the filter (SPEC-0009, P13)", () => {
  interface OwnStore {
    readonly api: { kind: string };
    readonly loadAll: ReturnType<typeof vi.fn>;
    readonly subscribe: ReturnType<typeof vi.fn>;
    readonly items: HostObject[] & { replace(items: HostObject[]): void };
    // The reload of a watch of the store, which fails, and which works when the store tries it again.
    failReload(error: Error): void;
    recoverReload(): void;
  }

  const OUTSIDE = `${ROLLING}/${ROLLED_NEW}`;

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

  const ownSets = (own: () => OwnStore[]) =>
    own().find((store) => store.api.kind === "MachineSet" && store.items.length > 0);

  it("read the MachineSet, the MachineDeployment that controls it, its Machines, its Cluster, the MachineHealthChecks and its infrastructure template through stores of their own, in its namespace alone, and show its sections as those of any, with no load of a store of the page", async () => {
    const { stores, own } = await openedOutside(OUTSIDE);
    const view = within(screen.getByTestId("capi-machine-set-details-view"));

    expect(title()).toBe(`MachineSet: ${ROLLED_NEW}`);
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(view.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(view.getByTestId("capi-machine-set-place-machine-deployment").textContent).toContain(ROLLED);
    expect(view.getByTestId("capi-machine-set-revision").textContent).toContain("Current");
    expect(view.getByTestId("capi-machine-set-machine-counts").textContent).toMatch(/^1 Machine: /);
    expect(view.getByTestId("capi-machine-set-infrastructure-reference").querySelector("a")).not.toBeNull();
    // The KubeadmConfigTemplate opens its node in the tree, never the details of the host, with no read of it (P12).
    expect(view.getByTestId("capi-machine-set-bootstrap-reference").querySelector("a")).toBeNull();
    expect(within(view.getByTestId("capi-machine-set-bootstrap-reference")).getByRole("button").textContent).toContain(
      templateOf(ROLLED_NEW).bootstrap,
    );

    // Stores of its own, built for the view, each loaded on the namespace of the object alone and then subscribed: that
    // of its events among them, which every drawer of one object has (SPEC-0017, P2).
    const kinds = [
      "MachineSet",
      "MachineDeployment",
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

  it("say when and why the MachineSets of its namespace could not be read again, which no notice of the page says, until the reload works (SPEC-0004, P25, P26)", async () => {
    const { own } = await openedOutside(OUTSIDE);
    const sets = ownSets(own);
    const said = () => screen.queryAllByTestId("capi-details-read-failure").map((read) => read.textContent);

    expect(said()).toEqual([]);

    act(() => sets?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(said()).toEqual([expect.stringMatching(/^The MachineSets could not be read again, at .*socket hang up$/)]);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();

    act(() => sets?.recoverReload());

    expect(said()).toEqual([]);
  });

  it("keep what the details showed when that MachineSet is deleted, and say so, and say of an address that names none that its namespace, which was read, holds none", async () => {
    const { param, own } = await openedOutside(OUTSIDE);
    const link = () => screen.getByTestId("capi-machine-set-infrastructure-reference").querySelector("a");
    const shown = link()?.textContent;

    expect(shown).toContain(templateOf(ROLLED_NEW).infrastructure);
    // The watch of the view takes its MachineSet away.
    act(() => ownSets(own)?.items.replace([]));
    await settle();

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachineSet is not there any more: what it showed is kept until the details close.",
    );
    // What it showed is kept as it was, the link of a template that the view no longer reads included.
    expect(link()?.textContent).toBe(shown);
    expect(screen.getByTestId("capi-machine-set-place-machine-deployment").textContent).toContain(ROLLED);

    act(() => param.set(`${ROLLING}/no-such-set`));
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineSet ${ROLLING}/no-such-set is in the namespace ${ROLLING}, which was read.`,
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
  it("are published while the page is mounted, with its MachineSets, the templates of a provider that they name and no member of another page, whatever the filter by Cluster, and withdrawn as it unmounts", async () => {
    expect(mountedPageSource()).toBeUndefined();
    await opened({ cluster: FILTER });

    const source = mountedPageSource() as MachineSetPageSource;

    expect(source).toBeInstanceOf(MachineSetPageSource);
    expect(source.reads.filter?.namespaces).toEqual([HEALTHY, ROLLOUTS]);
    expect(rowNames()).toEqual([WORKERS]);
    expect(
      source
        .machineSets()
        .items.map((set) => set.metadata.name)
        .sort(),
    ).toEqual([...ORDER].sort());
    expect(source.machineSets().key).toBe(source.kinds()[0].key);
    expect(source.kinds().map((kind) => kind.kind)).toEqual(["MachineSet", ...EVERY_KIND]);
    expect(
      source
        .clusters()
        .items.map((cluster) => cluster.metadata.name)
        .sort(),
    ).toEqual([HEALTHY, ROLLOUTS]);
    expect([...source.providerObjects().keys()]).toEqual(["infrastructure.cluster.x-k8s.io/DevMachineTemplate"]);
    // The indexes of the list, built once for the list and for the details.
    expect(source.index()).toBe(source.index());
    // The views of one Machine, of one MachinePool and of one KubeadmControlPlane take the reads of a page by their
    // members `machines`, `machinePools` and `controlPlanes`, which these have not.
    expect("machines" in source).toBe(false);
    expect("machinePools" in source).toBe(false);
    expect("controlPlanes" in source).toBe(false);
    // Nor the member of the page of the MachineDeployments, though this page reads that kind (P13).
    expect("machineDeployments" in source).toBe(false);

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });
});

describe("the filter by Cluster (SPEC-0009, P5, P15)", () => {
  it("shows no chip without the parameter, and every MachineSet that the page read", async () => {
    await opened();

    expect(chip()).toBeNull();
    expect(rowNames()).toEqual(ORDER);
    expect(headerText()).toMatch(/^Machine Sets5 items/);
  });

  it("shows the MachineSets of the Cluster of the parameter alone, counted in the header, under a chip that names the Cluster, a button after the namespace filter of the host", async () => {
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

  it("keeps the stores of every MachineSet that the page read while the filter keeps none of them, so that a change of the filter mounts, and subscribes, nothing again (SPEC-0004, P19)", async () => {
    const { cluster } = await opened({ cluster: `${HEALTHY}/another` });
    const mounts = host.layoutMounts;

    expect(rowNames()).toEqual([]);
    expect(kindsOf(lastLayout().dependentStores)).toEqual(EVERY_KIND);

    act(() => cluster.clear());
    expect(rowNames()).toEqual(ORDER);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("keeps out the MachineSets of a Cluster of that name in another namespace: the address is the namespace and the name", async () => {
    await opened({ cluster: `${ROLLOUTS}/${HEALTHY}` });

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-machine-sets-empty").textContent).toBe(
      `No MachineSets of ${HEALTHY} in ${ROLLOUTS}`,
    );
  });

  it("removes the chip on a click, which clears the parameter, once, and nothing else: every MachineSet is a row again", async () => {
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
    expect(screen.getByTestId("capi-machine-sets-filter-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
  });

  it("says that a Cluster has no MachineSets in its namespace, which was read, and that the page did not read a namespace that the filter of the host does not select, never then that the Cluster has none (P15)", async () => {
    const { cluster } = await opened({ cluster: `${HEALTHY}/another` });

    expect(screen.getByTestId("capi-machine-sets-empty").textContent).toBe(`No MachineSets of another in ${HEALTHY}`);

    act(() => cluster.set("freelens-capi-paused/freelens-capi-paused"));
    expect(screen.queryByTestId("capi-machine-sets-empty")).toBeNull();
    expect(chip()?.textContent).toBe("Cluster freelens-capi-paused");
    expect(screen.getByTestId("capi-machine-sets-filter-outside").textContent).toBe(
      "The namespace freelens-capi-paused of the Cluster freelens-capi-paused is not selected in the namespace filter, so the page has not read its MachineSets.",
    );
  });

  it("shows the spinner while the MachineSets of the namespace of the Cluster are still to load, and says none of the words", async () => {
    const stores = serving();

    hold(stores, ["healthy", "rollout-states"]);
    select([HEALTHY]);
    render(pageOf(detailsParam(), detailsParam(`${ROLLOUTS}/${ROLLOUTS}`)));
    await loadEvery([HEALTHY]);
    // The filter of the host selects the namespace of the Cluster, which no load has reached yet.
    act(() => select([HEALTHY, ROLLOUTS]));

    expect(
      within(screen.getByTestId("capi-machine-sets-filter-pending")).getByTestId("host-cell-spinner"),
    ).toBeDefined();
    for (const words of ["empty", "filter-outside", "filter-held"]) {
      expect(screen.queryByTestId(`capi-machine-sets-${words}`)).toBeNull();
    }

    await loadEvery([HEALTHY, ROLLOUTS]);
    expect(rowNames()).toEqual(ORDER.slice(1));
  });

  it("says that the MachineSets of the namespace of the Cluster are held back after a read that failed there, under the notice of the read, and never that the Cluster has none", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf(detailsParam(), detailsParam(`${ROLLOUTS}/${ROLLOUTS}`)));
    stores.machineSets && (stores.machineSets.failures = [refusal("machinesets", ROLLOUTS)]);
    await loadEvery([HEALTHY, ROLLOUTS]);

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(/The MachineSets could not all be read/);
    expect(screen.queryByTestId("capi-machine-sets-empty")).toBeNull();
    expect(screen.getByTestId("capi-machine-sets-filter-held").textContent).toBe(
      `The MachineSets of the namespace ${ROLLOUTS} could not be read, and are held back until a load of them ends well.`,
    );
  });

  it("keeps the notice of a read that left no MachineSet at all in the place of the rows, whatever the filter", async () => {
    const stores = serving();

    select([HEALTHY]);
    render(pageOf(detailsParam(), detailsParam(FILTER)));
    stores.machineSets && (stores.machineSets.failures = [refusal("machinesets", HEALTHY)]);
    await loadEvery([HEALTHY]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.queryByTestId("capi-machine-sets-filter-held")).toBeNull();
    expect(chip()).not.toBeNull();
  });

  it("has the words of the filter, and no notice of the read in the place of the rows, when a watch brought MachineSets after a read that failed in every namespace, and the filter keeps none of them (SPEC-0004, P25)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);

    const brought = [...(stores.machineSets?.items ?? [])];

    act(() => stores.machineSets?.set([]));
    select([HEALTHY]);
    render(pageOf(detailsParam(), detailsParam(`${HEALTHY}/another`)));
    stores.machineSets && (stores.machineSets.failures = [refusal("machinesets", HEALTHY)]);
    await loadEvery([HEALTHY]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.queryByTestId("capi-machine-sets-filter-held")).toBeNull();

    // The host watches a namespace after a list that failed there (freelens:packages/core/src/renderer/kube-watch-api/
    // kube-watch-api.ts:151-162), so its events can bring the objects that the list did not.
    act(() => stores.machineSets?.set(brought));

    expect(brought).toHaveLength(1);
    expect(rowNames()).toEqual([]);
    expect(screen.queryByTestId("capi-notice-list-restricted")).toBeNull();
    expect(screen.getByTestId("capi-machine-sets-filter-held").textContent).toBe(
      `The MachineSets of the namespace ${HEALTHY} could not be read, and are held back until a load of them ends well.`,
    );
  });
});

describe("the states of the page (SPEC-0004, P20, P25, P26, P34; SPEC-0009, The states that are not the happy one)", () => {
  it("say, under the title alone, that the host is checking, that Cluster API is not installed, or that it serves MachineSets at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-machine-sets-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Machine Sets");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    runInAction(() => {
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-sets-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no MachineSet at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [definition("machinesets.cluster.x-k8s.io", "cluster.x-k8s.io", "MachineSet")];
    });
    host.registerApi({
      ...APIS.machineSets,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/machinesets",
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-sets-older").textContent).toBe(
      "This cluster serves MachineSets at v1beta1 alone, which this extension does not read: it reads cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("follows when the host registers the API of MachineSets after the page rendered", () => {
    runInAction(() => {
      host.crdStore.items = EVERY_DEFINITION;
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-sets-checking")).toBeDefined();

    act(() => {
      serve();
    });

    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("start a new list, with the rows that it reads anew, when the host replaces the store of the MachineSets under the same base (SPEC-0004, P19)", async () => {
    const { stores } = await opened();
    const replacing = new FakeStore(APIS.machineSets);

    expect(rowNames()).toEqual(ORDER);

    // The host registers the APIs of the definitions again, each with a new store, as when its store of definitions
    // fails: the page of the Clusters has the same case for a store of the context.
    replacing.set((stores.machineSets?.items ?? []).filter((item) => item.getName() === WORKERS));
    act(() => host.registerApi({ ...APIS.machineSets }, replacing));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery([HEALTHY, ROLLOUTS]);
    expect(rowNames()).toEqual([WORKERS]);
  });

  it("say Empty with the words of the spec once the list is ready with no row, the spinner of the host before, and give the host no words of the page while a MachineSet is a row", async () => {
    const stores = serving();

    select([HEALTHY]);
    render(pageOf());
    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(lastLayout().tableProps.noItems).toBeUndefined();
    expect(headerText()).not.toMatch(/\d+ items?/);

    await loadEvery([HEALTHY]);

    expect(screen.getByTestId("capi-machine-sets-empty").textContent).toBe("No MachineSets in the selected namespaces");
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

  it("say Restricted once in the place of the rows, with the permission on machinesets, and not counted in the header", async () => {
    const stores = serving();

    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    stores.machineSets &&
      (stores.machineSets.failures = [refusal("machinesets", HEALTHY), refusal("machinesets", ROLLOUTS)]);
    await loadEvery([HEALTHY, ROLLOUTS], ["MachineSet"]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /You may not list the MachineSets of the namespaces that the filter selects/,
    );
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /get, list and watch on machinesets of cluster.x-k8s.io/,
    );
    expect(within(screen.getByTestId("host-header")).getByTestId("capi-machine-sets-not-counted").textContent).toBe(
      "not counted",
    );
  });

  it("say Partial over the list when rows remain, and Failed in the place of the rows, with the error of the client of the host, when every namespace failed", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    stores.machineSets && (stores.machineSets.failures = [refusal("machinesets", ROLLOUTS)]);
    await loadEvery([HEALTHY, ROLLOUTS]);

    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(/The MachineSets could not all be read/);
    expect(rowNames()).toEqual([WORKERS]);
    cleanup();

    const again = serving();

    select([HEALTHY, ROLLOUTS]);
    render(pageOf());
    again.machineSets &&
      (again.machineSets.failures = [refusal("machinesets", HEALTHY), new Error("Failed to load: timeout")]);
    await loadEvery([HEALTHY, ROLLOUTS], ["MachineSet"]);

    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/The MachineSets could not be read/);
    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/timeout/);
  });

  it("keep the rows of a refresh that failed, the reload after a 410, and say over them when and why until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened();

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.machineSets?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(rowNames()).toEqual(ORDER);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(
      /The MachineSets could not be read again, at/,
    );
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/socket hang up/);

    act(() => stores.machineSets?.recoverReload());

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

    act(() => stores.machineSets?.set([]));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-notice-list-not-followed")).toBeDefined();
  });

  it("say over the list which kinds the page read once and does not follow, past the budget of its watches, the MachineSets among those that it follows (SPEC-0004, P19, P34)", async () => {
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

    // Four kinds in 50 namespaces are the 200 watches of a page: the MachineSets, whose list this is, then the first
    // three of the kinds of their context, in the order of the page.
    expect(rowNames()).toEqual([WORKERS]);
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toMatch(
      /^The MachineHealthChecks and the DevMachineTemplate objects were read once, at \S+, and are not followed.*6 kinds in 50 namespaces.*Select 33 namespaces or fewer/,
    );
    expect(screen.queryByTestId("capi-notice-list-not-followed")).toBeNull();
  });

  it("read the context of the frame from the one store that the frame builds for it, also when the page mounts twice, and never load, register or subscribe it (P34)", () => {
    serving();
    render(<StrictMode>{pageOf()}</StrictMode>);
    cleanup();
    render(pageOf());

    // The stores of the read of the providers, which the page holds, are the read's own (SPEC-0006, P20), and those of
    // the events (SPEC-0017, P2) and of a MachineSet outside the filter (P13) are of the details that the cases before
    // this one opened. A test file is one frame: every case above and below shares this one store.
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

// The page is bound by the budget of the watches of a page as every other (SPEC-0004, P19): the MachineSets, whose rows
// it shows, and the four kinds of their context take the 200 watches of the budget in 40 namespaces, and, with the kind
// of the infrastructure templates that they name, the last that it follows, in 33. What it says of a kind that it reads
// once past them is a case of its states, above.
describe("the budget of the watches of the page (SPEC-0004, P19, P34; SPEC-0009, What the view reads)", () => {
  // The namespaces that each store of the page was asked, load by load, for the stores that were asked any.
  const askedOf = (stores: Stores) =>
    Object.fromEntries(
      Object.values(stores)
        .filter((store) => store.loadAll.mock.calls.length > 0)
        .map((store) => [store.api.kind, store.loadAll.mock.calls.map(([options]) => options?.namespaces)]),
    );

  it("reads every namespace over the whole cluster in the place of those of the filter, once the kind of template that a MachineSet names takes the page past it, with no word of it, and lists and counts nothing of a namespace that the filter does not select, whose details read it by themselves", async () => {
    const stores = serving();
    // Five kinds in 40 namespaces are 200 watches, and six 240.
    const filter = [HEALTHY, ...more(39)];
    const known = [...filter, ROLLOUTS, "default"];
    const param = detailsParam();
    const rows = () => screen.getAllByTestId("host-row").map((row) => row.innerHTML);

    hold(stores, ["healthy", "rollout-states"]);
    selectAmong(known, [HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["DevMachineTemplate"]);

    const alone = rows();

    cleanup();
    for (const store of Object.values(stores)) store.loadAll.mockClear();
    selectAmong(known, filter);
    render(pageOf(param));
    await loadEvery(filter);
    // The kind of the templates joined, and the layout mounted again, which loads every store anew.
    await loadEvery(filter);

    expect(askedOf(stores)).toEqual({
      MachineSet: [filter, known],
      Cluster: [filter, known],
      MachineDeployment: [filter, known],
      Machine: [filter, known],
      MachineHealthCheck: [filter, known],
      DevMachineTemplate: [known],
    });
    // The store of the page holds the MachineSets of the two namespaces, and the page shows that of the filter alone.
    expect(stores.machineSets?.items).toHaveLength(ORDER.length);
    expect(rowNames()).toEqual([WORKERS]);
    expect(rows()).toEqual(alone);
    expect(headerText()).toMatch(/^Machine Sets1 item/);
    expect(document.querySelectorAll('[data-testid^="capi-notice-"]')).toHaveLength(0);

    // The details of one of the others are not opened from the store of the page, though it holds it: they read its
    // namespace through stores of their own (P13), which a cluster that answers nothing of it leaves with no object.
    const built = host.builtStores.length;

    act(() => param.set(`${ROLLOUTS}/${ON_DELETE_NEW}`));
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);

    const own = withoutProvidersRead(host.builtStores.slice(built)) as unknown as {
      api: { kind: string };
      loadAll: ReturnType<typeof vi.fn>;
    }[];

    expect(title()).toBe(`MachineSet: ${ON_DELETE_NEW}`);
    expect(own.map((store) => store.api.kind).sort()).toEqual(["MachineSet", ...CONTEXT_KINDS].sort());
    for (const store of own) {
      expect(store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces)).toEqual([
        [ROLLOUTS],
      ]);
    }
    expect(screen.getByTestId("capi-details-not-found")).toBeDefined();
  });

  it("reads no kind of template that a MachineSet of a namespace outside the filter alone names, though the store of the page holds it", async () => {
    const stores = serving();
    // Five kinds in 41 namespaces are 205 watches.
    const filter = more(41);
    const known = [...filter, HEALTHY, "default"];

    hold(stores, ["healthy"]);
    selectAmong(known, filter);
    render(pageOf());
    await loadEvery(filter);
    await loadEvery(filter);

    expect(stores.machineSets?.items.map((item) => item.getName())).toEqual([WORKERS]);
    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["MachineSet", ...CONTEXT_KINDS]);
    // Each of them every namespace, in every load, which is what brings the one outside the filter into the stores.
    expect(askedOf(stores)).toEqual(
      Object.fromEntries(["MachineSet", ...CONTEXT_KINDS].map((kind) => [kind, [known, known]])),
    );
    expect(host.crdGet).not.toHaveBeenCalled();
    expect(rowNames()).toEqual([]);
  });
});

describe("a kind of the context that the user may not list (SPEC-0004, P25; SPEC-0009, The states that are not the happy one, Restricted)", () => {
  // The page with a kind of a set refused.
  async function refused(kind: keyof typeof STORES, resource: string, group?: string, state = "rolling-out") {
    const stores = serving();
    const namespace = `freelens-capi-${state}`;

    hold(stores, [state]);
    select([namespace]);
    render(pageOf());
    await loadEvery([namespace], ["MachineSet"]);

    const store = stores[STORES[kind]];

    if (store === undefined) throw new Error(`No store of ${kind}`);
    store.failures = [refusal(resource, namespace, group)];
    await loadEvery([namespace], EVERY_KIND);
    return stores;
  }

  const LEFT_OUT = "Until they can be read, the MachineSets of those namespaces are evaluated without them";

  it.each([
    [
      "Cluster",
      "clusters",
      `${LEFT_OUT}, which the status model notes: their pause is not read, and the Cluster column is text.`,
    ],
    [
      "MachineDeployment",
      "machinedeployments",
      "Until they can be read, for the MachineSets of those namespaces the MachineDeployment column is text, and their revision carries no word.",
    ],
    [
      "Machine",
      "machines",
      `${LEFT_OUT}, which the status model notes: their activities read Unknown where their Machines count, never Idle.`,
    ],
    [
      "MachineHealthCheck",
      "machinehealthchecks",
      `${LEFT_OUT}, which the status model notes: the threshold of their Machines is the default of the project, 10 minutes.`,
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
        words,
      ]);
      expect(rowNames()).toHaveLength(2);
      expect(textOf(ROLLED_OLD, "replicas")).toBe("2/2");
      expect(cellOf(ROLLED_OLD, "health").dataset.word).toBe("Healthy");
    },
  );

  it("shows the Cluster as text, with why, without the Clusters, and who sets the replicas all the same (P8)", async () => {
    await refused("Cluster", "clusters");

    expect(within(rowOf(ROLLED_OLD)).queryByTestId("capi-machine-set-cluster-link")).toBeNull();
    expect(textOf(ROLLED_OLD, "cluster")).toBe(ROLLING);
    expect(tooltipOf(ROLLED_OLD, "cluster").textContent).toBe(
      "The Clusters of this namespace could not be read, and are held back until a load of them ends well.",
    );
    expect(linesOf(ROLLED_OLD, "replicas")[0]).toBe("Desired: 2 Machines, set by its MachineDeployment");
  });

  it("shows the MachineDeployment as text, with why, and the revision with no word, without the MachineDeployments, never Stand-alone and never a guess (P4, P11)", async () => {
    const why =
      "The MachineDeployments of this namespace could not be read, and are held back until a load of them ends well.";

    await refused("MachineDeployment", "machinedeployments");

    for (const [name, revision] of [
      [ROLLED_NEW, "2"],
      [ROLLED_OLD, "1"],
    ]) {
      expect(within(rowOf(name)).queryByTestId("capi-machine-set-machine-deployment-link")).toBeNull();
      expect(textOf(name, "machine-deployment")).toBe(ROLLED);
      expect(linesOf(name, "machine-deployment")).toEqual([ROLLED, why]);
      expect(textOf(name, "revision")).toBe(revision);
      expect(linesOf(name, "revision")).toEqual([why]);
    }
  });

  it("reads Unknown in the Activity of a MachineSet at rest, never Idle, without the Machines", async () => {
    await refused("Machine", "machines", undefined, "healthy");

    expect(activitiesOf(WORKERS)).toEqual(["Unknown"]);
    expect(cellOf(WORKERS, "health").dataset.word).toBe("Healthy");
  });

  it("says the permission alone for the infrastructure templates, which no cell shows, and changes no row", async () => {
    await refused("DevMachineTemplate", "devmachinetemplates", "infrastructure.cluster.x-k8s.io");

    const notice = screen.getByTestId("capi-notice-kind-DevMachineTemplate");

    expect(notice.textContent).toMatch(/The DevMachineTemplate objects could not all be read/);
    expect([...notice.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      `devmachinetemplates.infrastructure.cluster.x-k8s.io is forbidden: cannot list resource "devmachinetemplates" in the namespace "${ROLLING}"`,
      "Reading them takes get, list and watch on devmachinetemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
    expect(activitiesOf(ROLLED_NEW)).toEqual(["Provisioning"]);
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
  // filter on that of `healthy`, with the details of its MachineSet open.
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
    expect(within(rowOf(WORKERS)).queryByTestId("capi-machine-set-stale")).toBeNull();
    expect(
      screen.queryAllByRole("status").filter((notice) => notice.dataset.testid?.startsWith("capi-notice-")),
    ).toEqual([]);
    expect(screen.getAllByTestId("capi-details-providers-held").map((line) => line.textContent)).toEqual([
      "The Deployments of the providers could not be read.deployments.apps is forbiddenReading them takes list and watch on deployments of apps.",
    ]);
  });
});

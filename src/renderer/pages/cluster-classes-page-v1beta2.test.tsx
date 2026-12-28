// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  CLUSTER_CLASSES_ORDER,
  EXPECTED_CLUSTER_CLASSES,
  TOPOLOGY_STATES,
} from "../../../integration/__tests__/cluster-class-expectations";
import { classRowProblems } from "../../../integration/__tests__/cluster-classes-checks";
import {
  CLUSTER_CLASS_COLUMNS,
  CLUSTER_CLASS_LIST,
  classSectionTestId,
  clusterClassDetailsOf,
  clusterClassDrawer,
  clusterClassRow,
  clusterClassRows,
} from "../../../integration/__tests__/cluster-classes-page";
import { listedRows } from "../../../integration/__tests__/list-search";
import { locatorOf } from "../../../test/dom-locator";
import { CAPTURE, fixtureSet, fixtureSetWithClass, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, definition, FakeStore, hostObject, serve, TREE_APIS } from "../../../test/host-stores";
import { withoutProvidersRead } from "../../../test/provider-sources";
import { withMetadata, withSpec } from "../../../test/status-objects";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { ClusterClassesPage, ClusterClassPageSource, COLUMNS, TABLE_ID } from "./cluster-classes-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { Frame, Locator } from "playwright";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { StubApi } from "../../../test/freelens-extensions";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0012, "Tests", "Unit", `cluster-classes-page-v1beta2.test.tsx`: the props that the layout of the
// host gets, the reads through the adapters of the page, the ClusterClasses, the Clusters and the templates of the
// providers, with no template of the kubeadm providers and no definition read (P8, P13), the rows of the
// fixtures in the default order of P5, the Clusters cell with its door to the page of the Clusters (P4), the four cases
// of SPEC-0004, P20 for the kind ClusterClass, the states that are not the happy one, with the words of the Empty state
// on the feature gate, the Clusters refused, the spinner in the place of what a read that is pending would say, the
// time that a result of the status model names, the budget of the watches of the page (SPEC-0004, P19), the read of the
// providers, the details that the name opens, with their states, their focus (SPEC-0004, P6, P13, P15) and the events of
// the class (SPEC-0017, P1), the links of their templates (P13), those of a class outside the namespaces of the filter,
// or over a page that does not follow every kind that it reads, through stores of their own (P14; SPEC-0004, P19), and
// the reads that the page publishes. The values of the cells have their cases in `cluster-class-cells.test.ts`, and the
// sections of the details theirs in `cluster-class-details.test.tsx`, on every set of the fixtures.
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
const TOPOLOGY = "freelens-capi-topology-states";
const SHARED = "freelens-capi-topology-shared-class";
const PROVISIONING = "freelens-capi-provisioning";

// The classes of `healthy` and of `topology-states`, in the default order of P5: the name, then the namespace.
const ORDER = [
  "quick-start",
  "topology-call-failed",
  "topology-conflict",
  "topology-full",
  "topology-old-reference",
  "topology-older-generation",
];
const FIRST = `${HEALTHY}/quick-start`;
const FULL = `${TOPOLOGY}/topology-full`;
const OLD_REFERENCE = `${TOPOLOGY}/topology-old-reference`;

const CLASS_DEFINITION = definition("clusterclasses.cluster.x-k8s.io", "cluster.x-k8s.io", "ClusterClass");
const EVERY_DEFINITION = [...DEFINITIONS, CLASS_DEFINITION];

// The parameter `details` of the page as the host gives it, with its writes recorded.
function detailsParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

function pageOf(param = detailsParam()) {
  return (
    <ClusterClassesPage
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

type Stores = Partial<Record<ApiName, FakeStore>>;

// The host of a cluster that serves Cluster API, the ClusterClasses among its definitions.
const serving = (definitions = EVERY_DEFINITION): Stores => serve(undefined, definitions);

// A change of the objects of the fixtures, for what no set of them holds.
type Change = (object: KubeObject) => KubeObject;

// The objects of some states of the fixtures in the stores of the host, as it holds them: each once, the class of
// topology-states that the set of topology-shared-class comes with among them.
function hold(stores: Stores, states: readonly string[], change: Change = (object) => object) {
  const objects = [
    ...new Map(
      states
        .flatMap((state) => fixtureSetWithClass(state))
        .map((object) => [`${object.kind}/${object.metadata.namespace}/${object.metadata.name}`, object]),
    ).values(),
  ];

  for (const [kind, name] of [
    ["ClusterClass", "clusterClasses"],
    ["Cluster", "clusters"],
  ] as const) {
    stores[name]?.set(
      ofKind<KubeObject>(objects, kind).map((object) =>
        hostObject(change(object) as unknown as Record<string, unknown>),
      ),
    );
  }
}

const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";

// The API of a kind of template at one version, as the host registers it, and the templates of these states in a store
// of the host for each API.
const templateApi = (group: string, version: string, kind: string): StubApi => {
  const plural = `${kind.toLowerCase()}s`;

  return {
    kind,
    apiVersionWithGroup: `${group}/${version}`,
    apiBase: `/apis/${group}/${version}/${plural}`,
    apiResource: plural,
    isNamespaced: true,
  };
};
const DEV_CLUSTERS_API = templateApi(INFRASTRUCTURE, "v1beta2", "DevClusterTemplate");

function holdTemplates(apis: readonly StubApi[], states: readonly string[]): FakeStore[] {
  const objects = states.flatMap((state) => fixtureSetWithClass(state));

  return apis.map((api) => {
    const store = new FakeStore(api);

    store.set(
      ofKind<KubeObject>(objects, api.kind)
        .filter(({ apiVersion }) => apiVersion === api.apiVersionWithGroup)
        .map((object) => hostObject(object as unknown as Record<string, unknown>)),
    );
    host.registerApi(api, store);
    return store;
  });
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
  // The value of the parameter of the page.
  readonly details?: string;
}

// The page with the ClusterClasses of the states read, those of `healthy` and of `topology-states` when the case names
// none, every store loaded.
async function opened({ states = ["healthy", "topology-states"], change, details = "" }: Opening = {}) {
  const namespaces = states.map((state) => `freelens-capi-${state}`);
  const stores = serving();
  const param = detailsParam(details);

  hold(stores, states, change);
  select(namespaces);
  render(pageOf(param));
  await loadEvery(namespaces);
  return { stores, param, namespaces };
}

// The rows, by the name of their class, and one of them: a name that two namespaces hold is not among these sets.
function rowNames(): string[] {
  return screen.queryAllByTestId("host-row").map((row) => within(row).getByTestId("capi-class-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-class-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

// A cell of a row, by its test id, and its tooltip.
const cellOf = (name: string, cell: string) => within(rowOf(name)).getByTestId(`capi-class-${cell}`);
const textOf = (name: string, cell: string) => cellOf(name, cell).textContent;
const tooltipOf = (name: string, cell: string) => cellOf(name, `${cell}-tooltip`);

// The object of a row, as the layout holds it.
function itemOf(name: string): HostObject {
  const found = lastLayout().items.find((item) => item.getName() === name);

  if (found === undefined) throw new Error(`No item ${name}`);
  return found;
}

function nameOf(address: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-cluster-class]")].find(
    (button) => button.dataset.capiClusterClass === address,
  );

  if (found === undefined) throw new Error(`No name ${address}`);
  return found;
}

function title(): string | null {
  return within(screen.getByTestId("capi-cluster-class-details")).getByTestId("host-drawer-title").textContent;
}

// The sections that the details of a class show, in their order, by the last word of the test id of each.
const SECTIONS = [
  "capi-details-section-metadata",
  "capi-details-section-status",
  ...[
    "clusters",
    "versions",
    "infrastructure",
    "control-plane",
    "workers",
    "availability-gates",
    "variables",
    "patches",
  ].map((section) => `capi-class-details-${section}`),
  "capi-details-section-conditions",
  "capi-details-section-events",
];

function sectionsShown(): string[] {
  return [
    ...screen.getByTestId("capi-cluster-class-details-view").querySelectorAll<HTMLElement>("[data-testid]"),
  ].flatMap(({ dataset: { testid = "" } }) =>
    SECTIONS.includes(testid) ? [testid.replace(/^capi-(details-section|class-details)-/, "")] : [],
  );
}

const headerText = () => screen.getByTestId("host-header").textContent;

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (SPEC-0012, The list; SPEC-0004, P5, P19)", () => {
  it("gets no selection, no menu of the host but an empty cell of the menu in each row, no remove button, the details of the extension on a click, the id of its list and the Name column as its default sort (P5)", async () => {
    await opened();

    const props = lastLayout();
    const [row] = screen.getAllByTestId("host-row");

    expect(props.tableId).toBe(TABLE_ID);
    expect(props.tableId).toBe("clusterApiClusterClassesTable");
    expect(props.renderHeaderTitle).toBe("Cluster Classes");
    expect(props.isSelectable).toBe(false);
    expect((props.renderItemMenu as (item: HostObject) => unknown)(props.items[0])).toBeNull();
    expect(within(row).getByTestId("host-row-menu").childNodes).toHaveLength(0);
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(screen.queryByTestId("host-remove")).toBeNull();
    expect(props.hasDetailsView).toBeUndefined();
    expect(props.onDetails).toBeTypeOf("function");
    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "name", orderBy: "asc" });
  });

  it("gets a title for each column in a flat badge of the host, the ten columns of the spec in their order, each with a callback that sorts it (SPEC-0004, P7)", async () => {
    expect(COLUMNS.map(({ id }) => id)).toEqual([
      "name",
      "namespace",
      "clusters",
      "infrastructure",
      "control-plane",
      "workers",
      "activity",
      "condition",
      "status",
      "age",
    ]);
    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      [
        "Name",
        "Namespace",
        "Clusters",
        "Infrastructure",
        "Control plane",
        "Workers",
        "Activity",
        "Condition",
        "Status",
        "Age",
      ].map((text) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-cluster-classes-head", children: text },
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

  it("gets as its stores the adapters of the ClusterClasses, of the Clusters and, once the classes are read, of the templates of the providers that they name, no template of the kubeadm providers among them, reads no definition by its name, and loads nothing itself (The reads, P8, P13)", async () => {
    // Three of the kinds that the classes of the two sets name have a definition with the labels of the release and a
    // store: the page reads that of the infrastructure provider alone.
    const templates = [
      ["kubeadmconfigtemplates", "bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate", "bootstrap-kubeadm"],
      [
        "kubeadmcontrolplanetemplates",
        "controlplane.cluster.x-k8s.io",
        "KubeadmControlPlaneTemplate",
        "control-plane-kubeadm",
      ],
      ["devmachinetemplates", "infrastructure.cluster.x-k8s.io", "DevMachineTemplate", "infrastructure-docker"],
    ] as const;
    const stores = serving([
      ...EVERY_DEFINITION,
      ...templates.map(([plural, group, kind, provider]) =>
        definition(`${plural}.${group}`, group, kind, {
          "cluster.x-k8s.io/v1beta2": "v1beta2",
          "cluster.x-k8s.io/provider": provider,
        }),
      ),
    ]);
    const others = templates.map(([plural, group, kind]) => {
      const api = {
        ...TREE_APIS.kubeadmConfigTemplates,
        kind,
        apiVersionWithGroup: `${group}/v1beta2`,
        apiBase: `/apis/${group}/v1beta2/${plural}`,
      };
      const store = new FakeStore(api);

      host.registerApi(api, store);
      return store;
    });

    hold(stores, ["healthy", "topology-states"]);
    select([HEALTHY, TOPOLOGY]);
    render(pageOf());
    // The page loads and subscribes nothing itself: the layout does, through the host (SPEC-0004, P19).
    for (const store of Object.values(stores)) {
      expect(store?.loadAll).not.toHaveBeenCalled();
      expect(store?.subscribe).not.toHaveBeenCalled();
    }
    expect(lastLayout().subscribeStores).toBeUndefined();

    const mounts = host.layoutMounts;

    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["ClusterClass", "Cluster"]);
    await loadEvery([HEALTHY, TOPOLOGY]);
    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["ClusterClass", "Cluster", "DevMachineTemplate"]);
    // The set of the stores is the key of the layout, which mounts again with the kind that joined (SPEC-0004, P19).
    expect(host.layoutMounts).toBe(mounts + 1);
    expect(rowNames()).toEqual(ORDER);
    for (const store of others) {
      expect(store.loadAll).not.toHaveBeenCalled();
      expect(store.subscribe).not.toHaveBeenCalled();
    }

    host.crdGet.mockResolvedValue(CLASS_DEFINITION);
    await act(async () => {
      runInAction(() => {
        host.crdStore.items = [];
        host.crdStore.failedLoading = true;
      });
    });
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("searches the fields that getSearchFields() of the host gives and the words of the row, the Clusters that use the class among them (P5)", async () => {
    await opened();

    const { searchFilters } = lastLayout();
    const [fields, words] = searchFilters;

    expect(searchFilters).toHaveLength(2);
    expect(fields(itemOf("quick-start"))).toEqual(itemOf("quick-start").getSearchFields());
    expect(words(itemOf("quick-start"))).toEqual(
      expect.arrayContaining([HEALTHY, "DevClusterTemplate", "default-worker", "Healthy", "Idle"]),
    );
    expect(words(itemOf("topology-full"))).not.toContain(HEALTHY);
    expect(words(itemOf("topology-old-reference"))).toContain("Degraded");
  });
});

describe("the rows of the list (SPEC-0012, The list, P4 to P6)", () => {
  // The rows sorted by the callback of a column, as the table of the host sorts them, an array by its first value that
  // differs, from the reverse of the default order, so that a callback that sorts nothing shows.
  function sortedBy(column: string): string[] {
    const { items, sortingCallbacks } = lastLayout();
    const keyOf = (item: HostObject) => [sortingCallbacks[column](item)].flat() as (string | number)[];

    return [...items]
      .reverse()
      .sort((one, other) => {
        const [mine, theirs] = [keyOf(one), keyOf(other)];
        const index = mine.findIndex((value, at) => value !== theirs[at]);

        return index === -1 ? 0 : mine[index] < theirs[index] ? -1 : 1;
      })
      .map((item) => item.getName());
  }

  it("are those of the fixtures, by name, with the cells of the row, each in its place", async () => {
    await opened();

    expect(rowNames()).toEqual(ORDER);
    expect(headerText()).toContain("6 items");
    expect(within(rowOf("topology-full")).getByTestId("host-namespace").textContent).toBe(TOPOLOGY);
    expect(textOf("topology-full", "clusters-link")).toBe("1");
    expect(textOf("topology-full", "infrastructure")).toBe("DevClusterTemplate");
    expect(textOf("topology-full", "control-plane")).toBe("KubeadmControlPlaneTemplate");
    expect(textOf("topology-full", "workers")).toBe("2 MachineDeployment classes, 1 MachinePool class");
    expect(cellOf("topology-full", "activity").dataset.word).toBe("Idle");
    expect(cellOf("topology-full", "health").dataset.word).toBe("Healthy");
    expect(textOf("topology-full", "status")).toBe("VariablesReady");
    expect(cellOf("topology-conflict", "health").dataset.word).toBe("Unhealthy");
    expect(textOf("topology-older-generation", "stale")).toBe("stale");
  });

  it("say in their tooltips the whole of what a cell cuts or counts, a line of each", async () => {
    await opened();

    const linesOf = (cell: string) =>
      [...tooltipOf("topology-old-reference", cell).querySelectorAll("div div")]
        .filter((line) => line.children.length === 0)
        .map((line) => line.textContent);

    expect(linesOf("control-plane")).toEqual([
      "KubeadmControlPlaneTemplate topology-old-reference-control-plane",
      "controlplane.cluster.x-k8s.io/v1beta1",
      "Machines: DevMachineTemplate topology-full-control-plane",
    ]);
    expect(linesOf("status")).toEqual([
      "The following templateRefs are not using the latest apiVersion:",
      "* KubeadmControlPlaneTemplate topology-old-reference-control-plane: current: v1beta1, latest: v1beta2",
    ]);
    expect(linesOf("clusters")).toEqual([
      "No Cluster of the namespaces read uses this class",
      `counted in the namespaces ${HEALTHY} and ${TOPOLOGY}`,
    ]);
    expect(tooltipOf("topology-old-reference", "name").textContent).toBe("topology-old-reference");
  });

  it("say N/A and not written yet for the Status of a class with no status, and the words of a class that is deleting in the place of its health", async () => {
    await opened({ states: ["no-status"] });

    expect(textOf("freelens-capi-no-status", "status")).toBe("N/A");
    expect(tooltipOf("freelens-capi-no-status", "status").textContent).toBe("not written yet");
    expect(cellOf("freelens-capi-no-status", "health").dataset.word).toBe("Unknown");
    cleanup();

    await opened({
      states: ["healthy"],
      change: (object) =>
        object.kind === "ClusterClass" ? withMetadata(object, { deletionTimestamp: "2025-12-31T23:59:50Z" }) : object,
    });
    expect(rowOf("quick-start").textContent).toContain("N/A");
    expect(tooltipOf("quick-start", "health").textContent).toBe("No health: the ClusterClass is deleting");
    expect(cellOf("quick-start", "activity").dataset.word).toBe("Deleting");
  });

  it("sort by each column on what it shows, the Clusters and the Workers by their numbers, the Age as the host does", async () => {
    await opened();

    expect(sortedBy("name")).toEqual(ORDER);
    expect(sortedBy("namespace")[0]).toBe("quick-start");
    expect(sortedBy("clusters").slice(-2).sort()).toEqual(["quick-start", "topology-full"]);
    expect(sortedBy("workers").slice(-2)).toEqual(["quick-start", "topology-full"]);
    // The two Unhealthy ones, which compare equal, then the Degraded one.
    expect(sortedBy("condition").slice(0, 3)).toEqual([
      "topology-conflict",
      "topology-call-failed",
      "topology-old-reference",
    ]);
    expect(sortedBy("status")[0]).toBe("topology-old-reference");

    const { items, sortingCallbacks } = lastLayout();

    expect(items.map((item) => sortingCallbacks.age(item))).toEqual(items.map((item) => -item.getCreationTimestamp()));
    expect(items.map((item) => sortingCallbacks.infrastructure(item))).toEqual(ORDER.map(() => "DevClusterTemplate"));
    expect(items.map((item) => sortingCallbacks.controlPlane(item))).toEqual(
      ORDER.map(() => "KubeadmControlPlaneTemplate"),
    );
    expect(new Set(items.map((item) => sortingCallbacks.activity(item))).size).toBe(1);
  });

  it("sort a class that names no template after every kind, in both columns of the templates", async () => {
    // The last of the default order, which the callback of a column that says nothing of it would leave first.
    const none = ORDER[ORDER.length - 1];

    await opened({
      change: (object) =>
        object.metadata.name === none
          ? withSpec(object, { infrastructure: undefined, controlPlane: undefined })
          : object,
    });

    expect(textOf(none, "infrastructure")).toBe("N/A");
    expect(textOf(none, "control-plane")).toBe("N/A");
    expect(sortedBy("infrastructure").at(-1)).toBe(none);
    expect(sortedBy("controlPlane").at(-1)).toBe(none);
  });

  it("order two classes of one name by their namespaces", async () => {
    await opened({ states: ["provisioning", "healthy"] });

    expect(lastLayout().items.map((item) => lastLayout().sortingCallbacks.name(item))).toEqual(
      expect.arrayContaining([
        ["quick-start", HEALTHY],
        ["quick-start", PROVISIONING],
      ]),
    );
  });
});

describe("the Clusters of a class on the page (SPEC-0012, P4)", () => {
  it("are a button that opens the page of the Clusters with the filter by the class alone, stops the click, and says what it opens", async () => {
    const { param } = await opened();
    const link = cellOf("quick-start", "clusters-link") as HTMLButtonElement;

    expect(link.tagName).toBe("BUTTON");
    expect(link.type).toBe("button");
    expect(link.getAttribute("aria-label")).toBe("Open the 1 Cluster of the ClusterClass quick-start");
    expect(link.dataset.capiOpens).toBe(`class:${FIRST}`);

    fireEvent.click(link);

    expect(host.navigateExtension.mock.calls).toEqual([["clusters", { class: FIRST }]]);
    // The row, whose click opens the details, did not get it.
    expect(param.set).not.toHaveBeenCalled();
    expect(screen.queryByTestId("capi-cluster-class-details")).toBeNull();
  });

  it("are 0 as text, which opens nothing, for a class that no Cluster names", async () => {
    await opened();

    expect(textOf("topology-conflict", "clusters")).toBe("0");
    expect(within(rowOf("topology-conflict")).queryByTestId("capi-class-clusters-link")).toBeNull();
  });

  it("count a Cluster of another namespace that names the class, and say its namespace", async () => {
    await opened({ states: ["topology-shared-class", "topology-states"], change: (object) => object });

    expect(textOf("topology-full", "clusters-link")).toBe("2");
    expect(tooltipOf("topology-full", "clusters").textContent).toContain(`${SHARED}/${SHARED} and ${TOPOLOGY}`);
  });

  it("are the spinner of the host while the Clusters load, and sort after every class that is counted, with every other cell drawn", async () => {
    const stores = serving();

    hold(stores, ["healthy", "topology-states"]);
    select([HEALTHY, TOPOLOGY]);
    render(pageOf());
    await loadEvery([HEALTHY, TOPOLOGY], ["ClusterClass"]);

    const row = rowOf("quick-start");

    expect(within(row).getByTestId("capi-class-clusters-pending")).toBeDefined();
    expect(within(row).queryByTestId("capi-class-clusters")).toBeNull();
    expect(lastLayout().sortingCallbacks.clusters(itemOf("quick-start"))).toBe(Number.MAX_SAFE_INTEGER);
    // The model of a class takes no Cluster: its marks do not wait for them.
    expect(cellOf("quick-start", "health").dataset.word).toBe("Healthy");

    await loadEvery([HEALTHY, TOPOLOGY], ["Cluster"]);
    expect(within(rowOf("quick-start")).queryByTestId("capi-class-clusters-pending")).toBeNull();
    expect(textOf("quick-start", "clusters-link")).toBe("1");
  });

  it("are Not counted, never 0, when the Clusters are refused, with a notice over the list that says what the rows leave out", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    stores.clusters && (stores.clusters.failures = [refusal("clusters", HEALTHY)]);
    await loadEvery([HEALTHY]);

    expect(rowNames()).toEqual(["quick-start"]);
    expect(textOf("quick-start", "clusters")).toBe("Not counted");
    expect(within(rowOf("quick-start")).queryByTestId("capi-class-clusters-link")).toBeNull();
    expect(tooltipOf("quick-start", "clusters").textContent).toContain(
      `The Clusters of the namespace ${HEALTHY} could not be read, and are held back until a load of them ends well.`,
    );
    expect(lastLayout().sortingCallbacks.clusters(itemOf("quick-start"))).toBe(Number.MAX_SAFE_INTEGER);
    expect(
      [...screen.getByTestId("capi-notice-kind-Cluster").querySelectorAll("p")].map((line) => line.textContent),
    ).toEqual([
      `clusters.cluster.x-k8s.io is forbidden: cannot list resource "clusters" in the namespace "${HEALTHY}"`,
      "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the Clusters of those namespaces that use the ClusterClasses are not counted, and the search does not find a ClusterClass by them.",
    ]);
    expect(cellOf("quick-start", "health").dataset.word).toBe("Healthy");
  });

  it("are Not counted on a cluster that serves no Clusters at v1beta2", async () => {
    const stores = serve(["clusterClasses"], EVERY_DEFINITION);

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);

    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["ClusterClass"]);
    expect(textOf("quick-start", "clusters")).toBe("Not counted");
    expect(tooltipOf("quick-start", "clusters").textContent).toBe(
      "This cluster serves no Clusters at cluster.x-k8s.io/v1beta2.",
    );
  });
});

describe("the clock of the page (SPEC-0003, What it takes and returns)", () => {
  it("evaluates the Clusters of a class again at the time that a result of theirs names", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);
    await opened({ states: ["provisioning"] });

    // The page draws the class again when the first provisioning of its Cluster is over the 30 minutes that the model
    // gives it from 23:59:34: the layout gets its props anew.
    const calls = layout.mock.calls.length;

    act(() => {
      vi.advanceTimersByTime(29 * 60 * 1000);
    });
    expect(layout.mock.calls.length).toBe(calls);
    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(layout.mock.calls.length).toBeGreaterThan(calls);
  });
});

describe("the details of the extension (SPEC-0012, The details of a ClusterClass; SPEC-0004, P6, P13, P15)", () => {
  it("make the name of a row a button, which opens the details of its class, titled as the host writes the kind, with the metadata of the host, every section that the class has something for, in the order of the spec, and the events, and stops at it", async () => {
    const { param } = await opened();
    const name = nameOf(FIRST);

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    expect(screen.queryByTestId("capi-cluster-class-details")).toBeNull();

    fireEvent.click(name);

    expect(param.get()).toBe(FIRST);
    // Once, by the button, and not again by its row.
    expect(param.set).toHaveBeenCalledTimes(1);
    expect(title()).toBe("ClusterClass: quick-start");
    expect(sectionsShown()).toEqual([
      "metadata",
      "status",
      "clusters",
      "versions",
      "infrastructure",
      "control-plane",
      "workers",
      "variables",
      "patches",
      "conditions",
      // The events of the class, which the details read as they open, come last (SPEC-0017, P1, P2).
      "events",
    ]);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.queryByTestId("capi-details-phase")).toBeNull();

    fireEvent.click(screen.getByTestId("capi-cluster-class-details-close"));

    expect(param.get()).toBe("");
    expect(param.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-cluster-class-details")).toBeNull();
  });

  it("open on a click on a row, with the health that its cells show, VariablesReady, which sums it up, and the issue", async () => {
    const { param } = await opened();

    fireEvent.click(rowOf("topology-old-reference"));

    expect(param.get()).toBe(OLD_REFERENCE);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Degraded");
    expect(screen.getByTestId("capi-details-summary").textContent).toContain("VariablesReady: True, VariablesReady");
    expect(screen.getByTestId("capi-details-section-status").textContent).toContain(
      "RefVersionsUpToDate: False, RefVersionsNotUpToDate",
    );
  });

  it("say of a class whose generation is not observed, of an older generation or paused, that the topology of its Clusters is not reconciled until the class is, in the Status section and in the tooltip of the Condition (SPEC-0003, P8)", async () => {
    const HELD = "The topology of its Clusters is not reconciled until the class is.";
    const { param } = await opened();

    expect(tooltipOf("topology-older-generation", "condition").textContent).toContain(
      `Stale: Older generation, generation 2, observed 1. ${HELD}`,
    );
    act(() => param.set(`${TOPOLOGY}/topology-older-generation`));
    expect(screen.getByTestId("capi-details-stale").textContent).toBe(
      `stale Older generation, generation 2, observed 1. ${HELD}`,
    );
    cleanup();

    const paused = (generation: number) =>
      opened({
        states: ["healthy"],
        details: FIRST,
        change: (object) =>
          object.kind === "ClusterClass"
            ? withMetadata(object, { generation, annotations: { "cluster.x-k8s.io/paused": "" } })
            : object,
      });

    await paused(2);
    expect(screen.getByTestId("capi-details-stale").textContent).toMatch(/^stale Paused.*\. The topology of its/);
    expect(tooltipOf("quick-start", "condition").textContent).toContain(HELD);
    cleanup();

    // Its generation observed, a paused class holds no topology.
    await paused(1);
    expect(screen.getByTestId("capi-details-stale").textContent).toMatch(/^stale Paused/);
    expect(document.body.textContent).not.toContain(HELD);
  });

  it("hold the names of the class and no value, no schema and no patch of it, nor does its row (P1)", async () => {
    await opened({ details: FULL });

    const drawn = `${screen.getByTestId("capi-cluster-class-details").outerHTML}${rowOf("topology-full").outerHTML}`;

    expect(drawn).toContain("registryMirror");
    expect(drawn).not.toMatch(/never-shown-|jsonPatches|openAPIV3Schema/);
    // The row holds no name of them either.
    expect(rowOf("topology-full").outerHTML).not.toMatch(/registryMirror|nodeProfile/);
  });

  it("give the focus back to the name on the close icon, on Escape, and on a click outside that leaves the focus on the body", async () => {
    await opened();
    nameOf(FIRST).focus();
    fireEvent.click(nameOf(FIRST));

    const close = screen.getByTestId("capi-cluster-class-details-close");

    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);
    expect(screen.queryByTestId("capi-cluster-class-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));

    fireEvent.click(nameOf(FULL));
    nameOf(FIRST).focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-cluster-class-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FULL));

    fireEvent.click(nameOf(FIRST));
    (document.activeElement as HTMLElement | null)?.blur();

    const heading = within(screen.getByTestId("host-header")).getByRole("heading");

    fireEvent.mouseDown(heading);
    fireEvent.click(heading);
    expect(screen.queryByTestId("capi-cluster-class-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(FIRST));
  });

  it("say that a value that is not <namespace>/<name> names no ClusterClass, and that one not found in a namespace read is not there", async () => {
    const { param } = await opened({ details: "no-slash" });

    expect(title()).toBe("ClusterClass");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no ClusterClass: the value of details is "no-slash", which is not <namespace>/<name>.',
    );

    act(() => param.set(`${HEALTHY}/gone`));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `Not found in ${HEALTHY}, which the view read`,
    );
  });

  it("show the spinner while the ClusterClasses of the namespace load, and say that they may not be listed after a refusal there, with the permission", async () => {
    const stores = serving();

    hold(stores, ["topology-states"]);
    select([HEALTHY, TOPOLOGY]);
    render(pageOf(detailsParam(FIRST)));

    expect(within(screen.getByTestId("capi-cluster-class-details")).getByTestId("capi-details-loading")).toBeDefined();

    stores.clusterClasses && (stores.clusterClasses.failures = [refusal("clusterclasses", HEALTHY)]);
    await loadEvery([HEALTHY, TOPOLOGY]);

    expect(screen.queryByTestId("capi-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toContain(
      `Not read.The namespace ${HEALTHY} cannot be read: you may not list its ClusterClasses.`,
    );
    expect(screen.getByTestId("capi-details-not-read").textContent).toContain(
      "get, list and watch on clusterclasses of cluster.x-k8s.io, in that namespace or over the whole cluster",
    );
  });

  it("keep what the details showed of a class that is not there any more, and say so", async () => {
    const { stores } = await opened({ details: FIRST });

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    act(() => stores.clusterClasses?.set([]));

    expect(screen.getByTestId("capi-details-gone").textContent).toMatch(/This ClusterClass is not there any more/);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });

  it("end with the events of the class, under the line of its newest Warning, keep them, still live, once it is not there any more, and say of a class with none that Cluster API writes none about the kind (SPEC-0017, P1, P4, P6)", async () => {
    const { stores, param } = await opened();
    const uid = itemOf("quick-start").getId();
    const eventOf = (name: string, type: string) => ({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name, namespace: HEALTHY, uid: `uid-of-${name}` },
      involvedObject: { kind: "ClusterClass", name: "quick-start", uid },
      type,
      reason: "Refused",
      message: name,
    });
    const messages = () => screen.getAllByTestId("capi-event-message").map((message) => message.textContent);
    const view = () => screen.getByTestId("capi-cluster-class-details-view");

    act(() => param.set(FULL));
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
    expect(view().firstElementChild).toBe(screen.getByTestId("capi-details-section-metadata"));
    expect(screen.getByTestId("capi-events-empty").textContent).toBe(
      "No events. Cluster API writes none about this kind; another controller may.",
    );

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

    act(() => stores.clusterClasses?.set([]));
    act(() => runInAction(() => events.items.push(eventOf("long after", "Normal"))));

    expect(view().children[1]).toBe(screen.getByTestId("capi-details-gone"));
    expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
    expect(messages()).toEqual(["before", "long after"]);
  });

  it("show the error view of the host in the details alone when they throw, leave the list, and show the details of another class once it is opened, the boundary being keyed by the address", async () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    if (metadata === undefined) throw new Error("The stub of the metadata of the host draws nothing.");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation((props) => {
      if (props.object.getName() === "quick-start") throw new TypeError("the metadata failed");
      return metadata(props);
    });
    onTestFinished(() => {
      vi.mocked(console.error).mockRestore();
      Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });

    const { param } = await opened({ details: FIRST });
    const drawer = () => within(screen.getByTestId("capi-cluster-class-details"));

    expect(drawer().getByText("TypeError: the metadata failed").className).toBe("ErrorBoundary");
    expect(rowNames()).toEqual(ORDER);

    act(() => param.set(FULL));

    expect(drawer().queryByText("TypeError: the metadata failed")).toBeNull();
    expect(drawer().getByTestId("capi-cluster-class-details-view")).toBeDefined();
  });
});

describe("the templates of the providers that a class names, in its details on the page (SPEC-0012, P8, P13)", () => {
  // The page with the classes of these states and the templates that a case serves, the details of a class open.
  async function openedWith(
    apis: readonly StubApi[],
    {
      states = ["healthy"],
      details = FIRST,
      change,
      prepare,
    }: Opening & { prepare?: (stores: FakeStore[]) => void } = {},
  ) {
    const namespaces = states.map((state) => `freelens-capi-${state}`);
    const stores = serving();
    const templates = holdTemplates(apis, states);

    hold(stores, states, change);
    prepare?.(templates);
    select(namespaces);
    render(pageOf(detailsParam(details)));
    await loadEvery(namespaces);
    // The layout mounted again with the kinds of the templates, which it now loads.
    await loadEvery(
      namespaces,
      apis.map(({ kind }) => kind),
    );
    return { stores, templates, namespaces };
  }

  const infrastructure = () => screen.getByTestId("capi-class-details-infrastructure");
  const linkOf = (section: HTMLElement) => section.querySelector("a")?.getAttribute("href");
  const hostDetails = (kind: string, name: string) =>
    `?kube-details=${encodeURIComponent(`/apis/test/${kind}/${HEALTHY}/${name}`)}`;

  it("are links to the details of the host for an object that is there, and text with why for one that is not, for a kind that was refused and for one that the host has no API for", async () => {
    await openedWith([DEV_CLUSTERS_API]);
    expect(infrastructure().textContent).toContain("DevClusterTemplate quick-start-cluster");
    expect(linkOf(infrastructure())).toBe(hostDetails("DevClusterTemplate", "quick-start-cluster"));
    // The Machines of the control plane, whose kind has no API, name what they name with why.
    expect(linkOf(screen.getByTestId("capi-class-details-control-plane"))).toBeUndefined();
    expect(screen.getByTestId("capi-class-details-control-plane").textContent).toContain(
      `the host has no API for ${INFRASTRUCTURE}/v1beta2`,
    );
    cleanup();

    await openedWith([DEV_CLUSTERS_API], { prepare: ([store]) => store.set([]) });
    expect(linkOf(infrastructure())).toBeUndefined();
    expect(infrastructure().textContent).toContain(`Not found in ${HEALTHY}, which the view read`);
    cleanup();

    await openedWith([DEV_CLUSTERS_API], {
      prepare: ([store]) => {
        store.failures = [refusal("devclustertemplates", HEALTHY, INFRASTRUCTURE)];
      },
    });
    expect(linkOf(infrastructure())).toBeUndefined();
    expect(infrastructure().textContent).toContain("Not read.");
    expect(infrastructure().textContent).toContain(`get, list and watch on devclustertemplates of ${INFRASTRUCTURE}`);
    // The notice over the list says the same kind, and what the details show meanwhile.
    expect(
      screen
        .queryAllByRole("status")
        .filter((notice) => notice.dataset.testid?.startsWith("capi-notice-"))
        .map((notice) => notice.textContent),
    ).toEqual([
      expect.stringContaining(
        "the details of the ClusterClasses of those namespaces show a template of this kind as text",
      ),
    ]);
  });

  it("link each class to the object at the version of its own reference, a version that is not the listed one among them, with a store for each version", async () => {
    const older = templateApi(INFRASTRUCTURE, "v1beta1", "DevClusterTemplate");
    const change: Change = (object) => {
      if (object.kind !== "ClusterClass" || object.metadata.name !== "topology-conflict") return object;

      const copy = structuredClone(object) as KubeObject & {
        spec: { infrastructure: { templateRef: { apiVersion: string; name: string } } };
      };

      copy.spec.infrastructure.templateRef.apiVersion = `${INFRASTRUCTURE}/v1beta1`;
      return copy;
    };
    const at = (version: string) => (store: FakeStore) =>
      store.set([
        hostObject({
          apiVersion: `${INFRASTRUCTURE}/${version}`,
          kind: "DevClusterTemplate",
          metadata: {
            name: "topology-full-cluster",
            namespace: TOPOLOGY,
            selfLink: `/apis/${INFRASTRUCTURE}/${version}/devclustertemplates/topology-full-cluster`,
          },
        }),
      ]);
    const prepare = ([newerStore, olderStore]: FakeStore[]) => {
      at("v1beta2")(newerStore);
      at("v1beta1")(olderStore);
    };
    const linkAt = (version: string) =>
      `?kube-details=${encodeURIComponent(`/apis/${INFRASTRUCTURE}/${version}/devclustertemplates/topology-full-cluster`)}`;

    await openedWith([DEV_CLUSTERS_API, older], {
      states: ["topology-states"],
      details: `${TOPOLOGY}/topology-conflict`,
      change,
      prepare,
    });

    expect(
      lastLayout()
        .dependentStores.map(({ api }) => api.apiBase)
        .sort(),
    ).toEqual([APIS.clusters.apiBase, DEV_CLUSTERS_API.apiBase, older.apiBase].sort());
    expect(linkOf(infrastructure())).toBe(linkAt("v1beta1"));
    cleanup();

    await openedWith([DEV_CLUSTERS_API, older], { states: ["topology-states"], details: FULL, change, prepare });
    expect(linkOf(infrastructure())).toBe(linkAt("v1beta2"));
  });

  it("are links with the list of the definitions refused, from the APIs that the host registers from the discovery, and no definition is asked for", async () => {
    await openedWith([DEV_CLUSTERS_API], {
      prepare: () =>
        runInAction(() => {
          host.crdStore.items = [];
          host.crdStore.isLoaded = false;
          host.crdStore.failedLoading = true;
        }),
    });

    expect(linkOf(infrastructure())).toBe(hostDetails("DevClusterTemplate", "quick-start-cluster"));
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("become links once the host registers the API of their version, which the layout then reads", async () => {
    const { namespaces } = await openedWith([]);

    expect(linkOf(infrastructure())).toBeUndefined();
    act(() => {
      holdTemplates([DEV_CLUSTERS_API], ["healthy"]);
    });
    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["ClusterClass", "Cluster", "DevClusterTemplate"]);
    await loadEvery(namespaces, ["DevClusterTemplate"]);
    expect(linkOf(infrastructure())).toBe(hostDetails("DevClusterTemplate", "quick-start-cluster"));
  });
});

describe("the details of a ClusterClass outside the namespaces of the filter (SPEC-0012, P14)", () => {
  interface OwnStore {
    readonly api: { kind: string };
    readonly loadAll: ReturnType<typeof vi.fn>;
    readonly subscribe: ReturnType<typeof vi.fn>;
    readonly items: HostObject[] & { replace(items: HostObject[]): void };
  }

  const settle = async () => {
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);
  };

  // The page with the namespace of topology-states alone in the filter, and the cluster holding the objects of healthy
  // too, which the stores of a view of its own read, through every API that the host registered.
  async function openedOutside(value: string) {
    const built = host.builtStores.length;
    const stores = serving();
    const param = detailsParam(value);
    const objects = fixtureSetWithClass("healthy").map((object) =>
      hostObject(object as unknown as Record<string, unknown>),
    );
    const apis = [DEV_CLUSTERS_API, ...Object.values(TREE_APIS)];

    for (const api of apis) host.registerApi(api, new FakeStore(api));
    for (const api of [...Object.values(APIS), ...apis]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    hold(stores, ["topology-states"]);
    select([TOPOLOGY]);
    render(pageOf(param));
    await loadEvery([TOPOLOGY]);
    await settle();
    return { stores, param, own: () => host.builtStores.slice(built) as unknown as OwnStore[] };
  }

  it("read the class, the Clusters and the templates of the providers that it names through stores of their own, in its namespace alone, and show its sections as those of any class, with the count of that namespace and its door", async () => {
    const { own } = await openedOutside(FIRST);
    const kinds = ["Cluster", "ClusterClass", "DevClusterTemplate", "DevMachineTemplate"];

    expect(title()).toBe("ClusterClass: quick-start");
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(sectionsShown()).toContain("workers");
    expect(screen.getAllByTestId("capi-class-details-counted-where").map((line) => line.textContent)).toContain(
      `counted in the namespace ${HEALTHY} alone`,
    );
    expect(screen.getByTestId("capi-class-details-infrastructure").querySelector("a")?.textContent).toBe(
      "quick-start-cluster",
    );

    const read = own().filter((store) => kinds.includes(store.api.kind) && store.loadAll.mock.calls.length > 0);

    expect(read.map((store) => store.api.kind).sort()).toEqual(kinds);
    for (const store of read) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[HEALTHY]]);
      expect(store.subscribe, store.api.kind).toHaveBeenCalledTimes(1);
    }
    // No template of the kubeadm providers, no Machine and no control plane, whose APIs the host registered all the same.
    expect(
      own()
        .map((store) => store.api.kind)
        .filter((kind) => /^Kubeadm|^Machine/.test(kind)),
    ).toEqual([]);
    expect(host.crdGet).not.toHaveBeenCalled();
    expect(rowNames()).toEqual(ORDER.slice(1));

    // The count opens the page of the Clusters with the filter by the class, which says what it did not read (P4).
    fireEvent.click(screen.getByTestId("capi-class-details-open-clusters"));
    expect(host.navigateExtension.mock.calls).toEqual([["clusters", { class: FIRST }]]);
  });

  it("keep what they showed when that class is deleted, its links too, and say so, and say of an address that names none that its namespace, which was read, holds none", async () => {
    const { param, own } = await openedOutside(FIRST);
    const link = () => screen.getByTestId("capi-class-details-infrastructure").querySelector("a")?.textContent;
    const classes = own().find((store) => store.api.kind === "ClusterClass" && store.items.length > 0);

    expect(link()).toBe("quick-start-cluster");
    act(() => classes?.items.replace([]));
    await settle();

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This ClusterClass is not there any more: what it showed is kept until the details close.",
    );
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(link()).toBe("quick-start-cluster");

    act(() => param.set(`${HEALTHY}/no-such-class`));
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `Not found in ${HEALTHY}, which the view read`,
    );
  });
});

describe("the reads that the page publishes (SPEC-0012, The reads; SPEC-0004, P16)", () => {
  it("are published while the page is mounted, with its ClusterClasses, the Clusters and the templates that the classes name, a kind with no API among them, and withdrawn as it unmounts", async () => {
    expect(mountedPageSource()).toBeUndefined();

    const stores = serving();

    holdTemplates([DEV_CLUSTERS_API], ["healthy"]);
    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);

    const source = mountedPageSource() as ClusterClassPageSource;

    expect(source).toBeInstanceOf(ClusterClassPageSource);
    expect(source.reads.filter?.namespaces).toEqual([HEALTHY]);
    expect(source.clusterClasses().items.map((item) => item.metadata.name)).toEqual(["quick-start"]);
    expect(source.clusters().items.map((item) => item.metadata.name)).toEqual([HEALTHY]);
    expect(source.clusterClasses().key).toBe(source.kinds()[0].key);
    expect(source.kinds().map(({ kind, feeds }) => [kind, feeds])).toEqual([
      ["ClusterClass", "rows"],
      ["Cluster", "class-clusters"],
      ["DevClusterTemplate", "class-templates"],
    ]);

    const templates = source.classTemplates();
    const read = templates.get(`${INFRASTRUCTURE}/v1beta2/DevClusterTemplate`);

    expect(read).toMatchObject({
      served: true,
      resource: "devclustertemplates",
      objects: { key: source.kinds()[2].key },
    });
    expect(read?.objects.items.map((item) => item.metadata?.name)).toEqual(["quick-start-cluster"]);
    expect(templates.get(`${INFRASTRUCTURE}/v1beta2/DevMachineTemplate`)).toMatchObject({
      served: false,
      objects: { key: undefined, items: [] },
    });

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });
});

describe("the states of the page (SPEC-0004, P20, P25, P26, P34; SPEC-0012, The states that are not the happy one)", () => {
  it("say, under the title alone, that the host is checking, that Cluster API is not installed, or that it serves ClusterClasses at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-cluster-classes-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Cluster Classes");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    runInAction(() => {
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-cluster-classes-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no ClusterClass at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [CLASS_DEFINITION];
    });
    host.registerApi({
      ...APIS.clusterClasses,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/clusterclasses",
    });
    render(pageOf());
    expect(screen.getByTestId("capi-cluster-classes-older").textContent).toBe(
      "This cluster serves ClusterClasses at v1beta1 alone, which this extension does not read: it reads cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("follows when the host registers the API of ClusterClasses after the page rendered", () => {
    runInAction(() => {
      host.crdStore.items = EVERY_DEFINITION;
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-cluster-classes-checking")).toBeDefined();

    act(() => {
      serve();
    });

    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("start a new list, with the rows that it reads anew, when the host replaces the store of the ClusterClasses under the same base (SPEC-0004, P19)", async () => {
    const { stores } = await opened();
    const replacing = new FakeStore(APIS.clusterClasses);

    expect(rowNames()).toEqual(ORDER);
    replacing.set((stores.clusterClasses?.items ?? []).filter((item) => item.getName() === "quick-start"));
    act(() => host.registerApi({ ...APIS.clusterClasses }, replacing));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery([HEALTHY, TOPOLOGY]);
    expect(rowNames()).toEqual(["quick-start"]);
  });

  it("say Empty with the words of the spec and those of the feature gate once the list is ready with no row, the spinner of the host before, and give the host no words of the page while a class is a row", async () => {
    const stores = serving();

    select([HEALTHY]);
    render(pageOf());
    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(lastLayout().tableProps.noItems).toBeUndefined();
    expect(headerText()).not.toMatch(/\d+ items?/);

    await loadEvery([HEALTHY]);

    expect(screen.getByTestId("capi-cluster-classes-empty").textContent).toContain(
      "No ClusterClasses in the selected namespaces",
    );
    expect(screen.getByTestId("capi-cluster-classes-gate").textContent).toBe(
      "Cluster API takes ClusterClasses only while its feature gate ClusterTopology is on.",
    );
    expect(headerText()).toContain("0 items");
    cleanup();

    // With a row the page gives the host no words for an empty list: a search that matches no row shows those of the
    // host, with none of the gate.
    hold(stores, ["healthy"]);
    render(pageOf());
    await loadEvery([HEALTHY]);
    expect(rowNames()).toEqual(["quick-start"]);
    expect(lastLayout().tableProps.noItems).toBeUndefined();
  });

  it("say Restricted once in the place of the rows, with the permission on clusterclasses, never Empty, and not counted in the header", async () => {
    const stores = serving();

    select([HEALTHY, TOPOLOGY]);
    render(pageOf());
    stores.clusterClasses &&
      (stores.clusterClasses.failures = [refusal("clusterclasses", HEALTHY), refusal("clusterclasses", TOPOLOGY)]);
    await loadEvery([HEALTHY, TOPOLOGY], ["ClusterClass"]);

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /You may not list the ClusterClasses of the namespaces that the filter selects/,
    );
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /get, list and watch on clusterclasses of cluster.x-k8s.io/,
    );
    expect(screen.queryByTestId("capi-cluster-classes-gate")).toBeNull();
    expect(within(screen.getByTestId("host-header")).getByTestId("capi-cluster-classes-not-counted").textContent).toBe(
      "not counted",
    );
  });

  it("say Partial over the list when rows remain, and Failed in the place of the rows, with the error of the client of the host, when every namespace failed", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, TOPOLOGY]);
    render(pageOf());
    stores.clusterClasses && (stores.clusterClasses.failures = [refusal("clusterclasses", TOPOLOGY)]);
    await loadEvery([HEALTHY, TOPOLOGY]);

    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(
      /The ClusterClasses could not all be read/,
    );
    expect(rowNames()).toEqual(["quick-start"]);
    cleanup();

    const again = serving();

    select([HEALTHY, TOPOLOGY]);
    render(pageOf());
    again.clusterClasses &&
      (again.clusterClasses.failures = [refusal("clusterclasses", HEALTHY), new Error("Failed to load: timeout")]);
    await loadEvery([HEALTHY, TOPOLOGY], ["ClusterClass"]);

    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/The ClusterClasses could not be read/);
    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/timeout/);
  });

  it("keep the rows of a refresh that failed, the reload after a 410, and say over them when and why until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened();

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.clusterClasses?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(rowNames()).toEqual(ORDER);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(
      /The ClusterClasses could not be read again, at/,
    );
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/socket hang up/);

    act(() => stores.clusterClasses?.recoverReload());

    expect(rowNames()).toEqual(ORDER);
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();
  });

  it("say over the list that the host reads it once and does not follow it (P34), and count the Clusters in every namespace, which that load reads (SPEC-0012, P4)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, "default"], true);
    runInAction(() => {
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery([HEALTHY, "default"]);

    expect(screen.getByTestId("capi-notice-list-not-followed").textContent).toMatch(
      /This list and the controllers of the providers were read once, at 2026-01-01T00:00:00.000Z, over the whole cluster, and are not followed/,
    );
    expect(rowNames()).toEqual(["quick-start"]);
    expect(tooltipOf("quick-start", "clusters").textContent).toContain("counted in every namespace");
  });

  it("count the Clusters in the namespaces read when every one of the user's is selected and the load does not read the whole cluster (P4)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, "default"], true);
    render(pageOf());
    await loadEvery([HEALTHY, "default"]);

    expect(tooltipOf("quick-start", "clusters").textContent).toContain(
      `counted in the namespaces default and ${HEALTHY}`,
    );
  });

  it("read the context of the frame from the one store that the frame builds for it, also when the page mounts twice, and never load, register or subscribe it (P34)", () => {
    serving();
    render(pageOf());
    cleanup();

    // The stores of the read of the providers, which the page holds, are the read's own (SPEC-0006, P20). A test file is
    // one frame: every case above and below shares the store that its first page built, before those of the events of
    // the details that the cases before this one opened (SPEC-0017, P2) and those of the details outside the namespaces
    // of the filter (P14).
    const stores = () =>
      withoutProvidersRead(host.builtStores) as {
        api: { kind?: string };
        loadAll: ReturnType<typeof vi.fn>;
        subscribe: ReturnType<typeof vi.fn>;
      }[];
    const [frameStore, ...others] = stores();

    render(<StrictMode>{pageOf()}</StrictMode>);
    cleanup();
    render(pageOf());

    expect(stores()).toEqual([frameStore, ...others]);
    expect(frameStore.api.kind).toBe("Cluster");
    expect(frameStore.loadAll).not.toHaveBeenCalled();
    expect(frameStore.subscribe).not.toHaveBeenCalled();
    expect(host.registerStore).not.toHaveBeenCalled();
  });
});

// The page is bound by the budget of the watches of a page as every other (SPEC-0004, P19), with the kinds of its own in
// their order: the ClusterClasses, whose rows it shows, the Clusters, which the rows count, and the templates of the
// providers that the classes name, which the details alone take. The first two take the 200 watches of the budget in 100
// namespaces, and the three, with one kind of template, in 66.
describe("the budget of the watches of the page (SPEC-0004, P19, P34; SPEC-0012, The reads)", () => {
  const noticeIds = () =>
    [...document.querySelectorAll('[data-testid^="capi-notice-"]')].map((notice) => notice.getAttribute("data-testid"));

  // The namespaces that each store of the page was asked, load by load, for the stores that were asked any.
  const askedOf = (stores: readonly { api: { kind: string }; loadAll: ReturnType<typeof vi.fn> }[]) =>
    Object.fromEntries(
      stores
        .filter((store) => store.loadAll.mock.calls.length > 0)
        .map((store) => [
          store.api.kind,
          store.loadAll.mock.calls.map(([options]) => (options as { namespaces?: string[] } | undefined)?.namespaces),
        ]),
    );

  // The stores that a view builds for itself once it opens, of those that it loads (P14).
  async function ownStoresOf(open: () => void) {
    const built = host.builtStores.length;

    act(open);
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);
    return (host.builtStores.slice(built) as { api: { kind: string }; loadAll: ReturnType<typeof vi.fn> }[]).filter(
      ({ api }) => api.kind !== "Event",
    );
  }

  // What the cluster answers to a view that reads a namespace through stores of its own.
  function answer(states: readonly string[]) {
    const objects = states.flatMap((state) => fixtureSetWithClass(state)) as unknown as Record<string, unknown>[];

    for (const api of [...Object.values(APIS), DEV_CLUSTERS_API]) {
      host.cluster.set(api.apiBase, {
        items: objects.filter(({ kind }) => kind === api.kind).map((object) => hostObject(object)),
        failures: [],
      });
    }
  }

  it("reads every namespace over the whole cluster in the place of those of the filter past it, with no word of it, lists and counts nothing of a namespace that the filter does not select, whose class opens from stores of its own, and never says that it counted in every namespace", async () => {
    const stores = serving();
    // Two kinds in 101 namespaces are 202 watches.
    const filter = [HEALTHY, TOPOLOGY, ...more(99)];
    const known = [...filter, SHARED, PROVISIONING, "default"];
    const param = detailsParam();
    const rows = () => screen.getAllByTestId("host-row").map((row) => row.innerHTML);

    hold(stores, ["healthy", "topology-states", "topology-shared-class", "provisioning"]);
    selectAmong(known, filter.slice(0, -1));
    render(pageOf());
    await loadEvery(filter.slice(0, -1));

    // The cells but for the names of the namespaces counted, one fewer here than past the budget.
    const within100 = rows().map((html) => html.replaceAll("97 more", "98 more"));

    expect(askedOf(Object.values(stores))).toEqual({
      ClusterClass: [filter.slice(0, -1)],
      Cluster: [filter.slice(0, -1)],
    });
    cleanup();
    for (const store of Object.values(stores)) store.loadAll.mockClear();
    selectAmong(known, filter);
    render(pageOf(param));
    await loadEvery(filter);

    expect(askedOf(Object.values(stores))).toEqual({ ClusterClass: [known], Cluster: [known] });
    // The stores of the page hold the class of provisioning and the Cluster of topology-shared-class, which names a class
    // of the filter: the page shows neither, and counts the Cluster in no row.
    expect(stores.clusterClasses?.items.map((item) => item.getNs())).toContain(PROVISIONING);
    expect(stores.clusters?.items.map((item) => item.getNs())).toContain(SHARED);
    expect(rowNames()).toEqual(ORDER);
    expect(rows()).toEqual(within100);
    expect(headerText()).toMatch(/6 items/);
    expect(textOf("topology-full", "clusters-link")).toBe("1");
    expect(tooltipOf("topology-full", "clusters").textContent).toContain(
      `counted in the namespaces ${HEALTHY}, ${TOPOLOGY}, more-1 and 98 more`,
    );
    expect(document.body.textContent).not.toContain("in every namespace");
    expect(noticeIds()).toEqual([]);

    // The class that the store of the page holds of a namespace that the filter does not select is not the page's to
    // give: its details read that namespace themselves (SPEC-0012, P14).
    answer(["provisioning"]);

    const own = await ownStoresOf(() => param.set(`${PROVISIONING}/quick-start`));

    expect(title()).toBe("ClusterClass: quick-start");
    expect(askedOf(own)).toEqual({ ClusterClass: [[PROVISIONING]], Cluster: [[PROVISIONING]] });
    expect(screen.getAllByTestId("capi-class-details-counted-where").map((line) => line.textContent)).toContain(
      `counted in the namespace ${PROVISIONING} alone`,
    );
  });

  it("reads the templates that the classes name over the whole cluster as the rest past it, and gives the details of a class the template of its own namespace from the page, which follows every kind", async () => {
    const stores = serving();
    const [templates] = holdTemplates([DEV_CLUSTERS_API], ["healthy", "provisioning"]);
    const filter = [HEALTHY, ...more(100)];
    const known = [...filter, PROVISIONING, "default"];

    hold(stores, ["healthy", "provisioning"]);
    selectAmong(known, filter);

    const param = detailsParam();

    render(pageOf(param));
    await loadEvery(filter);
    // The layout mounted again with the kind of the templates, last of the three.
    expect(kindsOf(adaptersOf(lastLayout()))).toEqual(["ClusterClass", "Cluster", "DevClusterTemplate"]);
    await loadEvery(filter, ["DevClusterTemplate"]);

    expect(askedOf([...Object.values(stores), templates])).toEqual({
      ClusterClass: [known],
      Cluster: [known],
      DevClusterTemplate: [known],
    });
    expect(templates.items.map((item) => item.getNs()).sort()).toEqual([HEALTHY, PROVISIONING]);
    expect(noticeIds()).toEqual([]);

    await expect(ownStoresOf(() => param.set(FIRST))).resolves.toEqual([]);
    expect(screen.getByTestId("capi-class-details-infrastructure").querySelector("a")?.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(`/apis/test/DevClusterTemplate/${HEALTHY}/quick-start-cluster`)}`,
    );
  });

  const LIST_ONCE =
    "This list was read once, at 2026-01-01T00:00:00.000Z, namespace by namespace, and is not followed" +
    "A change reaches it when the namespace filter changes or the page opens again.";
  const KINDS_ONCE = "A change of them reaches this page when the namespace filter changes or the page opens again.";

  it.each([
    {
      namespaces: 120,
      apis: [],
      followed: ["ClusterClass"],
      notice: "capi-notice-kinds-not-followed",
      words: `The Clusters were read once, at 2026-01-01T00:00:00.000Z, and are not followed${KINDS_ONCE}`,
      kinds: 2,
      select: 100,
    },
    {
      namespaces: 201,
      apis: [],
      followed: [],
      notice: "capi-notice-list-not-followed",
      words: `${LIST_ONCE}The Clusters were read once too, and are not followed either.`,
      kinds: 2,
      select: 100,
    },
    // The templates are the first to give way: the Clusters, which the rows count, stay followed where two kinds fit.
    {
      namespaces: 100,
      apis: [DEV_CLUSTERS_API],
      followed: ["ClusterClass", "Cluster"],
      notice: "capi-notice-kinds-not-followed",
      words: `The DevClusterTemplate objects were read once, at 2026-01-01T00:00:00.000Z, and are not followed${KINDS_ONCE}`,
      kinds: 3,
      select: 66,
    },
    {
      namespaces: 120,
      apis: [DEV_CLUSTERS_API],
      followed: ["ClusterClass"],
      notice: "capi-notice-kinds-not-followed",
      words: `The Clusters and the DevClusterTemplate objects were read once, at 2026-01-01T00:00:00.000Z, and are not followed${KINDS_ONCE}`,
      kinds: 3,
      select: 66,
    },
    {
      namespaces: 201,
      apis: [DEV_CLUSTERS_API],
      followed: [],
      notice: "capi-notice-list-not-followed",
      words: `${LIST_ONCE}The Clusters and the DevClusterTemplate objects were read once too, and are not followed either.`,
      kinds: 3,
      select: 66,
    },
  ])(
    "follows, in $namespaces namespaces read one by one, those of its $kinds kinds that fit, the ClusterClasses first and the templates last, and names the others over the list, whose rows and whose counts stay",
    async ({ namespaces, apis, followed, notice, words, kinds, select: fits }) => {
      const stores = serving();
      const filter = [HEALTHY, TOPOLOGY, ...more(namespaces - 2)];
      const every = [...Object.values(stores), ...holdTemplates(apis, ["healthy", "topology-states"])];

      hold(stores, ["healthy", "topology-states"]);
      selectAmong([...filter, "default"], filter);
      // A user who may not watch every resource of the core group, for whom the host reads what the filter selects.
      runInAction(() => {
        host.context.isGlobalWatchEnabled = () => false;
      });
      render(pageOf());
      await loadEvery(filter);
      // The layout mounts again with the kinds of the templates that the classes read name, and loads every store anew.
      for (const store of every) store.loadAll.mockClear();
      await loadEvery(filter);
      for (const adapter of adaptersOf(lastLayout())) adapter.subscribe({ abortController: new AbortController() });

      expect(askedOf(every)).toEqual(
        Object.fromEntries(
          ["ClusterClass", "Cluster", ...apis.map(({ kind }) => kind)].map((kind) => [kind, [filter]]),
        ),
      );
      expect(rowNames()).toEqual(ORDER);
      expect(textOf("topology-full", "clusters-link")).toBe("1");
      // The read of the providers, which the host does not follow for that user either, has a notice of its own.
      expect(noticeIds()).toEqual([notice, "capi-notice-providers-not-followed"]);
      expect(screen.getByTestId(notice).textContent).toBe(
        `${words}Freelens watches each kind in each namespace selected: ${kinds} kinds in ${namespaces} namespaces take more watches than one page may hold open.` +
          `Select ${fits} namespaces or fewer to have every kind followed.`,
      );
      expect(
        kindsOf(adaptersOf(lastLayout())).filter((kind) =>
          every.some((store) => store.api.kind === kind && store.subscribe.mock.calls.length > 0),
        ),
      ).toEqual(followed);
    },
  );

  it("gives its reads to no details of a class while it does not follow the templates that the classes name: they read the namespace of the class, its Clusters and its templates through stores of their own (SPEC-0004, P16, P19; SPEC-0012, P14)", async () => {
    const stores = serving();
    const filter = [HEALTHY, ...more(99)];
    const param = detailsParam();

    holdTemplates([DEV_CLUSTERS_API], ["healthy"]);
    hold(stores, ["healthy"]);
    answer(["healthy"]);
    selectAmong([...filter, "default"], filter);
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf(param));
    await loadEvery(filter);
    await loadEvery(filter);
    // The page follows its classes and their Clusters.
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toMatch(
      /^The DevClusterTemplate objects were read once, at \S+, and are not followed.*3 kinds in 100 namespaces/,
    );

    const own = await ownStoresOf(() => param.set(FIRST));

    expect(askedOf(own)).toEqual({
      ClusterClass: [[HEALTHY]],
      Cluster: [[HEALTHY]],
      DevClusterTemplate: [[HEALTHY]],
    });
    expect(screen.getByTestId("capi-class-details-infrastructure").querySelector("a")?.textContent).toBe(
      "quick-start-cluster",
    );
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
  // filter on that of `healthy`, with the details of its ClusterClass open.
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

  it("shows the spinner in the three columns of state while the read has not answered, sorts the row after every other there, and keeps the cells of the domain", async () => {
    const stores = serving();

    host.cluster.set(DEPLOYMENTS, { items: [], failures: [] });
    host.loadGate = new Promise(() => undefined);
    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);

    const { items, sortingCallbacks } = lastLayout();
    const row = rowOf("quick-start");

    expect(within(row).getAllByTestId("host-cell-spinner")).toHaveLength(3);
    expect(row.textContent).not.toMatch(/Unknown|Idle/);
    expect(textOf("quick-start", "clusters-link")).toBe("1");
    expect(sortingCallbacks.condition(items[0])).toBe(Number.MAX_SAFE_INTEGER);
    expect(sortingCallbacks.activity(items[0])).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("marks a row stale for a controller of cluster-api that is not available, with the provider, the reason and the time in the tooltip, and in the details", async () => {
    const cause = "Controller not available, cluster-api: MinimumReplicasUnavailable";

    await withProviders();

    expect(textOf("quick-start", "stale")).toBe("stale");
    // Its Clusters are evaluated with the same controllers.
    expect(tooltipOf("quick-start", "clusters").textContent).toContain("1 Healthy (1 stale)");
    expect(tooltipOf("quick-start", "condition").textContent).toBe(
      `HealthyStale: ${cause}, since 2025-12-31T23:30:00Z`,
    );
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

    expect(rowNames()).toEqual(["quick-start"]);
    expect(cellOf("quick-start", "health").dataset.word).toBe("Healthy");
    expect(within(rowOf("quick-start")).queryByTestId("capi-class-stale")).toBeNull();
    expect(
      screen.queryAllByRole("status").filter((notice) => notice.dataset.testid?.startsWith("capi-notice-")),
    ).toEqual([]);
    expect(screen.getAllByTestId("capi-details-providers-held").map((line) => line.textContent)).toEqual([
      "The Deployments of the providers could not be read.deployments.apps is forbiddenReading them takes list and watch on deployments of apps.",
    ]);
  });
});

describe("the page as the session of the ClusterClasses reads it (SPEC-0012, Tests)", () => {
  const pageLocator = () => locatorOf(document.body).getByTestId(`${CLUSTER_CLASS_LIST.pageTestId}-page`);

  // The class of every set that the session reads, with the Clusters of every set, in the namespaces of all of them.
  async function everySet() {
    const states = [...Object.keys(EXPECTED_CLUSTER_CLASSES), "topology-shared-class"];
    const namespaces = [
      ...new Set(states.flatMap((state) => fixtureSet(state).map(({ metadata }) => metadata.namespace ?? ""))),
    ];
    const stores = serving();

    hold(stores, states);
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces);
  }

  it("has, under the test ids and the attribute that it writes, the row of every class of the fixtures, each as the session expects it, in the default order", async () => {
    await everySet();

    const rows = await clusterClassRows(pageLocator());

    const { items, sortingCallbacks } = lastLayout();
    // The order that the host draws, by what the callback of the default column gives it, which it compares as text.
    const inOrder = items
      .map((item) => ({ by: String(sortingCallbacks.name(item)), address: `${item.getNs()}/${item.getName()}` }))
      .sort((one, other) => (one.by < other.by ? -1 : 1))
      .map(({ address }) => address);

    expect(rows.map((row) => `${row.namespace}/${row.name}`).sort()).toEqual([...CLUSTER_CLASSES_ORDER].sort());
    expect(inOrder).toEqual(CLUSTER_CLASSES_ORDER);
    for (const [state, expected] of Object.entries(EXPECTED_CLUSTER_CLASSES)) {
      const namespace = fixtureSet(state)[0].metadata.namespace;

      for (const each of expected) {
        const read = rows.find((row) => row.namespace === namespace && row.name === each.name);

        if (read === undefined) throw new Error(`No row of ${namespace}/${each.name}`);
        expect(classRowProblems(read, each), `${namespace}/${each.name}`).toEqual([]);
      }
    }
    expect(CLUSTER_CLASS_COLUMNS).toEqual(COLUMNS.map(({ title }) => title.props.children.props.children));
  });

  it("gives the session, of the rows that the search of the namespace of a class keeps, one with its address, and each with the namespace in a cell, as the wait of the session ends", async () => {
    await everySet();

    const props = lastLayout();
    const rows = await listedRows(pageLocator(), CLUSTER_CLASS_LIST.nameAttribute);
    const addressOf = (item: HostObject) => `${item.getNs()}/${item.getName()}`;

    expect(rows).toHaveLength(CLUSTER_CLASSES_ORDER.length);
    for (const { address } of rows) {
      const namespace = address.slice(0, address.indexOf("/"));
      // The host keeps the rows of the objects one of whose words, those of the filters of the page, holds the text.
      const kept = props.items
        .filter((item) =>
          props.searchFilters.flatMap((filter) => filter(item)).some((word) => `${word}`.includes(namespace)),
        )
        .map(addressOf);
      const listed = rows.filter((row) => kept.includes(row.address));

      expect(kept, address).toContain(address);
      for (const row of listed)
        expect(row.cells.join("\n"), `${row.address}, kept by ${namespace}`).toContain(namespace);
    }
  });

  it("gives the row of a class by its address among those of the same name, once the search keeps it", async () => {
    await everySet();

    // The document as the frame of the session, whose search the list of the stub does not filter by.
    const writes: string[] = [];
    const wanted = `${HEALTHY}/quick-start`;

    for (const row of screen.getAllByTestId("host-row")) {
      if (row.querySelector(`[data-capi-cluster-class="${wanted}"]`) === null) row.remove();
    }

    const page = pageLocator();
    const searched = {
      ...page,
      locator: (selector: string) =>
        selector.startsWith("input")
          ? ({
              // The host writes the search in the address too, and the session waits for it.
              fill: async (text: string) => {
                writes.push(text);
                history.replaceState(null, "", `?search=${encodeURIComponent(text)}`);
              },
              inputValue: async () => writes.at(-1) ?? "",
            } as unknown as Locator)
          : page.locator(selector),
    } as unknown as Locator;
    const row = await clusterClassRow(searched, HEALTHY, "quick-start");

    expect(await row.locator("[data-capi-cluster-class]").count()).toBe(1);
    expect(writes).toEqual([HEALTHY]);
  });

  it("reads Not counted in each namespace of a load that one of them refused, and counts again once a load without it ends well (SPEC-0004, P25)", async () => {
    const paused = "freelens-capi-paused";
    const stores = serving();
    const counts = async () =>
      (await clusterClassRows(pageLocator())).map(
        ({ namespace, clusters, clustersIsButton }) => `${namespace} ${clusters} ${clustersIsButton}`,
      );

    hold(stores, ["healthy", "paused"]);
    select([HEALTHY, paused]);
    render(pageOf());
    stores.clusters?.failures.push(refusal("clusters", HEALTHY));
    await loadEvery([HEALTHY, paused]);
    expect(await counts()).toEqual([`${HEALTHY} Not counted false`, `${paused} Not counted false`]);

    act(() => select([paused]));
    await loadEvery([paused]);
    expect(await counts()).toEqual([`${paused} 1 true`]);
  });

  it("opens the drawer that the session finds, with the view of the details of its class", async () => {
    await opened({ details: FULL });

    const frame = locatorOf(document.body) as unknown as Frame;
    const drawer = clusterClassDrawer(frame);

    expect(await drawer.count()).toBe(1);
    expect(await drawer.getByTestId("capi-cluster-class-details-view").count()).toBe(1);
    expect(await drawer.getByTestId("capi-cluster-class-details-close").count()).toBe(1);
    expect(title()).toBe(`ClusterClass: ${TOPOLOGY_STATES.classes.full}`);

    // The wait of the session for the details, on the drawer that its list names, since the cells of the page have
    // another prefix (`drawerTestId` of `list-page.ts`). The class of the title is the host's, which the stub leaves out.
    screen.getByTestId("host-drawer-title").classList.add("drawer-title-text");

    const view = await clusterClassDetailsOf(frame, TOPOLOGY_STATES.classes.full);

    expect(await view.getByTestId(classSectionTestId("clusters")).count()).toBe(1);
  });
});

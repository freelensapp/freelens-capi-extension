// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, definition, FakeStore, hostObject, serve, TREE_APIS } from "../../../test/host-stores";
import { StatusMemo } from "../../common/views/context";
import { heldProvidersRead } from "../reads/providers-read";
import { ClusterResourceSetsPage, COLUMNS, TABLE_ID } from "./cluster-resource-sets-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0014, "Tests", "Unit", of the page of the ClusterResourceSets, the part of the second pull request:
// the sets as its rows, each with the Clusters that it reaches, its resources and its strategy (P1, P2, P5), in the
// default order of P2; the search; the chip of a Cluster, with each case of the table of P3; the stores that the page
// asks for and those that it never does ("Safety"); the four cases of SPEC-0004, P20, with the group of the kind; the
// states that are not the happy one; the budget of the watches of the page (SPEC-0004, P19); and the details with
// their focus (SPEC-0004, P6, P13, P15), those of a set that the filter leaves out among them (SPEC-0014, P4). The
// words of each cell in each state are cases of `cluster-resource-set-cells.test.ts`, and the sets of each Cluster
// those of `add-on-filter.test.ts`: the cases here say that the page shows what they give. The layout of the stub
// records its props and renders the parts where the host calls back into the page; the subscription is the host's,
// which the stub does not run: the test drives the loads through the adapters, as the host would.

type Fields = Record<string, unknown>;

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
  subscribe(opts: unknown): () => void;
}

type SortKey = string | number;

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isSelectable: boolean;
  renderItemMenu: (set: HostObject) => unknown;
  addRemoveButtons: { onRemove?: unknown };
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((set: HostObject) => string[])[];
  sortingCallbacks: Record<string, (set: HostObject) => SortKey | SortKey[]>;
  renderTableHeader: unknown[];
  tableProps: { sortByDefault?: { sortBy?: string; orderBy?: string }; noItems?: unknown };
};

const layout = Renderer.Component.KubeObjectListLayout;

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const NAMESPACE = ADD_ON_NAMESPACE;
const NO_STATUS = "freelens-capi-no-status";
const GROUP = "addons.cluster.x-k8s.io";
const SETS = definition(`clusterresourcesets.${GROUP}`, GROUP, "ClusterResourceSet");
const SET = (name: string) => `${NAMESPACE}/${name}`;
const EVERY_KIND = ["ClusterResourceSet", "Cluster", "ClusterResourceSetBinding"];

// The rows of the objects in the default order (P2): one namespace, by name.
const ORDER = [...ADD_ON_SETS].sort();

function paramOf(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

type Param = ReturnType<typeof paramOf>;

function pageOf(details: Param = paramOf(), cluster: Param = paramOf()) {
  const params = { details, cluster } as unknown as Record<string, Extensions.Navigation.PageParam<string>>;

  return <ClusterResourceSetsPage params={params} extension={EXTENSION} />;
}

function lastLayout(): LayoutProps {
  const calls = layout.mock.calls;

  return calls[calls.length - 1][0] as unknown as LayoutProps;
}

function adaptersOf(props: LayoutProps): Adapter[] {
  return [props.store, ...props.dependentStores];
}

const kindsRead = () => adaptersOf(lastLayout()).map(({ api }) => api.kind);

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

interface Stores {
  readonly sets: FakeStore;
  readonly clusters: FakeStore;
  readonly bindings: FakeStore;
}

// The host of a cluster that serves Cluster API and its add-ons.
function serving(definitions = [...DEFINITIONS, SETS]): Stores {
  const { clusters } = serve(Object.keys(APIS) as ApiName[], definitions) as Record<ApiName, FakeStore>;
  const registered = (api: ConstructorParameters<typeof FakeStore>[0]) => {
    const store = new FakeStore(api);

    host.registerApi(api, store);
    return store;
  };

  return {
    clusters,
    sets: registered(TREE_APIS.clusterResourceSets),
    bindings: registered(TREE_APIS.clusterResourceSetBindings),
  };
}

type Change = (object: Fields) => Fields;

const same: Change = (object) => object;

// The objects of a kind, those of `add-on-states` and those of the fixtures of the other states.
function objectsOf(kind: string, states: readonly string[] = [], change: Change = same): HostObject[] {
  return ofKind<KubeObject>([...addOnObjects(), ...states.flatMap((state) => fixtureSet(state))], kind).map((object) =>
    hostObject(change(object as unknown as Fields)),
  );
}

function hold(stores: Stores, states: readonly string[] = []) {
  stores.sets.set(objectsOf("ClusterResourceSet", states));
  stores.clusters.set(objectsOf("Cluster", states));
  stores.bindings.set(objectsOf("ClusterResourceSetBinding", states));
}

const refusal = (resource: string, namespace: string, group = GROUP) =>
  new Error(`Failed to load the ${resource}`, {
    cause: {
      kind: "Status",
      code: 403,
      message: `${resource}.${group} is forbidden: cannot list resource "${resource}" in the namespace "${namespace}"`,
    },
  });

function refuseClusters({ clusters }: Stores) {
  clusters.set([]);
  clusters.failures = [refusal("clusters", NAMESPACE, "cluster.x-k8s.io")];
}

function refuseBindings({ bindings }: Stores) {
  bindings.set([]);
  bindings.failures = [refusal("clusterresourcesetbindings", NAMESPACE)];
}

// A set whose last failure has another reason, in the deprecated condition that gives it (P6).
function withLastFailure(object: Fields, reason: string): Fields {
  const status = object.status as { deprecated: { v1beta1: { conditions: Fields[] } } };
  const conditions = status.deprecated.v1beta1.conditions.map((each) => ({ ...each, reason }));

  return { ...object, status: { ...status, deprecated: { v1beta1: { conditions } } } };
}

// Takes from a Cluster every label that a selector reads, as an edit would.
function unlabelled({ clusters }: Stores, name: string) {
  const without = objectsOf("Cluster", [], (object) => {
    const metadata = object.metadata as Fields;

    return metadata.name === name ? { ...object, metadata: { ...metadata, labels: {}, resourceVersion: "2" } } : object;
  });

  act(() => clusters.set(without));
}

// Adds to the binding of a Cluster the entry of a set, with the one resource of `wrong-type` applied, as its controller
// would.
function recorded({ bindings }: Stores, cluster: string, set: string) {
  const resources = [{ applied: true, kind: "Secret", name: "registry-manifests", lastAppliedTime: CAPTURE }];
  const withEntry = objectsOf("ClusterResourceSetBinding", [], (object) => {
    const [metadata, spec] = [object.metadata as Fields, object.spec as Fields];

    return spec.clusterName === cluster
      ? {
          ...object,
          metadata: { ...metadata, resourceVersion: "2" },
          spec: { ...spec, bindings: [...(spec.bindings as object[]), { clusterResourceSetName: set, resources }] },
        }
      : object;
  });

  act(() => bindings.set(withEntry));
}

const CLUSTERS_TAKE = "Reading them takes get, list and watch on clusters of cluster.x-k8s.io.";
const BINDINGS_TAKE =
  "Reading them takes get, list and watch on clusterresourcesetbindings of addons.cluster.x-k8s.io.";

interface Opening {
  readonly details?: string;
  readonly cluster?: string;
  readonly states?: readonly string[];
  // What a case changes of the stores before their loads.
  readonly change?: (stores: Stores) => void;
}

// The page with the sets of `add-on-states`, and of the fixtures of other states, every store loaded.
async function opened({ details = "", cluster = "", states = [], change }: Opening = {}) {
  const namespaces = [NAMESPACE, ...states.map((state) => `freelens-capi-${state}`)];
  const stores = serving();
  const params = { details: paramOf(details), cluster: paramOf(cluster) };

  hold(stores, states);
  change?.(stores);
  select(namespaces);
  render(pageOf(params.details, params.cluster));
  await loadEvery(namespaces);
  return { ...params, stores, namespaces };
}

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-cluster-resource-set-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-cluster-resource-set-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

const cellOf = (name: string, cell: string) =>
  within(rowOf(name)).getByTestId(`capi-cluster-resource-set-${cell}`).textContent ?? "";

// The lines of the tooltip of a cell, each in an element of its own; the text alone of a tooltip with no lines.
function linesOf(name: string, cell: string): (string | null)[] {
  const tooltip = within(rowOf(name)).getByTestId(`capi-cluster-resource-set-${cell}-tooltip`);
  const [box] = tooltip.children;

  return box === undefined || box.children.length === 0
    ? [tooltip.textContent]
    : [...box.children].map((line) => line.textContent);
}

// The names of the rows as the table of the host orders them by a column, the keys of two rows compared element by
// element (freelens:packages/core/src/renderer/components/table/sorting.ts:11-52, at v2.2.0).
function orderBy(column: string): string[] {
  const { items, sortingCallbacks } = lastLayout();
  const keyOf = (set: HostObject) => [sortingCallbacks[column](set)].flat();

  return [...items]
    .sort((left, right) => {
      const [keys, others] = [keyOf(left), keyOf(right)];
      const at = keys.findIndex((key, index) => key !== others[index]);

      return at === -1 ? 0 : keys[at] < others[at] ? -1 : 1;
    })
    .map((set) => set.getName());
}

// The names of the rows that the search of the host keeps, by the fields that the page gives it.
function found(search: string): string[] {
  const { items, searchFilters } = lastLayout();

  return items
    .filter((set) =>
      searchFilters.some((filter) => filter(set).some((text) => text.toLowerCase().includes(search.toLowerCase()))),
    )
    .map((set) => set.getName())
    .sort();
}

const chip = () => screen.queryByTestId("capi-cluster-resource-sets-cluster-chip") as HTMLButtonElement | null;
const header = () => screen.getByTestId("host-header").textContent ?? "";
const chipNotice = (kind: "clusters" | "bindings") => screen.queryByTestId(`capi-notice-capi-add-on-chip-${kind}`);
const paragraphsOf = (notice: HTMLElement | null) =>
  [...(notice?.querySelectorAll("p") ?? [])].map((p) => p.textContent);

function nameOf(address: string): HTMLButtonElement {
  const button = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-cluster-resource-set]")].find(
    (each) => each.dataset.capiClusterResourceSet === address,
  );

  if (button === undefined) throw new Error(`No name ${address}`);
  return button;
}

const title = () =>
  within(screen.getByTestId("capi-cluster-resource-set-details")).getByTestId("host-drawer-title").textContent;

const settle = async () => {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
};

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (SPEC-0014, P1, P2; SPEC-0004, P19)", () => {
  it("gets no selection, no menu but an empty cell in each row, no remove button, the id of its list, its title, and the Namespace column as its default sort", async () => {
    await opened();

    const props = lastLayout();

    expect(props.tableId).toBe(TABLE_ID);
    expect(TABLE_ID).toBe("clusterApiClusterResourceSetsTable");
    expect(props.renderHeaderTitle).toBe("Cluster Resource Sets");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu(props.items[0])).toBeNull();
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "namespace", orderBy: "asc" });
  });

  it("gets a title for each column in a flat badge of the host, the columns of the spec in their order, each with a sort of its own", async () => {
    const titles = ["Name", "Namespace", "Clusters", "Resources", "Strategy", "Activity", "Condition", "Status", "Age"];

    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((text) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-cluster-resource-sets-head", children: text },
      ]),
    );
    expect(COLUMNS.map(({ id }) => id)).toEqual(titles.map((text) => text.toLowerCase()));
    await opened();
    expect(Object.keys(lastLayout().sortingCallbacks).sort()).toEqual(COLUMNS.map(({ sortBy }) => sortBy).sort());
  });

  it("gets the sets as its store, and the Clusters and the ClusterResourceSetBindings as its dependent stores, each once, and loads nothing itself", () => {
    const stores = serving();

    hold(stores);
    select([NAMESPACE]);
    render(pageOf());

    expect(kindsRead()).toEqual(EVERY_KIND);
    for (const store of Object.values(stores) as FakeStore[]) {
      expect(store.loadAll).not.toHaveBeenCalled();
      expect(store.subscribe).not.toHaveBeenCalled();
    }
  });

  it("asks for no store of a Secret, of a ConfigMap, of a KubeadmConfig, of a MachineHealthCheck nor of any other kind that the cluster serves (Safety)", async () => {
    const core = (kind: string, plural: string) => ({
      kind,
      apiVersionWithGroup: "v1",
      apiBase: `/api/v1/${plural}`,
      isNamespaced: true,
    });
    const unread = [
      TREE_APIS.kubeadmConfigs,
      TREE_APIS.kubeadmConfigTemplates,
      core("Secret", "secrets"),
      core("ConfigMap", "configmaps"),
    ].map((api) => [api, new FakeStore(api)] as const);
    const { stores } = await opened({
      details: SET("missing"),
      change: () => {
        for (const [api, store] of unread) host.registerApi(api, store);
      },
    });
    const read = Object.values(stores).map((store: FakeStore) => store.api.apiBase);

    expect(new Set(adaptersOf(lastLayout()).map(({ api }) => api.apiBase))).toEqual(new Set(read));
    for (const [, store] of unread) expect(store.loadAll).not.toHaveBeenCalled();
  });

  it("mounts the layout again, keyed by the set of its stores, when the host registers the bindings after the list shows, so that it subscribes their store (SPEC-0004, P19)", async () => {
    const { clusters } = serve(Object.keys(APIS) as ApiName[], [...DEFINITIONS, SETS]) as Record<ApiName, FakeStore>;
    const register = (api: ConstructorParameters<typeof FakeStore>[0]) => {
      const store = new FakeStore(api);

      host.registerApi(api, store);
      return store;
    };

    register(TREE_APIS.clusterResourceSets).set(objectsOf("ClusterResourceSet"));
    clusters.set(objectsOf("Cluster"));
    select([NAMESPACE]);
    render(pageOf());
    await loadEvery([NAMESPACE]);
    expect(kindsRead()).toEqual(["ClusterResourceSet", "Cluster"]);

    const mounts = host.layoutMounts;

    act(() => {
      register(TREE_APIS.clusterResourceSetBindings).set(objectsOf("ClusterResourceSetBinding"));
    });

    // The host subscribes the stores of a layout as it mounts, and never after (kube-object-list-layout.tsx:151-166 at
    // v2.2.0).
    expect(host.layoutMounts).toBe(mounts + 1);
    expect(kindsRead()).toEqual(EVERY_KIND);
    await loadEvery([NAMESPACE], ["ClusterResourceSetBinding"]);
    expect(cellOf("complete", "clusters")).toBe("2 of 2");
  });

  it("asks for no definition by a GET when the store of definitions fails, since a set names a resource by its kind alone", async () => {
    await opened();
    host.crdGet.mockImplementation(() => new Promise(() => undefined));

    await act(async () => {
      runInAction(() => {
        host.crdStore.items = [];
        host.crdStore.failedLoading = true;
      });
    });

    expect(rowNames()).toHaveLength(ORDER.length);
    expect(host.crdGet).not.toHaveBeenCalled();
  });
});

describe("the rows (SPEC-0014, P1, P2, P5)", () => {
  it("are every set of the namespaces loaded, counted in the header", async () => {
    await opened();

    expect(rowNames().sort()).toEqual(ORDER);
    expect(header()).toContain(`${ORDER.length} items`);
  });

  it("come in the default order: by their namespace, then by their name (P2)", async () => {
    await opened({ states: ["no-status"] });

    // The namespace of the other fixtures sorts after that of these objects.
    expect(orderBy("namespace")).toEqual([...ORDER, NO_STATUS]);
    expect(lastLayout().sortingCallbacks.namespace(lastLayout().items[0])).toHaveLength(2);
  });

  it("show a set whose resources are all applied: its Clusters, its resources by their kind and their name, its strategy, and the marks of the status model", async () => {
    await opened();

    expect(cellOf("complete", "clusters")).toBe("2 of 2");
    expect(cellOf("complete", "resources")).toBe("2");
    expect(linesOf("complete", "resources")).toEqual(["ConfigMap network-manifests and Secret registry-manifests"]);
    expect(cellOf("complete", "strategy")).toBe("ApplyOnce");
    expect(cellOf("complete", "activity")).toBe("Idle");
    expect(cellOf("complete", "health")).toBe("Healthy");
    expect(cellOf("complete", "status")).toBe("Applied");
  });

  it("show what is wrong with a set: the Clusters that are not complete in the tooltip of their number, and the failure in the Status with its condition under it", async () => {
    await opened();

    expect(cellOf("apply-failed", "clusters")).toBe("1 of 2");
    expect(linesOf("apply-failed", "clusters")).toEqual([`Not every resource applied: ${ADD_ON_CLUSTERS.b}`]);
    expect(cellOf("apply-failed", "status")).toBe("A resource could not be applied to a workload cluster");
    expect(linesOf("apply-failed", "status")[0]).toBe("A resource could not be applied to a workload cluster");
    expect(linesOf("apply-failed", "status").join("\n")).toContain("ResourcesApplied");
    expect(linesOf("stale", "clusters")).toContain("It no longer reaches 1 Cluster");
    expect(cellOf("no-selector", "clusters")).toBe("0");
    expect(linesOf("no-selector", "clusters")).toEqual(["It reaches no Cluster"]);
  });

  it("say why a value is missing, in the tooltip of its cell, and leave no cell empty", async () => {
    await opened({
      change: ({ sets }) =>
        sets.set(
          objectsOf("ClusterResourceSet", [], (object) => {
            const spec = object.spec as Fields;

            switch ((object.metadata as Fields).name) {
              case "complete":
                return { ...object, spec: { ...spec, strategy: "Another" } };
              case "reconcile":
                return { ...object, spec: { ...spec, strategy: undefined, resources: [] } };
              case "paused":
                return { ...object, status: undefined };
              default:
                return object;
            }
          }),
        ),
    });

    expect([cellOf("complete", "strategy"), linesOf("complete", "strategy")]).toEqual(["N/A", ["another value"]]);
    expect([cellOf("reconcile", "strategy"), linesOf("reconcile", "strategy")]).toEqual(["N/A", ["not set"]]);
    expect([cellOf("reconcile", "resources"), linesOf("reconcile", "resources")]).toEqual([
      "0",
      ["It names no resource"],
    ]);
    expect([cellOf("deleting", "health"), linesOf("deleting", "health")]).toEqual([
      "N/A",
      ["No health: the ClusterResourceSet is deleting"],
    ]);
    for (const name of rowNames()) {
      for (const cell of ["clusters", "resources", "strategy", "health", "activities", "status"]) {
        expect(cellOf(name, cell), `${name}, ${cell}`).not.toBe("");
      }
    }
  });

  it("say in the tooltip of a Status that reads N/A why it does", async () => {
    // A Cluster selected and applied, by a set whose controller wrote no condition.
    await opened({
      change: ({ sets }) =>
        sets.set(
          objectsOf("ClusterResourceSet", [], (object) => ({ ...object, status: undefined })).filter(
            (set) => set.getName() === "complete",
          ),
        ),
    });

    expect(cellOf("complete", "status")).toBe("N/A");
    expect(linesOf("complete", "status")).toEqual(["not written yet"]);
  });

  it("sort the Clusters by how many are not complete, the most first, and those of a set whose bindings were not read last (P2)", async () => {
    const stores = serving();

    hold(stores, ["no-status"]);
    select([NAMESPACE, NO_STATUS]);
    render(pageOf());
    // A load that fails holds back each of its namespaces, so the refused one has a load of its own.
    await loadEvery([NAMESPACE]);
    stores.bindings.failures = [refusal("clusterresourcesetbindings", NO_STATUS)];
    await loadEvery([NO_STATUS]);

    const order = orderBy("clusters");

    expect(order.slice(0, 2).sort()).toEqual(["missing", "unreadable"]);
    expect(cellOf(NO_STATUS, "clusters")).toBe("N/A");
    expect(order.at(-1)).toBe(NO_STATUS);
  });

  it("sort the resources by their number, the strategy by its word, N/A last, and the Age with the newest first, as the host does (P2)", async () => {
    await opened({
      change: ({ sets }) =>
        sets.set(
          objectsOf("ClusterResourceSet", [], (object) =>
            (object.metadata as Fields).name === "complete"
              ? { ...object, spec: { ...(object.spec as Fields), strategy: "Another" } }
              : object,
          ),
        ),
    });

    expect(orderBy("resources").slice(-2).sort()).toEqual(["complete", "missing"]);
    expect(orderBy("strategy").slice(-2)).toEqual(["reconcile", "complete"]);

    const { items, sortingCallbacks } = lastLayout();

    expect(items.map((set) => sortingCallbacks.age(set))).toEqual(items.map((set) => -set.getCreationTimestamp()));
  });

  it("sort the Status by its text, and N/A after every text, also after one that the alphabet puts after it (P2)", async () => {
    // `paused`, whose controller wrote no `ResourcesApplied`, reads N/A; the last failure of another set begins with a
    // letter after the N.
    await opened({
      change: ({ sets }) =>
        sets.set(
          objectsOf("ClusterResourceSet", [], (object) =>
            (object.metadata as Fields).name === "apply-failed"
              ? withLastFailure(object, "ClusterMatchFailed")
              : object,
          ),
        ),
    });

    const texts = orderBy("status").map((name) => cellOf(name, "status"));

    expect(cellOf("apply-failed", "status")).toBe("The Clusters that it selects could not be listed");
    expect(texts.at(-1)).toBe("N/A");
    expect(texts.filter((text) => text === "N/A")).toHaveLength(1);
    expect(texts.slice(0, -1)).toEqual(texts.slice(0, -1).sort());
  });

  it("follow a Cluster that loses the label of a selector and a binding that gains an entry, with nothing mounted again (P5)", async () => {
    const { stores } = await opened();
    const mounts = host.layoutMounts;

    expect(cellOf("complete", "clusters")).toBe("2 of 2");
    unlabelled(stores, ADD_ON_CLUSTERS.b);
    expect(cellOf("complete", "clusters")).toBe("1 of 1");

    expect(cellOf("wrong-type", "clusters")).toBe("0 of 1");
    recorded(stores, ADD_ON_CLUSTERS.a, "wrong-type");
    expect(cellOf("wrong-type", "clusters")).toBe("1 of 1");
    expect(host.layoutMounts).toBe(mounts);
  });

  it("keep the result of the model for a set as long as the list shows it, and let it go with the set (SPEC-0003, How a view uses it)", async () => {
    const evaluated = vi.spyOn(StatusMemo.prototype, "status");
    const { stores } = await opened();
    const [memo] = evaluated.mock.contexts as StatusMemo[];
    const sets = [...stores.sets.items];
    const { computed } = memo;

    evaluated.mockRestore();
    // Another set changes nothing of the results of these.
    act(() => stores.sets.set(sets.slice(1)));
    expect(memo.computed).toBe(computed);

    // The set that left comes back at the version that it had: its result is computed again, and no other.
    act(() => stores.sets.set(sets));
    expect(rowNames()).toHaveLength(ORDER.length);
    expect(memo.computed).toBe(computed + 1);
  });

  it("turn the tone of a set that is being deleted at the time that its result names, and mount nothing again (SPEC-0003, What it takes and returns)", async () => {
    vi.useFakeTimers({ now: CAPTURE, toFake: ["Date", "setTimeout", "clearTimeout"] });
    await opened();

    const tone = () =>
      within(rowOf("deleting")).getByTestId("capi-cluster-resource-set-activity").getAttribute("data-tone");
    const [first, mounts] = [tone(), host.layoutMounts];

    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(tone()).toBe(first);
    act(() => {
      vi.advanceTimersByTime(24 * 60 * 60 * 1000);
    });
    expect(tone()).not.toBe(first);
    expect(host.layoutMounts).toBe(mounts);
  });
});

describe("the search (SPEC-0014, P2; SPEC-0008, P3)", () => {
  it.each([
    ["the name", "left-beh", ["left-behind"]],
    ["the health", "healthy", ["complete", "reconcile", "stale"]],
    ["a Cluster that the set no longer reaches", ADD_ON_CLUSTERS.c, ["stale"]],
    ["a resource", "registry-manifests", ["complete", "wrong-type"]],
    ["the strategy", "Reconcile", ["reconcile"]],
    ["the activity", "deleting", ["deleting"]],
    ["the Status", "could not be applied", ["apply-failed"]],
  ])("matches %s", async (_what, search, names) => {
    await opened();

    expect(found(search).filter((name) => !(search === "healthy" && cellOf(name, "health") !== "Healthy"))).toEqual(
      names,
    );
  });

  it("matches Degraded, the filter by state, with the rows that show it", async () => {
    await opened();

    const degraded = rowNames().filter((name) => cellOf(name, "health") === "Degraded");

    expect(degraded.length).toBeGreaterThan(0);
    expect(found("Degraded")).toEqual(degraded.sort());
  });

  it("matches the namespace, which the fields of the host hold", async () => {
    await opened({ states: ["no-status"] });

    expect(found(NAMESPACE)).toEqual(ORDER);
  });
});

describe("the chip of a Cluster (SPEC-0014, P3; SPEC-0008, P2)", () => {
  const C = `${NAMESPACE}/${ADD_ON_CLUSTERS.c}`;
  const A = `${NAMESPACE}/${ADD_ON_CLUSTERS.a}`;
  // The sets that select the first Cluster, and those that its binding names.
  const OF_A = ORDER.filter((name) => !["unreachable", "left-behind", "no-selector"].includes(name));
  // Those that its binding names alone.
  const BOUND_TO_A = ["apply-failed", "complete", "deleting", "missing", "reconcile", "stale", "unreadable"];

  it("shows no chip without the parameter", async () => {
    await opened();

    expect(chip()).toBeNull();
  });

  it("shows the sets of the Cluster alone, counted in the header, under a chip that names it, with no notice, and mounts nothing again", async () => {
    const { cluster } = await opened();
    const mounts = host.layoutMounts;

    act(() => cluster.set(A));
    expect(chip()?.textContent).toContain(ADD_ON_CLUSTERS.a);
    expect(rowNames().sort()).toEqual(OF_A);
    expect(header()).toContain(`${OF_A.length} items`);
    expect([chipNotice("clusters"), chipNotice("bindings")]).toEqual([null, null]);

    // A set that no longer selects the Cluster, and whose binding names it.
    act(() => cluster.set(C));
    expect(rowNames()).toEqual(["stale"]);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("follows a binding that gains an entry and a Cluster that loses the label of a selector, in the rows and in the count of the header, with nothing mounted again", async () => {
    const { stores } = await opened({ cluster: A });
    const mounts = host.layoutMounts;

    recorded(stores, ADD_ON_CLUSTERS.a, "unreachable");
    expect(rowNames().sort()).toEqual([...OF_A, "unreachable"].sort());
    expect(header()).toContain(`${OF_A.length + 1} items`);

    // What the binding names stays, and what only a selector gave leaves.
    unlabelled(stores, ADD_ON_CLUSTERS.a);
    expect(rowNames().sort()).toEqual([...BOUND_TO_A, "unreachable"].sort());
    expect(header()).toContain(`${BOUND_TO_A.length + 1} items`);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("clears the parameter once on a click on the chip, and gives the focus that the chip held to the search of the layout", async () => {
    const { cluster, details } = await opened({ cluster: A });

    chip()?.focus();
    act(() => chip()?.click());

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(details.clear).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
    expect(rowNames()).toHaveLength(ORDER.length);
    expect(document.activeElement).toBe(screen.getByTestId("host-search"));
  });

  it("leaves the focus where it is when the chip did not hold it", async () => {
    await opened({ cluster: A });
    nameOf(SET("complete")).focus();

    act(() => chip()?.click());

    expect(document.activeElement).toBe(nameOf(SET("complete")));
  });

  it("shows, when no Cluster has that name, the sets that a binding of that name still names", async () => {
    await opened({
      cluster: C,
      change: ({ clusters }) =>
        clusters.set(clusters.items.filter((cluster) => cluster.getName() !== ADD_ON_CLUSTERS.c)),
    });

    expect(rowNames()).toEqual(["stale"]);
    expect(chipNotice("clusters")).toBeNull();
  });

  it("says that the Cluster has no set, that its namespace is not selected, and that the address names no Cluster, as written", async () => {
    const { cluster } = await opened({ cluster: `${NAMESPACE}/another` });

    expect(screen.getByTestId("capi-cluster-resource-sets-empty").textContent).toBe(
      `No ClusterResourceSets of another in ${NAMESPACE}`,
    );
    expect(header()).toContain("0 items");

    act(() => cluster.set("elsewhere/another"));
    expect(screen.getByTestId("capi-cluster-resource-sets-filter-outside").textContent).toBe(
      "The namespace elsewhere of the Cluster another is not selected in the namespace filter, so the page has not read its ClusterResourceSets.",
    );
    expect(screen.queryByTestId("capi-cluster-resource-sets-filter-neither")).toBeNull();

    act(() => cluster.set("no-slash"));
    expect(screen.getByTestId("capi-cluster-resource-sets-filter-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
    expect(rowNames()).toEqual([]);
  });

  it("shows the spinner of the layout, and no word, while the Clusters or the bindings load", async () => {
    const stores = serving();

    hold(stores);
    select([NAMESPACE]);
    render(pageOf(paramOf(), paramOf(A)));
    await loadEvery([NAMESPACE], ["ClusterResourceSet", "Cluster"]);

    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(rowNames()).toEqual([]);
    expect(screen.queryByTestId("capi-cluster-resource-sets-empty")).toBeNull();
    expect(header()).not.toContain("0 items");

    await loadEvery([NAMESPACE], ["ClusterResourceSetBinding"]);
    expect(rowNames().sort()).toEqual(OF_A);
  });

  it("shows, with the Clusters refused, the sets that the binding names, under the sentence of what it does not show and the permission", async () => {
    await opened({ cluster: A, change: refuseClusters });

    expect(rowNames().sort()).toEqual(BOUND_TO_A);
    expect(header()).toContain(`${BOUND_TO_A.length} items`);
    expect(chipNotice("clusters")?.textContent).toContain(
      `The Clusters could not be read: a ClusterResourceSet that selects ${ADD_ON_CLUSTERS.a} and recorded nothing for it is not shown.`,
    );
    expect(paragraphsOf(chipNotice("clusters"))).toEqual([CLUSTERS_TAKE]);
    expect(chipNotice("bindings")).toBeNull();
  });

  it("shows, with the bindings refused, the sets whose selector selects the Cluster, under the sentence of what it does not show and the permission", async () => {
    const { cluster } = await opened({ cluster: A, change: refuseBindings });

    expect(rowNames().sort()).toEqual(OF_A);
    expect(chipNotice("bindings")?.textContent).toContain(
      `The ClusterResourceSetBindings could not be read: a ClusterResourceSet that no longer selects ${ADD_ON_CLUSTERS.a} is not shown.`,
    );
    expect(paragraphsOf(chipNotice("bindings"))).toEqual([BINDINGS_TAKE]);

    // No set selects the third Cluster: the sentence stays over the words of the filter.
    act(() => cluster.set(C));
    expect(screen.getByTestId("capi-cluster-resource-sets-empty").textContent).toBe(
      `No ClusterResourceSets of ${ADD_ON_CLUSTERS.c} in ${NAMESPACE}`,
    );
    expect(chipNotice("bindings")).not.toBeNull();
    expect(header()).toContain("not counted");
    expect(header()).not.toContain("0 items");

    // Without the chip nothing of it stays.
    act(() => chip()?.click());
    expect(chipNotice("bindings")).toBeNull();
  });

  it("shows, with both refused, no set, with the words that it cannot tell them and both permissions in the place of the rows", async () => {
    const { cluster } = await opened({
      cluster: A,
      change: (stores) => {
        refuseClusters(stores);
        refuseBindings(stores);
      },
    });
    const neither = () => screen.queryByTestId("capi-cluster-resource-sets-filter-neither");

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-layout").contains(neither())).toBe(true);
    expect([...(neither()?.children ?? [])].map((line) => line.textContent)).toEqual([
      `Neither the Clusters nor the ClusterResourceSetBindings could be read: the page cannot tell the ClusterResourceSets of ${ADD_ON_CLUSTERS.a}.`,
      CLUSTERS_TAKE,
      BINDINGS_TAKE,
    ]);
    expect(screen.queryByTestId("capi-cluster-resource-sets-empty")).toBeNull();
    expect([chipNotice("clusters"), chipNotice("bindings")]).toEqual([null, null]);
    expect(header()).toContain("not counted");
    expect(header()).not.toContain("0 items");

    act(() => cluster.clear());
    expect(neither()).toBeNull();
    expect(rowNames()).toHaveLength(ORDER.length);
    expect(header()).toContain(`${ORDER.length} items`);
  });

  it("says the words of the filter, and nothing of the two kinds, when the sets of the namespace of the Cluster were refused", async () => {
    await opened({
      cluster: `${NO_STATUS}/${NO_STATUS}`,
      states: ["no-status"],
      change: ({ sets, clusters }) => {
        sets.set(sets.items.filter((set) => set.getNs() === NAMESPACE));
        sets.failures = [refusal("clusterresourcesets", NO_STATUS)];
        clusters.failures = [refusal("clusters", NO_STATUS, "cluster.x-k8s.io")];
      },
    });

    expect(screen.getByTestId("capi-cluster-resource-sets-filter-held").textContent).toBe(
      `The ClusterResourceSets of the namespace ${NO_STATUS} could not be read, and are held back until a load of them ends well.`,
    );
    expect(chipNotice("clusters")).toBeNull();
  });

  it("turns the tone of the set of the details that the filter leaves out at the time that its result names (SPEC-0003, What it takes and returns)", async () => {
    vi.useFakeTimers({ now: CAPTURE, toFake: ["Date", "setTimeout", "clearTimeout"] });
    await opened({ cluster: C, details: SET("deleting") });

    const tone = () => screen.getByTestId("capi-details-activity").getAttribute("data-tone");
    const first = tone();

    expect(rowNames()).toEqual(["stale"]);
    act(() => {
      vi.advanceTimersByTime(24 * 60 * 60 * 1000);
    });
    expect(tone()).not.toBe(first);
  });

  it("keeps the details of a set that the filter leaves out", async () => {
    await opened({ cluster: C, details: SET("complete") });

    expect(rowNames()).toEqual(["stale"]);
    expect(title()).toBe("ClusterResourceSet: complete");
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });
});

describe("the states before the list (SPEC-0014, P1; SPEC-0004, P20)", () => {
  it("start a new list, with the rows that it reads anew, when the host replaces the store of the ClusterResourceSets under the same base (SPEC-0004, P19)", async () => {
    const { stores } = await opened();
    const replacing = new FakeStore(TREE_APIS.clusterResourceSets);

    expect(rowNames()).toHaveLength(ORDER.length);
    replacing.set(stores.sets.items.filter((set) => set.getName() === "paused"));
    act(() => host.registerApi({ ...TREE_APIS.clusterResourceSets }, replacing));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery([NAMESPACE]);
    expect(rowNames()).toEqual(["paused"]);
  });

  it("say that the host is checking, that the cluster serves no ClusterResourceSet, and that it serves them at an older version alone, with the group of the kind", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-cluster-resource-sets-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Cluster Resource Sets");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    // The Clusters alone do not tell it: the page is that of another group.
    serve();
    render(pageOf());
    expect(screen.getByTestId("capi-cluster-resource-sets-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no ClusterResourceSet at addons.cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, SETS];
    });
    host.registerApi({
      ...TREE_APIS.clusterResourceSets,
      apiVersionWithGroup: `${GROUP}/v1beta1`,
      apiBase: `/apis/${GROUP}/v1beta1/clusterresourcesets`,
    });
    render(pageOf());
    expect(screen.getByTestId("capi-cluster-resource-sets-older").textContent).toBe(
      "This cluster serves ClusterResourceSets at v1beta1 alone, which this extension does not read: it reads addons.cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("give way to the list once the host registers the API and its store", () => {
    runInAction(() => {
      host.crdStore.items = [SETS];
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-cluster-resource-sets-checking")).toBeDefined();

    act(() => host.registerApi(TREE_APIS.clusterResourceSets, new FakeStore(TREE_APIS.clusterResourceSets)));

    expect(screen.queryByTestId("capi-cluster-resource-sets-checking")).toBeNull();
    expect(screen.getByTestId("host-layout")).toBeDefined();
  });
});

describe("the states that are not the happy one (SPEC-0014; SPEC-0004, P25, P26)", () => {
  it("show the spinner of the layout and no count until the sets are read, then the words of the Empty state", async () => {
    serving();
    select([NAMESPACE]);
    render(pageOf());

    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(header()).not.toContain("0 items");
    expect(screen.queryByTestId("capi-cluster-resource-sets-empty")).toBeNull();

    await loadEvery([NAMESPACE]);

    expect(screen.getByTestId("capi-cluster-resource-sets-empty").textContent).toBe(
      "No ClusterResourceSets in the selected namespaces",
    );
    expect(header()).toContain("0 items");
  });

  it("show the spinner of the host in the Clusters cell, never 0, and in the marks of state, until the Clusters and the bindings answer, and sort those rows last", async () => {
    const stores = serving();
    const pending = (name: string) =>
      within(rowOf(name)).queryByTestId("capi-cluster-resource-set-clusters-pending") !== null;

    hold(stores, ["no-status"]);
    select([NAMESPACE, NO_STATUS]);
    render(pageOf());
    await loadEvery([NAMESPACE, NO_STATUS], ["ClusterResourceSet"]);

    expect(pending("complete")).toBe(true);
    expect(within(rowOf("complete")).queryByTestId("capi-cluster-resource-set-clusters")).toBeNull();
    expect(within(rowOf("complete")).getAllByTestId("host-cell-spinner")).toHaveLength(3);
    expect(cellOf("complete", "resources")).toBe("2");

    // The host reads the two kinds of one of the two namespaces first.
    await loadEvery([NAMESPACE], ["Cluster"]);
    expect(pending("complete")).toBe(true);
    await loadEvery([NAMESPACE], ["ClusterResourceSetBinding"]);
    expect([pending("complete"), pending(NO_STATUS)]).toEqual([false, true]);
    expect(within(rowOf("complete")).queryByTestId("host-cell-spinner")).toBeNull();
    for (const column of ["clusters", "activity", "condition"]) {
      expect(orderBy(column).at(-1), column).toBe(NO_STATUS);
    }
  });

  it("say a refusal of the sets in the place of the rows, once, with its permission, and not counted in the header", async () => {
    const stores = serving();

    select([NAMESPACE]);
    render(pageOf());
    stores.sets.failures = [refusal("clusterresourcesets", NAMESPACE)];
    await loadEvery([NAMESPACE]);

    const said = screen.getAllByTestId("capi-notice-list-restricted");

    expect(said).toHaveLength(1);
    expect(screen.getByTestId("host-layout").contains(said[0])).toBe(true);
    expect(said[0].textContent).toMatch(/get, list and watch on clusterresourcesets of addons\.cluster\.x-k8s\.io/);
    expect(
      within(screen.getByTestId("host-header")).getByTestId("capi-cluster-resource-sets-not-counted").textContent,
    ).toBe("not counted");
    expect(screen.queryByTestId("capi-cluster-resource-sets-empty")).toBeNull();
  });

  it.each([
    ["the bindings", refuseBindings, "ClusterResourceSetBinding", BINDINGS_TAKE],
    ["the Clusters", refuseClusters, "Cluster", CLUSTERS_TAKE],
  ])(
    "keep the rows when %s are refused, the Clusters N/A with the permission, and say it over the list",
    async (_what, change, kind, takes) => {
      await opened({ change });

      expect(rowNames()).toHaveLength(ORDER.length);
      for (const name of ["complete", "no-selector"]) {
        expect(cellOf(name, "clusters")).toBe("N/A");
        expect(linesOf(name, "clusters")).toEqual(["Not read.", takes]);
      }
      // Its health still says what the condition says.
      expect(cellOf("complete", "health")).toBe("Healthy");
      expect(screen.getByTestId(`capi-notice-kind-${kind}`).textContent).toMatch(
        /the Clusters column of the ClusterResourceSets of those namespaces reads N\/A/,
      );
    },
  );

  it("keep the rows of a refresh that failed, and say over them that it did until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened();
    const refresh = () => screen.queryByTestId("capi-notice-list-refresh");

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.sets.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(refresh()?.textContent).toMatch(/The ClusterResourceSets could not be read again/);
    expect(rowNames()).toHaveLength(ORDER.length);

    act(() => stores.sets.recoverReload());
    expect(refresh()).toBeNull();
  });

  it("hold the read of the providers while the page is mounted, and let it go as it unmounts (SPEC-0006, P20)", async () => {
    await opened();
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
    expect(heldProvidersRead()?.holders).toBe(1);

    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });
});

describe("the budget of the watches of the page (SPEC-0004, P19, P34; SPEC-0014, What the views read)", () => {
  // Namespaces that a filter selects beside those that hold the objects of a case, and that hold none.
  const more = (count: number) => Array.from({ length: count }, (_, index) => `more-${index + 1}`);

  function selectAmong(known: string[], namespaces: string[]) {
    runInAction(() => {
      host.context.allNamespaces = known;
      host.context.contextNamespaces = namespaces;
      host.context.hasSelectedAll = false;
      host.context.isLoadingAll = (asked) => known.length > 1 && known.every((namespace) => asked.includes(namespace));
    });
  }

  it("reads every namespace over the whole cluster past it, with no word of it, and lists and opens nothing of a namespace that the filter does not select", async () => {
    const stores = serving();
    // Three kinds in 67 namespaces are 201 watches.
    const filter = [NAMESPACE, ...more(66)];
    const known = [...filter, NO_STATUS, "default"];
    const details = paramOf();

    hold(stores, ["no-status"]);
    selectAmong(known, filter);
    render(pageOf(details));
    await loadEvery(filter);

    for (const store of Object.values(stores) as FakeStore[]) {
      expect(
        store.loadAll.mock.calls.map(([options]) => options?.namespaces),
        store.api.kind,
      ).toEqual([known]);
    }
    expect(stores.sets.items).toHaveLength(ORDER.length + 1);
    expect(rowNames().sort()).toEqual(ORDER);
    expect(header()).toContain(`${ORDER.length} items`);
    expect(document.querySelectorAll('[data-testid^="capi-notice-"]')).toHaveLength(0);

    // Not even in the details, which then read that namespace through stores of their own (SPEC-0014, P4).
    const built = host.builtStores.length;

    act(() => details.set(`${NO_STATUS}/any`));
    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No ClusterResourceSet ${NO_STATUS}/any is in the namespace ${NO_STATUS}, which was read.`,
    );
    expect(host.builtStores.length).toBeGreaterThan(built);
  });

  it("follows, in 70 namespaces read one by one, the kinds that fit, the ClusterResourceSets first, and names the other over the list, whose rows stay", async () => {
    const stores = serving();
    const filter = [NAMESPACE, ...more(69)];

    hold(stores);
    selectAmong([...filter, "default"], filter);
    // A user who may not watch every resource of the core group, for whom the host reads what the filter selects.
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery(filter);
    for (const adapter of adaptersOf(lastLayout())) adapter.subscribe({ abortController: new AbortController() });

    expect(rowNames()).toHaveLength(ORDER.length);
    expect(cellOf("complete", "clusters")).toBe("2 of 2");
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toMatch(
      /^The ClusterResourceSetBindings were read once, at .*3 kinds in 70 namespaces.*Select 66 namespaces or fewer to have every kind followed\.$/,
    );
    expect(
      (Object.values(stores) as FakeStore[])
        .filter((store) => store.subscribe.mock.calls.length > 0)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual(["Cluster", "ClusterResourceSet"]);
  });
});

describe("the details (SPEC-0014, P4; SPEC-0004, P6, P13, P15)", () => {
  const sections = () =>
    [
      ...screen.getByTestId("capi-cluster-resource-set-details-view").querySelectorAll("[data-testid*='-section-']"),
    ].map((section) => section.getAttribute("data-testid"));

  it("open from the name of a row, a button, by the address of the set, with the metadata of the host, the sections of a set and the events, last, and close on their icon", async () => {
    const { details } = await opened();
    const name = nameOf(SET("apply-failed"));

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    fireEvent.click(name);

    expect(details.set.mock.calls).toEqual([[SET("apply-failed")]]);
    expect(title()).toBe("ClusterResourceSet: apply-failed");
    expect(sections()).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-details-section-selection",
      "capi-details-section-clusters",
      "capi-details-section-resources",
      "capi-details-section-conditions",
      "capi-details-section-events",
    ]);
    expect(screen.getByTestId("capi-details-health").textContent).toBe(cellOf("apply-failed", "health"));
    expect(screen.getAllByTestId("capi-details-condition").map((condition) => condition.textContent ?? "")).toEqual([
      expect.stringMatching(/^ResourcesApplied/),
      expect.stringMatching(/^Paused/),
    ]);

    fireEvent.click(screen.getByTestId("capi-cluster-resource-set-details-close"));

    expect(details.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-cluster-resource-set-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(SET("apply-failed")));
  });

  it("open on a click on a row", async () => {
    const { details } = await opened();

    fireEvent.click(rowOf("paused"));

    expect(details.get()).toBe(SET("paused"));
    expect(title()).toBe("ClusterResourceSet: paused");
  });

  it("have no section Conditions for a set with none", async () => {
    await opened({ states: ["no-status"], details: `${NO_STATUS}/${NO_STATUS}` });

    expect(sections()).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-details-section-selection",
      "capi-details-section-clusters",
      "capi-details-section-resources",
      "capi-details-section-events",
    ]);
  });

  it("show neither the message of the deprecated condition nor the hash of an entry, in the list and in the details (P6, Safety)", async () => {
    const { details } = await opened();

    for (const name of ORDER) {
      act(() => details.set(SET(name)));

      expect(document.body.textContent, name).not.toMatch(/never-shown|sha256|0123456789abcdef/);
    }
  });

  it.each([
    [
      "capi-details-invalid",
      "no-slash",
      'The address names no ClusterResourceSet: the value of details is "no-slash", which is not <namespace>/<name>.',
    ],
    [
      "capi-details-not-found",
      SET("another"),
      `No ClusterResourceSet ${NAMESPACE}/another is in the namespace ${NAMESPACE}, which was read.`,
    ],
  ])("say %s of an address that opens no set", async (id, address, words) => {
    await opened({ details: address });

    expect(screen.getByTestId(id).textContent).toBe(words);
  });

  it("open a set of a namespace that the filter does not select through stores of their own, of the sets, of their bindings and of the Clusters, and of no Secret and no ConfigMap (P4, Safety)", async () => {
    const elsewhere = "elsewhere";
    const moved: Change = (object) => ({
      ...object,
      metadata: { ...(object.metadata as Fields), namespace: elsewhere },
    });
    const { details } = await opened();

    for (const [api, kind] of [
      [APIS.clusters, "Cluster"],
      [TREE_APIS.clusterResourceSets, "ClusterResourceSet"],
      [TREE_APIS.clusterResourceSetBindings, "ClusterResourceSetBinding"],
    ] as const) {
      host.cluster.set(api.apiBase, { items: objectsOf(kind, [], moved), failures: [] });
    }

    const built = host.builtStores.length;

    act(() => details.set(`${elsewhere}/missing`));
    await settle();

    expect(title()).toBe("ClusterResourceSet: missing");
    expect(screen.getAllByTestId("capi-set-cluster-applied").map((cell) => cell.textContent)).toEqual([
      "1 of 2",
      "1 of 2",
    ]);
    expect(rowNames().sort()).toEqual(ORDER);

    const kinds = (host.builtStores.slice(built) as { api: { kind: string } }[]).map(({ api }) => api.kind);

    // The events are the read of the details themselves (SPEC-0017, P2).
    expect([...new Set(kinds)].filter((kind) => kind !== "Event").sort()).toEqual([...EVERY_KIND].sort());
  });

  it("keep what they showed of a set that is not there any more, and say so", async () => {
    const { stores } = await opened({ details: SET("complete") });

    act(() => stores.sets.set(stores.sets.items.filter((set) => set.getName() !== "complete")));

    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
  });
});

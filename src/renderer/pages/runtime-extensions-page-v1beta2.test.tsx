// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { DEFINITIONS, definition, FakeStore, hostObject, serve } from "../../../test/host-stores";
import { withMetadata, withSpec } from "../../../test/status-objects";
import { viewHostOfMocks } from "../../../test/view-host";
import { extensionConfigFixtures } from "../../../test/view-sources";
import { ExtensionConfigPanel } from "../details/extension-config-details";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { COLUMNS, ExtensionConfigPageSource, RuntimeExtensionsPage, TABLE_ID } from "./runtime-extensions-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { HostObject } from "../../../test/host-stores";
import type { ExtensionConfig } from "../api/extension-config/extension-config-v1beta2";

// The cases of SPEC-0015, "Tests", "Unit", `runtime-extensions-page-v1beta2.test.tsx` (P10, P11, P13): the props that the
// layout of the host gets, the stores that the page asks for and those that it never asks for, the rows of the fixtures,
// their sort and their search, the four cases of SPEC-0004, P20, the states that are not the happy one, a filter of the
// namespaces that changes and moves no row, the details that the name opens, with their focus and their states, and the
// reads that the page publishes for the panel. The values of the cells have their cases in
// `src/common/views/extension-config-cells.test.ts`, and the sections of the details theirs in
// `details/extension-config-details.test.tsx`.

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
}

interface LayoutProps {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isReady: boolean;
  isSelectable: boolean;
  renderItemMenu: (item: HostObject) => unknown;
  addRemoveButtons: { onRemove?: unknown };
  tableId: string;
  renderHeaderTitle: string;
  // The namespace that the fields of the host hold is undefined for a kind that has none.
  searchFilters: ((extension: HostObject) => (string | undefined)[])[];
  sortingCallbacks: Record<string, (extension: HostObject) => string | number | (string | number)[]>;
  renderTableHeader: unknown[];
  tableProps: { sortByDefault?: { sortBy?: string; orderBy?: string } };
}

const layout = Renderer.Component.KubeObjectListLayout;

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const P = "capi-runtime-extensions";
const VIEW = "capi-extension-config-details-view";
const RUNTIME = "runtime.cluster.x-k8s.io";
const IP_ADDRESSES = "freelens-capi-ip-addresses";
const HEALTHY = "freelens-capi-healthy";
const DEFINITION = definition(`extensionconfigs.${RUNTIME}`, RUNTIME, "ExtensionConfig");
const API = {
  kind: "ExtensionConfig",
  apiVersionWithGroup: `${RUNTIME}/v1beta2`,
  apiBase: `/apis/${RUNTIME}/v1beta2/extensionconfigs`,
  apiResource: "extensionconfigs",
  isNamespaced: false,
};
const NAMES = extensionConfigFixtures().map(({ metadata }) => metadata.name ?? "");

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
    <RuntimeExtensionsPage
      params={{ details: param as unknown as Extensions.Navigation.PageParam<string> }}
      extension={EXTENSION}
    />
  );
}

const lastLayout = () => layout.mock.calls.at(-1)?.[0] as unknown as LayoutProps;
const adaptersOf = ({ store, dependentStores }: LayoutProps) => [store, ...dependentStores];

async function loadEvery(namespaces: readonly string[], onlyKinds?: readonly string[]) {
  await act(async () => {
    await Promise.all(
      adaptersOf(lastLayout())
        .filter(({ api }) => onlyKinds === undefined || onlyKinds.includes(api.kind))
        .map((adapter) =>
          adapter.loadAll({ namespaces, reqInit: { signal: new AbortController().signal }, onLoadFailure: vi.fn() }),
        ),
    );
  });
}

function select(namespaces: readonly string[]) {
  runInAction(() => {
    host.context.contextNamespaces = [...namespaces];
    host.context.allNamespaces = [IP_ADDRESSES, HEALTHY, "default"];
    host.context.hasSelectedAll = false;
  });
}

const objectOf = (object: KubeObject) => hostObject(object as unknown as Record<string, unknown>);

// The host of a cluster that serves Cluster API with the runtime extensions, whose stores hold these ExtensionConfigs and
// the ClusterClasses of the set of the IP addresses.
function serving(objects: readonly KubeObject[] = extensionConfigFixtures()) {
  const stores = serve(undefined, [...DEFINITIONS, DEFINITION]);
  const extensions = new FakeStore(API);

  extensions.set(objects.map(objectOf));
  host.registerApi(API, extensions);
  stores.clusterClasses?.set(
    fixtureSet("ip-addresses")
      .filter(({ kind }) => kind === "ClusterClass")
      .map(objectOf),
  );
  runInAction(() => {
    host.namespaceStore.items = [IP_ADDRESSES, HEALTHY, "default"].map((name) => ({
      getName: () => name,
      metadata: { name, labels: { "kubernetes.io/metadata.name": name } },
    }));
  });
  select([IP_ADDRESSES]);
  return { ...stores, extensions };
}

async function opened({ objects, details = "" }: { objects?: readonly KubeObject[]; details?: string } = {}) {
  const stores = serving(objects);
  const param = detailsParam(details);

  render(pageOf(param));
  await loadEvery([IP_ADDRESSES]);
  return { stores, param };
}

const rowNames = () =>
  screen.queryAllByTestId("host-row").map((row) => within(row).getByTestId("capi-extension-name").textContent);

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-extension-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

const nameOf = (name: string) => within(rowOf(name)).getByRole("button", { name }) as HTMLButtonElement;
const cellOf = (name: string, cell: string) => within(rowOf(name)).getByTestId(`capi-extension-${cell}`);
const header = () => screen.getByTestId("host-header").textContent ?? "";
const title = () =>
  within(screen.getByTestId("capi-extension-config-details")).getByTestId("host-drawer-title").textContent;

// The names of the rows as the table of the host orders them by a column, the keys of two rows compared element by
// element (freelens:packages/core/src/renderer/components/table/sorting.ts:11-52, at v2.2.0).
function orderBy(column: string): string[] {
  const { items, sortingCallbacks } = lastLayout();
  const keyOf = (item: HostObject) => [sortingCallbacks[column](item)].flat();

  return [...items]
    .sort((left, right) => {
      const [keys, others] = [keyOf(left), keyOf(right)];
      const at = keys.findIndex((key, index) => key !== others[index]);

      return at === -1 ? 0 : keys[at] < others[at] ? -1 : 1;
    })
    .map((item) => item.getName());
}

// The names of the rows that the search of the host keeps, by the fields that the page gives it.
function found(search: string): string[] {
  const { items, searchFilters } = lastLayout();

  return items
    .filter((item) =>
      searchFilters.some((filter) => filter(item).some((text) => text?.toLowerCase().includes(search.toLowerCase()))),
    )
    .map((item) => item.getName())
    .sort();
}

const refusal = (resource: string, group: string) =>
  new Error(`Failed to load /apis/${group}/v1beta2/${resource}`, {
    cause: {
      kind: "Status",
      code: 403,
      message: `${resource}.${group} is forbidden: cannot list resource "${resource}" at the cluster scope`,
    },
  });

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (SPEC-0015, Two pages, P10; SPEC-0004, P19)", () => {
  it("gets no selection, no menu but an empty cell in each row, no remove button, the id of its list, its title, and the Condition column as its default sort", async () => {
    await opened();

    const props = lastLayout();

    expect(props.tableId).toBe(TABLE_ID);
    expect(TABLE_ID).toBe("clusterApiExtensionConfigsTable");
    expect(props.renderHeaderTitle).toBe("Runtime Extensions");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu(props.items[0])).toBeNull();
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "condition", orderBy: "asc" });
  });

  it("gets the eight columns of the spec in their order, each with a sort of its own, and none of a namespace or of a Cluster", async () => {
    await opened();

    const props = lastLayout();

    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(COLUMNS.map(({ id }) => id)).toEqual([
      "name",
      "endpoint",
      "handlers",
      "namespaces",
      "activity",
      "condition",
      "status",
      "age",
    ]);
    expect(Object.keys(props.sortingCallbacks).sort()).toEqual(COLUMNS.map(({ sortBy }) => sortBy).sort());
  });

  it("gets the ExtensionConfigs as its store and the ClusterClasses alone as its dependent one, and asks for no Secret, no Service, no Namespace and no other kind (P14, Safety)", async () => {
    const unread = ["Secret", "Service", "Namespace", "ConfigMap"].map((kind) => {
      const api = {
        kind,
        apiVersionWithGroup: "v1",
        apiBase: `/api/v1/${kind.toLowerCase()}s`,
        isNamespaced: kind !== "Namespace",
      };
      const store = new FakeStore(api);

      return { api, store };
    });
    const { extensions, ...stores } = serving();

    for (const { api, store } of unread) host.registerApi(api, store);
    render(pageOf());
    await loadEvery([IP_ADDRESSES]);

    expect(adaptersOf(lastLayout()).map(({ api }) => api.kind)).toEqual(["ExtensionConfig", "ClusterClass"]);
    expect(extensions.loadAll).toHaveBeenCalled();
    for (const { store } of unread) expect(store.loadAll).not.toHaveBeenCalled();
    for (const [name, store] of Object.entries(stores)) {
      if (name !== "clusterClasses") expect(store.loadAll, name).not.toHaveBeenCalled();
    }
    expect(host.crdGet).not.toHaveBeenCalled();
  });
});

describe("the rows (SPEC-0015, P10)", () => {
  it("are every ExtensionConfig of the cluster, counted in the header, with their cells", async () => {
    await opened();

    expect(rowNames().sort()).toEqual([...NAMES].sort());
    expect(header()).toContain(`${NAMES.length} items`);
    expect(cellOf("discovered", "endpoint").textContent).toBe(`Service ${IP_ADDRESSES}/discovered:443`);
    expect(cellOf("discovered", "handlers").textContent).toBe("4");
    expect(cellOf("selected", "namespaces").textContent).toBe("2 selected");
    expect(cellOf("paused", "activity").textContent).toContain("Paused");
    expect(cellOf("not-discovered", "health").textContent).toContain("Unhealthy");
    expect(within(rowOf("ca-pending")).getByTestId("capi-extension-stale").textContent).toBe("stale");
  });

  it("come in the default order: the worst condition first, one that is stale before those that are not, then by name", async () => {
    await opened();

    expect(orderBy("condition")).toEqual([
      "not-discovered",
      ...["ca-pending", "never"],
      "paused",
      ...["discovered", "selected", "with-settings"],
    ]);
  });

  it("sort by each other column, an extension with no endpoint and a selector that counts no namespace last", async () => {
    const copy = (name: string, spec: Record<string, unknown>) =>
      withMetadata(withSpec(extensionConfigFixtures()[0] as never, spec), { name }) as unknown as KubeObject;
    const without = copy("a-without", { clientConfig: {} });
    const noSelector = copy("a-no-selector", { namespaceSelector: undefined });
    const notValid = copy("a-not-valid", {
      namespaceSelector: { matchExpressions: [{ key: "a", operator: "Unknown" }] },
    });

    await opened({ objects: [...extensionConfigFixtures(), without, noSelector, notValid] });

    expect(orderBy("endpoint").at(-1)).toBe("a-without");
    expect(orderBy("name").slice(0, 3)).toEqual(["a-no-selector", "a-not-valid", "a-without"]);
    expect(orderBy("handlers").at(-1)).toBe("discovered");
    expect(cellOf("a-no-selector", "namespaces").textContent).toBe("Not set");
    expect(cellOf("a-not-valid", "namespaces").textContent).toBe("Selector not valid");
    expect(orderBy("namespaces").slice(-3)).toEqual(["selected", "a-no-selector", "a-not-valid"]);
    expect(orderBy("activity")[0]).toBe("paused");
    // By the text of the cell: "Discovered", the headline of the error, N/A.
    expect(orderBy("status").filter((name) => ["discovered", "never", "not-discovered"].includes(name))).toEqual([
      "discovered",
      "not-discovered",
      "never",
    ]);

    // With no labels to count by, the count that is not known sorts last too.
    act(() => {
      runInAction(() => {
        host.namespaceStore.items = [];
      });
    });
    expect(orderBy("namespaces").slice(-3).sort()).toEqual(["a-no-selector", "a-not-valid", "selected"]);
  });

  it("show the spinner of the host in the three columns of state while the read of the providers has not answered, and sort after every other there", async () => {
    host.cluster.set("/apis/apps/v1/deployments", { items: [], failures: [] });
    host.loadGate = new Promise(() => undefined);
    await opened();

    const { items, sortingCallbacks } = lastLayout();
    const row = rowOf("discovered");

    expect(within(row).getAllByTestId("host-cell-spinner")).toHaveLength(3);
    expect(row.textContent).not.toMatch(/Healthy|Idle/);
    expect(cellOf("discovered", "handlers").textContent).toBe("4");
    for (const column of ["condition", "activity"]) {
      expect(sortingCallbacks[column](items[0]), column).toEqual([Number.MAX_SAFE_INTEGER, items[0].getName()]);
    }
  });

  it("change by themselves at the time that the result of one names, a deletion that passes the threshold of the model, and mount nothing again (SPEC-0003, What it takes and returns)", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);
    await opened({
      objects: extensionConfigFixtures().map((object) =>
        object.metadata.name === "discovered"
          ? (withMetadata(object as never, {
              deletionTimestamp: new Date(CAPTURE - 1_000).toISOString(),
            }) as unknown as KubeObject)
          : object,
      ),
    });

    const listed = screen.getByTestId("host-layout");
    const before = rowOf("discovered").innerHTML;

    act(() => vi.advanceTimersByTime(898_999));
    expect(rowOf("discovered").innerHTML).toBe(before);
    act(() => vi.advanceTimersByTime(2));
    expect(rowOf("discovered").innerHTML).not.toBe(before);
    expect(screen.getByTestId("host-layout")).toBe(listed);
  });

  it("are found by the endpoint as shown, by a handler, by a hook and by a word of state", async () => {
    await opened();

    expect(found("settings.example:443")).toEqual(["with-settings"]);
    expect(found("before-delete.not-discovered")).toEqual(["not-discovered"]);
    expect(found("GenerateUpgradePlan")).toEqual(["discovered"]);
    expect(found("Unhealthy")).toEqual(["not-discovered"]);
    expect(found("never-shown")).toEqual([]);
  });

  it("follow the namespaces of the host, whose labels a selector reads", async () => {
    await opened();

    act(() => {
      runInAction(() => {
        host.namespaceStore.items = [];
      });
    });
    expect(cellOf("selected", "namespaces").textContent).toBe("Selected");
  });
});

describe("the filter of the namespaces (SPEC-0015, P10, What the views read)", () => {
  it("moves no row and mounts nothing again, and is no filter of the extensions, which are of no namespace", async () => {
    await opened();

    const before = rowNames();
    const listed = screen.getByTestId("host-layout");

    act(() => select([HEALTHY]));
    expect(rowNames()).toEqual(before);
    expect(screen.getByTestId("host-layout")).toBe(listed);
    act(() => select([]));
    expect(rowNames()).toEqual(before);
    expect(header()).toContain(`${NAMES.length} items`);
  });
});

describe("the states before the list (SPEC-0015, Two pages; SPEC-0004, P20)", () => {
  it("say that the host is checking, that the cluster serves no ExtensionConfig, and that it serves them at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId(`${P}-checking`).textContent).toBe("Checking whether this cluster serves Cluster API");
    expect(screen.getByRole("heading").textContent).toBe("Runtime Extensions");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    serve();
    render(pageOf());
    expect(screen.getByTestId(`${P}-not-installed`).textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no ExtensionConfig at runtime.cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, DEFINITION];
    });
    host.registerApi({
      ...API,
      apiVersionWithGroup: `${RUNTIME}/v1alpha1`,
      apiBase: `/apis/${RUNTIME}/v1alpha1/extensionconfigs`,
    });
    render(pageOf());
    expect(screen.getByTestId(`${P}-older`).textContent).toContain("This cluster serves ExtensionConfigs at v1alpha1");
  });

  it("give way to the list once the host registers the API and its store", () => {
    runInAction(() => {
      host.crdStore.items = [DEFINITION];
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId(`${P}-checking`)).toBeDefined();

    act(() => host.registerApi(API, new FakeStore(API)));

    expect(screen.queryByTestId(`${P}-checking`)).toBeNull();
    expect(screen.getByTestId("host-layout")).toBeDefined();
  });
});

describe("the states that are not the happy one (SPEC-0015; SPEC-0004, P25, P26)", () => {
  it("show the spinner of the layout and no count until the extensions are read, then the words of the Empty state", async () => {
    serving([]);
    render(pageOf());

    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(header()).not.toContain("0 items");
    expect(screen.queryByTestId(`${P}-empty`)).toBeNull();

    await loadEvery([IP_ADDRESSES]);

    expect(screen.getByTestId(`${P}-empty`).textContent).toBe("No ExtensionConfigs in this cluster");
    expect(header()).toContain("0 items");
  });

  it("are read whole with no namespace selected, since the kind has none", async () => {
    serving();
    select([]);
    render(pageOf());
    await loadEvery([]);

    expect(rowNames()).toHaveLength(NAMES.length);
  });

  it("say a refusal of the extensions in the place of the rows, with its permission over the whole cluster, and count nothing", async () => {
    const { extensions } = serving([]);

    render(pageOf());
    extensions.failures = [refusal("extensionconfigs", RUNTIME)];
    await loadEvery([IP_ADDRESSES]);

    const words = screen.getByTestId(`${P}-page`).textContent;

    expect(words).toContain("is forbidden: cannot list resource");
    expect(words).toContain(`extensionconfigs of ${RUNTIME}`);
    expect(screen.queryByTestId(`${P}-empty`)).toBeNull();
    expect(header()).not.toContain("0 items");
  });

  it("keep the rows when the ClusterClasses are refused, and say so over them and in Used by", async () => {
    const stores = serving();

    render(pageOf(detailsParam("discovered")));
    stores.clusterClasses?.set([]);
    if (stores.clusterClasses !== undefined) {
      stores.clusterClasses.failures = [refusal("clusterclasses", "cluster.x-k8s.io")];
    }
    await loadEvery([IP_ADDRESSES]);

    expect(rowNames()).toHaveLength(NAMES.length);
    expect(screen.getByTestId("capi-extension-config-used-by-not-read").textContent).toContain("Not read.");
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

describe("the details over the list (SPEC-0015, P11, P13; SPEC-0004, P6, P13, P15)", () => {
  it("open from the name of a row, a button, by the name of the extension, and close on their icon, with the focus back to the name", async () => {
    const { param } = await opened();
    const name = nameOf("not-discovered");

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    fireEvent.click(name);

    expect(param.set.mock.calls).toEqual([["not-discovered"]]);
    expect(title()).toBe("ExtensionConfig: not-discovered");
    expect(within(screen.getByTestId(VIEW)).getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.getByTestId("capi-details-section-events")).toBeDefined();

    fireEvent.click(screen.getByTestId("capi-extension-config-details-close"));

    expect(param.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId(VIEW)).toBeNull();
    expect(document.activeElement).toBe(nameOf("not-discovered"));
  });

  it("open on a click on a row", async () => {
    const { param } = await opened();

    fireEvent.click(rowOf("never"));
    expect(param.get()).toBe("never");
    expect(title()).toBe("ExtensionConfig: never");
  });

  it("open by the address of the page, say that an extension is not found, and that a value is no name", async () => {
    const { param } = await opened({ details: "selected" });

    expect(title()).toBe("ExtensionConfig: selected");
    act(() => param.set("another"));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe("ExtensionConfig another not found");
    act(() => param.set("team-a/blue"));
    expect(screen.getByTestId("capi-details-invalid").textContent).toContain('"team-a/blue"');
  });

  it("stay when the filter changes, and keep what they showed of an extension that is not there any more", async () => {
    const { stores } = await opened({ details: "never" });

    act(() => select([HEALTHY]));
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId(VIEW)).toBeDefined();
    act(() => {
      runInAction(() => stores.extensions.set(stores.extensions.items.filter((item) => item.getName() !== "never")));
    });
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(screen.getByTestId(VIEW).textContent).toContain("never");
  });

  it("open the page of a ClusterClass that names a handler, by its address", async () => {
    await opened({ details: "discovered" });

    fireEvent.click(within(screen.getAllByTestId("capi-extension-config-used-by-class")[0]).getByRole("button"));
    expect(host.navigateExtension.mock.calls).toEqual([
      ["cluster-classes", { details: `${IP_ADDRESSES}/freelens-capi-plan-discovered` }],
    ]);
  });
});

describe("the reads that the page publishes (SPEC-0015, What the views read; SPEC-0004, P31)", () => {
  it("are those of its two stores while it is mounted, which the panel of the host takes with no store of its own, and withdrawn as it unmounts", async () => {
    expect(mountedPageSource()).toBeUndefined();
    await opened();

    const source = mountedPageSource();

    if (!(source instanceof ExtensionConfigPageSource)) throw new Error("No reads of the page");

    expect(source.extensionConfigs().items).toHaveLength(NAMES.length);
    expect(source.extensionClasses().items.map(({ metadata }) => metadata.name)).toEqual([
      "freelens-capi-plan-discovered",
      "freelens-capi-plan-gone",
    ]);
    expect(source.clusters().items).toEqual([]);
    expect(source.kinds().map(({ kind }) => kind)).toEqual(["ExtensionConfig", "ClusterClass"]);

    const built = host.builtStores.length;
    const [object] = extensionConfigFixtures().filter(({ metadata }) => metadata.name === "discovered");
    const panel = render(
      <ExtensionConfigPanel object={objectOf(object) as unknown as ExtensionConfig} {...viewHostOfMocks()} />,
    );

    expect(within(panel.container).getAllByTestId("capi-extension-config-used-by-class")).toHaveLength(2);
    expect(host.builtStores).toHaveLength(built);

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });

  it("give the classes of the namespaces that the filter selects alone", async () => {
    await opened();
    act(() => select([HEALTHY]));

    const source = mountedPageSource() as ExtensionConfigPageSource;

    expect(source.extensionClasses().items).toEqual([]);
    expect(source.extensionConfigs().items).toHaveLength(NAMES.length);
  });
});

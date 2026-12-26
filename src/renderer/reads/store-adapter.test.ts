import { reaction } from "mobx";
import { describe, expect, it, vi } from "vitest";
import { APIS, FakeStore } from "../../../test/host-stores";
import { StoreAdapter } from "./store-adapter";

import type { Renderer } from "@freelensapp/extensions";

import type { HostStore, ReadsListener } from "./store-adapter";

// The cases of SPEC-0004, "Tests", "Unit", `store-adapter.test.ts` (P19), with a double of a store of the host, and
// those of the reload of a watch (P25) with the store of the tests, whose `loadErrors` follow a reload that fails and
// works as those of the host do (`test/host-stores.ts`). The subscription itself is the host's, which the stub of the
// SDK does not run; the session in Freelens checks it.

type HostObject = Renderer.K8sApi.KubeObject;

interface Item {
  getId(): string;
}

const ONE = { getId: () => "uid-one" } as unknown as HostObject;
const TWO = { getId: () => "uid-two" } as unknown as HostObject;

// A store of the host with a Cluster selected, as the list of the host of the Clusters leaves it.
function hostStore() {
  const selected = new Set(["uid-one"]);
  const store = {
    api: {
      isNamespaced: true,
      apiBase: "/apis/cluster.x-k8s.io/v1beta2/clusters",
      kind: "Cluster",
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta2",
    },
    isLoaded: true,
    failedLoading: false,
    isLoading: false,
    loadErrors: [new Error("Failed to load")],
    contextItems: [ONE, TWO],
    getByPath: vi.fn((path: string) => (path === "/one" ? ONE : undefined)),
    loadAll: vi.fn(async (_opts?: Renderer.K8sApi.KubeObjectStoreLoadAllParams) => [ONE, TWO]),
    subscribe: vi.fn((_opts?: Renderer.K8sApi.KubeObjectStoreSubscribeParams) => vi.fn()),
    // What the store of the host keeps of a selection, which the adapter never passes on.
    selected,
    isSelected: (item: Item) => selected.has(item.getId()),
    get selectedItems() {
      return [ONE, TWO].filter((item) => selected.has(item.getId()));
    },
    pickOnlySelected: (items: Item[]) => items.filter((item) => selected.has(item.getId())),
    toggleSelection: vi.fn((item: Item) =>
      selected.has(item.getId()) ? selected.delete(item.getId()) : selected.add(item.getId()),
    ),
    toggleSelectionAll: vi.fn(),
    removeItems: vi.fn(async () => undefined),
    removeSelectedItems: vi.fn(async () => undefined),
  };

  return store;
}

function listener() {
  let loads = 0;

  return {
    loadStarted: vi.fn<ReadsListener["loadStarted"]>((_store, namespaces) => ({
      id: ++loads,
      namespaces,
      overWholeCluster: false,
    })),
    loadFailed: vi.fn<ReadsListener["loadFailed"]>(),
    loadEnded: vi.fn<ReadsListener["loadEnded"]>(),
    loadAborted: vi.fn<ReadsListener["loadAborted"]>(),
    refreshFailed: vi.fn<ReadsListener["refreshFailed"]>(),
    refreshRecovered: vi.fn<ReadsListener["refreshRecovered"]>(),
  } satisfies ReadsListener;
}

// The remove button of the layout of the host on a list whose rows are selectable, which the lists of the extension are
// not, from the selection of its store among the rows, and the props of the page spread over its own
// (freelens:packages/core/src/renderer/components/item-object-list/content.tsx:560, 588-602 at v2.2.0).
function removeButtonShown(
  store: { removeItems?: unknown; removeSelectedItems?: unknown; pickOnlySelected(items: Item[]): Item[] },
  rows: Item[],
  addRemoveButtons: { onRemove?: () => void } = {},
): boolean {
  const selected = store.pickOnlySelected(rows);
  const props = {
    onRemove: (store.removeItems || store.removeSelectedItems) && selected.length > 0 ? () => undefined : undefined,
    ...addRemoveButtons,
  };

  return props.onRemove !== undefined;
}

function adapterOf(store = hostStore(), reads = listener(), rows = () => 2) {
  return { store, reads, adapter: new StoreAdapter(store as unknown as HostStore<HostObject>, reads, rows) };
}

describe("the adapter of a store of the host (P19)", () => {
  it("has the members that the layout and the host use, and no other", () => {
    const { adapter } = adapterOf();
    const members = [
      ...Object.keys(adapter),
      ...Object.getOwnPropertyNames(StoreAdapter.prototype).filter((name) => name !== "constructor"),
    ].sort();

    expect(members).toEqual(
      [
        "api",
        "contextItems",
        "failedLoading",
        "getByPath",
        "getTotalCount",
        "isLoaded",
        "isSelected",
        "isSelectedAll",
        "loadAll",
        "loadErrors",
        "pickOnlySelected",
        "removeItems",
        "selectedItems",
        "subscribe",
        "toggleSelection",
        "toggleSelectionAll",
      ].sort(),
    );
  });

  it("passes to the store, unchanged, what reads it", () => {
    const { store, adapter } = adapterOf();

    expect(adapter.api).toBe(store.api);
    expect(adapter.isLoaded).toBe(true);
    expect(adapter.failedLoading).toBe(false);
    expect(adapter.loadErrors).toBe(store.loadErrors);
    expect(adapter.contextItems).toBe(store.contextItems);
    expect(adapter.getByPath("/one")).toBe(ONE);
    expect(store.getByPath).toHaveBeenCalledWith("/one");
  });

  it("passes loadAll and subscribe to the store with the options of the host", async () => {
    const { store, adapter } = adapterOf();
    const controller = new AbortController();

    await adapter.loadAll({
      namespaces: ["a", "b"],
      merge: true,
      reqInit: { signal: controller.signal },
      onLoadFailure: vi.fn(),
    });
    adapter.subscribe({ abortController: controller, onLoadFailure: vi.fn() });

    expect(store.loadAll).toHaveBeenCalledWith(
      expect.objectContaining({ namespaces: ["a", "b"], merge: true, reqInit: { signal: controller.signal } }),
    );
    expect(store.subscribe).toHaveBeenCalledWith(expect.objectContaining({ abortController: controller }));
  });

  it("selects nothing and removes nothing, with a Cluster selected in the store, so that no remove button shows", async () => {
    const { store, adapter } = adapterOf();

    expect(removeButtonShown(store, [ONE, TWO])).toBe(true);
    expect(adapter.isSelected(ONE)).toBe(false);
    expect(adapter.isSelectedAll([ONE, TWO])).toBe(false);
    expect(adapter.selectedItems).toEqual([]);
    expect(adapter.pickOnlySelected([ONE, TWO])).toEqual([]);

    adapter.toggleSelection(TWO);
    adapter.toggleSelectionAll([ONE, TWO]);
    await adapter.removeItems([ONE]);

    expect([...store.selected]).toEqual(["uid-one"]);
    expect(store.toggleSelection).not.toHaveBeenCalled();
    expect(store.toggleSelectionAll).not.toHaveBeenCalled();
    expect(store.removeItems).not.toHaveBeenCalled();
    expect(store.removeSelectedItems).not.toHaveBeenCalled();
    expect(removeButtonShown(adapter, [ONE, TWO])).toBe(false);
  });

  it("counts the rows that the page gives the layout", () => {
    const { adapter } = adapterOf(hostStore(), listener(), () => 7);

    expect(adapter.getTotalCount()).toBe(7);
  });

  it("tells the page the start and the end of each load, its namespaces, and each failure, handed on to the layout", async () => {
    const store = hostStore();
    const reads = listener();
    const { adapter } = adapterOf(store, reads);
    const refused = new Error("Failed to load", { cause: { kind: "Status", code: 403 } });
    const layout = vi.fn();

    store.loadAll.mockImplementationOnce(async (opts) => {
      opts?.onLoadFailure?.(refused);
      return [];
    });
    await adapter.loadAll({
      namespaces: ["a", "b"],
      reqInit: { signal: new AbortController().signal },
      onLoadFailure: layout,
    });

    const load = reads.loadStarted.mock.results[0]?.value;

    expect(reads.loadStarted).toHaveBeenCalledWith(adapter, ["a", "b"]);
    expect(reads.loadFailed.mock.calls).toEqual([[adapter, load, refused]]);
    expect(reads.loadFailed.mock.calls[0][1]).toBe(load);
    expect(layout).toHaveBeenCalledWith(refused);
    expect(reads.loadEnded.mock.calls).toEqual([[adapter, load]]);
    expect(reads.loadEnded.mock.calls[0][1]).toBe(load);
    expect(reads.loadAborted).not.toHaveBeenCalled();
  });

  it("tells no outcome of a load that the host aborts", async () => {
    const { reads, adapter } = adapterOf();
    const controller = new AbortController();

    controller.abort();
    await adapter.loadAll({ namespaces: ["a"], reqInit: { signal: controller.signal }, onLoadFailure: vi.fn() });

    expect(reads.loadAborted.mock.calls).toEqual([[adapter, reads.loadStarted.mock.results[0]?.value]]);
    expect(reads.loadEnded).not.toHaveBeenCalled();
    expect(reads.loadFailed).not.toHaveBeenCalled();
  });

  it("tells the page the failure of the reload of a subscription after a 410, and hands it on to the layout", () => {
    const store = hostStore();
    const reads = listener();
    const { adapter } = adapterOf(store, reads);
    const layout = vi.fn();
    const failure = new Error("Failed to load", { cause: new Error("socket hang up") });

    adapter.subscribe({ abortController: new AbortController(), onLoadFailure: layout });
    store.subscribe.mock.calls[0][0]?.onLoadFailure?.(failure);

    expect(reads.refreshFailed).toHaveBeenCalledWith(adapter, failure);
    expect(layout).toHaveBeenCalledWith(failure);
  });
});

// A load that the page gives every namespace that the frame knows, past the budget of its watches, and the listener of
// a page that does: "c" is the namespace that the filter does not select.
function widening() {
  const plain = listener();
  const load = { id: 7, namespaces: ["a", "b"], overWholeCluster: true, everyNamespace: ["a", "b", "c"] };
  const after = { id: 7, namespaces: ["a", "b"], overWholeCluster: false };
  const reads = {
    ...plain,
    loadStarted: vi.fn<ReadsListener["loadStarted"]>(() => load),
    narrowed: vi.fn<NonNullable<ReadsListener["narrowed"]>>(() => after),
  };

  return { load, after, reads };
}

const REFUSED = new Error("Failed to load", { cause: { kind: "Status", code: 403 } });
const BROKEN = new Error("Failed to load", { cause: new Error("socket hang up") });

describe("a load of every namespace in the place of those of the host (P19)", () => {
  it("reads the whole cluster once, in the task of the call, with the options of the host and its signal, and ends as one load", async () => {
    const { load, reads } = widening();
    const { store, adapter } = adapterOf(hostStore(), reads);
    const { signal } = new AbortController();
    const layout = vi.fn();
    const loading = adapter.loadAll({
      namespaces: ["a", "b"],
      merge: true,
      reqInit: { signal },
      onLoadFailure: layout,
    });

    expect(store.loadAll).toHaveBeenCalledTimes(1);
    expect(store.loadAll.mock.calls[0][0]).toMatchObject({ namespaces: ["a", "b", "c"], merge: true });
    expect(store.loadAll.mock.calls[0][0]?.reqInit?.signal).toBe(signal);
    expect(await loading).toEqual([ONE, TWO]);
    expect(store.loadAll).toHaveBeenCalledTimes(1);
    expect(reads.loadStarted.mock.calls).toEqual([[adapter, ["a", "b"]]]);
    expect(reads.loadEnded.mock.calls).toEqual([[adapter, load]]);
    expect(reads.narrowed).not.toHaveBeenCalled();
    expect(layout).not.toHaveBeenCalled();
  });

  it("reads the namespaces of the host after a list that failed, whose failure only the page is told, and tells their own", async () => {
    const { load, after, reads } = widening();
    const { store, adapter } = adapterOf(hostStore(), reads);
    const { signal } = new AbortController();
    const layout = vi.fn();

    store.loadAll.mockImplementationOnce(async (opts) => {
      opts?.onLoadFailure?.(REFUSED);
      return [];
    });
    store.loadAll.mockImplementationOnce(async (opts) => {
      opts?.onLoadFailure?.(BROKEN);
      return [ONE];
    });
    expect(
      await adapter.loadAll({ namespaces: ["a", "b"], merge: true, reqInit: { signal }, onLoadFailure: layout }),
    ).toEqual([ONE]);

    expect(store.loadAll.mock.calls.map(([opts]) => opts?.namespaces)).toEqual([
      ["a", "b", "c"],
      ["a", "b"],
    ]);
    expect(store.loadAll.mock.calls[1][0]).toMatchObject({ merge: true, reqInit: { signal } });
    expect(reads.narrowed.mock.calls).toEqual([[adapter, load, REFUSED]]);
    expect(reads.loadFailed.mock.calls).toEqual([[adapter, after, BROKEN]]);
    expect(layout.mock.calls).toEqual([[BROKEN]]);
    expect(reads.loadEnded.mock.calls).toEqual([[adapter, after]]);
    expect(reads.loadEnded.mock.calls[0][1]).toBe(after);
  });

  it("reads nothing more when the host aborts the first list, which failed meanwhile or not", async () => {
    for (const failures of [[], [BROKEN]]) {
      const { load, reads } = widening();
      const { store, adapter } = adapterOf(hostStore(), reads);
      const controller = new AbortController();

      store.loadAll.mockImplementationOnce(async (opts) => {
        for (const failure of failures) opts?.onLoadFailure?.(failure);
        controller.abort();
        return [];
      });
      await adapter.loadAll({ namespaces: ["a", "b"], reqInit: { signal: controller.signal }, onLoadFailure: vi.fn() });

      expect(store.loadAll).toHaveBeenCalledTimes(1);
      expect(reads.loadAborted.mock.calls).toEqual([[adapter, load]]);
      expect(reads.narrowed).not.toHaveBeenCalled();
      expect(reads.loadEnded).not.toHaveBeenCalled();
    }
  });

  it("is a load namespace by namespace after that failure for a listener that does not answer it", async () => {
    const { reads } = widening();
    const { narrowed: _, ...silent } = reads;
    const { store, adapter } = adapterOf(hostStore(), silent);

    store.loadAll.mockImplementationOnce(async (opts) => {
      opts?.onLoadFailure?.(REFUSED);
      return [];
    });
    await adapter.loadAll({ namespaces: ["a", "b"], reqInit: {}, onLoadFailure: vi.fn() });

    expect(store.loadAll.mock.calls[1][0]?.namespaces).toEqual(["a", "b"]);
    expect(silent.loadEnded.mock.calls).toEqual([
      [adapter, { id: 7, namespaces: ["a", "b"], overWholeCluster: false }],
    ]);
  });
});

describe("a store that the page does not follow (P19, P34)", () => {
  it("is not subscribed, and its disposer ends nothing", () => {
    const reads = { ...listener(), follows: vi.fn<NonNullable<ReadsListener["follows"]>>(() => false) };
    const { store, adapter } = adapterOf(hostStore(), reads);
    const abortController = new AbortController();
    const stop = adapter.subscribe({ abortController, onLoadFailure: vi.fn() });

    expect(reads.follows.mock.calls).toEqual([[adapter]]);
    expect(store.subscribe).not.toHaveBeenCalled();
    stop();
    expect(abortController.signal.aborted).toBe(false);
  });

  it("is subscribed again once the page follows it, and always by a listener with no word on it", () => {
    let followed = false;
    const reads = { ...listener(), follows: () => followed };
    const { store, adapter } = adapterOf(hostStore(), reads);

    adapter.subscribe({});
    expect(store.subscribe).not.toHaveBeenCalled();
    followed = true;
    adapter.subscribe({});
    expect(store.subscribe).toHaveBeenCalledTimes(1);

    const plain = adapterOf();

    plain.adapter.subscribe({});
    expect(plain.store.subscribe).toHaveBeenCalledTimes(1);
  });
});

// A store of the tests that the adapter subscribes, as the layout does, with what it tells the page.
function subscribed(opts: Renderer.K8sApi.KubeObjectStoreSubscribeParams = { abortController: new AbortController() }) {
  const store = new FakeStore(APIS.machines);
  const reads = listener();
  const adapter = new StoreAdapter(store as unknown as HostStore<HostObject>, reads, () => 0);

  return { store, reads, adapter, stop: adapter.subscribe(opts) };
}

const GONE = new Error("Failed to load", { cause: new Error("the server is shutting down") });
const TIMED_OUT = new Error("Failed to load", { cause: new Error("request timed out") });

describe("the reload of a watch, which the store tries again until it works (P25)", () => {
  it("gives the layout the errors of the store, observed", () => {
    const { store, adapter } = subscribed();
    const seen: (readonly Error[])[] = [];
    const stop = reaction(
      () => adapter.loadErrors,
      (errors) => seen.push(errors),
    );

    store.failReload(GONE);
    store.recoverReload();
    stop();

    expect(seen).toEqual([[GONE], []]);
  });

  it("tells the page that it failed, then once that it worked, with no run of isLoading", async () => {
    const { store, reads, adapter } = subscribed();
    const runs = vi.fn();
    const stop = reaction(() => store.isLoading, runs);

    store.failReload(GONE);
    expect(reads.refreshFailed.mock.calls).toEqual([[adapter, GONE]]);

    // The tries that fail after it.
    store.failReloadAgain(GONE);
    expect(reads.refreshFailed).toHaveBeenCalledTimes(1);
    expect(reads.refreshRecovered).not.toHaveBeenCalled();

    store.recoverReload();
    expect(reads.refreshRecovered.mock.calls).toEqual([[adapter]]);

    // A later failure is one of its own.
    store.failReload(TIMED_OUT);
    store.recoverReload();
    expect(reads.refreshFailed.mock.calls).toEqual([
      [adapter, GONE],
      [adapter, TIMED_OUT],
    ]);
    expect(reads.refreshRecovered).toHaveBeenCalledTimes(2);
    expect(runs).not.toHaveBeenCalled();
    stop();

    // Nor is it told again by a later load, whose run of isLoading ends with nothing that failed.
    await adapter.loadAll({ namespaces: ["a"] });
    expect(reads.refreshRecovered).toHaveBeenCalledTimes(2);
  });

  it("tells that it worked once no namespace of the subscription is left with an error", () => {
    const { store, reads } = subscribed();

    store.failReload(GONE);
    store.failReload(TIMED_OUT);
    store.recoverReload();
    expect(store.loadErrors).toEqual([GONE]);
    expect(reads.refreshRecovered).not.toHaveBeenCalled();

    store.failReloadAgain(GONE);
    store.recoverReload();
    expect(reads.refreshRecovered).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the disposer", ({ stop }: ReturnType<typeof subscribed>) => stop(), new AbortController()],
    [
      "the controller of the caller",
      (_: unknown, controller: AbortController) => controller.abort(),
      new AbortController(),
    ],
    [
      "the abort of the store, with no controller of the caller",
      ({ store }: ReturnType<typeof subscribed>) =>
        (store.subscribe.mock.lastCall?.[0] as { abortController: AbortController }).abortController.abort(),
      undefined,
    ],
  ])("tells nothing when the subscription ends by %s, which takes the error out too", (_name, end, controller) => {
    const used = subscribed(controller === undefined ? {} : { abortController: controller });

    used.store.failReload(GONE);
    end(used, controller as AbortController);

    expect(used.store.loadErrors).toEqual([]);
    expect(used.reads.refreshRecovered).not.toHaveBeenCalled();
  });

  it("tells nothing while a load runs, which takes the error out as it starts, and the failure again when it is back", async () => {
    const { store, reads, adapter } = subscribed();

    store.failReload(GONE);
    store.holdLoads = true;

    const load = store.loadAll({ namespaces: ["a"] });

    expect(store.loadErrors).toEqual([]);
    expect(reads.refreshRecovered).not.toHaveBeenCalled();

    store.finishLoads();
    await load;
    expect(reads.refreshRecovered).toHaveBeenCalledTimes(1);

    store.failReloadAgain(GONE);
    expect(reads.refreshFailed.mock.calls).toEqual([
      [adapter, GONE],
      [adapter, GONE],
    ]);
    store.recoverReload();
    expect(reads.refreshRecovered).toHaveBeenCalledTimes(2);
  });

  // A load that is not of the page, as one of the host on the same store, tells the page nothing as it ends.
  it("tells nothing more of an error that is back before the load of another reader that took it out ends", async () => {
    const { store, reads } = subscribed();

    store.failReload(GONE);
    store.holdLoads = true;

    const load = store.loadAll({ namespaces: ["a"] });

    store.failReloadAgain(GONE);
    store.finishLoads();
    await load;

    expect(reads.refreshFailed).toHaveBeenCalledTimes(1);
    expect(reads.refreshRecovered).not.toHaveBeenCalled();
  });

  // The end of a load of the page releases what a refresh that failed holds back (P26).
  it.each([
    ["again", (store: FakeStore) => store.failReloadAgain(GONE), GONE],
    ["for the first time since it worked", (store: FakeStore) => store.failReload(TIMED_OUT), TIMED_OUT],
  ])(
    "tells, after the end of a load of the page, the failure of a try that failed %s while the load ran",
    async (_name, fail, error) => {
      const { store, reads, adapter } = subscribed();

      store.failReload(GONE);
      store.holdLoads = true;

      const load = adapter.loadAll({ namespaces: ["a"] });

      fail(store);
      store.finishLoads();
      await load;

      expect(reads.loadEnded).toHaveBeenCalledTimes(1);
      expect(reads.refreshFailed.mock.lastCall).toEqual([adapter, error]);
      expect(reads.refreshFailed.mock.invocationCallOrder.at(-1)).toBeGreaterThan(
        reads.loadEnded.mock.invocationCallOrder[0],
      );
      expect(reads.refreshRecovered).not.toHaveBeenCalled();

      store.recoverReload();
      expect(reads.refreshRecovered).toHaveBeenCalledTimes(1);
    },
  );

  it("never takes an error of a load for one of the subscription", async () => {
    const { store, reads } = subscribed();

    store.failures = [GONE];
    await store.loadAll({ namespaces: ["a"], onLoadFailure: () => undefined });
    expect(store.loadErrors).toEqual([GONE]);

    await store.loadAll({ namespaces: ["a"], onLoadFailure: () => undefined });
    expect(store.loadErrors).toEqual([]);
    expect(reads.refreshFailed).not.toHaveBeenCalled();
    expect(reads.refreshRecovered).not.toHaveBeenCalled();
  });
});

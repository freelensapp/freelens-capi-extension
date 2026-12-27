import { autorun, observable, runInAction } from "mobx";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  FakeStore,
  KAMAJI_CONTROL_PLANES,
  KAMAJI_EXTENSION_NAME,
  serve,
  TENANT_API,
  TENANT_CONTROL_PLANES,
  tenantDefinition,
} from "../../../test/host-stores";
import {
  isListReady,
  listNotices,
  listOutcome,
  namespaceRead,
  WATCH_BUDGET,
  WHOLE_CLUSTER,
} from "../../common/views/read-state";
import { DefinitionReads } from "./definitions";
import { PageReads, storeKey, storesKey, WatchLedger } from "./page-reads";
import { tenantKind, uniqueStores } from "./page-stores";

import type { Renderer } from "@freelensapp/extensions";

import type { KindDescriptor } from "../../common/views/read-state";
import type { HostStore, Load, ReadStore } from "./store-adapter";

// The reads of a page through the adapters of its stores, with the context of the frame (SPEC-0004, P25, P34): the
// cases of `read-state.test.ts` that concern when the page reads the context of the frame and the errors of a reload of
// a store, which the pure state receives in its events.

type HostObject = Renderer.K8sApi.KubeObject;

const CLUSTERS: KindDescriptor & { apiBase: string } = {
  apiBase: "/apis/cluster.x-k8s.io/v1beta2/clusters",
  kind: "Cluster",
  noun: "Clusters",
  resource: "clusters",
  group: "cluster.x-k8s.io",
  feeds: "rows",
};

const MACHINES: KindDescriptor & { apiBase: string } = {
  apiBase: "/apis/cluster.x-k8s.io/v1beta2/machines",
  kind: "Machine",
  noun: "Machines",
  resource: "machines",
  group: "cluster.x-k8s.io",
  feeds: "machines",
};

// The context of the frame, which the test changes as the host would.
interface TestContext {
  contextNamespaces: string[];
  allNamespaces: string[];
  hasSelectedAll: boolean;
  loadingAll: boolean;
  globalWatch: boolean;
  isLoadingAll(namespaces: string[]): boolean;
  isGlobalWatchEnabled(): boolean;
}

function context(): TestContext {
  return observable({
    contextNamespaces: ["a", "b"],
    allNamespaces: ["a", "b"],
    hasSelectedAll: true,
    loadingAll: true,
    globalWatch: false,
    isLoadingAll(this: TestContext) {
      return this.loadingAll;
    },
    isGlobalWatchEnabled(this: TestContext) {
      return this.globalWatch;
    },
  });
}

// A store of the host whose load the test ends.
function hostStore(apiBase: string) {
  let finish: (() => void) | undefined;
  const store = {
    api: { isNamespaced: true, apiBase, kind: "Kind", apiVersionWithGroup: "cluster.x-k8s.io/v1beta2" },
    isLoaded: true,
    failedLoading: false,
    contextItems: [],
    isLoading: false,
    loadErrors: [],
    getByPath: () => undefined,
    loadAll: vi.fn(
      (_opts?: Renderer.K8sApi.KubeObjectStoreLoadAllParams) =>
        new Promise<unknown>((resolve) => {
          finish = () => resolve([]);
        }),
    ),
    subscribe: vi.fn((_opts?: Renderer.K8sApi.KubeObjectStoreSubscribeParams) => () => undefined),
    finishLoad() {
      finish?.();
    },
  };

  return store;
}

function adapterOf(reads: PageReads, store: ReturnType<typeof hostStore> | FakeStore) {
  return reads.adapterOf(store as unknown as HostStore<HostObject>);
}

// A kind as the notices name it, under the key of its store.
function keyed(descriptor: KindDescriptor, store: Parameters<typeof storeKey>[0]): KindDescriptor & { key: string } {
  return { ...descriptor, key: storeKey(store) };
}

// The Clusters, for the notices of a test that reads the stores of the context alone.
const NO_CLUSTERS = { ...CLUSTERS, key: "no clusters" };

describe("a list that the host reads once over the whole cluster (P34)", () => {
  it("is said when isLoadingAll is true as the load starts and the host follows no watch as it ends", async () => {
    const frame = context();
    const reads = new PageReads(
      frame,
      () => 0,
      () => 7000,
    );
    const store = hostStore(CLUSTERS.apiBase);
    const load = adapterOf(reads, store).loadAll({ namespaces: ["a", "b"], reqInit: {}, onLoadFailure: vi.fn() });

    // The namespaces of the cluster change while the load runs: the start decides.
    runInAction(() => {
      frame.loadingAll = false;
    });
    store.finishLoad();
    await load;

    expect(listNotices(reads.state, keyed(CLUSTERS, store), [], 2).overList).toMatchObject([
      { id: "list:not-followed", at: 7000 },
    ]);
  });

  it("is not said when isLoadingAll is false as the load starts, whatever it is as the load ends", async () => {
    const frame = context();
    const reads = new PageReads(
      frame,
      () => 0,
      () => 7000,
    );
    const store = hostStore(CLUSTERS.apiBase);

    runInAction(() => {
      frame.loadingAll = false;
    });

    const load = adapterOf(reads, store).loadAll({ namespaces: ["a"], reqInit: {}, onLoadFailure: vi.fn() });

    runInAction(() => {
      frame.loadingAll = true;
    });
    store.finishLoad();
    await load;

    expect(listNotices(reads.state, keyed(CLUSTERS, store), [], 2).overList).toEqual([]);
  });

  it("is not said when the host follows the list, as it does for a user who may watch every resource", async () => {
    const frame = context();
    const reads = new PageReads(frame, () => 0);
    const store = hostStore(CLUSTERS.apiBase);

    runInAction(() => {
      frame.globalWatch = true;
    });

    const load = adapterOf(reads, store).loadAll({ namespaces: ["a", "b"], reqInit: {}, onLoadFailure: vi.fn() });

    store.finishLoad();
    await load;

    expect(listNotices(reads.state, keyed(CLUSTERS, store), [], 2).overList).toEqual([]);
  });
});

describe("whether the host follows the list (P34)", () => {
  it("is read as the load ends, as the store reads it at the subscribe that follows, and not as the load starts", async () => {
    for (const [atStart, atEnd, said] of [
      [true, false, true],
      [false, true, false],
    ] as const) {
      const frame = context();
      const reads = new PageReads(
        frame,
        () => 0,
        () => 7000,
      );
      const store = hostStore(CLUSTERS.apiBase);

      runInAction(() => {
        frame.globalWatch = atStart;
      });

      const load = adapterOf(reads, store).loadAll({ namespaces: ["a", "b"], reqInit: {}, onLoadFailure: vi.fn() });

      runInAction(() => {
        frame.globalWatch = atEnd;
      });
      store.finishLoad();
      await load;

      expect(
        listNotices(reads.state, keyed(CLUSTERS, store), [], 2).overList.map((notice) => notice.id),
        `followed ${atStart} as the load started and ${atEnd} as it ended`,
      ).toEqual(said ? ["list:not-followed"] : []);
    }
  });
});

describe("the stores of the page (P19)", () => {
  async function loaded(reads: PageReads, store: ReturnType<typeof hostStore>) {
    const load = adapterOf(reads, store).loadAll({ namespaces: ["a", "b"], reqInit: {}, onLoadFailure: vi.fn() });

    store.finishLoad();
    await load;
  }

  it("are each keyed by the identity of the store: one that the host replaces under the same base loads anew", async () => {
    const reads = new PageReads(context(), () => 0);
    const replaced = hostStore(MACHINES.apiBase);
    const replacing = hostStore(MACHINES.apiBase);

    await loaded(reads, replaced);

    expect(storeKey(replaced)).toBe(storeKey(replaced));
    expect(storeKey(replacing)).not.toBe(storeKey(replaced));
    expect(adapterOf(reads, replacing)).not.toBe(adapterOf(reads, replaced));
    expect(namespaceRead(reads.state, storeKey(replaced), "a").state).toBe("read");
    expect(namespaceRead(reads.state, storeKey(replacing), "a").state).toBe("pending");
  });

  it("make one key of a set whatever their order, the key of the layout, which mounts again only when the set changes", () => {
    const clusters = hostStore(CLUSTERS.apiBase);
    const machines = hostStore(MACHINES.apiBase);
    const other = hostStore(MACHINES.apiBase);

    expect(storesKey([clusters, machines])).toBe(storesKey([machines, clusters]));
    expect(storesKey([clusters, other])).not.toBe(storesKey([clusters, machines]));
  });

  it("lose what they loaded when they leave the set of the page, and wait for their next load when they come back", async () => {
    const reads = new PageReads(context(), () => 0);
    const clusters = hostStore(CLUSTERS.apiBase);
    const machines = hostStore(MACHINES.apiBase);

    await loaded(reads, clusters);
    await loaded(reads, machines);
    reads.retain([storeKey(clusters)]);

    expect(namespaceRead(reads.state, storeKey(machines), "a").state).toBe("pending");
    expect(namespaceRead(reads.state, storeKey(clusters), "a").state).toBe("read");

    reads.retain([storeKey(clusters), storeKey(machines)]);

    expect(namespaceRead(reads.state, storeKey(machines), "a").state).toBe("pending");

    await loaded(reads, machines);

    expect(namespaceRead(reads.state, storeKey(machines), "a").state).toBe("read");
  });
});

describe("a reload that the store starts on its own (P25)", () => {
  // The reload of the watch after a 410 fails, once the load of the page has ended.
  async function refreshFailed() {
    const reads = new PageReads(
      context(),
      () => 1,
      () => 5000,
    );
    const store = new FakeStore(APIS.machines);
    const adapter = adapterOf(reads, store);
    const failure = new Error("Failed to load", { cause: new Error("socket hang up") });

    await adapter.loadAll({ namespaces: ["a", "b"], reqInit: {}, onLoadFailure: vi.fn() });
    adapter.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    store.failReload(failure);

    return { reads, store, adapter, failure };
  }

  it("that fails holds the kind back, with the notice of its refresh, also while the store tries it again", async () => {
    const { reads, store, failure } = await refreshFailed();
    const notice = { title: "The Machines could not be read again, at {time}", at: 5000 };

    expect(namespaceRead(reads.state, storeKey(store), "a").state).toBe("held");
    expect(listNotices(reads.state, NO_CLUSTERS, [keyed(MACHINES, store)], 1).overList).toMatchObject([notice]);

    store.failReloadAgain(failure);
    expect(namespaceRead(reads.state, storeKey(store), "a").state).toBe("held");
    expect(listNotices(reads.state, NO_CLUSTERS, [keyed(MACHINES, store)], 1).overList).toMatchObject([notice]);
  });

  it("that works when the store tries it again releases the kind and ends its notice", async () => {
    const { reads, store } = await refreshFailed();

    store.recoverReload();

    expect(namespaceRead(reads.state, storeKey(store), "a").state).toBe("read");
    expect(namespaceRead(reads.state, storeKey(store), "b").state).toBe("read");
    expect(listNotices(reads.state, NO_CLUSTERS, [keyed(MACHINES, store)], 1).overList).toEqual([]);
  });

  it("that fails again while a load of the page runs still holds the kind back once that load has ended, until it works", async () => {
    const { reads, store, adapter, failure } = await refreshFailed();
    const notices = () => listNotices(reads.state, NO_CLUSTERS, [keyed(MACHINES, store)], 1).overList;

    store.holdLoads = true;

    const load = adapter.loadAll({ namespaces: ["a", "b"], reqInit: {}, onLoadFailure: vi.fn() });

    store.failReloadAgain(failure);
    store.finishLoads();
    await load;

    // The tries after that load add nothing to the errors of the store, which has this one already.
    store.failReloadAgain(failure);
    expect(namespaceRead(reads.state, storeKey(store), "a").state).toBe("held");
    expect(notices()).toMatchObject([{ title: "The Machines could not be read again, at {time}", at: 5000 }]);

    store.recoverReload();
    expect(namespaceRead(reads.state, storeKey(store), "a").state).toBe("read");
    expect(notices()).toEqual([]);
  });
});

describe("the filter of the page", () => {
  it("is read from the context of the frame from the start, and followed once the page follows it", () => {
    const frame = context();
    const reads = new PageReads(frame, () => 0);

    expect(reads.state.filter).toEqual({ namespaces: ["a", "b"], selectedAll: true });

    const stop = reads.followFilter();

    runInAction(() => {
      frame.contextNamespaces = ["a"];
      frame.hasSelectedAll = false;
    });
    expect(reads.state.filter).toEqual({ namespaces: ["a"], selectedAll: false });
    stop();
  });

  it("gives one adapter for a store, however many times the page asks", () => {
    const reads = new PageReads(context(), () => 0);
    const store = hostStore(MACHINES.apiBase);

    expect(adapterOf(reads, store)).toBe(adapterOf(reads, store));
  });
});

// The budget of the watches of a page (P19): the loads that the layout of the host starts for the stores of the page,
// one watch for each store in each namespace while they stay within the budget, and past it one list and one watch of
// the whole cluster, or the first stores of the layout alone, the rest said (P34).
describe("the budget of the watches of a page (P19, P34)", () => {
  const spaces = (count: number) => Array.from({ length: count }, (_, index) => `ns-${index + 1}`);
  const KNOWN = spaces(40);

  // The context of the frame as the host answers with it, from the namespaces that the frame knows, those that the
  // filter selects, the accessible namespaces that a user may set, and whether it may watch the whole cluster
  // (freelens:packages/core/src/renderer/cluster-frame-context/for-namespaced-resources.injectable.ts:45-60 at v2.2.0).
  function frameOf(filter: string[], options: { known?: string[]; accessible?: boolean; globalWatch?: boolean } = {}) {
    return observable({
      allNamespaces: options.known ?? KNOWN,
      contextNamespaces: filter,
      accessible: options.accessible ?? false,
      globalWatch: options.globalWatch ?? true,
      get hasSelectedAll(): boolean {
        return this.isLoadingAll([...this.contextNamespaces]);
      },
      isLoadingAll(namespaces: string[]): boolean {
        return (
          this.allNamespaces.length > 1 &&
          !this.accessible &&
          this.allNamespaces.every((namespace) => namespaces.includes(namespace))
        );
      },
      isGlobalWatchEnabled(): boolean {
        return this.globalWatch;
      },
    });
  }

  type Frame = ReturnType<typeof frameOf>;

  // A store of the host whose loads the test ends one by one, each with the failures that it gives, and that says how
  // many watches it holds open: as the host opens them, one over the whole cluster after a load of every namespace, and
  // one for each namespace of another load.
  function answeredStore(frame: Frame, name: string, isNamespaced = true) {
    const loads: { namespaces: string[]; end(...failures: unknown[]): void }[] = [];
    let watches = 0;

    return {
      api: { isNamespaced, apiBase: `/apis/${name}`, kind: name, apiVersionWithGroup: "cluster.x-k8s.io/v1beta2" },
      isLoaded: true,
      failedLoading: false,
      contextItems: [],
      isLoading: false,
      loadErrors: [],
      getByPath: () => undefined,
      loads,
      get watches() {
        return watches;
      },
      loadAll: vi.fn(
        (opts?: Renderer.K8sApi.KubeObjectStoreLoadAllParams) =>
          new Promise<unknown>((resolve) => {
            loads.push({
              namespaces: opts?.namespaces ?? [],
              end: (...failures) => {
                for (const failure of failures) opts?.onLoadFailure?.(failure);
                resolve([]);
              },
            });
          }),
      ),
      subscribe: vi.fn((opts?: Renderer.K8sApi.KubeObjectStoreSubscribeParams) => {
        const { namespaces } = loads[loads.length - 1];
        const taken = !isNamespaced || (frame.isLoadingAll(namespaces) && frame.globalWatch) ? 1 : namespaces.length;

        watches += taken;
        opts?.abortController?.signal.addEventListener("abort", () => {
          watches -= taken;
        });
        return () => undefined;
      }),
    };
  }

  type AnsweredStore = ReturnType<typeof answeredStore>;

  // The render of a page, which asks for the adapter of each store, the rows first, then its layout, whose stores the
  // host loads in that order, in one task, each subscribed once its load has ended, unless it aborted it
  // (freelens:packages/core/src/renderer/kube-watch-api/kube-watch-api.ts:151-205 at v2.2.0), and at last the effect that
  // tells which stores are left; and the change of the filter, which aborts every load and every watch and loads again.
  function mount(reads: PageReads, frame: Frame, stores: readonly AnsweredStore[]) {
    const adapters = stores.map((store) => reads.adapterOf(store as unknown as HostStore<HostObject>));
    const layout = vi.fn();
    let controller = new AbortController();
    const loadAll = () => {
      const running = new AbortController();

      controller = running;
      for (const adapter of adapters) {
        void adapter
          .loadAll({
            namespaces: frame.contextNamespaces,
            reqInit: { signal: running.signal },
            onLoadFailure: layout,
          })
          .then(() => {
            if (!running.signal.aborted) adapter.subscribe({ abortController: running, onLoadFailure: layout });
          });
      }
    };

    loadAll();
    reads.retain(stores.map(storeKey));
    return {
      layout,
      select(filter: string[]) {
        runInAction(() => {
          frame.contextNamespaces = filter;
        });
        controller.abort();
        loadAll();
      },
      unmount: () => controller.abort(),
    };
  }

  async function settled() {
    for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  }

  // Ends every load that runs, and those that they start.
  async function answer(stores: readonly AnsweredStore[]) {
    for (let round = 0; round < 2; round++) {
      for (const store of stores) store.loads.at(-1)?.end();
      await settled();
    }
  }

  function page(filter: string[], count: number, options: Parameters<typeof frameOf>[1] = {}) {
    const frame = frameOf(filter, options);
    const reads = new PageReads(
      frame as never,
      () => 1,
      () => 4_000,
    );
    const stopFilter = reads.followFilter();
    const stores = Array.from({ length: count }, (_, index) => answeredStore(frame, `kind-${index + 1}`));

    return { frame, reads, stores, stopFilter };
  }

  const kindsOf = (stores: readonly AnsweredStore[]) =>
    stores.map((store) => ({ ...keyed(MACHINES, store), noun: store.api.kind }));
  const noticesOf = (reads: PageReads, stores: readonly AnsweredStore[]) => {
    const [rows, ...context] = kindsOf(stores);

    return listNotices(reads.state, rows, context, 1).overList;
  };
  const askedOf = (stores: readonly AnsweredStore[]) =>
    stores.map((store) => store.loads.map(({ namespaces }) => namespaces.length));
  const watchesOf = (stores: readonly AnsweredStore[]) => stores.map((store) => store.watches);
  const sum = (watches: readonly number[]) => watches.reduce((total, each) => total + each, 0);
  const forbidden = () => new Error("Failed to load", { cause: { kind: "Status", code: 403, message: "forbidden" } });

  it("leaves a page within it as the host loads it: the very namespaces of the filter, in the task of the host, each kind followed", async () => {
    const filter = spaces(20);
    const { frame, reads, stores } = page(filter, 10);
    // A kind of the cluster scope takes a watch that the budget of the namespaced ones does not count.
    const all = [...stores, answeredStore(frame, "cluster-scoped", false)];

    mount(reads, frame, all);
    expect(askedOf(all)).toEqual(all.map(() => [20]));
    for (const store of all) expect(store.loads[0].namespaces).toBe(frame.contextNamespaces);
    await answer(all);
    expect(watchesOf(all)).toEqual([...stores.map(() => 20), 1]);
    expect(noticesOf(reads, all)).toEqual([]);
  });

  it("reads the whole cluster past it, in one list and one watch of each kind, the state told the namespaces of the filter alone", async () => {
    const filter = [...spaces(20), "not-known-to-the-frame"];
    const { frame, reads, stores } = page(filter, 10);
    const all = [...stores, answeredStore(frame, "cluster-scoped", false)];

    mount(reads, frame, all);
    expect(stores.map((store) => store.loads[0].namespaces)).toEqual(
      stores.map(() => [...KNOWN, "not-known-to-the-frame"]),
    );
    // A kind of the cluster scope has no namespace to widen.
    expect(all[10].loads[0].namespaces).toEqual(filter);
    await answer(all);
    expect(watchesOf(all)).toEqual(all.map(() => 1));
    expect(askedOf(stores)).toEqual(stores.map(() => [41]));
    for (const store of stores) {
      expect(reads.state.kinds[storeKey(store)]).toMatchObject({ loaded: filter, last: { namespaces: filter } });
      expect(namespaceRead(reads.state, storeKey(store), "ns-20").state).toBe("read");
      expect(namespaceRead(reads.state, storeKey(store), "ns-21").state).toBe("outside");
      // The state knows that the load promises the namespaces of the filter alone.
      expect(reads.state.kinds[storeKey(store)]).toMatchObject({
        followsWholeCluster: false,
        last: { widened: true, followed: true },
      });
    }
    expect(noticesOf(reads, all)).toEqual([]);
  });

  it("gives a namespace that the filter adds past it, up to every one, nothing until a load of it has ended", async () => {
    const { frame, reads, stores, stopFilter } = page(spaces(39), 10);
    const states = () =>
      stores.map((store) => ["ns-39", "ns-40"].map((name) => namespaceRead(reads.state, storeKey(store), name).state));
    const mounted = mount(reads, frame, stores);

    await answer(stores);
    expect(states()).toEqual(stores.map(() => ["read", "outside"]));
    mounted.select(KNOWN);
    expect(states()).toEqual(stores.map(() => ["read", "pending"]));
    await answer(stores);
    expect(states()).toEqual(stores.map(() => ["read", "read"]));
    stopFilter();
  });

  it("counts the watch of a kind of the cluster scope beside those of the kinds read namespace by namespace", async () => {
    const { frame, reads, stores } = page(spaces(25), 9, { accessible: true });
    const clusterScoped = answeredStore(frame, "cluster-scoped", false);
    const all = [...stores, clusterScoped];

    // Eight kinds in 25 namespaces are the budget exactly, and the ninth watch is one more than it.
    mount(reads, frame, all);
    await answer(all);
    expect(watchesOf(all)).toEqual([25, 25, 25, 25, 25, 25, 25, 0, 0, 1]);
  });

  it.each([
    ["with accessible namespaces, which the host never reads over the whole cluster", { accessible: true }],
    ["where the host may not watch the whole cluster", { globalWatch: false }],
  ])(
    "never reads the whole cluster %s: the first kinds are followed, as far as the budget goes, and the others said",
    async (_name, options) => {
      const filter = spaces(26);
      const { frame, reads, stores } = page(filter, 10, options);
      const [rows, ...context] = stores;
      const clusterScoped = answeredStore(frame, "cluster-scoped", false);

      mount(reads, frame, [rows, clusterScoped, ...context]);
      await answer([...stores, clusterScoped]);
      expect(askedOf(stores)).toEqual(stores.map(() => [26]));
      expect(watchesOf(stores)).toEqual([26, 26, 26, 26, 26, 26, 26, 0, 0, 0]);
      // A kind of the cluster scope is one watch, whatever the namespaces, wherever it stands.
      expect(clusterScoped.watches).toBe(1);
      expect(noticesOf(reads, stores)).toMatchObject([
        {
          id: "kinds:not-followed",
          title: "The kind-8, the kind-9 and the kind-10 were read once, at {time}, and are not followed",
          at: 4_000,
        },
      ]);
      for (const store of stores) expect(namespaceRead(reads.state, storeKey(store), "ns-26").state).toBe("read");
    },
  );

  it("leaves to the host the load of every namespace, which it reads over the whole cluster itself, and that of one", async () => {
    const { frame, reads, stores } = page(KNOWN, 10);
    const layout = mount(reads, frame, stores);

    for (const store of stores) expect(store.loads[0].namespaces).toBe(frame.contextNamespaces);
    await answer(stores);
    expect(watchesOf(stores)).toEqual(stores.map(() => 1));
    // As the host reads every namespace, so that one that is created is read with no load more.
    runInAction(() => {
      frame.allNamespaces = [...KNOWN, "created"];
      frame.contextNamespaces = [...KNOWN, "created"];
    });
    expect(namespaceRead(reads.state, storeKey(stores[0]), "created").state).toBe("read");

    layout.select(["ns-1"]);
    expect(stores[9].loads[1].namespaces).toBe(frame.contextNamespaces);
    await answer(stores);
    expect(watchesOf(stores)).toEqual(stores.map(() => 1));
  });

  it("counts the stores of the page as a render asks for them, and until the effect of the page that says which are left", async () => {
    const { frame, reads, stores } = page(spaces(30), 7);
    const six = stores.slice(0, 6);

    mount(reads, frame, six).unmount();
    expect(askedOf(six)).toEqual(six.map(() => [30]));
    // The seventh joins: 7 x 30 is past the budget, as the layout mounts again.
    mount(reads, frame, stores).unmount();
    expect(askedOf(stores)).toEqual([...six.map(() => [30, 40]), [40]]);
    // It leaves: it is still counted as the layout mounts, and no longer at the next.
    mount(reads, frame, six).unmount();
    mount(reads, frame, six).unmount();
    expect(askedOf(six)).toEqual(six.map(() => [30, 40, 40, 30]));
  });

  it("follows the filter from many namespaces to few and back, each load of the host one load, with no mode of its own to leave", async () => {
    const { frame, reads, stores } = page(spaces(30), 10);
    const layout = mount(reads, frame, stores);

    await answer(stores);
    expect(watchesOf(stores)).toEqual(stores.map(() => 1));
    layout.select(spaces(5));
    // The loads of the thirty are aborted as those of the five run, and those of the five as the thirty come back.
    layout.select(spaces(30));
    layout.select(spaces(5));
    await answer(stores);
    expect(watchesOf(stores)).toEqual(stores.map(() => 5));
    expect(namespaceRead(reads.state, storeKey(stores[9]), "ns-5").state).toBe("read");
    expect(namespaceRead(reads.state, storeKey(stores[9]), "ns-6").state).toBe("outside");
    layout.select(spaces(30));
    expect(namespaceRead(reads.state, storeKey(stores[9]), "ns-6").state).toBe("pending");
    await answer(stores);
    expect(watchesOf(stores)).toEqual(stores.map(() => 1));
    expect(askedOf(stores)).toEqual(stores.map(() => [40, 5, 40, 5, 40]));
    expect(noticesOf(reads, stores)).toEqual([]);
  });

  it("counts the loads of the last layout alone, which `React.StrictMode` mounts twice, and those of the first end after them", async () => {
    const { frame, reads, stores } = page(spaces(26), 10, { globalWatch: false });
    const first = mount(reads, frame, stores);

    first.unmount();
    mount(reads, frame, stores);
    // The host ends the loads that it aborted once the second layout has started its own.
    for (const store of stores) store.loads[0].end();
    await settled();
    expect(watchesOf(stores)).toEqual(stores.map(() => 0));
    for (const store of stores) store.loads[1].end();
    await settled();
    expect(watchesOf(stores)).toEqual([26, 26, 26, 26, 26, 26, 26, 0, 0, 0]);
    expect(stores.map((store) => reads.state.kinds[storeKey(store)].running)).toEqual(stores.map(() => []));
  });

  it("gives the others what a store that left the page held, whether its load had ended or not", async () => {
    for (const ended of [true, false]) {
      const { frame, reads, stores } = page(spaces(60), 4, { globalWatch: false, known: spaces(70) });
      const [rows, second, , fourth] = stores;
      const layout = mount(reads, frame, stores);

      if (ended) await answer(stores);
      expect(watchesOf(stores)).toEqual(ended ? [60, 60, 60, 0] : [0, 0, 0, 0]);
      layout.unmount();
      mount(reads, frame, [rows, second, fourth]);
      await answer([rows, second, fourth]);
      expect(watchesOf(stores)).toEqual([60, 60, 0, 60]);
    }
  });

  it("counts for a store its latest load alone, when an earlier one that nobody aborted ends after it", () => {
    const ledger = new WatchLedger(30);
    const [store, other] = ["one", "other"].map(
      (name) => ({ api: { isNamespaced: true, apiBase: name } }) as unknown as ReadStore,
    );
    const loadOf = (id: number, namespaces: number): Load => ({
      id,
      namespaces: spaces(namespaces),
      overWholeCluster: false,
    });

    ledger.started(store, loadOf(1, 20));
    ledger.started(other, loadOf(2, 20));
    ledger.started(store, loadOf(3, 5));
    expect(ledger.ended(store, loadOf(1, 20))).toBe(true);
    expect(ledger.follows(store)).toBe(true);
    expect(ledger.ended(other, loadOf(2, 20))).toBe(true);
    expect(ledger.ended(store, loadOf(3, 5))).toBe(true);
  });

  it("reads the namespaces of the filter after a list of the whole cluster that failed, and asks a store that was refused no more", async () => {
    const { frame, reads, stores } = page(spaces(30), 10);
    const [refused, broken, ...others] = stores;
    const layout = mount(reads, frame, stores);

    refused.loads[0].end(forbidden());
    broken.loads[0].end(new Error("Failed to load", { cause: new Error("request timed out") }));
    for (const store of others) store.loads[0].end();
    await settled();
    expect(askedOf(stores)).toEqual([[40, 30], [40, 30], ...others.map(() => [40])]);
    refused.loads[1].end();
    broken.loads[1].end();
    await settled();
    expect(watchesOf(stores)).toEqual([30, 30, ...others.map(() => 1)]);
    expect(layout.layout).not.toHaveBeenCalled();
    expect(noticesOf(reads, stores)).toEqual([]);

    layout.select(spaces(25));
    expect([refused.loads.at(-1)?.namespaces, broken.loads.at(-1)?.namespaces]).toEqual([spaces(25), KNOWN]);
    await answer(stores);
    expect(watchesOf(stores)).toEqual([25, 1, ...others.map(() => 1)]);
    // Nor once it has left the page and come back.
    reads.retain(others.map(storeKey));
    mount(reads, frame, stores);
    expect([refused.loads.at(-1)?.namespaces, broken.loads.at(-1)?.namespaces]).toEqual([spaces(25), KNOWN]);
  });

  it("gives no view the empty store that a list of the whole cluster leaves as it fails, until its namespaces are read", async () => {
    const { frame, reads, stores } = page(spaces(20), 10);
    const layout = mount(reads, frame, stores);
    const [rows] = stores;
    const key = storeKey(rows);

    await answer(stores);
    expect(namespaceRead(reads.state, key, "ns-1").state).toBe("read");
    layout.select(spaces(30));
    // What the load before it read stands while the list runs.
    expect(namespaceRead(reads.state, key, "ns-1").state).toBe("read");
    rows.loads[1].end(forbidden());
    await settled();
    expect(namespaceRead(reads.state, key, "ns-1").state).toBe("pending");
    expect(isListReady(reads.state, key, 0)).toBe(false);
    rows.loads[2].end();
    await settled();
    expect(namespaceRead(reads.state, key, "ns-1").state).toBe("read");
    expect(reads.state.kinds[key].last).toMatchObject({
      namespaces: spaces(30),
      overWholeCluster: false,
      failures: [],
    });
  });

  it("counts a list of the whole cluster that has not ended at its worst before a kind, and at the one watch that it may take after it", async () => {
    // Eight kinds of ten are refused, each in twenty-five namespaces: with 200 watches, the two lists that still run
    // would take two more.
    const { frame, reads, stores } = page(spaces(25), 10);

    mount(reads, frame, stores);
    for (const store of stores.slice(0, 8)) store.loads[0].end(forbidden());
    await settled();
    for (const store of stores.slice(0, 8)) store.loads[1].end();
    await settled();
    expect(watchesOf(stores)).toEqual([25, 25, 25, 25, 25, 25, 25, 0, 0, 0]);
    for (const store of stores.slice(8)) store.loads[0].end();
    await settled();
    expect(sum(watchesOf(stores))).toBe(177);
    expect(noticesOf(reads, stores)).toMatchObject([
      { title: "The kind-8 were read once, at {time}, and are not followed" },
    ]);

    // The last kind is refused, and ends before the lists of those before it, which may be refused too.
    const later = page(spaces(25), 10);

    mount(later.reads, later.frame, later.stores);
    later.stores[9].loads[0].end(forbidden());
    await settled();
    later.stores[9].loads[1].end();
    await settled();
    expect(watchesOf(later.stores)).toEqual(later.stores.map(() => 0));
  });

  it("never opens more watches than it, whatever is refused and in whatever order the loads end, and follows the rows first", async () => {
    // A sequence of numbers from 0 to 1, the same at every run.
    let seed = 25;
    const next = () => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    let inPart = 0;

    for (let turn = 0; turn < 120; turn++) {
      const count = 8 + Math.floor(next() * 7);
      // Every other turn a number of namespaces that some kinds bring to the budget exactly.
      const exact = [20, 25, 40, 50, 100][Math.floor(next() * 5)];
      const filter = spaces(turn % 2 === 0 ? exact : 2 + Math.floor(next() * 110));
      const known = spaces(filter.length + 1);
      const { frame, reads, stores, stopFilter } = page(filter, count, { known, globalWatch: next() > 0.2 });
      const refuses = next();
      const refused = new Set(stores.filter(() => next() < refuses));

      mount(reads, frame, stores);

      const running = new Set(stores);

      while (running.size > 0) {
        const store = [...running][Math.floor(next() * running.size)];
        const load = store.loads.at(-1);

        if (load?.namespaces.length === known.length && refused.has(store)) {
          load.end(forbidden());
        } else {
          load?.end();
          running.delete(store);
        }
        await settled();
        expect(sum(watchesOf(stores)), `turn ${turn}`).toBeLessThanOrEqual(WATCH_BUDGET);
      }

      const unfollowed = stores.filter((store) => store.watches === 0);
      const said = noticesOf(reads, stores).map(({ title }) => title);

      // Each kind that is not followed is said, and the rows, which come first and fit alone, are none of them.
      expect(said.length, `turn ${turn}`).toBe(unfollowed.length === 0 ? 0 : 1);
      for (const store of unfollowed) expect(said[0], `turn ${turn}`).toContain(store.api.kind);
      expect(unfollowed, `turn ${turn}`).not.toContain(stores[0]);
      if (unfollowed.length > 0) inPart++;
      stopFilter();
    }
    expect(inPart).toBeGreaterThan(50);
  });
});

// A kind with no namespace through the adapter of its store, as the ExtensionConfigs of their page (SPEC-0015, "What the
// views read"): the host names the namespaces of the filter in its load, reads the whole cluster in one list, and always
// follows it in one watch.
describe("a store whose kind has no namespace (SPEC-0015)", () => {
  function extensionReads(options: { globalWatch: boolean; loadingAll: boolean }) {
    const frame = context();

    runInAction(() => {
      frame.globalWatch = options.globalWatch;
      frame.loadingAll = options.loadingAll;
    });

    const store = hostStore("/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs");

    store.api.isNamespaced = false;

    const reads = new PageReads(
      frame as never,
      () => 1,
      () => 4_000,
    );

    return { frame, reads, store, adapter: adapterOf(reads, store), key: storeKey(store), stop: reads.followFilter() };
  }

  it.each([
    { globalWatch: false, loadingAll: false },
    { globalWatch: false, loadingAll: true },
    { globalWatch: true, loadingAll: true },
  ])("is loaded over the whole cluster and followed, whatever the context of the frame says: %o", async (options) => {
    const { reads, store, adapter, key, stop } = extensionReads(options);
    const loading = adapter.loadAll({ namespaces: ["a", "b"] });

    expect(store.loadAll.mock.calls.map(([asked]) => asked?.namespaces)).toEqual([["a", "b"]]);
    expect(reads.state.kinds[key].running).toMatchObject([{ namespaces: [WHOLE_CLUSTER] }]);
    expect(namespaceRead(reads.state, key, WHOLE_CLUSTER).state).toBe("pending");
    store.finishLoad();
    await loading;

    expect(reads.state.kinds[key].last).toEqual({
      namespaces: [WHOLE_CLUSTER],
      overWholeCluster: false,
      failures: [],
      endedAt: 4_000,
      followed: true,
    });
    expect(namespaceRead(reads.state, key, WHOLE_CLUSTER).state).toBe("read");
    expect(reads.follows(adapter)).toBe(true);
    stop();
  });

  it("stays loaded while the filter changes, with no load of it", async () => {
    const { frame, reads, store, adapter, key, stop } = extensionReads({ globalWatch: false, loadingAll: false });
    const loading = adapter.loadAll({ namespaces: ["a", "b"] });

    store.finishLoad();
    await loading;
    runInAction(() => {
      frame.contextNamespaces = ["c"];
      frame.hasSelectedAll = false;
    });
    expect(namespaceRead(reads.state, key, WHOLE_CLUSTER).state).toBe("read");
    expect(store.loadAll).toHaveBeenCalledTimes(1);
    stop();
  });

  it("is refused whole, never in part, by the one answer of its load", async () => {
    const { reads, store, adapter, key, stop } = extensionReads({ globalWatch: false, loadingAll: false });
    const loading = adapter.loadAll({ namespaces: ["a", "b"] });

    store.loadAll.mock.calls[0][0]?.onLoadFailure?.(
      new Error("Failed to load", { cause: { kind: "Status", code: 403, message: "forbidden" } }),
    );
    store.finishLoad();
    await loading;
    expect(listOutcome(reads.state, key).state).toBe("restricted");
    expect(namespaceRead(reads.state, key, WHOLE_CLUSTER).state).toBe("held");
    stop();
  });
});

// The cases of SPEC-0028, "Tests", "Unit", `page-reads.test.ts` (P15, P16): the store of the TenantControlPlanes joins
// the stores of the page only while the Kamaji extension is enabled, the cluster serves the kind at `v1alpha1`, as the
// store of definitions says, or, once that store has failed, as an API of the kind that the host registered from the
// discovery says, and a Cluster read names a KamajiControlPlane; it leaves when the extension is disabled or
// uninstalled; and no definition of Kamaji is asked by its name.
describe("the store of the TenantControlPlanes among the stores of the page (SPEC-0028, P15, P16)", () => {
  const KAMAJI = { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: "x" };
  const KUBEADM = { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "x" };

  beforeEach(() => host.reset());

  // The host of a cluster that serves Cluster API and, when the case says so, the TenantControlPlanes: their API with
  // the store of the host for it, and their definition.
  function serveKamaji(how: { api?: boolean; definition?: ReturnType<typeof tenantDefinition> | "none" } = {}) {
    const store = new FakeStore(TENANT_API);

    serve(undefined, [
      ...DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      ...(how.definition === "none" ? [] : [how.definition ?? TENANT_CONTROL_PLANES]),
    ]);
    if (how.api !== false) host.registerApi(TENANT_API, store);
    return store;
  }

  it("joins while the Kamaji extension is enabled, the definitions serve the kind and a Cluster names a KamajiControlPlane", () => {
    const store = serveKamaji();

    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const kind = tenantKind([KUBEADM, KAMAJI], new DefinitionReads());

    expect(kind).toEqual({
      store,
      gate: "served",
      kind: "TenantControlPlane",
      noun: "TenantControlPlanes",
      feeds: "tenant",
      group: "kamaji.clastix.io",
      resource: "tenantcontrolplanes",
    });
    expect(uniqueStores(kind === undefined ? [] : [kind])).toEqual([store]);
    // The page loads nothing itself: the layout loads the stores that it is given (SPEC-0004, P19).
    expect(store.loadAll).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("is no kind of the page while no Cluster read names a KamajiControlPlane, the extension enabled and the kind served", () => {
    serveKamaji();
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    expect(tenantKind([KUBEADM], new DefinitionReads())).toBeUndefined();
    expect(tenantKind([], new DefinitionReads())).toBeUndefined();
  });

  it("does not join while the Kamaji extension is not enabled: no store, and nothing of kamaji.clastix.io asked", () => {
    const store = serveKamaji();
    const kind = tenantKind([KAMAJI], new DefinitionReads());

    expect(kind).toMatchObject({ store: undefined, gate: "not-enabled" });
    expect(uniqueStores(kind === undefined ? [] : [kind])).toEqual([]);
    expect(store.loadAll).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("leaves when the extension is disabled or uninstalled, and joins again when it is enabled, as an observer reads it", () => {
    const store = serveKamaji();
    const definitions = new DefinitionReads();
    const seen: (string | undefined)[] = [];
    const stop = autorun(() => {
      const kind = tenantKind([KAMAJI], definitions);

      seen.push(kind?.store === undefined ? kind?.gate : "store");
    });

    host.enableExtension(KAMAJI_EXTENSION_NAME);
    host.disableExtension(KAMAJI_EXTENSION_NAME);
    host.enableExtension(KAMAJI_EXTENSION_NAME);
    stop();
    expect(seen).toEqual(["not-enabled", "store", "not-enabled", "store"]);
    expect(store.loadAll).not.toHaveBeenCalled();
  });

  it("a store that left loses what it loaded in the reads of the page", () => {
    const store = serveKamaji();
    const reads = new PageReads(context() as never, () => 0);
    const clusters = new FakeStore({ ...TENANT_API, apiBase: "/apis/cluster.x-k8s.io/v1beta2/clusters" });

    reads.retain([storeKey(clusters), storeKey(store)]);
    void reads.adapterOf(store as unknown as HostStore<HostObject>).loadAll({ namespaces: ["a"] });
    expect(reads.state.kinds[storeKey(store)]).toBeDefined();
    reads.retain([storeKey(clusters)]);
    expect(reads.state.kinds[storeKey(store)]).toBeUndefined();
  });

  it.each([
    ["hold no definition of the kind", "none" as const],
    ["serve the kind at another version alone", tenantDefinition([{ name: "v1beta1", served: true, storage: true }])],
    ["hold v1alpha1 not served", tenantDefinition([{ name: "v1alpha1", served: false, storage: false }])],
  ])("does not join when the definitions, read, %s, whatever API the host holds", (_, definition) => {
    serveKamaji({ definition });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    expect(tenantKind([KAMAJI], new DefinitionReads())).toMatchObject({ store: undefined, gate: "not-served" });
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("does not join while the definitions of the cluster still load", () => {
    serveKamaji();
    runInAction(() => {
      host.crdStore.isLoaded = false;
    });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    expect(tenantKind([KAMAJI], new DefinitionReads())).toMatchObject({ store: undefined, gate: "pending" });
  });

  it("stays pending while the definitions, read, serve the kind and the host has registered no API for it yet, and joins once it has", () => {
    const store = new FakeStore(TENANT_API);
    const definitions = new DefinitionReads();
    const seen: (string | undefined)[] = [];

    serveKamaji({ api: false });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const stop = autorun(() => {
      const kind = tenantKind([KAMAJI], definitions);

      seen.push(kind?.store === undefined ? kind?.gate : "store");
    });

    // The host registers the API of a definition a moment after it has read it: the registry is observable. Its store
    // is there for the API as the registry changes, as the host gives the store of an API of a definition when asked.
    host.stores.set(TENANT_API.apiBase, store);
    host.registerApi(TENANT_API);
    stop();
    expect(seen).toEqual(["pending", "store"]);
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("the definitions not listed: joins on an API of the kind that the host registered from the discovery, with no definition asked by its name", () => {
    const store = serveKamaji();

    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const definitions = new DefinitionReads();

    expect(tenantKind([KAMAJI], definitions)).toMatchObject({ store, gate: "served" });
    // The GETs that the page sends are those of the definitions that the references of its Clusters name (P3).
    definitions.request([{ group: KAMAJI.apiGroup, kind: KAMAJI.kind }]);
    expect(host.crdGet.mock.calls.map(([name]) => name).filter((name) => name.includes("kamaji.clastix.io"))).toEqual(
      [],
    );
  });

  it("the definitions not listed and no API of the kind from the discovery: no store, said from the discovery, with nothing asked", () => {
    serveKamaji({ api: false });
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    expect(tenantKind([KAMAJI], new DefinitionReads())).toMatchObject({ store: undefined, gate: "not-in-discovery" });
    expect(host.crdGet).not.toHaveBeenCalled();
  });
});

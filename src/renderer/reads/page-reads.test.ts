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
import { listNotices, namespaceRead } from "../../common/views/read-state";
import { DefinitionReads } from "./definitions";
import { PageReads, storeKey, storesKey } from "./page-reads";
import { tenantKind, uniqueStores } from "./page-stores";

import type { Renderer } from "@freelensapp/extensions";

import type { KindDescriptor } from "../../common/views/read-state";
import type { HostStore } from "./store-adapter";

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

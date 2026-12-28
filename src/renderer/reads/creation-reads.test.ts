import { autorun, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { APIS, TREE_APIS } from "../../../test/host-stores";
import { CreationReads } from "./creation-reads";

import type { CreationRead } from "../../common/views/cluster-creation";

// The reads of the form that creates a Cluster (SPEC-0024, P1, P14, "What a restricted identity sees"), on the stub of
// the SDK: one list and one watch over the whole cluster, namespace by namespace where that is refused, the
// ClusterResourceSets of the namespace of the form, the wait for the new Cluster, and the end of every read.

const CLASSES = APIS.clusterClasses.apiBase;
const CLUSTERS = APIS.clusters.apiBase;
const SETS = TREE_APIS.clusterResourceSets.apiBase;

interface OwnStore {
  readonly api: { readonly apiBase: string };
  readonly loadAll: {
    readonly mock: { readonly calls: { namespaces: string[]; reqInit: { signal: AbortSignal } }[][] };
  };
  readonly subscribe: { readonly mock: { readonly calls: { abortController: AbortController }[][] } };
  readonly items: { push(item: unknown): void };
  failReload(error: Error): void;
  recoverReload(): void;
}

function object(kind: string, namespace: string, name: string, metadata: object = {}) {
  return { kind, metadata: { name, namespace, uid: `${kind}-${namespace}-${name}`, ...metadata } };
}

const REFUSED = new Error("Failed to load", { cause: { kind: "Status", code: 403, message: "forbidden" } });

function hold(base: string, kind: string, namespaces: readonly string[], refused: readonly string[] = []) {
  host.cluster.set(base, {
    items: namespaces.map((namespace) => object(kind, namespace, `${namespace}-one`)),
    failures: refused.map((namespace) => ({ namespace, error: REFUSED })),
  });
}

/** The context of the frame: every namespace of the cluster in one list, as the host reads them. */
function know(namespaces: readonly string[], { whole = true, watched = true } = {}) {
  runInAction(() => {
    host.context.allNamespaces = [...namespaces];
    // The filter of the page, which the form does not follow.
    host.context.contextNamespaces = [namespaces[0] ?? "a"];
    host.context.isLoadingAll = (asked: string[]) =>
      whole && namespaces.length > 1 && namespaces.every((each) => asked.includes(each));
    host.context.isGlobalWatchEnabled = () => watched;
  });
}

async function settled() {
  for (let turn = 0; turn < 20; turn++) await Promise.resolve();
}

let built = 0;
let controllers: AbortController[] = [];

const storesOf = (base: string) =>
  (host.builtStores.slice(built) as unknown as OwnStore[]).filter(
    (store) => store.api.apiBase === base && store.loadAll.mock.calls.length > 0,
  );
const loadedOf = (base: string) =>
  storesOf(base).flatMap(({ loadAll }) => loadAll.mock.calls.map(([options]) => options.namespaces.join()));
/** The namespaces whose watch still runs. */
const watchedOf = (base: string) =>
  storesOf(base)
    .filter(({ subscribe }) => subscribe.mock.calls.some(([options]) => !options.abortController.signal.aborted))
    .map(({ loadAll }) => loadAll.mock.calls[0][0].namespaces.join());
const namesOf = ({ items }: CreationRead) => items.map((item) => (item.metadata as { name: string }).name);

function start(reads: CreationReads): AbortController {
  const controller = new AbortController();

  controllers.push(controller);
  reads.start(controller.signal);
  return controller;
}

async function opened(namespace?: string): Promise<{ reads: CreationReads; form: AbortController }> {
  const reads = new CreationReads();

  reads.follow(namespace);

  const form = start(reads);

  await settled();
  return { reads, form };
}

beforeEach(() => {
  vi.useFakeTimers();
  host.reset();
  built = host.builtStores.length;
  controllers = [];
  for (const api of [APIS.clusterClasses, APIS.clusters, TREE_APIS.clusterResourceSets, APIS.machines]) {
    host.registerApi(api);
  }
  know(["a", "b", "c"]);
  hold(CLASSES, "ClusterClass", ["a", "b", "c"]);
  hold(CLUSTERS, "Cluster", ["a", "b", "c"]);
  hold(SETS, "ClusterResourceSet", ["a", "b", "c"]);
});

afterEach(() => {
  for (const controller of controllers) controller.abort();
  vi.runAllTimers();
  vi.useRealTimers();
});

describe("the reads of the form that creates a Cluster", () => {
  it("reads the classes and the Clusters in one list each, whatever the filter of the page, and nothing else", async () => {
    const { reads } = await opened("b");

    expect(reads.clusterClasses()).toMatchObject({ isLoading: false, unread: [] });
    expect(namesOf(reads.clusterClasses())).toEqual(["a-one", "b-one", "c-one"]);
    expect(namesOf(reads.clusters())).toEqual(["a-one", "b-one", "c-one"]);
    expect(namesOf(reads.clusterResourceSets())).toEqual(["b-one"]);
    expect([CLASSES, CLUSTERS, SETS].map(loadedOf)).toEqual([["a,b,c"], ["a,b,c"], ["b"]]);
    expect([CLASSES, CLUSTERS, SETS].map(watchedOf)).toEqual([["a,b,c"], ["a,b,c"], ["b"]]);
    expect(host.builtStores.slice(built).map((store) => (store as OwnStore).api.apiBase)).not.toContain(
      APIS.machines.apiBase,
    );
    expect(host.registerStore).not.toHaveBeenCalled();
  });

  it("says that it loads before it starts and until every load has ended", async () => {
    const openClasses = Promise.withResolvers<void>();

    host.loadGates.set(CLASSES, openClasses.promise);

    const reads = new CreationReads();

    expect(reads.clusterClasses().isLoading).toBe(true);
    expect(reads.clusters().isLoading).toBe(true);
    start(reads);
    await settled();
    expect(reads.clusterClasses()).toEqual({ items: [], isLoading: true, unread: [] });
    expect(reads.clusters().isLoading).toBe(false);
    openClasses.resolve();
    await settled();
    expect(reads.clusterClasses().isLoading).toBe(false);
  });

  it("reads namespace by namespace what it may not read whole, and names those that it could not read", async () => {
    hold(CLASSES, "ClusterClass", ["a", "b", "c"], ["", "b"]);

    const seen: CreationRead[] = [];
    const reads = new CreationReads();
    const stop = autorun(() => seen.push(reads.clusterClasses()));

    start(reads);
    await settled();
    stop();
    expect(loadedOf(CLASSES)).toEqual(["a,b,c", "a", "b", "c"]);
    expect(watchedOf(CLASSES)).toEqual(["a", "c"]);
    expect(reads.clusterClasses()).toMatchObject({ isLoading: false, unread: ["b"] });
    expect(namesOf(reads.clusterClasses())).toEqual(["a-one", "c-one"]);
    // Never "no ClusterClass was found" between the two reads.
    expect(seen.filter(({ isLoading, items }) => !isLoading && items.length === 0)).toEqual([]);
    expect(loadedOf(CLUSTERS)).toEqual(["a,b,c"]);
  });

  it("asks for no whole cluster where the host reads none, and says it all unread when it knows no namespace", async () => {
    know(["a", "b"], { whole: false });
    await opened();
    expect(loadedOf(CLASSES)).toEqual(["a", "b"]);

    know([]);

    const { reads } = await opened();

    expect(reads.clusterClasses()).toEqual({ items: [], isLoading: false, unread: [""] });
  });

  it("follows ten namespaces of a kind, and the Clusters of the namespace of the form beside them", async () => {
    const many = Array.from({ length: 12 }, (_, index) => `n${index}`);

    know(many, { whole: false });
    hold(CLUSTERS, "Cluster", many);

    const { reads } = await opened("n3");

    expect(watchedOf(CLASSES)).toEqual(many.slice(0, 10));
    expect(watchedOf(CLUSTERS)).toEqual(many.slice(0, 10));
    reads.follow("n11");
    await settled();
    expect(watchedOf(CLUSTERS)).toEqual([...many.slice(0, 10), "n11"]);
    // Read twice, each Cluster is there once.
    expect(namesOf(reads.clusters()).filter((name) => name === "n11-one")).toEqual(["n11-one"]);
    expect(reads.clusters().items).toHaveLength(12);
    reads.follow("n10");
    await settled();
    expect(watchedOf(CLUSTERS)).toEqual([...many.slice(0, 10), "n10"]);
  });

  it("follows the Clusters of the namespace of the form where the host watches no whole cluster", async () => {
    know(["a", "b", "c"], { watched: false });
    await opened("b");
    expect(loadedOf(CLUSTERS)).toEqual(["a,b,c", "b"]);
    expect(watchedOf(CLUSTERS)).toEqual(["b"]);
    expect(watchedOf(CLASSES)).toEqual([]);
  });

  it("says a refresh that failed, and takes it back once one worked", async () => {
    const { reads } = await opened("b");
    const [sets] = storesOf(SETS);

    sets.failReload(REFUSED);
    expect(reads.clusterResourceSets()).toMatchObject({ isLoading: false, unread: ["b"] });
    sets.recoverReload();
    expect(reads.clusterResourceSets().unread).toEqual([]);
  });

  it("reads no kind that the cluster does not serve, and one that the host registers later", async () => {
    runInAction(() => host.apis.delete(SETS));

    const { reads } = await opened("a");

    expect(reads.clusterResourceSets()).toEqual({ items: [], isLoading: false, unread: [] });
    host.registerApi(TREE_APIS.clusterResourceSets);
    await settled();
    expect(namesOf(reads.clusterResourceSets())).toEqual(["a-one"]);
  });

  it("reads nothing again when the host registers another kind", async () => {
    await opened("a");
    host.registerApi(APIS.drainRules);
    await settled();
    expect([CLASSES, CLUSTERS, SETS].map(loadedOf)).toEqual([["a,b,c"], ["a,b,c"], ["a"]]);
  });
});

describe("the ClusterResourceSets of the namespace of the form", () => {
  it("are none with no namespace, and those of the namespace that was named last", async () => {
    const { reads } = await opened("");

    expect(reads.clusterResourceSets()).toEqual({ items: [], isLoading: false, unread: [] });
    expect(loadedOf(SETS)).toEqual([]);
    reads.follow("a");
    await settled();
    reads.follow("a");
    reads.follow("b");
    expect(reads.clusterResourceSets()).toEqual({ items: [], isLoading: true, unread: [] });
    await settled();
    expect(namesOf(reads.clusterResourceSets())).toEqual(["b-one"]);
    expect(loadedOf(SETS)).toEqual(["a", "b"]);
    expect(watchedOf(SETS)).toEqual(["b"]);
  });

  it("drops the answer of the namespace before", async () => {
    const answer = Promise.withResolvers<void>();

    host.loadGates.set(SETS, answer.promise);

    const { reads } = await opened("a");

    reads.follow("b");
    answer.resolve();
    await settled();
    expect(namesOf(reads.clusterResourceSets())).toEqual(["b-one"]);
    expect(watchedOf(SETS)).toEqual(["b"]);
  });
});

describe("the end of the form", () => {
  it("ends every load and every watch, those of the Clusters at the next task, and leaves no timer", async () => {
    const { form } = await opened("a");

    form.abort();
    expect([CLASSES, SETS, CLUSTERS].map(watchedOf)).toEqual([[], [], ["a,b,c"]]);
    vi.advanceTimersByTime(0);
    expect(watchedOf(CLUSTERS)).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("aborts a load that runs, and follows nothing after it", async () => {
    const answer = Promise.withResolvers<void>();

    host.loadGate = answer.promise;

    const { form } = await opened("a");

    form.abort();
    vi.advanceTimersByTime(0);
    expect(
      [CLASSES, CLUSTERS, SETS].flatMap(storesOf).map(({ loadAll }) => loadAll.mock.calls[0][0].reqInit.signal.aborted),
    ).toEqual([true, true, true]);
    answer.resolve();
    await settled();
    expect([CLASSES, CLUSTERS, SETS].flatMap(storesOf).flatMap(({ subscribe }) => subscribe.mock.calls)).toEqual([]);
  });

  it("starts nothing on a signal that is over, and ends the opening before the next", async () => {
    const reads = new CreationReads();

    reads.start(AbortSignal.abort());
    await settled();
    expect(loadedOf(CLASSES)).toEqual([]);
    start(reads);
    await settled();
    start(reads);
    await settled();
    expect(loadedOf(CLUSTERS)).toEqual(["a,b,c", "a,b,c"]);
    expect(watchedOf(CLUSTERS)).toEqual(["a,b,c"]);
    expect(watchedOf(CLASSES)).toEqual(["a,b,c"]);
  });
});

describe("the new Cluster", () => {
  const demo = object("Cluster", "a", "demo");

  async function waiting(milliseconds = 5000) {
    const { reads, form } = await opened("a");
    const done = vi.fn();

    form.abort();
    void reads.whenHeld("a", "demo", milliseconds).then(done);
    await settled();
    return { reads, done };
  }

  it("is held by its name and its namespace, and not while it is being deleted", async () => {
    const { reads } = await opened("a");
    const [store] = storesOf(CLUSTERS);

    runInAction(() => store.items.push(object("Cluster", "a", "gone", { deletionTimestamp: "2026-01-01T00:00:00Z" })));
    expect(reads.held("a", "a-one")).toMatchObject({ metadata: { namespace: "a" } });
    expect(reads.held("b", "a-one")).toBeUndefined();
    expect(reads.held("a", "demo")).toBeUndefined();
    expect(reads.held("a", "gone")).toBeUndefined();
  });

  it("is waited for after the form has closed, by the watch of the Clusters alone, which ends with it", async () => {
    const { done } = await waiting();

    vi.advanceTimersByTime(1000);
    await settled();
    expect(done).not.toHaveBeenCalled();
    expect([CLASSES, SETS, CLUSTERS].map(watchedOf)).toEqual([[], [], ["a,b,c"]]);
    runInAction(() => storesOf(CLUSTERS)[0].items.push(demo));
    await settled();
    expect(done).toHaveBeenCalledOnce();
    expect(watchedOf(CLUSTERS)).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("is waited for no longer than that", async () => {
    const { done } = await waiting();

    vi.advanceTimersByTime(4999);
    await settled();
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await settled();
    expect(done).toHaveBeenCalledOnce();
    expect(watchedOf(CLUSTERS)).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("is not waited for when the store has it already", async () => {
    const { reads, form } = await opened("a");
    const done = vi.fn();

    form.abort();
    void reads.whenHeld("a", "a-one", 5000).then(done);
    await settled();
    expect(done).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(0);
    expect(watchedOf(CLUSTERS)).toEqual([]);
  });
});

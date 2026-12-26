import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { APIS, FakeStore, serve } from "../../../test/host-stores";
import { servedReadOf } from "../../common/views/provider-cells";
import { NO_READS, servedClustersNotices, WATCH_BUDGET } from "../../common/views/read-state";
import { ServedClustersRead } from "./served-clusters-read";

import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { ServedKind } from "./served-clusters-read";

// The cases of SPEC-0016, "Tests", "Unit", `served-clusters-read.test.ts` (P13, P11), on the stub of the SDK: the
// stores of the read, their loads and their watches over the namespaces of the filter, a change of it, a refusal, the
// kinds that the cluster does not serve, the budget of the watches of a page (SPEC-0004, P19), and the end.

const CLUSTERS = APIS.clusters.apiBase;
const MACHINES = APIS.machines.apiBase;

interface OwnStore {
  readonly api: { readonly apiBase: string };
  readonly loadAll: { readonly mock: { readonly calls: unknown[][] } };
  readonly subscribe: { readonly mock: { readonly calls: unknown[][] } };
  failReload(error: Error): void;
  recoverReload(): void;
}

function object(kind: string, namespace: string, name: string) {
  return {
    kind,
    metadata: { name, namespace, uid: `${kind}-${namespace}-${name}` },
    getNs: () => namespace,
  };
}

function refusal(namespace: string): Error {
  return new Error(`Failed to load ${CLUSTERS}`, {
    cause: { kind: "Status", status: "Failure", message: `forbidden in ${namespace}`, reason: "Forbidden", code: 403 },
  });
}

const failures = (base: string, ...namespaces: readonly string[]) => {
  const data = host.cluster.get(base);

  if (data !== undefined) data.failures = namespaces.map((namespace) => ({ namespace, error: refusal(namespace) }));
};

// The context of the frame, whose filter a case changes.
function select(namespaces: readonly string[], known: readonly string[] = ["a", "b", "c"]) {
  runInAction(() => {
    host.context.allNamespaces = [...known];
    host.context.contextNamespaces = [...namespaces];
    host.context.hasSelectedAll = namespaces.length === known.length;
  });
}

async function settled() {
  for (let turn = 0; turn < 8; turn++) await Promise.resolve();
}

let built = 0;
const stops: (() => void)[] = [];

// The stores of the read of the case, but the one that the frame builds for its context, which is never loaded.
function storesOf(base: string): OwnStore[] {
  return (host.builtStores.slice(built) as OwnStore[]).filter(
    (store) => store.api.apiBase === base && store.loadAll.mock.calls.length > 0,
  );
}

function storeOf(base: string): OwnStore {
  const [store] = storesOf(base);

  if (store === undefined) throw new Error(`No store of ${base} was loaded`);
  return store;
}

const loadsOf = (store: OwnStore) =>
  store.loadAll.mock.calls.map(([options]) => options as { namespaces: string[]; reqInit: { signal: AbortSignal } });
const watchesOf = (store: OwnStore) =>
  store.subscribe.mock.calls.map(([options]) => (options as { abortController: AbortController }).abortController);
const namesOf = ({ items }: ServedKind) => items.map((item) => `${item.metadata?.namespace}/${item.metadata?.name}`);
const stateOf = (read: ServedClustersRead) => ({
  clusters: servedReadOf(read.state, read.clusters()).state,
  machines: servedReadOf(read.state, read.machines()).state,
});

function newRead(): ServedClustersRead {
  return new ServedClustersRead(APIS.clusters as unknown as ClusterApi, () => 7_000);
}

function start(read: ServedClustersRead): () => void {
  const stop = read.start();

  stops.push(stop);
  return stop;
}

beforeEach(() => {
  host.reset();
  serve(["clusters", "machines"]);
  select(["a", "b"]);
  host.cluster.set(CLUSTERS, {
    items: ["a", "b", "c"].map((namespace) => object("Cluster", namespace, "demo")),
    failures: [],
  });
  host.cluster.set(MACHINES, { items: [object("Machine", "a", "demo-1")], failures: [] });
  built = host.builtStores.length;
});

afterEach(async () => {
  for (const stop of stops.splice(0)) stop();
  await settled();
});

describe("the reads of the Clusters and of the Machines for the page of the providers (SPEC-0016, P13)", () => {
  it("send nothing before they start, and wait for their first load by then", () => {
    const read = newRead();

    expect(stateOf(read)).toEqual({ clusters: "pending", machines: "pending" });
    expect(storesOf(CLUSTERS)).toEqual([]);
    expect(namesOf(read.clusters())).toEqual([]);
  });

  it("load the namespaces of the filter, then follow them, through a store of the extension for each kind that is never registered", async () => {
    const read = newRead();

    start(read);
    expect(storeOf(CLUSTERS).subscribe.mock.calls).toEqual([]);
    expect(stateOf(read)).toEqual({ clusters: "pending", machines: "pending" });
    await settled();

    for (const base of [CLUSTERS, MACHINES]) {
      expect(storesOf(base)).toHaveLength(1);
      expect(loadsOf(storeOf(base)).map((load) => load.namespaces)).toEqual([["a", "b"]]);
      expect(watchesOf(storeOf(base)).map((watch) => watch.signal.aborted)).toEqual([false]);
      // The store of the host is neither loaded nor followed.
      expect((host.stores.get(base) as FakeStore).loadAll).not.toHaveBeenCalled();
    }
    expect(host.registerStore).not.toHaveBeenCalled();
    expect(stateOf(read)).toEqual({ clusters: "read", machines: "read" });
    expect(namesOf(read.clusters())).toEqual(["a/demo", "b/demo"]);
    expect(namesOf(read.machines())).toEqual(["a/demo-1"]);
    expect(read.clusters()).toMatchObject({ kind: "Cluster", noun: "Clusters", feeds: "provider-clusters" });
    expect(read.machines()).toMatchObject({ kind: "Machine", noun: "Machines", feeds: "provider-machines" });
  });

  it("end the loads and the watches at a change of the filter, load the namespaces now selected in the same stores, and give no object of one that it left", async () => {
    const read = newRead();

    start(read);
    await settled();

    const store = storeOf(CLUSTERS);

    select(["b", "c"]);
    expect(watchesOf(store)[0].signal.aborted).toBe(true);
    // Until the load ends, that of a namespace that stays alone, and the count waits.
    expect(namesOf(read.clusters())).toEqual(["b/demo"]);
    expect(stateOf(read).clusters).toBe("pending");
    await settled();

    expect(storesOf(CLUSTERS)).toEqual([store]);
    expect(loadsOf(store).map((load) => load.namespaces)).toEqual([
      ["a", "b"],
      ["b", "c"],
    ]);
    expect(watchesOf(store).map((watch) => watch.signal.aborted)).toEqual([true, false]);
    expect(namesOf(read.clusters()).sort()).toEqual(["b/demo", "c/demo"]);
    expect(stateOf(read).clusters).toBe("read");
  });

  it("drop the answer of a load that a change of the filter ended, and follow nothing after it", async () => {
    const release = host.deferLoadsOf(CLUSTERS);
    const read = newRead();

    start(read);
    await settled();

    const store = storeOf(CLUSTERS);

    failures(CLUSTERS, "a");
    select(["c"]);
    expect(loadsOf(store)[0].reqInit.signal.aborted).toBe(true);
    release();
    await settled();

    expect(store.subscribe.mock.calls).toHaveLength(1);
    expect(stateOf(read).clusters).toBe("read");
    expect(namesOf(read.clusters())).toEqual(["c/demo"]);
  });

  it("hold the Clusters back for a refusal in one of the namespaces selected, with the permission and the notice, the Machines read all the same", async () => {
    failures(CLUSTERS, "b");

    const read = newRead();

    start(read);
    await settled();

    expect(servedReadOf(read.state, read.clusters())).toEqual({
      state: "held",
      noun: "Clusters",
      permission: "list and watch on clusters of cluster.x-k8s.io",
    });
    expect(stateOf(read).machines).toBe("read");

    const kinds = [read.clusters(), read.machines()].map((kind) => ({ ...kind, key: kind.key ?? "" }));

    expect(servedClustersNotices(read.state, kinds)).toMatchObject([
      { id: "kind:Cluster", messages: ["forbidden in b"] },
    ]);
  });

  it("hold a kind back while the reload of its watch fails, until it works", async () => {
    const read = newRead();

    start(read);
    await settled();
    storeOf(MACHINES).failReload(new Error("expired"));
    expect(stateOf(read)).toEqual({ clusters: "read", machines: "held" });
    storeOf(MACHINES).recoverReload();
    expect(stateOf(read)).toEqual({ clusters: "read", machines: "read" });
  });

  it("never start where the cluster serves no Cluster at v1beta2, the Machines served or not", async () => {
    host.reset();
    serve(["machines"]);
    select(["a", "b"]);

    const read = newRead();

    start(read);
    await settled();

    expect(read.state).toBe(NO_READS);
    expect(stateOf(read)).toEqual({ clusters: "not-started", machines: "not-started" });
    expect(storesOf(MACHINES)).toEqual([]);
  });

  it("read the Clusters where the Machines are not served, then the Machines alone as the host registers their API", async () => {
    host.reset();
    serve(["clusters"]);
    select(["a", "b"]);
    host.cluster.set(MACHINES, { items: [object("Machine", "a", "demo-1")], failures: [] });

    const read = newRead();

    start(read);
    await settled();
    expect(stateOf(read)).toEqual({ clusters: "read", machines: "not-served" });
    expect(read.machines()).toMatchObject({ key: undefined, items: [] });

    host.registerApi(APIS.machines, new FakeStore(APIS.machines));
    await settled();
    expect(stateOf(read)).toEqual({ clusters: "read", machines: "read" });
    expect(namesOf(read.machines())).toEqual(["a/demo-1"]);
    expect(loadsOf(storeOf(CLUSTERS))).toHaveLength(1);
    expect(watchesOf(storeOf(CLUSTERS)).map((watch) => watch.signal.aborted)).toEqual([false]);
  });

  it("take a new store for an API that the host replaced, and end the one before", async () => {
    const read = newRead();

    start(read);
    await settled();

    const [before] = storesOf(CLUSTERS);

    host.registerApi({ ...APIS.clusters });
    await settled();

    expect(storesOf(CLUSTERS)).toHaveLength(2);
    expect(watchesOf(before)[0].signal.aborted).toBe(true);
    expect(loadsOf(storeOf(MACHINES))).toHaveLength(1);
    expect(stateOf(read).clusters).toBe("read");
  });

  it("end every watch, and a load that runs, as they stop, and follow the filter no more", async () => {
    const release = host.deferLoadsOf(MACHINES);
    const read = newRead();
    const stop = start(read);

    await settled();
    stop();
    expect(watchesOf(storeOf(CLUSTERS))[0].signal.aborted).toBe(true);
    expect(loadsOf(storeOf(MACHINES))[0].reqInit.signal.aborted).toBe(true);
    release();
    select(["c"]);
    await settled();

    expect(storeOf(MACHINES).subscribe.mock.calls).toEqual([]);
    expect(loadsOf(storeOf(CLUSTERS))).toHaveLength(1);
  });

  it("leave one read running after a start, a stop and a start in one task, as the second run of an effect", async () => {
    const read = newRead();
    const stop = start(read);

    stop();
    start(read);
    await settled();

    const store = storeOf(CLUSTERS);

    expect(storesOf(CLUSTERS)).toEqual([store]);
    expect(loadsOf(store).map((load) => load.reqInit.signal.aborted)).toEqual([true, false]);
    expect(watchesOf(store).map((watch) => watch.signal.aborted)).toEqual([false]);
    expect(stateOf(read)).toEqual({ clusters: "read", machines: "read" });
  });

  it("read the whole cluster in one list past the budget of the watches of a page, and count the namespaces of the filter alone (SPEC-0004, P19)", async () => {
    const known = Array.from({ length: WATCH_BUDGET + 1 }, (_, index) => `ns-${index}`);
    // Two kinds in more than half as many namespaces as the budget has watches.
    const selected = known.slice(0, WATCH_BUDGET / 2 + 1);

    host.context.isLoadingAll = (namespaces: string[]) => namespaces.length === known.length;
    host.cluster.set(CLUSTERS, {
      items: [object("Cluster", "ns-0", "in"), object("Cluster", known[WATCH_BUDGET], "out")],
      failures: [],
    });
    select(selected, known);

    const read = newRead();

    start(read);
    await settled();

    expect(loadsOf(storeOf(CLUSTERS)).map((load) => load.namespaces.length)).toEqual([known.length]);
    expect(namesOf(read.clusters())).toEqual(["ns-0/in"]);
    expect(stateOf(read)).toEqual({ clusters: "read", machines: "read" });
  });
});

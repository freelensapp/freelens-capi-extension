// The cases of SPEC-0006, "Tests", "Unit", `providers-read.test.ts` (P3, P20), on the stub of the SDK, whose `KubeApi`
// is a function that returns an object of a class of its own, as the host's is (H13): the stores of the read, built
// as the first holder takes it and never registered; their loads, each given its handler, and their subscriptions;
// the selector of the label of a provider in the list and in the watch of the Deployments; one read for every holder,
// let go by a microtask; its state, told from the code of the answer that the handler received; what it covers; the
// second load in the namespaces of the filter after a refusal over the whole cluster; and a source read anew.

import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { host, Renderer } from "../../../test/freelens-extensions";
import { APIS, FakeStore, INVENTORY_API, serve } from "../../../test/host-stores";
import { PROVIDER_LABEL, providersLines } from "../../common/views/providers";
import { ProviderDeployment } from "../api/context/context-models";
import {
  heldProvidersRead,
  holdProvidersRead,
  providerDeploymentApi,
  providerDeploymentLink,
  providersFirstReadEnded,
  providersObjects,
  readProvidersAnew,
} from "./providers-read";

import type { ProviderSource } from "../../common/views/providers";

const DEPLOYMENTS = ProviderDeployment.apiBase;

interface OwnStore {
  readonly api: { readonly apiBase: string; getWatchUrl?: (namespace?: string, query?: object) => string };
  readonly query?: { readonly labelSelector?: string };
  readonly items: readonly { readonly metadata?: { readonly name?: string; readonly namespace?: string } }[];
  readonly loadAll: { readonly mock: { readonly calls: unknown[][] } };
  readonly subscribe: { readonly mock: { readonly calls: unknown[][] } };
  // The reload of a watch of the store, which fails, and which works when the store tries it again.
  failReload(error: Error): void;
  recoverReload(): void;
}

// A refusal, as the store of the host hands it to the handler of a load: an `Error` whose cause is the `Status` that
// the cluster answered (H16).
function refusal(message = 'deployments.apps is forbidden: User "reader" cannot list resource "deployments"') {
  return new Error(`Failed to load ${DEPLOYMENTS}`, {
    cause: { kind: "Status", apiVersion: "v1", status: "Failure", message, reason: "Forbidden", code: 403 },
  });
}

function failure() {
  return new Error(`Failed to load ${DEPLOYMENTS}`, {
    cause: { kind: "Status", apiVersion: "v1", status: "Failure", message: "etcdserver: timeout", code: 500 },
  });
}

// A Deployment with the label of a provider, as the cluster writes its status (H20).
function deployment(name: string, namespace: string, provider: string | undefined, available: string) {
  return {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: {
      name,
      namespace,
      uid: `uid-${namespace}-${name}`,
      resourceVersion: "1",
      selfLink: `${DEPLOYMENTS.replace("/deployments", "")}/namespaces/${namespace}/deployments/${name}`,
      labels: provider === undefined ? {} : { [PROVIDER_LABEL]: provider },
    },
    spec: { replicas: 1 },
    status: {
      availableReplicas: available === "True" ? 1 : 0,
      conditions: [{ type: "Available", status: available, reason: "MinimumReplicasAvailable" }],
    },
  };
}

// The objects that the stores of the read find on the cluster, and the failures of their next loads, each with its
// namespace, "" for the one request over the whole cluster.
function cluster(
  deployments: readonly object[],
  failures: readonly { namespace: string; error: unknown }[] = [],
  operatorFailures: readonly { namespace: string; error: unknown }[] = [],
) {
  host.cluster.set(DEPLOYMENTS, { items: [...deployments], failures: [...failures] });
  host.cluster.set(APIS.coreProviders.apiBase, { items: [], failures: [...operatorFailures] });
}

// The context of the frame: the namespaces that it knows, those of the filter, and whether a load of some namespaces
// is one request over the whole cluster, which it is where it knows more than one and the user set no accessible
// namespaces, for every namespace that it knows (H13).
function frame(
  known: readonly string[],
  filter: readonly string[],
  options: { accessible?: boolean; globalWatch?: boolean } = {},
) {
  runInAction(() => {
    host.context.allNamespaces = [...known];
    host.context.contextNamespaces = [...filter];
    host.context.hasSelectedAll = filter.length === known.length;
    host.context.isLoadingAll = (namespaces: string[]) =>
      options.accessible !== true && known.length > 1 && known.every((namespace) => namespaces.includes(namespace));
    host.context.isGlobalWatchEnabled = () => options.globalWatch ?? true;
  });
}

const releases: (() => void)[] = [];

function hold(needs: { inventory?: boolean } = {}): () => void {
  const release = holdProvidersRead({ ...needs, now: () => 1_000 });

  releases.push(release);
  return release;
}

async function settled() {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
}

function sources(): readonly ProviderSource[] {
  return providersObjects().sources;
}

function source(feeds: "deployments" | "controllers"): ProviderSource | undefined {
  return sources().find((each) => each.feeds === feeds);
}

function storesSince(count: number): OwnStore[] {
  return host.builtStores.slice(count) as OwnStore[];
}

function deploymentStore(count: number): OwnStore {
  const store = storesSince(count).find((each) => each.api.apiBase === DEPLOYMENTS);

  if (store === undefined) throw new Error("no store of the Deployments");
  return store;
}

beforeEach(() => {
  host.reset();
  serve(["clusters", "coreProviders"]);
  frame(["capi-system", "freelens-capi-healthy", "kube-system"], ["freelens-capi-healthy"]);
  cluster([deployment("capi-controller-manager", "capi-system", "cluster-api", "True")]);
});

afterEach(async () => {
  for (const release of releases.splice(0)) release();
  await settled();
});

describe("the stores of the read", () => {
  it("are built as the first holder takes the read, one for each kind that the cluster serves, and never registered", async () => {
    const built = host.builtStores.length;
    const apis = host.ownApis.length;

    hold();
    await settled();

    expect(storesSince(built).map((store) => store.api.apiBase)).toEqual([DEPLOYMENTS, APIS.coreProviders.apiBase]);
    expect(host.registerStore).not.toHaveBeenCalled();
    expect(host.builtApis).toEqual([]);
    expect(host.ownApis.length).toBe(apis + 1);
  });

  it("are none for a kind of the operator that the cluster does not serve", async () => {
    host.reset();
    serve(["clusters"]);
    frame(["capi-system", "kube-system"], ["kube-system"]);
    cluster([]);

    const built = host.builtStores.length;

    hold();
    await settled();

    expect(storesSince(built).map((store) => store.api.apiBase)).toEqual([DEPLOYMENTS]);
  });

  it("are none on a cluster that does not serve the Clusters at v1beta2, and the read gives no source", async () => {
    host.reset();
    serve(["coreProviders"]);

    const built = host.builtStores.length;

    hold();
    await settled();

    expect(storesSince(built)).toEqual([]);
    expect(sources()).toEqual([]);
    expect(providersFirstReadEnded()).toBe(false);
  });

  it("load once each, with the handler of a failure, then subscribe each under the controller of the read", async () => {
    const built = host.builtStores.length;

    hold();
    await settled();

    for (const store of storesSince(built)) {
      expect(store.loadAll.mock.calls).toHaveLength(1);

      const [options] = store.loadAll.mock.calls[0] as [
        { namespaces: string[]; onLoadFailure: unknown; reqInit: { signal: AbortSignal } },
      ];

      expect(options.namespaces).toEqual(["capi-system", "freelens-capi-healthy", "kube-system"]);
      expect(typeof options.onLoadFailure).toBe("function");
      expect(store.subscribe.mock.calls).toHaveLength(1);
      expect((store.subscribe.mock.calls[0][0] as { abortController: AbortController }).abortController).toBeDefined();
    }
    expect(providersFirstReadEnded()).toBe(true);
  });
});

describe("the address of a Deployment of a provider (SPEC-0016, P10)", () => {
  it("is that of the object in its namespace, under the group and the version of the model", () => {
    expect(providerDeploymentLink({ namespace: "capi-system", name: "capi-controller-manager" })).toBe(
      "/apis/apps/v1/namespaces/capi-system/deployments/capi-controller-manager",
    );
  });
});

describe("the selector of the label of a provider", () => {
  it("goes with the list of the Deployments, through the getter `query` of their store, and with no other kind", async () => {
    const built = host.builtStores.length;

    hold();
    await settled();

    expect(deploymentStore(built).query).toEqual({ labelSelector: PROVIDER_LABEL });
    expect(
      storesSince(built).find((store) => store.api.apiBase === APIS.coreProviders.apiBase)?.query?.labelSelector,
    ).toBeUndefined();
  });

  it("goes with the watch of the Deployments, through an own property of the API built with `autoRegister` false", () => {
    const api = providerDeploymentApi() as unknown as {
      getWatchUrl(namespace?: string, query?: object, resourceVersionKey?: string): string;
      setResourceVersion(namespace: string, version: string): void;
    };

    api.setResourceVersion("", "42");

    expect(Object.hasOwn(api, "getWatchUrl")).toBe(true);
    expect(new URL(api.getWatchUrl(""), "https://cluster").searchParams.get("labelSelector")).toBe(PROVIDER_LABEL);
    expect(api.getWatchUrl("")).toBe(
      `${DEPLOYMENTS}?watch=1&resourceVersion=42&labelSelector=${encodeURIComponent(PROVIDER_LABEL)}`,
    );
    expect(api.getWatchUrl("capi-system")).toContain(`labelSelector=${encodeURIComponent(PROVIDER_LABEL)}`);
  });

  it("leaves to the watch of the host its own query and the key of its resource version", () => {
    const api = providerDeploymentApi() as unknown as {
      getWatchUrl(namespace?: string, query?: object, resourceVersionKey?: string): string;
      setResourceVersion(namespace: string, version: string): void;
    };
    const key = "object/capi-system/capi-controller-manager";

    api.setResourceVersion("capi-system", "42");
    api.setResourceVersion(key, "57");

    const watched = new URL(
      api.getWatchUrl("capi-system", { fieldSelector: "metadata.name=capi-controller-manager" }, key),
      "https://cluster",
    ).searchParams;

    expect(watched.get("resourceVersion")).toBe("57");
    expect(watched.get("fieldSelector")).toBe("metadata.name=capi-controller-manager");
    expect(watched.get("labelSelector")).toBe(PROVIDER_LABEL);
  });

  it("would never reach the watch from a method of a class that extends the `KubeApi` of the extension API", () => {
    // The way that the probe found the host never calls (H15): the object that `new` gives has the prototype of the
    // class of the host, so the address carries no selector.
    class Extended extends Renderer.K8sApi.KubeApi {
      getWatchUrl(namespace?: string, query: object = {}) {
        return `selector:${namespace}:${JSON.stringify(query)}`;
      }
    }

    const api = new Extended({ objectConstructor: ProviderDeployment, autoRegister: false }) as unknown as {
      getWatchUrl(namespace?: string): string;
    };

    expect(api).not.toBeInstanceOf(Extended);
    expect(api.getWatchUrl("")).not.toContain("labelSelector");
  });

  it("keeps out of the store every Deployment that carries no label of a provider, which the cluster never sends", async () => {
    cluster([
      deployment("capi-controller-manager", "capi-system", "cluster-api", "True"),
      deployment("unlabelled", "kube-system", undefined, "True"),
    ]);

    const built = host.builtStores.length;

    hold();
    await settled();

    expect(deploymentStore(built).items.map((item) => item.metadata?.name)).toEqual(["capi-controller-manager"]);
  });
});

describe("one read for the frame", () => {
  it("is taken by a second holder with nothing built or sent while every source is read and followed", async () => {
    hold();
    await settled();

    const read = heldProvidersRead();
    const built = host.builtStores.length;
    const loads = deploymentStore(built - 2).loadAll.mock.calls.length;

    hold();
    await settled();

    expect(heldProvidersRead()).toBe(read);
    expect(host.builtStores.length).toBe(built);
    expect(deploymentStore(built - 2).loadAll.mock.calls.length).toBe(loads);
  });

  it("is let go by a microtask queued as its last holder lets it go, its loads and its watches aborted then", async () => {
    const built = host.builtStores.length;
    const release = hold();

    await settled();

    const store = deploymentStore(built);
    const { abortController } = store.subscribe.mock.calls[0][0] as { abortController: AbortController };

    release();
    expect(heldProvidersRead()).toBeDefined();
    expect(abortController.signal.aborted).toBe(false);
    await Promise.resolve();
    expect(heldProvidersRead()).toBeUndefined();
    expect(abortController.signal.aborted).toBe(true);
  });

  it("is kept when a holder takes it again before that microtask, as at a navigation and at the second run of an effect", async () => {
    const built = host.builtStores.length;
    const release = hold();

    await settled();

    const read = heldProvidersRead();

    release();
    hold();
    await settled();

    expect(heldProvidersRead()).toBe(read);
    expect(host.builtStores.length).toBe(built + 2);
    expect(deploymentStore(built).loadAll.mock.calls).toHaveLength(1);
  });
});

describe("the state of a source", () => {
  it("is a refusal told from the code 403 that its handler received, while the store reads loaded and not failed (H16)", async () => {
    frame(["capi-system", "kube-system"], ["capi-system", "kube-system"]);
    cluster(
      [deployment("capi-controller-manager", "capi-system", "cluster-api", "True")],
      [{ namespace: "", error: refusal() }],
    );

    const built = host.builtStores.length;

    hold();
    await settled();

    const store = deploymentStore(built) as OwnStore & { isLoaded: boolean; failedLoading: boolean };

    expect(store.isLoaded).toBe(true);
    expect(store.failedLoading).toBe(false);
    expect(source("deployments")).toMatchObject({
      state: "held",
      items: [],
      cover: { over: "cluster" },
      failures: [{ refused: true, message: expect.stringContaining("forbidden") }],
    });
    // The kind of the operator, which was read, still gives its objects (P20).
    expect(source("controllers")?.state).toBe("read");
  });

  it("is a failure, held back, for another code", async () => {
    cluster([], [{ namespace: "", error: failure() }]);
    hold();
    await settled();

    expect(source("deployments")).toMatchObject({
      state: "held",
      failures: [{ refused: false, message: "etcdserver: timeout" }],
    });
  });

  it("is held back while the reload of its watch fails, and read once the store has tried it again and it worked", async () => {
    cluster([deployment("capi-controller-manager", "capi-system", "cluster-api", "True")]);

    const built = host.builtStores.length;

    hold();
    await settled();
    expect(source("deployments")?.state).toBe("read");

    deploymentStore(built).failReload(failure());
    expect(source("deployments")).toMatchObject({
      state: "held",
      failures: [{ refused: false, message: "etcdserver: timeout" }],
    });

    deploymentStore(built).recoverReload();
    expect(source("deployments")).toMatchObject({ state: "read", failures: [] });
    expect(source("deployments")?.items).toHaveLength(1);
  });

  it("is held back whole when some namespaces of a load namespace by namespace failed", async () => {
    frame(["capi-system", "kube-system"], ["kube-system"], { accessible: true });
    cluster(
      [deployment("capi-controller-manager", "capi-system", "cluster-api", "True")],
      [{ namespace: "kube-system", error: refusal() }],
    );
    hold();
    await settled();

    expect(source("deployments")).toMatchObject({ state: "held", items: [] });
  });

  it("is read and not followed after a load over the whole cluster that the host does not follow (H22)", async () => {
    frame(["capi-system", "kube-system"], ["kube-system"], { globalWatch: false });
    hold();
    await settled();

    expect(source("deployments")).toMatchObject({ state: "read", notFollowed: true, readAt: 1_000 });
    expect(source("deployments")?.items).toHaveLength(1);
  });

  it("is pending for a kind of the operator until its first read has ended, and the read with it, as for the Deployments", async () => {
    const release = host.deferLoadsOf(APIS.coreProviders.apiBase);

    hold();
    await settled();
    expect(source("deployments")?.state).toBe("read");
    expect(source("controllers")?.state).toBe("pending");
    expect(providersFirstReadEnded()).toBe(false);
    release();
    await settled();
    expect(source("controllers")?.state).toBe("read");
    expect(providersFirstReadEnded()).toBe(true);
  });

  it("is pending until its first read has ended, and the read with it", async () => {
    const release = host.deferLoads();

    hold();
    await settled();
    expect(source("deployments")?.state).toBe("pending");
    expect(providersFirstReadEnded()).toBe(false);
    release();
    await settled();
    expect(source("deployments")?.state).toBe("read");
    expect(providersFirstReadEnded()).toBe(true);
  });
});

describe("what the read covers", () => {
  it("is the whole cluster where the frame knows more than one namespace and the user set no accessible namespaces", async () => {
    hold();
    await settled();

    expect(source("deployments")?.cover).toEqual({ over: "cluster" });
  });

  it("is the accessible namespaces, namespace by namespace, where the user set them", async () => {
    frame(["capi-system", "freelens-capi-healthy"], ["freelens-capi-healthy"], { accessible: true });
    hold();
    await settled();

    expect(source("deployments")?.cover).toEqual({
      over: "namespaces",
      namespaces: ["capi-system", "freelens-capi-healthy"],
      after: [],
    });
    expect(source("deployments")?.items).toHaveLength(1);
  });

  it("is the one namespace that the frame knows, as for a user who may not list them", async () => {
    frame(["freelens-capi-healthy"], ["freelens-capi-healthy"]);
    hold();
    await settled();

    expect(source("deployments")).toMatchObject({
      state: "read",
      cover: { over: "namespaces", namespaces: ["freelens-capi-healthy"] },
      items: [],
    });
  });

  it("is none where the frame knows none, the load ending with no failure and nothing read", async () => {
    frame([], []);
    hold();
    await settled();

    expect(source("deployments")).toMatchObject({ state: "read", cover: { over: "namespaces", namespaces: [] } });
  });
});

describe("a change of the namespaces that the frame knows (P3)", () => {
  const deployments = [
    deployment("capi-controller-manager", "capi-system", "cluster-api", "True"),
    deployment("capd-controller-manager", "capd-system", "infrastructure-docker", "True"),
  ];
  const namesRead = () => source("deployments")?.items.map((item) => item.metadata?.name);
  const loadsOf = (store: OwnStore) =>
    store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces);

  it("reads each source in the accessible namespaces that a user sets where none was known, and follows it there", async () => {
    const built = host.builtStores.length;

    frame([], []);
    cluster(deployments);
    hold();
    await settled();
    expect(source("deployments")).toMatchObject({ state: "read", items: [], cover: { namespaces: [] } });

    frame(["capi-system"], ["capi-system"], { accessible: true });
    await settled();

    expect(source("deployments")?.cover).toMatchObject({ over: "namespaces", namespaces: ["capi-system"] });
    expect(source("controllers")?.cover).toMatchObject({ over: "namespaces", namespaces: ["capi-system"] });
    expect(namesRead()).toEqual(["capi-controller-manager"]);
    for (const store of storesSince(built)) {
      expect(loadsOf(store)).toEqual([[], ["capi-system"]]);
      // The cycle before it has ended, its watches with it.
      const signals = store.subscribe.mock.calls.map(
        ([options]) => (options as { abortController: AbortController }).abortController.signal.aborted,
      );

      expect(signals).toEqual([true, false]);
    }
  });

  it("reads each source again in the two namespaces where one was known", async () => {
    frame(["capi-system"], ["capi-system"], { accessible: true });
    cluster(deployments);
    hold();
    await settled();
    expect(namesRead()).toEqual(["capi-controller-manager"]);

    frame(["capi-system", "capd-system"], ["capi-system", "capd-system"], { accessible: true });
    await settled();

    expect(source("deployments")?.cover).toMatchObject({ namespaces: ["capi-system", "capd-system"] });
    expect(namesRead()).toEqual(["capi-controller-manager", "capd-controller-manager"]);
  });

  it("sends nothing where every source was read over the whole cluster, nor where one was refused there, which follows the filter alone", async () => {
    const built = host.builtStores.length;
    const known = ["capi-system", "freelens-capi-healthy", "kube-system"];
    const filter = ["freelens-capi-healthy"];

    cluster(deployments, [], [{ namespace: "", error: refusal() }]);
    hold();
    await settled();

    const [ofDeployments, ofCoreProviders] = storesSince(built);

    expect(source("deployments")?.cover).toMatchObject({ over: "cluster" });
    expect(loadsOf(ofCoreProviders)).toEqual([known, filter]);

    frame([...known, "created"], filter);
    await settled();

    expect(loadsOf(ofDeployments)).toEqual([known]);
    expect(loadsOf(ofCoreProviders)).toEqual([known, filter]);
  });

  it("loads each source once where the host registers the API of the Clusters after the read has started", async () => {
    host.reset();
    frame(["capi-system"], ["capi-system"], { accessible: true });
    cluster(deployments);

    const built = host.builtStores.length;

    hold();
    await settled();
    expect(storesSince(built)).toEqual([]);

    serve(["clusters", "coreProviders"]);
    await settled();

    expect(storesSince(built).map(loadsOf)).toEqual([[["capi-system"]], [["capi-system"]]]);
  });
});

describe("a refusal over the whole cluster", () => {
  beforeEach(() => {
    frame(["capi-system", "freelens-capi-healthy", "kube-system"], ["capi-system", "freelens-capi-healthy"]);
    cluster(
      [deployment("capi-controller-manager", "capi-system", "cluster-api", "False")],
      [{ namespace: "", error: refusal() }],
    );
  });

  it("is followed by one load more, in the namespaces of the filter, with the handler, then by the subscription alone", async () => {
    const built = host.builtStores.length;

    hold();
    await settled();

    const store = deploymentStore(built);
    const [first, second] = store.loadAll.mock.calls.map(
      ([options]) => options as { namespaces: string[]; onLoadFailure: unknown },
    );

    expect(first.namespaces).toEqual(["capi-system", "freelens-capi-healthy", "kube-system"]);
    expect(second.namespaces).toEqual(["capi-system", "freelens-capi-healthy"]);
    expect(typeof second.onLoadFailure).toBe("function");
    expect(store.subscribe.mock.calls).toHaveLength(1);
    expect(store.query).toEqual({ labelSelector: PROVIDER_LABEL });
    expect(source("deployments")).toMatchObject({
      state: "read",
      cover: {
        over: "namespaces",
        namespaces: ["capi-system", "freelens-capi-healthy"],
        after: [{ refused: true }],
      },
    });
    expect(source("deployments")?.items).toHaveLength(1);
  });

  it("leaves the source pending through the load of the namespaces of the filter that follows it, and the read with it (P20)", async () => {
    const built = host.builtStores.length;
    const releaseFirst = host.deferLoadsOf(DEPLOYMENTS);

    hold();
    await settled();
    // The load over the whole cluster ends, refused; the load of the namespaces of the filter waits.
    releaseFirst();

    const releaseSecond = host.deferLoadsOf(DEPLOYMENTS);

    await settled();
    expect(deploymentStore(built).loadAll.mock.calls).toHaveLength(2);
    expect(source("deployments")?.state).toBe("pending");
    expect(source("controllers")?.state).toBe("read");
    expect(providersFirstReadEnded()).toBe(false);
    releaseSecond();
    await settled();

    expect(source("deployments")?.state).toBe("read");
    expect(providersFirstReadEnded()).toBe(true);
  });

  it("is followed by no load more where the filter selects every namespace that the frame knows, and stays refused, with no subscription", async () => {
    frame(["capi-system", "kube-system"], ["capi-system", "kube-system"]);

    const built = host.builtStores.length;

    hold();
    await settled();

    expect(deploymentStore(built).loadAll.mock.calls).toHaveLength(1);
    expect(source("deployments")?.state).toBe("held");
    // The host would start its watch over the whole cluster from the version that any list gives it (H13).
    expect(deploymentStore(built).subscribe.mock.calls).toHaveLength(0);
  });

  it("leaves the store with no subscription after a change of the filter to every namespace, which is refused again", async () => {
    const built = host.builtStores.length;

    hold();
    await settled();

    const store = deploymentStore(built);

    // The load of the namespaces of the filter, which the cluster answered, is followed.
    expect(store.subscribe.mock.calls).toHaveLength(1);

    const { abortController } = store.subscribe.mock.calls[0][0] as { abortController: AbortController };

    // Every namespace selected, which the host reads over the whole cluster in one request, refused again.
    cluster(
      [deployment("capi-controller-manager", "capi-system", "cluster-api", "False")],
      [{ namespace: "", error: refusal() }],
    );
    frame(
      ["capi-system", "freelens-capi-healthy", "kube-system"],
      ["capi-system", "freelens-capi-healthy", "kube-system"],
    );
    await settled();

    expect(store.loadAll.mock.calls.at(-1)?.[0]).toMatchObject({
      namespaces: ["capi-system", "freelens-capi-healthy", "kube-system"],
    });
    expect(source("deployments")).toMatchObject({ state: "held", cover: { over: "cluster" } });
    expect(abortController.signal.aborted).toBe(true);
    expect(store.subscribe.mock.calls).toHaveLength(1);
  });

  it("holds the store back whole when a namespace of the load that follows it is refused, and no other store", async () => {
    cluster(
      [deployment("capi-controller-manager", "capi-system", "cluster-api", "False")],
      [
        { namespace: "", error: refusal() },
        { namespace: "freelens-capi-healthy", error: refusal() },
      ],
    );
    hold();
    await settled();

    expect(source("deployments")).toMatchObject({ state: "held", items: [] });
    expect(source("controllers")?.state).toBe("read");
  });

  it("follows the filter: the namespaces now selected are loaded, and the objects of those that it left given to no view", async () => {
    const built = host.builtStores.length;

    hold();
    await settled();
    expect(source("deployments")?.items).toHaveLength(1);

    frame(["capi-system", "freelens-capi-healthy", "kube-system"], ["freelens-capi-healthy"]);
    await settled();

    const store = deploymentStore(built);

    expect(store.loadAll.mock.calls.at(-1)?.[0]).toMatchObject({ namespaces: ["freelens-capi-healthy"] });
    expect(source("deployments")?.cover).toMatchObject({ namespaces: ["freelens-capi-healthy"] });
    expect(source("deployments")?.items).toEqual([]);
  });
});

// The read takes one watch for each store in each namespace that it reads one by one, beside those of the page and out
// of the same streams that the browser holds open: 25 in all (P3; SPEC-0004, P19).
describe("the share of the read in the watches of the frame", () => {
  const spaces = (count: number) => [
    "capi-system",
    ...Array.from({ length: count - 1 }, (_, index) => `ns-${index + 1}`),
  ];
  const KNOWN = spaces(40);
  const capi = deployment("capi-controller-manager", "capi-system", "cluster-api", "False");
  const operatorStore = (count: number) => {
    const store = storesSince(count).find((each) => each.api.apiBase === APIS.coreProviders.apiBase);

    if (store === undefined) throw new Error("no store of the kind of the operator");
    return store;
  };
  const watchesOf = (store: OwnStore) => store.subscribe.mock.calls.length;

  it("follows a source refused over the whole cluster in the namespaces of the filter that fit beside the others, reads it once past them, and follows it again with a narrower filter", async () => {
    frame(KNOWN, spaces(25));
    cluster([capi], [{ namespace: "", error: refusal() }]);

    const built = host.builtStores.length;

    hold();
    await settled();
    // The kind of the operator, read over the whole cluster, takes one watch of the share.
    expect(watchesOf(operatorStore(built))).toBe(1);
    expect(source("controllers")?.notFollowed).toBe(false);
    expect(watchesOf(deploymentStore(built))).toBe(0);
    expect(source("deployments")).toMatchObject({
      state: "read",
      notFollowed: true,
      readAt: 1_000,
      cover: { over: "namespaces", namespaces: spaces(25), after: [{ refused: true }] },
    });
    expect(source("deployments")?.items).toHaveLength(1);

    frame(KNOWN, spaces(24));
    await settled();
    expect(watchesOf(deploymentStore(built))).toBe(1);
    expect(source("deployments")).toMatchObject({ state: "read", notFollowed: false });
  });

  it("follows the Deployments before the kinds of the operator, as far as the first source that does not fit", async () => {
    frame(KNOWN, spaces(12));
    cluster([capi], [{ namespace: "", error: refusal() }], [{ namespace: "", error: refusal("coreproviders") }]);

    const built = host.builtStores.length;

    hold();
    await settled();
    expect([watchesOf(deploymentStore(built)), watchesOf(operatorStore(built))]).toEqual([1, 1]);
    expect(sources().map((each) => each.notFollowed)).toEqual([false, false]);

    frame(KNOWN, spaces(13));
    await settled();
    expect([watchesOf(deploymentStore(built)), watchesOf(operatorStore(built))]).toEqual([2, 1]);
    expect(sources().map((each) => each.notFollowed)).toEqual([false, true]);

    frame(KNOWN, spaces(26));
    await settled();
    expect([watchesOf(deploymentStore(built)), watchesOf(operatorStore(built))]).toEqual([2, 1]);
    expect(sources().map((each) => each.notFollowed)).toEqual([true, true]);
  });

  it("follows the Deployments first in whatever order the refusals over the whole cluster come, and never opens more watches than it", async () => {
    frame(KNOWN, spaces(13));

    // The refusal of the Deployments comes while the kind of the operator, refused before them, reads the namespaces of
    // the filter, and that read ends so many turns after it: before, between and after their two loads.
    for (let turns = 0; turns < 10; turns++) {
      cluster([capi], [{ namespace: "", error: refusal() }], [{ namespace: "", error: refusal("coreproviders") }]);

      const built = host.builtStores.length;
      const answerDeployments = host.deferLoadsOf(DEPLOYMENTS);
      const refuseOperator = host.deferLoadsOf(APIS.coreProviders.apiBase);
      const release = hold();

      await settled();
      refuseOperator();

      const answerOperator = host.deferLoadsOf(APIS.coreProviders.apiBase);

      await settled();
      expect(operatorStore(built).loadAll.mock.calls).toHaveLength(2);
      answerDeployments();
      for (let turn = 0; turn < turns; turn++) await Promise.resolve();
      answerOperator();
      await settled();
      await settled();
      expect([watchesOf(deploymentStore(built)), watchesOf(operatorStore(built))], `${turns} turns`).toEqual([1, 0]);
      expect(sources().map((each) => each.notFollowed)).toEqual([false, true]);
      release();
      await settled();
    }
  });

  it("follows the first of the kinds of the operator while the Deployments are not answered, where all of them fit", async () => {
    frame(KNOWN, spaces(12));
    cluster([capi], [], [{ namespace: "", error: refusal("coreproviders") }]);

    const built = host.builtStores.length;
    const answerDeployments = host.deferLoadsOf(DEPLOYMENTS);

    hold();
    await settled();
    expect([watchesOf(deploymentStore(built)), watchesOf(operatorStore(built))]).toEqual([0, 1]);
    answerDeployments();
    await settled();
    expect(sources().map((each) => each.notFollowed)).toEqual([false, false]);
  });

  it("takes nothing from a source that is followed for one read anew alone, though it comes first", async () => {
    frame(KNOWN, spaces(13));
    cluster([capi], [{ namespace: "", error: failure() }], [{ namespace: "", error: refusal("coreproviders") }]);

    const built = host.builtStores.length;

    hold();
    await settled();
    // The Deployments, which failed over the whole cluster, take one watch at most, and the kind of the operator 13.
    expect(sources().map((each) => [each.state, each.notFollowed])).toEqual([
      ["held", false],
      ["read", false],
    ]);
    host.cluster.get(DEPLOYMENTS)?.failures.push({ namespace: "", error: refusal() });
    hold();
    await settled();
    expect(watchesOf(operatorStore(built))).toBe(1);
    expect(sources().map((each) => [each.state, each.notFollowed])).toEqual([
      ["read", true],
      ["read", false],
    ]);
  });

  it("holds for the accessible namespaces that a user set, which are read one by one whatever the filter", async () => {
    frame(spaces(13), ["capi-system"], { accessible: true });
    cluster([capi]);

    const built = host.builtStores.length;

    hold();
    await settled();
    expect([watchesOf(deploymentStore(built)), watchesOf(operatorStore(built))]).toEqual([1, 0]);
    expect(sources().map((each) => each.notFollowed)).toEqual([false, true]);
  });

  it("reads a source past it anew in the namespaces of the filter alone, as a view takes the read, what was read standing until the new read ends", async () => {
    frame(KNOWN, spaces(26));
    cluster([capi], [{ namespace: "", error: refusal() }]);

    const built = host.builtStores.length;

    hold();
    await settled();

    const store = deploymentStore(built);
    const asked = () => store.loadAll.mock.calls.map(([opts]) => (opts as { namespaces: string[] }).namespaces.length);
    const release = host.deferLoadsOf(DEPLOYMENTS);

    expect(asked()).toEqual([40, 26]);
    hold();
    await settled();
    // Not over the whole cluster, whose refusal would empty the store.
    expect(asked()).toEqual([40, 26, 26]);
    expect(source("deployments")).toMatchObject({ state: "read", notFollowed: true });
    expect(source("deployments")?.items).toHaveLength(1);
    release();
    await settled();
    expect(source("deployments")).toMatchObject({ state: "read", notFollowed: true });
    // The kind of the operator, which is followed, is not read anew.
    expect(operatorStore(built).loadAll.mock.calls).toHaveLength(1);
  });

  it("gives back what the inventory took of it as the overview lets it go", async () => {
    host.registerApi(INVENTORY_API, new FakeStore(INVENTORY_API));
    frame(KNOWN, spaces(8));
    cluster([capi], [{ namespace: "", error: refusal() }], [{ namespace: "", error: refusal("coreproviders") }]);
    host.cluster.set(INVENTORY_API.apiBase, {
      items: [],
      failures: [{ namespace: "", error: refusal("providers") }],
    });

    const release = hold({ inventory: true });

    hold();
    await settled();
    expect([...sources(), providersObjects().inventory].map((each) => each?.notFollowed)).toEqual([
      false,
      false,
      false,
    ]);
    release();
    await settled();
    frame(KNOWN, spaces(12));
    await settled();
    expect(sources().map((each) => each.notFollowed)).toEqual([false, false]);
  });
});

describe("a change of the filter while the load of the namespaces of the filter runs", () => {
  it("ends that load, and reads the namespaces now selected", async () => {
    frame(["capi-system", "freelens-capi-healthy", "kube-system"], ["capi-system", "freelens-capi-healthy"]);
    cluster(
      [deployment("capi-controller-manager", "capi-system", "cluster-api", "False")],
      [{ namespace: "", error: refusal() }],
    );

    const built = host.builtStores.length;
    const releaseFirst = host.deferLoadsOf(DEPLOYMENTS);

    hold();
    await settled();
    // The load over the whole cluster ends, refused; the load of the namespaces of the filter waits.
    releaseFirst();

    const releaseSecond = host.deferLoadsOf(DEPLOYMENTS);

    await settled();
    expect(deploymentStore(built).loadAll.mock.calls.at(-1)?.[0]).toMatchObject({
      namespaces: ["capi-system", "freelens-capi-healthy"],
    });
    frame(["capi-system", "freelens-capi-healthy", "kube-system"], ["freelens-capi-healthy"]);
    await settled();
    releaseSecond();
    await settled();

    expect(deploymentStore(built).loadAll.mock.calls.at(-1)?.[0]).toMatchObject({
      namespaces: ["freelens-capi-healthy"],
    });
    expect(source("deployments")).toMatchObject({
      state: "read",
      cover: { over: "namespaces", namespaces: ["freelens-capi-healthy"] },
      items: [],
    });
  });
});

describe("a source read anew", () => {
  it("is one held back, or not followed, when a view takes the read anew, and no other source with it", async () => {
    cluster([], [{ namespace: "", error: failure() }]);

    const built = host.builtStores.length;

    hold();
    await settled();
    expect(source("deployments")?.state).toBe("held");

    const operator = storesSince(built).find((store) => store.api.apiBase === APIS.coreProviders.apiBase);
    const operatorLoads = operator?.loadAll.mock.calls.length;

    hold();
    await settled();

    expect(deploymentStore(built).loadAll.mock.calls).toHaveLength(2);
    expect(operator?.loadAll.mock.calls.length).toBe(operatorLoads);
    expect(source("deployments")?.state).toBe("read");
  });

  it("is read once for the two runs of the effect of a view in `React.StrictMode`, a take, a release and a take in one task", async () => {
    cluster([], [{ namespace: "", error: failure() }]);

    const built = host.builtStores.length;

    hold();
    await settled();
    expect(source("deployments")?.state).toBe("held");

    // The first run takes the read and reads the source anew, its cleanup lets the read go, and the second run takes it
    // again in the same task, while that release is pending: it cancels it and reads nothing anew.
    const firstRun = hold();

    firstRun();
    hold();
    await settled();

    expect(deploymentStore(built).loadAll.mock.calls).toHaveLength(2);
    expect(source("deployments")?.state).toBe("read");
  });
});

describe("the refresh of the tree", () => {
  it("reads a source held back again, and no other, what was read standing until the new read ends", async () => {
    cluster([], [{ namespace: "", error: failure() }]);

    const built = host.builtStores.length;

    hold();
    await settled();

    const operator = storesSince(built).find((store) => store.api.apiBase === APIS.coreProviders.apiBase);
    const operatorLoads = operator?.loadAll.mock.calls.length;
    const release = host.deferLoadsOf(DEPLOYMENTS);

    readProvidersAnew();
    await settled();
    // The new read runs: the source stays as it was read, held back.
    expect(source("deployments")?.state).toBe("held");
    release();
    await settled();

    expect(deploymentStore(built).loadAll.mock.calls).toHaveLength(2);
    expect(operator?.loadAll.mock.calls.length).toBe(operatorLoads);
    expect(source("deployments")?.state).toBe("read");
  });

  it("reads nothing while no view holds the read", () => {
    expect(heldProvidersRead()).toBeUndefined();
    expect(() => readProvidersAnew()).not.toThrow();
  });
});

// The `Provider` objects of `clusterctl` that the inventory finds on the cluster, and the failures of their next loads.
function inventory(items: readonly object[], failures: readonly { namespace: string; error: unknown }[] = []) {
  host.cluster.set(INVENTORY_API.apiBase, { items: [...items], failures: [...failures] });
}

// An entry of the inventory, as `clusterctl` writes it: its fields beside its metadata, and no status (SPEC-0006, C2).
function entry(name: string, namespace: string, providerName: string, type: string, version: string) {
  return {
    apiVersion: "clusterctl.cluster.x-k8s.io/v1alpha3",
    kind: "Provider",
    metadata: {
      name,
      namespace,
      uid: `uid-${namespace}-${name}`,
      resourceVersion: "1",
      selfLink: `${INVENTORY_API.apiBase.replace("/providers", "")}/namespaces/${namespace}/providers/${name}`,
    },
    providerName,
    type,
    version,
  };
}

function inventoryStores(count: number): OwnStore[] {
  return storesSince(count).filter((store) => store.api.apiBase === INVENTORY_API.apiBase);
}

describe("the inventory of clusterctl (P3, P20)", () => {
  beforeEach(() => {
    host.registerApi(INVENTORY_API, new FakeStore(INVENTORY_API));
    inventory([entry("cluster-api", "capi-system", "cluster-api", "CoreProvider", "v1.14.4")]);
  });

  it("has no store while no holder needs it, the overview and the page of the providers alone needing it", async () => {
    const built = host.builtStores.length;

    hold();
    await settled();

    expect(inventoryStores(built)).toEqual([]);
    expect(providersObjects().inventory).toBeUndefined();
  });

  it("is read, as the first holder that needs it takes the read, through a store of its own with no selector, apart from the sources of the controllers", async () => {
    const built = host.builtStores.length;

    hold({ inventory: true });
    await settled();

    const [store] = inventoryStores(built);

    expect(inventoryStores(built)).toHaveLength(1);
    expect(store.query?.labelSelector).toBeUndefined();
    expect(store.loadAll.mock.calls).toHaveLength(1);
    expect(typeof (store.loadAll.mock.calls[0][0] as { onLoadFailure: unknown }).onLoadFailure).toBe("function");
    expect(store.subscribe.mock.calls).toHaveLength(1);
    expect(host.registerStore).not.toHaveBeenCalled();
    expect(providersObjects().inventory).toMatchObject({
      feeds: "inventory",
      state: "read",
      cover: { over: "cluster" },
    });
    expect(
      providersObjects().inventory?.items.map((item) => [item.metadata?.name, (item as { version?: string }).version]),
    ).toEqual([["cluster-api", "v1.14.4"]]);
    expect(sources().map((each) => each.feeds)).toEqual(["deployments", "controllers"]);
  });

  it("starts as a holder that needs it takes a read that another view holds", async () => {
    hold();
    await settled();

    const built = host.builtStores.length;

    hold({ inventory: true });
    await settled();

    expect(inventoryStores(built)).toHaveLength(1);
    expect(providersObjects().inventory?.state).toBe("read");
  });

  it("stops alone, by the microtask of the release, as the last holder that needs it lets it go, the other sources still followed", async () => {
    hold();

    const release = hold({ inventory: true });

    await settled();

    const built = host.builtStores.length - 3;
    const [store] = inventoryStores(built);
    const watch = (store.subscribe.mock.calls[0][0] as { abortController: AbortController }).abortController;
    const deployments = deploymentStore(built);
    const watchOfDeployments = (deployments.subscribe.mock.calls[0][0] as { abortController: AbortController })
      .abortController;

    release();
    expect(watch.signal.aborted).toBe(false);
    await Promise.resolve();
    expect(watch.signal.aborted).toBe(true);
    expect(providersObjects().inventory).toBeUndefined();
    expect(watchOfDeployments.signal.aborted).toBe(false);
    expect(deployments.loadAll.mock.calls).toHaveLength(1);
  });

  it("is kept, and not read anew, while one of two holders that need it, the overview and the page of the providers, still holds it, and stops as the second lets it go (SPEC-0016, P13)", async () => {
    const built = host.builtStores.length;
    const releaseOverview = hold({ inventory: true });

    await settled();

    const releasePage = hold({ inventory: true });

    await settled();

    const [store] = inventoryStores(built);
    const watch = (store.subscribe.mock.calls[0][0] as { abortController: AbortController }).abortController;

    releaseOverview();
    await settled();
    expect(watch.signal.aborted).toBe(false);
    expect(providersObjects().inventory).toMatchObject({ state: "read", items: [{}] });
    expect(inventoryStores(built)).toHaveLength(1);
    expect(store.loadAll.mock.calls).toHaveLength(1);
    expect(store.subscribe.mock.calls).toHaveLength(1);

    releasePage();
    await settled();
    expect(watch.signal.aborted).toBe(true);
    expect(providersObjects().inventory).toBeUndefined();
  });

  it("keeps one store when a holder that needs it takes the read again before that microtask, as at the second run of an effect", async () => {
    const built = host.builtStores.length;
    const release = hold({ inventory: true });

    await settled();
    release();
    hold({ inventory: true });
    await settled();

    expect(inventoryStores(built)).toHaveLength(1);
    expect(inventoryStores(built)[0].loadAll.mock.calls).toHaveLength(1);
    expect(providersObjects().inventory?.state).toBe("read");
  });

  it("has no store, and no refusal, where the cluster does not serve the kind", async () => {
    host.reset();
    serve(["clusters", "coreProviders"]);
    frame(["capi-system", "freelens-capi-healthy", "kube-system"], ["freelens-capi-healthy"]);
    cluster([deployment("capi-controller-manager", "capi-system", "cluster-api", "True")]);

    const built = host.builtStores.length;

    hold({ inventory: true });
    await settled();

    expect(inventoryStores(built)).toEqual([]);
    expect(providersObjects().inventory).toBeUndefined();
    expect(providersFirstReadEnded()).toBe(true);
  });

  it("is never waited for by the views that wait for the controllers", async () => {
    host.loadGates.set(INVENTORY_API.apiBase, new Promise(() => undefined));
    hold({ inventory: true });
    await settled();

    expect(providersObjects().inventory?.state).toBe("pending");
    expect(providersFirstReadEnded()).toBe(true);
  });

  it("refused over the whole cluster, loads the namespaces of the filter, as every source of the read does, the controllers still read over the whole cluster", async () => {
    inventory([], [{ namespace: "", error: refusal("providers.clusterctl.cluster.x-k8s.io is forbidden") }]);

    const built = host.builtStores.length;

    hold({ inventory: true });
    await settled();

    const [store] = inventoryStores(built);

    expect(store.loadAll.mock.calls.map((call) => (call[0] as { namespaces: string[] }).namespaces)).toEqual([
      ["capi-system", "freelens-capi-healthy", "kube-system"],
      ["freelens-capi-healthy"],
    ]);
    expect(providersObjects().inventory).toMatchObject({
      state: "read",
      cover: { over: "namespaces", namespaces: ["freelens-capi-healthy"] },
    });
    expect(sources().every((each) => each.state === "read" && each.cover?.over === "cluster")).toBe(true);
  });

  it("refused where no second load follows, is held back alone, and gives no line of the details, which no view but the overview says", async () => {
    frame(["capi-system", "kube-system"], ["capi-system", "kube-system"]);
    cluster([deployment("capi-controller-manager", "capi-system", "cluster-api", "True")]);
    inventory([], [{ namespace: "", error: refusal("providers.clusterctl.cluster.x-k8s.io is forbidden") }]);

    hold({ inventory: true });
    await settled();

    expect(providersObjects().inventory).toMatchObject({ state: "held", items: [] });
    expect(providersObjects().inventory?.failures.map((failure) => failure.refused)).toEqual([true]);
    expect(sources().map((each) => each.state)).toEqual(["read", "read"]);
    expect(providersLines(providersObjects())).toEqual([]);
  });

  it("held back, is not read anew while no holder needs it, for the page of the Clusters that takes the read in the task in which the overview lets it go", async () => {
    frame(["capi-system", "kube-system"], ["capi-system", "kube-system"]);
    cluster([deployment("capi-controller-manager", "capi-system", "cluster-api", "True")]);
    inventory([], [{ namespace: "", error: refusal("providers.clusterctl.cluster.x-k8s.io is forbidden") }]);

    const built = host.builtStores.length;
    const release = hold({ inventory: true });

    await settled();

    const [store] = inventoryStores(built);

    expect(providersObjects().inventory?.state).toBe("held");
    expect(store.loadAll.mock.calls).toHaveLength(1);

    release();
    hold();
    await settled();

    expect(store.loadAll.mock.calls).toHaveLength(1);
    expect(providersObjects().inventory).toBeUndefined();
  });
});

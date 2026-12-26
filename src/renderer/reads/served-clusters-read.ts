/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Clusters and the Machines of the page of the providers (SPEC-0016, P13, "The reads"), for the Clusters that each
// provider serves: one `ProviderObjectStore` for each, built with the API that the host registered for the kind and never
// registered itself, so that the stores of the host stay its own. They load the namespaces that the filter selects,
// follow them and stop as the stores of a view of one Cluster do (SPEC-0004, P31), and load them again at each change of
// the filter, through the reads of a page (`PageReads`), which keeps their watches within the budget of a page
// (SPEC-0004, P19) and tells each outcome in the state that the words of P11 read.

import { Renderer } from "@freelensapp/extensions";
import { reaction } from "mobx";
import { isLoaded, NO_READS } from "../../common/views/read-state";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { Machine } from "../api/machine/machine-v1beta2";
import { frameContextOf } from "./frame-context";
import { PageReads, storeKey } from "./page-reads";
import { ProviderObjectStore } from "./provider-object-store";

import type { KubeObjectData } from "../../common/status/index";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { FrameContext } from "./frame-context";
import type { PageStore } from "./page-stores";
import type { StoreAdapter } from "./store-adapter";

// A kind that the page reads: the key of its store, none while the host registered no API of it, and the objects of the
// namespaces that it loaded.
export interface ServedKind extends KindDescriptor {
  readonly key: string | undefined;
  readonly items: readonly KubeObjectData[];
}

type HostApi = PageStore["api"];

const CLUSTERS: KindDescriptor = {
  kind: Cluster.kind,
  noun: "Clusters",
  resource: Cluster.crd.plural,
  group: "cluster.x-k8s.io",
  feeds: "provider-clusters",
};

const MACHINES: KindDescriptor = {
  kind: Machine.kind,
  noun: "Machines",
  resource: Machine.crd.plural,
  group: "cluster.x-k8s.io",
  feeds: "provider-machines",
};

// What the reads follow: the APIs of the stores to read, the Clusters first, and the namespaces that the filter selects.
interface Needed {
  readonly apis: readonly HostApi[];
  readonly namespaces: readonly string[];
}

// The API that the host registered for a kind, from its registry, as the read of the providers takes those of its kinds:
// a render or a reaction that reads it follows the registry. Undefined for a kind that the cluster does not serve.
function apiOf({ kind, crd }: typeof Cluster | typeof Machine): HostApi | undefined {
  return Renderer.K8sApi.apiManager.getApiByKind(kind, crd.apiVersions[0]) as unknown as HostApi | undefined;
}

function sameList<T>(one: readonly T[], other: readonly T[]): boolean {
  return one.length === other.length && one.every((each, index) => each === other[index]);
}

export class ServedClustersRead {
  readonly #context: FrameContext;
  readonly #reads: PageReads;
  // The store of each API that the host registered, built once: a render asks for it before the effect of the page loads
  // it, as the pages ask for the adapters of their stores.
  readonly #stores = new WeakMap<HostApi, PageStore>();

  constructor(api: ClusterApi, now: () => number = Date.now) {
    this.#context = frameContextOf(api);
    // The page counts its own rows, which are no object of these stores.
    this.#reads = new PageReads(this.#context, () => 0, now);
  }

  // The state of the reads; one that never started where the cluster serves no Cluster at `v1beta2`, the kind that the
  // Machines are read for.
  get state(): ReadsState {
    return this.#clusterApi() === undefined ? NO_READS : this.#reads.state;
  }

  #clusterApi(): HostApi | undefined {
    return apiOf(Cluster);
  }

  #machineApi(): HostApi | undefined {
    return this.#clusterApi() === undefined ? undefined : apiOf(Machine);
  }

  // The store of the extension's own class for an API of the host, never registered (SPEC-0004, P31).
  #storeOf(api: HostApi): PageStore {
    let store = this.#stores.get(api);

    if (store === undefined) {
      store = new ProviderObjectStore(
        api as unknown as ConstructorParameters<typeof Renderer.K8sApi.KubeObjectStore>[0],
      ) as unknown as PageStore;
      this.#stores.set(api, store);
    }
    return store;
  }

  // A kind with its key and its objects: those of the namespaces that this mount has loaded and the filter still
  // selects, since a store keeps those of the namespaces that it loaded before.
  #kindOf(descriptor: KindDescriptor, api: HostApi | undefined): ServedKind {
    if (api === undefined) return { ...descriptor, key: undefined, items: [] };

    const store = this.#storeOf(api);
    const key = storeKey(store);
    const { state } = this.#reads;

    return {
      ...descriptor,
      key,
      items: store.items.filter((item) => isLoaded(state, key, item.getNs() ?? "")) as unknown as KubeObjectData[],
    };
  }

  clusters(): ServedKind {
    return this.#kindOf(CLUSTERS, this.#clusterApi());
  }

  machines(): ServedKind {
    return this.#kindOf(MACHINES, this.#machineApi());
  }

  // Loads the namespaces of a store and follows them, until the signal of the cycle ends both.
  #cycle(adapter: StoreAdapter, namespaces: readonly string[]): AbortController {
    const cycle = new AbortController();
    const { signal } = cycle;

    void adapter
      .loadAll({ namespaces: [...namespaces], reqInit: { signal }, onLoadFailure: () => undefined })
      .then(() => {
        if (signal.aborted) return;

        const unsubscribe = adapter.subscribe({ onLoadFailure: () => undefined, abortController: cycle });

        signal.addEventListener("abort", unsubscribe, { once: true });
      });
    return cycle;
  }

  // The reads, for an effect of the page, which ends them on its cleanup and may start them again. A change of the filter
  // ends the loads and the watches of every store and reads the namespaces now selected; an API that the host registers,
  // or replaces, starts or replaces its store alone.
  start(): () => void {
    // The filter is followed first, so that a load starts under the namespaces that it reads.
    const stopFilter = this.#reads.followFilter();
    let running = new Map<PageStore, AbortController>();
    const stopReads = reaction(
      (): Needed => ({
        apis: [this.#clusterApi(), this.#machineApi()].filter((api) => api !== undefined),
        namespaces: [...this.#context.contextNamespaces],
      }),
      ({ apis, namespaces }, before) => {
        const stores = apis.map((api) => this.#storeOf(api));
        const kept = before !== undefined && sameList(before.namespaces, namespaces);

        for (const [store, cycle] of running) if (!kept || !stores.includes(store)) cycle.abort();

        // Every store is among those of the page before the first of them loads, since the budget counts them all.
        const adapters = stores.map((store) => this.#reads.adapterOf(store));

        this.#reads.retain(stores.map(storeKey));
        running = new Map(
          stores.map((store, index) => {
            const cycle = kept ? running.get(store) : undefined;

            return [store, cycle ?? this.#cycle(adapters[index], namespaces)];
          }),
        );
      },
      {
        fireImmediately: true,
        equals: (one, other) => sameList(one.apis, other.apis) && sameList(one.namespaces, other.namespaces),
      },
    );

    return () => {
      stopReads();
      stopFilter();
      for (const cycle of running.values()) cycle.abort();
      running = new Map();
    };
  }
}

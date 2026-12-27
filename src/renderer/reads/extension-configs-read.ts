/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The reads of the panel of an ExtensionConfig in the details of the host (SPEC-0015, "What the views read"), when no
// page that reads the two kinds is mounted: the ExtensionConfigs over the whole cluster and the ClusterClasses of the
// namespaces that the filter selects, each through a `ProviderObjectStore` built with the API that the host registered
// for the kind and never registered itself, so that the stores of the host stay its own (SPEC-0004, P31). They load,
// follow and stop as those of the Clusters that each provider serves do (`served-clusters-read.ts`), through the reads of
// a page (`PageReads`), but for a change of the filter, which reads the ClusterClasses again alone: an ExtensionConfig has
// no namespace.

import { Renderer } from "@freelensapp/extensions";
import { reaction } from "mobx";
import { isLoaded, NO_READS } from "../../common/views/read-state";
import { ClusterClass } from "../api/cluster-class/cluster-class-v1beta2";
import { ExtensionConfig } from "../api/extension-config/extension-config-v1beta2";
import { PageReads, storeKey } from "./page-reads";
import { EXTENSION_CLASSES, EXTENSION_CONFIGS } from "./page-stores";
import { ProviderObjectStore } from "./provider-object-store";

import type { KubeObjectData } from "../../common/status/index";
import type { KindObjects } from "../../common/views/context";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { ExtensionConfigApi } from "../api/extension-config/extension-config-v1beta2";
import type { FrameContext } from "./frame-context";
import type { PageStore } from "./page-stores";
import type { StoreAdapter } from "./store-adapter";

type HostApi = PageStore["api"];

// What the reads follow: the APIs of the stores to read, the ExtensionConfigs first, and the namespaces that the filter
// selects.
interface Needed {
  readonly apis: readonly HostApi[];
  readonly namespaces: readonly string[];
}

// The API that the host registered for a kind, from its registry: a render or a reaction that reads it follows the
// registry. Undefined for a kind that the cluster does not serve.
function apiOf({ kind, crd }: typeof ExtensionConfig | typeof ClusterClass): HostApi | undefined {
  return Renderer.K8sApi.apiManager.getApiByKind(kind, crd.apiVersions[0]) as unknown as HostApi | undefined;
}

function sameList<T>(one: readonly T[], other: readonly T[]): boolean {
  return one.length === other.length && one.every((each, index) => each === other[index]);
}

export class ExtensionConfigsRead {
  readonly #context: FrameContext;
  readonly #reads: PageReads;
  // The store of each API that the host registered, built once.
  readonly #stores = new WeakMap<HostApi, PageStore>();

  constructor(api: ExtensionConfigApi, now: () => number = Date.now) {
    this.#context = (this.#storeOf(api as unknown as HostApi) as unknown as { readonly context: FrameContext }).context;
    // The panel counts no row.
    this.#reads = new PageReads(this.#context, () => 0, now);
  }

  // The state of the reads; one that never started where the cluster serves no ExtensionConfig at `v1beta2`, the kind that
  // the ClusterClasses are read for.
  get state(): ReadsState {
    return this.#extensionApi() === undefined ? NO_READS : this.#reads.state;
  }

  #extensionApi(): HostApi | undefined {
    return apiOf(ExtensionConfig);
  }

  #classApi(): HostApi | undefined {
    return this.#extensionApi() === undefined ? undefined : apiOf(ClusterClass);
  }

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

  // The objects of a kind that this read has loaded, those of the namespaces that the filter still selects for one that
  // has a namespace, since a store keeps those of the namespaces that it loaded before.
  #objectsOf(api: HostApi | undefined): KindObjects {
    if (api === undefined) return { key: undefined, items: [] };

    const store = this.#storeOf(api);
    const key = storeKey(store);
    const { state } = this.#reads;

    return {
      key,
      items: store.items.filter((item) => isLoaded(state, key, item.getNs() ?? "")) as unknown as KubeObjectData[],
    };
  }

  extensionConfigs(): KindObjects {
    return this.#objectsOf(this.#extensionApi());
  }

  extensionClasses(): KindObjects {
    return this.#objectsOf(this.#classApi());
  }

  // The kinds that it reads, for what the view says of a read that failed.
  kinds(): readonly (KindDescriptor & { readonly key: string })[] {
    return [
      { descriptor: EXTENSION_CONFIGS, api: this.#extensionApi() },
      { descriptor: EXTENSION_CLASSES, api: this.#classApi() },
    ].flatMap(({ descriptor, api }) =>
      api === undefined ? [] : [{ ...descriptor, key: storeKey(this.#storeOf(api)) }],
    );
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

  // The reads, for an effect of the view, which ends them on its cleanup and may start them again. A change of the filter
  // ends and starts those of a kind that has a namespace alone; an API that the host registers, or replaces, starts or
  // replaces its store alone.
  start(): () => void {
    // The filter is followed first, so that a load starts under the namespaces that it reads.
    const stopFilter = this.#reads.followFilter();
    let running = new Map<PageStore, AbortController>();
    const stopReads = reaction(
      (): Needed => ({
        apis: [this.#extensionApi(), this.#classApi()].filter((api) => api !== undefined),
        namespaces: [...this.#context.contextNamespaces],
      }),
      ({ apis, namespaces }, before) => {
        const stores = apis.map((api) => this.#storeOf(api));
        const sameFilter = before !== undefined && sameList(before.namespaces, namespaces);
        const kept = (store: PageStore) => stores.includes(store) && (sameFilter || !store.api.isNamespaced);

        for (const [store, cycle] of running) if (!kept(store)) cycle.abort();

        // Every store is among those of the read before the first of them loads, since the budget counts them all.
        const adapters = stores.map((store) => this.#reads.adapterOf(store));

        this.#reads.retain(stores.map(storeKey));
        running = new Map(
          stores.map((store, index) => {
            const cycle = kept(store) ? running.get(store) : undefined;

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

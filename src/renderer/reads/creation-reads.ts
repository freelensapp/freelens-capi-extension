/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The reads of the form that creates a Cluster (SPEC-0024, "The modules"; P14): the ClusterClasses and the Clusters of
// every namespace that the host knows, and the ClusterResourceSets of the namespace of the form, through stores of its
// own, never registered with the host, which start as the form opens and end as it closes.
//
// The ClusterClasses and the Clusters are one list and one watch each, over the whole cluster. Where that list fails, or
// the host reads no whole cluster, as with accessible namespaces, each namespace has a store of its own, so that a
// failure is of the namespace that it names and no word of the cluster is read to know which. The store of the host
// keeps in `loadErrors` the failure of a load, and that of a refresh until one works, so what is there after the load
// says what could not be read.
//
// The form opens over a page, which may hold 200 of the 256 streams that the browser gives the frame, beside the 25 of
// the read of the providers (SPEC-0004, P19): so of a kind that is read namespace by namespace the first ten are
// followed, and the others are read once. The Clusters of the namespace of the form are followed always, by a store more
// where nothing else follows them, since the new Cluster arrives there.

import { Renderer } from "@freelensapp/extensions";
import { observable, reaction, runInAction } from "mobx";
import { metadataOf, nameOf, namespaceOf } from "../../common/views/objects";
import { WHOLE_CLUSTER } from "../../common/views/read-state";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { ClusterClass } from "../api/cluster-class/cluster-class-v1beta2";
import { ClusterResourceSet } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import { ProviderObjectStore } from "./provider-object-store";

import type { KubeObjectData } from "../../common/status/index";
import type { CreationRead } from "../../common/views/cluster-creation";
import type { FrameContext } from "./frame-context";
import type { PageStore } from "./page-stores";

type HostApi = PageStore["api"];
type Model = typeof Cluster | typeof ClusterClass | typeof ClusterResourceSet;

/** How many namespaces of a kind are followed, when each has a watch of its own. */
const FOLLOWED_NAMESPACES = 10;

const NOT_READ_YET: CreationRead = { items: [], isLoading: true, unread: [] };
const NOTHING: CreationRead = { items: [], isLoading: false, unread: [] };

// The API that the host registered for a kind, from its registry: a reaction that reads it follows the registry.
// Undefined for a kind that the cluster does not serve.
function apiOf({ kind, crd }: Model): HostApi | undefined {
  return Renderer.K8sApi.apiManager.getApiByKind(kind, crd.apiVersions[0]) as unknown as HostApi | undefined;
}

/** What one read is made for: an API of the host, in one namespace or in every one. */
interface Place {
  readonly api: HostApi;
  readonly namespace?: string;
}

function isSamePlace(one: Place | undefined, other: Place | undefined): boolean {
  return one?.api === other?.api && one?.namespace === other?.namespace;
}

/** One store of the extension's own class, never registered, with one load and at most one watch of it. */
class OwnStore {
  readonly #store: PageStore;
  readonly #hasEnded = observable.box(false);

  constructor(api: HostApi) {
    this.#store = new ProviderObjectStore(
      api as unknown as ConstructorParameters<typeof Renderer.K8sApi.KubeObjectStore>[0],
    ) as unknown as PageStore;
  }

  get context(): FrameContext {
    return (this.#store as unknown as { readonly context: FrameContext }).context;
  }

  get items(): readonly KubeObjectData[] {
    return [...this.#store.items] as unknown as KubeObjectData[];
  }

  get isLoading(): boolean {
    return !this.#hasEnded.get();
  }

  /** The load failed, or a refresh did and none has worked since. */
  get isFailing(): boolean {
    return this.#hasEnded.get() && this.#store.loadErrors.length > 0;
  }

  /** Loads the namespaces; false when the load failed or was aborted. */
  async load(namespaces: readonly string[], signal: AbortSignal): Promise<boolean> {
    let hasFailed = false;

    await this.#store.loadAll({
      namespaces: [...namespaces],
      reqInit: { signal },
      onLoadFailure: () => {
        hasFailed = true;
      },
    });
    if (signal.aborted) return false;
    runInAction(() => this.#hasEnded.set(true));
    return !hasFailed;
  }

  /** Follows what the load read, until the controller of the read ends it. */
  follow(abortController: AbortController): void {
    this.#store.subscribe({ onLoadFailure: () => undefined, abortController });
  }
}

/** A store with the namespace that it reads, `WHOLE_CLUSTER` for every one. */
interface PlacedStore {
  readonly namespace: string;
  readonly store: OwnStore;
  readonly isFollowed: boolean;
}

/** A kind in every namespace, or in the one of its place, from its start to its end. */
class KindRead {
  readonly namespace: string | undefined;
  readonly #controller = new AbortController();
  /** Undefined until it is known how the kind is read. */
  readonly #stores = observable.box<readonly PlacedStore[] | undefined>(undefined, { deep: false });

  constructor(place: Place) {
    this.namespace = place.namespace;
    void this.#read(place);
  }

  end(): void {
    this.#controller.abort();
  }

  /** Whether a change of a namespace arrives; undefined until it is known. */
  follows(namespace: string): boolean | undefined {
    return this.#stores
      .get()
      ?.some((each) => each.isFollowed && (each.namespace === namespace || each.namespace === WHOLE_CLUSTER));
  }

  get read(): CreationRead {
    const stores = this.#stores.get();

    if (stores === undefined) return NOT_READ_YET;
    return {
      items: stores.flatMap(({ store }) => (store.isLoading ? [] : store.items)),
      isLoading: stores.some(({ store }) => store.isLoading),
      unread:
        // The host knows no namespace, and the whole cluster could not be read.
        stores.length === 0
          ? [WHOLE_CLUSTER]
          : stores.filter(({ store }) => store.isFailing).map(({ namespace }) => namespace),
    };
  }

  #settle(stores: readonly PlacedStore[]): void {
    runInAction(() => this.#stores.set(stores));
  }

  async #read({ api, namespace }: Place): Promise<void> {
    const { signal } = this.#controller;
    const whole = new OwnStore(api);
    const { context } = whole;
    // Those of the store of the namespaces of the host, or the accessible ones, or those that the cluster resolved.
    const namespaces = namespace === undefined ? [...context.allNamespaces] : [namespace];

    if (namespace === undefined && context.isLoadingAll(namespaces)) {
      const isRead = await whole.load(namespaces, signal);

      if (signal.aborted) return;
      if (isRead) {
        // The host follows such a load where it may watch the whole cluster alone.
        this.#settle([{ namespace: WHOLE_CLUSTER, store: whole, isFollowed: context.isGlobalWatchEnabled() }]);
        if (context.isGlobalWatchEnabled()) whole.follow(this.#controller);
        return;
      }
    }

    const stores = namespaces.map((each, index) => ({
      namespace: each,
      store: new OwnStore(api),
      isFollowed: index < FOLLOWED_NAMESPACES,
    }));

    this.#settle(stores);
    await Promise.all(
      stores.map(async ({ namespace: each, store, isFollowed }) => {
        const isRead = await store.load([each], signal);

        // The host watches nothing that it did not list.
        if (isRead && isFollowed) store.follow(this.#controller);
      }),
    );
  }
}

/** The reads of one opening of the form. */
class Opening {
  readonly #classes = observable.box<KindRead | undefined>(undefined, { deep: false });
  readonly #clusters = observable.box<KindRead | undefined>(undefined, { deep: false });
  /** The Clusters of the namespace of the form, where the read of all of them does not follow it. */
  readonly #near = observable.box<KindRead | undefined>(undefined, { deep: false });
  readonly #sets = observable.box<KindRead | undefined>(undefined, { deep: false });
  readonly #stopOthers: () => void;
  readonly #stopClusters: () => void;
  #isClosed = false;
  #waiting = 0;

  constructor(namespace: () => string | undefined) {
    const everywhere = (model: Model): Place | undefined => {
      const api = apiOf(model);

      return api && { api };
    };
    const inNamespace = (model: Model): Place | undefined => {
      const [api, each] = [apiOf(model), namespace()];

      return api && each !== undefined ? { api, namespace: each } : undefined;
    };
    const stopClasses = keep(this.#classes, () => everywhere(ClusterClass));
    const stopSets = keep(this.#sets, () => inNamespace(ClusterResourceSet));
    const stopAll = keep(this.#clusters, () => everywhere(Cluster));
    const stopNear = keep(this.#near, () => {
      const place = inNamespace(Cluster);

      return this.#clusters.get()?.follows(place?.namespace ?? "") === false ? place : undefined;
    });

    this.#stopOthers = () => {
      stopClasses();
      stopSets();
    };
    this.#stopClusters = () => {
      stopNear();
      stopAll();
    };
  }

  get clusterClasses(): CreationRead {
    return this.#classes.get()?.read ?? NOTHING;
  }

  get clusters(): CreationRead {
    const all = this.#clusters.get()?.read ?? NOTHING;
    const near = this.#near.get();

    // The store that is followed has the later word on its namespace, once it was read.
    if (near === undefined || near.read.isLoading || near.read.unread.length > 0) return all;
    return {
      ...all,
      items: [...all.items.filter((item) => namespaceOf(item) !== near.namespace), ...near.read.items],
    };
  }

  setsOf(namespace: string | undefined): CreationRead {
    const sets = this.#sets.get();

    if (namespace === undefined || sets === undefined) return NOTHING;
    return sets.namespace === namespace ? sets.read : NOT_READ_YET;
  }

  /** Something waits for a Cluster: the read of the Clusters outlasts the form until it is done. */
  wait(): () => void {
    this.#waiting += 1;
    return () => {
      this.#waiting -= 1;
      this.#endClusters();
    };
  }

  /** The form closed: the caller that waits for the new Cluster does so right after, so the Clusters end a task later. */
  close(): void {
    this.#stopOthers();
    this.#isClosed = true;
    setTimeout(() => this.#endClusters(), 0);
  }

  end(): void {
    this.#stopOthers();
    this.#stopClusters();
  }

  #endClusters(): void {
    if (this.#isClosed && this.#waiting === 0) this.#stopClusters();
  }
}

/** Holds in `box` the read of the place wanted, ends it when that changes and starts the next; until it is stopped. */
function keep(
  box: { get(): KindRead | undefined; set(read: KindRead | undefined): void },
  wanted: () => Place | undefined,
): () => void {
  const stop = reaction(
    wanted,
    (place) => {
      box.get()?.end();
      box.set(place && new KindRead(place));
    },
    { fireImmediately: true, equals: isSamePlace },
  );

  return () => {
    stop();
    box.get()?.end();
  };
}

export class CreationReads {
  readonly #namespace = observable.box<string | undefined>(undefined);
  readonly #opening = observable.box<Opening | undefined>(undefined, { deep: false });

  /** What was read, observable. */
  clusterClasses(): CreationRead {
    return this.#opening.get()?.clusterClasses ?? NOT_READ_YET;
  }

  clusters(): CreationRead {
    return this.#opening.get()?.clusters ?? NOT_READ_YET;
  }

  /** Those of the namespace that `follow` named last. */
  clusterResourceSets(): CreationRead {
    return this.#opening.get()?.setsOf(this.#namespace.get()) ?? NOT_READ_YET;
  }

  /** Reads the ClusterResourceSets of a namespace in the place of those of the one before; none while undefined. */
  follow(namespace: string | undefined): void {
    runInAction(() => this.#namespace.set(namespace === "" ? undefined : namespace));
  }

  /** The Cluster of a name in the store, undefined while there is none: `stored` of the action (SPEC-0024, "The requests"). */
  held(namespace: string, name: string): KubeObjectData | undefined {
    return this.clusters().items.find(
      (item) =>
        nameOf(item) === name && namespaceOf(item) === namespace && metadataOf(item)?.deletionTimestamp === undefined,
    );
  }

  /**
   * Resolves when the store holds the Cluster, or after `milliseconds`. The watch of the Clusters goes on for it alone
   * after the end of the others.
   */
  whenHeld(namespace: string, name: string, milliseconds: number): Promise<void> {
    const isHeld = () => this.held(namespace, name) !== undefined;

    if (isHeld()) return Promise.resolve();

    const leave = this.#opening.get()?.wait();

    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        stop();
        leave?.();
        resolve();
      };
      const timer = setTimeout(done, milliseconds);
      const stop = reaction(isHeld, done);
    });
  }

  /** Begins the reads, which end with the signal: that of `opened` of the action. */
  start(signal: AbortSignal): void {
    if (signal.aborted) return;

    // `React.StrictMode` opens twice: the first opening leaves nothing behind.
    this.#opening.get()?.end();

    const opening = new Opening(() => this.#namespace.get());

    runInAction(() => this.#opening.set(opening));
    signal.addEventListener("abort", () => opening.close(), { once: true });
  }
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The reads of one mount of a page (SPEC-0004, P19, P25, P34): the adapter of each store of the host that the list
// layout subscribes, one for each store object however many kinds or references name it, and the state of the reads
// that they tell, as the pure functions of `read-state.ts` keep it. The page loads nothing and subscribes nothing
// itself: the layout does, through the host. The state lives as long as the mount of the page, also when a new set of
// stores mounts the layout again, so that the namespaces loaded stay loaded while the filter keeps them; a store that
// leaves the set loses its own.
//
// The context of the frame tells, as a load starts, whether it reads its namespaces over the whole cluster, and, as
// it ends with no failure, whether the host follows it (P34). It is read as the store of the host reads it, when the
// load starts and when it ends, since the namespaces of the cluster can change in between.
//
// The host opens one watch for each store and each namespace of the filter, and the browser holds 256 streams open for
// the whole frame: past them a watch or a list waits with no answer and no error, and the kind that it reads looks
// empty with nothing said. So a page has a budget of watches, `WATCH_BUDGET`, and this module alone keeps it (P19):
//
// - while the namespaced stores of the page times the namespaces of a load stay within the budget, the load is the one
//   that the host asks, followed as the host follows it, and nothing below applies;
// - past it, where the host would read every namespace that the frame knows over the whole cluster, and may watch it,
//   the store is given all of them in the place of those of the filter: one list and one watch. The state is still told
//   the namespaces of the filter, so that what the page shows stays what the filter selects. When that list fails, the
//   namespaces of the filter are read one by one after all, and a store that the cluster refused is not asked again
//   over the whole cluster in this mount of the page;
// - what is read namespace by namespace past the budget is followed in the order of the layout, the rows first, and
//   before them the Clusters that name some of them on the page of the control planes (SPEC-0011, P1), while the budget
//   lasts. The rest is read once, and the notices of the page say it (P34).

import { compareStructural, observable, reaction, runInAction } from "mobx";
import {
  failureOf,
  followedLoads,
  NO_READS,
  reduceReads,
  WATCH_BUDGET,
  WHOLE_CLUSTER,
  withinBudget,
} from "../../common/views/read-state";
import { StoreAdapter } from "./store-adapter";

import type { Renderer } from "@freelensapp/extensions";

import type { ReadEvent, ReadsState } from "../../common/views/read-state";
import type { FrameContext } from "./frame-context";
import type { HostStore, Load, ReadStore, ReadsListener } from "./store-adapter";

type HostObject = Renderer.K8sApi.KubeObject;

const STORE_KEYS = new WeakMap<object, string>();
let storesKeyed = 0;

// The key under which the state of the reads follows a store of the host: the base of its API, for the reader, and the
// identity of the store object. The host replaces the store of a kind under the same base when it registers the APIs of
// the definitions again, as it does when its store of definitions fails; the new store is then a store of its own,
// which mounts the layout again and is loaded, and never takes the namespaces that the old one loaded (P19).
export function storeKey(store: { readonly api: { readonly apiBase: string } }): string {
  let key = STORE_KEYS.get(store);

  if (key === undefined) {
    key = `${store.api.apiBase}#${++storesKeyed}`;
    STORE_KEYS.set(store, key);
  }
  return key;
}

// The key of a set of stores, such as the stores of a layout: their keys in their order, so that the same stores
// named in another order are the same set, and a layout keyed by it mounts again only when the set changes (P19).
export function storesKey(stores: readonly { readonly api: { readonly apiBase: string } }[]): string {
  return stores.map(storeKey).sort().join(" ");
}

// The place of a load among those that share a budget, for a read whose loads do not start in the order of its stores.
export interface LoadPlace {
  // The place of the store: the lower is followed first.
  readonly rank: number;
  // How many watches the store takes, one for each namespace, where its load over the whole cluster is refused and it
  // reads the namespaces of the filter in another load: counted for it until that load is answered.
  readonly refused: () => number;
}

// The latest load of a store, as the ledger below keeps it.
interface LatestLoad {
  readonly load: Load;
  readonly place: LoadPlace | undefined;
  // Followed as the host follows it, whatever the others take: the page was within its budget as the load started.
  readonly within: boolean;
  readonly ended: boolean;
  // Decided once, as the load ends; true until then.
  readonly followed: boolean;
}

// The watches that a load takes: one over the whole cluster, or for a kind of the cluster scope, and one for each of
// its namespaces otherwise. A load that was given every namespace counts one for each of its own until it has ended,
// since it reads them one by one when that list fails; and one whose refusal another load follows counts, until it has
// ended, those that this other would take.
function watchesOf(store: ReadStore, { load, ended, place }: LatestLoad): number {
  if (!store.api.isNamespaced) return 1;
  if (!load.overWholeCluster) return load.namespaces.length;
  if (ended) return 1;
  if (load.everyNamespace !== undefined) return load.namespaces.length;
  return place?.refused() ?? 1;
}

// Which of the stores that share a budget of watches are followed, from the latest load of each (P19): those of a page,
// and those of the read of the providers in their share (SPEC-0006, P3). A load is decided as it ends, against the
// others as they are then, in the order of the places that they were given, or else in the one in which they started,
// which is that of the layout. The sum stays within the budget in whatever order they end: the loads before it count at
// their most; each load after it that may still be answered over the whole cluster keeps one watch, the one that it
// then takes; and each after it that has ended keeps what it holds, which a store that is read anew does not take back.
// So a store may be left out for which an earlier answer to another would have made room: that is the safe side, and
// the notice says it.
export class WatchLedger {
  readonly #budget: number;
  #latest = new Map<ReadStore, LatestLoad>();

  constructor(budget: number) {
    this.#budget = budget;
  }

  // The load takes the place of the one before it of the store, which the host aborted, and nothing is done at an
  // abort: in `React.StrictMode`, which Freelens dev renders in, the loads of the first run of an effect are told as
  // aborted after those of the second have started. A load that nothing replaces counts until its store leaves.
  started(store: ReadStore, load: Load, within = false, place?: LoadPlace): void {
    this.#latest.set(store, { load, place, within, ended: false, followed: true });
  }

  // The same load, which reads its namespaces one by one after all.
  narrowed(store: ReadStore, load: Load): void {
    const latest = this.#latest.get(store);

    if (latest?.load.id === load.id) this.#latest.set(store, { ...latest, load });
  }

  // Whether the load that ends is followed.
  ended(store: ReadStore, load: Load): boolean {
    const latest = this.#latest.get(store);

    if (latest?.load.id !== load.id) return true;
    this.#latest.set(store, { ...latest, ended: true });

    const followed = latest.within || this.#fits(store);

    this.#latest.set(store, { ...latest, ended: true, followed });
    return followed;
  }

  // The store left the page, or the read, with its watches. The map is made again without it: the check that the views
  // only read (`read-only.test.ts`) takes every call of a method that deletes for a write.
  forget(store: ReadStore): void {
    this.#latest = new Map([...this.#latest].filter(([each]) => each !== store));
  }

  // Whether the store is subscribed after its latest load.
  follows(store: ReadStore): boolean {
    return this.#latest.get(store)?.followed ?? true;
  }

  #fits(store: ReadStore): boolean {
    const rankOf = ({ load, place }: LatestLoad) => place?.rank ?? load.id;
    const loads = [...this.#latest]
      .sort(([, one], [, other]) => rankOf(one) - rankOf(other))
      .map(([each, latest], index) => ({ each, latest, id: index, watches: watchesOf(each, latest) }));
    const id = loads.findIndex(({ each }) => each === store);
    // What the loads after it keep, beside those of one watch, which are counted whatever their place.
    const kept = loads.slice(id + 1).reduce((sum, { latest: { load, ended, followed }, watches }) => {
      if (watches <= 1) return sum;
      if (ended) return followed ? sum + watches : sum;
      return load.overWholeCluster ? sum + 1 : sum;
    }, 0);

    return followedLoads(loads, this.#budget - kept).has(id);
  }
}

export class PageReads implements ReadsListener {
  readonly #state: { get(): ReadsState; set(state: ReadsState): void };
  readonly #adapters = new Map<HostStore<HostObject>, StoreAdapter>();
  // The stores of the page that its budget counts: from the render that asks for the adapter of one, which comes before
  // the layout mounts and loads, to the effect of the page that tells which are left. Between the two a store that
  // leaves is still counted, with those that take its place: the safe side.
  #present = new Set<ReadStore>();
  // The stores that the cluster refused over the whole cluster in this mount of the page.
  readonly #refused = new WeakSet<ReadStore>();
  readonly #watches = new WatchLedger(WATCH_BUDGET);
  // The key of the store of the host behind each adapter.
  readonly #keys = new WeakMap<ReadStore, string>();
  readonly #context: FrameContext;
  readonly #countRows: () => number;
  readonly #now: () => number;
  #nextLoad = 0;

  // The context of the frame is read from the start, before the layout, a child of the page, mounts and loads.
  constructor(context: FrameContext, countRows: () => number, now: () => number = Date.now) {
    this.#context = context;
    this.#countRows = countRows;
    this.#now = now;
    this.#state = observable.box<ReadsState>(
      reduceReads(NO_READS, {
        type: "filter-changed",
        namespaces: [...context.contextNamespaces],
        selectedAll: context.hasSelectedAll,
      }),
      { deep: false },
    );
  }

  get state(): ReadsState {
    return this.#state.get();
  }

  // The adapter of a store of the host, the same one for the whole mount of the page.
  adapterOf<K extends HostObject>(store: HostStore<K>): StoreAdapter<K> {
    let adapter = this.#adapters.get(store as HostStore<HostObject>);

    if (adapter === undefined) {
      adapter = new StoreAdapter(store as HostStore<HostObject>, this, this.#countRows);
      this.#adapters.set(store as HostStore<HostObject>, adapter);
      this.#keys.set(adapter, storeKey(store));
    }
    this.#present.add(adapter);
    return adapter as unknown as StoreAdapter<K>;
  }

  // The stores of the page, by their keys, when the set changes: a store that leaves it loses what it loaded, and what
  // it took of the budget (P19).
  retain(keys: readonly string[]): void {
    const present = [...this.#present];
    const stays = (store: ReadStore) => keys.includes(this.#keyOf(store));

    this.#present = new Set(present.filter(stays));
    for (const store of present) if (!stays(store)) this.#watches.forget(store);
    this.#dispatch({ type: "stores-changed", kinds: [...keys] });
  }

  #keyOf(store: ReadStore): string {
    return this.#keys.get(store) ?? storeKey(store);
  }

  // Follows the namespaces that the filter selects, for an effect of the page, which ends it on its cleanup.
  followFilter(): () => void {
    const context = this.#context;

    return reaction(
      () => ({ namespaces: [...context.contextNamespaces], selectedAll: context.hasSelectedAll }),
      ({ namespaces, selectedAll }) => this.#dispatch({ type: "filter-changed", namespaces, selectedAll }),
      { fireImmediately: true, equals: compareStructural },
    );
  }

  #dispatch(event: ReadEvent): void {
    runInAction(() => this.#state.set(reduceReads(this.#state.get(), event)));
  }

  // Whether the page stays within its budget with one watch for each of its namespaced stores in each of these
  // namespaces (P19).
  #withinBudget(namespaces: readonly string[]): boolean {
    const namespaced = [...this.#present].filter((store) => store.api.isNamespaced);

    return withinBudget(namespaced.length, namespaces.length);
  }

  // Every namespace that the frame knows, for a load past the budget, where the host reads them over the whole cluster
  // and may watch it; undefined where it does not, as with accessible namespaces, and for a store that the cluster has
  // refused. Those of the load are among them, also one that the frame does not know, so that the store drops what it
  // held of each as it takes the list.
  #everyNamespace(store: ReadStore, namespaces: readonly string[]): string[] | undefined {
    const every = [...new Set([...this.#context.allNamespaces, ...namespaces])];

    return !this.#refused.has(store) && this.#context.isGlobalWatchEnabled() && this.#context.isLoadingAll(every)
      ? every
      : undefined;
  }

  // The page reads `isLoadingAll` for the namespaces of a load as the load starts, as the store reads it then: the
  // namespaces of the cluster follow a store that the host watches, so the answer can change before the load ends.
  // The load carries the answer to its end. Past the budget of the page, it asks for the whole cluster where the
  // filter does not, and tells the state the namespaces of the filter all the same (P19).
  // A kind that has no namespace is one list of the whole cluster, whatever namespaces the host names for it
  // (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:302-331 at v2.2.0): the state is told that place
  // alone, which no change of the filter leaves, and the load is not one of namespaces read over the whole cluster, which
  // `overWholeCluster` says (SPEC-0015, "What the views read").
  loadStarted(store: ReadStore, asked: readonly string[]): Load {
    const namespaces = store.api.isNamespaced ? asked : [WHOLE_CLUSTER];
    const overWholeCluster = store.api.isNamespaced && this.#context.isLoadingAll([...namespaces]);
    const within = !store.api.isNamespaced || overWholeCluster || this.#withinBudget(namespaces);
    const everyNamespace = within ? undefined : this.#everyNamespace(store, namespaces);
    const load: Load = {
      id: ++this.#nextLoad,
      namespaces,
      overWholeCluster: overWholeCluster || everyNamespace !== undefined,
      ...(everyNamespace === undefined ? {} : { everyNamespace }),
    };

    this.#watches.started(store, load, within);
    this.#dispatch({ type: "load-started", kind: this.#keyOf(store), id: load.id, namespaces });
    return load;
  }

  loadFailed(store: ReadStore, load: Load, error: unknown): void {
    this.#dispatch({ type: "load-failed", kind: this.#keyOf(store), id: load.id, failure: failureOf(error) });
  }

  // The list of the whole cluster failed: a refusal is remembered, and another failure, as a request that timed out, is
  // not, so that the next load asks again.
  narrowed(store: ReadStore, { id, namespaces }: Load, error: unknown): Load {
    const load: Load = { id, namespaces, overWholeCluster: false };

    if (failureOf(error).refused) this.#refused.add(store);
    this.#watches.narrowed(store, load);
    this.#dispatch({ type: "load-narrowed", kind: this.#keyOf(store) });
    return load;
  }

  // As the load ends, the page reads `isGlobalWatchEnabled()`, as the store reads it at the `subscribe` that follows,
  // and decides whether the load is followed within its budget, which that `subscribe` asks (P19). A kind that has no
  // namespace the store always follows, in one watch, and asks nothing of the context (kube-object.store.ts:638-659).
  loadEnded(store: ReadStore, load: Load): void {
    const fits = this.#watches.ended(store, load);

    this.#dispatch({
      type: "load-ended",
      kind: this.#keyOf(store),
      id: load.id,
      overWholeCluster: load.overWholeCluster,
      followed: !store.api.isNamespaced || this.#context.isGlobalWatchEnabled(),
      widened: load.everyNamespace !== undefined,
      pastBudget: !fits,
      at: this.#now(),
    });
  }

  loadAborted(store: ReadStore, load: Load): void {
    this.#dispatch({ type: "load-aborted", kind: this.#keyOf(store), id: load.id });
  }

  follows(store: ReadStore): boolean {
    return this.#watches.follows(store);
  }

  refreshFailed(store: ReadStore, error: unknown): void {
    this.#dispatch({ type: "refresh-failed", kind: this.#keyOf(store), failure: failureOf(error), at: this.#now() });
  }

  refreshRecovered(store: ReadStore): void {
    this.#dispatch({ type: "refresh-recovered", kind: this.#keyOf(store) });
  }
}

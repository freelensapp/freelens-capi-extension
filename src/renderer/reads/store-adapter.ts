/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The adapter of a store of the host for the list layout of the host (SPEC-0004, P19). The layout subscribes the
// store of a page and its dependent stores through the host, which loads the namespaces of the filter and then
// watches them, again when the filter changes; each store reaches it through one adapter of the page, as the Velero
// extension hands the layout a store of its own.
//
// The adapter has the members that the layout and the host use, and no other, read at v2.2.0
// (freelens:packages/core/src/renderer/components/item-object-list/list-layout.tsx:56-83;
// freelens:packages/core/src/renderer/components/kube-object-list-layout/kube-object-list-layout.tsx:38-42;
// freelens:packages/core/src/renderer/kube-watch-api/kube-watch-api.ts:96-108):
//
// - It passes to the store, unchanged, those that read: `api`, `isLoaded`, `failedLoading`, `loadErrors`,
//   `contextItems`, `getByPath`, and `loadAll` and `subscribe` with the options of the host. The layout draws its mark
//   of the loads that failed from the `loadErrors` of the stores that it is given (kube-object-list-layout.tsx:110-136,
//   203-205), and a store without that member, which is optional in its type, shows none.
// - It changes those options in two cases alone, both where the page says so, past the budget of its watches
//   (`page-reads.ts`): it gives `loadAll` every namespace that the frame knows in the place of those of the host, so
//   that the store reads the whole cluster in one list and watches it in one watch, and, when that list fails, the
//   namespaces of the host after all; and it leaves a store that the page does not follow without the subscription.
// - It answers itself those that select and remove: no row is selected, and nothing is removed or sent. The store of
//   the host keeps a selection, which its own list of Clusters sets and nothing clears between pages, and the layout
//   asks for the one among its rows also when they are not selectable (content.tsx:560). It shows its remove button of a
//   selection on a list with selectable rows alone (content.tsx:408-455, 588-602), which the adapter does not lean on:
//   with these answered here, no selection of the store puts the deletion of workload clusters one click and a
//   confirmation away from a page that shows no checkbox (SPEC-0001, A7).
// - `getTotalCount` counts the rows that the page gives the layout, so that the header counts what the list shows.
// - It tells the page what the layout keeps to itself: the start and the end of each load, with the namespaces that
//   the host names in its call, and each failure that `onLoadFailure` reports, of a load and of the reload after a
//   410, which it hands on to the layout as well. A load that the host aborts reports no failure, and the adapter
//   tells no outcome of it. While the store is subscribed, it tells the page when such a reload, which the store tries
//   again until it works, has worked: the store tells that by its `loadErrors` alone (P25).

import { observable, reaction, runInAction } from "mobx";

import type { Renderer } from "@freelensapp/extensions";

type HostObject = Renderer.K8sApi.KubeObject;

// The members of a store of the host that the adapter reads.
export interface HostStore<K extends HostObject> {
  readonly api: {
    readonly isNamespaced: boolean;
    readonly apiBase: string;
    readonly kind: string;
    readonly apiVersionWithGroup?: string;
  };
  readonly isLoaded: boolean;
  readonly isLoading: boolean;
  readonly failedLoading: boolean;
  readonly loadErrors: readonly Error[];
  readonly contextItems: K[];
  getByPath(path: string): K | undefined;
  loadAll(opts?: Renderer.K8sApi.KubeObjectStoreLoadAllParams): Promise<unknown>;
  subscribe(opts?: Renderer.K8sApi.KubeObjectStoreSubscribeParams): () => void;
}

// The store whose reads an adapter tells, by its API.
export interface ReadStore {
  readonly api: HostStore<HostObject>["api"];
}

// A load of a store, as the page knows it from its start to its end: its identifier, its namespaces, and what the page
// read of the context of the frame as it started.
export interface Load {
  readonly id: number;
  readonly namespaces: readonly string[];
  readonly overWholeCluster: boolean;
  // Every namespace that the frame knows, which the store is given in the place of the namespaces of the load, so that
  // it reads them over the whole cluster in one list and follows them in one watch; none for a load as the host asks it.
  readonly everyNamespace?: readonly string[];
}

// What the adapter tells the page of the reads of its store.
export interface ReadsListener {
  // A load starts, for these namespaces; the page answers with the load, which the adapter hands back with its end.
  loadStarted(store: ReadStore, namespaces: readonly string[]): Load;
  loadFailed(store: ReadStore, load: Load, error: unknown): void;
  loadEnded(store: ReadStore, load: Load): void;
  // The host aborted the load: no outcome.
  loadAborted(store: ReadStore, load: Load): void;
  // The reload of a watch after a 410 failed (P25).
  refreshFailed(store: ReadStore, error: unknown): void;
  // Every reload of a watch of the store that had failed has worked, or a load took its place.
  refreshRecovered(store: ReadStore): void;
  // The read of the whole cluster in the place of the namespaces of a load failed: the listener answers with the same
  // load, which reads those namespaces after all, as the host asked it. None for a listener that asks no load of
  // `everyNamespace`.
  narrowed?(store: ReadStore, load: Load, error: unknown): Load;
  // Whether the store is subscribed after its load has ended; true without the method.
  follows?(store: ReadStore): boolean;
}

export class StoreAdapter<K extends HostObject = HostObject> {
  readonly #store: HostStore<K>;
  readonly #listener: ReadsListener;
  readonly #countRows: () => number;
  // How many loads the adapter has told the end of, which its subscriptions follow.
  readonly #loadsEnded = observable.box(0);

  // Answered here: no row is ever selected, and nothing is removed.
  readonly selectedItems: K[] = [];

  constructor(store: HostStore<K>, listener: ReadsListener, countRows: () => number) {
    this.#store = store;
    this.#listener = listener;
    this.#countRows = countRows;
  }

  get api(): HostStore<K>["api"] {
    return this.#store.api;
  }

  get isLoaded(): boolean {
    return this.#store.isLoaded;
  }

  get failedLoading(): boolean {
    return this.#store.failedLoading;
  }

  get loadErrors(): readonly Error[] {
    return this.#store.loadErrors;
  }

  get contextItems(): K[] {
    return this.#store.contextItems;
  }

  readonly getByPath = (path: string): K | undefined => this.#store.getByPath(path);

  readonly getTotalCount = (): number => this.#countRows();

  readonly isSelected = (_item: K): boolean => false;

  readonly isSelectedAll = (_items: K[]): boolean => false;

  readonly pickOnlySelected = (_items: K[]): K[] => [];

  readonly toggleSelection = (_item: K): void => undefined;

  readonly toggleSelectionAll = (_items: K[]): void => undefined;

  readonly removeItems = async (_items: K[]): Promise<void> => undefined;

  // Where the page asks a load of every namespace (P19), that list comes first. When it fails, refused or not, its
  // failure is told to nobody but the page, which answers with the load of the namespaces of the host, and that load
  // tells its own; when the host aborted it meanwhile, nothing more is read.
  readonly loadAll = async (opts: Renderer.K8sApi.KubeObjectStoreLoadAllParams = {}): Promise<unknown> => {
    let load = this.#listener.loadStarted(this, opts.namespaces ?? []);
    const handOn = opts.onLoadFailure;

    try {
      if (load.everyNamespace !== undefined) {
        const failures: unknown[] = [];
        const items = await this.#store.loadAll({
          ...opts,
          namespaces: [...load.everyNamespace],
          onLoadFailure: (error: unknown) => failures.push(error),
        });

        if (failures.length === 0 || opts.reqInit?.signal?.aborted) return items;
        load = this.#listener.narrowed?.(this, load, failures[0]) ?? {
          id: load.id,
          namespaces: load.namespaces,
          overWholeCluster: false,
        };
      }

      const running = load;

      return await this.#store.loadAll({
        ...opts,
        onLoadFailure: (error: unknown) => {
          this.#listener.loadFailed(this, running, error);
          handOn?.(error);
        },
      });
    } finally {
      if (opts.reqInit?.signal?.aborted) {
        this.#listener.loadAborted(this, load);
      } else {
        this.#listener.loadEnded(this, load);
        runInAction(() => this.#loadsEnded.set(this.#loadsEnded.get() + 1));
      }
    }
  };

  // The reload of a watch reads its namespace again without `loadAll`, so it sets no `isLoading`. When it fails, the
  // store calls `onLoadFailure` once, adds the same error to its `loadErrors` right after, tries again, and adds it
  // again after each try that fails; when a try works, it takes the error out and calls nothing
  // (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:819-847 at v2.2.0). So the adapter follows, in the
  // `loadErrors` of the store, the errors of its own subscription, one for each namespace that the store watches, by
  // their identity:
  //
  // - once none of them is left, the reload has worked, and the page may release what it holds back (P25);
  // - a load of the store clears every error as it starts and says how it ends by itself, so no recovery is told while
  //   one runs. The page may then release what it holds back too early, if the reload still fails: its next try adds
  //   its error again, which is told as a failure again;
  // - the end of a load of the page releases what a refresh that failed holds back (P26). A try that failed while that
  //   load ran has its error in the store by then, and the tries after it add nothing, so each error that the store
  //   still has is told again after that end;
  // - the end of the subscription takes its errors out as well (788-799), and tells nothing. The abort of its
  //   controller is that end, so the adapter makes the controller when the caller gives none.
  //
  // A store that the page does not follow is not subscribed: what its load read stands until the next load (P19, P34).
  readonly subscribe = (opts: Renderer.K8sApi.KubeObjectStoreSubscribeParams = {}): (() => void) => {
    if (this.#listener.follows?.(this) === false) return () => undefined;

    const { abortController = new AbortController(), onLoadFailure: handOn } = opts;
    // The errors that this subscription reported, and those of them that the page holds the kind back for.
    const reported = new WeakSet<Error>();
    const held = new Set<Error>();
    // Whether the store has had one of them since: it is not there yet when the store reports it.
    let seen = false;
    const stopFollowing = reaction(
      () => ({
        failing: this.#store.loadErrors.filter((error) => reported.has(error)),
        loading: this.#store.isLoading,
        loadsEnded: this.#loadsEnded.get(),
      }),
      ({ failing, loading, loadsEnded }, before) => {
        if (loadsEnded !== before.loadsEnded) held.clear();
        for (const error of failing) {
          if (held.has(error)) continue;
          held.add(error);
          this.#listener.refreshFailed(this, error);
        }
        if (failing.length > 0) seen = true;
        if (failing.length > 0 || !seen || loading || abortController.signal.aborted) return;
        seen = false;
        held.clear();
        this.#listener.refreshRecovered(this);
      },
    );
    const unsubscribe = this.#store.subscribe({
      ...opts,
      abortController,
      onLoadFailure: (error: unknown) => {
        if (error instanceof Error) {
          reported.add(error);
          held.add(error);
        }
        this.#listener.refreshFailed(this, error);
        handOn?.(error);
      },
    });

    return () => {
      stopFollowing();
      unsubscribe();
    };
  };
}

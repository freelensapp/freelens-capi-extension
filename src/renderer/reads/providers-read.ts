/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The read of the providers (SPEC-0006, P3, P20): what tells whether the controller of each provider runs, read once
// for every view of the frame of a cluster, the page of the Clusters, its details, the panel in the details of the host
// and the tree of a Cluster, so that the mark Controller not available of SPEC-0003 reads the same on every view, as
// the maintainer decided on 2026-11-30. It reads, over the whole cluster and whatever namespaces the filter selects:
//
// - the Deployments that carry the label `cluster.x-k8s.io/provider`, as the maintainer decided on 2026-11-29, through
//   the model `ProviderDeployment`, which keeps of each what SPEC-0006, P3 lists and nothing else, an API built with
//   the `KubeApi` of the extension API and `autoRegister` false, given once it is built an own property `getWatchUrl`
//   that adds the selector of that label to the query of the method of the host, and a store of the extension's own
//   class whose getter `query` gives the same selector to its list. The `KubeApi` of the extension API builds an
//   object of the class of the host, so a method declared by a class that extends it would never be called, and an own
//   property is the one way in which the watch carries the selector (H13, H15). No Deployment without the label
//   reaches the store, and no rule lists or watches every Deployment, as decided under the delegation for M1 on
//   2026-11-30;
// - the seven kinds of the Cluster API Operator that the cluster serves, each through a store of the extension's own
//   class built with the API that the host registered for it, with no selector;
// - the `Provider` objects of `clusterctl`, the inventory, only while the overview or the page of the providers holds the
//   read (SPEC-0016, P13), through a store of the extension's own class built with the API that the host registered for
//   the kind, with no selector, since every object of the kind is an entry of the inventory and the one of the fixtures
//   carries no label (SPEC-0006, P3, C1).
//   Its store starts as the first holder that needs it takes the read and stops alone as the last of them lets it go,
//   by the same microtask; it is apart from the sources of `controllers`, which no view takes from it (P20).
//
// It starts once the host has registered the API of the Clusters at v1beta2, the one state in which a view evaluates
// the model (SPEC-0004, P20), with the stores of the kinds that the cluster serves alone. Each store loads the
// namespaces that the frame knows, which the host reads over the whole cluster in one request where it knows more than
// one and the user set no accessible namespaces, else namespace by namespace, or not at all where it knows none (H13).
// A load over the whole cluster that the cluster refuses is followed by a second load of the same store in the
// namespaces of the filter, unless the host would read those over the whole cluster again, as decided under the
// delegation for M1 on 2026-11-30 and 2026-12-01; the read then follows the filter, loading the namespaces now selected
// at each change of it. The namespaces that the frame knows change too, as a user sets the accessible namespaces of the
// cluster: a source that was read in them, and not over the whole cluster, is read again in those known now. Each load is
// given the handler of its failure, and the read knows a refusal from that handler alone, the code 403 of its answer,
// never from the store or the promise (H16). After its loads, the read subscribes each store whose last load the cluster
// did not refuse over the whole cluster, under an `AbortController` of the read, which the read aborts as the last view
// lets it go. The stores are never registered with the host, so that the stores that the host keeps stay its own.
//
// A store read namespace by namespace takes one watch for each of them, beside those of the page and out of the same
// streams that the browser holds open (SPEC-0004, P19), so the read has a share of its own, `PROVIDERS_WATCH_BUDGET`:
// its stores are followed while the share lasts, those read over the whole cluster first, then in the order of the
// sources, the Deployments, the kinds of the operator and the inventory, whatever the order in which their refusals over
// the whole cluster come: a source that is not answered yet counts as one that is refused, with a watch in each
// namespace of the filter. A source read anew alone takes nothing from those followed already. The rest is read once,
// and the views say it.
//
// One read for the frame: the module keeps it, and `holdProvidersRead`, for an effect of a view, takes it, building it
// when no view holds it, and returns the function that lets it go. The last holder lets it go at the end of the task in
// which it unmounts, by a microtask, so that the two pages of a navigation, and the two runs of an effect that Freelens
// dev renders in `React.StrictMode`, keep one read (H17). A holder that takes the read while a source is held back after
// a failure, or is not followed, reads that source anew, and no other, what was read standing until the new read ends;
// a holder that takes it in the task in which a source was read anew, as the second run of an effect does, reads
// nothing anew.

import { Renderer } from "@freelensapp/extensions";
import { observable, reaction, runInAction } from "mobx";
import { NO_PROVIDERS, PROVIDER_LABEL, providersReadEnded, sourceOf } from "../../common/views/providers";
import { failureOf, NO_READS, PROVIDERS_WATCH_BUDGET, reduceReads } from "../../common/views/read-state";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { ClusterctlProvider, OPERATOR_MODELS, ProviderDeployment } from "../api/context/context-models";
import { storeKey, WatchLedger } from "./page-reads";
import { ProviderObjectStore } from "./provider-object-store";
import { StoreAdapter } from "./store-adapter";

import type { KubeObjectData } from "../../common/status/index";
import type { ProviderSource, ProvidersObjects, SourceRecord } from "../../common/views/providers";
import type { KindDescriptor, ReadEvent, ReadFailure, ReadsState } from "../../common/views/read-state";
import type { HostStore, Load, ReadStore, ReadsListener } from "./store-adapter";

type HostObject = Renderer.K8sApi.KubeObject;
type HostApi = ConstructorParameters<typeof ProviderObjectStore>[0];
type FrameContext = InstanceType<typeof ProviderObjectStore>["context"];

// A store of the read, as it reads it: through an adapter, its items, and the context of the frame.
type OwnStore = HostStore<HostObject> & { readonly items: readonly HostObject[]; readonly context: FrameContext };

// The store of the Deployments of the providers: its list carries the selector of the label of a provider (H13, H15).
class ProviderDeploymentStore extends Renderer.K8sApi.KubeObjectStore<ProviderDeployment> {
  get query(): Renderer.K8sApi.KubeApiQueryParams {
    return { labelSelector: PROVIDER_LABEL };
  }
}

// The API of the Deployments of the providers, built with `autoRegister` false, so that the host registers it nowhere
// and the API that it keeps for the Deployments stays its own, and given an own property `getWatchUrl` that calls the
// method of the host with the selector added to its query, which `watch` then calls (H13, H15).
export function providerDeploymentApi(): Renderer.K8sApi.KubeApi<ProviderDeployment> {
  const api = new Renderer.K8sApi.KubeApi<ProviderDeployment>({
    objectConstructor: ProviderDeployment,
    autoRegister: false,
  });
  const watchUrlOfHost = api.getWatchUrl.bind(api);

  api.getWatchUrl = (namespace, query = {}, resourceVersionKey) =>
    watchUrlOfHost(namespace, { ...query, labelSelector: PROVIDER_LABEL }, resourceVersionKey);
  return api;
}

// The kind, the group and the resource of the Deployments of the providers, from the base of their model, for the
// words of a refusal and of a permission (SPEC-0006, "Safety").
function deploymentsDescriptor(): KindDescriptor {
  const [, , group, , resource] = ProviderDeployment.apiBase.split("/");

  return { kind: ProviderDeployment.kind, noun: "Deployments of the providers", resource, group, feeds: "deployments" };
}

// The address of a Deployment of a provider among those of the host, from the base of the model, for the link to its
// details of the host (SPEC-0016, P10): no other module holds the group or the kind (SPEC-0006, "Safety").
export function providerDeploymentLink({ namespace, name }: { namespace: string; name: string }): string {
  const at = ProviderDeployment.apiBase.lastIndexOf("/");

  return `${ProviderDeployment.apiBase.slice(0, at)}/namespaces/${namespace}${ProviderDeployment.apiBase.slice(at)}/${name}`;
}

// The `Provider` objects of `clusterctl`, the inventory, from their model, for the words of a refusal and of a
// permission (P3, P15).
function inventoryDescriptor(): KindDescriptor {
  return {
    kind: ClusterctlProvider.kind,
    noun: "Provider objects of clusterctl",
    resource: ClusterctlProvider.crd.plural,
    group: ClusterctlProvider.crd.apiVersions[0].split("/")[0],
    feeds: "inventory",
  };
}

// What a holder needs of the read beside the Deployments and the kinds of the operator, which every view needs: the
// inventory, which the overview and the page of the providers need (P20; SPEC-0016, P13).
export interface ProvidersNeeds {
  readonly inventory?: boolean;
  // The clock of the read, for the time of a read that is not followed; the first holder gives it.
  readonly now?: () => number;
}

// A source that the read needs: its descriptor, its API and the class of its store.
interface Needed {
  readonly descriptor: KindDescriptor;
  readonly api: HostApi;
  readonly Store: new (api: HostApi) => OwnStore;
  // Its place among the sources, in which they are followed within the share of the read.
  readonly rank: number;
}

// A store of the read, with the adapter through which it loads it and the cycle of loads that runs.
interface Built extends Needed {
  readonly store: OwnStore;
  readonly key: string;
  readonly adapter: StoreAdapter;
  cycle: AbortController | undefined;
}

const NO_RECORD: SourceRecord = { firstReadEnded: false, refusedOverCluster: undefined };

// Whether the cluster refused a load over the whole cluster: its one answer is a refusal (H16).
function isRefusal(failures: readonly ReadFailure[]): boolean {
  return failures.length > 0 && failures.every((failure) => failure.refused);
}

// The failures of the last load of a source, where it was one over the whole cluster that the cluster refused.
function refusalOverCluster(reads: ReadsState, key: string): readonly ReadFailure[] | undefined {
  const last = reads.kinds[key]?.last;

  return last?.overWholeCluster && isRefusal(last.failures) ? last.failures : undefined;
}

export class ProvidersRead implements ReadsListener {
  readonly #state = observable.box<ReadsState>(NO_READS, { deep: false });
  readonly #records = observable.box<Readonly<Record<string, SourceRecord>>>({}, { deep: false });
  readonly #built = observable.array<Built>([], { deep: false });
  readonly #inventoryHeld = observable.box(false);
  readonly #byAdapter = new WeakMap<ReadStore, Built>();
  readonly #watches = new WatchLedger(PROVIDERS_WATCH_BUDGET);
  readonly #now: () => number;
  #controller: AbortController | undefined;
  #deploymentApi: HostApi | undefined;
  #stopReactions: (() => void) | undefined;
  #nextLoad = 0;
  #readAnewInTask = false;
  holders = 0;
  // The holders that need the inventory, which its store follows (P20).
  inventoryHolders = 0;

  constructor(now: () => number = Date.now) {
    this.#now = now;
  }

  get reads(): ReadsState {
    return this.#state.get();
  }

  // The stores that the read has built and reads, which the tests read.
  get stores(): readonly OwnStore[] {
    return this.#built.map((built) => built.store);
  }

  // What the read holds, for the context of every view: the sources of `controllers`, and the inventory apart, while a
  // holder needs it and the cluster serves its kind.
  objects(): ProvidersObjects {
    const records = this.#records.get();
    const sourceOfBuilt = (built: Built): ProviderSource =>
      sourceOf(
        built.descriptor,
        built.key,
        this.reads,
        built.store.items as unknown as readonly KubeObjectData[],
        records[built.key] ?? NO_RECORD,
      );
    const inventory = this.#built.find((built) => built.descriptor.feeds === "inventory");
    const sources = this.#built.filter((built) => built.descriptor.feeds !== "inventory").map(sourceOfBuilt);

    return inventory === undefined ? { sources } : { sources, inventory: sourceOfBuilt(inventory) };
  }

  // A holder that needs the inventory takes it: its store starts as the first of them does.
  holdInventory(): void {
    this.inventoryHolders++;
    runInAction(() => this.#inventoryHeld.set(true));
  }

  // The last holder that needs the inventory has let it go, as the microtask of its release finds: its store stops alone,
  // and the read forgets it.
  letInventoryGo(): void {
    if (this.inventoryHolders === 0) runInAction(() => this.#inventoryHeld.set(false));
  }

  // The sources that the read needs: none before the host has registered the API of the Clusters at v1beta2; then the
  // Deployments, each kind of the operator for which the host registered an API, which a kind that the cluster does not
  // serve has not, and, while a holder needs it, the inventory, when the host registered an API for it (P3, P20).
  #needed(): {
    readonly served: boolean;
    readonly operator: readonly Needed[];
    readonly inventory: Needed | undefined;
  } {
    const served = Renderer.K8sApi.apiManager.getApiByKind(Cluster.kind, Cluster.crd.apiVersions[0]) !== undefined;
    const inventoryApi =
      served && this.#inventoryHeld.get()
        ? Renderer.K8sApi.apiManager.getApiByKind(ClusterctlProvider.kind, ClusterctlProvider.crd.apiVersions[0])
        : undefined;

    return {
      served,
      inventory:
        inventoryApi === undefined
          ? undefined
          : {
              descriptor: inventoryDescriptor(),
              api: inventoryApi as unknown as HostApi,
              Store: ProviderObjectStore as unknown as Needed["Store"],
              rank: OPERATOR_MODELS.length + 1,
            },
      operator: served
        ? OPERATOR_MODELS.flatMap((model, index): Needed[] => {
            const api = Renderer.K8sApi.apiManager.getApiByKind(model.kind, model.crd.apiVersions[0]);

            return api === undefined
              ? []
              : [
                  {
                    descriptor: {
                      kind: model.kind,
                      noun: `${model.kind}s`,
                      resource: model.crd.plural,
                      group: model.crd.apiVersions[0].split("/")[0],
                      feeds: "controllers",
                    },
                    api: api as unknown as HostApi,
                    Store: ProviderObjectStore as unknown as Needed["Store"],
                    rank: index + 1,
                  },
                ];
          })
        : [],
    };
  }

  #build(needed: Needed): Built {
    const found = this.#built.find((built) => built.api === needed.api);

    if (found !== undefined) return found;

    const store = new needed.Store(needed.api);
    const adapter = new StoreAdapter(store, this, () => 0);
    const built: Built = { ...needed, store, key: storeKey(store), adapter, cycle: undefined };

    this.#byAdapter.set(adapter, built);
    runInAction(() => this.#built.push(built));
    return built;
  }

  #record(key: string, change: Partial<SourceRecord>): void {
    runInAction(() => {
      const records = this.#records.get();

      this.#records.set({ ...records, [key]: { ...(records[key] ?? NO_RECORD), ...change } });
    });
  }

  // A cycle of loads of a store, then its subscription: from the start, its load of the namespaces that the frame
  // knows, then, after a refusal over the whole cluster, its load of the namespaces of the filter (P3); at a change of
  // the filter, after such a refusal, its load of the namespaces now selected. A cycle that starts ends the one before,
  // its loads and its watches; what that one read stands until the new one ends.
  #cycle(built: Built, from: "start" | "filter"): void {
    built.cycle?.abort();

    const cycle = new AbortController();
    const { signal } = cycle;
    const read = this.#controller;
    const context = built.store.context;
    const load = (namespaces: readonly string[]) =>
      built.adapter.loadAll({ namespaces: [...namespaces], reqInit: { signal }, onLoadFailure: () => undefined });

    if (read === undefined) return;
    read.signal.addEventListener("abort", () => cycle.abort(), { signal });
    built.cycle = cycle;
    void (async () => {
      if (from === "start") {
        await load(context.allNamespaces);
        if (signal.aborted) return;
        this.#record(built.key, { refusedOverCluster: refusalOverCluster(this.reads, built.key) });
      }

      const refused = this.#records.get()[built.key]?.refusedOverCluster;
      const filter = [...context.contextNamespaces];

      // The second load, in the namespaces of the filter, where the host reads them namespace by namespace; at a
      // change of the filter, the namespaces now selected, which the host reads over the whole cluster again where the
      // filter selects every namespace that it knows, so that the source stays refused (P3).
      if (refused !== undefined && filter.length > 0 && (from === "filter" || !context.isLoadingAll(filter))) {
        await load(filter);
        if (signal.aborted) return;
        if (this.reads.kinds[built.key]?.last?.overWholeCluster) {
          this.#record(built.key, { refusedOverCluster: refusalOverCluster(this.reads, built.key) });
        }
      }
      this.#record(built.key, { firstReadEnded: true });

      // A store is subscribed only after a load that the cluster answered, never after a load that it refused over the
      // whole cluster: every list gives the API of the host a version of the whole cluster, a list of a namespace
      // included, from which its watch would start over the whole cluster, refused in turn and tried again with no end
      // while the read holds the store. Such a source has nothing to follow, and is read anew when a view takes the read.
      if (refusalOverCluster(this.reads, built.key) !== undefined) return;

      const unsubscribe = built.adapter.subscribe({ onLoadFailure: () => undefined, abortController: cycle });

      signal.addEventListener("abort", unsubscribe, { once: true });
    })();
  }

  // Starts the read, for the first holder.
  start(): void {
    const controller = new AbortController();

    this.#controller = controller;

    let running = new Set<Built>();
    const stopStores = reaction(
      () => this.#needed(),
      ({ served, operator, inventory }) => {
        if (served) this.#deploymentApi ??= providerDeploymentApi() as unknown as HostApi;

        const needs: Needed[] =
          served && this.#deploymentApi !== undefined
            ? [
                {
                  descriptor: deploymentsDescriptor(),
                  api: this.#deploymentApi,
                  Store: ProviderDeploymentStore as unknown as Needed["Store"],
                  rank: 0,
                },
                ...operator,
                ...(inventory === undefined ? [] : [inventory]),
              ]
            : [];
        const needed = new Set(needs.map((need) => this.#build(need)));

        // A store that the read no longer needs, as one built on an API that the host replaced, stops, and the read
        // forgets it, as the stores of the new APIs start.
        for (const built of running) {
          if (needed.has(built)) continue;
          built.cycle?.abort();
          this.#watches.forget(built.adapter);
          runInAction(() => this.#built.replace(this.#built.filter((each) => each !== built)));
        }
        running = new Set([...running].filter((built) => needed.has(built)));
        for (const built of needed) {
          if (running.has(built)) continue;
          running.add(built);
          this.#cycle(built, "start");
        }
      },
      { fireImmediately: true },
    );
    // A source refused over the whole cluster follows the filter, from the namespaces of the frame of any store, also
    // while the load of the namespaces of the filter runs, which the cycle that starts ends.
    const stopFilter = reaction(
      () => [...(this.#built[0]?.store.context.contextNamespaces ?? [])].join(","),
      () => {
        const records = this.#records.get();

        for (const built of this.#built) {
          if (records[built.key]?.refusedOverCluster !== undefined) this.#cycle(built, "filter");
        }
      },
    );

    // A source read in the namespaces that the frame knows, or in none, is read again as they change, as a user who may not
    // list the namespaces sets the accessible ones (P3). A load over the whole cluster holds for the namespaces that come,
    // and a source refused there follows the filter, above.
    const stopKnown = reaction(
      () => this.#built[0]?.store.context.allNamespaces.join(","),
      (known, before) => {
        // Undefined while the read has no source: one that has just been built starts with the namespaces of now.
        if (known === undefined || before === undefined) return;

        const records = this.#records.get();

        for (const built of this.#built) {
          if (records[built.key]?.refusedOverCluster !== undefined) continue;
          if (this.reads.kinds[built.key]?.last?.overWholeCluster !== true) this.#cycle(built, "start");
        }
      },
    );

    this.#stopReactions = () => {
      stopStores();
      stopFilter();
      stopKnown();
    };
  }

  // A holder takes the read while it runs: a source held back, or not followed, is read anew, and no other (P20), once
  // in a task. The second run of an effect that Freelens dev renders in `React.StrictMode` takes the read in the task of
  // the first, while the release of the first is pending, which it cancels: it reads nothing anew, where a second
  // cycle would end the first and ask again (H17).
  takenAnew(): void {
    if (this.#readAnewInTask) return;

    const { sources, inventory } = this.objects();
    const all = inventory === undefined ? sources : [...sources, inventory];

    for (const built of this.#built) {
      const source = all.find((each) => each.key === built.key);

      // The inventory, which no holder needs any more, stops at the end of the task: it is not read anew for a holder
      // that does not need it.
      if (built.descriptor.feeds === "inventory" && this.inventoryHolders === 0) continue;

      if (source === undefined || (source.state !== "held" && !source.notFollowed)) continue;

      // A source read in the namespaces of the filter past the share is read there again, and not over the whole
      // cluster first: the host would empty its store at the refusal, and what was read would not stand until the new
      // read ends.
      const inFilter = source.state === "read" && source.cover?.over === "namespaces" && source.cover.after.length > 0;

      this.#cycle(built, inFilter ? "filter" : "start");
      if (this.#readAnewInTask) continue;
      this.#readAnewInTask = true;
      queueMicrotask(() => {
        this.#readAnewInTask = false;
      });
    }
  }

  // Ends the read, for the last holder: every load and every watch.
  stop(): void {
    this.#stopReactions?.();
    this.#stopReactions = undefined;
    this.#controller?.abort();
    this.#controller = undefined;
  }

  #dispatch(event: ReadEvent): void {
    runInAction(() => this.#state.set(reduceReads(this.#state.get(), event)));
  }

  #keyOf(store: ReadStore): string {
    return this.#byAdapter.get(store)?.key ?? storeKey(store);
  }

  // The read records, as a load starts, whether the host reads its namespaces over the whole cluster, as the store
  // reads it then (H13; SPEC-0004, P34).
  loadStarted(store: ReadStore, namespaces: readonly string[]): Load {
    const built = this.#byAdapter.get(store);
    const context = built?.store.context;
    const load: Load = {
      id: ++this.#nextLoad,
      namespaces,
      overWholeCluster: store.api.isNamespaced && (context?.isLoadingAll([...namespaces]) ?? false),
    };

    this.#watches.started(store, load, false, {
      rank: built?.rank ?? load.id,
      refused: () => context?.contextNamespaces.length ?? 0,
    });
    this.#dispatch({ type: "load-started", kind: this.#keyOf(store), id: load.id, namespaces });
    return load;
  }

  loadFailed(store: ReadStore, load: Load, error: unknown): void {
    this.#dispatch({ type: "load-failed", kind: this.#keyOf(store), id: load.id, failure: failureOf(error) });
  }

  // As a load ends, whether the host follows it: a load over the whole cluster only while its global watch is enabled
  // (H13, H22); and whether the read does, a load namespace by namespace only within its share (SPEC-0004, P19). A load
  // refused over the whole cluster takes no watch, and has not ended for that share: the load of the namespaces of the
  // filter comes after it, and no other source takes its place between the two.
  loadEnded(store: ReadStore, load: Load): void {
    const context = this.#byAdapter.get(store)?.store.context;
    const failures =
      this.reads.kinds[this.#keyOf(store)]?.running.find((running) => running.id === load.id)?.failures ?? [];
    const refused = load.overWholeCluster && isRefusal(failures);
    const fits = refused || this.#watches.ended(store, load);

    this.#dispatch({
      type: "load-ended",
      kind: this.#keyOf(store),
      id: load.id,
      overWholeCluster: load.overWholeCluster,
      followed: context?.isGlobalWatchEnabled() ?? false,
      pastBudget: !fits,
      at: this.#now(),
    });
  }

  loadAborted(store: ReadStore, load: Load): void {
    this.#dispatch({ type: "load-aborted", kind: this.#keyOf(store), id: load.id });
  }

  // Whether the store is subscribed after its load, within the share of the read.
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

// The one read of the frame, while a view holds it.
const current = observable.box<ProvidersRead | undefined>(undefined, { deep: false });

// Takes the read of the providers, for an effect of a view, and returns the function that lets it go. The read is
// built and started when no view holds it; the last holder lets it go by a microtask, which ends it only if no view
// holds it then (H17). A holder that needs the inventory, the overview or the page of the providers, says so, and the
// store of the inventory starts as the first such holder takes the read and stops alone, by the same microtask, as the
// last lets it go.
export function holdProvidersRead(needs: ProvidersNeeds = {}): () => void {
  let read = current.get();

  if (read === undefined) {
    const built = new ProvidersRead(needs.now);

    runInAction(() => current.set(built));
    built.holders++;
    if (needs.inventory === true) built.holdInventory();
    built.start();
    read = built;
  } else {
    read.holders++;
    if (needs.inventory === true) read.holdInventory();
    read.takenAnew();
  }

  const held = read;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    held.holders--;
    if (needs.inventory === true) held.inventoryHolders--;
    queueMicrotask(() => {
      if (needs.inventory === true) held.letInventoryGo();
      if (held.holders > 0 || current.get() !== held) return;
      held.stop();
      runInAction(() => current.set(undefined));
    });
  };
}

// The read that a view holds, which the tests read; undefined while none does.
export function heldProvidersRead(): ProvidersRead | undefined {
  return current.get();
}

// What the read holds, for the context of a view: no source while no view holds it.
export function providersObjects(): ProvidersObjects {
  return current.get()?.objects() ?? NO_PROVIDERS;
}

// Whether the first read of every source has ended, for the tree, which shows no row before (P20).
export function providersFirstReadEnded(): boolean {
  return providersReadEnded(providersObjects());
}

// Reads anew a source held back, or not followed, for the refresh of the tree (P20; SPEC-0005, P23).
export function readProvidersAnew(): void {
  current.get()?.takenAnew();
}

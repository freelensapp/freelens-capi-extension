/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The read of the events about one object, for the drawer that shows it (SPEC-0017, P2, P5, P6), and the store that it
// reads them with; the read of the tree of a Cluster takes its store of the Warning events from here too
// (cluster-namespace-read.ts; SPEC-0017, P8). This is the one module of the extension that names the API and the model
// of the Events of the host (SPEC-0017, "Safety"; src/renderer/read-only.test.ts), and it never names the store in
// which the host keeps those of the namespaces of its filter: to load or to subscribe that one would change what the
// host holds, and the namespace of the object can be out of the filter.
//
// So the store and its API are of the extension's own and are never registered, as those of the Deployments of the
// providers (providers-read.ts): the versions from which the watches of the host start again stay as they are. The list
// takes the field selector from the store, the watch from an own property of the API, since the store of the host gives
// its watch no query (SPEC-0017, E6). `KubeApi` of the extension API gives an object of a class of the host: a method
// of a class that extends it is never called, and an own property is.
//
// A read sends one list and one watch, in the namespace of the object alone, from its start to its end, and nothing by
// a timer of its own. A list that is refused or that fails starts no watch. A watch that the cluster refuses is ended
// here: the store of the host would ask for it again for ever and tell no view (E6), so an own property `watch` of the
// API sees that answer before the store does.

import { Renderer } from "@freelensapp/extensions";
import { observable, runInAction } from "mobx";
import { eventsStateOf } from "../../common/views/events";
import { failureOf, NO_READS, reduceReads } from "../../common/views/read-state";
import { StoreAdapter } from "./store-adapter";

import type { KubeObjectData } from "../../common/status/index";
import type { EventsState } from "../../common/views/events";
import type { ReadEvent, ReadFailure, ReadsState } from "../../common/views/read-state";
import type { Load, ReadsListener } from "./store-adapter";

// The kind of the Events, for the notice of a view that reads them: no other module writes it ("Safety").
export const EVENT_KIND = "Event";

type HostEvent = Renderer.K8sApi.KubeEvent;
type EventsApi = Renderer.K8sApi.KubeApi<HostEvent, Renderer.K8sApi.KubeEventData>;

// The extension API does not name the options of a watch nor its callback.
type WatchOptions = NonNullable<Parameters<EventsApi["watch"]>[0]>;
type WatchCallback = NonNullable<WatchOptions["callback"]>;

export interface EventsStoreOptions {
  // The field selector of the list and of the watch, such as `involvedObject.uid=<uid>`.
  readonly fieldSelector: string;
  // Called once for each watch that the cluster refuses, which is ended then, with the message of the answer; never for
  // a watch that its caller has ended meanwhile.
  readonly onWatchRefused: (refusal: ReadFailure) => void;
}

class EventsStore extends Renderer.K8sApi.KubeObjectStore<HostEvent, EventsApi> {
  readonly #fieldSelector: string;

  constructor(api: EventsApi, fieldSelector: string) {
    super(api);
    this.#fieldSelector = fieldSelector;
  }

  // A new object at each call: the API of the host writes in the query that it is given
  // (freelens:packages/utility-features/kube-api/src/kube-api.ts:590-600 at v2.2.0).
  get query(): Renderer.K8sApi.KubeApiQueryParams {
    return { fieldSelector: this.#fieldSelector };
  }
}

// The answer to a watch that the cluster refused, which the API of the host hands to the callback as it came, its body
// not read yet (kube-api.ts:1008-1018): told by its code alone, as every refusal (SPEC-0004, P25).
function refusedAnswer(answer: unknown): Pick<Response, "json" | "statusText"> | undefined {
  const status = (answer as { readonly status?: unknown } | null | undefined)?.status;

  return status === 403 ? (answer as Response) : undefined;
}

// The message of the `Status` in the body, or what the answer says of itself when a proxy gave it with no `Status`.
async function refusalOf(answer: Pick<Response, "json" | "statusText">): Promise<ReadFailure> {
  const status = (await answer.json().catch(() => undefined)) as { readonly message?: unknown } | null | undefined;
  const message = typeof status?.message === "string" ? status.message : "";

  return { refused: true, message: message || answer.statusText || "403 Forbidden" };
}

// A store of the Events that a field selector takes, with an API of its own.
export function eventsStoreOf({ fieldSelector, onWatchRefused }: EventsStoreOptions): EventsStore {
  const api: EventsApi = new Renderer.K8sApi.KubeApi<HostEvent, Renderer.K8sApi.KubeEventData>({
    objectConstructor: Renderer.K8sApi.KubeEvent,
    autoRegister: false,
  });
  const watchUrlOfHost = api.getWatchUrl.bind(api);
  const watchOfHost = api.watch.bind(api);
  // The callbacks given below. The API of the host starts a watch again through its own `watch`, with the callback that
  // it was given (kube-api.ts:1043, 1059, 1079), which is then one of these: it is never put in another one.
  const seeing = new WeakSet<WatchCallback>();

  api.getWatchUrl = (namespace, query = {}, resourceVersionKey) =>
    watchUrlOfHost(namespace, { ...query, fieldSelector }, resourceVersionKey);
  api.watch = (options = {}) => {
    const { abortController, callback } = options;

    if (callback === undefined || seeing.has(callback)) return watchOfHost(options);

    const seen: WatchCallback = (event, answer) => {
      const refused = refusedAnswer(answer);

      if (refused === undefined) return callback(event, answer);
      void refusalOf(refused).then((refusal) => {
        if (abortController?.signal.aborted) return;
        abortController?.abort();
        onWatchRefused(refusal);
      });
    };

    seeing.add(seen);
    return watchOfHost({ ...options, callback: seen });
  };
  return new EventsStore(api, fieldSelector);
}

// The one kind that the state of the read has.
const EVENTS = "events";

// The read of the events about one object, by its `uid`, which one drawer holds: it sends nothing until it starts.
export class ObjectEventsRead {
  // The object, whose events alone a view shows (`eventRowsOf`).
  readonly uid: string;
  readonly #namespace: string;
  readonly #store: EventsStore;
  readonly #adapter: StoreAdapter<HostEvent>;
  readonly #reads = observable.box<ReadsState>(NO_READS, { deep: false });
  readonly #refusal = observable.box<ReadFailure | undefined>(undefined, { deep: false });
  #loads = 0;

  constructor({ uid, namespace }: { readonly uid: string; readonly namespace: string | undefined }) {
    this.uid = uid;
    // Where the recorder of the client library writes the events of an object with no namespace (SPEC-0017, E12).
    this.#namespace = namespace || "default";
    this.#store = eventsStoreOf({
      fieldSelector: `involvedObject.uid=${uid}`,
      onWatchRefused: (refusal) => runInAction(() => this.#refusal.set(refusal)),
    });
    this.#adapter = new StoreAdapter(this.#store, this.#listener(), () => this.#store.items.length);
  }

  // The events that the store holds, once their list has been read, also while the namespace is out of the filter of
  // the host; none before, nor when it could not be read. They follow the watch.
  get events(): readonly KubeObjectData[] {
    return this.state.state === "read" ? (this.#store.items as unknown as readonly KubeObjectData[]) : [];
  }

  // What the section says of the read (P6).
  get state(): EventsState {
    return eventsStateOf(this.#reads.get(), EVENTS, this.#refusal.get());
  }

  // Starts the read anew, for an effect of the view, and gives the function that ends it: the list and the watch are
  // aborted, and an answer that comes after says nothing. Freelens dev runs an effect twice, so a read starts, ends and
  // starts again.
  readonly start = (): (() => void) => {
    const controller = new AbortController();
    const { signal } = controller;
    let unsubscribe: (() => void) | undefined;

    runInAction(() => {
      this.#reads.set(NO_READS);
      this.#refusal.set(undefined);
    });
    // The adapter gives the store its handler of a failure, which it tells the listener: these have nothing to add.
    void this.#adapter
      .loadAll({ namespaces: [this.#namespace], reqInit: { signal }, onLoadFailure: () => undefined })
      .then(() => {
        if (signal.aborted || this.state.state !== "read") return;
        unsubscribe = this.#adapter.subscribe({ onLoadFailure: () => undefined, abortController: controller });
      });

    return () => {
      controller.abort();
      unsubscribe?.();
    };
  };

  #dispatch(event: ReadEvent): void {
    runInAction(() => this.#reads.set(reduceReads(this.#reads.get(), event)));
  }

  // What the adapter tells of the store, in the state that every view has of its reads (read-state.ts). The read is of
  // one namespace, and the host follows such a read (SPEC-0004, P34).
  #listener(): ReadsListener {
    return {
      loadStarted: (_store, namespaces) => {
        const load: Load = { id: ++this.#loads, namespaces, overWholeCluster: false };

        this.#dispatch({ type: "load-started", kind: EVENTS, id: load.id, namespaces });
        return load;
      },
      loadFailed: (_store, { id }, error) =>
        this.#dispatch({ type: "load-failed", kind: EVENTS, id, failure: failureOf(error) }),
      loadEnded: (_store, { id }) =>
        this.#dispatch({
          type: "load-ended",
          kind: EVENTS,
          id,
          overWholeCluster: false,
          followed: true,
          at: Date.now(),
        }),
      loadAborted: (_store, { id }) => this.#dispatch({ type: "load-aborted", kind: EVENTS, id }),
      refreshFailed: (_store, error) =>
        this.#dispatch({ type: "refresh-failed", kind: EVENTS, failure: failureOf(error), at: Date.now() }),
      refreshRecovered: () => this.#dispatch({ type: "refresh-recovered", kind: EVENTS }),
    };
  }
}

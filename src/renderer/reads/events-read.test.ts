// The cases of SPEC-0017, "Tests", "Unit", `events-read.test.ts` (P2, P5, P6), on the stub of the SDK: the store and
// the API of the read, of the extension's own and never registered; its selector in the list and in the watch; its one
// namespace; what it holds and what it says at each step; a watch that the cluster refuses, told once and ended; and
// its start, its end and a start again. The store of the stub asks for no watch as it is subscribed, so a case asks its
// API for the one that the store of the host asks for.

import { autorun, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host, Renderer } from "../../../test/freelens-extensions";
import { EVENTS_PERMISSION } from "../../common/views/read-state";
import { eventsStoreOf, ObjectEventsRead } from "./events-read";

import type { StubWatch, StubWatchOptions } from "../../../test/freelens-extensions";
import type { ReadFailure } from "../../common/views/read-state";

const EVENTS = "/api/v1/events";
const UID = "uid-of-demo";
const SELECTOR = `involvedObject.uid=${UID}`;

interface OwnStore {
  readonly api: {
    readonly apiBase: string;
    readonly watches: StubWatch[];
    getWatchUrl(namespace?: string, query?: object, resourceVersionKey?: string): string;
    setResourceVersion(namespace: string, version: string): void;
    getResourceVersion(namespace: string): string;
    watch(options: StubWatchOptions): () => void;
  };
  readonly query: { readonly fieldSelector?: string };
  readonly items: { push(item: unknown): void; clear(): void };
  readonly loadAll: { readonly mock: { readonly calls: unknown[][] } };
  readonly subscribe: { readonly mock: { readonly calls: unknown[][] } };
  // The reload of a watch of the store, which fails, and which works when the store tries it again.
  failReload(error: Error): void;
  recoverReload(): void;
}

// The store that was built last, which is that of the read of the case.
function lastStore(): OwnStore {
  return host.builtStores.at(-1) as OwnStore;
}

function event(name: string, uid = UID, namespace = "demo") {
  return {
    apiVersion: "v1",
    kind: "Event",
    metadata: { name, namespace, uid: `uid-of-${name}`, resourceVersion: "1" },
    involvedObject: { kind: "Machine", name: "demo", uid },
  };
}

// What the client of the host throws for a read, as the store hands it on: a refusal, and a failure of the cluster.
function answerOf(code: number, message: string): Error {
  return new Error(`Failed to load ${EVENTS}`, {
    cause: { kind: "Status", apiVersion: "v1", status: "Failure", message, code },
  });
}

const LIST_REFUSED = 'events is forbidden: User "reader" cannot list resource "events" in API group ""';
const WATCH_REFUSED = 'events is forbidden: User "reader" cannot watch resource "events" in API group ""';

// The answer of the cluster to a watch, as the client of the host receives it.
function response(status: number, message = WATCH_REFUSED, statusText = "Forbidden"): Response {
  return new Response(JSON.stringify({ kind: "Status", apiVersion: "v1", status: "Failure", message, code: status }), {
    status,
    statusText,
  });
}

function cluster(items: readonly object[], failures: readonly { namespace: string; error: unknown }[] = []) {
  host.cluster.set(EVENTS, { items: [...items], failures: [...failures] });
}

// The end of what waits for an answer: the body of a `Response` takes more than the tasks of a promise.
async function settled() {
  for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setImmediate(resolve));
}

const ends: (() => void)[] = [];

function start(read: ObjectEventsRead): () => void {
  const end = read.start();

  ends.push(end);
  return end;
}

// A read whose list has been read and whose store is subscribed.
async function followed(): Promise<{ read: ObjectEventsRead; store: OwnStore; end: () => void }> {
  const read = new ObjectEventsRead({ uid: UID, namespace: "demo" });
  const store = lastStore();
  const end = start(read);

  await settled();
  return { read, store, end };
}

function controllerOf(store: OwnStore): AbortController {
  const [options] = store.subscribe.mock.calls.at(-1) as [{ abortController: AbortController }];

  return options.abortController;
}

// The watch that the store of the host asks its API for once it is subscribed, with a callback of its own
// (freelens:packages/core/src/common/k8s-api/kube-object.store.ts:855-869, at v2.2.0).
function watchOf(store: OwnStore) {
  const callback = vi.fn();

  store.api.watch({ namespace: "demo", abortController: controllerOf(store), callback });

  const watch = store.api.watches.at(-1) as StubWatch;

  return { callback, watch, answer: (event: unknown, answer: unknown) => watch.options.callback?.(event, answer) };
}

const LIST_READ_AT = Date.parse("2026-12-25T10:00:00Z");

beforeEach(() => {
  host.reset();
  vi.useFakeTimers({ toFake: ["Date"], now: LIST_READ_AT });
  cluster([event("one"), event("two")]);
});

afterEach(() => {
  for (const end of ends.splice(0)) end();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the store and its API", () => {
  it("are built with the read, never registered, and send nothing before it starts", () => {
    const stores = host.builtStores.length;
    const apis = host.ownApis.length;

    new ObjectEventsRead({ uid: UID, namespace: "demo" });

    expect(host.builtStores.length).toBe(stores + 1);
    expect(host.ownApis.length).toBe(apis + 1);
    expect(host.builtApis).toEqual([]);
    expect(host.registerStore).not.toHaveBeenCalled();
    expect(lastStore().api.apiBase).toBe(EVENTS);
    expect(lastStore().loadAll.mock.calls).toEqual([]);
  });

  it("never take the store nor the API of the events of the host", async () => {
    const taken = vi.fn();

    for (const name of ["eventStore", "eventApi"]) {
      Object.defineProperty(Renderer.K8sApi, name, { configurable: true, get: () => taken(name) });
    }
    try {
      const { store, end } = await followed();

      watchOf(store).answer(null, response(403));
      await settled();
      end();
      expect(taken).not.toHaveBeenCalled();
    } finally {
      for (const name of ["eventStore", "eventApi"]) Reflect.deleteProperty(Renderer.K8sApi, name);
    }
  });

  it("leave the versions of the API of the host as they are", async () => {
    const ofHost = new Renderer.K8sApi.KubeApi({ objectConstructor: Renderer.K8sApi.KubeEvent });

    host.registerApi(ofHost);
    ofHost.setResourceVersion("demo", "42");

    const { store } = await followed();

    store.api.setResourceVersion("demo", "57");
    expect(ofHost.getResourceVersion("demo")).toBe("42");
    expect(store.api.getWatchUrl("demo")).toContain("resourceVersion=57");
  });
});

describe("the selector", () => {
  it("goes with the list, in a new query at each call, which the host may write in", () => {
    new ObjectEventsRead({ uid: UID, namespace: "demo" });

    const { query } = lastStore();

    expect(query).toEqual({ fieldSelector: SELECTOR });
    expect(lastStore().query).not.toBe(query);
  });

  it("goes with the watch, in its address, beside the query and the version of the host", async () => {
    const { store } = await followed();

    store.api.setResourceVersion("demo", "57");
    store.api.setResourceVersion("another key", "58");
    watchOf(store);

    expect(store.api.watches.map(({ url }) => url)).toEqual([
      `/api/v1/namespaces/demo/events?watch=1&resourceVersion=57&fieldSelector=${encodeURIComponent(SELECTOR)}`,
    ]);
    expect(store.api.getWatchUrl("demo", { timeoutSeconds: 600 }, "another key")).toBe(
      `/api/v1/namespaces/demo/events?watch=1&resourceVersion=58&timeoutSeconds=600&fieldSelector=${encodeURIComponent(SELECTOR)}`,
    );
  });

  it("is the one that the store is asked for", () => {
    const store = eventsStoreOf({ fieldSelector: "type=Warning", onWatchRefused: vi.fn() }) as unknown as OwnStore;

    expect(store.query).toEqual({ fieldSelector: "type=Warning" });
    expect(store.api.getWatchUrl("demo")).toContain("fieldSelector=type%3DWarning");
  });
});

describe("the list", () => {
  it.each([
    ["the namespace of the object alone", "demo", "demo"],
    ["`default`, for an object with no namespace", undefined, "default"],
    ["`default`, for an object whose namespace is empty", "", "default"],
  ])("is one, of %s, whatever the filter selects", async (_name, namespace, read) => {
    host.context.contextNamespaces = ["another"];
    start(new ObjectEventsRead({ uid: UID, namespace }));
    await settled();

    const { calls } = lastStore().loadAll.mock;

    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toMatchObject({ namespaces: [read] });
  });

  // With no handler the store of the host writes the failure in the console.
  it("has a handler of its failures", async () => {
    const { store } = await followed();

    expect(store.loadAll.mock.calls[0][0]).toMatchObject({ onLoadFailure: expect.any(Function) });
    expect(store.subscribe.mock.calls[0][0]).toMatchObject({ onLoadFailure: expect.any(Function) });
  });

  it("gives the events of the object, and none before it has answered", async () => {
    cluster([event("one"), event("of-another", "another"), event("elsewhere", UID, "elsewhere"), event("two")]);

    const release = host.deferLoads();
    const read = new ObjectEventsRead({ uid: UID, namespace: "demo" });

    start(read);
    await settled();
    // An event that the store holds from before, as after a start again.
    runInAction(() => lastStore().items.push(event("from-before")));
    expect(read.state).toEqual({ state: "loading" });
    expect(read.events).toEqual([]);

    release();
    await settled();
    expect(read.state).toEqual({ state: "read", notice: undefined, lastReadFailed: false });
    expect(read.events.map(({ metadata }) => metadata.name)).toEqual(["one", "two"]);
  });

  it.each([
    ["refused", answerOf(403, LIST_REFUSED), LIST_REFUSED, [EVENTS_PERMISSION]],
    ["failed", answerOf(500, "etcdserver: request timed out"), "etcdserver: request timed out", []],
  ])("that is %s gives its reason and starts no watch", async (_name, error, message, lines) => {
    cluster([event("one")], [{ namespace: "demo", error }]);

    const { read, store } = await followed();

    expect(read.state).toMatchObject({ state: "unread", notice: { messages: [message], lines } });
    expect(read.events).toEqual([]);
    expect(store.subscribe.mock.calls).toEqual([]);
  });
});

describe("the watch", () => {
  it("is asked for once, after the list, under a controller that the end of the read aborts", async () => {
    const { store, end } = await followed();

    expect(store.subscribe.mock.calls).toHaveLength(1);
    expect(controllerOf(store).signal.aborted).toBe(false);
    end();
    expect(controllerOf(store).signal.aborted).toBe(true);
  });

  it("brings its events to whoever reads them, with no other list", async () => {
    const { read, store } = await followed();
    const counts: number[] = [];
    const stop = autorun(() => counts.push(read.events.length));

    runInAction(() => store.items.push(event("three")));
    runInAction(() => store.items.clear());
    stop();
    expect(counts).toEqual([2, 3, 0]);
    expect(store.loadAll.mock.calls).toHaveLength(1);
  });

  it("keeps the events when its reload fails, says so, and says nothing more once the reload works", async () => {
    const { read, store } = await followed();

    vi.setSystemTime(LIST_READ_AT + 60_000);
    store.failReload(answerOf(500, "etcdserver: request timed out"));
    expect(read.state).toMatchObject({
      state: "read",
      notice: { messages: ["etcdserver: request timed out"], at: LIST_READ_AT + 60_000 },
      lastReadFailed: true,
    });
    expect(read.events).toHaveLength(2);

    store.recoverReload();
    expect(read.state).toEqual({ state: "read", notice: undefined, lastReadFailed: false });
  });
});

describe("a watch that the cluster refuses", () => {
  it("is told once, never reaches the store, and is ended", async () => {
    const { read, store } = await followed();
    const { callback, watch, answer } = watchOf(store);
    const states: string[] = [];
    const stop = autorun(() => states.push(read.state.state === "read" ? (read.state.notice?.title ?? "") : ""));

    vi.setSystemTime(LIST_READ_AT + 60_000);
    answer(null, response(403));
    await settled();
    stop();

    expect(callback).not.toHaveBeenCalled();
    expect(watch.ended).toBe(true);
    expect(controllerOf(store).signal.aborted).toBe(true);
    expect(states).toEqual(["", "Read at {time}, not followed"]);
    expect(read.state).toMatchObject({
      state: "read",
      notice: { messages: [WATCH_REFUSED], lines: [EVENTS_PERMISSION], at: LIST_READ_AT },
      lastReadFailed: false,
    });
    expect(read.events).toHaveLength(2);
  });

  // The API of the host starts a watch again by its own `watch`, with the callback that it was given.
  it("is told the same when the host has started the watch again, whose callback stays the one it had", async () => {
    const { read, store } = await followed();
    const { callback, watch } = watchOf(store);

    store.api.watch({ ...watch.options });

    const again = store.api.watches.at(-1) as StubWatch;

    expect(again).not.toBe(watch);
    expect(again.options.callback).toBe(watch.options.callback);
    again.options.callback?.(null, response(403));
    await settled();

    expect(callback).not.toHaveBeenCalled();
    expect(read.state).toMatchObject({ notice: { messages: [WATCH_REFUSED] } });
  });

  it.each([
    [
      "the text of an answer that is no Status",
      new Response("no", { status: 403, statusText: "Forbidden" }),
      "Forbidden",
    ],
    ["the text of an answer whose Status says nothing", response(403, ""), "Forbidden"],
    ["its code, for an answer with no text", new Response(null, { status: 403 }), "403 Forbidden"],
  ])("gives %s", async (_name, answer, message) => {
    const onWatchRefused = vi.fn<(refusal: ReadFailure) => void>();
    const store = eventsStoreOf({ fieldSelector: SELECTOR, onWatchRefused }) as unknown as OwnStore;

    store.api.watch({ namespace: "demo", callback: vi.fn() });
    store.api.watches[0].options.callback?.(null, answer);
    await settled();

    expect(onWatchRefused.mock.calls).toEqual([[{ refused: true, message }]]);
  });

  it.each([
    ["an event", { type: "ADDED", object: event("three") }, null],
    ["an answer that the version is gone", null, response(410)],
    ["an answer that the cluster fails", null, response(500)],
    ["an answer that the user is not known", null, response(401)],
    ["an error of the stream", null, { kind: "Status", status: "Failure", code: 403 }],
    ["an error of the network", null, new TypeError("network error")],
  ])("is not %s, which the store gets as it came", async (_name, data, error) => {
    const { read, store } = await followed();
    const { callback, watch, answer } = watchOf(store);

    answer(data, error);
    await settled();

    expect(callback.mock.calls).toEqual([[data, error]]);
    expect(watch.ended).toBe(false);
    expect(read.state).toEqual({ state: "read", notice: undefined, lastReadFailed: false });
  });
});

describe("the end of the read", () => {
  it("before the list answers aborts the list, starts no watch and says nothing of the answer", async () => {
    const release = host.deferLoads();
    const { read, store, end } = await followed();
    const { signal } = (store.loadAll.mock.calls[0][0] as { reqInit: { signal: AbortSignal } }).reqInit;

    expect(signal.aborted).toBe(false);
    end();
    release();
    await settled();

    expect(signal.aborted).toBe(true);
    expect(store.subscribe.mock.calls).toEqual([]);
    expect(read.state).toEqual({ state: "loading" });
    expect(read.events).toEqual([]);
  });

  // An effect that Freelens dev runs twice.
  it("is followed by a read of its own when it starts again, in which the first says nothing", async () => {
    const release = host.deferLoads();
    const read = new ObjectEventsRead({ uid: UID, namespace: "demo" });
    const store = lastStore();

    start(read)();
    start(read);
    release();
    await settled();

    expect(store.loadAll.mock.calls).toHaveLength(2);
    expect(store.subscribe.mock.calls).toHaveLength(1);
    expect(controllerOf(store).signal.aborted).toBe(false);
    expect(read.state).toEqual({ state: "read", notice: undefined, lastReadFailed: false });
    expect(read.events).toHaveLength(2);
  });

  it("drops the refusal of its watch that comes after", async () => {
    const { read, store, end } = await followed();
    const { answer } = watchOf(store);

    answer(null, response(403));
    end();
    start(read);
    await settled();

    expect(controllerOf(store).signal.aborted).toBe(false);
    expect(read.state).toEqual({ state: "read", notice: undefined, lastReadFailed: false });
  });

  it("is followed by a read that says nothing of what the one before it was refused", async () => {
    const { read, store, end } = await followed();

    watchOf(store).answer(null, response(403));
    await settled();
    expect(read.state).toMatchObject({ notice: { messages: [WATCH_REFUSED] } });

    end();
    start(read);
    expect(read.state).toEqual({ state: "loading" });
    await settled();
    expect(read.state).toEqual({ state: "read", notice: undefined, lastReadFailed: false });
  });
});

// Minimal stub of `@freelensapp/extensions` for unit tests.
//
// The published package is a shim that reads `Common`, `Main` and `Renderer`
// off `globalThis.FreelensExtensionApi`, which the Freelens host sets before it
// loads an extension. A Vitest process has no host, so importing the real
// package throws. `vitest.config.ts` aliases the import to this file instead.
// The package ships no mocks of its own to use in its place.
//
// Only the surface the tests exercise is stubbed here, and only at runtime: the
// tests are type-checked against the real declaration of the package. Extend it
// as your tests need more of the host API. What a test sets up of the host, the
// APIs it registers, their stores, the store of definitions and the context of
// the frame, is in `host`, which a test imports from this file by its path: the
// alias and the path resolve to the same module.
import { EventEmitter } from "node:events";
import { observable, reaction, runInAction } from "mobx";
import { observer } from "mobx-react";
import React from "react";
import { createPortal } from "react-dom";
import { vi } from "vitest";

interface StubMetadata {
  name?: string;
  namespace?: string;
  uid?: string;
  selfLink?: string;
  resourceVersion?: string;
  creationTimestamp?: string;
  labels?: Record<string, string>;
}

// An API of the host, as its registry holds it.
export interface StubApi {
  kind: string;
  apiVersionWithGroup: string;
  apiBase: string;
  // The plural of the kind, which the host takes from the base; a case that leaves it out reads none.
  apiResource?: string;
  isNamespaced: boolean;
}

// The context of the frame of a cluster, as a store of the extension's class
// gives it through its getter `context`.
export interface StubContext {
  contextNamespaces: string[];
  allNamespaces: string[];
  hasSelectedAll: boolean;
  isLoadingAll: (namespaces: string[]) => boolean;
  isGlobalWatchEnabled: () => boolean;
}

function newContext(): StubContext {
  return observable(
    {
      contextNamespaces: ["default"],
      allNamespaces: ["default"],
      hasSelectedAll: false,
      isLoadingAll: () => false,
      isGlobalWatchEnabled: () => true,
    },
    { isLoadingAll: false, isGlobalWatchEnabled: false },
  );
}

// What a test sets up of the host. `reset` clears it between tests.
// The tokens of the active theme that the overview reads, with values of the dark variant of the built-in theme
// (freelens:freelens.theme.yaml:67-73, 110).
const THEME_COLORS: Readonly<Record<string, string>> = {
  colorOk: "#4caf50",
  colorInfo: "#3d90ce",
  colorWarning: "#ff9800",
  colorError: "#ce3933",
  colorVague: "#77797e",
  colorTerminated: "#4a4d52",
  pieChartDefaultColor: "#30353a",
};

// A request that the extension sent through a client of `KubeJsonApi.forCluster`, as it leaves the frame.
export interface StubRequest {
  readonly cluster: string;
  readonly method: string;
  // The path with its query.
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body?: unknown;
}

// The answer of the API server to one: a body that is text is sent as it is, under the type of JSON.
export interface StubAnswer {
  readonly status: number;
  readonly body: unknown;
  // What `getResponse` gives of the headers, a `Warning` among them: the other methods give none to their caller.
  readonly headers?: Readonly<Record<string, string>>;
  // Its header `Date`, which a client gives its listeners; none unless a case says one.
  readonly date?: string;
}

// A cluster of the catalog, as `getAllClusters()` gives it: the fields that the extension reads.
export interface StubCluster {
  readonly id: string;
  readonly name: string;
  readonly status: "connecting" | "connected" | "disconnected" | "disconnecting";
  readonly labels: Readonly<Record<string, string>>;
}

export interface StubResourceQuery {
  readonly apiVersion: string;
  readonly kind: string;
  readonly namespace?: string;
  readonly name: string;
}

const FRAME_CLUSTER = { id: "frame-cluster", name: "management" };

const kubernetesClusterCategory = new EventEmitter();

export const host = {
  // The cluster of the frame in the catalog.
  activeCluster: FRAME_CLUSTER as { id: string; name: string } | undefined,
  // The clusters of the catalog, observable as `getAllClusters()` of the host is (SPEC-0022, H9; SPEC-0023, H1): a case
  // sets them with `setClusters`, or changes the array in an action.
  clusters: observable.array<StubCluster>([], { deep: false }),
  setClusters(clusters: readonly StubCluster[]) {
    runInAction(() => host.clusters.replace([...clusters]));
  },
  // `Renderer.K8s.getResource`: one GET to any cluster of the catalog by its id (SPEC-0023, H2); null for a 404.
  getResource: vi.fn<(cluster: string, query: StubResourceQuery) => Promise<unknown>>(),
  // The channels of the extension, one for main and every frame of a test, as `Ipc` carries them (SPEC-0022, H7): what
  // main handles, who listens, and every message sent, with its arguments whole.
  ipc: {
    handlers: new Map<string, (event: unknown, ...args: unknown[]) => unknown>(),
    listeners: new Set<{ readonly channel: string; readonly listener: (event: unknown, ...args: unknown[]) => void }>(),
    sent: [] as { readonly way: "invoke" | "broadcast"; readonly channel: string; readonly args: readonly unknown[] }[],
  },
  // What main answers on a channel that no main of the test handles, by the channel and its arguments.
  invoke: vi.fn<(channel: string, ...args: unknown[]) => Promise<unknown>>(() => Promise.resolve(undefined)),
  // The sources of the catalog that main published, by their id, and where it moved the window.
  catalogSources: new Map<string, unknown>(),
  navigateWindow: vi.fn<(url: string) => Promise<void>>(() => Promise.resolve()),
  // The dialog of confirmation of the host, by the parameters that it was opened with.
  confirmDialogs: [] as { ok?: () => unknown; message: unknown; labelOk?: unknown }[],
  // The folder that `getExtensionFileFolder()` gives.
  extensionFolder: "",
  // The notifications that the extension gave, in order.
  notifications: [] as { readonly kind: "ok" | "error" | "info"; readonly message: unknown }[],
  // The requests of the clients of `KubeJsonApi.forCluster`, in order, and what answers each: a case sets it.
  requests: [] as StubRequest[],
  answer: vi.fn<(request: StubRequest) => StubAnswer | Promise<StubAnswer>>(),
  // The registry of APIs, observable as the host's is, by the base of each.
  apis: observable.map<string, StubApi>({}, { deep: false }),
  // The store of each API, by its base.
  stores: new Map<string, unknown>(),
  // The store of the namespaces of the host, which the host loads: the objects that a test gives it.
  namespaceStore: observable({ items: [] as unknown[] }, {}, { deep: false }),
  // The store of definitions of the host, with its API.
  crdStore: observable(
    {
      api: {
        kind: "CustomResourceDefinition",
        apiBase: "/apis/apiextensions.k8s.io/v1/customresourcedefinitions",
        apiVersionWithGroup: "apiextensions.k8s.io/v1",
        isNamespaced: false,
      },
      isLoaded: false,
      failedLoading: false,
      items: [] as unknown[],
    },
    {},
    { deep: false },
  ),
  // The GET of one definition by its name.
  crdGet: vi.fn<(name: string) => Promise<unknown>>(),
  // The list of the definitions, which answers with none unless a case says otherwise.
  crdList: vi.fn<(query: unknown) => Promise<unknown>>(() => Promise.resolve([])),
  // The names of the enabled extensions, observable as the list of the host is (SPEC-0028, K21, P15): a test enables
  // and disables one with `enableExtension` and `disableExtension`.
  enabledExtensions: observable.array<string>([], { deep: false }),
  enableExtension(name: string) {
    runInAction(() => {
      if (!host.enabledExtensions.includes(name)) host.enabledExtensions.push(name);
    });
  },
  disableExtension(name: string) {
    runInAction(() => host.enabledExtensions.remove(name));
  },
  // The overview style that the user chose in the preferences of the root frame, observable as the preference of the
  // host is (SPEC-0006, H2, H18): a test switches it with `setOverviewStyle`.
  overview: observable({ style: "charts" as "charts" | "cards" }),
  setOverviewStyle(style: "charts" | "cards") {
    runInAction(() => {
      host.overview.style = style;
    });
  },
  // The colors of the active theme, observable as the computed of the host is (SPEC-0006, H6): a test changes them
  // with `setThemeColors`.
  theme: observable({ colors: { ...THEME_COLORS } as Record<string, string> }, {}, { deep: false }),
  setThemeColors(colors: Record<string, string>) {
    runInAction(() => {
      host.theme.colors = { ...THEME_COLORS, ...colors };
    });
  },
  context: newContext(),
  // The stores of the extension's own class built in the frame, in order. A
  // test file is one frame: `reset` keeps them, as a frame keeps what its
  // modules built.
  builtStores: [] as unknown[],
  // What the stores of the extension's own class read of the cluster, by the
  // base of their API.
  cluster: new Map<string, ClusterData>(),
  registerStore: vi.fn(),
  // The APIs that the extension built itself and registered with the host, which it never does.
  builtApis: [] as unknown[],
  // The APIs that the extension built itself with `autoRegister` false, which the host never registers: the API of the
  // Deployments of the read of the providers (SPEC-0006, P3). A test file is one frame, as for `builtStores`.
  ownApis: [] as unknown[],
  // The mounts of the list layout of the host, each of which subscribes its stores.
  layoutMounts: 0,
  // The navigations of the frame: to an address, to the details of the host, and to a page of the extension.
  navigate: vi.fn<(location: string) => void>(),
  showDetails: vi.fn<(selfLink: string, resetSelected?: boolean) => void>(),
  navigateExtension: vi.fn<(pageId?: string, params?: object) => Promise<void>>(async (pageId, params = {}) => {
    host.pushExtensionPage(pageId, params);
  }),
  // The entries that the navigations to a page of the extension add to the history of the frame, as the host adds
  // them: the address of the page with every parameter given, an empty one included, as the navigation of the
  // extension writes it (freelens:packages/core/src/extensions/lens-renderer-extension.ts:118-149 at v2.2.0), and, when
  // one is empty, the same address once more without it, which the observable history of the host pushes as it keeps
  // the parameters of its address without the empty ones (freelens:packages/routing/src/observable-history.ts:157-189;
  // freelens:packages/routing/src/search-params.ts:9-13). One Back goes to the entry before the last.
  history: [] as string[],
  pushExtensionPage(pageId: string | undefined, params: object) {
    const search = new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]));
    const kept = new URLSearchParams([...search].filter(([, value]) => value !== ""));
    const address = (query: URLSearchParams) => `/${pageId ?? ""}${query.size > 0 ? `?${query.toString()}` : ""}`;

    host.history.push(address(search));
    if (kept.size !== search.size) host.history.push(address(kept));
  },
  // The parameters of the address of the frame, by their names, which a page parameter that the extension creates
  // reads, as `kube-details`, the parameter of the details of the host.
  params: observable.map<string, string>({}, { deep: false }),
  // `hideDetails` of the extension API, which takes `kube-details` out of the address: since 2.2.0 the host writes no
  // empty value of it
  // (freelens:packages/core/src/renderer/components/kube-detail-params/get-details-url.injectable.ts:24-30).
  hideDetails: vi.fn(() => {
    runInAction(() => host.params.delete("kube-details"));
  }),
  // The rows that the virtual list of a table draws, by their ids, of those that it has: all of them unless a test
  // gives the window of the list.
  drawnRows: undefined as ((ids: readonly string[]) => readonly string[]) | undefined,
  // The virtual lists of the tables mounted, each of which draws its rows again when it is told to.
  lists: new Set<() => void>(),
  // A scroll of the virtual lists to another window of rows: each draws the rows of that window again, as the virtual
  // list of the host does on a scroll, with no render of the page that holds it.
  scrollRows(window: (ids: readonly string[]) => readonly string[]) {
    host.drawnRows = window;
    for (const draw of host.lists) draw();
  },
  // While set, a `loadAll` of a store of the extension's own class waits for it before it reads, as a list of the
  // host waits for its answer; `deferLoads` sets it and gives the function that lets the loads end.
  loadGate: undefined as Promise<void> | undefined,
  // The same for the stores of one API alone, by its base, as the read of the providers that a case makes end last
  // (SPEC-0006, P20); `deferLoadsOf` sets it.
  loadGates: new Map<string, Promise<void>>(),
  deferLoadsOf(apiBase: string): () => void {
    let release = () => undefined as void;

    host.loadGates.set(
      apiBase,
      new Promise<void>((resolve) => {
        release = resolve;
      }),
    );
    return () => {
      host.loadGates.delete(apiBase);
      release();
    };
  },
  deferLoads(): () => void {
    let release = () => undefined as void;

    host.loadGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    return () => {
      host.loadGate = undefined;
      release();
    };
  },
  reset() {
    runInAction(() => {
      host.apis.clear();
      host.crdStore.isLoaded = false;
      host.crdStore.failedLoading = false;
      host.crdStore.items = [];
      host.namespaceStore.items = [];
      host.enabledExtensions.clear();
      host.overview.style = "charts";
      host.theme.colors = { ...THEME_COLORS };
    });
    host.activeCluster = FRAME_CLUSTER;
    host.setClusters([]);
    host.getResource.mockReset();
    // The instances too: a class of `Ipc` may keep a state, which is of one case.
    StubSingleton.instances.clear();
    host.ipc.handlers.clear();
    host.ipc.listeners.clear();
    host.ipc.sent.length = 0;
    host.invoke.mockReset();
    host.catalogSources.clear();
    host.navigateWindow.mockReset();
    host.confirmDialogs.length = 0;
    host.extensionFolder = "";
    kubernetesClusterCategory.removeAllListeners();
    host.notifications.length = 0;
    host.requests.length = 0;
    host.answer.mockReset();
    host.stores.clear();
    host.cluster.clear();
    host.crdGet.mockReset();
    host.crdList.mockReset();
    host.context = newContext();
    host.registerStore.mockReset();
    host.builtApis.length = 0;
    host.layoutMounts = 0;
    host.navigate.mockReset();
    host.showDetails.mockReset();
    host.navigateExtension.mockClear();
    host.history.length = 0;
    runInAction(() => host.params.clear());
    host.hideDetails.mockClear();
    host.drawnRows = undefined;
    host.loadGate = undefined;
    host.loadGates.clear();
  },
  registerApi(api: StubApi, store?: unknown) {
    runInAction(() => host.apis.set(api.apiBase, api));
    if (store !== undefined) host.stores.set(api.apiBase, store);
  },
};

const apiManager = {
  getApi(found: (api: StubApi) => boolean): StubApi | undefined {
    for (const api of host.apis.values()) if (found(api)) return api;
    return undefined;
  },
  getApiByKind(kind: string, apiVersion: string): StubApi | undefined {
    return apiManager.getApi((api) => api.kind === kind && api.apiVersionWithGroup === apiVersion);
  },
  getStore(api: StubApi | undefined): unknown {
    return api === undefined ? undefined : host.stores.get(api.apiBase);
  },
  registerStore: (store: unknown) => host.registerStore(store),
};

// What a client of the host rejects with: no `Error`, its words in `toString()` alone
// (freelens:packages/utility-features/json-api/src/json-api.ts:227-262, at v2.2.0).
class StubApiFailure {
  constructor(
    readonly code: number,
    private readonly text: string,
  ) {}

  toString() {
    return this.text;
  }
}

// As the host's (json-api.ts:281-302), without the causes of an `Error`.
function getStatusCode(error: unknown): number | undefined {
  if (error instanceof StubApiFailure) return error.code;

  const { kind, code } = (error ?? {}) as { kind?: unknown; code?: unknown };

  return kind === "Status" && typeof code === "number" ? code : undefined;
}

interface StubRequestInit {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

// The client of a cluster, with what the host makes of an answer (json-api.ts:119-140, 390-475): an empty body is an
// empty object, one that does not parse fails with its code, a 2xx too, and a GET answered 403 rejects with the body.
// It ends with its signal, with the error of the browser and not the reason, and has no limit of time.
function clientForCluster(cluster: string) {
  // The listeners of each answer (json-api.ts:437-481): what the client made of it, and the answer with its headers. A GET
  // answered 403 reaches none.
  const emitterOf = () => {
    const listeners: ((data: unknown, answer: { readonly status: number; readonly headers: Headers }) => void)[] = [];

    return {
      addListener: (listener: (typeof listeners)[number]) => void listeners.push(listener),
      emit: (data: unknown, { status, date }: Omit<StubAnswer, "body">) => {
        for (const listener of listeners)
          listener(data, { status, headers: new Headers(date === undefined ? {} : { date }) });
      },
    };
  };
  const onData = emitterOf();
  const onError = emitterOf();
  const send =
    (method: string) =>
    async (
      path: string,
      params: { data?: unknown; query?: Record<string, string> } = {},
      init: StubRequestInit = {},
    ) => {
      const query = new URLSearchParams(params.query).toString();
      const request: StubRequest = {
        cluster,
        method,
        url: query === "" ? path : `${path}?${query}`,
        headers: { "content-type": "application/json", ...init.headers },
        ...(params.data === undefined ? {} : { body: JSON.parse(JSON.stringify(params.data)) }),
      };

      host.requests.push(request);

      const { status, body, date } = await new Promise<StubAnswer>((resolve, reject) => {
        const abort = () => reject(new DOMException("The user aborted a request.", "AbortError"));

        if (init.signal?.aborted) abort();
        init.signal?.addEventListener("abort", abort);
        Promise.resolve(host.answer(request)).then(resolve, reject);
      });
      let data = body;

      if (typeof body === "string") {
        try {
          data = body === "" ? {} : JSON.parse(body);
        } catch {
          const failure = new StubApiFailure(status, `Response with status ${status} is not valid JSON`);

          onError.emit(failure, { status, date });
          throw failure;
        }
      }
      if (status >= 200 && status < 300) {
        onData.emit(data, { status, date });
        return data;
      }
      if (method === "GET" && status === 403) throw data;

      const failure = new StubApiFailure(status, (data as { message?: string }).message ?? "");

      onError.emit(failure, { status, date });
      throw failure;
    };

  // The answer itself (json-api.ts:327-347): the method and the body, as text, are the caller's, and a refusal is no
  // failure.
  const getResponse = async (
    path: string,
    params: { query?: Record<string, string> } = {},
    init: StubRequestInit & { method?: string; body?: string } = {},
  ) => {
    const query = new URLSearchParams(params.query).toString();
    const request: StubRequest = {
      cluster,
      method: init.method ?? "GET",
      url: query === "" ? path : `${path}?${query}`,
      headers: { "content-type": "application/json", ...init.headers },
      ...(init.body === undefined ? {} : { body: JSON.parse(init.body) }),
    };

    host.requests.push(request);

    const { status, body, headers } = await new Promise<StubAnswer>((resolve, reject) => {
      const abort = () => reject(new DOMException("The user aborted a request.", "AbortError"));

      if (init.signal?.aborted) abort();
      init.signal?.addEventListener("abort", abort);
      Promise.resolve(host.answer(request)).then(resolve, reject);
    });

    return new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json", ...headers },
    });
  };

  return {
    get: send("GET"),
    post: send("POST"),
    patch: send("PATCH"),
    del: send("DELETE"),
    getResponse,
    onData,
    onError,
  };
}

class LensExtensionKubeObject {
  apiVersion?: string;
  kind?: string;
  metadata?: StubMetadata;
  spec?: unknown;
  status?: unknown;

  constructor(data: Record<string, unknown> = {}) {
    Object.assign(this, data);
  }

  // As the host's, from the metadata.
  getName() {
    return this.metadata?.name ?? "";
  }

  // An empty namespace is undefined, as the host's.
  getNs() {
    return this.metadata?.namespace || undefined;
  }

  getId() {
    return this.metadata?.uid ?? this.metadata?.selfLink ?? "";
  }

  get selfLink() {
    return this.metadata?.selfLink ?? "";
  }

  // The owners, as the host's.
  getOwnerRefs() {
    return (this.metadata as { ownerReferences?: { kind: string; name: string }[] } | undefined)?.ownerReferences ?? [];
  }

  getCreationTimestamp() {
    return new Date(this.metadata?.creationTimestamp ?? 0).getTime();
  }

  // The name, the namespace, the id and the labels as `key=value`, as the
  // host's.
  getSearchFields() {
    const labels = Object.entries(this.metadata?.labels ?? {}).map(([key, value]) => `${key}=${value}`);

    return [this.getName(), this.getNs(), this.getId(), ...labels];
  }

  // The host finds the API of the class by its kind and one of its
  // `crd.apiVersions`, and throws when there is none.
  static getApi(this: { kind?: string; crd?: { apiVersions: string[] }; name: string }): StubApi {
    for (const apiVersion of this.crd?.apiVersions ?? []) {
      const api = apiManager.getApiByKind(this.kind ?? "", apiVersion);

      if (api) return api;
    }
    throw new Error(`API for ${this.name} is not registered. Extension won't work correctly.`);
  }

  // The host returns the store it registered for the API of the class, and
  // throws when there is none. The registry is observable, as the host's is, so
  // a component that reads it follows when a test registers an API.
  static getStore(this: typeof LensExtensionKubeObject): unknown {
    const store = apiManager.getStore(this.getApi());

    if (store === undefined)
      throw new Error(`Store for ${this.name} is not registered. Extension won't work correctly.`);
    return store;
  }
}

// The model of the Events of the host, with the names that its API is built from
// (freelens:packages/kube-object/src/specifics/events.ts:43-48, at v2.2.0).
class KubeEvent extends LensExtensionKubeObject {
  static readonly kind = "Event";
  static readonly namespaced = true;
  static readonly apiBase = "/api/v1/events";
}

// What a store of the extension's own class reads, by the base of its API: the
// objects of the cluster, in every namespace, and the failures of the lists of
// some namespaces, each with its namespace. The next load of a namespace that
// fails reports its failure through `onLoadFailure`, once, and leaves the
// objects of that namespace out of the store, as the store of the host does
// (freelens kube-object.store.ts at v2.2.0: 336-367, 406, 450-465). A test sets
// it with `host.cluster`.
interface ClusterData {
  items: unknown[];
  failures: { readonly namespace: string; readonly error: unknown }[];
}

// The options of a load that the stores of the tests read.
export interface StubLoadOptions {
  namespaces?: string[];
  reqInit?: { signal?: AbortSignal | null };
  onLoadFailure?: (error: unknown) => void;
}

// What the stores of the tests share, this file's and `FakeStore`: `isLoading`, their subscription, and `loadErrors`,
// the errors of the reads that failed, which the host keeps since 2.2.0, observable, and which its list layout draws
// (freelens kube-object.store.ts at v2.2.0: 193-226). A load sets `isLoading` and takes every error out in one step as
// it starts, before it waits, then adds each failure before it tells it (384-401): a load that a newer one replaced
// tells its failures and adds none, and an aborted one does neither (319-321, 356-358). A watch that lost its place
// reads again on its own, with no change of `isLoading`: it tells the first failure, THEN adds it, and until a read
// works it adds the same error again after each retry that fails, for a load that took it out meanwhile, and tells no
// one (833-845); the read that works takes it out and tells no one (822-832), and so does the end of the subscription
// (788-799). A test makes that read fail, fail again and work with `failReload`, `failReloadAgain` and `recoverReload`.
export abstract class WatchedStore {
  abstract readonly api: { readonly apiBase?: string };
  readonly #errors = observable.array<Error>([], { deep: false });
  readonly #loading = observable.box(false);
  #load: object | undefined;
  #reloadError: Error | undefined;

  readonly subscribe = vi.fn((opts?: unknown) => {
    const { abortController } = (opts ?? {}) as { abortController?: AbortController };
    const end = () => this.recoverReload();

    abortController?.signal.addEventListener("abort", end, { once: true });
    return end;
  });

  get isLoading(): boolean {
    return this.#loading.get();
  }

  get loadErrors(): readonly Error[] {
    return this.#errors.slice();
  }

  // Starts a load, which gives what a failure of it does and what its end does.
  protected startLoad({ reqInit, onLoadFailure }: StubLoadOptions = {}) {
    const load = {};

    this.#load = load;
    runInAction(() => {
      this.#loading.set(true);
      this.#errors.clear();
    });
    return {
      fail: (error: unknown) => {
        if (reqInit?.signal?.aborted) return;
        if (this.#load === load) {
          this.#add(error instanceof Error ? error : new Error(`Failed to load ${this.api.apiBase}`, { cause: error }));
        }
        onLoadFailure?.(error);
      },
      end: () => runInAction(() => this.#loading.set(false)),
    };
  }

  failReload(error: Error): void {
    const opts = this.subscribe.mock.lastCall?.[0] as { onLoadFailure?: (error: unknown) => void } | undefined;

    this.#reloadError = error;
    opts?.onLoadFailure?.(error);
    this.#add(error);
  }

  failReloadAgain(error: Error): void {
    this.#reloadError = error;
    this.#add(error);
  }

  recoverReload(): void {
    const error = this.#reloadError;

    this.#reloadError = undefined;
    if (error !== undefined) runInAction(() => this.#errors.remove(error));
  }

  // The host never holds the same error twice.
  #add(error: Error): void {
    if (!this.#errors.includes(error)) runInAction(() => this.#errors.push(error));
  }
}

// The value of a field of an object by its path, such as `involvedObject.uid`.
function fieldOf(object: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((value, name) => (value as Record<string, unknown> | undefined)?.[name], object);
}

// The base of the stores of the extension's own class: building one sends
// nothing, and its getter `context` gives the context of the frame. A load
// reads the objects of its namespaces from what the test set of the cluster
// (`host.cluster`), into the items of the store, as the host merges them.
class KubeObjectStore extends WatchedStore {
  readonly api: { apiBase?: string };
  readonly items = observable.array<{ metadata?: { namespace?: string; selfLink?: string } }>([], { deep: false });
  readonly #state = observable({ isLoaded: false });

  readonly loadAll = vi.fn(async (opts?: StubLoadOptions) => {
    const load = this.startLoad(opts);

    if (host.loadGate !== undefined) await host.loadGate;

    const gate = host.loadGates.get(this.api.apiBase ?? "");

    if (gate !== undefined) await gate;

    const data = host.cluster.get(this.api.apiBase ?? "");
    const namespaces = opts?.namespaces ?? [];

    // A load that the context of the frame reads over the whole cluster is one request, which the failure of the
    // namespace "" fails, and which then leaves the store with no item, as the host does (freelens kube-object.store.ts
    // at v2.2.0: 302-331); with no such failure it reads every namespace.
    // So is that of a kind with no namespace, whatever namespaces it is given (kube-object.store.ts:180-188, SPEC-0015).
    if (host.context.isLoadingAll(namespaces) || (this.api as { isNamespaced?: boolean }).isNamespaced === false) {
      const failure = (data?.failures ?? []).find((each) => each.namespace === "");

      if (data !== undefined && failure !== undefined) data.failures = data.failures.filter((each) => each !== failure);
      if (failure !== undefined) load.fail(failure.error);
      runInAction(() => {
        this.items.replace(failure === undefined ? this.#objectsOf(data?.items ?? []) : []);
        this.#state.isLoaded = true;
      });
      load.end();
      return [];
    }
    const failing = (data?.failures ?? []).filter((failure) => namespaces.includes(failure.namespace));
    const failed = new Set(failing.map((failure) => failure.namespace));

    if (data !== undefined) data.failures = data.failures.filter((failure) => !failing.includes(failure));
    for (const failure of failing) load.fail(failure.error);
    runInAction(() => {
      const read = (data?.items ?? []).filter((item) => {
        const namespace = (item as { metadata?: { namespace?: string } }).metadata?.namespace ?? "";

        return namespaces.includes(namespace) && !failed.has(namespace);
      });

      this.items.replace([
        ...this.items.filter((item) => !namespaces.includes(item.metadata?.namespace ?? "")),
        ...this.#objectsOf(read),
      ]);
      this.#state.isLoaded = true;
    });
    load.end();
    return [];
  });

  constructor(api: { apiBase?: string }) {
    super();
    this.api = api;
    host.builtStores.push(this);
  }

  // The objects that a list gives, each built with the class of the objects of its API when the API has one, as the
  // API of the host builds them (freelens kube-api.ts at v2.2.0: 624-650); as they are otherwise.
  // The objects of a list keep, of what the cluster holds, those that match the label selector and the field selector
  // of the query of the store, as the API server answers a list with one: `key` or `key=value` for a label (SPEC-0006,
  // H15), and `path=value` for a field, each path of an object that a case gives (SPEC-0017, E6).
  #objectsOf(items: readonly unknown[]): never[] {
    const { objectConstructor } = this.api as { objectConstructor?: new (data: unknown) => unknown };
    const { labelSelector, fieldSelector } =
      (this as { readonly query?: { readonly labelSelector?: string; readonly fieldSelector?: string } }).query ?? {};
    const [key, value] = labelSelector?.split("=") ?? [];
    const fields = (fieldSelector?.split(",") ?? []).map((field) => field.split("="));
    const selected = items.filter((item) => {
      const labels = (item as { metadata?: { labels?: Record<string, string> } }).metadata?.labels ?? {};

      return (
        (key === undefined || (Object.hasOwn(labels, key) && (value === undefined || labels[key] === value))) &&
        fields.every(([path, wanted]) => fieldOf(item, path) === wanted)
      );
    });

    return (
      objectConstructor === undefined ? selected : selected.map((item) => new objectConstructor(item))
    ) as never[];
  }

  get context() {
    return host.context;
  }

  get isLoaded() {
    return this.#state.isLoaded;
  }

  get failedLoading() {
    return false;
  }

  get contextItems() {
    return [...this.items];
  }

  getByPath(path: string) {
    return this.items.find((item) => item.metadata?.selfLink === path);
  }
}

// The options of a watch that the API of the tests reads, and what it keeps of each watch: the address that the host
// would send it to, its options, and whether it has ended, by the function that it gave or by the controller of its
// caller.
export interface StubWatchOptions {
  readonly namespace?: string;
  readonly query?: Record<string, unknown>;
  readonly resourceVersionKey?: string;
  readonly abortController?: AbortController;
  readonly callback?: (event: unknown, answer: unknown) => void;
}

export interface StubWatch {
  readonly url: string;
  readonly options: StubWatchOptions;
  ended: boolean;
}

interface StubKubeApiOptions {
  objectConstructor?: { kind?: string; namespaced?: boolean; apiBase?: string };
  autoRegister?: boolean;
}

// The object that the `KubeApi` of the extension API builds, of a class of the host (SPEC-0006, H13): its kind, its
// base, the resource version that its last list or watch event kept for each namespace, and the address of a watch,
// built as the host builds it, the query of the listing with `watch` and the resource version, that of the key given
// when there is one, as for the watch of one object, else that of the namespace, then the query given, its label
// selector joined (freelens kube-api.ts at v2.2.0: 553-564, 590-600, 926-932). A watch sends nothing and waits: a test
// answers it through the callback of its options (934-1169). The store of the tests asks for none as it is subscribed,
// where that of the host does, so a test that needs one asks the API itself.
class StubKubeApi {
  readonly kind: string;
  readonly apiBase: string;
  readonly isNamespaced: boolean;
  readonly apiVersionWithGroup: string;
  readonly objectConstructor: StubKubeApiOptions["objectConstructor"];
  // The watches that were asked of the API, in their order.
  readonly watches: StubWatch[] = [];
  readonly #resourceVersions = new Map<string, string>();

  constructor({ objectConstructor }: StubKubeApiOptions) {
    this.objectConstructor = objectConstructor;
    this.kind = objectConstructor?.kind ?? "";
    this.apiBase = objectConstructor?.apiBase ?? "";
    this.isNamespaced = objectConstructor?.namespaced ?? false;

    const [, prefix, ...rest] = this.apiBase.split("/");

    this.apiVersionWithGroup = (prefix === "api" ? rest.slice(0, 1) : rest.slice(0, 2)).join("/");
  }

  getResourceVersion(namespace = ""): string {
    return this.#resourceVersions.get(namespace) ?? "";
  }

  setResourceVersion(namespace = "", resourceVersion: string): void {
    this.#resourceVersions.set(namespace, resourceVersion);
  }

  getWatchUrl(namespace?: string, query: Record<string, unknown> = {}, resourceVersionKey?: string): string {
    const segments = this.apiBase.split("/");
    const resource = segments.pop() ?? "";
    const path =
      this.isNamespaced && namespace !== undefined && namespace !== ""
        ? [...segments, "namespaces", namespace, resource].join("/")
        : this.apiBase;
    const resourceVersion = this.getResourceVersion(resourceVersionKey ?? namespace);
    const entries = Object.entries({ watch: 1, resourceVersion, ...query })
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, Array.isArray(value) ? value.join(",") : String(value)]);

    return `${path}?${new URLSearchParams(entries).toString()}`;
  }

  watch(options: StubWatchOptions = {}): () => void {
    const url = this.getWatchUrl(options.namespace, options.query, options.resourceVersionKey);
    const watch: StubWatch = { url, options, ended: false };
    const end = () => {
      watch.ended = true;
    };

    options.abortController?.signal.addEventListener("abort", end, { once: true });
    this.watches.push(watch);
    return end;
  }
}

// The host's store loads the saved model with `fromStore()` and saves it
// whenever `toJSON()` changes, through a `reaction`. The stub keeps nothing; a
// test that needs that behaviour sets up the reaction itself.
class ExtensionStore<M extends object> {
  constructor(_params: { configName: string; defaults: M }) {}
}

interface StubItem {
  getId(): string;
}

interface StubListStore {
  readonly isLoaded: boolean;
  readonly failedLoading: boolean;
  readonly loadErrors?: readonly Error[];
  readonly contextItems: StubItem[];
  getTotalCount(): number;
  pickOnlySelected(items: StubItem[]): StubItem[];
  removeItems?: (items: StubItem[]) => Promise<void>;
  removeSelectedItems?: () => Promise<void>;
}

interface HeaderPlaceholders {
  title?: React.ReactNode;
  info?: React.ReactNode;
  filters?: React.ReactNode;
  searchProps?: { autoFocus?: boolean; placeholder?: string };
}

interface StubListLayoutProps {
  store: StubListStore;
  dependentStores?: StubListStore[];
  subscribeStores?: boolean;
  items?: StubItem[];
  isReady?: boolean;
  isSelectable?: boolean;
  renderHeaderTitle?: React.ReactNode;
  customizeHeader?: ((placeholders: HeaderPlaceholders) => HeaderPlaceholders) | undefined;
  tableProps?: { noItems?: React.ReactNode; sortByDefault?: { sortBy?: string; orderBy?: string } };
  renderTableContents: (item: StubItem) => React.ReactNode[];
  renderItemMenu?: (item: StubItem) => React.ReactNode;
  addRemoveButtons?: { onRemove?: () => void; onAdd?: () => void; addTooltip?: React.ReactNode };
  hasDetailsView?: boolean;
  onDetails?: (item: StubItem) => void;
}

// The mark that the list layout of the host draws for the reads that failed, from the `loadErrors` of the stores that
// it loads itself, again as they change and with no render of the page
// (freelens:packages/core/src/renderer/components/kube-object-list-layout/kube-object-list-layout.tsx:110-136, at
// v2.2.0): with no text here, the messages in `data-errors`.
const LoadErrors = observer(({ stores }: { stores: readonly StubListStore[] }) => {
  const errors = stores.flatMap((store) => store.loadErrors ?? []);

  if (errors.length === 0) return null;
  return React.createElement("i", {
    className: "load-error",
    "data-testid": "kube-object-list-layout-load-errors",
    "data-errors": errors.map((error) => error.message).join("\n"),
  });
});

// The parts of the host's list layout where it calls back into the extension
// or decides from the props of a page: the header, with the count that the
// store gives followed by the mark of the reads that failed and by a mark of
// the host, and the search, which takes the focus when it mounts unless its
// `autoFocus` is false (header.tsx:89 and input/search-input.tsx:28, at
// v2.2.0), through the customizers of the page; the rows of `items`, else of
// the `contextItems` of the store, with the cells that `renderTableContents`
// gives from its own render, a child of the page; with no row, the `noItems` of
// `tableProps`, else the spinner while it is not ready and its empty list once
// it is; and the remove button, for a list that offers a selection alone since
// 2.2.0, from the selection of the store among the rows, the props of the page
// spread over its own
// (freelens:packages/core/src/renderer/components/item-object-list/content.tsx:457-480,
// 571-602, at v2.2.0); the cell of the menu, which the header always has and
// each row has when the page gives a `renderItemMenu` (content.tsx:382-386,
// 532-534). Its calls are recorded, so that a test reads the props a page gave,
// and its mounts are counted, since the host subscribes the stores of a layout
// when it mounts (kube-object-list-layout.tsx:151-170). It subscribes nothing:
// the subscription is the host's.
const KubeObjectListLayout = vi.fn((props: StubListLayoutProps) => {
  const { store, items, isReady, renderHeaderTitle, customizeHeader, tableProps, renderTableContents } = props;
  const { renderItemMenu, onDetails, hasDetailsView = true, isSelectable = true } = props;
  const { dependentStores = [], subscribeStores = true } = props;
  const rows = items ?? store.contextItems;

  React.useEffect(() => {
    host.layoutMounts++;
  }, []);

  const count = store.getTotalCount();
  const initial: HeaderPlaceholders = {
    title: React.createElement("h5", null, renderHeaderTitle),
    // The namespace filter of the host, in the header of the list of a namespaced kind (SPEC-0006, H9).
    filters: React.createElement("div", { "data-testid": "host-list-namespace-filter" }),
    info: React.createElement(
      React.Fragment,
      null,
      count === 1 ? `${count} item` : `${count} items`,
      React.createElement(LoadErrors, { stores: subscribeStores ? [...new Set([store, ...dependentStores])] : [] }),
      React.createElement("span", { "data-testid": "host-mark" }, "mark of the host"),
    ),
    searchProps: { placeholder: "Search..." },
  };
  const header = [customizeHeader]
    .flat()
    .reduce<HeaderPlaceholders>(
      (placeholders, customize) => (customize === undefined ? placeholders : customize(placeholders)),
      initial,
    );
  const selected = store.pickOnlySelected(rows);
  const removal: NonNullable<StubListLayoutProps["addRemoveButtons"]> = {
    onRemove:
      isSelectable && (store.removeItems || store.removeSelectedItems) && selected.length > 0
        ? () => undefined
        : undefined,
    ...props.addRemoveButtons,
  };
  const ready = isReady ?? store.isLoaded;
  const empty =
    tableProps?.noItems ??
    React.createElement("div", { "data-testid": ready ? "host-no-items" : "host-spinner" }, ready ? "No items" : "");

  return React.createElement(
    "div",
    { "data-testid": "host-layout" },
    React.createElement(
      "div",
      { "data-testid": "host-header" },
      header.title,
      header.filters,
      header.info,
      React.createElement("input", { "data-testid": "host-search", autoFocus: true, ...header.searchProps }),
      React.createElement("div", { "data-testid": "host-head-menu" }),
    ),
    rows.length === 0
      ? empty
      : rows.map((item) =>
          React.createElement(
            "div",
            {
              key: item.getId(),
              // The class of a row of the host, by which the readers of the sessions find it, as they find its cells
              // by theirs.
              className: "TableRow",
              "data-testid": "host-row",
              // A row opens the details, and stops the click as it handles it
              // (freelens:packages/core/src/renderer/components/item-object-list/content.tsx).
              onClick: hasDetailsView
                ? (event: React.MouseEvent) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onDetails?.(item);
                  }
                : undefined,
            },
            ...renderTableContents(item).map((cell, index) =>
              React.createElement("div", { key: index, className: "TableCell" }, cell),
            ),
            renderItemMenu === undefined
              ? null
              : React.createElement(
                  "div",
                  { key: "menu", className: "TableCell menu", "data-testid": "host-row-menu" },
                  renderItemMenu(item),
                ),
          ),
        ),
    removal.onRemove === undefined ? null : React.createElement("button", { "data-testid": "host-remove" }, "Remove"),
    removal.onAdd === undefined
      ? null
      : React.createElement(
          "button",
          { type: "button", "data-testid": "host-add", onClick: removal.onAdd },
          React.createElement("i", { className: "material" }, "add"),
          removal.addTooltip,
        ),
  );
});

// The tooltip of a component of the host, hidden next to it, which a test
// finds by the test id of the component and `-tooltip`.
function tooltipOf(tooltip: React.ReactNode, testId: string | undefined) {
  return tooltip === undefined || tooltip === null
    ? null
    : React.createElement("span", { hidden: true, "data-testid": testId && `${testId}-tooltip` }, tooltip);
}

// A component of the host that renders its label, or its children, in a block,
// whatever its tooltip is, and what a test looks for in it: whether a click
// expands it, which the host does when its content does not fit, and its
// tooltip.
function Labelled(props: {
  label?: React.ReactNode;
  children?: React.ReactNode;
  tooltip?: React.ReactNode;
  expandable?: boolean;
  "data-testid"?: string;
}) {
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      "div",
      { "data-testid": props["data-testid"], "data-expandable": String(props.expandable ?? true) },
      props.label,
      props.children,
    ),
    tooltipOf(props.tooltip, props["data-testid"]),
  );
}

interface StubDrawerProps {
  open: boolean;
  title: React.ReactNode;
  onClose?: () => void;
  toolbar?: React.ReactNode;
  children?: React.ReactNode;
  "data-testid"?: string;
  testIdForClose?: string;
}

// The drawer of the host as the details of a page use it: its title, its
// close icon, and its children while it is open; it closes on its icon, on
// Escape through a listener on the window, and on a click that the window
// receives outside every drawer, unless the press of that click was in it or
// the click was handled (freelens:packages/core/src/renderer/components/drawer/drawer.tsx).
class Drawer extends React.Component<StubDrawerProps> {
  #root: HTMLElement | null = null;
  #pressed: EventTarget | null = null;

  componentDidMount() {
    window.addEventListener("mousedown", this.#onPress);
    window.addEventListener("click", this.#onClick);
    window.addEventListener("keydown", this.#onKey);
  }

  componentWillUnmount() {
    window.removeEventListener("mousedown", this.#onPress);
    window.removeEventListener("click", this.#onClick);
    window.removeEventListener("keydown", this.#onKey);
  }

  #close = () => {
    if (this.props.open) this.props.onClose?.();
  };

  #onPress = (event: MouseEvent) => {
    if (this.props.open) this.#pressed = event.target;
  };

  #onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const pressedInside = this.#pressed instanceof Node && this.#root?.contains(this.#pressed);

    this.#pressed = null;
    if (!this.props.open || event.defaultPrevented || pressedInside) return;
    if (target.isConnected && !target.closest(".Drawer")) this.#close();
  };

  #onKey = (event: KeyboardEvent) => {
    if (this.props.open && event.code === "Escape") this.#close();
  };

  render() {
    if (!this.props.open) return null;
    return React.createElement(
      "div",
      {
        className: "Drawer",
        "data-testid": this.props["data-testid"],
        ref: (element: HTMLElement | null) => {
          this.#root = element;
        },
      },
      React.createElement(
        "div",
        { className: "drawer-title" },
        React.createElement("div", { "data-testid": "host-drawer-title" }, this.props.title),
        this.props.toolbar,
        React.createElement("i", {
          role: "button",
          tabIndex: 0,
          "data-testid": this.props.testIdForClose,
          onClick: this.#close,
        }),
      ),
      React.createElement("div", { "data-testid": "host-drawer-content" }, this.props.children),
    );
  }
}

// An item of the drawer with the classes that the host gives it (drawer-item.tsx): `DrawerItem` with the class of the
// view, then its name and its value. Its calls are recorded, so that a case can make the item of a row throw.
const DrawerItem = vi.fn(
  (props: {
    name?: React.ReactNode;
    hidden?: boolean;
    className?: string;
    children?: React.ReactNode;
    "data-testid"?: string;
  }) => {
    if (props.hidden) return null;
    return React.createElement(
      "div",
      {
        "data-testid": props["data-testid"],
        "data-drawer-item": "",
        className: ["DrawerItem", props.className].filter(Boolean).join(" "),
      },
      React.createElement("span", { "data-drawer-item-name": "", className: "name" }, props.name),
      React.createElement("span", { className: "value" }, props.children),
    );
  },
);

function DrawerTitle(props: { children?: React.ReactNode }) {
  return React.createElement("h6", null, props.children);
}

// The link of the host, which navigates in the frame unless its click is
// handled.
function MaybeLink(props: { to?: string; children?: React.ReactNode; onClick?: (event: React.MouseEvent) => void }) {
  if (props.to === undefined) return React.createElement(React.Fragment, null, props.children);
  return React.createElement(
    "a",
    {
      href: props.to,
      onClick: (event: React.MouseEvent) => {
        props.onClick?.(event);
        event.preventDefault();
        host.navigate(props.to ?? "");
      },
    },
    props.children,
  );
}

// The metadata of the host: the fields it shows, in its order, but those of
// `hideFields`, whose default is the three it hides, named in `data-fields`;
// the name as text, and the namespace and each owner as a link to the details
// of the host, as the host links them
// (freelens:packages/core/src/renderer/components/kube-object-meta/kube-object-meta.tsx).
const HOST_META_FIELDS = [
  "creationTimestamp",
  "deletionTimestamp",
  "name",
  "namespace",
  "uid",
  "selfLink",
  "resourceVersion",
  "labels",
  "annotations",
  "finalizers",
  "ownerReferences",
  "managedFields",
];

const KubeObjectMeta = vi.fn(
  (props: {
    object: {
      getName(): string;
      getNs(): string | undefined;
      getOwnerRefs(): { kind: string; name: string }[];
      metadata?: { managedFields?: { manager?: string; fieldsV1?: unknown }[] };
    };
    hideFields?: string[];
  }) => {
    const hidden = props.hideFields ?? ["uid", "resourceVersion", "selfLink"];
    const shown = HOST_META_FIELDS.filter((field) => !hidden.includes(field));
    const namespace = props.object.getNs();
    const owners = props.object.getOwnerRefs();

    return React.createElement(
      "div",
      { "data-testid": "host-meta", "data-fields": shown.join(" ") },
      shown.includes("name") ? React.createElement("span", null, props.object.getName()) : null,
      namespace === undefined || !shown.includes("namespace")
        ? null
        : React.createElement("a", { href: `?kube-details=/api/v1/namespaces/${namespace}` }, namespace),
      !shown.includes("ownerReferences")
        ? null
        : owners.map((owner) =>
            React.createElement(
              "a",
              { key: owner.name, href: `?kube-details=${owner.kind}/${owner.name}` },
              owner.name,
            ),
          ),
      // The host opens each entry, on a click, to its `fieldsV1` as YAML; here each is open.
      !shown.includes("managedFields")
        ? null
        : (props.object.metadata?.managedFields ?? []).map((entry, index) =>
            React.createElement("pre", { key: index }, `${entry.manager} ${JSON.stringify(entry.fieldsV1)}`),
          ),
    );
  },
);

interface StubTableProps {
  children?: React.ReactNode;
  className?: string;
  selectable?: boolean;
  virtual?: boolean;
  items?: { getId(): string }[];
  getTableRow?: (uid: string) => React.ReactElement | null | undefined;
  selectedItemId?: string;
}

// The table of the host (freelens:packages/core/src/renderer/components/table/table.tsx): an element with its classes
// alone, the head that the page gives it, and its rows, which are the elements of the type `TableRow` that it is given:
// of any other child, a component around a `TableRow` among them, it draws nothing (table.tsx:263 at v2.2.0). With
// `virtual`, they are the rows that `getTableRow` gives for its items, inside the virtual list of the host, an element
// of the class `VirtualList`, which takes the class of the table too, around the element of the list that scrolls, of
// the class `list` (freelens:packages/core/src/renderer/components/virtual-list/virtual-list.tsx). The virtual list
// draws the rows of its window, all of them here unless a test gives the window (`host.drawnRows`), and draws them
// again on its own when a test scrolls it (`host.scrollRows`). The `Table` of the extension API is the table of the
// host given its dependencies by `withInjectables`, which renders it with the props that a layout effect of its own
// stored (freelens:packages/core/src/renderer/components/table/table.tsx:316-323; `withInjectables` of
// @ogre-tools/injectable-react 27.0.0, the version of the catalog of Freelens), so the table draws what a render of a
// page gives it in the commit after that render, and its head with its rows; so does the stub. Its calls are recorded,
// one for each render of the page, so that a test reads the props that a page gave at each render. It drops the test
// id that a view gives a table, as the host does, so that a case finds a table where a session does, by an element
// around it (`freelens-extensions.test.ts`).
const Table = vi.fn((props: StubTableProps) =>
  React.createElement(DrawnLater<StubTableProps>, { drawn: DrawnTable, props }),
);

// What a component of the host given its dependencies by `withInjectables` draws: the props of the last render of the
// view, which a layout effect stores. The table is drawn by one that renders again only when they change, as the table
// of the host, an observer, does.
function DrawnLater<P extends object>({ drawn, props }: { drawn: React.ComponentType<P>; props: P }) {
  const [given, setGiven] = React.useState<P | undefined>(undefined);

  React.useLayoutEffect(() => {
    setGiven(props);
  }, [props]);
  return given === undefined ? null : React.createElement(drawn, given);
}

const DrawnTable = React.memo((props: StubTableProps) => {
  const { children, className, selectable, virtual, items = [], getTableRow, selectedItemId } = props;
  const [, draw] = React.useReducer((count: number) => count + 1, 0);

  React.useEffect(() => {
    host.lists.add(draw);
    return () => {
      host.lists.delete(draw);
    };
  }, []);
  const content = React.Children.toArray(children) as React.ReactElement[];
  const head = content.filter((child) => child.type === TableHead);
  const ids = items.map((item) => item.getId());
  const drawn = host.drawnRows === undefined ? ids : host.drawnRows(ids);
  const rows = virtual
    ? React.createElement(
        "div",
        {
          key: "virtual-list",
          className: ["VirtualList", className].filter(Boolean).join(" "),
          "data-selected-item-id": selectedItemId,
        },
        React.createElement(
          "div",
          { className: "list" },
          drawn.map((id) => getTableRow?.(id) ?? null),
        ),
      )
    : content.filter((child) => child.type === TableRow);

  return React.createElement(
    "div",
    {
      className: ["Table", className, selectable ? "selectable" : "", virtual ? "virtual" : ""]
        .filter(Boolean)
        .join(" "),
      "data-host-table": "",
    },
    ...head,
    rows,
  );
});

interface StubErrorBoundaryProps {
  children?: React.ReactNode;
  resetKey?: string;
}

// The boundary of the host around the children that a view gives it
// (freelens:packages/ui-components/error-boundary/src/error-boundary.tsx:22-138, at v2.2.0): what they throw as React
// renders them, on an element of the class `ErrorBoundary`, here its text alone, until a new `resetKey`. It logs
// nothing of its own. The host gives it its dependencies by `withInjectables`, as the table, so it draws its children,
// and those of each later render of the view, one commit late: an effect of the view around it that reads their
// elements runs before they are drawn.
function ErrorBoundary(props: StubErrorBoundaryProps) {
  return React.createElement(DrawnLater<StubErrorBoundaryProps>, { drawn: DrawnErrorBoundary, props });
}

class DrawnErrorBoundary extends React.Component<StubErrorBoundaryProps, { error?: unknown; resetKey?: string }> {
  state: { error?: unknown; resetKey?: string } = {};

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  static getDerivedStateFromProps(props: StubErrorBoundaryProps, state: { resetKey?: string }) {
    return props.resetKey === state.resetKey ? null : { error: undefined, resetKey: props.resetKey };
  }

  render() {
    const { error } = this.state;

    if (error === undefined) return this.props.children;
    return React.createElement("div", { className: "ErrorBoundary" }, String(error));
  }
}

interface StubDialogProps {
  isOpen?: boolean;
  pinned?: boolean;
  close?: () => void;
  "data-testid"?: string;
  children?: React.ReactNode;
}

// The dialog of the host with no animation (freelens:packages/core/src/renderer/components/dialog/dialog.tsx, at
// v2.2.0): in a portal on the body, it closes on Escape, through a listener on the body that stops the key there, on a
// click outside its content and at any change of the address, which the stub takes from the parameters of the page. It
// has no role, no trap and no return of the focus, and it stops every click, so that a drawer under it stays open. One
// that is `pinned` hears neither the Escape nor the click outside (dialog.tsx:131-150).
class Dialog extends React.Component<StubDialogProps, { isOpen: boolean }> {
  state = { isOpen: this.props.isOpen ?? false };
  #root = React.createRef<HTMLDivElement>();
  #content = React.createRef<HTMLDivElement>();
  #stopFollowing = () => undefined as void;

  componentDidMount() {
    this.#root.current?.addEventListener("click", this.#onClick);
    document.body.addEventListener("keydown", this.#onKey);
    this.#stopFollowing = reaction(
      () => JSON.stringify([...host.params.entries()]),
      () => this.#close(),
    );
  }

  componentWillUnmount() {
    this.#root.current?.removeEventListener("click", this.#onClick);
    document.body.removeEventListener("keydown", this.#onKey);
    this.#stopFollowing();
  }

  #close = () => {
    this.setState({ isOpen: false });
    this.props.close?.();
  };

  #onKey = (event: KeyboardEvent) => {
    if (this.props.pinned || event.code !== "Escape") return;
    this.#close();
    event.stopPropagation();
  };

  #onClick = (event: MouseEvent) => {
    if (this.props.pinned || this.#content.current?.contains(event.target as Node)) return;
    this.#close();
    event.stopPropagation();
  };

  render() {
    if (!this.state.isOpen) return null;
    return createPortal(
      React.createElement(
        "div",
        {
          ref: this.#root,
          className: "Dialog",
          "data-testid": this.props["data-testid"],
          onClick: (event: React.MouseEvent) => event.stopPropagation(),
        },
        React.createElement("div", { ref: this.#content, className: "dialog-content" }, this.props.children),
      ),
      document.body,
    );
  }
}

// The button of the host (freelens:packages/ui-components/button/src/button.tsx, at v2.2.0): of type "button" unless it
// is given another, and one that is `waiting` still answers a click and a key.
function Button(props: {
  label?: React.ReactNode;
  waiting?: boolean;
  primary?: boolean;
  plain?: boolean;
  className?: string;
  children?: React.ReactNode;
  [attribute: string]: unknown;
}) {
  const { label, waiting, primary, plain, className, children, ...rest } = props;

  return React.createElement(
    "button",
    {
      type: "button",
      ...rest,
      className: ["Button", className, primary ? "primary" : "", plain ? "plain" : ""].filter(Boolean).join(" "),
      "data-waiting": waiting === undefined ? undefined : String(waiting),
    },
    label,
    children,
  );
}

// The box of the host (freelens:packages/core/src/renderer/components/checkbox/checkbox.tsx, at v2.2.0). Its sheet gives
// the input itself `display: none`, which no test here sees.
function Checkbox(props: {
  label?: React.ReactNode;
  className?: string;
  value?: boolean;
  disabled?: boolean;
  onChange?: (value: boolean, event: React.ChangeEvent<HTMLInputElement>) => void;
  [attribute: string]: unknown;
}) {
  const { label, className, value, disabled, onChange, ...rest } = props;

  return React.createElement(
    "label",
    { className: ["Checkbox", className].filter(Boolean).join(" ") },
    React.createElement("input", {
      ...rest,
      type: "checkbox",
      checked: value,
      disabled,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange?.(event.target.checked, event),
    }),
    React.createElement("i", { className: "check-icon" }),
    React.createElement("span", { className: "label" }, label),
  );
}

// The choice of the host (freelens:packages/core/src/renderer/components/radio/radio.tsx, at v2.2.0): the label of the one
// that is chosen is no stop of Tab, and an Enter or a Space on a label clicks it and goes no further. Its sheet gives the
// input `display: none`, which no test here sees.
interface StubRadioGroup {
  value?: unknown;
  disabled: boolean;
  onSelect: (value: unknown) => void;
}

const RadioGroupContext = React.createContext<StubRadioGroup>({ disabled: false, onSelect: () => undefined });

function RadioGroup(props: {
  className?: string;
  value?: unknown;
  asButtons?: boolean;
  disabled?: boolean;
  // `never`, so that a form gives a function of its own type, as with the group of the host.
  onChange: (value: never) => void;
  children?: React.ReactNode;
}) {
  const { className, value, asButtons, disabled = false, onChange, children } = props;
  const context = { value, disabled, onSelect: onChange as (value: unknown) => void };

  return React.createElement(
    "div",
    { className: ["RadioGroup", asButtons ? "buttonsView" : "", className].filter(Boolean).join(" ") },
    React.createElement(RadioGroupContext, { value: context }, children),
  );
}

function Radio(props: { className?: string; label: React.ReactNode; value: unknown; disabled?: boolean }) {
  const { className, label, value, disabled = false } = props;
  const group = React.useContext(RadioGroupContext);
  const checked = group.value === value;
  const off = disabled || group.disabled;

  return React.createElement(
    "label",
    {
      className: ["Radio", className, checked ? "checked" : "", off ? "disabled" : ""].filter(Boolean).join(" "),
      tabIndex: checked ? undefined : 0,
      onKeyDown: (event: React.KeyboardEvent<HTMLLabelElement>) => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.currentTarget.click();
        event.preventDefault();
      },
    },
    React.createElement("input", {
      type: "radio",
      checked,
      disabled: off,
      onChange: () => group.onSelect(value),
    }),
    React.createElement("i", { className: "tick" }),
    label ? React.createElement("div", { className: "label" }, label) : null,
  );
}

// The field of the host (freelens:packages/core/src/renderer/components/input/input.tsx, at v2.2.0): it gives the value
// before the event, leaves the focus at an Enter unless `blurOnEnter` is false, and selects what it holds as it takes the
// focus with `autoSelectOnFocus`. The id that it is given does not reach the field (input.tsx:404-462).
function Input(props: {
  value?: string;
  blurOnEnter?: boolean;
  autoSelectOnFocus?: boolean;
  onChange?: (value: string, event: unknown) => void;
  id?: string;
  [attribute: string]: unknown;
}) {
  const { value, blurOnEnter = true, autoSelectOnFocus = false, onChange, id: _id, ...rest } = props;

  return React.createElement("input", {
    ...rest,
    value: value ?? "",
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange?.(event.target.value, event),
    onFocus: (event: React.FocusEvent<HTMLInputElement>) => {
      if (autoSelectOnFocus) event.currentTarget.select();
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (blurOnEnter && event.key === "Enter") event.currentTarget.blur();
    },
  });
}

interface StubOption {
  value: unknown;
  label: React.ReactNode;
  isDisabled?: boolean;
}

// The choice of the host, which gives the option to `onChange`, null for none
// (freelens:packages/core/src/renderer/components/select/select.tsx, at v2.2.0): here a `select` of the browser, whose
// entries have the index of their option as their value, since that of an option can be of any type.
function Select(props: {
  id?: string;
  value?: unknown;
  options: readonly (StubOption | { label: string; options: readonly StubOption[] })[];
  onChange?: (option: StubOption | null) => void;
  isDisabled?: boolean;
  placeholder?: React.ReactNode;
  [attribute: string]: unknown;
}) {
  const { id, value, options, onChange, isDisabled, placeholder } = props;
  const entries = options.flatMap((option) => ("options" in option ? option.options : [option]));
  const attributes = Object.entries(props).filter(([name]) => name.startsWith("aria-") || name.startsWith("data-"));

  return React.createElement(
    "select",
    {
      ...Object.fromEntries(attributes),
      id,
      disabled: isDisabled,
      value: String(entries.findIndex((option) => option.value === value)),
      onChange: (event: React.ChangeEvent<HTMLSelectElement>) =>
        onChange?.(entries[Number(event.target.value)] ?? null),
    },
    React.createElement("option", { value: "-1" }, placeholder ?? "Select..."),
    entries.map((option, index) =>
      React.createElement("option", { key: index, value: String(index), disabled: option.isDisabled }, option.label),
    ),
  );
}

// The choice of a namespace, whose options are the namespaces that the context of the frame holds
// (freelens:packages/core/src/renderer/components/namespaces/namespace-select.tsx, at v2.2.0).
const NamespaceSelect = observer((props: { [attribute: string]: unknown }) =>
  React.createElement(Select, {
    ...props,
    options: host.context.allNamespaces.map((name) => ({ value: name, label: name })),
  }),
);

// The icon of the host that copies a text, with its label
// (freelens:packages/core/src/renderer/components/copy-to-clipboard/copy-to-clipboard-icon.tsx, at v2.2.0).
function CopyToClipboardIcon(props: { getText: () => string; [attribute: string]: unknown }) {
  const { getText, ...rest } = props;

  return React.createElement("button", {
    type: "button",
    "aria-label": "Copy",
    ...rest,
    onClick: () => void navigator.clipboard?.writeText(getText()),
  });
}

// The tooltip of an element, by its id (freelens:packages/ui-components/tooltip/src/tooltip.tsx, at v2.2.0): it follows
// the pointer over the element alone, unless `visible` says that it shows, and is drawn in the body.
function Tooltip(props: { targetId: string; visible?: boolean; children?: React.ReactNode }) {
  const [hovered, setHovered] = React.useState(false);

  React.useEffect(() => {
    const target = document.getElementById(props.targetId);
    const enter = () => setHovered(true);
    const leave = () => setHovered(false);

    target?.addEventListener("mouseenter", enter);
    target?.addEventListener("mouseleave", leave);
    return () => {
      target?.removeEventListener("mouseenter", enter);
      target?.removeEventListener("mouseleave", leave);
    };
  }, []);

  return (props.visible ?? hovered)
    ? createPortal(React.createElement("div", { role: "tooltip" }, props.children), document.body)
    : null;
}

interface StubMenuItemProps {
  onClick?: (event: React.MouseEvent) => void;
  className?: string;
  children?: React.ReactNode;
  disabled?: boolean;
  spacer?: boolean;
  [attribute: string]: unknown;
}

// What an item asks of the menu around it: to close after a click that its handler does not prevent.
const MenuOfItem = React.createContext<{ closeAfterClick: () => void }>({ closeAfterClick: () => undefined });

// An item of a menu of the host (freelens:packages/core/src/renderer/components/menu/menu.tsx:485-568, at v2.2.0): a
// `li` with every other property, in the order of Tab unless it is `disabled`, whose click closes the menu unless the
// handler prevents the default.
class MenuItem extends React.Component<StubMenuItemProps> {
  static contextType = MenuOfItem;

  declare context: React.ContextType<typeof MenuOfItem>;
  elem: HTMLElement | null = null;

  get isFocusable(): boolean {
    return !this.props.disabled && !this.props.spacer;
  }

  render() {
    const { className, disabled, spacer, children, onClick, ...rest } = this.props;

    return React.createElement(
      "li",
      {
        tabIndex: this.isFocusable ? 0 : -1,
        ...rest,
        className: ["MenuItem", className, disabled && "disabled"].filter(Boolean).join(" "),
        onClick: (event: React.MouseEvent) => {
          if (spacer) return;
          onClick?.(event);
          if (!event.defaultPrevented) this.context.closeAfterClick();
        },
        ref: (elem: HTMLElement | null) => {
          this.elem = elem;
        },
      },
      children,
    );
  }
}

interface StubMenuActionsProps {
  id?: string;
  className?: string;
  usePortal?: boolean;
  triggerIcon: React.ReactElement<{ id?: string; className?: string }>;
  children?: React.ReactNode;
  onOpen?: () => void;
  onMenuReady?: (controls: { open: () => void; close: () => void }) => void;
  close?: () => void;
}

// The menu of the host with its trigger, an element of the page (freelens:packages/core/src/renderer/components/menu/
// menu-actions.tsx:70-130,146-235 and menu.tsx:105-143,175-191,281-341,358-376,405-456, at v2.2.0). It clones the trigger
// with its own `id`, looks it up as it mounts, and toggles at a click on it. It is not there while it is closed; the host
// keeps it for the 100 ms of its animation, which are left out. It hears the keys and the clicks on the window, on their
// way down, and the keys on its list too, so one that comes from an item is heard twice. A `close` that the page gives
// takes the place of its own, which `onMenuReady` hands over. With `usePortal`, its default, it is in the body.
class MenuActions extends React.Component<StubMenuActionsProps, { open: boolean }> {
  state = { open: false };

  private readonly id = this.props.id ?? `host-menu-${Math.random()}`;
  private opener: HTMLElement | null = null;
  private list: HTMLElement | null = null;
  private readonly items = new Map<number, MenuItem>();

  componentDidMount() {
    this.props.onMenuReady?.({ open: this.open, close: this.close });
    this.opener = document.getElementById(this.id);
    this.opener?.addEventListener("click", this.toggle);
    window.addEventListener("click", this.onClickOutside, true);
    window.addEventListener("keydown", this.onKeyDown, true);
  }

  componentWillUnmount() {
    this.opener?.removeEventListener("click", this.toggle);
    window.removeEventListener("click", this.onClickOutside, true);
    window.removeEventListener("keydown", this.onKeyDown, true);
    this.props.onMenuReady?.({ open: () => undefined, close: () => undefined });
  }

  componentDidUpdate(_props: StubMenuActionsProps, before: { open: boolean }) {
    if (!before.open && this.state.open) this.props.onOpen?.();
  }

  private readonly open = () => this.setState({ open: true });
  private readonly close = () => this.setState({ open: false });

  private readonly closeMenu = () => {
    if (this.state.open) (this.props.close ?? this.close)();
  };

  private readonly toggle = () => (this.state.open ? this.closeMenu() : this.open());

  private readonly onClickOutside = (event: MouseEvent) => {
    const target = event.target as Node;

    if (target === document.body || event.button === 2) return;
    if (!this.list?.contains(target) && !this.opener?.contains(target)) this.closeMenu();
  };

  private readonly onKeyDown = (event: KeyboardEvent | React.KeyboardEvent) => {
    if (!this.state.open) return;

    const items = [...this.items.values()].filter((item) => item.isFocusable);
    const at = items.findIndex((item) => item.elem === document.activeElement);

    switch (event.code) {
      case "Escape":
        this.closeMenu();
        break;
      case "Space":
      case "Enter":
        if (at > -1) {
          items[at].elem?.click();
          event.preventDefault();
        }
        break;
      case "ArrowUp":
        (at > -1 ? (items[at - 1] ?? items[at]) : items[0])?.elem?.focus();
        break;
      case "ArrowDown":
        (items[at + 1] ?? items[at])?.elem?.focus();
        break;
    }
  };

  private drawnMenu() {
    if (!this.state.open) return null;

    // The items alone that are children of the menu have the arrows, and no component around them.
    const items = React.Children.toArray(this.props.children).map((child, index) =>
      React.isValidElement(child) && child.type === MenuItem
        ? React.cloneElement(child as React.ReactElement<React.RefAttributes<MenuItem>>, {
            ref: (item: MenuItem | null) => {
              if (item === null) this.items.delete(index);
              else this.items.set(index, item);
            },
          })
        : child,
    );
    const menu = React.createElement(
      "ul",
      {
        id: this.props.id,
        className: ["Menu MenuActions flex", this.props.className].filter(Boolean).join(" "),
        ref: (list: HTMLElement | null) => {
          this.list = list;
        },
        onKeyDown: this.onKeyDown,
      },
      React.createElement(MenuOfItem.Provider, { value: { closeAfterClick: this.closeMenu } }, items),
    );

    return this.props.usePortal === false ? menu : createPortal(menu, document.body);
  }

  render() {
    const { triggerIcon } = this.props;
    const className = [triggerIcon.props.className, this.state.open && "active"].filter(Boolean).join(" ");

    return React.createElement(
      React.Fragment,
      null,
      React.cloneElement(triggerIcon, { id: this.id, className }),
      this.drawnMenu(),
    );
  }
}

// A class of the host with one instance for each class that extends it
// (freelens:packages/core/src/common/utils/singleton.ts, at v2.2.0).
class StubSingleton {
  static readonly instances = new Map<object, unknown>();

  static createInstance(...args: unknown[]): unknown {
    if (!StubSingleton.instances.has(this)) {
      StubSingleton.instances.set(this, new (this as unknown as new (...args: unknown[]) => unknown)(...args));
    }
    return StubSingleton.instances.get(this);
  }

  static getInstance(): unknown {
    if (!StubSingleton.instances.has(this)) throw new TypeError(`instance of ${this.name} is not created`);
    return StubSingleton.instances.get(this);
  }

  static resetInstance(): void {
    StubSingleton.instances.delete(this);
  }
}

// An entity of the catalog for a cluster, and the category whose event adds to the menu of one
// (freelens:packages/core/src/common/catalog-entities/kubernetes-cluster.ts, at v2.2.0).
class StubKubernetesCluster {
  readonly metadata: Record<string, unknown> & { uid: string; name: string };
  readonly status: Record<string, unknown>;
  readonly spec: Record<string, unknown>;
  readonly connect = vi.fn(() => Promise.resolve());
  readonly disconnect = vi.fn(() => Promise.resolve());

  constructor(data: {
    metadata: StubKubernetesCluster["metadata"];
    status: Record<string, unknown>;
    spec: Record<string, unknown>;
  }) {
    this.metadata = data.metadata;
    this.status = data.status;
    this.spec = data.spec;
  }

  getId(): string {
    return this.metadata.uid;
  }

  getName(): string {
    return this.metadata.name;
  }
}

const notify = (kind: "ok" | "error" | "info") => (message: unknown) => {
  host.notifications.push({ kind, message });
  return () => undefined;
};

// The head, the rows and the cells of the table of the host, each of which spreads every prop that it does not use on
// its element (freelens:packages/core/src/renderer/components/table/table-head.tsx, table-row.tsx, table-cell.tsx).
// Since 2.2.0 the host puts a tooltip on the title of a column that is only text; the stub draws none.
function TableHead(props: { children?: React.ReactNode; className?: string; sticky?: boolean; flat?: boolean }) {
  const { children, className, sticky, flat, ...rest } = props;

  return React.createElement(
    "div",
    { className: ["TableHead", className].filter(Boolean).join(" "), "data-host-table-head": "", ...rest },
    children,
  );
}

function TableRow(props: {
  children?: React.ReactNode;
  className?: string;
  selected?: boolean;
  nowrap?: boolean;
  testId?: string;
  "data-testid"?: string;
}) {
  const { children, className, selected, nowrap, testId, ...rest } = props;

  return React.createElement(
    "div",
    {
      className: ["TableRow", className, selected ? "selected" : ""].filter(Boolean).join(" "),
      "data-testid": testId,
      "data-host-table-row": "",
      ...rest,
    },
    children,
  );
}

function TableCell(props: { children?: React.ReactNode; className?: string; title?: React.ReactNode }) {
  const { children, className, title, ...rest } = props;

  return React.createElement(
    "div",
    { ...rest, className: ["TableCell", className].filter(Boolean).join(" ") },
    title ?? children,
  );
}

// The compact duration of the host, for the thresholds that the details name.
function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000);

  if (seconds < 120) return `${seconds}s`;
  if (seconds < 3600 * 3) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h`;
}

function Badge(props: {
  label?: React.ReactNode;
  className?: string;
  tooltip?: React.ReactNode;
  expandable?: boolean;
  "data-tone"?: string;
  "data-word"?: string;
  "data-state"?: string;
  "data-testid"?: string;
}) {
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(
      "div",
      {
        className: props.className,
        "data-tone": props["data-tone"],
        "data-word": props["data-word"],
        "data-state": props["data-state"],
        "data-testid": props["data-testid"],
        "data-expandable": String(props.expandable ?? true),
      },
      props.label,
    ),
    tooltipOf(props.tooltip, props["data-testid"]),
  );
}

interface StubIconProps {
  material?: string;
  svg?: string;
  small?: boolean;
  interactive?: boolean;
  focusable?: boolean;
  disabled?: boolean;
  tooltip?: React.ReactNode;
  onClick?: (event: React.MouseEvent) => void;
  "data-testid"?: string;
  [attribute: string]: unknown;
}

// The icon of the host (freelens:packages/ui-components/icon/src/icon.tsx): interactive with a click, which a disabled
// one drops, with a stop of Tab unless it is disabled, Enter and Space pressing it, and every other prop on its element;
// its tooltip hidden next to it.
function Icon(props: StubIconProps) {
  const { material, svg, small, interactive, focusable = true, disabled, tooltip, onClick, ...rest } = props;
  const isInteractive = interactive ?? Boolean(onClick);

  return React.createElement(
    React.Fragment,
    null,
    React.createElement("i", {
      ...rest,
      "data-icon": material ?? "svg",
      "data-disabled": disabled ? "true" : undefined,
      tabIndex: isInteractive && focusable && !disabled ? 0 : undefined,
      onClick: isInteractive ? (event: React.MouseEvent) => (disabled ? undefined : onClick?.(event)) : undefined,
      onKeyDown: isInteractive
        ? (event: React.KeyboardEvent<HTMLElement>) => {
            if (event.nativeEvent.code === "Enter" || event.nativeEvent.code === "Space") {
              event.currentTarget.click();
              event.preventDefault();
            }
          }
        : undefined,
    }),
    tooltipOf(tooltip, rest["data-testid"] as string | undefined),
  );
}

// The search of the host (freelens:packages/core/src/renderer/components/input/search-input.tsx): it takes the focus
// when it mounts unless `autoFocus` is false, and calls the `onKeyDown` of the page before its own, which clears its
// words on Escape and stops the key there.
function SearchInput(props: {
  value?: string;
  autoFocus?: boolean;
  placeholder?: string;
  onChange?: (value: string, event: unknown) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onClear?: () => void;
  "data-testid"?: string;
}) {
  const { value, autoFocus = true, placeholder = "Search...", onChange, onKeyDown, onClear } = props;

  return React.createElement("input", {
    "data-testid": props["data-testid"] ?? "host-search-input",
    "data-autofocus": String(autoFocus),
    value: value ?? "",
    autoFocus,
    placeholder,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => onChange?.(event.target.value, event),
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event);
      if (event.nativeEvent.code === "Escape") {
        if (onClear === undefined) onChange?.("", event);
        else onClear();
        event.stopPropagation();
      }
    },
  });
}

// A parameter of the address of the frame, which reads and writes the parameters that a test sets in `host.params`: an
// empty value and `clear` take it out of the address, as in the host
// (freelens:packages/core/src/renderer/navigation/page-param.ts:79-92, 121-124, at v2.2.0).
function createPageParam(init: { name: string; defaultValue?: string }) {
  const clear = () => {
    runInAction(() => host.params.delete(init.name));
  };

  return {
    name: init.name,
    get: () => host.params.get(init.name) ?? init.defaultValue,
    set: (value: string) => (value === "" ? clear() : runInAction(() => host.params.set(init.name, value))),
    clear,
  };
}

// The status card of the host (freelens:packages/core/src/renderer/components/overview-cards/status-card.tsx:38-252, at
// v2.2.0): one `<button>` with an `onClick`, else a `<section>` named by its title; its total, the sum of the counts by
// default; "N% healthy" and "N failing" as soon as one item is counted; its empty text with no item. The stub draws
// the rows of the statuses with items alone, those that a user sees: since 2.2.0 the host keeps in the card, closed and
// marked `data-collapsed`, the row and the segment of a status with none and of one no longer given, and the empty text
// while there are items. Its props are recorded, so that a case reads them as the host would receive them.
interface StubStatus {
  label: string;
  count: number;
  color: string;
  tone?: "healthy" | "neutral" | "failing";
}

const StatusCard = vi.fn(
  (props: {
    title: string;
    total?: number;
    statuses: readonly StubStatus[];
    emptyText?: string;
    noStatusText?: string;
    onClick?: () => void;
    className?: string;
    "data-testid"?: string;
  }) => {
    const statuses = props.statuses.filter((status) => status.count > 0);
    const total = props.total ?? statuses.reduce((sum, status) => sum + status.count, 0);
    const healthy = statuses.filter((status) => status.tone === "healthy").reduce((sum, s) => sum + s.count, 0);
    const failing = statuses.filter((status) => status.tone === "failing").reduce((sum, s) => sum + s.count, 0);
    const testId = props["data-testid"];
    const content = [
      React.createElement("span", { key: "title", "data-testid": `${testId}-title` }, props.title),
      React.createElement("span", { key: "total", "data-testid": `${testId}-total` }, String(total)),
      total === 0
        ? React.createElement("span", { key: "empty", "data-testid": `${testId}-empty` }, props.emptyText)
        : React.createElement(
            "span",
            { key: "share", "data-testid": `${testId}-share` },
            `${Math.round((healthy / total) * 100)}% healthy${failing > 0 ? `, ${failing} failing` : ""}`,
          ),
      React.createElement(
        "ul",
        { key: "legend" },
        statuses.map((status) =>
          React.createElement(
            "li",
            { key: status.label, "data-color": status.color, "data-tone": status.tone ?? "neutral" },
            `${status.label} ${status.count}`,
          ),
        ),
      ),
    ];

    return props.onClick === undefined
      ? React.createElement("section", { "data-testid": testId, "aria-label": props.title }, content)
      : React.createElement(
          "button",
          { type: "button", "data-testid": testId, onClick: props.onClick, className: props.className },
          content,
        );
  },
);

// The ring of the host (freelens:pie-chart.tsx:51-118): a canvas, which no key reaches, and a legend of badges. The
// datasets are recorded, so that a case reads their colors as the host would receive them.
const PieChart = vi.fn(
  (props: {
    data: { labels?: unknown[]; datasets?: { data?: unknown[]; backgroundColor?: string | string[] }[] };
    "data-testid"?: string;
  }) =>
    React.createElement(
      "div",
      { "data-testid": props["data-testid"], "data-colors": JSON.stringify(props.data.datasets?.[0]?.backgroundColor) },
      React.createElement("canvas"),
      (props.data.labels ?? []).map((label) => React.createElement("span", { key: String(label) }, String(label))),
    ),
);

// `Ipc` of the host, a singleton of each class that extends it, whose arguments and answers are copied as Electron
// copies them (freelens:packages/core/src/extensions/ipc/ipc-registrar.ts:16-33; ipc-renderer.ts; ipc-main.ts). A test
// file is main and every frame at once: each instance hears every broadcast.
class StubIpc extends StubSingleton {
  constructor(readonly extension: unknown) {
    super();
  }

  broadcast(channel: string, ...args: unknown[]) {
    host.ipc.sent.push({ way: "broadcast", channel, args });
    for (const each of [...host.ipc.listeners]) {
      if (each.channel === channel) each.listener({}, ...structuredClone(args));
    }
  }

  listen(channel: string, listener: (event: unknown, ...args: unknown[]) => void): () => void {
    const entry = { channel, listener };

    host.ipc.listeners.add(entry);
    return () => void host.ipc.listeners.delete(entry);
  }
}

class StubFrameIpc extends StubIpc {
  async invoke(channel: string, ...args: unknown[]): Promise<unknown> {
    const handler = host.ipc.handlers.get(channel);

    host.ipc.sent.push({ way: "invoke", channel, args });
    if (handler === undefined) return await host.invoke(channel, ...args);
    return structuredClone(await handler({}, ...structuredClone(args)));
  }
}

class StubMainIpc extends StubIpc {
  handle(channel: string, handler: (event: unknown, ...args: unknown[]) => unknown) {
    host.ipc.handlers.set(channel, handler);
  }
}

const catalogClusters = {
  getAllClusters: (): StubCluster[] => [...host.clusters],
  getClusterById: (id: string): StubCluster | undefined => host.clusters.find((cluster) => cluster.id === id),
};

export const Renderer = {
  Component: {
    Badge,
    Button,
    Checkbox,
    CopyToClipboardIcon,
    ConfirmDialog: { open: (params: (typeof host.confirmDialogs)[number]) => void host.confirmDialogs.push(params) },
    Dialog,
    Drawer,
    DrawerItem,
    DrawerTitle,
    ErrorBoundary,
    Icon,
    Input,
    KubeObjectAge: (props: { object: { metadata?: { creationTimestamp?: string } } }) =>
      React.createElement("div", { "data-testid": "host-age" }, props.object.metadata?.creationTimestamp),
    KubeObjectListLayout,
    KubeObjectMeta,
    LocaleDate: (props: { date: string | Date }) =>
      React.createElement("time", null, props.date instanceof Date ? props.date.toISOString() : props.date),
    MaybeLink,
    MenuActions,
    MenuItem,
    Notifications: { ok: notify("ok"), error: notify("error"), info: notify("info") },
    NamespaceSelectBadge: (props: { namespace: string }) =>
      React.createElement("div", { "data-testid": "host-namespace" }, props.namespace),
    // The namespace filter of the host, which a page puts in its header (SPEC-0006, P14; H4); a mock, so that a case
    // can make it throw.
    NamespaceSelectFilter: vi.fn((props: { id: string }) =>
      React.createElement("div", { "data-testid": "host-namespace-filter", id: props.id }),
    ),
    NamespaceSelect,
    Radio,
    RadioGroup,
    SearchInput,
    Select,
    ReactiveDuration: (props: { timestamp?: string }) =>
      React.createElement("span", { "data-testid": "host-duration" }, props.timestamp),
    Spinner: (props: { "data-testid"?: string; className?: string }) =>
      React.createElement("div", {
        "data-testid": props["data-testid"] ?? "host-cell-spinner",
        className: props.className,
      }),
    StatusCard,
    PieChart,
    Table,
    TableCell,
    TableHead,
    TableRow,
    Tooltip,
    WithTooltip: Labelled,
  },
  // The active theme, a computed of the host (SPEC-0006, H6).
  Theme: {
    activeTheme: { get: () => ({ name: "freelens", type: "dark", colors: host.theme.colors }) },
  },
  // The navigation of the frame. `getDetailsUrl` gives the parameter of the
  // details of the host alone, where the host merges it into the parameters
  // that the address already has; no case reads the others.
  Navigation: {
    getDetailsUrl: (selfLink: string) => `?kube-details=${encodeURIComponent(selfLink)}`,
    showDetails: (selfLink: string, resetSelected?: boolean) => host.showDetails(selfLink, resetSelected),
    hideDetails: () => host.hideDetails(),
    createPageParam,
    navigate: (location: string) => host.navigate(location),
  },
  // The base of the extension's own renderer: the host gives it its name, and
  // reads the registrations it holds.
  LensExtension: class LensExtension {
    readonly name: string;

    // The twenty fields of the registrations of a renderer extension of 2.2.0, each empty until the extension fills
    // it, as the host has them (freelens:packages/core/src/extensions/lens-renderer-extension.ts:60-94), so that the
    // cases of the registrations read every field from the extension that they build (SPEC-0007, P5).
    globalPages: unknown[] = [];
    clusterPages: unknown[] = [];
    clusterPageMenus: unknown[] = [];
    clusterFrameComponents: unknown[] = [];
    appPreferences: unknown[] = [];
    appPreferenceTabs: unknown[] = [];
    entitySettings: unknown[] = [];
    statusBarItems: unknown[] = [];
    kubeObjectDetailItems: unknown[] = [];
    kubeObjectMenuItems: unknown[] = [];
    kubeWorkloadsOverviewItems: unknown[] = [];
    commands: unknown[] = [];
    welcomeMenus: unknown[] = [];
    catalogEntityDetailItems: unknown[] = [];
    topBarItems: unknown[] = [];
    additionalCategoryColumns: unknown[] = [];
    customCategoryViews: unknown[] = [];
    kubeObjectHandlers: unknown[] = [];
    customResources: unknown[] = [];
    customResourceColumns: unknown[] = [];

    constructor(manifest: { name?: string } = {}) {
      this.name = manifest.name ?? "@freelensapp/capi-extension";
    }

    // Goes to a page of the extension, with its parameters.
    navigate(pageId?: string, params?: object): Promise<void> {
      return host.navigateExtension(pageId, params);
    }
  },
  // The catalog, in the frame of a cluster (SPEC-0018, H10).
  Catalog: {
    getActiveCluster: () => host.activeCluster,
    ...catalogClusters,
  },
  Ipc: StubFrameIpc,
  K8s: {
    getResource: (cluster: string, query: StubResourceQuery) => host.getResource(cluster, query),
  },
  K8sApi: {
    KubeJsonApi: { forCluster: clientForCluster },
    getStatusCode,
    LensExtensionKubeObject,
    // The model of a Node, whose registration takes its version from its base (SPEC-0023, P2).
    Node: { kind: "Node", apiBase: "/api/v1/nodes", crd: { apiVersions: ["v1"] } },
    KubeEvent,
    // Building an API of the extension's own registers it with the host, unless `autoRegister` is false. As the host
    // builds it, `KubeApi` is a function that returns an object of a class of its own, `StubKubeApi`, so that the
    // object that `new` gives a class that extends it has the prototype of that class, and a method that the subclass
    // declares is never reached (SPEC-0006, H13).
    KubeApi: function KubeApi(options: StubKubeApiOptions = {}) {
      const api = new StubKubeApi(options);

      if (options.autoRegister === false) host.ownApis.push(api);
      else host.builtApis.push(api);
      return api;
    } as unknown as new (
      options?: StubKubeApiOptions,
    ) => StubKubeApi,
    KubeObjectStore,
    apiManager,
    // The registration of a details panel for a model class, with its kind and
    // the versions of its `crd`, as the host's helper builds it.
    detailsFor: (
      model: { kind?: string; crd?: { apiVersions: string[] } },
      registration: { Details: unknown; priority?: number },
    ) => ({
      kind: model.kind,
      apiVersions: [...(model.crd?.apiVersions ?? [])],
      components: { Details: registration.Details },
      ...(registration.priority === undefined ? {} : { priority: registration.priority }),
    }),
    // The namespaces that the host holds, with their labels (SPEC-0015, P11, 5).
    get namespaceStore() {
      return host.namespaceStore;
    },
    get crdStore() {
      return host.crdStore;
    },
    crdApi: {
      get: (descriptor: { name: string }) => host.crdGet(descriptor.name),
      list: (_params: unknown, query: unknown) => host.crdList(query),
    },
  },
};

// The API of the main process that the extension uses (SPEC-0022, SPEC-0023): its lifecycle, its source of the catalog, its channels,
// the move of the window, the catalog and the client of a cluster, the same as in a frame.
export const Main = {
  LensExtension: class LensExtension {
    readonly name: string;

    constructor(manifest: { name?: string } = {}) {
      this.name = manifest.name ?? "@freelensapp/capi-extension";
    }

    getExtensionFileFolder(): Promise<string> {
      return Promise.resolve(host.extensionFolder);
    }

    addCatalogSource(id: string, source: unknown): void {
      host.catalogSources.set(id, source);
    }

    removeCatalogSource(id: string): void {
      host.catalogSources.delete(id);
    }
  },
  Ipc: StubMainIpc,
  Navigation: { navigate: (url: string) => host.navigateWindow(url) },
  Catalog: catalogClusters,
  K8sApi: { KubeJsonApi: { forCluster: clientForCluster }, getStatusCode },
};

export const Common = {
  Catalog: { KubernetesCluster: StubKubernetesCluster, kubernetesClusterCategory },
  // `Common.App.getEnabledExtensions()` reads an observable, as the list of the host does (SPEC-0028, K21).
  App: {
    getEnabledExtensions: (): string[] => [...host.enabledExtensions],
    // The overview style, observable as the host gives it (SPEC-0006, H2).
    Preferences: {
      getOverviewStyle: (): "charts" | "cards" => host.overview.style,
    },
  },
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
  Store: {
    ExtensionStore,
  },
  Util: {
    formatDuration,
  },
};

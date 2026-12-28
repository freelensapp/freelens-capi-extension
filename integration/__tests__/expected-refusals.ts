/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The refusals and the throttling that a session expects, and whether a response that Chromium reports as a failure is
// one of them (SPEC-0004, P23, P29, "Notes and deviations"), a watch among them only by the field selector of a read of
// the Events (SPEC-0017, "In Freelens", 4), the 404 of the get of one object that is not there (SPEC-0011, "The states
// that are not the happy one"), that of the metrics of the host on a cluster that serves none (SPEC-0016, "Notes and
// deviations"), the requests of the modules of Freelens dev that Chromium refuses for lack of resources (SPEC-0005,
// "Notes and deviations"), the watches of the frame of a cluster that Chromium aborts as the network of the machine
// changes under a session that expects it (SPEC-0008, "With the real project"), and the refusal of a write that a step
// makes (SPEC-0018, "Tests"), as pure data and functions, which their unit test checks with no app. The error collector
// of the sessions, in `extension-helpers.ts`, leaves out of the errors what a step expects, and counts every other. Its
// name does not match `*.tests.ts`, so Vitest does not collect it as a session.

// The prefix under which a frame of a cluster sends the requests of the API of the cluster, on its own origin
// (freelens:packages/core/src/common/vars.ts:16).
export const API_KUBE_PREFIX = "/api-kube";

/**
 * A refusal that a session expects: the 403 of a GET of the API of a cluster, at one path, sent by the frame of one
 * cluster while that frame shows one page, as Playwright last saw its address, or whatever page it shows when the
 * expectation names none. It is that of a list or of a get, never of a watch, unless the expectation says `watch`; it is
 * then that of the watch of its field selector alone.
 */
export interface ExpectedRefusal {
  /** The host of the frame of the cluster, `<id>.renderer.freelens.app` with its port. */
  readonly frameHost: string;
  /** The path of the page that the frame shows, without its query; any page when it is not given. */
  readonly page?: string;
  /** The path of the request in the API of the cluster, such as `/apis/cluster.x-k8s.io/v1beta2/clusters`. */
  readonly path: string;
  /**
   * The label selector that the request carries, when the expectation names one, as every list of the Deployments of
   * the read of the providers carries the label of a provider (SPEC-0006, H15): a request without it is no such refusal.
   */
  readonly labelSelector?: string;
  /**
   * The field selector that the request carries, when the expectation names one, as the reads of the Events carry theirs
   * (SPEC-0017, P2, P8): a request without it is no such refusal.
   */
  readonly fieldSelector?: string;
  /**
   * Whether the refusal is that of a watch, and of no list and no get, which an expectation of a watch of the Events by
   * its field selector names (SPEC-0017, "In Freelens", 4); never a watch when it is not given. With no field selector
   * such an expectation takes nothing, so that no other watch of the same path is ever left out.
   */
  readonly watch?: true;
}

/** A response that Chromium reported as a failure, as the error collector knows it when the message arrives. */
export interface FailedResponse {
  /** The status that the message gives, such as `403`. */
  readonly status: string;
  /** The address of the request, which is the location of the message. */
  readonly url: string;
  /** The methods of the requests that the renderer sent to that address, which Playwright reports before the answer. */
  readonly methods: readonly string[];
  /** The path of the page that the frame of that address showed, as Playwright last saw it, if it found the frame. */
  readonly page: string | undefined;
}

/**
 * Whether a failed response is a refusal that one of the expectations names: a 403 of the API of a cluster, under
 * its prefix, to requests that were all GETs, and never a watch, at the path, from the frame, and on the page that an
 * expectation names, or on any page when it names none.
 */
export function isExpectedRefusal(expected: readonly ExpectedRefusal[], response: FailedResponse): boolean {
  if (response.status !== "403" || !URL.canParse(response.url)) {
    return false;
  }
  if (response.methods.length === 0 || response.methods.some((method) => method !== "GET")) {
    return false;
  }

  const request = new URL(response.url);
  const watch = request.searchParams.has("watch");

  // The path in the API of the cluster, under its prefix; an address outside it has none.
  const path = request.pathname.startsWith(`${API_KUBE_PREFIX}/`)
    ? request.pathname.slice(API_KUBE_PREFIX.length)
    : undefined;

  return expected.some(
    (refusal) =>
      refusal.frameHost === request.host &&
      refusal.path === path &&
      (refusal.page === undefined || refusal.page === response.page) &&
      (refusal.labelSelector === undefined || request.searchParams.get("labelSelector") === refusal.labelSelector) &&
      (refusal.fieldSelector === undefined || request.searchParams.get("fieldSelector") === refusal.fieldSelector) &&
      // A watch only by its selector, and nothing else by an expectation of a watch (SPEC-0017, "In Freelens", 4).
      (watch ? refusal.watch === true && refusal.fieldSelector !== undefined : refusal.watch !== true),
  );
}

/**
 * An object that is not there, which a session opens by its address and whose 404 it expects (SPEC-0011, "The states that
 * are not the happy one"): that of the GET of one object by its name, never of a list and never of a watch, at one path of
 * the API of a cluster, sent by the frame of one cluster while that frame shows one page, which it always names.
 */
export interface ExpectedNotFound {
  /** The host of the frame of the cluster, `<id>.renderer.freelens.app` with its port. */
  readonly frameHost: string;
  /** The path of the page that the frame shows, without its query. */
  readonly page: string;
  /** The path of the object in the API of the cluster, that ends with its name. */
  readonly path: string;
}

// The path of one object of a namespace by its name, of a group or of the core API: a list, whose path ends with the
// plural of its kind, is none, and neither is a subresource.
const ONE_OBJECT = /^\/(?:apis\/[^/]+\/[^/]+|api\/[^/]+)\/namespaces\/[^/]+\/[^/]+\/[^/]+$/;

/**
 * Whether a failed response is the 404 that one of the expectations names: that status, of requests that were all GETs,
 * at that path, that of one object by its name, with no query, so neither a list by a selector nor a watch, from that
 * frame and on that page. Every other 404 counts.
 */
export function isExpectedNotFound(expected: readonly ExpectedNotFound[], response: FailedResponse): boolean {
  if (response.status !== "404" || !URL.canParse(response.url)) {
    return false;
  }
  if (response.methods.length === 0 || response.methods.some((method) => method !== "GET")) {
    return false;
  }

  const request = new URL(response.url);

  return (
    request.search === "" &&
    expected.some(
      ({ frameHost, page, path }) =>
        ONE_OBJECT.test(path) &&
        frameHost === request.host &&
        page === response.page &&
        request.pathname === `${API_KUBE_PREFIX}${path}`,
    )
  );
}

/**
 * An answer to a write that is no success, which one step of a session expects (SPEC-0018, "Tests", D3 to D5): that of a
 * request that is no GET, by its method, its path, which is that of the request alone, and its status, from the frame of
 * one cluster. No page is named: a step presses a button of the page that it opened itself.
 */
export interface ExpectedWriteAnswer {
  /** The host of the frame of the cluster, `<id>.renderer.freelens.app` with its port. */
  readonly frameHost: string;
  readonly method: "PATCH" | "POST" | "DELETE";
  /** The path of the request in the API of the cluster. */
  readonly path: string;
  /** Its query, such as that of a dry run, whose create goes to the same path; none when it is left out. */
  readonly query?: string;
  /** The status of the answer, such as `422`. */
  readonly status: string;
}

/**
 * Whether a failed response is the answer to a write that one of the expectations names: its status, at its path with
 * its query, from its frame, where the frame sent that method and no other but a GET. The GET is the one that the module of
 * the writes sends to the same address after a 422 (SPEC-0018, G2): Chromium does not say the method of a failure.
 */
export function isExpectedWriteAnswer(expected: readonly ExpectedWriteAnswer[], response: FailedResponse): boolean {
  if (!URL.canParse(response.url)) return false;

  const { host, pathname, search } = new URL(response.url);

  return expected.some(
    ({ frameHost, method, path, query = "", status }) =>
      status === response.status &&
      frameHost === host &&
      search === query &&
      pathname === `${API_KUBE_PREFIX}${path}` &&
      response.methods.includes(method) &&
      response.methods.every((each) => each === method || each === "GET"),
  );
}

// The group of the metrics of the pods and of the nodes, which the host alone reads: the details of a Deployment ask for
// those of its pods as they open (freelens:packages/core/src/renderer/components/workloads-pods/pod-details-list.tsx:60),
// and a cluster with no metrics server does not serve the group.
const METRICS_PREFIX = `${API_KUBE_PREFIX}/apis/metrics.k8s.io/`;

/** Whether an address is one of the metrics of a cluster, whose answer says nothing of what the host opened. */
export function isMetricsOfHost(url: string): boolean {
  return URL.canParse(url) && new URL(url).pathname.startsWith(METRICS_PREFIX);
}

/**
 * Whether a failed response is the 404 of the metrics on a cluster that a session expects to serve none: that status, of
 * requests that were all GETs, to that group alone, from the frame of one of the clusters that it named.
 */
export function isExpectedNoMetrics(frameHosts: readonly string[], response: FailedResponse): boolean {
  return (
    response.status === "404" &&
    isMetricsOfHost(response.url) &&
    response.methods.length > 0 &&
    response.methods.every((method) => method === "GET") &&
    frameHosts.includes(new URL(response.url).host)
  );
}

/**
 * A throttling that a session expects: the 429 of a GET that another extension sends to the groups of its own kinds,
 * whose names end with `groupSuffix`, such as `.projectsveltos.io`, from the frame of one cluster.
 */
export interface ExpectedThrottling {
  /** The host of the frame of the cluster, `<id>.renderer.freelens.app` with its port. */
  readonly frameHost: string;
  /** The end of the names of the groups, such as `.projectsveltos.io`. */
  readonly groupSuffix: string;
}

// The groups that this view reads, whose throttling is never left out, whatever a session expects: those of Cluster
// API and of its providers, `cluster.x-k8s.io` and its subgroups, and that of the definitions.
const VIEW_GROUPS = /^(?:(?:.+\.)?cluster\.x-k8s\.io|apiextensions\.k8s\.io)$/;

/**
 * Whether a failed response is a throttling that one of the expectations names: a 429 of the API of a cluster, under
 * its prefix, to requests that were all GETs, at the path of a group whose name ends as the expectation says and that
 * this view does not read, from the frame that the expectation names.
 */
export function isExpectedThrottling(expected: readonly ExpectedThrottling[], response: FailedResponse): boolean {
  if (response.status !== "429" || !URL.canParse(response.url)) {
    return false;
  }
  if (response.methods.length === 0 || response.methods.some((method) => method !== "GET")) {
    return false;
  }

  const request = new URL(response.url);
  const group = new RegExp(`^${API_KUBE_PREFIX}/apis/([^/]+)/`).exec(request.pathname)?.[1];

  return (
    group !== undefined &&
    !VIEW_GROUPS.test(group) &&
    expected.some((throttling) => throttling.frameHost === request.host && group.endsWith(throttling.groupSuffix))
  );
}

// Keeps what a step expects in a list until the returned function is called. Two steps may expect the same thing, each its
// own entry, so the end of the one leaves that of the other.
function keptUntil<Expected>(kept: Set<readonly Expected[]>, expected: readonly Expected[]): () => void {
  const entry = [...expected];

  kept.add(entry);
  return () => {
    kept.delete(entry);
  };
}

/**
 * What the steps of a session expect of the answers that are not a success, each while it runs, and the answers left out
 * of its errors for it, each by its status and its address: the 404 of an object that is not there in a list of its own,
 * never among the refusals, so that a check of the refusals keeps its meaning (SPEC-0011, "Notes and deviations"), and
 * those to a write in another.
 */
export class ExpectedAnswers {
  readonly #refusals = new Set<readonly ExpectedRefusal[]>();
  readonly #throttling = new Set<readonly ExpectedThrottling[]>();
  readonly #notFound = new Set<readonly ExpectedNotFound[]>();
  readonly #noMetrics = new Set<readonly string[]>();
  readonly #writeAnswers = new Set<readonly ExpectedWriteAnswer[]>();
  readonly #refusalsLeftOut: string[] = [];
  readonly #notFoundLeftOut: string[] = [];
  readonly #writeAnswersLeftOut: string[] = [];

  expectRefusals(refusals: readonly ExpectedRefusal[]): () => void {
    return keptUntil(this.#refusals, refusals);
  }

  expectThrottling(throttling: readonly ExpectedThrottling[]): () => void {
    return keptUntil(this.#throttling, throttling);
  }

  expectNotFound(expected: readonly ExpectedNotFound[]): () => void {
    return keptUntil(this.#notFound, expected);
  }

  /** From the frame of a cluster with no metrics server, by its host. */
  expectNoMetrics(frameHost: string): () => void {
    return keptUntil(this.#noMetrics, [frameHost]);
  }

  /** For one step alone, which calls the returned function at its end (SPEC-0018, "Tests"). */
  expectWriteAnswers(expected: readonly ExpectedWriteAnswer[]): () => void {
    return keptUntil(this.#writeAnswers, expected);
  }

  /** Whether a step expects a failed response now, which is then left out, by the address that its message gives. */
  leavesOut(response: FailedResponse, url: string): boolean {
    const leftOut =
      isExpectedNotFound([...this.#notFound].flat(), response) ||
      isExpectedNoMetrics([...this.#noMetrics].flat(), response)
        ? this.#notFoundLeftOut
        : isExpectedRefusal([...this.#refusals].flat(), response) ||
            isExpectedThrottling([...this.#throttling].flat(), response)
          ? this.#refusalsLeftOut
          : isExpectedWriteAnswer([...this.#writeAnswers].flat(), response)
            ? this.#writeAnswersLeftOut
            : undefined;

    leftOut?.push(`${response.status} ${url}`);
    return leftOut !== undefined;
  }

  /** The refusals and the throttling left out, in the order in which they came. */
  get refusalsLeftOut(): readonly string[] {
    return this.#refusalsLeftOut;
  }

  /** The 404s left out, in the order in which they came. */
  get notFoundLeftOut(): readonly string[] {
    return this.#notFoundLeftOut;
  }

  /** The answers to a write left out, in the order in which they came. */
  get writeAnswersLeftOut(): readonly string[] {
    return this.#writeAnswersLeftOut;
  }
}

// Chromium refuses a request with `net::ERR_INSUFFICIENT_RESOURCES`, which it logs as "Failed to load resource", when
// it cannot have the buffer of shared memory of its answer (TESTING.md, "The refused loads of a frame"). A frame of a
// cluster in Freelens dev loads each module of the renderer as a request of its own, from the dev server, thousands of
// them, so a load of the frame can find no shared memory left, and the frame then does not start (SPEC-0005, "Notes and
// deviations"). The modules are under `/@fs/`, `/@id/`, `/@vite/` and `/node_modules/`, but for four of every load:
// `/@react-refresh`, the runtime that the dev server adds to the page, and the TypeScript sources at its root,
// `/index.ts`, the entry of the renderer, `/register-injectables.ts` and `/node-env.injectable.ts`. Nothing else of a
// frame is a TypeScript source at its root: the API of the cluster is under `/api-kube/`, and the bundle of an
// extension is JavaScript on another host.
const insufficientResourcesPattern = /^Failed to load resource: net::ERR_INSUFFICIENT_RESOURCES$/;
const devServerModulePattern = /^\/(?:(?:@fs|@id|@vite|node_modules)\/|@react-refresh$|[^/]+\.tsx?$)/;

/**
 * Whether a message of the console is the refusal of a request of a module of the dev server for lack of resources:
 * its text, and its location a module that the dev server serves, never a request of the API of a cluster.
 */
export function isRefusedModuleLoad(text: string, url: string): boolean {
  return (
    insufficientResourcesPattern.test(text.trim()) &&
    URL.canParse(url) &&
    devServerModulePattern.test(new URL(url).pathname)
  );
}

// Chromium aborts the requests that a renderer has in flight with `net::ERR_NETWORK_CHANGED`, which it logs as "Failed
// to load resource", when a network interface of the machine that runs it comes or goes. The requests that the frame of
// a cluster has in flight for minutes are its watches, which the client of the host connects again from the version
// that each last read. The development provider of the real project makes each Machine a container of the machine
// that runs the session, so the deletion of a Machine and the creation of its replacement each change the interfaces of
// that machine, on a workstation as on a runner of CI.
const networkChangedPattern = /^Failed to load resource: net::ERR_NETWORK_CHANGED$/;

/**
 * A change of the network that a session expects: the watches of the frame of one cluster that Chromium aborts from
 * one instant, at which the session made the write that changes the network of the machine, until another, at which it
 * read what that write leads to.
 */
export interface ExpectedNetworkChange {
  /** The host of the frame of the cluster, `<id>.renderer.freelens.app` with its port. */
  readonly frameHost: string;
  /** The instant from which the session expects it, in milliseconds since the epoch. */
  readonly from: number;
  /** The instant until which the session expects it; none while it still waits for what its write leads to. */
  readonly until?: number;
}

/** A request that Chromium reported as failed with no answer, as the error collector knows it when the message arrives. */
export interface FailedRequest {
  /** The text of the message, such as `Failed to load resource: net::ERR_NETWORK_CHANGED`. */
  readonly text: string;
  /** The address of the request, which is the location of the message. */
  readonly url: string;
  /** The methods of the requests that the renderer sent to that address, which Playwright reports as they start. */
  readonly methods: readonly string[];
  /** The instant at which Chromium logged the message, in milliseconds since the epoch. */
  readonly at: number;
}

/**
 * Whether a failed request is a watch that a change of the network aborted under one of the expectations: that error
 * and no other, of requests that were all GETs, of the API of a cluster, under its prefix, with `watch=1` in the
 * address, never a list or a get, whose failure a view shows, from the frame that an expectation names and never from
 * the root window, logged from the instant of that expectation to its end, both included.
 */
export function isExpectedNetworkChange(expected: readonly ExpectedNetworkChange[], request: FailedRequest): boolean {
  if (!networkChangedPattern.test(request.text.trim()) || !URL.canParse(request.url)) {
    return false;
  }
  if (request.methods.length === 0 || request.methods.some((method) => method !== "GET")) {
    return false;
  }

  const address = new URL(request.url);

  if (!address.pathname.startsWith(`${API_KUBE_PREFIX}/`) || address.searchParams.get("watch") !== "1") {
    return false;
  }

  return expected.some(
    (change) =>
      change.frameHost === address.host &&
      change.from <= request.at &&
      (change.until === undefined || request.at <= change.until),
  );
}

/**
 * A refusal that a step waits for, by the path of its request in the API of the cluster: as a string, that of a request
 * with no field selector; as an object, that of a request that carries one. The details of the host ask for the events of
 * their object at one path twice, for those of its namespace, which the store of the events lists where the filter
 * selects it, and for those of the object alone, by a field selector
 * (freelens:packages/core/src/renderer/components/events/kube-event-details.tsx:103-106, 157-161 at v2.2.0): the
 * refusal of the one says nothing of the other. The details of the extension and the tree ask for theirs at that path
 * too, each by a selector of its own (SPEC-0017, P2, P8), which `fieldSelector` names when it is a string; and `watch`
 * waits for the refusal of a watch, which that of a list never answers.
 */
export type AwaitedRefusal =
  string | { readonly path: string; readonly fieldSelector: true | string; readonly watch?: true };

// The request of a refusal left out, from its status and its address, as the error collector keeps them; none when the
// address is not one.
function refusedRequest(entry: string): URL | undefined {
  const url = entry.slice(entry.indexOf(" ") + 1);

  return URL.canParse(url) ? new URL(url) : undefined;
}

/** The path of a request in the API of the cluster, with no prefix. */
const pathInCluster = (request: URL) => request.pathname.slice(API_KUBE_PREFIX.length);

/**
 * The expected refusals that never arrived: those whose request no refusal left out was of (`AwaitedRefusal`), each left
 * out as its status and its address, as the error collector keeps them. A step checks with it that the refusals that it
 * waits for came, so that a refusal that it expects is never one that the host stopped sending.
 */
export function refusalsNotSeen(awaited: readonly AwaitedRefusal[], leftOut: readonly string[]): AwaitedRefusal[] {
  const seen = leftOut.flatMap((entry) => refusedRequest(entry) ?? []);

  return awaited.filter((refusal) => {
    const { path, fieldSelector, watch } =
      typeof refusal === "string" ? { path: refusal, fieldSelector: false, watch: undefined } : refusal;

    return !seen.some(
      (request) =>
        pathInCluster(request) === path &&
        (typeof fieldSelector === "string"
          ? request.searchParams.get("fieldSelector") === fieldSelector
          : request.searchParams.has("fieldSelector") === fieldSelector) &&
        request.searchParams.has("watch") === (watch === true),
    );
  });
}

/**
 * The lists by a field selector that the frame sent at a path and whose refusal has not arrived, among the addresses of
 * the requests that a session saw go: each list takes one refusal left out of its own address, so an address asked twice
 * waits for two. Freelens dev draws in React.StrictMode, which mounts the events of the details of the host twice, and the
 * list of the events of their object is not aborted by the first unmount, so it goes twice, at one address. A session
 * whose frame leaves the page on which it expects the refusals waits for all of them first: one that arrives after is
 * counted among the errors. A list with no field selector is none of these: that of the first mount is aborted, and gets
 * no answer to wait for.
 */
export function selectedListsNotRefused(path: string, sent: readonly string[], leftOut: readonly string[]): string[] {
  const refused = leftOut.flatMap((entry) => refusedRequest(entry)?.href ?? []);

  return sent.filter((url) => {
    if (!URL.canParse(url)) return false;

    const request = new URL(url);

    if (
      pathInCluster(request) !== path ||
      !request.searchParams.has("fieldSelector") ||
      request.searchParams.has("watch")
    ) {
      return false;
    }

    const answer = refused.indexOf(request.href);

    if (answer < 0) return true;
    refused.splice(answer, 1);
    return false;
  });
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions decide of the requests that the renderer sent, for the checks of "Safety" of SPEC-0028, as pure
// functions, which their unit test checks with no app: the requests that ask for something of `kamaji.clastix.io`,
// which this extension sends only while the Kamaji extension is enabled (P16), and the requests that read a Secret,
// which no view of this extension ever sends; and, for the checks of "Safety" of SPEC-0008, the requests for a kind of
// Cluster API at `v1beta1` and those for the KubeadmConfigs, which the page of the Machines and the details of a
// Machine never send. A session reads them in a window of its own, from a moment at which no page of the host is open
// that asks for them itself, or in several (`requestsWithin`). It also takes the watches that still wait for their
// answer, which a session reports when a change that it wrote does not show (`waitingWatches`). Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

/** A request that the renderer sent, as `recordRequests` records it. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  /** The time at which Playwright reported it, in milliseconds since the epoch. */
  readonly at: number;
  /** The time at which the headers of its response came, which a watch gets as its stream opens; none while it waits. */
  readonly answered?: number;
  /** The time at which it failed, as a request that the renderer aborts does. */
  readonly failed?: number;
}

/** The group of the kinds of Kamaji, whose TenantControlPlanes the views read while the Kamaji extension is enabled. */
export const KAMAJI_GROUP = "kamaji.clastix.io";

function pathOf(request: RecordedRequest): string {
  return URL.canParse(request.url) ? new URL(request.url).pathname : request.url;
}

/**
 * The requests sent from a moment on, to another one when it is given: a request counts by the time at which it was
 * sent, so one that was sent before the window and answered within it is not in it.
 */
export function requestsBetween<T extends RecordedRequest>(requests: readonly T[], from: number, to = Infinity): T[] {
  return requests.filter((request) => request.at >= from && request.at <= to);
}

/**
 * The requests that ask the cluster for something of Kamaji: a kind of its group, at any version, in a namespace or
 * over the whole cluster, a list, a get or a watch, or a definition of its group by its name (SPEC-0028, P16).
 */
export function kamajiRequests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  const group = KAMAJI_GROUP.replaceAll(".", "\\.");
  const pattern = new RegExp(`/apis/${group}(?:/|$)|/customresourcedefinitions/[^/]*\\.${group}(?:/|$)`);

  return requests.filter((request) => pattern.test(pathOf(request)));
}

/**
 * The requests that read or write a Secret of the cluster: the Secrets of a namespace or of the whole cluster, or one
 * of them, through the core API (SPEC-0028, "Safety").
 */
export function secretRequests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return requests.filter((request) => /\/api\/v1\/(?:namespaces\/[^/]+\/)?secrets(?:\/|$)/.test(pathOf(request)));
}

/**
 * The requests sent within any of several windows, each from a moment to another, or on when it has no end: a request
 * counts by the time at which it was sent, as in `requestsBetween`.
 */
export function requestsWithin<T extends RecordedRequest>(
  requests: readonly T[],
  windows: readonly { readonly from: number; readonly to?: number }[],
): T[] {
  return requests.filter((request) =>
    windows.some((window) => request.at >= window.from && request.at <= (window.to ?? Infinity)),
  );
}

/**
 * The requests for a kind of Cluster API or of a provider at `v1beta1`: an address under `/apis/<group>/v1beta1/`, for
 * `cluster.x-k8s.io` or a group that ends with `.cluster.x-k8s.io`, a list, a get or a watch. The discovery of a group
 * version, `/apis/<group>/v1beta1` with nothing after it, names no kind, and the host sends it of itself (SPEC-0008,
 * "Safety": the view reads no `v1beta1`).
 */
export function v1beta1Requests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return requests.filter((request) =>
    /^(?:.*\/)?apis\/(?:cluster\.x-k8s\.io|[a-z0-9.-]+\.cluster\.x-k8s\.io)\/v1beta1\/./.test(pathOf(request)),
  );
}

/**
 * The requests for the KubeadmConfigs of `bootstrap.cluster.x-k8s.io`, at any version, in a namespace or over the whole
 * cluster, a list, a get or a watch, or for their definition by its name, and not for their templates: the page of the
 * Machines and the details of a Machine read none, whose list returns the join tokens and the files of their spec in
 * clear (SPEC-0008, "Safety"; SPEC-0001, R3.36).
 */
export function kubeadmConfigRequests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  const pattern =
    /\/apis\/bootstrap\.cluster\.x-k8s\.io\/[^/]+\/(?:namespaces\/[^/]+\/)?kubeadmconfigs(?:\/|$)|\/customresourcedefinitions\/kubeadmconfigs\.bootstrap\.cluster\.x-k8s\.io(?:\/|$)/;

  return requests.filter((request) => pattern.test(pathOf(request)));
}

/**
 * The watches that still wait: sent, with no headers of a response and no failure. The host opens one watch for each
 * store and namespace that it follows, and a watch that never starts brings no change, so a session that waits for a
 * change that does not come tells with them a watch that did not start from a view that did not follow its store.
 */
export function waitingWatches<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return requests.filter(
    (request) =>
      request.answered === undefined &&
      request.failed === undefined &&
      URL.canParse(request.url) &&
      new URL(request.url).searchParams.get("watch") === "1",
  );
}

/** The requests of a list as lines of a report, each with its method and its address. */
export function requestLines(requests: readonly Pick<RecordedRequest, "method" | "url">[]): string {
  return requests.map((request) => `${request.method} ${request.url}`).join("\n");
}

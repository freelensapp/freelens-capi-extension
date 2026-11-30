/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions decide of the requests that the renderer sent, for the checks of "Safety" of SPEC-0028, as pure
// functions, which their unit test checks with no app: the requests that ask for something of `kamaji.clastix.io`,
// which this extension sends only while the Kamaji extension is enabled (P16), and the requests that read a Secret,
// which no view of this extension ever sends. A session reads them in a window of its own, from a moment at which no
// page of the host is open that asks for them itself. Its name does not match `*.tests.ts`, so Vitest does not collect
// it as a session.

/** A request that the renderer sent, as `recordRequests` records it. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  /** The time at which Playwright reported it, in milliseconds since the epoch. */
  readonly at: number;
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

/** The requests of a list as lines of a report, each with its method and its address. */
export function requestLines(requests: readonly Pick<RecordedRequest, "method" | "url">[]): string {
  return requests.map((request) => `${request.method} ${request.url}`).join("\n");
}

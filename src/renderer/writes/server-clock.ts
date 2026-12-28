/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The clock of the API server, by the `Date` header of its last answer to `cluster-writes.ts` (SPEC-0020, P3, "The
// clock"): a clock of the computer that is ahead would hold a restart, and one that is behind would spare Machines. The
// frame has one cluster, so there is one difference.

import { observable, runInAction } from "mobx";

const ahead = observable.box<number | undefined>(undefined);

/**
 * Keeps the difference between the `Date` of an answer and the clock of the computer; an answer with none changes
 * nothing. Nor does one of 500 or above: the proxy of Freelens answers so by itself, with the time of the computer, when
 * it does not reach the cluster (`freelens:packages/core/src/main/freelens-proxy/freelens-proxy.ts:431`).
 */
export function hearServerDate(answer: { readonly status: number; readonly headers: Pick<Headers, "get"> }): void {
  if (answer.status >= 500) return;

  const heard = Date.now();
  const time = Date.parse(answer.headers.get("date") ?? "");

  if (!Number.isNaN(time)) runInAction(() => ahead.set(time - heard));
}

/** By how many milliseconds the clock of the API server is ahead; undefined while no answer gave it. Observable. */
export function serverAhead(): number | undefined {
  return ahead.get();
}

/** The time of now by the clock of the API server, or by that of the computer while there is no difference. */
export function serverNow(): number {
  return Date.now() + (serverAhead() ?? 0);
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// When a view evaluates the status model again (SPEC-0003, "How a view uses it"): the model names in each result the
// time at which it says something else of the object, and the view waits for the earliest of them, a list among those of
// its rows and the details of an object among its own and those of the objects that it names.

import type { ObjectStatus } from "../status/index";

// The earliest time after now that a result names, or none; an object with no result names no time.
export function nextChangeOf(
  results: Iterable<Pick<ObjectStatus, "changesAt"> | undefined>,
  now: number,
): number | undefined {
  let next: number | undefined;

  for (const result of results) {
    const instant = result?.changesAt;

    if (instant !== undefined && instant > now && (next === undefined || instant < next)) next = instant;
  }
  return next;
}

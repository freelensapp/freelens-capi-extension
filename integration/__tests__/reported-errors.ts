/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What a check of a session reads of the errors of the app, with no app: the lists that the session keeps, which only
// grow, without what leaves them (`errorsOf`). In a session whose cases share one application every case ends on such a
// check, and one that read the whole lists failed for an error that a case before it had reported already, so one error
// failed every case after it, and a true failure was the first of a long list (SPEC-0008, "Notes and deviations"). So
// `ReportedOnce` gives each entry of a list to one check alone, the first that asks after it arrived, by the place of
// the entry in its list and not by its text, so that a second error with the words of the first is given too.

/** The lists that a session keeps of the errors of the app, each in the order in which its entries arrived. */
export interface ErrorLists {
  /** The errors logged and thrown; an entry is undefined once its repeated key is found to be the host's. */
  logs: readonly (string | undefined)[];
  /** The 502s, each with the path of its request. */
  badGateways: readonly { path: string; text: string }[];
  /** The refusals of the modules of the dev server for lack of resources. */
  refusedModuleLoads: readonly string[];
  /** The thrown `Event`s, which a worker that did not load raises. */
  workerLoads: readonly string[];
}

/** What leaves the lists of a session. */
export interface LeftOut {
  /** The paths of the requests that the dev file route failed: the 502 of each leaves, and with one, every `Event`. */
  failedPaths: readonly string[];
  /** How many of the first refusals of modules leave: those of the loads that a helper made again. */
  refusedModuleLoads: number;
}

/** The errors of the lists, one list after the other, without what leaves them. */
export function errorsOf(lists: ErrorLists, leftOut: LeftOut): string[] {
  const failedPaths = new Set(leftOut.failedPaths);

  return [
    ...lists.logs.filter((text) => text !== undefined),
    ...lists.badGateways.filter(({ path }) => !failedPaths.has(path)).map(({ text }) => text),
    ...lists.refusedModuleLoads.slice(leftOut.refusedModuleLoads),
    ...(failedPaths.size > 0 ? [] : lists.workerLoads),
  ];
}

/** The entries of the lists of a session that no check has had yet. */
export class ReportedOnce {
  private readonly given = new Map<string, number>();

  /**
   * The entries of a list that no call before had for that list, without the first `leftOut` of the list, which its
   * session leaves out; every entry of the list counts as given from now on. The list only grows, by its end.
   */
  take<T>(list: string, entries: readonly T[], leftOut = 0): T[] {
    const from = this.given.get(list) ?? 0;

    this.given.set(list, Math.max(from, entries.length));

    return entries.slice(Math.max(from, leftOut));
  }

  /** The errors of the lists (`errorsOf`) that no call before had, each list counted by a name of its own. */
  newErrorsOf(lists: ErrorLists, leftOut: LeftOut): string[] {
    return errorsOf(
      {
        logs: this.take("logs", lists.logs),
        badGateways: this.take("badGateways", lists.badGateways),
        refusedModuleLoads: this.take("refusedModuleLoads", lists.refusedModuleLoads, leftOut.refusedModuleLoads),
        workerLoads: this.take("workerLoads", lists.workerLoads),
      },
      // The refusals that leave are out of the list already.
      { ...leftOut, refusedModuleLoads: 0 },
    );
  }
}

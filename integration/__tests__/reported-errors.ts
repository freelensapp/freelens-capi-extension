/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// A session keeps the errors of the app in lists that only grow, and every case ends on a check of them. A check that
// read the whole lists failed for an error that a case before it had reported already, so one error failed every case
// after it, and a true failure was the first of a long list (SPEC-0008, "Notes and deviations"). This gives each entry
// of a list to one check alone, the first that asks after it arrived: with no app, by the place of the entry in its
// list and not by its text, so that a second error with the words of the first is given too.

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
}

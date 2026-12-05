/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// After Chromium refused requests of the modules of a load of the frame of a cluster, it goes on refusing the requests
// of that host for a few seconds, so a load made at once dies as well, and the frame never starts (SPEC-0007, "Notes
// and deviations"). The second load waits until the host answers again: this is the wait, with no app, which the
// helpers give a way to ask the host.

/** How a wait for the host asks it, and for how long. */
export interface HostWait {
  /** Asks the host once: whether it answered. It never rejects. */
  answers: () => Promise<boolean>;
  /** Waits for a number of milliseconds. */
  sleep: (milliseconds: number) => Promise<unknown>;
  /** The time now, in milliseconds. */
  now: () => number;
  /** The milliseconds between two questions. */
  interval: number;
  /** The milliseconds that the wait may last, from its first question. */
  timeout: number;
  /** How many answers in a row end the wait. */
  answersInARow: number;
}

/** What a wait for the host found: whether it answered as often as asked, after how long, and how many questions. */
export interface HostWaitResult {
  answered: boolean;
  waited: number;
  asked: number;
}

/**
 * Asks the host until it answers `answersInARow` times in a row, a question that it does not answer starting the count
 * again, or until one more question would come after `timeout`.
 */
export async function untilHostAnswers({
  answers,
  sleep,
  now,
  interval,
  timeout,
  answersInARow,
}: HostWait): Promise<HostWaitResult> {
  const start = now();
  let inARow = 0;
  let asked = 0;

  for (;;) {
    asked += 1;
    inARow = (await answers()) ? inARow + 1 : 0;

    if (inARow >= answersInARow) {
      return { answered: true, waited: now() - start, asked };
    }

    if (now() - start + interval > timeout) {
      return { answered: false, waited: now() - start, asked };
    }

    await sleep(interval);
  }
}

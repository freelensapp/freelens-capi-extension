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

// Chromium gives each answer of the network a buffer of shared memory, which on Linux it takes whole from `/dev/shm`
// as the answer starts, and it fails the request with `net::ERR_INSUFFICIENT_RESOURCES` when it cannot have one
// (TESTING.md, "The refused loads of a frame"). So a load of a frame is watched for the shared memory that the machine
// has free, and a refused load says the least that it saw: with no app, on a reader that the helpers give.

/** The shared memory of the machine, in bytes: what is free and what there is in all. */
export interface SharedMemory {
  free: number;
  total: number;
}

/** The least free shared memory that the samples of a watch saw, with a reader that gives nothing where there is none. */
export class SharedMemoryWatch {
  private least: SharedMemory | undefined;

  constructor(private readonly read: () => SharedMemory | undefined) {}

  /** Reads the shared memory once, and keeps the reading when it has less free than every one before it. */
  sample() {
    const now = this.read();

    if (now !== undefined && (this.least === undefined || now.free < this.least.free)) {
      this.least = now;
    }
  }

  /** Whether a sample saw less free shared memory than a number of bytes. */
  sawLessThan(bytes: number): boolean {
    return this.least !== undefined && this.least.free < bytes;
  }

  /** What the watch saw, in words for the log of a session, in megabytes rounded down. */
  describe(): string {
    const megabytes = (bytes: number) => Math.floor(bytes / (1024 * 1024));

    return this.least === undefined
      ? "the shared memory of the machine was not read"
      : `the shared memory of the machine had at least ${megabytes(this.least.free)} MB free of ${megabytes(this.least.total)} MB in the samples of the load`;
  }
}

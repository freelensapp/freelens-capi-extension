// The wait of a second load of the frame of a cluster after Chromium refused requests of its modules, with no app
// (SPEC-0007, "Notes and deviations"): the host is asked until it answers twice in a row, or until the time is over.
// The step that a load does without, the collection of the garbage, and the shared memory that a load saw, below.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attemptWithin, SharedMemoryWatch, untilHostAnswers } from "../integration/__tests__/frame-recovery";

import type { HostWait } from "../integration/__tests__/frame-recovery";

// A wait on a clock of its own, which only its pauses move, whose host gives the answers listed, in order, and then
// answers every question.
function waitOn(answers: boolean[], change: Partial<HostWait> = {}) {
  let clock = 0;
  const questions: number[] = [];
  const wait: HostWait = {
    answers: async () => {
      questions.push(clock);

      return answers.shift() ?? true;
    },
    sleep: async (milliseconds) => {
      clock += milliseconds;
    },
    now: () => clock,
    interval: 1000,
    timeout: 60_000,
    answersInARow: 2,
    ...change,
  };

  return { wait, questions };
}

describe("untilHostAnswers", () => {
  it("ends at the second answer in a row, not at the first", async () => {
    const { wait, questions } = waitOn([false, false, true, true]);

    expect(await untilHostAnswers(wait)).toEqual({ answered: true, waited: 3000, asked: 4 });
    expect(questions).toEqual([0, 1000, 2000, 3000]);
  });

  it("counts again from a question that the host does not answer", async () => {
    const { wait } = waitOn([true, false, true, true]);

    expect(await untilHostAnswers(wait)).toEqual({ answered: true, waited: 3000, asked: 4 });
  });

  it("ends at once when the host answers the first two questions", async () => {
    const { wait } = waitOn([]);

    expect(await untilHostAnswers(wait)).toEqual({ answered: true, waited: 1000, asked: 2 });
  });

  it("gives up with no question after the time is over, and says that the host did not answer", async () => {
    const { wait, questions } = waitOn(
      Array.from({ length: 100 }, () => false),
      { timeout: 5500 },
    );

    expect(await untilHostAnswers(wait)).toEqual({ answered: false, waited: 5000, asked: 6 });
    expect(questions.at(-1)).toBe(5000);
  });

  it("takes as many answers in a row as it is told", async () => {
    const { wait } = waitOn([true, true, false, true, true, true], { answersInARow: 3 });

    expect(await untilHostAnswers(wait)).toEqual({ answered: true, waited: 5000, asked: 6 });
  });
});

// The collection of the garbage before a load of a frame reads nothing that a case checks, so it never fails the case
// and never holds it for long (TESTING.md, "The refused loads of a frame").
describe("attemptWithin", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("gives nothing for a step that is done, and leaves no timer behind", async () => {
    expect(await attemptWithin(async () => "done", 10_000)).toBe(undefined);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("gives the reason of a step that fails, and does not reject", async () => {
    expect(await attemptWithin(() => Promise.reject(new Error("Target closed")), 10_000)).toBe("Target closed");
    expect(await attemptWithin(() => Promise.reject("closed"), 10_000)).toBe("closed");
  });

  it("leaves at its limit, and not before, a step that does not end, also one that fails later", async () => {
    let given: string | undefined = "nothing yet";
    const step = () =>
      new Promise((_resolve, reject) => {
        setTimeout(() => reject(new Error("Target closed")), 25_000);
      });

    void attemptWithin(step, 10_000).then((reason) => {
      given = reason;
    });
    await vi.advanceTimersByTimeAsync(9_999);
    expect(given).toBe("nothing yet");
    await vi.advanceTimersByTimeAsync(1);
    expect(given).toBe("it did not end in 10 s");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(given).toBe("it did not end in 10 s");
  });
});

// The shared memory that a load of a frame saw free, which a refused load says in the log (TESTING.md, "The refused
// loads of a frame").
describe("SharedMemoryWatch", () => {
  const MB = 1024 * 1024;

  it("says the least free shared memory of its samples, not the first and not the last, in megabytes rounded down", () => {
    const readings = [
      { free: 900 * MB, total: 8000 * MB },
      { free: 12.6 * MB, total: 8000.7 * MB },
      { free: 400 * MB, total: 8000 * MB },
    ];
    const watch = new SharedMemoryWatch(() => readings.shift());

    watch.sample();
    watch.sample();
    watch.sample();

    expect(watch.describe()).toBe(
      "/dev/shm of the machine of the tests went down to 12 MB free of 8000 MB in the samples of the load",
    );
  });

  it("says whether a sample saw less free than a number of bytes, and not so at that number or where nothing was read", () => {
    const readings = [
      { free: 900 * MB, total: 8000 * MB },
      { free: 400 * MB, total: 8000 * MB },
    ];
    const watch = new SharedMemoryWatch(() => readings.shift());

    watch.sample();

    expect(watch.sawLessThan(900 * MB)).toBe(false);

    watch.sample();

    expect(watch.sawLessThan(900 * MB)).toBe(true);
    expect(watch.sawLessThan(400 * MB)).toBe(false);
    expect(new SharedMemoryWatch(() => undefined).sawLessThan(900 * MB)).toBe(false);
  });

  it("says that it was not read where the machine has none to read, and skips a reading that gives nothing", () => {
    const none = new SharedMemoryWatch(() => undefined);

    none.sample();

    expect(none.describe()).toBe("/dev/shm of the machine of the tests was not read");

    const readings = [undefined, { free: 3 * MB, total: 64 * MB }, undefined];
    const some = new SharedMemoryWatch(() => readings.shift());

    some.sample();
    some.sample();
    some.sample();

    expect(some.describe()).toBe(
      "/dev/shm of the machine of the tests went down to 3 MB free of 64 MB in the samples of the load",
    );
  });
});

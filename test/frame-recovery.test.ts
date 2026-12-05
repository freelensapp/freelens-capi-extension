// The wait of a second load of the frame of a cluster after Chromium refused requests of its modules, with no app
// (SPEC-0007, "Notes and deviations"): the host is asked until it answers twice in a row, or until the time is over.

import { describe, expect, it } from "vitest";
import { untilHostAnswers } from "../integration/__tests__/frame-recovery";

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

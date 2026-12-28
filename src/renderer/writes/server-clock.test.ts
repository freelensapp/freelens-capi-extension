import { autorun } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The clock of the API server (SPEC-0020, "The clock", U2). Each case has a module that heard nothing yet.
const NOW = Date.UTC(2026, 11, 28, 15, 20, 31);
const answer = (date?: string, status = 200) => ({ status, headers: new Headers(date === undefined ? {} : { date }) });

async function clock() {
  vi.resetModules();
  return import("./server-clock");
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the clock of the API server", () => {
  it("is that of the computer while no answer gave it", async () => {
    const { serverAhead, serverNow } = await clock();

    expect([serverAhead(), serverNow()]).toEqual([undefined, NOW]);
  });

  it.each([
    ["ahead", "Mon, 28 Dec 2026 15:30:31 GMT", 600_000],
    ["behind", "Mon, 28 Dec 2026 15:10:31 GMT", -600_000],
    ["the same", "Mon, 28 Dec 2026 15:20:31 GMT", 0],
  ])("is %s by the header, and goes on with the computer", async (_what, date, ahead) => {
    const { hearServerDate, serverAhead, serverNow } = await clock();

    hearServerDate(answer(date));
    vi.advanceTimersByTime(5_000);
    expect([serverAhead(), serverNow()]).toEqual([ahead, NOW + 5_000 + ahead]);
  });

  it.each([
    ["no header", undefined],
    ["an empty one", ""],
    ["one that is no date", "soon"],
  ])("changes nothing at an answer with %s", async (_what, date) => {
    const { hearServerDate, serverAhead } = await clock();

    hearServerDate(answer(date));
    expect(serverAhead()).toBeUndefined();
    hearServerDate(answer("Mon, 28 Dec 2026 15:30:31 GMT"));
    hearServerDate(answer(date));
    expect(serverAhead()).toBe(600_000);
  });

  it("is not that of an answer of 500 or above, which can be of the computer itself, and is that of a refusal", async () => {
    const { hearServerDate, serverAhead } = await clock();

    for (const status of [500, 503]) hearServerDate(answer("Mon, 28 Dec 2026 15:20:31 GMT", status));
    expect(serverAhead()).toBeUndefined();
    hearServerDate(answer("Mon, 28 Dec 2026 15:30:31 GMT", 422));
    hearServerDate(answer("Mon, 28 Dec 2026 15:20:31 GMT", 500));
    expect(serverAhead()).toBe(600_000);
  });

  it("follows the last answer, and tells who looks at it", async () => {
    const { hearServerDate, serverAhead } = await clock();
    const seen: (number | undefined)[] = [];
    const stop = autorun(() => seen.push(serverAhead()));

    hearServerDate(answer("Mon, 28 Dec 2026 15:30:31 GMT"));
    hearServerDate(answer("Mon, 28 Dec 2026 15:10:31 GMT"));
    stop();
    expect(seen).toEqual([undefined, 600_000, -600_000]);
  });
});

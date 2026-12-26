// The write of the search of a list of the host by a session, with no app (SPEC-0004, "Notes and deviations"): the
// input is read after each fill, and filled again until it holds the text alone.

import { describe, expect, it } from "vitest";
import { writeSearch } from "../integration/__tests__/list-search";

import type { SearchInput } from "../integration/__tests__/list-search";

// An input of a search whose fills land as listed, in order, and then as a fill that replaces what the input holds:
// "replaces" for such a fill, "appends" for one whose text lands after what a new input took back, nothing selected,
// and "lost" for one whose text lands nowhere, as with no input focused.
function inputHolding(held: string, landings: ("replaces" | "appends" | "lost")[] = []) {
  const input: SearchInput & { held: string; fills: string[] } = {
    held,
    fills: [],
    fill: async (text: string) => {
      const landing = landings.shift() ?? "replaces";

      input.fills.push(text);
      if (landing === "replaces") input.held = text;
      if (landing === "appends") input.held += text;
    },
    inputValue: async () => input.held,
  };

  return input;
}

// A clock that each reading moves by a second.
function clock() {
  let time = 0;

  return () => {
    time += 1000;
    return time;
  };
}

describe("the write of the search of a list", () => {
  it("fills once when the input then holds the text", async () => {
    const input = inputHolding("");

    expect(await writeSearch(input, "freelens-capi-healthy")).toBe(1);
    expect(input.held).toBe("freelens-capi-healthy");
    expect(input.fills).toEqual(["freelens-capi-healthy"]);
  });

  it("fills again when the text landed after the search that a new input took back", async () => {
    const input = inputHolding("freelens-capi-healthy", ["appends"]);

    expect(await writeSearch(input, "freelens-capi-healthy")).toBe(2);
    expect(input.held).toBe("freelens-capi-healthy");
  });

  it("fills again when an empty text left the search that a new input took back", async () => {
    const input = inputHolding("freelens-capi-healthy", ["lost"]);

    expect(await writeSearch(input, "")).toBe(2);
    expect(input.held).toBe("");
  });

  it("fails with what the input holds once the time is over", async () => {
    const input = inputHolding("paused", ["appends", "appends", "appends", "appends"]);

    await expect(writeSearch(input, "x", { timeout: 2500, now: clock() })).rejects.toThrow(
      'The search holds "pausedxxx" after 3 fills with "x"',
    );
  });
});

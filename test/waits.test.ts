/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The waits of the sessions, which say why they ended when what they waited for never came.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { untilClosed } from "../integration/__tests__/actions-page";
import { tooltipOf } from "../integration/__tests__/pre-review-walk";
import { until } from "../integration/__tests__/tree-page";

import type { Locator } from "playwright";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("until", () => {
  it("ends once the condition holds, and reads the page only when it fails", async () => {
    const shown = vi.fn(async () => "a page");
    const reads = [false, false, true];
    const waited = until("a row", async () => reads.shift() ?? true, 1000, shown);

    await vi.runAllTimersAsync();
    await waited;
    expect(reads).toEqual([]);
    expect(shown).not.toHaveBeenCalled();
  });

  it("fails with what it waited for, the first line of why its last read failed, and what the page showed", async () => {
    const waited = until(
      "the details of a Cluster",
      async () => {
        throw new Error("the frame was detached\nCall log:\n  - waiting for the drawer");
      },
      1000,
      async () => "no drawer, /clusters, Clusters 0 items",
    );
    const failure = expect(waited).rejects.toThrow(
      /^Waited 1 s for the details of a Cluster; the last read failed: the frame was detached; the page showed: no drawer, \/clusters, Clusters 0 items$/,
    );

    await vi.runAllTimersAsync();
    await failure;
  });

  it("names no failure when its last read ended, and keeps its own words when the page cannot be read", async () => {
    let reads = 0;
    const waited = until(
      "a row",
      async () => {
        if (reads++ === 0) throw new Error("not there yet");
        return false;
      },
      1000,
      async () => {
        throw new Error("the frame is gone");
      },
    );
    const failure = expect(waited).rejects.toThrow(/^Waited 1 s for a row; the page showed: the frame is gone$/);

    await vi.runAllTimersAsync();
    await failure;
  });
});

describe("the confirmation of an action", () => {
  it("is waited for until it closed, and one that stays open says why in the failure", async () => {
    const open = [1, 1, 0];
    const closing = { count: async () => open.shift() ?? 0 } as unknown as Locator;
    const staying = {
      count: async () => 1,
      innerText: async () => "Leave out of remediation\nThe Machine changed meanwhile, and nothing was written.",
    } as unknown as Locator;
    const closed = untilClosed(closing);
    const failure = expect(untilClosed(staying)).rejects.toThrow(
      /^Waited 60 s for the confirmation to close; the page showed: Leave out of remediation The Machine changed meanwhile, and nothing was written\.$/,
    );

    await vi.runAllTimersAsync();
    await closed;
    await failure;
    expect(open).toEqual([]);
  });
});

describe("the tooltip of a cell", () => {
  it("is the one of the first hover that shows one, with why those before showed none", async () => {
    const hovers = [
      () => new Promise<string[]>(() => undefined),
      async (): Promise<string[]> => {
        throw new Error("strict mode violation: 2 elements\nCall log:");
      },
      async () => ["freelens-capi-healthy"],
    ];
    const read = tooltipOf(() => (hovers.shift() ?? (async () => []))());

    await vi.runAllTimersAsync();
    expect(await read).toEqual({
      text: "freelens-capi-healthy",
      misses: ["no tooltip in 2 s", "strict mode violation: 2 elements"],
    });
    expect(hovers).toEqual([]);
  });

  it("is empty for a cell that shows none at any hover, within the bound", async () => {
    const started = Date.now();
    let hovers = 0;
    const read = tooltipOf(() => {
      hovers++;
      return new Promise<string[]>(() => undefined);
    });

    await vi.runAllTimersAsync();
    expect(await read).toEqual({ text: "", misses: ["no tooltip in 2 s"] });
    expect(hovers).toBe(5);
    expect(Date.now() - started).toBe(10_000);
  });
});

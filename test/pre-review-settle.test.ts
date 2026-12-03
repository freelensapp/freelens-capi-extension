/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What `settle` makes of the frames of a window before a screenshot (SPEC-0007, P12), on a fake window whose frames
// answer as the root frame, the frame of the cluster that shows and the frame of another cluster that the window keeps
// hidden do: a frame whose element does not show is not read, each read of a frame has a bound of its own, and a frame
// that shows and does not answer is a problem said with the frame.

import { describe, expect, it } from "vitest";
import { settle } from "../integration/__tests__/theme-shots";

import type { Page } from "playwright";

interface Found {
  readonly scrolled: readonly string[];
  readonly open: readonly string[];
  readonly moving: readonly string[];
}

const CLEAN: Found = { scrolled: [], open: [], moving: [] };
const DRAWING: Found = { scrolled: [], open: [], moving: ["a chart is still drawing: capi-overview-page"] };

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

interface FakeFrame {
  readonly reads: () => number;
}

// A frame of the fake window: `answer` gives what its n-th read finds and after how long, or that it never answers;
// `shows` whether its element shows, the root frame having none.
function frameOf(
  url: string,
  answer: (read: number) => { readonly after: number; readonly found: Found } | "never",
  { shows = true, root = false }: { readonly shows?: boolean; readonly root?: boolean } = {},
) {
  let reads = 0;

  return {
    reads: () => reads,
    url: () => url,
    parentFrame: () => (root ? null : {}),
    frameElement: async () => ({ isVisible: async () => shows, dispose: async () => {} }),
    evaluate: async () => {
      const it = answer(reads++);

      if (it === "never") return new Promise(() => {});
      await wait(it.after);
      return it.found;
    },
  };
}

function windowOf(frames: readonly FakeFrame[]): Page {
  return { frames: () => frames, mouse: { move: async () => {} } } as unknown as Page;
}

const rootFrame = () => frameOf("app://root", () => ({ after: 50, found: CLEAN }), { root: true });
// The frame of the cluster that shows: the rings of the overview draw for its first read alone, an opening animation.
const ringsFrame = () =>
  frameOf("https://shown.renderer", (read) => ({ after: 50, found: read === 0 ? DRAWING : CLEAN }));
// The frame of another cluster, which the window keeps hidden and which never answers, as a frame that does not render.
const hiddenFrame = () => frameOf("https://hidden.renderer", () => "never", { shows: false });

describe("settle before a screenshot (SPEC-0007, P12)", () => {
  it("reads again a frame whose chart drew at its first read, and never reads a frame whose element does not show, in either order of the frames", async () => {
    const orders = [
      [rootFrame(), ringsFrame(), hiddenFrame()],
      [rootFrame(), hiddenFrame(), ringsFrame()],
    ];
    const started = Date.now();

    expect(await Promise.all(orders.map((frames) => settle(windowOf(frames))))).toEqual([[], []]);
    expect(orders.flat().filter((frame) => frame.reads() === 0)).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2000);
  }, 15000);

  it("gives a frame that shows and answers late a bound of its own, and refuses the chart that it says still draws, in either order of the frames", async () => {
    const slow = () => frameOf("https://shown.renderer", () => ({ after: 700, found: DRAWING }));
    const orders = [
      [rootFrame(), hiddenFrame(), slow()],
      [rootFrame(), slow(), hiddenFrame()],
    ];

    expect(await Promise.all(orders.map((frames) => settle(windowOf(frames))))).toEqual([
      ["a chart is still drawing: capi-overview-page"],
      ["a chart is still drawing: capi-overview-page"],
    ]);
  }, 15000);

  it("says a frame that shows and does not answer within its bound, with the frame, and reads the others meanwhile", async () => {
    const silent = frameOf("https://shown.renderer", () => "never");
    const root = rootFrame();
    const started = Date.now();

    expect(await settle(windowOf([root, silent]))).toEqual([
      "the frame https://shown.renderer did not answer within 1000 ms",
    ]);
    expect(root.reads()).toBeGreaterThanOrEqual(2);
    expect(Date.now() - started).toBeLessThan(5000);
  }, 15000);
});

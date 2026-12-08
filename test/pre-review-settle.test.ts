/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What `settle` makes of the frames of a window before a screenshot (SPEC-0007, P12), on a fake window whose frames
// answer as the root frame, the frame of the cluster that shows and the frame of another cluster that the window keeps
// hidden do: a frame whose element does not show is not read, each read of a frame has a bound of its own, a frame that
// shows and does not answer is waited for up to 20 seconds while it is the only problem, what does not hold once the
// frames answer has what is left of the three seconds or one second, and a frame that never answers is a problem said
// with the frame.

import { describe, expect, it } from "vitest";
import { settle } from "../integration/__tests__/theme-shots";

import type { Page } from "playwright";

interface Found {
  readonly scrolled: readonly string[];
  readonly open: readonly string[];
  readonly moving: readonly string[];
  readonly kept?: number;
  readonly keptShown?: number;
}

const CLEAN: Found = { scrolled: [], open: [], moving: [] };
const DRAWING: Found = { scrolled: [], open: [], moving: ["a chart is still drawing: capi-overview-page"] };
// A tooltip that stays open.
const OPEN: Found = { scrolled: [], open: ["Healthy"], moving: [] };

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
    frameElement: async () => ({ evaluate: async () => shows, dispose: async () => {} }),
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
// The frame of the cluster that shows and does not answer until `silentFor` ms have passed since it was made, and then
// answers what `found` says, with the moment of its first answer.
function lateFrame(silentFor: number, found: Found) {
  const made = Date.now();
  let answered: number | undefined;
  const frame = frameOf("https://shown.renderer", () => {
    if (Date.now() - made < silentFor) return "never";
    answered ??= Date.now();
    return { after: 50, found };
  });

  return Object.assign(frame, { answered: () => answered });
}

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

  it("says a frame that shows and never answers within its bound, with the frame, only once 20 seconds have passed and not at three, and reads the others meanwhile", async () => {
    const silent = frameOf("https://shown.renderer", () => "never");
    const root = rootFrame();
    const started = Date.now();

    expect(await settle(windowOf([root, silent]))).toEqual([
      "the frame https://shown.renderer did not answer within 1000 ms",
    ]);
    expect(root.reads()).toBeGreaterThanOrEqual(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(20000);
    expect(Date.now() - started).toBeLessThan(23000);
  }, 30000);

  it("waits past the three seconds for a frame that shows and does not answer for five, and gives nothing once it answers with nothing to settle", async () => {
    const late = lateFrame(5000, CLEAN);
    const started = Date.now();

    expect(await settle(windowOf([rootFrame(), late]))).toEqual([]);
    expect(Date.now() - started).toBeGreaterThanOrEqual(5000);
    expect(Date.now() - started).toBeLessThan(8000);
  }, 30000);

  it("says a tooltip that never closes in a frame that answers at once after the three seconds, and not later", async () => {
    const open = frameOf("https://shown.renderer", () => ({ after: 50, found: OPEN }));
    const started = Date.now();

    expect(await settle(windowOf([rootFrame(), open]))).toEqual(['a tooltip is open: "Healthy"']);
    expect(Date.now() - started).toBeGreaterThanOrEqual(3000);
    expect(Date.now() - started).toBeLessThan(4000);
  }, 30000);

  it("gives a tooltip that stays open in a frame that answers only after five seconds one second from its first answer", async () => {
    const late = lateFrame(5000, OPEN);

    expect(await settle(windowOf([rootFrame(), late]))).toEqual(['a tooltip is open: "Healthy"']);

    const since = Date.now() - (late.answered() ?? Number.NaN);

    expect(since).toBeGreaterThanOrEqual(1000);
    expect(since).toBeLessThan(2000);
  }, 30000);

  it("waits for a frame that does not answer while the element that the screenshot keeps in view, which it holds, is not there", async () => {
    const late = lateFrame(5000, { ...CLEAN, kept: 1, keptShown: 1 });
    const started = Date.now();

    expect(await settle(windowOf([rootFrame(), late]), { keepScroll: '[data-testid="capi-tree-selected"]' })).toEqual(
      [],
    );
    expect(Date.now() - started).toBeGreaterThanOrEqual(5000);
  }, 30000);
});

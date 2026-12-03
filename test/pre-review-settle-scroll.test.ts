// @vitest-environment jsdom
/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The scroll that `settle` keeps before a screenshot (SPEC-0007, P12): the read of the frame runs here on a document of
// jsdom, which has no layout, so each scroller holds the scroll that the case gives it. A case that scrolled an element
// into view itself keeps the scroll of the scrollers that hold that element, and every other scroller is reset to its
// top and read back.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { settle } from "../integration/__tests__/theme-shots";

import type { Page } from "playwright";

// A scroller of the document whose scroll is what the case sets, and whose reset holds unless `stuck`.
function scroller(testId: string, scrollTop: number, { stuck = false } = {}): HTMLElement {
  const element = document.createElement("div");
  let top = scrollTop;

  element.dataset.testid = testId;
  Object.defineProperty(element, "scrollTop", {
    get: () => top,
    set: (value: number) => {
      if (!stuck) top = value;
    },
  });
  return element;
}

// The window of one frame, the root frame, whose read runs on this document.
function windowOfDocument(): Page {
  const frame = {
    url: () => "app://root",
    parentFrame: () => null,
    evaluate: (read: (argument: unknown) => unknown, argument: unknown) => read(argument),
  };

  return { frames: () => [frame], mouse: { move: async () => {} } } as unknown as Page;
}

// What jsdom leaves out of the document that Chromium gives the frame: its scrolling element and its animations.
beforeEach(() => {
  Object.defineProperty(document, "scrollingElement", { value: document.documentElement, configurable: true });
  Object.assign(document, { getAnimations: () => [] });
});

afterEach(() => {
  document.body.replaceChildren();
});

describe("the scroll that settle keeps (SPEC-0007, P12)", () => {
  it("keeps the scroll of the scrollers that hold the element that the case scrolled into view, and resets and reads back every other one", async () => {
    const overview = scroller("capi-overview-page", 240);
    const providers = document.createElement("div");
    const other = scroller("capi-clusters-page", 120);

    providers.dataset.testid = "capi-overview-providers";
    overview.append(providers);
    document.body.append(overview, other);

    expect(await settle(windowOfDocument(), { keepScroll: '[data-testid="capi-overview-providers"]' })).toEqual([]);
    expect(overview.scrollTop).toBe(240);
    expect(other.scrollTop).toBe(0);
  }, 10000);

  it("says a scroller that the case did not scroll and that stays scrolled, beside the one that it keeps", async () => {
    const overview = scroller("capi-overview-page", 240);
    const providers = document.createElement("div");
    const other = scroller("capi-clusters-page", 120, { stuck: true });

    providers.dataset.testid = "capi-overview-providers";
    overview.append(providers);
    document.body.append(overview, other);

    expect(await settle(windowOfDocument(), { keepScroll: '[data-testid="capi-overview-providers"]' })).toEqual([
      "the page is not at its top: capi-clusters-page scrolled by 120 px",
    ]);
  }, 10000);
});

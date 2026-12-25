// @vitest-environment jsdom
/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The error views of the host that the walk of the pass before a milestone review reads in a frame (SPEC-0007, P9, "Notes
// and deviations"), on a document of jsdom that holds them as the host draws them at v2.2.0
// (freelens:packages/ui-components/error-boundary/src/error-boundary.tsx:88-121): an element of the class
// `ErrorBoundary`, with the stack of the components and the stack of the error, each in a block of code under a line of
// its own.

import { afterEach, describe, expect, it } from "vitest";
import { errorViews } from "../integration/__tests__/pre-review-walk";

import type { Frame } from "playwright";

// The frame of a cluster, whose read runs on this document.
const FRAME = {
  locator: (selector: string) => ({
    evaluateAll: async (read: (views: Element[]) => unknown) => read([...document.querySelectorAll(selector)]),
  }),
} as unknown as Frame;

// A block of an error view: its line, then the stack.
function block(line: string, stack: string): HTMLElement {
  const code = document.createElement("code");
  const words = document.createElement("p");

  words.textContent = line;
  code.append(words, stack);
  return code;
}

// Draws an error view of the host in the document.
function drawErrorView(componentStack: string, stack: string): void {
  const view = document.createElement("div");
  const wrapper = document.createElement("div");

  view.className = "ErrorBoundary";
  wrapper.append(block("Component stack:", componentStack), block("Error stack:", stack));
  view.append(document.createElement("h5"), document.createElement("p"), wrapper, document.createElement("button"));
  document.body.append(view);
}

describe("the error views that the walk reads in a frame (P9)", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("are given each in words, with the first line of the stack of its error, and never of the stack of its components", async () => {
    drawErrorView("\n    at Row (app://a.js:1:1)\n    at List", "TypeError: no name\n    at Row (app://a.js:1:1)");
    drawErrorView("\n    at Section", "Error: no conditions\n    at Section");

    await expect(errorViews(FRAME)).resolves.toEqual([
      "an error view of the host in the place of a part: TypeError: no name",
      "an error view of the host in the place of a part: Error: no conditions",
    ]);
  });

  it("are none in a frame whose parts are drawn", async () => {
    document.body.append(document.createElement("main"));

    await expect(errorViews(FRAME)).resolves.toEqual([]);
  });
});

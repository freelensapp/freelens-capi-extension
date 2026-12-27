/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// A locator of Playwright over elements that a test rendered, so that a unit case runs the readers of the sessions in
// Freelens (`list-search.ts` and `list-page.ts` of `integration/__tests__/`, and those of a kind) on the view that they
// read there: a test id that a view and its reader do not share then fails on every pull request, and not only in the
// session that opens the view. It has the methods that those readers call, each on the elements as they are, with no
// wait: an element that is not there is an error.

import type { Locator } from "playwright";

function located(found: () => Element[], what: string): Locator {
  const one = () => {
    const [element, ...others] = found();

    if (element === undefined || others.length > 0) {
      throw new Error(`${what} finds ${others.length + (element === undefined ? 0 : 1)} elements, not one`);
    }
    return element;
  };
  const within = (selector: string) =>
    located(
      () => [...new Set(found().flatMap((element) => [...element.querySelectorAll(selector)]))],
      `${what} ${selector}`,
    );
  const locator = {
    locator: within,
    getByTestId: (testId: string) => within(`[data-testid="${testId}"]`),
    filter: ({ hasText }: { readonly hasText: RegExp }) =>
      located(() => found().filter((element) => hasText.test(element.textContent ?? "")), `${what} with ${hasText}`),
    first: () => located(() => found().slice(0, 1), `the first of ${what}`),
    count: async () => found().length,
    allTextContents: async () => found().map((element) => element.textContent ?? ""),
    textContent: async () => one().textContent,
    evaluate: async (read: (element: Element, argument: unknown) => unknown, argument?: unknown) =>
      read(one(), argument),
    evaluateAll: async (read: (elements: Element[], argument: unknown) => unknown, argument?: unknown) =>
      read(found(), argument),
    waitFor: async () => {
      one();
    },
  };

  return locator as unknown as Locator;
}

// A copy of an element without the tooltips that the stub of the host draws beside what they tell of, each a hidden
// `span` (`tooltipOf` of `freelens-extensions.ts`), as no view draws one: the host draws a tooltip in the body, on a
// hover (freelens:packages/ui-components/tooltip/src/tooltip.tsx:141-167).
function withoutTooltips(element: Element): Element {
  const copy = element.cloneNode(true) as Element;

  for (const tooltip of copy.querySelectorAll("span[hidden]")) tooltip.remove();
  return copy;
}

/** The locator of an element that a test rendered, read as it is at each call. */
export function locatorOf(element: Element): Locator {
  return located(() => [withoutTooltips(element)], "the element");
}

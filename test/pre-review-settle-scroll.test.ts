// @vitest-environment jsdom
/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The scroll that `settle` keeps before a screenshot, and the frames that it reads (SPEC-0007, P12): the read of the
// root frame runs here on a document of jsdom, which has no layout, so each scroller holds the scroll that the case
// gives it, each element the box that the case gives it, and what the page draws at a point is read from those boxes,
// and each frame of a cluster is an iframe of that document, whose element `settle` reads as Playwright reads
// it from the root frame. A case that scrolled an element into view itself keeps the scroll of the scrollers that hold
// that element, which must show from its top to its bottom, and every other scroller is reset to its top and read back;
// the frame of a cluster that the window keeps with an opacity of 0, as Freelens keeps every cluster but the one that it
// shows, is not read.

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

// An element of the document with a box in the window of jsdom, 1024 by 768, which has no layout of its own.
function boxed(element: HTMLElement, top: number, height: number): HTMLElement {
  return placed(element, 0, top, 800, height);
}

// The same, with the left edge and the width that the case gives it.
function placed(element: HTMLElement, left: number, top: number, width: number, height: number): HTMLElement {
  element.getBoundingClientRect = () =>
    ({ width, height, left, top, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;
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

// The ancestors that clip an element in Chromium when their overflow is not visible, the nearest first: of one that is
// out of the flow, the one that its place is measured from and those that clip that one, a positioned one for
// `absolute` and a transformed one for `absolute` and `fixed` alike.
function clippersOf(element: Element): Element[] {
  const clippers: Element[] = [];
  let out = getComputedStyle(element).position;

  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    const { position, transform } = getComputedStyle(at);
    const measured =
      transform.startsWith("translate") || (out === "absolute" && ["absolute", "fixed", "relative"].includes(position));

    if (["absolute", "fixed"].includes(out) && !measured) continue;
    out = position;
    clippers.push(at);
  }
  return clippers;
}

// The stack of the elements at a point of the window, which jsdom does not tell, as Chromium gives it: the elements
// whose box meets the square of one pixel from the point, [x, x + 1) by [y, y + 1), where none of the ancestors that
// clip them (`clippersOf`) and whose overflow is not visible cuts them, the last in the order of the document first, as
// Chromium draws a child and a later sibling over what comes before them; nothing outside the window of jsdom, 1024 by
// 768. What the page draws there is the first of them that draws something, which the read decides on their style.
function stackAt(x: number, y: number): Element[] {
  const meets = (element: Element) => {
    const box = element.getBoundingClientRect();
    let [left, top, right, bottom] = [box.left, box.top, box.right, box.bottom];

    if (box.width <= 0 || box.height <= 0) return false;
    for (const at of clippersOf(element)) {
      const style = getComputedStyle(at);

      if (style.overflowX === "visible" && style.overflowY === "visible") continue;

      const clip = at.getBoundingClientRect();

      [left, top] = [Math.max(left, clip.left), Math.max(top, clip.top)];
      [right, bottom] = [Math.min(right, clip.right), Math.min(bottom, clip.bottom)];
    }
    return left < right && top < bottom && left < x + 1 && right > x && top < y + 1 && bottom > y;
  };

  if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return [];
  return [...document.querySelectorAll("*")].filter(meets).reverse();
}

// An element that draws a background, as the sidebar of the frame, the drawer of the details, a notification or a header
// fixed over the page do in the host: an element that draws nothing lets the read through to the element under it.
function painted<T extends HTMLElement>(element: T): T {
  element.style.backgroundColor = "rgb(36, 41, 46)";
  return element;
}

// What jsdom leaves out of the document that Chromium gives the frame: its scrolling element, its animations and the
// stack of the elements at a point.
beforeEach(() => {
  Object.defineProperty(document, "scrollingElement", { value: document.documentElement, configurable: true });
  Object.assign(document, { getAnimations: () => [], elementsFromPoint: stackAt });
});

afterEach(() => {
  document.body.replaceChildren();
});

describe("the scroll that settle keeps (SPEC-0007, P12)", () => {
  it("keeps the scroll of the scrollers that hold the element that the case scrolled into view, and resets and reads back every other one", async () => {
    const overview = scroller("capi-overview-page", 240);
    const providers = boxed(document.createElement("div"), 100, 400);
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
    const providers = boxed(document.createElement("div"), 100, 400);
    const other = scroller("capi-clusters-page", 120, { stuck: true });

    providers.dataset.testid = "capi-overview-providers";
    overview.append(providers);
    document.body.append(overview, other);

    expect(await settle(windowOfDocument(), { keepScroll: '[data-testid="capi-overview-providers"]' })).toEqual([
      "the page is not at its top: capi-clusters-page scrolled by 120 px",
    ]);
  }, 10000);
});

describe("the lists inside the page, which settle resets as the page (SPEC-0007, P12)", () => {
  it("resets every element inside the page that scrolls, the list of the tree and a list of the host, and reads it back", async () => {
    const page = scroller("capi-tree-page", 0);
    const tree = scroller("capi-tree", 300);
    const host = scroller("host-list", 120);

    page.append(tree, host);
    document.body.append(page);

    expect(await settle(windowOfDocument())).toEqual([]);
    expect(tree.scrollTop).toBe(0);
    expect(host.scrollTop).toBe(0);
  }, 10000);

  it("says a list inside the page that stays scrolled, by its test id", async () => {
    const page = scroller("capi-tree-page", 0);
    const tree = scroller("capi-tree", 300, { stuck: true });

    page.append(tree);
    document.body.append(page);

    expect(await settle(windowOfDocument())).toEqual(["the page is not at its top: capi-tree scrolled by 300 px"]);
  }, 10000);

  // A list at its top when the read begins, which the page scrolls during the read: the read finds it again at its end,
  // so that the screenshot of that read, and not the next one, fails on it (R74, 1).
  it("says a list inside the page that was at its top when the read began and that the page scrolls during every read", async () => {
    const page = scroller("capi-clusters-page", 0);
    const list = document.createElement("div");
    let reads = 0;
    let top = 0;

    list.dataset.testid = "host-list";
    Object.defineProperty(list, "scrollTop", {
      get: () => {
        reads += 1;
        return reads === 1 ? 0 : top || 300;
      },
      set: (value: number) => {
        top = value;
      },
    });
    page.append(list);
    document.body.append(page);

    expect(await settle(windowOfDocument())).toEqual(["the page is not at its top: host-list scrolled by 300 px"]);
  }, 10000);

  it("resets a list inside the page that the page scrolled once during the first read, before the screenshot", async () => {
    const page = scroller("capi-clusters-page", 0);
    const list = document.createElement("div");
    let scrolled = false;
    let top = 0;

    list.dataset.testid = "host-list";
    Object.defineProperty(list, "scrollTop", {
      get: () => {
        const at = top;

        if (!scrolled) {
          scrolled = true;
          top = 300;
        }
        return at;
      },
      set: (value: number) => {
        top = value;
      },
    });
    page.append(list);
    document.body.append(page);

    expect(await settle(windowOfDocument())).toEqual([]);
    expect(list.scrollTop).toBe(0);
  }, 10000);

  it("keeps the list of the tree at the selected node, whose row lies inside the window, and resets every other list", async () => {
    const page = scroller("capi-tree-page", 0);
    const tree = scroller("capi-tree", 500);
    const host = scroller("host-list", 120);
    const row = boxed(document.createElement("div"), 300, 31);

    row.setAttribute("role", "row");
    row.setAttribute("aria-selected", "true");
    tree.append(row);
    page.append(tree, host);
    document.body.append(page);

    expect(
      await settle(windowOfDocument(), {
        keepScroll: '[data-testid="capi-tree"] [role="row"][aria-selected="true"]',
      }),
    ).toEqual([]);
    expect(tree.scrollTop).toBe(500);
    expect(host.scrollTop).toBe(0);
  }, 10000);

  it("says the row of the selected node that does not lie inside the window, whole or in part, and an element kept that is not there", async () => {
    const selected = '[data-testid="capi-tree"] [role="row"][aria-selected="true"]';
    const page = scroller("capi-tree-page", 0);
    const tree = scroller("capi-tree", 500);
    const row = boxed(document.createElement("div"), 800, 31);

    row.setAttribute("role", "row");
    row.setAttribute("aria-selected", "true");
    tree.append(row);
    page.append(tree);
    document.body.append(page);

    expect(await settle(windowOfDocument(), { keepScroll: selected })).toEqual([
      `the element that the screenshot shows is not inside the window: ${selected}`,
    ]);
    // Cut by the bottom of the window: it meets the window, and does not show from its top to its bottom.
    boxed(row, 750, 31);
    expect(await settle(windowOfDocument(), { keepScroll: selected })).toEqual([
      `the element that the screenshot shows is not inside the window: ${selected}`,
    ]);
    row.remove();
    expect(await settle(windowOfDocument(), { keepScroll: selected })).toEqual([
      `the element that the screenshot shows is not there: ${selected}`,
    ]);
  }, 20000);
});

// The tab layout of the host around a page of the extension, as Freelens 2.1.0 draws the overview in a window 1280 by
// 900 (`tab-layout.scss`): the strip of the tabs, 34 px high at the top of the frame, and 16 px under it `main`, which
// clips the page that scrolls inside it; the page holds what the case gives it.
function tabLayout(...inside: HTMLElement[]): HTMLElement {
  const layout = document.createElement("div");
  const strip = boxed(document.createElement("div"), 0, 34);
  const main = boxed(document.createElement("main"), 50, 700);
  const page = boxed(scroller("capi-overview-page", 600), 50, 700);

  layout.className = "TabLayout";
  strip.className = "Tabs center";
  main.style.overflowY = "hidden";
  main.style.overflowX = "auto";
  page.style.overflowY = "auto";
  page.append(...inside);
  main.append(page);
  layout.append(strip, main);
  document.body.append(layout);
  return layout;
}

// The drawer of the details over that page, from 480 to the right edge of the window and from its top to its bottom,
// its content under a title of 54 px, over the dock, and the last section of the details from `top` to 8 px over that
// bottom, which is 10 px under the end of `main`.
function endOfTheDrawer(top: number): Record<"section" | "drawer" | "main", HTMLElement> & { selector: string } {
  const drawer = painted(placed(document.createElement("div"), 480, 0, 544, 768));
  const content = placed(document.createElement("div"), 480, 54, 544, 714);
  const section = placed(document.createElement("div"), 504, top, 496, 760 - top);
  const layout = tabLayout(drawer);
  const dock = painted(placed(document.createElement("div"), 0, 750, 1024, 18));

  // The drawer is drawn over the dock by its z-index in the host, and by the order of the document here.
  dock.className = "Dock";
  document.body.prepend(dock);
  drawer.className = "Drawer right";
  drawer.style.position = "absolute";
  content.className = "drawer-content";
  content.style.overflowY = "auto";
  section.dataset.testid = "capi-details-section-events";
  content.append(section);
  drawer.append(content);
  return {
    selector: '[data-testid="capi-details-section-events"]',
    section,
    drawer,
    main: layout.querySelector("main") as HTMLElement,
  };
}

const SELECTED_ROW = '[data-testid="capi-tree"] [role="row"][aria-selected="true"]';

// The details of a node over the tree as the walk of the fifth pull request photographed them, at the place that its
// probe read in a frame of 1205 by 839 CSS pixels, cut by the window of jsdom: the row of the selected node at [200, 184,
// 1189, 217] in the list of the tree, which clips it at [200, 85, 1205, 806], with the cell of its name; the sidebar of the
// frame at [0, 0, 200, 839] and the drawer of the details from 480, each holding the area that takes the pointer to
// resize it, [194, 0, 206, 839] and [474, 0, 486, 839], which the host draws over the row by a z-index and the fake of
// the stack by the order of the document. The two areas draw nothing.
function rowUnderResizingAreas(): { sidebarArea: HTMLElement; drawerArea: HTMLElement } {
  const tree = document.createElement("div");
  const list = placed(document.createElement("div"), 200, 85, 1005, 721);
  const row = placed(document.createElement("div"), 200, 184, 989, 33);
  const name = placed(document.createElement("div"), 200, 184, 400, 33);
  const sidebar = painted(placed(document.createElement("div"), 0, 0, 200, 839));
  const sidebarArea = placed(document.createElement("div"), 194, 0, 12, 839);
  const drawer = painted(placed(document.createElement("div"), 480, 0, 725, 839));
  const drawerArea = placed(document.createElement("div"), 474, 0, 12, 839);

  tree.dataset.testid = "capi-tree";
  list.className = "list";
  list.style.overflowY = "auto";
  row.setAttribute("role", "row");
  row.setAttribute("aria-selected", "true");
  name.textContent = "rolling-out-control-plane-machine";
  sidebar.className = "main-layout-module__sidebar--4VRWJ";
  drawer.className = "Drawer right";
  sidebarArea.className = "ResizingAnchor horizontal";
  drawerArea.className = "ResizingAnchor horizontal";
  row.append(name);
  list.append(row);
  tree.append(list);
  sidebar.append(sidebarArea);
  drawer.append(drawerArea);
  document.body.append(tree, sidebar, drawer);
  return { sidebarArea, drawerArea };
}

describe("the element that a screenshot keeps in view, read by what the page draws there (SPEC-0007, P12)", () => {
  // The overview whose search matches nothing, as the walk of #59 photographed it: the empty state of the list in the
  // middle of the window, and the toolbar of the list, with the words searched and the count, cut in half at the top,
  // where `main` clips the page; nothing is drawn over it, and the words are the same whether its top lies under the
  // strip of the tabs or in the margin of `main` under it (R75, 2).
  it("says not inside the window the top of the toolbar of the list that `main` clips, under the strip of the tabs and in its margin alike", async () => {
    const toolbar = boxed(document.createElement("div"), 17, 64);
    const selector = '[data-testid="capi-overview-page"] .header';

    toolbar.className = "header";
    tabLayout(toolbar);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is not inside the window: ${selector}`,
    ]);
    boxed(toolbar, 36, 64);
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is not inside the window: ${selector}`,
    ]);
    boxed(toolbar, 50, 64);
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([]);
  }, 20000);

  // The part of the providers of the restricted session, as #59 photographed it when the read of the inventory is
  // refused: brought into view from its middle, its top above the `main` that clips it, its bottom under the window.
  it("says not inside the window the part of the providers whose top `main` clips under the strip of the tabs", async () => {
    const part = boxed(document.createElement("section"), 2, 1400);
    const selector = '[data-testid="capi-overview-providers"]';

    part.dataset.testid = "capi-overview-providers";
    tabLayout(part);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is not inside the window: ${selector}`,
    ]);
  }, 10000);

  // The drawer of the details of the extension, which the host draws inside the page and out of its flow, `position:
  // absolute`, from the top of the frame to its bottom, over the dock under `main` (`drawer.scss`): what the case
  // scrolled to the end of the drawer shows over the dock. A run of the session of the events refused such a page when
  // the read cut the drawer by `main` (SPEC-0007, "Notes and deviations").
  it("reads whole the end of the drawer of the details, which is out of the flow of the `main` that it reaches under", async () => {
    const { selector } = endOfTheDrawer(600);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([]);
  }, 10000);

  it("still says not inside the window what the drawer itself clips, and what an ancestor that its place is measured from clips", async () => {
    const words = (selector: string) => [`the element that the screenshot shows is not inside the window: ${selector}`];
    const { selector, section, drawer, main } = endOfTheDrawer(600);

    // Its end under the bottom of the content of the drawer, which scrolls.
    boxed(section, 660, 120);
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual(words(selector));
    boxed(section, 600, 160);
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([]);
    main.style.position = "relative";
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual(words(selector));
    // The place of a fixed one is measured from the window, or from an ancestor that is transformed.
    drawer.style.position = "fixed";
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([]);
    main.style.transform = "translateX(0px)";
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual(words(selector));
  }, 20000);

  it("names an element fixed or sticky over the top of the element kept, by its test id", async () => {
    const heading = boxed(document.createElement("h6"), 120, 20);
    const sticky = painted(boxed(document.createElement("div"), 110, 20));
    const selector = '[data-testid="capi-overview-page"] h6';

    sticky.dataset.testid = "capi-sticky";
    tabLayout(heading, sticky);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is covered at its top by capi-sticky: ${selector}`,
    ]);
    boxed(sticky, 125, 20);
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is covered at its bottom by capi-sticky: ${selector}`,
    ]);
    boxed(sticky, 300, 20);
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([]);
  }, 20000);

  // A notification of the host at the top right of the window, over the right end of the toolbar of the list, where the
  // host draws its search with the words searched: the rest of the toolbar shows, and the toolbar does not (R75, 1).
  it("counts as outside the window the right end of the toolbar of the list under a notification at the top right", async () => {
    const toolbar = boxed(document.createElement("div"), 50, 64);
    const notifications = painted(placed(document.createElement("div"), 700, 40, 324, 60));
    const selector = '[data-testid="capi-overview-page"] .header';

    toolbar.className = "header";
    notifications.className = "Notifications";
    tabLayout(toolbar);
    document.body.append(notifications);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is covered at its top by div.Notifications: ${selector}`,
    ]);
    notifications.remove();
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([]);
  }, 20000);

  // A cover drawn in an opaque color whose last number is 0, black as a dark theme of high contrast draws its surfaces,
  // or yellow: three values and no alpha, so it draws, and the toolbar under it does not show.
  it("counts as a cover a notification drawn in black or in yellow, opaque colors whose last number is 0", async () => {
    const toolbar = boxed(document.createElement("div"), 50, 64);
    const notifications = placed(document.createElement("div"), 700, 40, 324, 60);
    const selector = '[data-testid="capi-overview-page"] .header';

    toolbar.className = "header";
    notifications.className = "Notifications";
    notifications.style.backgroundColor = "rgb(0, 0, 0)";
    tabLayout(toolbar);
    document.body.append(notifications);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is covered at its top by div.Notifications: ${selector}`,
    ]);
    notifications.style.backgroundColor = "rgb(255, 255, 0)";
    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is covered at its top by div.Notifications: ${selector}`,
    ]);
  }, 20000);

  // The details of a node over the tree: the drawer covers the right part of the row of the selected node, whose left
  // part shows from its top to its bottom.
  it("takes the row of the selected node for shown when its left part shows from its top to its bottom, the drawer of the details over its right part", async () => {
    const selected = '[data-testid="capi-tree"] [role="row"][aria-selected="true"]';
    const tree = scroller("capi-tree", 500);
    const row = boxed(document.createElement("div"), 300, 33);
    const drawer = painted(document.createElement("div"));

    drawer.getBoundingClientRect = () =>
      ({ width: 724, height: 768, left: 300, top: 0, right: 1024, bottom: 768, x: 300, y: 0 }) as DOMRect;
    drawer.className = "Drawer right";
    row.setAttribute("role", "row");
    row.setAttribute("aria-selected", "true");
    tree.append(row);
    document.body.append(tree, drawer);

    expect(await settle(windowOfDocument(), { keepScroll: selected })).toEqual([]);
    // The drawer over the whole row: no line shows it.
    drawer.getBoundingClientRect = () =>
      ({ width: 1024, height: 768, left: 0, top: 0, right: 1024, bottom: 768, x: 0, y: 0 }) as DOMRect;
    expect(await settle(windowOfDocument(), { keepScroll: selected })).toEqual([
      `the element that the screenshot shows is covered at its top by div.Drawer: ${selected}`,
    ]);
  }, 20000);

  // The overview whose search matches nothing as the fourth pull request kept it in view, by its empty state in the
  // middle of the window, whose message lies over the lines of the read: the empty state shows whole, so the read passes
  // that screenshot, the toolbar cut at the top, which the toolbar kept in view fixes (R75, 3 and 4).
  it("counts as the element kept a point that lands on an element inside it, and passes the empty state of the list kept in the middle of the window", async () => {
    const toolbar = boxed(document.createElement("div"), 17, 64);
    const empty = boxed(document.createElement("div"), 380, 60);
    const message = boxed(document.createElement("div"), 380, 60);
    const selector = '[data-testid="capi-overview-page"] .NoItems';

    toolbar.className = "header";
    empty.className = "NoItems";
    message.className = "message";
    empty.append(message);
    tabLayout(toolbar, empty);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([]);
  }, 10000);

  // A notification of the host is drawn by an element inside the container of the notifications: the words name the
  // container, the outermost element drawn there that does not hold the element kept (R75, 4).
  it("names the outermost element drawn over the element kept that does not hold it, not the element inside it that the point lands on", async () => {
    const toolbar = boxed(document.createElement("div"), 50, 64);
    const notifications = document.createElement("div");
    const notification = painted(placed(document.createElement("div"), 700, 40, 324, 60));
    const selector = '[data-testid="capi-overview-page"] .header';

    toolbar.className = "header";
    notifications.className = "Notifications";
    notification.className = "notification";
    notifications.append(notification);
    tabLayout(toolbar);
    document.body.append(notifications);

    expect(await settle(windowOfDocument(), { keepScroll: selector })).toEqual([
      `the element that the screenshot shows is covered at its top by div.Notifications: ${selector}`,
    ]);
  }, 10000);

  // The row of the selected node whose box reaches past the left edge of the list of the tree that clips it, under the
  // sidebar of the frame, with the drawer of the details over its right part: the part of the row that the list and the
  // window show is drawn whole, and the read spreads its five lines over it, never over the whole box, whose first line
  // would meet the sidebar (a run of the planted runs of the fifth pull request refused such a page).
  it("reads the row of the selected node on the part of it that its list shows, its box reaching under the sidebar of the frame and the drawer over its right part", async () => {
    const selected = '[data-testid="capi-tree"] [role="row"][aria-selected="true"]';
    const sidebar = painted(placed(document.createElement("div"), 0, 0, 300, 768));
    const tree = placed(scroller("capi-tree", 500), 300, 100, 724, 600);
    const row = placed(document.createElement("div"), 0, 300, 1024, 33);
    const drawer = painted(placed(document.createElement("div"), 500, 0, 524, 768));

    sidebar.className = "main-layout-module__sidebar";
    tree.style.overflowY = "auto";
    drawer.className = "Drawer right";
    row.setAttribute("role", "row");
    row.setAttribute("aria-selected", "true");
    tree.append(row);
    document.body.append(sidebar, tree, drawer);

    expect(await settle(windowOfDocument(), { keepScroll: selected })).toEqual([]);
  }, 10000);

  // The areas of the host that take the pointer to resize the sidebar of the frame and the drawer of the details, each
  // 12 px wide over the edge of what it resizes, draw nothing over the two ends of the row of the selected node, the
  // cell of its name drawn under them: a walk of the fifth pull request refused such a page with the sidebar for a
  // cover when the read took the first element of the stack (SPEC-0007, "Notes and deviations").
  it("lets a point through the areas that resize the sidebar and the drawer, which draw nothing over the two ends of the row of the selected node", async () => {
    rowUnderResizingAreas();

    expect(await settle(windowOfDocument(), { keepScroll: SELECTED_ROW })).toEqual([]);
  }, 10000);

  it("still counts as a cover an element that draws something at the place of the area that resizes the sidebar or the drawer", async () => {
    const { sidebarArea, drawerArea } = rowUnderResizingAreas();

    painted(sidebarArea);
    expect(await settle(windowOfDocument(), { keepScroll: SELECTED_ROW })).toEqual([
      `the element that the screenshot shows is covered at its top by div.main-layout-module__sidebar--4VRWJ: ${SELECTED_ROW}`,
    ]);
    sidebarArea.style.backgroundColor = "";
    drawerArea.style.borderLeft = "1px solid rgb(66, 133, 244)";
    expect(await settle(windowOfDocument(), { keepScroll: SELECTED_ROW })).toEqual([
      `the element that the screenshot shows is covered at its top by div.Drawer: ${SELECTED_ROW}`,
    ]);
  }, 20000);

  // The row of the selected node at the end of the list of the tree, which a full pass of the fifth pull request refused
  // although its screenshots show it whole, at the place that its probe read in a frame of 1205 by 839 CSS pixels, 71 px
  // higher to fit the window of jsdom: the row at [200, 702.4, 1189, 735.4], 0.4 px past the bottom of the list that
  // clips it at [200, 14.4, 1205, 735], and from that bottom the footer of the layout, which holds the dock of the host,
  // its tabs, which draw their top border, and the area that resizes the dock, which draws nothing. The square of the
  // point 1 px inside the bottom of the row meets the footer; that of the point 2 px inside does not (SPEC-0007, "Notes
  // and deviations").
  it("reads the row of the selected node whose box ends a fraction of a pixel past the bottom of the list that clips it, above the footer of the layout", async () => {
    const tree = document.createElement("div");
    const list = placed(document.createElement("div"), 200, 14.4, 1005, 720.6);
    const row = placed(document.createElement("div"), 200, 702.4, 989, 33);
    const footer = placed(document.createElement("div"), 200, 735, 1005, 33);
    const dock = placed(document.createElement("div"), 200, 735, 1005, 33);
    const tabs = placed(document.createElement("div"), 200, 735, 1005, 33);
    const area = placed(document.createElement("div"), 200, 735, 1005, 12);

    tree.dataset.testid = "capi-tree";
    list.className = "list";
    list.style.overflowY = "auto";
    row.setAttribute("role", "row");
    row.setAttribute("aria-selected", "true");
    footer.className = "main-layout-module__footer---nGaS";
    dock.className = "Dock";
    tabs.className = "tabs-container";
    tabs.style.borderTop = "1px solid rgb(66, 133, 244)";
    area.className = "ResizingAnchor vertical";
    list.append(row);
    tree.append(list);
    dock.append(tabs, area);
    footer.append(dock);
    document.body.append(tree, footer);

    expect(await settle(windowOfDocument(), { keepScroll: SELECTED_ROW })).toEqual([]);
  }, 10000);

  // The row of the selected node under the part of the list of the tree that shows, inside the window: the page draws
  // the list there, which clips the row.
  it("says not inside the window an element that an ancestor clips, where the page draws that ancestor", async () => {
    const selected = '[data-testid="capi-tree"] [role="row"][aria-selected="true"]';
    const page = boxed(scroller("capi-tree-page", 0), 0, 768);
    const tree = boxed(scroller("capi-tree", 0), 100, 300);
    const row = boxed(document.createElement("div"), 500, 33);

    tree.style.overflowY = "auto";
    row.setAttribute("role", "row");
    row.setAttribute("aria-selected", "true");
    tree.append(row);
    page.append(tree);
    document.body.append(page);

    expect(await settle(windowOfDocument(), { keepScroll: selected })).toEqual([
      `the element that the screenshot shows is not inside the window: ${selected}`,
    ]);
  }, 10000);
});

describe("the focus, which settle takes off the page (SPEC-0007, P12)", () => {
  it("takes the focus off the element that holds it, which shows no outline in the screenshot", async () => {
    const tree = document.createElement("div");

    tree.dataset.testid = "capi-tree";
    tree.tabIndex = 0;
    document.body.append(tree);
    tree.focus();
    expect(document.activeElement).toBe(tree);

    expect(await settle(windowOfDocument())).toEqual([]);
    expect(document.activeElement).toBe(document.body);
  }, 10000);

  it("says an element that keeps its focus, by its test id", async () => {
    const tree = document.createElement("div");

    tree.dataset.testid = "capi-tree";
    tree.tabIndex = 0;
    // An element that takes its focus back as soon as it loses it.
    tree.blur = () => undefined;
    document.body.append(tree);
    tree.focus();

    expect(await settle(windowOfDocument())).toEqual(["a focus shows: capi-tree"]);
  }, 10000);
});

describe("the frames that settle reads (SPEC-0007, P12)", () => {
  it("does not read the frame of a cluster that the window keeps with an opacity of 0, which Playwright counts as visible, and reads the one that shows", async () => {
    const shown = document.createElement("iframe");
    const hidden = document.createElement("iframe");
    const reads = new Map<HTMLIFrameElement, number>();

    // The class `hidden` of the frames of the other clusters in Freelens: an opacity of 0, the frame left in place.
    hidden.style.opacity = "0";
    for (const element of [shown, hidden]) {
      element.getBoundingClientRect = () =>
        ({ width: 800, height: 600, left: 0, top: 0, right: 800, bottom: 600 }) as DOMRect;
    }
    document.body.append(shown, hidden);

    const frameOf = (element: HTMLIFrameElement, found: object) => ({
      url: () => `https://${element === hidden ? "hidden" : "shown"}.renderer`,
      parentFrame: () => ({}),
      frameElement: async () => ({
        // What Playwright counts as visible: a box and no `visibility: hidden`, whatever the opacity.
        isVisible: async () => true,
        evaluate: async (read: (node: Element) => unknown) => read(element),
        dispose: async () => {},
      }),
      evaluate: async () => {
        reads.set(element, (reads.get(element) ?? 0) + 1);
        return found;
      },
    });
    const root = windowOfDocument().frames()[0];
    const window = {
      frames: () => [
        root,
        frameOf(shown, { scrolled: [], open: [], moving: [] }),
        // What the other cluster shows, which the screenshot does not hold.
        frameOf(hidden, { scrolled: [], open: ["a tooltip of the other cluster"], moving: [] }),
      ],
      mouse: { move: async () => {} },
    } as unknown as Page;

    expect(await settle(window)).toEqual([]);
    expect(reads.get(shown)).toBe(1);
    expect(reads.get(hidden)).toBeUndefined();
  }, 10000);
});

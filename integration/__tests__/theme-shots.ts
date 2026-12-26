/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The case of the theme and the screenshot of the root window, which the session of the tree and the walk of the pass
// before a milestone review share (SPEC-0007, P1, P8; SPEC-0005, "Manual verification"). The theme is the one that the
// profile of the run names, by the preferences `theme` and `themeVariant`, which `TEST_THEME` and `TEST_THEME_VARIANT`
// say to the session; a screenshot is taken only when `TEST_SCREENSHOTS_DIR` names a folder. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import * as path from "node:path";
import { expect } from "vitest";

import type { Frame, Page } from "playwright";

// The folder of the screenshots, when the run names one.
export function screenshotsFolder(): string | undefined {
  return process.env.TEST_SCREENSHOTS_DIR || undefined;
}

// Makes the folder of the screenshots, when the run names one.
export function makeScreenshotsFolder(): void {
  const folder = screenshotsFolder();

  if (folder !== undefined) mkdirSync(folder, { recursive: true });
}

// Takes a screenshot of the root window into a file, whole or not at all: written to a temporary file beside it, whose
// name ends with no `.png`, and renamed over it, so that a signal that ends the session while it writes leaves no half
// of a PNG among the screenshots that the report reads (P12, P14). In CSS pixels, so that a file is the size of the
// window on a screen of any density, 1920 by 1080 at the large size, and the report reads from each the size that its
// name gives (SPEC-0007, P12, P14).
export async function writeScreenshot(window: Page, at: string): Promise<void> {
  const partial = `${at}.partial`;

  try {
    writeFileSync(partial, await window.screenshot({ scale: "css" }));
    renameSync(partial, at);
  } finally {
    rmSync(partial, { force: true });
  }
}

// Takes a screenshot of the root window, the sidebar and the frame of the cluster, what a person sees, into a file of
// the folder of the screenshots, when there is one, and says where; and returns its path, or nothing with no folder.
export async function shoot(window: Page, file: string): Promise<string | undefined> {
  const folder = screenshotsFolder();

  if (folder === undefined) return undefined;

  const at = path.join(folder, file);

  await writeScreenshot(window, at);
  console.log(`screenshot ${at}`);
  return at;
}

// The pages of the extension, each of which scrolls its whole view, and whose ancestors that scroll are the page of the
// host: the scroller of the page, which a screenshot shows from its top, as P12 has every list at its top, with every
// element inside the page that scrolls, the list of the tree and the lists of the host among them.
const PAGES = '[data-testid="capi-overview-page"], [data-testid="capi-clusters-page"], [data-testid="capi-tree-page"]';
// A tooltip of the host, or of the extension through it, that shows.
const TOOLTIPS = '[role="tooltip"], .Tooltip';

// The bound of one read of a frame (SPEC-0007, P12): a frame that shows answers within it, its read taking two frames of
// the page and the 150 ms between the two reads of its canvases. It does not grow with the deadline of `settle`, so that
// a frame that does not answer never takes the time of the others.
const FRAME_READ_MS = 1000;

// The time that `settle` gives what does not hold on a page whose frames answer (SPEC-0007, P12).
const SETTLE_MS = 3000;

// The longest wait of `settle` for the frames that show (SPEC-0007, P12, as SPEC-0008, "Changes to the approved specs",
// gives it): while every problem that the reads give is a frame that did not answer within the bound of its read,
// `settle` reads on until this bound has passed since it began, and not for the three seconds of the other problems. In
// a walk on a runner of CI the root frame and the frame of the cluster did not answer within those three seconds on the
// page of the Machines with the namespaces of every state, whose screenshot, taken right after, showed every row of its
// window drawn, and the walk of the other theme of the same run read the same entry within them. A frame that still
// does not answer once this bound has passed is the problem that it was before, in the same words.
const SILENT_FRAME_MS = 20 * 1000;

// What the other problems have at least once the frames answer after such a wait: what is left of the three seconds,
// or this if less is left, so that a page that only now answers can still be read back.
const ANSWERED_MS = 1000;

// What one read of a frame finds: the scrollers not at their top, the tooltips open, what still moves, and the element
// that still shows its focus; and the elements that the screenshot keeps in view that the frame holds, how many of them
// show from their top to their bottom, and why the first of the others does not.
interface FrameRead {
  readonly scrolled: readonly string[];
  readonly open: readonly string[];
  readonly moving: readonly string[];
  readonly focused: readonly string[];
  readonly kept: number;
  readonly keptShown: number;
  readonly keptHidden?: string;
}

const NOTHING: FrameRead = { scrolled: [], open: [], moving: [], focused: [], kept: 0, keptShown: 0 };

// What the screenshot keeps in view (SPEC-0007, P12): the selector of the element that the case or the page brought into
// the window, whose scrollers keep their scroll, and which must show from its top to its bottom.
export interface KeptInView {
  readonly keepScroll?: string;
}

// Whether the element of a frame shows, read from its parent frame: the root frame always shows, and the frame of a
// cluster when its element has a box in the window, no `visibility: hidden`, and neither it nor an ancestor has an
// opacity of 0. The window of Freelens keeps the frame of every other cluster in place with an opacity of 0, its class
// `hidden`, which the visibility of Playwright counts as shown; such a frame holds nothing of the screenshot, and one
// that does not render may never run `requestAnimationFrame`. A frame that went away does not show.
async function frameShows(frame: Frame): Promise<boolean> {
  if (frame.parentFrame() === null) return true;
  try {
    const element = await frame.frameElement();

    try {
      return await element.evaluate((node) => {
        // The element of a frame, an iframe of its parent frame.
        const iframe = node as Element;
        const box = iframe.getBoundingClientRect();

        if (box.width <= 0 || box.height <= 0 || box.right <= 0 || box.bottom <= 0) return false;
        if (box.left >= innerWidth || box.top >= innerHeight) return false;
        if (getComputedStyle(iframe).visibility === "hidden") return false;
        for (let at: Element | null = iframe; at !== null; at = at.parentElement) {
          if (Number.parseFloat(getComputedStyle(at).opacity) === 0) return false;
        }
        return true;
      });
    } finally {
      await element.dispose();
    }
  } catch {
    return false;
  }
}

// One read of a frame that shows: the scrollers of the page reset to their top and read back, every element inside the
// page that scrolls included, but those that hold the element that `keep` selects, which the case or the page brought
// into view; the focus taken off the page and no element that shows a focus outline, read back; the tooltips open; what
// still moves, the charts whose canvas changes between two reads a moment apart and the animations of a finite length
// that run; and whether the element that `keep` selects shows from its top to its bottom, read by what the page draws
// there. A frame that went away while it was read holds nothing of the screenshot.
async function readFrame(frame: Frame, { keepScroll: keep }: KeptInView): Promise<FrameRead> {
  return frame
    .evaluate(
      async ({ pages, tooltips, keep }) => {
        const scrollers = new Set<Element>();

        // The focus taken off the page: a screenshot is a page at rest, with no outline that a step before it left, the
        // keyboard path, the expansion of the tree or the selected row of the tree (P12). The element of the frame of a
        // cluster keeps the focus of the window, so that a key that a case presses after the screenshot still reaches
        // that frame, whose own focus is taken off when it is read.
        const active = document.activeElement as HTMLElement | null;

        if (active !== null && active.tagName !== "IFRAME") active.blur?.();

        for (const page of document.querySelectorAll(pages)) {
          for (let at: Element | null = page; at !== null; at = at.parentElement) scrollers.add(at);
          // Every element inside the page that scrolls, as the page does: the list of the tree, the lists of the host.
          for (const inside of page.querySelectorAll("*")) if (inside.scrollTop > 0) scrollers.add(inside);
        }
        if (document.scrollingElement !== null) scrollers.add(document.scrollingElement);

        // The scrollers that hold the element that the case scrolled into view keep their scroll, and they alone.
        const kept = keep === null ? [] : [...document.querySelectorAll(keep)];
        const holds = (scroller: Element) => kept.some((element) => scroller.contains(element));

        for (const scroller of scrollers) if (!holds(scroller) && scroller.scrollTop > 0) scroller.scrollTop = 0;
        await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

        const shown = (element: Element) => {
          const box = element.getBoundingClientRect();
          const style = getComputedStyle(element);

          return (
            box.width > 0 &&
            box.height > 0 &&
            box.right > 0 &&
            box.bottom > 0 &&
            box.left < innerWidth &&
            box.top < innerHeight &&
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            Number(style.opacity) > 0
          );
        };

        // A chart of the host draws on a canvas, which no animation of the page tells: two reads of each canvas that
        // shows, a moment apart, differ while it draws.
        const canvases = [...document.querySelectorAll("canvas")].filter(shown);
        const pixels = (canvas: HTMLCanvasElement) => {
          try {
            return canvas.toDataURL();
          } catch {
            return "";
          }
        };
        const before = canvases.map(pixels);

        await new Promise<void>((resolve) => setTimeout(resolve, 150));

        const moving = [
          ...canvases
            .filter((canvas, index) => pixels(canvas) !== before[index])
            .map(
              (canvas) =>
                `a chart is still drawing: ${canvas.closest("[data-testid]")?.getAttribute("data-testid") ?? "a canvas"}`,
            ),
          ...document
            .getAnimations()
            .filter(
              (animation) =>
                animation.playState === "running" &&
                Number.isFinite(Number(animation.effect?.getComputedTiming().endTime)),
            )
            .map(
              (animation) =>
                `an animation runs: ${(animation as CSSAnimation).animationName ?? (animation as CSSTransition).transitionProperty ?? "an animation of the page"}`,
            ),
        ];

        // The part of the window where an element can show: the window, cut by each ancestor that clips what it holds.
        // An element out of the flow, `position: absolute` or `fixed`, is not clipped by the ancestors under the one
        // that its place is measured from, which is positioned or transformed: so the `main` and the contents of the
        // layout of the host do not cut the drawer of the details, drawn in them and reaching over the dock under them.
        const visible = (element: Element) => {
          const view = { top: 0, left: 0, bottom: innerHeight, right: innerWidth };
          let { position } = getComputedStyle(element);

          for (let at = element.parentElement; at !== null; at = at.parentElement) {
            const style = getComputedStyle(at);
            const transformed = [style.transform, style.perspective, style.filter].some(
              (value) => (value || "none") !== "none",
            );
            const positioned = transformed || (style.position || "static") !== "static";

            if (position === "fixed" ? !transformed : position === "absolute" && !positioned) continue;
            position = style.position;
            if (style.overflowX === "visible" && style.overflowY === "visible") continue;

            const box = at.getBoundingClientRect();

            view.top = Math.max(view.top, box.top);
            view.left = Math.max(view.left, box.left);
            view.bottom = Math.min(view.bottom, box.bottom);
            view.right = Math.min(view.right, box.right);
          }
          return view;
        };

        // A color is clear when it is empty, `transparent`, or of an alpha of zero: the fourth value of a function
        // written with commas, `rgba(0, 0, 0, 0)`, or the value after its `/`, `rgb(0 0 0 / 0)`. Three values and no
        // `/` are an opaque color, whatever its numbers.
        const clear = (color: string) => {
          const value = color.trim();
          const inside = /^[a-z-]+\((.*)\)$/i.exec(value)?.[1];

          if (value === "" || value === "transparent") return true;
          if (inside === undefined) return false;

          const values = inside.split(",");
          const alpha = inside.includes("/") ? inside.slice(inside.lastIndexOf("/") + 1) : values[3];

          return alpha !== undefined && values.length <= 4 && Number.parseFloat(alpha) === 0;
        };

        // Whether an element draws something of its own over its box, read on its computed style and never on a class
        // or a name of the host: a background color that is not transparent or a background image, a border, an outline
        // or a shadow, or text, an image, an SVG, a canvas or a video of its own. An element that draws nothing, such as
        // the areas of the host that take the pointer to resize the sidebar of the frame or the drawer of the details,
        // each 12 px wide over the edge of what it resizes, lets a point through to the element under it.
        const sides = ["top", "right", "bottom", "left"];
        const draws = (element: Element) => {
          if (element.namespaceURI === "http://www.w3.org/2000/svg") return true;
          if (["img", "canvas", "video"].includes(element.localName)) return true;

          const text = (node: ChildNode) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim() !== "";

          if ([...element.childNodes].some(text)) return true;

          const style = getComputedStyle(element);
          const lined = (prefix: string) =>
            Number.parseFloat(style.getPropertyValue(`${prefix}-width`)) > 0 &&
            !["", "none", "hidden"].includes(style.getPropertyValue(`${prefix}-style`)) &&
            !clear(style.getPropertyValue(`${prefix}-color`));

          // No shadow is the keyword `none`, which Chromium gives alone and jsdom after a color.
          return (
            !clear(style.backgroundColor) ||
            !["", "none"].includes(style.backgroundImage) ||
            sides.some((side) => lined(`border-${side}`)) ||
            lined("outline") ||
            (style.boxShadow !== "" && !style.boxShadow.split(/\s+/).includes("none"))
          );
        };

        // The element that the screenshot keeps in view shows from its top to its bottom, read by what the page draws
        // there and not by its box alone: on every one of five vertical lines spread across the part of it that lies
        // inside the part of the window where it can show (`visible`), never across its whole box, which can reach under
        // the sidebar of the frame past the edge of the list that clips it, the page draws the element, or an element
        // inside it, at its top and at its bottom; that part empty is not inside the window. Each of those points is read
        // first against the part of the window where the element can show: a point outside it is not inside the window,
        // whatever the page draws there, as where the `main` of the tab layout of the host clips the page under the strip
        // of the tabs and its margin; a point inside it that the page draws with another element is covered by that
        // element, a notification at the top right of the window or anything fixed or sticky above the element, which
        // counts as outside the window too. What the page draws at a point is the first element of the stack there
        // (`elementsFromPoint`) that draws something (`draws`), or that is the element kept, an element inside it or one
        // that holds it, whether it draws or not: an element that draws nothing lets the point through, as the areas that
        // resize the sidebar and the drawer do over the two ends of the row of the selected node, which a walk refused for
        // them when the read took the first element of the stack (SPEC-0007, "Notes and deviations"). The drawer of the
        // details of the host (`.Drawer`) alone covers a part by design, the right part of the row of the selected node
        // of a tree: where it lies over the element from its top to its bottom, the five lines are spread over the part
        // of the element beside it, which must not be empty. It gives nothing when the element shows, and otherwise why,
        // at the first edge of the first line that does not show it: not inside the window, at a point outside that part
        // of the window or where the page draws nothing of the frame or an ancestor of the element; or covered by the
        // first element that draws something there and does not hold the element kept, named by the outermost element
        // that holds it and does not hold the element kept, by its test id or by its tag and its first class.
        // Every point lies 2 px inside the part of the element that it reads, on each side, never 1 px: the edges 2 px
        // inside the top and the bottom of the element, the lines from 2 px inside the left to 2 px inside the right of
        // their part, beside the drawer as well; that part is empty, and not inside the window, under 4 px. Chromium
        // gives at a point every element whose box meets the square of one pixel from it, [x, x + 1) by [y, y + 1), so
        // a point 1 px inside the bottom of a box that ends a fraction of a pixel past the edge of what clips it, as
        // the row of the selected node at 806.4 in a list and a layout that end at 806, reads the dock of the host
        // under that edge, which a full pass refused for a cover (SPEC-0007, "Notes and deviations").
        const inset = 2;
        const hidden = (element: Element): string | undefined => {
          const box = element.getBoundingClientRect();
          const view = visible(element);
          let left = Math.max(box.left, view.left);
          let right = Math.min(box.right, view.right);

          if (right - left < 2 * inset || Math.min(box.bottom, view.bottom) - Math.max(box.top, view.top) < 2 * inset) {
            return "not inside the window";
          }

          for (const drawer of document.querySelectorAll(".Drawer")) {
            const over = drawer.getBoundingClientRect();

            if (
              drawer.contains(element) ||
              over.width <= 0 ||
              over.top > box.top + inset ||
              over.bottom < box.bottom - inset
            )
              continue;
            if (over.right <= left || over.left >= right) continue;

            const [from, to] = over.left - left >= right - over.right ? [left, over.left] : [over.right, right];

            if (to - from >= 2 * inset) [left, right] = [from, to];
          }

          const lines = [0, 0.25, 0.5, 0.75, 1].map((at) => left + inset + (right - left - 2 * inset) * at);
          const edges = [
            ["top", box.top + inset],
            ["bottom", box.bottom - inset],
          ] as const;
          const own = (drawn: Element | null) => drawn !== null && element.contains(drawn);

          for (const x of lines) {
            for (const [edge, y] of edges) {
              if (x < view.left || x >= view.right || y < view.top || y >= view.bottom) return "not inside the window";

              const drawn =
                document
                  .elementsFromPoint(x, y)
                  .find((at) => element.contains(at) || at.contains(element) || draws(at)) ?? null;

              if (own(drawn)) continue;
              if (drawn === null || drawn.contains(element)) return "not inside the window";

              let cover = drawn;

              while (cover.parentElement !== null && !cover.parentElement.contains(element))
                cover = cover.parentElement;
              return `covered at its ${edge} by ${cover.getAttribute("data-testid") ?? [cover.tagName.toLowerCase(), ...[...cover.classList].slice(0, 1)].join(".")}`;
            }
          }
          return undefined;
        };

        // No element shows a focus outline, read back as the scroll is.
        const outlined = (() => {
          try {
            return [...document.querySelectorAll(":focus-visible")];
          } catch {
            return [...document.querySelectorAll(":focus")];
          }
        })().filter((element) => element.tagName !== "IFRAME");

        // Every element inside the page that is not at its top at the end of the read, found again whether or not it was
        // scrolled when the read began: a list that scrolls during the read fails this screenshot, and not the next.
        for (const page of document.querySelectorAll(pages)) {
          for (const inside of page.querySelectorAll("*")) if (inside.scrollTop > 0) scrollers.add(inside);
        }

        const whyNot = kept.map(hidden);

        return {
          moving,
          focused: outlined.map(
            (element) =>
              element.getAttribute("data-testid") ??
              `${element.tagName.toLowerCase()}${element.getAttribute("role") === null ? "" : ` ${element.getAttribute("role")}`}`,
          ),
          kept: kept.length,
          keptShown: whyNot.filter((why) => why === undefined).length,
          keptHidden: whyNot.find((why) => why !== undefined),
          scrolled: [...scrollers]
            .filter((scroller) => !holds(scroller) && scroller.scrollTop > 0)
            .map(
              (scroller) =>
                `${scroller.getAttribute("data-testid") ?? scroller.tagName.toLowerCase()} scrolled by ${Math.round(scroller.scrollTop)} px`,
            ),
          open: [...document.querySelectorAll(tooltips)]
            .filter(shown)
            .map((tooltip) => (tooltip.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60)),
        };
      },
      { pages: PAGES, tooltips: TOOLTIPS, keep: keep ?? null },
    )
    .catch(() => NOTHING);
}

// What a frame still has to settle, read within the bound of one read of its own: nothing for a frame whose element
// does not show, which is not read; and, for a frame that shows and does not answer within the bound, that it did not
// answer, a problem of the screenshot said with the frame, and `silent`. With it, how many elements that the screenshot
// keeps in view the frame holds, how many of them show from their top to their bottom, and why the first of the others
// does not.
async function frameProblems(
  frame: Frame,
  keep: KeptInView,
): Promise<{ problems: string[]; silent?: true; kept: number; keptShown: number; keptHidden?: string }> {
  let timer: NodeJS.Timeout | undefined;
  const found = await Promise.race([
    frameShows(frame).then((shows) => (shows ? readFrame(frame, keep) : NOTHING)),
    new Promise<undefined>((done) => {
      timer = setTimeout(() => done(undefined), FRAME_READ_MS);
    }),
  ]).finally(() => clearTimeout(timer));

  if (found === undefined) {
    return {
      problems: [`the frame ${frame.url()} did not answer within ${FRAME_READ_MS} ms`],
      silent: true,
      kept: 0,
      keptShown: 0,
    };
  }
  return {
    problems: [
      ...found.scrolled.map((scrolled) => `the page is not at its top: ${scrolled}`),
      ...found.open.map((text) => `a tooltip is open: "${text}"`),
      ...(found.focused ?? []).map((element) => `a focus shows: ${element}`),
      ...found.moving,
    ],
    kept: found.kept ?? 0,
    keptShown: found.keptShown ?? 0,
    keptHidden: found.keptHidden,
  };
}

// What the screenshot keeps in view, read back over every frame that shows (P12): the element is there, and shows from
// its top to its bottom; otherwise the words name the element, and what covers it where the page draws another element
// over it.
function keptProblems(
  { keepScroll }: KeptInView,
  reads: readonly { kept: number; keptShown: number; keptHidden?: string }[],
): string[] {
  if (keepScroll === undefined) return [];
  if (reads.every((read) => read.kept === 0)) {
    return [`the element that the screenshot shows is not there: ${keepScroll}`];
  }
  if (reads.every((read) => read.keptShown === 0)) {
    const why = reads.find((read) => read.keptHidden !== undefined)?.keptHidden ?? "not inside the window";

    return [`the element that the screenshot shows is ${why}: ${keepScroll}`];
  }
  return [];
}

// What a screenshot of a whole view fixes first (SPEC-0007, P12): the pointer away from the rows, and so no tooltip open,
// which it waits for; the focus taken off the page in every frame that shows, and no element that shows a focus outline,
// read back; the scroller of the page at its top in every frame that shows, the page of the extension, each of
// its ancestors that scrolls and every element inside it that scrolls, reset as P12 resets the lists and read back, but
// those that hold the element that the case scrolled into view itself to photograph it, or that the page brought into
// view, as the page of the tree brings its selected node (`keepScroll`, its selector), whose scroll the screenshot keeps,
// and they alone, that element read back as the page draws it, from its top to its bottom, a part that another element
// covers counting as outside the window; and the animations of the page ended, read
// back as the scroll is: no chart whose canvas still changes, such as a ring of the overview that the host draws in its
// opening animation, and no animation or transition of a finite length that runs. The frames are read side by side,
// each within a bound of its own, and a frame whose element does not show is not read. It gives what still does not
// hold after three seconds, which the walk takes as a failure of its environment, as it takes a screenshot of the large
// size that is not of that size (F3), and a session as a failure of its case; but while every problem that the reads
// give is a frame that shows and did not answer, it reads on for up to 20 seconds (`SILENT_FRAME_MS`), a problem of
// what the screenshot keeps in view not ending that wait, since such a frame may hold the element; once the frames
// answer, what still does not hold has what is left of the three seconds, or one second if less is left; and a frame
// that has not answered when the 20 seconds have passed is a problem said with the frame.
export async function settle(window: Page, keep: KeptInView = {}): Promise<string[]> {
  const began = Date.now();
  let deadline = began + SETTLE_MS;
  let silent = false;
  let problems: string[] = [];

  await window.mouse.move(1, 1);
  do {
    const reads = await Promise.all(window.frames().map((frame) => frameProblems(frame, keep)));
    const waited = silent;

    problems = [...reads.flatMap((read) => read.problems), ...keptProblems(keep, reads)];
    silent = reads.some((read) => read.silent) && reads.every((read) => read.silent || read.problems.length === 0);
    if (waited && !silent) deadline = Math.max(deadline, Date.now() + ANSWERED_MS);
    if (problems.length > 0) await new Promise((done) => setTimeout(done, 100));
  } while (problems.length > 0 && Date.now() < (silent ? began + SILENT_FRAME_MS : deadline));
  return problems;
}

// What a frame shows of the active theme: its name, its type, and whether the body carries the class of a light theme.
export interface ShownTheme {
  readonly name: string | undefined;
  readonly type: string | undefined;
  readonly light: boolean;
}

async function shownTheme(page: Page | Frame): Promise<ShownTheme> {
  return page.evaluate(() => {
    const current = globalThis.FreelensExtensionApi.Renderer?.Theme.activeTheme.get();

    return { name: current?.name, type: current?.type, light: document.body.classList.contains("theme-light") };
  });
}

// The case of the theme (SPEC-0005, "Notes and deviations"; SPEC-0007, R4, P9): in the root frame and in the frame of
// the cluster, the theme that `Renderer.Theme.activeTheme` gives is logged, and, when the run names a theme or a
// variant, it is that theme and that variant, with the class `theme-light` on the body for a light type alone. A run
// that names neither reads and logs the theme that each frame shows, and asserts nothing of it, since the variant
// `system` resolves from what the desktop says (F2).
export async function checkTheme(frames: readonly (readonly [string, Page | Frame])[]): Promise<ShownTheme[]> {
  const theme = process.env.TEST_THEME || undefined;
  const variant = process.env.TEST_THEME_VARIANT || undefined;
  const shown: ShownTheme[] = [];

  if (theme === undefined && variant === undefined) {
    console.log("TEST_THEME and TEST_THEME_VARIANT are not set: the theme is read and not checked");
  }
  for (const [where, page] of frames) {
    const active = await shownTheme(page);

    console.log(`${where}: the theme ${active.name}, ${active.type}`);
    shown.push(active);
    if (theme === undefined && variant === undefined) continue;
    if (theme !== undefined) expect(active.name, where).toBe(theme);
    if (variant !== undefined) expect(active.type, where).toBe(variant);
    expect(active.light, where).toBe(active.type === "light");
  }
  return shown;
}

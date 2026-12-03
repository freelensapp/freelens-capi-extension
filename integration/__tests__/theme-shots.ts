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
// host: the scroller of the page, which a screenshot shows from its top, as P12 has every list at its top.
const PAGES = '[data-testid="capi-overview-page"], [data-testid="capi-clusters-page"], [data-testid="capi-tree-page"]';
// A tooltip of the host, or of the extension through it, that shows.
const TOOLTIPS = '[role="tooltip"], .Tooltip';

// What a screenshot of a whole view fixes first (SPEC-0007, P12): the pointer away from the rows, and so no tooltip open,
// which it waits for; the scroller of the page at its top in every frame, the page of the extension and each of its
// ancestors that scrolls, reset as P12 resets the lists and read back, unless the case scrolled the view itself to what
// it photographs (`keepScroll`), whose scroll the screenshot keeps; and the animations of the page ended, read back as
// the scroll is: no chart whose canvas still changes, such as a ring of the overview that the host draws in its opening
// animation, and no animation or transition of a finite length that runs. It gives what still does not hold after three
// seconds, which the walk takes as a failure of its environment, as it takes a screenshot of the large size that is not
// of that size (F3), and a session as a failure of its case.
export async function settle(
  window: Page,
  { keepScroll = false }: { readonly keepScroll?: boolean } = {},
): Promise<string[]> {
  const deadline = Date.now() + 3000;
  let problems: string[] = [];

  await window.mouse.move(1, 1);
  do {
    problems = [];
    for (const frame of window.frames()) {
      // Each read of a frame waits until the deadline at most, half a second at least: a frame that does not render,
      // such as the frame of another cluster that the window keeps hidden, may never run `requestAnimationFrame`, and
      // holds nothing of the screenshot, as a frame that went away while it was read.
      const left = Math.max(500, deadline - Date.now());
      const nothing = { scrolled: [] as string[], open: [] as string[], moving: [] as string[] };
      let timer: NodeJS.Timeout | undefined;
      const read = frame
        .evaluate(
          async ({ pages, tooltips, keep }) => {
            const scrollers = new Set<Element>();

            for (const page of document.querySelectorAll(pages)) {
              for (let at: Element | null = page; at !== null; at = at.parentElement) scrollers.add(at);
            }
            if (document.scrollingElement !== null) scrollers.add(document.scrollingElement);
            if (!keep) for (const scroller of scrollers) if (scroller.scrollTop > 0) scroller.scrollTop = 0;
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

            return {
              moving,
              scrolled: [...scrollers]
                .filter((scroller) => !keep && scroller.scrollTop > 0)
                .map(
                  (scroller) =>
                    `${scroller.getAttribute("data-testid") ?? scroller.tagName.toLowerCase()} scrolled by ${Math.round(scroller.scrollTop)} px`,
                ),
              open: [...document.querySelectorAll(tooltips)]
                .filter(shown)
                .map((tooltip) => (tooltip.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60)),
            };
          },
          { pages: PAGES, tooltips: TOOLTIPS, keep: keepScroll },
        )
        // A frame that went away while it was read holds nothing of the screenshot.
        .catch(() => nothing);
      const found = await Promise.race([
        read,
        new Promise<typeof nothing>((done) => {
          timer = setTimeout(() => {
            console.log(`settle: the frame ${frame.url()} did not answer within ${left} ms`);
            done(nothing);
          }, left);
        }),
      ]).finally(() => clearTimeout(timer));

      problems.push(
        ...found.scrolled.map((scrolled) => `the page is not at its top: ${scrolled}`),
        ...found.open.map((text) => `a tooltip is open: "${text}"`),
        ...found.moving,
      );
    }
    if (problems.length > 0) await new Promise((done) => setTimeout(done, 100));
  } while (problems.length > 0 && Date.now() < deadline);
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

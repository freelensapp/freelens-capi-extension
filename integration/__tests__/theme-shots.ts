/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The case of the theme and the screenshot of the root window, which the session of the tree and the walk of the pass
// before a milestone review share (SPEC-0007, P1, P8; SPEC-0005, "Manual verification"). The theme is the one that the
// profile of the run names, by the preferences `theme` and `themeVariant`, which `TEST_THEME` and `TEST_THEME_VARIANT`
// say to the session; a screenshot is taken only when `TEST_SCREENSHOTS_DIR` names a folder. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { mkdirSync } from "node:fs";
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

// Takes a screenshot of the root window, the sidebar and the frame of the cluster, what a person sees, into a file of
// the folder of the screenshots, when there is one, and says where; and returns its path, or nothing with no folder.
export async function shoot(
  window: Page,
  file: string,
  { css = false }: { readonly css?: boolean } = {},
): Promise<string | undefined> {
  const folder = screenshotsFolder();

  if (folder === undefined) return undefined;

  const at = path.join(folder, file);

  // The walk of the pass takes its screenshots in CSS pixels, so that a file of the large size is 1920 by 1080 on a
  // screen of any density (SPEC-0007, P12); the sessions keep the pixels of the device.
  await window.screenshot({ path: at, ...(css ? { scale: "css" as const } : {}) });
  console.log(`screenshot ${at}`);
  return at;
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

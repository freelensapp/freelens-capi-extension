/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The width of a drawer of the host, which a session sets by its handle: those of the ClusterClasses and of the control
// planes to read the boxes of the tables of the details (SPEC-0011, P10; SPEC-0012, P16), those of the health checks
// and of the IP addresses to see that nothing scrolls the drawer sideways at its least width. The host keeps the width
// in the storage of its profile, so a session that sets one gives the first one back, also when a check failed. Its
// name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { rendered, until } from "./tree-page";

import type { Locator, Page } from "playwright";

const viewTimeout = { timeout: 60 * 1000 };

/** The width at which a drawer of the host opens, its `defaultDrawerWidth`, in CSS pixels. */
export const DRAWER_WIDTH = 725;

/** The least width that the handle of a drawer gives it, in CSS pixels. */
export const LEAST_DRAWER_WIDTH = 300;

// The width of a drawer, and the handle on its left side that sets it
// (freelens:packages/ui-components/resizing-anchor): the host reads the pointer from the first move after the press, at
// most once in 100 ms, puts the handle at it when it goes away from the handle, from one read to the next, and does
// nothing when two reads find it at the same place. A double click gives the first width back.
const widthOf = (drawer: Locator) => drawer.evaluate((element) => element.getBoundingClientRect().width);
const handleOf = (drawer: Locator) => drawer.locator(".ResizingAnchor.horizontal.leading");

/**
 * Drags the handle of a drawer until the drawer has a width: a turn puts the pointer on the handle, where it is, and the
 * next one where the handle has to be, and each reads the width again, so that no turn rests on a time. A drawer slides in
 * as it opens, and a press where its handle was a moment before misses it: the pointer goes over the handle first, which
 * waits until it stands still.
 */
export async function setDrawerWidth({ mouse }: Page, drawer: Locator, width: number): Promise<void> {
  const middleOfHandle = async () => {
    const handle = await handleOf(drawer).boundingBox(viewTimeout);

    if (handle === null) throw new Error("The drawer of the details shows no handle to resize it");
    return { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
  };

  await handleOf(drawer).hover(viewTimeout);

  const { x, y } = await middleOfHandle();
  // The right side of the drawer, which no drag of its handle moves.
  const right = x + (await widthOf(drawer));
  let turn = 0;

  await mouse.move(x, y);
  await mouse.down();
  try {
    await until(`the drawer to be ${width} px wide by its handle`, async () => {
      if (Math.abs((await widthOf(drawer)) - width) <= 1) return true;
      turn += 1;
      if (turn % 2 === 1) await mouse.move((await middleOfHandle()).x, y + 1);
      else await mouse.move(right - width, y);
      return false;
    }).catch(async (error: unknown) => {
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}: it is ${await widthOf(drawer)} px wide`,
      );
    });
  } finally {
    await mouse.up();
  }
  await rendered(drawer);
}

/** Gives a drawer the width at which it opens, by a double click on its handle. */
export async function firstDrawerWidth(drawer: Locator): Promise<void> {
  await handleOf(drawer).dblclick(viewTimeout);
  await until(
    `the drawer to have its first width again, ${DRAWER_WIDTH} px`,
    async () => Math.abs((await widthOf(drawer)) - DRAWER_WIDTH) <= 1,
  );
  await rendered(drawer);
}

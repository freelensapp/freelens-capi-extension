/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers that the pages of the lists of the extension share, whatever their kind (SPEC-0008; SPEC-0010; SPEC-0012;
// SPEC-0014): they open a page by its address and wait for the head of its list, read every row that the virtual list
// of the host draws by scrolling it, find a row by a search of its name, wait for the details that a drawer shows, and
// read the sections of the details by their test ids. `machines-page.ts`, `machine-pools-page.ts`,
// `cluster-classes-page.ts` and `cluster-resource-sets-page.ts` give them what is of their kind. They wait on content,
// never on a time, and change nothing. Its name does not match `*.tests.ts`, so Vitest does not collect it as a
// session.

import { navigateCluster } from "./extension-helpers";
import { LIST_HEAD, listedRows, waitForRow, writeSearch } from "./list-search";
import { rendered, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { NameAttribute } from "./list-search";

const viewTimeout = { timeout: 60 * 1000 };

// The search of the layout of the host, in its header, by the placeholder that the layout gives it.
const SEARCH = 'input[placeholder^="Search"]';

/** What tells the list of one kind from another: its words in a message, its test ids and the attribute of its names. */
export interface ListKind {
  // The kind as the messages and the title of its details write it, `Machine`, and its plural, `Machines`.
  readonly kind: string;
  readonly plural: string;
  // The prefix of the test ids of the page, `capi-machines`, and of its cells and its details, `capi-machine`.
  readonly pageTestId: string;
  readonly cellTestId: string;
  // The attribute that the button of a name carries with the address of its object, `data-capi-machine`.
  readonly nameAttribute: NameAttribute;
  // The test id of the drawer of its details, when the drawer is not named after the cells: that of its view is the same
  // with `-view` after it, for every kind.
  readonly drawerTestId?: string;
}

/** A row that a reader keeps once, by its namespace and its name. */
export interface NamedRow {
  readonly name: string;
  readonly namespace: string;
}

/**
 * Opens the page of a list by its address and waits until its list shows its head: the rows come with the reads of the
 * page, which a reader waits for by what it reads. What a caller gives as `navigated` runs once the frame has the
 * address and before the wait of the head, while the page mounts: the planted run of a session sends there a request
 * that a read of the mount would send.
 */
export async function openListPage(
  frame: Frame,
  list: ListKind,
  address: string,
  options: { readonly navigated?: () => Promise<void> } = {},
): Promise<Locator> {
  await navigateCluster(frame, address);
  await options.navigated?.();

  const page = frame.getByTestId(`${list.pageTestId}-page`);

  await page
    .locator(LIST_HEAD)
    .waitFor(viewTimeout)
    .catch((error: unknown) => {
      throw new Error(
        `The page of the ${list.plural} at ${address} showed no head of its list: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  return page;
}

/**
 * The rows of a list that hold the name of an object of its kind, in the order in which the list draws them, by a
 * selector of CSS with `:has`: an inner locator of Playwright that starts from the page, an ancestor of the rows, finds
 * nothing inside a row, and one of the main page belongs to another frame than the frame of the cluster.
 */
export function rowsOfList(page: Locator, list: ListKind): Locator {
  return page.locator(`.TableRow:has([data-testid="${list.cellTestId}-name"])`);
}

// The row of an object, by the end of the address that its name carries, `<namespace>/<name>`.
function rowNamed(page: Locator, list: ListKind, name: string): Locator {
  return page.locator(`.TableRow:has([${list.nameAttribute}$="/${name}"])`);
}

/** The element of the virtual list of the layout that scrolls, on the page of a list of the extension. */
export function scrollerOf(page: Locator): Locator {
  return page.locator(".VirtualList .list, .VirtualList > div").first();
}

/**
 * Every row of a list, in its order, read by scrolling the virtual list of the host from its top to its end, once the
 * marks of every drawn row show no spinner: a row comes in the order in which the list first draws it; `drawn` reads the
 * rows that the list draws at a moment. The list is scrolled back to its top at the end.
 */
export async function everyRow<Row extends NamedRow>(
  page: Locator,
  list: ListKind,
  drawn: (page: Locator) => Promise<Row[]>,
): Promise<Row[]> {
  await rowsOfList(page, list)
    .first()
    .waitFor(viewTimeout)
    .catch((error: unknown) => {
      throw new Error(
        `The page of the ${list.plural} drew no row: ${error instanceof Error ? error.message : String(error)}`,
      );
    });

  const scroller = scrollerOf(page);
  const seen = new Map<string, Row>();
  const keep = (rows: readonly Row[]) => {
    for (const row of rows) {
      const key = `${row.namespace}/${row.name}`;

      if (!seen.has(key)) seen.set(key, row);
    }
  };

  // A list that the host does not draw in a virtual list holds every row at once.
  if ((await scroller.count()) === 0) {
    await until(
      `the rows of the page of the ${list.plural} to show their marks with no spinner`,
      async () => (await rowsOfList(page, list).locator(".Spinner").count()) === 0,
    );
    keep(await drawn(page));
    return [...seen.values()];
  }
  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  for (;;) {
    await rendered(scroller);
    await until(
      `the rows of the page of the ${list.plural} to show their marks with no spinner`,
      async () => (await rowsOfList(page, list).locator(".Spinner").count()) === 0,
    );
    keep(await drawn(page));

    const moved = await scroller.evaluate((element) => {
      const before = element.scrollTop;

      element.scrollTop = before + element.clientHeight / 2;
      return element.scrollTop !== before;
    });

    if (!moved) break;
  }
  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  await rendered(scroller);
  return [...seen.values()];
}

/** Writes a text in the search of the layout of a page and leaves its input holding that text alone. */
export async function searchList(page: Locator, text: string): Promise<void> {
  await writeSearch(page.locator(SEARCH), text);
}

/**
 * The row of an object, found by a search of its name once the list shows only the rows that the search keeps
 * (`waitForRow`) and the marks of the row no longer show the spinner. The search of the host filters the list 250 ms
 * after its input changes (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:41): until then the
 * row is where the whole list has it, and a hover or a click there lands on nothing once the row moves to the top.
 */
export async function rowBySearch(page: Locator, list: ListKind, name: string): Promise<Locator> {
  await searchList(page, name);
  await waitForRow(() => listedRows(page, list.nameAttribute), name);

  const row = rowNamed(page, list, name);

  await until(
    `the row of ${name} to show its marks with no spinner`,
    async () =>
      (await row.getByTestId(`${list.cellTestId}-activities`).count()) > 0 &&
      (await row.locator(".Spinner").count()) === 0,
  );
  return row;
}

/**
 * Waits until the drawer of a kind shows the object of a name, by its title, and its view with its Status section, and
 * gives the view.
 */
export async function drawerDetailsOf(frame: Frame, list: ListKind, name: string): Promise<Locator> {
  const drawerTestId = list.drawerTestId ?? `${list.cellTestId}-details`;
  const drawer = frame.getByTestId(drawerTestId);

  await until(`the details of the ${list.kind} ${name}, titled "${list.kind}: ${name}"`, async () => {
    return (await titleOf(drawer)) === `${list.kind}: ${name}`;
  });

  const view = drawer.getByTestId(`${drawerTestId}-view`);

  await view
    .getByTestId("capi-details-section-status")
    .waitFor(viewTimeout)
    .catch((error: unknown) => {
      throw new Error(
        `The details of the ${list.kind} ${name} showed no Status section: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  return view;
}

/**
 * The text of each section of the details that a view shows, by its name, each given with its test id, with every
 * control that opens something told by what it opens: a button of the extension as `[<words>](<data-capi-opens>)`, and a
 * link as `[<words>](link)`. The text is the text that the view renders, its hidden parts left out, and the elements of
 * the test ids of `leftOut` with them, the lines joined by a space.
 */
export async function sectionTexts(
  view: Locator,
  sections: readonly (readonly [name: string, testId: string])[],
  leftOut: readonly string[] = [],
): Promise<Record<string, string>> {
  const hiddenParts = ["[hidden]", ...leftOut.map((testId) => `[data-testid="${testId}"]`)].join(", ");

  return view.evaluate(
    (element, { sections, hiddenParts }) => {
      const read: Record<string, string> = {};

      for (const [section, testId] of sections) {
        const found = element.querySelector<HTMLElement>(`[data-testid="${testId}"]`);

        if (found === null) continue;

        const copy = found.cloneNode(true) as HTMLElement;

        for (const hidden of copy.querySelectorAll<HTMLElement>(hiddenParts)) hidden.remove();
        for (const control of copy.querySelectorAll<HTMLElement>("[data-capi-opens], a[href]")) {
          const opens = control.dataset.capiOpens ?? "link";

          control.textContent = `[${(control.textContent ?? "").trim()}](${opens})`;
        }
        read[section] = (copy.textContent ?? "").replace(/\s+/g, " ").trim();
      }
      return read;
    },
    { sections, hiddenParts },
  );
}

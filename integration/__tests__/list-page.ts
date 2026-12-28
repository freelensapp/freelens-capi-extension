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

/**
 * Every row of a list as `everyRow` reads them, or none once the list says why it has none, in the place of its rows: the
 * words of its Empty state, those of the host for a search that keeps none, or a notice of the reads. `everyRow` alone
 * waits for a first row, which a list with none by design never draws.
 */
export async function everyRowOrNone<Row extends NamedRow>(
  page: Locator,
  list: ListKind,
  drawn: (page: Locator) => Promise<Row[]>,
): Promise<Row[]> {
  const none = [".NoItems", `[data-testid="${list.pageTestId}-empty"]`, '[data-testid^="capi-notice-"]'].map(
    (selector) => `.ItemListLayout ${selector}`,
  );
  let rows = 0;

  await until(`the page of the ${list.plural} to show a row, or why it has none`, async () => {
    rows = await rowsOfList(page, list).count();
    return rows > 0 || (await page.locator(none.join(", ")).count()) > 0;
  });
  return rows === 0 ? [] : everyRow(page, list, drawn);
}

/** The column of a cell of a list, by the test id of the cell with no kind before it, and the texts that it may cut. */
export interface CutCell {
  readonly address: string;
  readonly cell: string;
  readonly text: string;
}

/**
 * The cells of a list that its widths keep, by the end of their test ids: `whole`, all that the cell says; `word`, the
 * word of its first mark, whose duration and whose "stale" can be cut.
 */
export interface KeptCells {
  readonly whole: readonly string[];
  readonly word: readonly string[];
}

/**
 * The cells of rows of a list that do not show what the widths keep, each by the object of its row: a cell of
 * `whole` with an element between it and the cell of the host around it, or inside it, that holds more than it shows; and
 * a cell of `word` whose first mark does not show its whole word, which ends before the ellipsis of a mark that cuts what
 * it holds. A cell of `word` with no mark is read as one of `whole`. It runs in the frame, where its text goes alone: it
 * names nothing of this module.
 */
export function cutCellsIn(
  rows: readonly Element[],
  { cellTestId, nameAttribute, whole, word }: Pick<ListKind, "cellTestId" | "nameAttribute"> & KeptCells,
): CutCell[] {
  // A part with no width is one that the host hides, as the text for a screen reader. A pixel is the rounding of the two.
  const cuts = (element: Element) => element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1;
  // Where the content of an element ends, before its padding and its border.
  const endOf = (element: Element) => {
    const { borderRightWidth, paddingRight } = getComputedStyle(element);

    return (
      element.getBoundingClientRect().right - (parseFloat(borderRightWidth) || 0) - (parseFloat(paddingRight) || 0)
    );
  };
  const ellipsisOf = (element: Element) => {
    const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(element);
    const drawing = document.createElement("canvas").getContext("2d");

    if (drawing === null) throw new Error("The frame gives no canvas to measure the ellipsis with");
    drawing.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
    return drawing.measureText("\u2026").width;
  };
  // The word of a mark is its first text; its state and its duration are texts of their own after it.
  const wordIsCut = (mark: Element, around: Element) => {
    const first = document.createTreeWalker(mark, NodeFilter.SHOW_TEXT).nextNode();

    if (first === null) return true;

    const range = document.createRange();

    range.selectNodeContents(first);

    const { right } = range.getBoundingClientRect();

    return (cuts(mark) && right > endOf(mark) - ellipsisOf(mark)) || right > endOf(around) + 1;
  };

  return rows.flatMap((row) => {
    const address = row.querySelector(`[${nameAttribute}]`)?.getAttribute(nameAttribute) ?? "";

    return [...whole, ...word].flatMap((cell) => {
      const found = row.querySelector(`[data-testid="${cellTestId}-${cell}"]`);

      if (found === null) return [{ address, cell, text: "no such cell" }];

      const around = found.closest(".TableCell") ?? found;
      // The test id of a health is that of its mark, and that of the activities of the cell around their marks.
      const mark = word.includes(cell) ? around.querySelector("[data-word]") : null;

      if (mark !== null) {
        return wordIsCut(mark, around) ? [{ address, cell, text: mark.getAttribute("data-word") ?? "" }] : [];
      }
      return [around, ...around.querySelectorAll("*")].some(cuts)
        ? [{ address, cell, text: (found.textContent ?? "").replace(/\s+/g, " ").trim() }]
        : [];
    });
  });
}

/** The cells of the rows that a list draws now that do not show what its widths keep (`cutCellsIn`). */
export function cutCells(page: Locator, list: ListKind, { whole, word }: KeptCells): Promise<CutCell[]> {
  const { cellTestId, nameAttribute } = list;

  return rowsOfList(page, list).evaluateAll(cutCellsIn, { cellTestId, nameAttribute, whole, word });
}

/** The width of a column of a list, in CSS pixels, and what the cells of the column cut, at the width of the window. */
export interface ReadColumnBox {
  // The title, whole, also when the column cuts it.
  readonly title: string;
  readonly width: number;
  // The rows whose cell cuts a text, with an ellipsis and with none, the head as "the head".
  readonly cut: readonly string[];
  readonly cutWithNoEllipsis: readonly string[];
}

/** The columns of a list, and whether something of it scrolls sideways. */
export interface ReadListBoxes {
  readonly columns: readonly ReadColumnBox[];
  readonly scrolls: boolean;
}

/**
 * The boxes of the columns of a list, from the element of its page. The sessions run it in the frame, which gets it as its
 * text: it names nothing of this module. What has no width or no height is left out: the host draws an empty block after
 * the text of a badge with a tooltip. So is the header over the list, of the host: its namespace filter scrolls a name
 * that it does not hold, whatever the columns.
 */
export function listBoxesIn(page: Element): ReadListBoxes {
  const layout = page.querySelector(".ItemListLayout");
  const visible = (element: Element) => {
    const { width, height } = element.getBoundingClientRect();

    return width > 0 && height > 0;
  };
  // An element cuts its text when it hides what is wider than itself. A pixel is the rounding of the two widths.
  const cuts = (element: Element) =>
    visible(element) &&
    element.scrollWidth > element.clientWidth + 1 &&
    ["hidden", "clip"].includes(getComputedStyle(element).overflowX);
  // The text of a head cell without the arrow of its sort, whose name is a text beside the title.
  const titleOf = (cell: Element) => {
    const copy = cell.cloneNode(true) as Element;

    for (const icon of copy.querySelectorAll(".Icon")) icon.remove();
    return (copy.textContent ?? "").trim();
  };
  const rows = [...(layout?.querySelectorAll(".TableHead, .TableRow") ?? [])];
  const head = rows.find((row) => row.classList.contains("TableHead"));
  // The last cell of the head and of each row is that of the menu, which holds no text.
  const titles = [...(head?.querySelectorAll(".TableCell") ?? [])].filter((cell) => titleOf(cell) !== "");
  const columns = titles.map((title) => ({
    title: titleOf(title),
    width: Math.round(title.getBoundingClientRect().width),
    cut: [] as string[],
    cutWithNoEllipsis: [] as string[],
  }));

  for (const row of rows) {
    const cells = [...row.querySelectorAll(".TableCell")];
    const name = row === head ? "the head" : (cells[0]?.textContent ?? "").trim();

    columns.forEach((column, index) => {
      const cell = cells[index];
      const cutters = cell === undefined ? [] : [cell, ...cell.querySelectorAll("*")].filter(cuts);

      if (cutters.length > 0) column.cut.push(name);
      if (cutters.some((element) => getComputedStyle(element).textOverflow !== "ellipsis")) {
        column.cutWithNoEllipsis.push(name);
      }
    });
  }
  return {
    columns,
    scrolls: [page, ...page.querySelectorAll(".ItemListLayout, .ItemListLayout *")].some(
      (element) =>
        element.closest(".ItemListLayout > .header") === null &&
        visible(element) &&
        element.scrollWidth > element.clientWidth + 1 &&
        ["auto", "scroll"].includes(getComputedStyle(element).overflowX),
    ),
  };
}

/**
 * Writes a text in the search of the layout of a page and leaves its input holding that text alone, and the address too.
 * The host writes it there 250 ms later (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:41),
 * and closes each open dialog at every change of the address
 * (freelens:packages/core/src/renderer/components/dialog/dialog.tsx:84-89): a step that opened one before would lose it.
 */
export async function searchList(page: Locator, text: string): Promise<void> {
  await writeSearch(page.locator(SEARCH), text);
  await until(
    `the address to hold the search "${text}"`,
    async () => (await page.evaluate(() => new URLSearchParams(location.search).get("search") ?? "")) === text,
  );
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

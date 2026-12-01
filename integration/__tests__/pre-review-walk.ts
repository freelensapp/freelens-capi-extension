/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the walks of the pass before a milestone review share (SPEC-0007, P1): the readers of the page, which take
// cells, rows, links, marks and widths from the frame of a cluster and give them, as plain data, to the functions of
// `e2e/scripts/pre-review-checks.mts`, which judge them (P9 to P11). A reader changes nothing that the page shows: it
// reads boxes, texts and computed styles, and the token of a tone through an element made for it, which it removes
// (F5). The planted runs of `pre-review-plants.tests.ts` try the readers ("Seen failing"). Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { NOT_FOUND_STATES } from "../../e2e/scripts/pre-review-checks.mts";

import type { Frame, Locator } from "playwright";

import type {
  Box,
  Cell,
  Control,
  CutCell,
  DetailsRow,
  MarkColors,
  MarkContrast,
  Opened,
  Text,
  Widths,
} from "../../e2e/scripts/pre-review-checks.mts";

// Every `a` and `button` of a subtree, by its text, with the tag of the nearest `a` or `button` that holds it (P10).
export async function readControls(root: Locator): Promise<Control[]> {
  return root.evaluate((element) =>
    [...element.querySelectorAll("a, button")].map((control) => ({
      tag: control.tagName.toLowerCase(),
      text: (control.textContent ?? "").trim(),
      inside: control.parentElement?.closest("a, button")?.tagName.toLowerCase() ?? null,
    })),
  );
}

// The references of the details of the extension, or of the panel: an `a` with an `href`, which `MaybeLink` of the
// host draws, or a `button` with the attribute `data-capi-opens`, which `TextButton` draws (P10).
export async function readReferences(
  root: Locator,
): Promise<({ tag: "a"; text: string; href: string } | { tag: "button"; text: string; opens: string })[]> {
  return root.evaluate((element) =>
    [...element.querySelectorAll("a[href], button[data-capi-opens]")].map((control) =>
      control.tagName === "A"
        ? { tag: "a" as const, text: (control.textContent ?? "").trim(), href: control.getAttribute("href") ?? "" }
        : {
            tag: "button" as const,
            text: (control.textContent ?? "").trim(),
            opens: control.getAttribute("data-capi-opens") ?? "",
          },
    ),
  );
}

// What a reader of a list read of the rows drawn: the cells by the id of the head of their column, null for a cell
// under no head with an id, such as that of the menu; the boxes of the cells of each row; the cells whose content is
// wider than their box, with the text of their tooltip; and the texts of the cells.
export interface ListRead {
  readonly rows: readonly string[];
  readonly cells: readonly Cell[];
  readonly boxes: readonly (readonly Box[])[];
  readonly cut: readonly CutCell[];
  readonly texts: readonly Text[];
}

// The cells of the rows that a list of the host draws now, each under the head of its column by its place: the host
// gives each head of a column its id (freelens:packages/core/src/renderer/components/item-object-list/content.tsx:
// 176), and a row has one cell for each head, in the same order. A row is told by the name of its Cluster, which the
// page of the Clusters carries in `data-capi-cluster` (R13), or by its place.
export async function readListRows(list: Locator): Promise<ListRead> {
  return list.evaluate((element) => {
    const heads = [...element.querySelectorAll(".TableHead .TableCell")].map((head) => head.id || null);
    const read = {
      rows: [] as string[],
      cells: [] as Cell[],
      boxes: [] as Box[][],
      cut: [] as CutCell[],
      texts: [] as Text[],
    };

    [...element.querySelectorAll(".TableRow")].forEach((row, index) => {
      const name = row.querySelector("[data-capi-cluster]")?.getAttribute("data-capi-cluster") ?? `row ${index + 1}`;
      const boxes: Box[] = [];

      read.rows.push(name);
      [...row.querySelectorAll(":scope > .TableCell")].forEach((cell, place) => {
        const column = heads[place] ?? null;
        const box = cell.getBoundingClientRect();
        const content = (cell.querySelector(".content") ?? cell) as HTMLElement;
        const text = (cell.textContent ?? "").trim();
        const icon = cell.querySelector("[aria-label], [title]");

        read.cells.push({
          row: name,
          column,
          text,
          icon: icon?.getAttribute("aria-label") ?? icon?.getAttribute("title") ?? undefined,
        });
        if (column === null) return;
        boxes.push({
          name: `the cell ${column} of ${name}`,
          left: box.left,
          top: box.top,
          right: box.right,
          bottom: box.bottom,
        });
        read.texts.push({ where: `the cell ${column} of ${name}`, text });
        read.cut.push({
          where: `the cell ${column} of ${name}`,
          cut: content.scrollWidth > content.clientWidth + 1,
          tooltip:
            cell.querySelector("[data-capi-tooltip]")?.getAttribute("data-capi-tooltip") ??
            cell.querySelector("[title]")?.getAttribute("title") ??
            (cell.querySelector("[id^='tooltip'], [aria-describedby]") === null ? "" : "a tooltip"),
        });
      });
      read.boxes.push(boxes);
    });
    return read;
  });
}

// Every row of a list, not those in view (P10): the list is scrolled from its top to its end by less than its height,
// each window of rows read as it is drawn, and then scrolled back to its top. It gives the rows read once each, in
// their order, the windows, and the row drawn last with the list at its end.
export async function readEveryRow(
  list: Locator,
  scroller: Locator,
): Promise<{ read: ListRead; windows: string[][]; last: string }> {
  const windows: string[][] = [];
  const seen = new Set<string>();
  const merged = {
    rows: [] as string[],
    cells: [] as Cell[],
    boxes: [] as Box[][],
    cut: [] as CutCell[],
    texts: [] as Text[],
  };

  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  for (let guard = 0; guard < 500; guard++) {
    await list.page().waitForTimeout(0);

    const now = await readListRows(list);

    windows.push([...now.rows]);
    now.rows.forEach((row, index) => {
      if (seen.has(row)) return;
      seen.add(row);
      merged.rows.push(row);
      merged.boxes.push([...(now.boxes[index] ?? [])]);
    });
    merged.cells.push(
      ...now.cells.filter((cell) => !merged.cells.some((each) => each.row === cell.row && each.column === cell.column)),
    );
    merged.cut.push(...now.cut.filter((cell) => !merged.cut.some((each) => each.where === cell.where)));
    merged.texts.push(...now.texts.filter((text) => !merged.texts.some((each) => each.where === text.where)));

    const atEnd = await scroller.evaluate((element) => {
      if (element.scrollTop + element.clientHeight >= element.scrollHeight - 1) return true;
      element.scrollTop += Math.max(1, Math.floor(element.clientHeight * 0.8));
      return false;
    });

    if (atEnd) break;
  }

  const last = windows.at(-1)?.at(-1) ?? "";

  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  return { read: merged, windows, last };
}

// The text of the header of a list of the host, which states how many rows it has (P10).
export async function readHeader(frame: Frame): Promise<string> {
  return (await frame.locator(".ItemListLayout .header").first().textContent())?.trim() ?? "";
}

// The rows of the details in a subtree, each by the text of its label and of its value (P10), with their boxes.
export async function readDetailsRows(root: Locator): Promise<{ rows: DetailsRow[]; boxes: Box[][]; texts: Text[] }> {
  return root.evaluate((element) => {
    const items = [...element.querySelectorAll(".DrawerItem")].filter(
      (item) => item.querySelector(":scope > .name") !== null && item.querySelector(":scope > .value") !== null,
    );

    return {
      rows: items.map((item) => ({
        label: (item.querySelector(":scope > .name")?.textContent ?? "").trim(),
        value: (item.querySelector(":scope > .value")?.textContent ?? "").trim(),
      })),
      boxes: items.map((item) => {
        const label = item.querySelector(":scope > .name") as Element;
        const value = item.querySelector(":scope > .value") as Element;
        const name = (label.textContent ?? "").trim();
        const [first, second] = [label.getBoundingClientRect(), value.getBoundingClientRect()];

        return [
          { name: `the label ${name}`, left: first.left, top: first.top, right: first.right, bottom: first.bottom },
          {
            name: `the value of ${name}`,
            left: second.left,
            top: second.top,
            right: second.right,
            bottom: second.bottom,
          },
        ];
      }),
      texts: items.map((item) => ({
        where: `the row ${(item.querySelector(":scope > .name")?.textContent ?? "").trim()}`,
        text: (item.querySelector(":scope > .value")?.textContent ?? "").trim(),
      })),
    };
  });
}

// The token of each tone of a mark, by the name of its class (src/renderer/components/marks.module.scss).
const TONE_TOKENS: Readonly<Record<string, string>> = {
  ok: "--colorOk",
  info: "--colorInfo",
  warning: "--colorWarning",
  error: "--colorError",
  terminated: "--colorTerminated",
  vague: "--colorVague",
};

// The marks of a subtree, by their tone (`data-tone`): the colors of the border, of the background and of the word,
// the token of the tone read through an element made for it in the same frame, as `rgb()` (F5), the color that the
// element that holds the mark computes, and the background of the element under the mark, the nearest that has one.
export async function readMarks(root: Locator): Promise<{ colors: MarkColors[]; contrast: MarkContrast[] }> {
  return root.evaluate((element, tokens) => {
    const colors: MarkColors[] = [];
    const contrast: MarkContrast[] = [];

    for (const mark of element.querySelectorAll("[data-tone]")) {
      const tone = mark.getAttribute("data-tone") ?? "";
      const probe = document.createElement("span");

      probe.style.color = `var(${tokens[tone] ?? "--none"})`;
      document.body.append(probe);

      const token = getComputedStyle(probe).color;

      probe.remove();

      const style = getComputedStyle(mark);
      const holder = mark.parentElement === null ? "" : getComputedStyle(mark.parentElement).color;
      const row = mark.closest("[data-capi-cluster], .TableRow, .DrawerItem, [role='row']");
      const where = row?.getAttribute("data-capi-cluster") ?? (row?.textContent ?? "").trim().slice(0, 60);
      let under = mark.parentElement;

      while (under !== null && ["rgba(0, 0, 0, 0)", "transparent"].includes(getComputedStyle(under).backgroundColor)) {
        under = under.parentElement;
      }

      const word = (mark.textContent ?? "").trim();
      const unknown = tone === "vague";

      colors.push({
        where,
        word,
        unknown,
        border: style.borderTopColor,
        background: style.backgroundColor,
        color: style.color,
        token,
        holder,
      });
      contrast.push({
        where,
        word,
        unknown,
        color: style.color,
        background: style.backgroundColor,
        under: under === null ? "rgb(255, 255, 255)" : getComputedStyle(under).backgroundColor,
      });
    }
    return { colors, contrast };
  }, TONE_TOKENS);
}

// The widths of the frame: of its window and of its document, and, on the page of the tree, of the content of its list
// and of its box (F16).
export async function readWidths(frame: Frame, list?: Locator): Promise<Widths> {
  const page = await frame.evaluate(() => ({
    window: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));

  if (list === undefined) return page;
  return {
    ...page,
    list: await list.evaluate((element) => ({ content: element.scrollWidth, box: element.clientWidth })),
  };
}

// What the frame shows once a reference was followed (P10): the page and the parameters of its address, the parameter
// of the details of the host as `kubeDetails`, the title of the drawer of the extension, the title and the words of
// the details of the host over it (`.KubeObjectDetails`), the states of an object that is not found that show, by their
// test ids, and the active row of the tree, whose id the element of the tree names in `aria-activedescendant`
// (`capi-tree-row-<node>`). The GETs answered 404 are counted by the recorder of the responses, apart.
export async function readOpened(frame: Frame, notFound: number): Promise<Opened> {
  const shown = await frame.evaluate((states) => {
    const address = new URL(window.location.href);
    const params = Object.fromEntries(address.searchParams.entries());
    const titleOf = (drawer: Element | null | undefined) =>
      (drawer?.querySelector(".drawer-title-text")?.firstChild?.textContent ?? "").trim();
    const host = document.querySelector(".Drawer.KubeObjectDetails");
    const own = [...document.querySelectorAll(".Drawer")].find(
      (drawer) => !drawer.classList.contains("KubeObjectDetails"),
    );
    const active = document.querySelector("[data-testid='capi-tree']")?.getAttribute("aria-activedescendant") ?? "";

    return {
      page:
        address.pathname
          .split("/")
          .filter((part) => part.length > 0)
          .at(-1) ?? "",
      params: { ...params, kubeDetails: params["kube-details"] ?? "" },
      title: titleOf(own),
      hostTitle: host === null ? undefined : titleOf(host),
      hostText: host === null ? undefined : (host.textContent ?? "").trim(),
      states: states.filter((id) => document.querySelector(`[data-testid="${id}"]`) !== null),
      activeRow: active.startsWith("capi-tree-row-") ? active.slice("capi-tree-row-".length) : undefined,
    };
  }, NOT_FOUND_STATES);

  return { ...shown, notFound };
}

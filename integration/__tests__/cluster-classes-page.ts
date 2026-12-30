/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the ClusterClasses and of the details of a ClusterClass (SPEC-0012), shared by the session of
// the ClusterClasses, the restricted session, the session of the real tier and the walk of the pass: what `list-page.ts`
// shares, with the cells, the sections and the tables of a class. A cell of the page is found by its test id, never by the
// class of its column (TESTING.md, "How a session finds a cell"). Its name does not match `*.tests.ts`, so Vitest does
// not collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { drawerDetailsOf, everyRow, openListPage, rowsOfList, searchList, sectionTexts } from "./list-page";
import { listedRows } from "./list-search";
import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";

/** The id of the page of the ClusterClasses, which its registration gives (SPEC-0012, "The page and its sidebar entry"). */
export const CLUSTER_CLASSES_PAGE = "cluster-classes";

/** The drawer of the details of a ClusterClass over its page, titled "ClusterClass: <name>". */
export const CLUSTER_CLASS_DRAWER = "capi-cluster-class-details";

/** The list of the ClusterClasses, for the readers of `list-page.ts`. */
export const CLUSTER_CLASS_LIST: ListKind = {
  kind: "ClusterClass",
  plural: "ClusterClasses",
  pageTestId: "capi-cluster-classes",
  cellTestId: "capi-class",
  nameAttribute: "data-capi-cluster-class",
  drawerTestId: CLUSTER_CLASS_DRAWER,
};

/** The titles of the columns of the list, in their order (SPEC-0012, "The list"). */
export const CLUSTER_CLASS_COLUMNS = [
  "Name",
  "Namespace",
  "Clusters",
  "Infrastructure",
  "Control plane",
  "Workers",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/**
 * The sections of the details of a ClusterClass that are the class's, in their order, each by the end of its test id: the
 * drawer has the metadata of the host before them and the section Events after them, which the panel in the details of the
 * host has not (SPEC-0012, P7; SPEC-0017, P7).
 */
export const CLUSTER_CLASS_SECTIONS: readonly string[] = [
  "status",
  "clusters",
  "versions",
  "infrastructure",
  "control-plane",
  "workers",
  "availability-gates",
  "variables",
  "patches",
  "conditions",
];

/** The test id of a section of the details, by its name in `CLUSTER_CLASS_SECTIONS`. */
export function classSectionTestId(section: string): string {
  return section === "status" || section === "conditions"
    ? `capi-details-section-${section}`
    : `capi-class-details-${section}`;
}

/** The parts of the details that count the Clusters, which the tree counts in itself alone (SPEC-0012, P7). */
export const COUNTED_PARTS: readonly string[] = ["capi-class-details-clusters", "capi-class-details-worker-used-by"];

/** A row of the list as the sessions read it from the cells of the page. */
export interface ReadClusterClassRow {
  readonly name: string;
  readonly namespace: string;
  // The text of the Clusters cell, a number, "at least <n>" or Not counted, and whether it is a button (P4).
  readonly clusters: string;
  readonly clustersIsButton: boolean;
  readonly infrastructure: string;
  readonly controlPlane: string;
  readonly workers: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or N/A for a class that is deleting.
  readonly health: string;
  readonly tone: string;
  readonly stale: boolean;
  readonly status: string;
}

/** The address of the page of the ClusterClasses, with the class whose details are open, `<namespace>/<name>`. */
export function clusterClassesAddress(params: { readonly details?: string } = {}): string {
  return `${extensionPageAddress(CLUSTER_CLASSES_PAGE)}${params.details === undefined ? "" : `?${new URLSearchParams({ details: params.details })}`}`;
}

/** Opens the page of the ClusterClasses by its address and waits until its list shows its head. */
export async function openClusterClassesPage(
  frame: Frame,
  params: { readonly details?: string } = {},
  options: { readonly navigated?: () => Promise<void> } = {},
): Promise<Locator> {
  return openListPage(frame, CLUSTER_CLASS_LIST, clusterClassesAddress(params), options);
}

// Each row that the list draws now, read in the frame from its cells by their test ids.
function drawnRows(page: Locator): Promise<ReadClusterClassRow[]> {
  return rowsOfList(page, CLUSTER_CLASS_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (testId: string) => row.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
      const text = (testId: string) => (one(testId)?.textContent ?? "").trim();
      const address = row.querySelector<HTMLElement>("[data-capi-cluster-class]")?.dataset.capiClusterClass ?? "";
      const health = one("capi-class-health");

      return {
        name: text("capi-class-name"),
        namespace: address.includes("/") ? address.slice(0, address.indexOf("/")) : "",
        clusters: text("capi-class-clusters"),
        clustersIsButton: one("capi-class-clusters-link") !== null,
        infrastructure: text("capi-class-infrastructure"),
        controlPlane: text("capi-class-control-plane"),
        workers: text("capi-class-workers"),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-class-activity"]')].map((mark) => ({
          word: mark.dataset.word ?? "",
          state: mark.dataset.state ?? "",
          tone: mark.dataset.tone ?? "",
        })),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        tone: health?.dataset.tone ?? "",
        stale: one("capi-class-stale") !== null,
        status: text("capi-class-status"),
      };
    }),
  );
}

/** Every row of the list, in its order, read by scrolling the virtual list of the host. */
export async function clusterClassRows(page: Locator): Promise<ReadClusterClassRow[]> {
  return everyRow(page, CLUSTER_CLASS_LIST, drawnRows);
}

/**
 * The row of a class, by its address and not by its name alone, since most states name their class `quick-start`, found
 * by a search of its namespace once the list shows only the rows that the search keeps and the marks of the row show no
 * spinner. A search of the name keeps rows whose cells do not hold it: it reads the names of the templates of a class too
 * (SPEC-0012, P5), which no cell shows, and a session could not tell those rows from a list not filtered yet.
 */
export async function clusterClassRow(page: Locator, namespace: string, name: string): Promise<Locator> {
  const address = `${namespace}/${name}`;
  const row = page.locator(`.TableRow:has([data-capi-cluster-class="${address}"])`);

  await searchList(page, namespace);
  await until(`the search of ${namespace} to keep the row of ${address} and none of another word`, async () => {
    const rows = await listedRows(page, CLUSTER_CLASS_LIST.nameAttribute);

    return (
      rows.filter((each) => each.address === address).length === 1 &&
      rows.every((each) => each.cells.some((cell) => cell.includes(namespace)))
    );
  });
  await until(
    `the row of ${address} to show its marks with no spinner`,
    async () =>
      (await row.getByTestId("capi-class-activities").count()) > 0 && (await row.locator(".Spinner").count()) === 0,
  );
  return row;
}

/** The row of a class as the sessions read it, found by `clusterClassRow`. */
export async function readClusterClassRow(
  page: Locator,
  namespace: string,
  name: string,
): Promise<ReadClusterClassRow> {
  await clusterClassRow(page, namespace, name);

  const rows = (await drawnRows(page)).filter((each) => each.namespace === namespace && each.name === name);

  if (rows.length !== 1) {
    throw new Error(`The search of ${namespace} kept ${rows.length} rows of ${namespace}/${name}, not one`);
  }
  return rows[0];
}

/** The drawer of the details of a ClusterClass over its page. */
export function clusterClassDrawer(frame: Frame): Locator {
  return frame.getByTestId(CLUSTER_CLASS_DRAWER);
}

/** Waits until the drawer shows the ClusterClass of a name, its Status section drawn and no spinner, and gives its view. */
export async function clusterClassDetailsOf(frame: Frame, name: string): Promise<Locator> {
  const view = await drawerDetailsOf(frame, CLUSTER_CLASS_LIST, name);

  await settledView(view, `the details of the ClusterClass ${name}`);
  return view;
}

/** Waits until a view of the details of a class, in the drawer, in the panel or in the tree, shows no spinner. */
export async function settledView(view: Locator, what: string): Promise<void> {
  await until(
    `${what} to show no spinner`,
    async () =>
      (await view.getByTestId("capi-details-section-status").count()) > 0 &&
      (await view.locator(".Spinner").count()) === 0,
  );
}

/**
 * The text of each section of the details of a class that a view shows, by its name in `CLUSTER_CLASS_SECTIONS`, without
 * the elements of the test ids of `leftOut`.
 */
export async function readClassSections(
  view: Locator,
  leftOut: readonly string[] = [],
): Promise<Record<string, string>> {
  return sectionTexts(
    view,
    CLUSTER_CLASS_SECTIONS.map((section) => [section, classSectionTestId(section)] as const),
    leftOut,
  );
}

/** A row of the table of the Variables or of the Patches, its cells by the title of their column. */
export type ReadTableRow = Readonly<Record<string, string>>;

/** The tables of the Variables by their heading, "" for the names that the spec defines, and that of the Patches (P16). */
export interface ReadClassTables {
  readonly variables: Readonly<Record<string, readonly ReadTableRow[]>>;
  readonly patches: readonly ReadTableRow[];
}

const TABLE_BOX = '[data-testid="capi-class-details-table-box"]';

/**
 * The two tables of the details of a class, cell by cell, as the frame draws them: each box by the name that it gives the
 * assistive technologies, "Variables", "Variables, <heading>" or "Patches", and the lines of Applies to, one for each
 * definition of a patch, each on a line of its own, with the `apiVersion` that a narrow table does not show.
 */
export async function readClassTables(view: Locator): Promise<ReadClassTables> {
  const tables = await view.locator(TABLE_BOX).evaluateAll((boxes) =>
    boxes.map((box) => {
      const words = (element: Element | undefined) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
      const titles = [...box.querySelectorAll(".TableHead .TableCell")].map(words);
      const lines = '[data-testid="capi-class-details-applies-to"], [data-testid="capi-class-details-applies-to-more"]';

      return {
        label: box.getAttribute("aria-label") ?? "",
        rows: [...box.querySelectorAll(".TableRow")].map((row) => {
          const cells = [...row.querySelectorAll(".TableCell")];

          return Object.fromEntries(
            cells.map((cell, index) => {
              const several = [...cell.querySelectorAll(lines)];

              return [
                titles[index] ?? `column ${index + 1}`,
                (several.length === 0 ? [cell] : several).map(words).join("\n"),
              ];
            }),
          );
        }),
      };
    }),
  );
  const variables = tables.filter(({ label }) => label !== "Patches");

  return {
    variables: Object.fromEntries(
      variables.map(({ label, rows }) => [label.replace(/^Variables(?:, )?/, ""), rows] as const),
    ),
    patches: tables.filter(({ label }) => label === "Patches").flatMap(({ rows }) => rows),
  };
}

/** The boxes of a table of the details of a class, in CSS pixels, with what is cut (SPEC-0012, P16). */
export interface ReadTableBoxes {
  readonly label: string;
  // The width of the box that scrolls and that of what it holds: the table scrolls sideways when the second is larger.
  readonly boxWidth: number;
  readonly scrollWidth: number;
  // The floor of the table, its `min-width` as the frame computes it.
  readonly floor: number;
  // The width of each column, that of its title, by the title.
  readonly widths: Readonly<Record<string, number>>;
  // Whether the drawer around the box scrolls sideways for something that the view draws, which it never does. The metadata
  // of the host are left out: the names of the managed fields of an object do not wrap, and a narrow drawer scrolls to
  // show them.
  readonly drawerScrolls: boolean;
  // What makes it scroll, where it does: each element that reaches past the drawer, with its box (`widerThanDrawer`).
  readonly pastDrawer?: readonly string[];
  // The titles of the columns with a cell whose text is cut, its title among them, and whether a line of Applies to shows
  // its `apiVersion`, the one part that leaves a line: the rest of it wraps.
  readonly cut: readonly string[];
  readonly versionShown: boolean;
}

/**
 * Whether the drawer around each box of a table scrolls sideways for something that the view draws, which it never does
 * (P16; SPEC-0011, P10), the metadata of the host left out (`ReadTableBoxes`). It runs in the frame, where its text goes
 * alone: it names nothing of this module.
 */
export function drawersScrollAround(boxes: readonly Element[]): boolean[] {
  const scrolls = (element: Element) =>
    element.scrollWidth > element.clientWidth + 1 && ["auto", "scroll"].includes(getComputedStyle(element).overflowX);
  // An element makes one around it scroll sideways when it reaches past what that shows and no box between them holds
  // it, but for those of the metadata of the host.
  const widens = (around: Element, element: Element) => {
    const shown = around.getBoundingClientRect().left + around.clientLeft + around.clientWidth - around.scrollLeft;

    if (element.getBoundingClientRect().right <= shown + 1) return false;
    for (let each = element.parentElement; each !== null && each !== around; each = each.parentElement) {
      if (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(each).overflowX)) return false;
      if (each.getAttribute("data-testid") === "capi-details-section-metadata") return false;
    }
    return true;
  };

  return boxes.map((box) => {
    for (let around = box.parentElement; around !== null; around = around.parentElement) {
      const inside = around;

      if (scrolls(inside) && [...inside.querySelectorAll("*")].some((each) => widens(inside, each))) return true;
      if (inside.classList.contains("Drawer")) break;
    }
    return false;
  });
}

/**
 * What makes the drawer around a view scroll sideways, for the failure of the check that it never does
 * (`drawersScrollAround`): each element that reaches past what the drawer shows and that no box between the two holds,
 * by its tag, its test id or its classes and its first words, with the two sides of its box from the left of the drawer
 * and how far it reaches past it. An element inside another that does is left out, and the farthest come first, three
 * at most. It runs in the frame, where its text goes alone: it names nothing of this module.
 */
export function widerThanDrawer(view: Element): string[] {
  const drawer = view.closest(".Drawer");
  const scroller = (drawer === null ? [] : [drawer, ...drawer.querySelectorAll("*")]).find(
    (each) =>
      each.contains(view) &&
      each.scrollWidth > each.clientWidth + 1 &&
      ["auto", "scroll"].includes(getComputedStyle(each).overflowX),
  );

  if (scroller === undefined) return [];

  const left = scroller.getBoundingClientRect().left + scroller.clientLeft - scroller.scrollLeft;
  const held = (element: Element) => {
    for (let each = element.parentElement; each !== null && each !== scroller; each = each.parentElement) {
      if (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(each).overflowX)) return true;
      if (each.getAttribute("data-testid") === "capi-details-section-metadata") return true;
    }
    return false;
  };
  const past = [...scroller.querySelectorAll("*")].filter(
    (each) => each.getBoundingClientRect().right > left + scroller.clientWidth + 1 && !held(each),
  );

  return past
    .filter((each) => !past.some((other) => other !== each && other.contains(each)))
    .map((each) => ({ each, box: each.getBoundingClientRect() }))
    .sort((one, other) => other.box.right - one.box.right)
    .slice(0, 3)
    .map(({ each, box }) => {
      const testId = each.getAttribute("data-testid");
      const classes = [...each.classList].map((name) => `.${name}`).join("");
      const words = (each.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
      const [from, to] = [box.left - left, box.right - left].map(Math.round);

      return `${each.tagName.toLowerCase()}${testId === null ? classes : `[${testId}]`} "${words}" from ${from} to ${to} px, ${Math.round(box.right - left - scroller.clientWidth)} px past it`;
    });
}

/** The boxes of the tables of the details of a class, as they are at the width that the drawer has. */
export async function readTableBoxes(view: Locator): Promise<ReadTableBoxes[]> {
  const drawers = await view.locator(TABLE_BOX).evaluateAll(drawersScrollAround);
  const pastDrawer = drawers.includes(true) ? await view.evaluate(widerThanDrawer) : [];
  const read = await view.locator(TABLE_BOX).evaluateAll((boxes) =>
    boxes.map((box) => {
      const words = (element: Element | undefined) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
      // An element cuts its text when it hides what is wider than itself. A pixel is the rounding of the two widths.
      const cuts = (element: Element) =>
        element.scrollWidth > element.clientWidth + 1 &&
        ["hidden", "clip"].includes(getComputedStyle(element).overflowX);
      // The `apiVersion` of a line of Applies to, between parentheses, is an element inside its text (P16). It is inline,
      // so it has no width of its own: it shows when the layout gives it a box.
      const versions = [...box.querySelectorAll('[data-testid="capi-class-details-applies-to"] span')].filter((span) =>
        /^ \([^()]*\/[^()]*\)$/.test(span.textContent ?? ""),
      );
      const titles = [...box.querySelectorAll(".TableHead .TableCell")];
      const cut = new Set<string>();

      for (const row of [box.querySelector(".TableHead"), ...box.querySelectorAll(".TableRow")]) {
        [...(row?.querySelectorAll(".TableCell") ?? [])].forEach((cell, index) => {
          if ([cell, ...cell.querySelectorAll("*")].some(cuts)) cut.add(words(titles[index]));
        });
      }

      const table = box.querySelector(".Table");

      return {
        label: box.getAttribute("aria-label") ?? "",
        boxWidth: box.clientWidth,
        scrollWidth: box.scrollWidth,
        floor: table === null ? 0 : Number.parseFloat(getComputedStyle(table).minWidth) || 0,
        widths: Object.fromEntries(titles.map((title) => [words(title), title.getBoundingClientRect().width])),
        cut: [...cut],
        versionShown: versions.some((span) => span.getClientRects().length > 0),
      };
    }),
  );

  return read.map((box, index) => {
    const drawerScrolls = drawers[index] ?? false;

    return { ...box, drawerScrolls, ...(drawerScrolls ? { pastDrawer } : {}) };
  });
}

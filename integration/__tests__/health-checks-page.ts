/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the health checks, of that of the drain rules and of the details of both (SPEC-0013), shared
// by their session, by the restricted session and by that of the real project: what `list-page.ts` shares, with the cells
// of the two kinds. A cell of a page is found by its test id, never by the class of its column (AGENTS.md, "Workflows").
// Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { everyRow, openListPage, rowsOfList, sectionTexts } from "./list-page";
import { titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";

/** The ids of the two pages, which their registrations give (SPEC-0013, P1). */
export const HEALTH_CHECKS_PAGE = "machine-health-checks";
export const DRAIN_RULES_PAGE = "machine-drain-rules";

/** The drawers of the details over the pages, titled "MachineHealthCheck: <name>" and "MachineDrainRule: <name>". */
export const HEALTH_CHECK_DRAWER = "capi-machine-health-check-details";
export const DRAIN_RULE_DRAWER = "capi-machine-drain-rule-details";

/** The chips of the filter by a Cluster in the header of each page (P3). */
export const HEALTH_CHECKS_CHIP = "capi-machine-health-checks-cluster-chip";
export const DRAIN_RULES_CHIP = "capi-machine-drain-rules-cluster-chip";

/** The chips of the page of the Machines under the two filters of P8. */
export const MACHINES_HEALTH_CHECK_CHIP = "capi-machines-health-check-chip";
export const MACHINES_DRAIN_RULE_CHIP = "capi-machines-drain-rule-chip";

/** The two lists, for the readers of `list-page.ts`. */
export const HEALTH_CHECK_LIST: ListKind = {
  kind: "MachineHealthCheck",
  plural: "MachineHealthChecks",
  pageTestId: "capi-machine-health-checks",
  cellTestId: "capi-machine-health-check",
  nameAttribute: "data-capi-machine-health-check",
  drawerTestId: HEALTH_CHECK_DRAWER,
};
export const DRAIN_RULE_LIST: ListKind = {
  kind: "MachineDrainRule",
  plural: "MachineDrainRules",
  pageTestId: "capi-machine-drain-rules",
  cellTestId: "capi-machine-drain-rule",
  nameAttribute: "data-capi-machine-drain-rule",
  drawerTestId: DRAIN_RULE_DRAWER,
};

/** The titles of the columns of the two lists, in their order (P2, P9). */
export const HEALTH_CHECK_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Targets",
  "Unhealthy",
  "Remediation",
  "Activity",
  "Condition",
  "Age",
] as const;
export const DRAIN_RULE_COLUMNS = ["Name", "Namespace", "Behavior", "Order", "Machines", "Pods", "Age"] as const;

/** The sections of the details of each kind that are the view's, in their order (P6, P10). */
export const HEALTH_CHECK_SECTIONS: readonly string[] = [
  "status",
  "place",
  "targets",
  "unhealthy",
  "remediation",
  "checks",
  "conditions",
];
export const DRAIN_RULE_SECTIONS: readonly string[] = ["rule", "machines", "pods", "order-among"];

function sectionsOf(list: ListKind): readonly string[] {
  return list === DRAIN_RULE_LIST ? DRAIN_RULE_SECTIONS : HEALTH_CHECK_SECTIONS;
}

/** The test id of a section of the details of a kind: the Status and the Conditions are those of every kind. */
export function healthCheckSectionTestId(list: ListKind, section: string): string {
  return ["status", "conditions"].includes(section)
    ? `capi-details-section-${section}`
    : `${list.cellTestId}-section-${section}`;
}

/** The parameters of each page: the Cluster of the chip and the object whose details are open, `<namespace>/<name>`. */
export interface HealthChecksParams {
  readonly cluster?: string;
  readonly details?: string;
}

/** The address of the page of one of the two lists, with its parameters. */
export function healthChecksAddress(list: ListKind, params: HealthChecksParams = {}): string {
  const query = new URLSearchParams();

  if (params.cluster !== undefined) query.set("cluster", params.cluster);
  if (params.details !== undefined) query.set("details", params.details);

  const search = query.toString();
  const page = list === DRAIN_RULE_LIST ? DRAIN_RULES_PAGE : HEALTH_CHECKS_PAGE;

  return `${extensionPageAddress(page)}${search === "" ? "" : `?${search}`}`;
}

/** Opens the page of the health checks by its address and waits until its list shows its head. */
export async function openHealthChecksPage(frame: Frame, params: HealthChecksParams = {}): Promise<Locator> {
  return openListPage(frame, HEALTH_CHECK_LIST, healthChecksAddress(HEALTH_CHECK_LIST, params));
}

/** Opens the page of the drain rules by its address and waits until its list shows its head. */
export async function openDrainRulesPage(frame: Frame, params: HealthChecksParams = {}): Promise<Locator> {
  return openListPage(frame, DRAIN_RULE_LIST, healthChecksAddress(DRAIN_RULE_LIST, params));
}

/** A row of the list of the health checks as the sessions read it from the cells of the page. */
export interface ReadHealthCheckRow {
  readonly name: string;
  readonly namespace: string;
  readonly cluster: string;
  readonly clusterIsLink: boolean;
  readonly targets: string;
  readonly unhealthy: string;
  // The word of the mark, or N/A, then the text beside it, as "Allowed 1 more".
  readonly remediation: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or the text in its place.
  readonly health: string;
  readonly stale: boolean;
}

/** A row of the list of the drain rules. */
export interface ReadDrainRuleRow {
  readonly name: string;
  readonly namespace: string;
  readonly behavior: string;
  readonly deleting: boolean;
  readonly order: string;
  readonly machines: string;
  // What the Machines cell says that it opens, null when it is no door.
  readonly opens: string | null;
  readonly pods: string;
}

// The rows that a list draws now, each read in the frame from its cells by their test ids, in one evaluation.
function drawnHealthCheckRows(page: Locator): Promise<ReadHealthCheckRow[]> {
  return rowsOfList(page, HEALTH_CHECK_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (cell: string) => row.querySelector<HTMLElement>(`[data-testid="capi-machine-health-check-${cell}"]`);
      const words = (element: Element | null | undefined) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
      const address =
        row.querySelector<HTMLElement>("[data-capi-machine-health-check]")?.dataset.capiMachineHealthCheck ?? "";
      const mark = one("remediation-mark");
      const remediation = one("remediation")?.cloneNode(true) as HTMLElement | undefined;
      const health = one("health");

      // The number after the word of the mark, "1 more", which the cell draws beside it.
      remediation?.querySelector('[data-testid="capi-machine-health-check-remediation-mark"]')?.remove();
      return {
        name: words(one("name")),
        namespace: address.slice(0, Math.max(0, address.indexOf("/"))),
        cluster: words(one("cluster")),
        clusterIsLink: one("cluster-link") !== null,
        targets: words(one("targets")),
        unhealthy: words(one("unhealthy")),
        remediation: [mark?.dataset.word ?? "", words(remediation)].filter((part) => part !== "").join(" "),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-machine-health-check-activity"]')].map(
          ({ dataset }) => ({ word: dataset.word ?? "", state: dataset.state ?? "", tone: dataset.tone ?? "" }),
        ),
        health: health?.dataset.word ?? words(health),
        stale: one("stale") !== null,
      };
    }),
  );
}

function drawnDrainRuleRows(page: Locator): Promise<ReadDrainRuleRow[]> {
  return rowsOfList(page, DRAIN_RULE_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (cell: string) => row.querySelector<HTMLElement>(`[data-testid="capi-machine-drain-rule-${cell}"]`);
      const words = (element: Element | null | undefined) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
      const address =
        row.querySelector<HTMLElement>("[data-capi-machine-drain-rule]")?.dataset.capiMachineDrainRule ?? "";
      const behavior = one("behavior")?.cloneNode(true) as HTMLElement | undefined;

      behavior?.querySelector('[data-testid="capi-machine-drain-rule-deleting"]')?.remove();
      return {
        name: words(one("name")),
        namespace: address.slice(0, Math.max(0, address.indexOf("/"))),
        behavior: words(behavior),
        deleting: one("deleting") !== null,
        order: words(one("order")),
        machines: words(one("machines")),
        opens: one("machines-link")?.dataset.capiOpens ?? null,
        pods: words(one("pods")),
      };
    }),
  );
}

/**
 * Every row of the list of the health checks, in its order, read by scrolling the virtual list of the host. It waits for
 * a first row: a caller whose list may hold none counts its rows first (`rowsOfList`).
 */
export async function healthCheckRows(page: Locator): Promise<ReadHealthCheckRow[]> {
  return everyRow(page, HEALTH_CHECK_LIST, drawnHealthCheckRows);
}

/** Every row of the list of the drain rules, in its order, as `healthCheckRows` reads those of the health checks. */
export async function drainRuleRows(page: Locator): Promise<ReadDrainRuleRow[]> {
  return everyRow(page, DRAIN_RULE_LIST, drawnDrainRuleRows);
}

// What the cell Machines of a drain rule says while the Machines or the Clusters load, with no spinner, and once they were
// refused: the word of the kind, without its number (P9).
const NOT_COUNTED = "Machines";

/** How many rows of the list of the drain rules have a cell Machines that counts nothing yet, and how many have one. */
export async function drainRulesNotCounted(page: Locator): Promise<{ readonly rows: number; readonly left: number }> {
  const texts = await page.getByTestId(`${DRAIN_RULE_LIST.cellTestId}-machines`).allTextContents();

  return { rows: texts.length, left: texts.filter((text) => text.trim() === NOT_COUNTED).length };
}

/**
 * Waits until the list of the drain rules has a row, and each row drawn the number of its Machines: `drainRuleRows` waits
 * for the first row and for the spinners alone, and this cell draws none. For a list that holds a rule and an identity
 * that may read the Machines and the Clusters.
 */
export async function countedDrainRules(page: Locator): Promise<void> {
  await until("each rule to count its Machines", async () => {
    const { rows, left } = await drainRulesNotCounted(page);

    return rows > 0 && left === 0;
  });
}

/**
 * Waits until a view of the details of either kind, in the drawer, in the panel or in the tree, shows the first of its
 * sections and no spinner. That is the Status for a health check and the Rule for a drain rule, whose kind has no status
 * (P10), so that the wait of `drawerDetailsOf` would not end for one.
 */
export async function settledCheckView(view: Locator, list: ListKind, what: string): Promise<void> {
  const [first] = sectionsOf(list);

  await until(
    `${what} to show the section ${first} and no spinner`,
    async () =>
      (await view.getByTestId(healthCheckSectionTestId(list, first)).count()) > 0 &&
      (await view.locator(".Spinner").count()) === 0,
  );
}

/** The drawer of the details over the page of one of the two lists. */
export function healthCheckDrawer(frame: Frame, list: ListKind): Locator {
  return frame.getByTestId(list === DRAIN_RULE_LIST ? DRAIN_RULE_DRAWER : HEALTH_CHECK_DRAWER);
}

/** The view of the details of an object of one of the two lists in its drawer, once it shows no spinner. */
export async function healthCheckDetailsOf(frame: Frame, list: ListKind, name: string): Promise<Locator> {
  const drawer = healthCheckDrawer(frame, list);
  const title = `${list.kind}: ${name}`;

  await until(`the details titled "${title}"`, async () => (await titleOf(drawer)) === title);

  const view = drawer.getByTestId(`${list.cellTestId}-details-view`);

  await settledCheckView(view, list, `the details of the ${list.kind} ${name}`);
  return view;
}

/**
 * The text of each section of a view of either kind, its drawer, its panel or its node, with what its buttons open, in
 * the order in which the view draws the sections: `sectionTexts` gives them in the order in which it is asked for them,
 * which tells a section that is missing and never one out of its place. The elements of the test ids of `leftOut` are left
 * out of the texts.
 */
export async function readHealthCheckSections(
  view: Locator,
  list: ListKind,
  leftOut: readonly string[] = [],
): Promise<Record<string, string>> {
  const names = new Map(sectionsOf(list).map((section) => [healthCheckSectionTestId(list, section), section]));
  const texts = await sectionTexts(
    view,
    [...names].map(([testId, section]) => [section, testId] as const),
    leftOut,
  );
  const drawn = await view.evaluate(
    (element, testIds) =>
      [...element.querySelectorAll<HTMLElement>("[data-testid]")]
        .map(({ dataset }) => dataset.testid ?? "")
        .filter((testId) => testIds.includes(testId)),
    [...names.keys()],
  );

  return Object.fromEntries(
    drawn
      .map((testId) => names.get(testId) ?? "")
      .filter((section) => section in texts)
      .map((section) => [section, texts[section]]),
  );
}

/** The test id of a line of the row Next of the details of a health check, one for each Machine that it names. */
export const NEXT_LINE = "capi-machine-health-check-next-target";

/**
 * The lines of the row Next of the details of a health check, each its Machine and what follows it (P6, 4): the one part
 * of the details whose words follow the clock.
 */
export async function readNextLines(view: Locator): Promise<string[]> {
  return (await view.getByTestId(NEXT_LINE).allTextContents()).map((line) => line.replace(/\s+/g, " ").trim());
}

/** Closes the drawer of the details of an object of one of the two lists by its close icon, and waits until it left. */
export async function closeHealthCheckDetails(frame: Frame, list: ListKind): Promise<void> {
  const drawer = healthCheckDrawer(frame, list);

  await frame.getByTestId(`${list.cellTestId}-details-close`).click();
  await until(`the details of the ${list.kind} to close`, async () => (await drawer.count()) === 0);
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
 * The cells of rows of either list that do not show what the widths keep, each by the object of its row: a cell of
 * `whole` with an element between it and the cell of the host around it, or inside it, that holds more than it shows; and
 * a cell of `word` whose first mark does not show its whole word, which ends before the ellipsis of a mark that cuts what
 * it holds. A cell of `word` with no mark is read as one of `whole`. It runs in the frame, where its text goes alone: it
 * names nothing of this module.
 */
export function cutCellsIn(
  rows: readonly Element[],
  { cellTestId, whole, word }: { readonly cellTestId: string } & KeptCells,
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
    const address = row.querySelector(`[data-${cellTestId}]`)?.getAttribute(`data-${cellTestId}`) ?? "";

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
  return rowsOfList(page, list).evaluateAll(cutCellsIn, { cellTestId: list.cellTestId, whole, word });
}

/**
 * The instants of a view that a line ends inside, which none does: an instant of the date component of the host stays on
 * one line, since a browser breaks a date after its hyphens (SPEC-0011, "Notes and deviations"). The metadata of the
 * object are left out: the host draws them whole, as in every details of Freelens, and at the least width of a drawer
 * the date of their row Created breaks. With how many instants the view shows, so that a caller sees a check that read
 * none. It runs in the frame, as `cutCellsIn`.
 */
export function instantsIn(views: readonly Element[]): { readonly shown: number; readonly broken: string[] } {
  const broken: string[] = [];
  let shown = 0;

  for (const view of views) {
    const texts = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);

    for (let node = texts.nextNode(); node !== null; node = texts.nextNode()) {
      if (node.parentElement?.closest('[data-testid="capi-details-section-metadata"]')) continue;
      for (const found of (node.textContent ?? "").matchAll(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[^\s,;)]*/g)) {
        const range = document.createRange();

        range.setStart(node, found.index);
        range.setEnd(node, found.index + found[0].length);

        const lines = new Set([...range.getClientRects()].filter(({ width }) => width > 0).map(({ top }) => top));

        // An instant that is not drawn has no box, as one of a part that the host hides.
        if (lines.size === 0) continue;
        shown += 1;
        if (lines.size > 1) broken.push(found[0]);
      }
    }
  }
  return { shown, broken };
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the providers and of the details of a provider (SPEC-0016), shared by their session, by the
// walk, by the restricted session and by the session of the real project. The page draws the plain table of the host, not
// a list of objects, with every row at once, so the readers of `list-page.ts` do not serve it: its root is
// PROVIDERS_LIST. A cell is found by its test id, never by the class of its column (TESTING.md, "How a session finds a
// cell"). Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { extensionPageAddress, navigateCluster } from "./extension-helpers";
import { writeSearch } from "./list-search";
import { titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

/** The id of the page of the providers, which its registration gives (SPEC-0016, P12). */
export const PROVIDERS_PAGE = "providers";

/** The page, and the element that holds its table alone, by their test ids. */
export const PROVIDERS_PAGE_ROOT = "capi-providers-page";
export const PROVIDERS_LIST = "capi-providers-list";

/** The drawer of the details of a provider over its page, titled with the label alone. */
export const PROVIDER_DRAWER = "capi-provider-details";

// The head of the table of the page and its rows, never those of the tables of the drawer.
const TABLE_HEAD = `[data-testid="${PROVIDERS_LIST}"] .TableHead`;
const TABLE_ROWS = `[data-testid="${PROVIDERS_LIST}"] [data-testid="capi-provider-row"]`;

// The sections of the details after the Summary, by the ends of their test ids, in the order in which the spec lists
// them ("The details"); the drawer gives the order that is read. Install and upgrade stands once for each object of the
// operator.
const SECTION_PARTS = ["deployments", "install", "inventory", "kinds", "clusters"] as const;

// The lines of the Summary that have a test id of their own, by its end: Activity and Condition only where no object of
// the operator gives them.
const SUMMARY_LINES = [
  "type",
  "version",
  "namespace",
  "recorded-by",
  "contract",
  "controller",
  "activity",
  "condition",
] as const;

/** The titles of the columns of the list, in their order (SPEC-0016, P12, "The page and its list"). */
export const PROVIDER_COLUMNS = [
  "Name",
  "Version",
  "Namespace",
  "Recorded by",
  "Clusters",
  "Controller",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/** A row of the list as the sessions read it from the cells of the page. */
export interface ReadProviderRow {
  // The label of the provider.
  readonly name: string;
  readonly version: string;
  readonly namespace: string;
  readonly recordedBy: string;
  // The number of the Clusters served, or N/A.
  readonly clusters: string;
  readonly controller: string;
  // Each activity by its word, with its state after it when it has one, as `Provisioning Blocked`; none for a provider
  // that no object of the operator names, whose cell reads N/A.
  readonly activities: readonly string[];
  // The word of the Condition, or the text of a cell that has none.
  readonly health: string;
  readonly stale: boolean;
  readonly status: string;
}

/** A row of the part of the providers of the overview, the cells that the page has too (SPEC-0016, "In Freelens", 3). */
export type OverviewProviderRow = Pick<ReadProviderRow, "name" | "version" | "namespace" | "controller">;

/** The details of a provider as the sessions read them. */
export interface ReadProviderDetails {
  readonly title: string;
  // The text of each line of the Summary by the end of its test id, as `version` or `recorded-by`; of a mark its word.
  readonly summary: Readonly<Record<string, string>>;
  // The names of the sections, in their order, each as many times as the drawer holds it.
  readonly sections: readonly string[];
  // The text of each section by its name, the first of a name.
  readonly texts: Readonly<Record<string, string>>;
}

/** The parameter of the page: the label of the provider whose details are open. */
export interface ProvidersParams {
  readonly details?: string;
}

/** The address of the page of the providers, with its parameter. */
export function providersAddress(params: ProvidersParams = {}): string {
  const search = params.details === undefined ? "" : new URLSearchParams({ details: params.details }).toString();

  return `${extensionPageAddress(PROVIDERS_PAGE)}${search === "" ? "" : `?${search}`}`;
}

/** Opens the page by its address and waits until its table shows its head and no cell of it is pending. */
export async function openProvidersPage(frame: Frame, params: ProvidersParams = {}): Promise<Locator> {
  const page = frame.getByTestId(PROVIDERS_PAGE_ROOT);

  await navigateCluster(frame, providersAddress(params));
  await until(
    "the table of the providers with its head, no spinner and every count of Clusters",
    async () => (await page.locator(TABLE_HEAD).count()) === 1 && (await pendingParts(page)) === 0,
  );
  return page;
}

/** The parts of the page that still load: the spinner in the place of the rows, and that of each count of Clusters. */
export async function pendingParts(page: Locator): Promise<number> {
  return page.locator('[data-testid="capi-providers-spinner"], [data-testid="capi-provider-clusters-pending"]').count();
}

/**
 * The title of a column in the head of the table, whose click sorts by it. The page draws the plain table of the host,
 * whose head cells carry no id: only the list layout gives one to those of its lists.
 */
export function providerHead(page: Locator, title: (typeof PROVIDER_COLUMNS)[number]): Locator {
  return page
    .locator(`${TABLE_HEAD} .TableCell [data-testid="capi-providers-head"]`)
    .filter({ hasText: new RegExp(`^${title}$`) });
}

/** Every row of the table, in its order. */
export async function providerRows(page: Locator): Promise<ReadProviderRow[]> {
  return page.locator(TABLE_ROWS).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (column: string) => row.querySelector<HTMLElement>(`[data-testid="capi-provider-${column}"]`);
      const text = (column: string) => (one(column)?.textContent ?? "").trim();
      const health = one("health");

      return {
        name: row.querySelector<HTMLElement>("[data-capi-provider]")?.dataset.capiProvider ?? "",
        version: text("version"),
        namespace: text("namespace"),
        recordedBy: text("recorded-by"),
        clusters: text("clusters"),
        // The word of its mark, which can show since when beside it.
        controller: one("controller")?.dataset.word ?? text("controller"),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-provider-activity"]')].map(
          ({ dataset }) => [dataset.word, dataset.state].filter(Boolean).join(" "),
        ),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        stale: one("stale") !== null,
        status: text("status"),
      };
    }),
  );
}

/** The cell of a column of the row of a provider, by its label, as `providerCell(page, "odd", "recorded-by")`. */
export function providerCell(page: Locator, label: string, column: string): Locator {
  return page
    .locator(`${TABLE_ROWS}:has([data-capi-provider="${label}"])`)
    .locator(`[data-testid="capi-provider-${column}"]`);
}

/**
 * Writes a text in the search of the page and leaves its input holding that text alone. The page keeps its search to
 * itself and never writes it in the address, so `searchList` of `list-page.ts`, which waits for the address, would wait
 * for ever.
 */
export async function searchProviders(page: Locator, text: string): Promise<void> {
  await writeSearch(page.locator('input[placeholder^="Search"]'), text);
}

/** The count of the header of the page, "<n> items" or "Filtered: <shown> / <n>", empty while it shows none. */
export async function providersCount(page: Locator): Promise<string> {
  return ((await page.getByTestId("capi-providers-count").textContent()) ?? "").trim();
}

/** The texts of the notices of the page, in their order, none where it shows none. */
export async function providersNotices(page: Locator): Promise<string[]> {
  // Those of the sources of the providers, and those of the Clusters and of the Machines, the notices of every list;
  // the drawer of the details, which repeats the first under a test id of its own, opens outside the page.
  return page
    .locator('[data-testid="capi-providers-notice"], [data-testid^="capi-notice-"]')
    .evaluateAll((notices) => notices.map((notice) => (notice.textContent ?? "").replace(/\s+/g, " ").trim()));
}

/**
 * The rows of the part of the providers of the overview, the cells that the page has too, each found by the title of its
 * column, since the cells of that part have no test id.
 */
export async function overviewProviderRows(overview: Locator): Promise<OverviewProviderRow[]> {
  return overview.getByTestId("capi-overview-providers").evaluate((part) => {
    const textsOf = (row: Element | null) =>
      [...(row?.querySelectorAll(":scope > .TableCell") ?? [])].map((cell) => (cell.textContent ?? "").trim());
    const titles = textsOf(part.querySelector(".TableHead"));

    return [...part.querySelectorAll('[data-testid="capi-overview-provider"]')].map((row) => {
      const cells = textsOf(row);
      const under = (title: string) => cells[titles.indexOf(title)] ?? `no column ${title}`;

      return {
        name: under("Provider"),
        version: under("Version"),
        namespace: under("Namespace"),
        controller:
          row.querySelector<HTMLElement>('[data-testid="capi-overview-controller"]')?.dataset.word ??
          under("Controller"),
      };
    });
  });
}

/** The drawer of the details of a provider over its page. */
export function providerDrawer(frame: Frame): Locator {
  return frame.getByTestId(PROVIDER_DRAWER);
}

/** The details of a provider, once the drawer shows them under its label with no spinner. */
export async function readProviderDetails(frame: Frame, label: string): Promise<ReadProviderDetails> {
  const drawer = providerDrawer(frame);

  await until(
    `the details of the provider ${label} with their sections and no spinner`,
    async () =>
      (await titleOf(drawer)) === label &&
      (await drawer.getByTestId(`${PROVIDER_DRAWER}-clusters`).count()) === 1 &&
      (await drawer.locator(".Spinner").count()) === 0,
  );
  return { title: label, ...(await providerSections(drawer)) };
}

/** What the details in a drawer hold, as they are drawn at the moment of the read. */
export async function providerSections(drawer: Locator): Promise<Omit<ReadProviderDetails, "title">> {
  return drawer.getByTestId(`${PROVIDER_DRAWER}-view`).evaluate(
    (view, { prefix, parts, lines }) => {
      const textOf = (element: Element | null) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
      const sections = [
        ...view.querySelectorAll<HTMLElement>(parts.map((part) => `[data-testid="${prefix}-${part}"]`).join(", ")),
      ];
      // The title of a section is its first child. The Summary has no element of its own: its title is the first child of
      // the view that has no test id, since the words of a provider that is not there have one, and its items stand
      // outside every other section.
      const first = [...view.children].find((child) => !child.hasAttribute("data-testid"));
      const items = [...view.querySelectorAll(".DrawerItem")].filter(
        (item) => !sections.some((section) => section.contains(item)),
      );
      const read = [
        ...(first === undefined ? [] : [{ name: textOf(first), text: items.map(textOf).join(" ") }]),
        ...sections.map((section) => ({ name: textOf(section.firstElementChild), text: textOf(section) })),
      ];

      return {
        summary: Object.fromEntries(
          lines.flatMap((line) => {
            const found = items
              .map((item) => item.querySelector<HTMLElement>(`[data-testid="${prefix}-${line}"]`))
              .find((element) => element !== null);

            return found === undefined ? [] : [[line, found.dataset.word ?? textOf(found)]];
          }),
        ),
        sections: read.map(({ name }) => name),
        // The first of a name wins.
        texts: Object.fromEntries([...read].reverse().map(({ name, text }) => [name, text])),
      };
    },
    { prefix: PROVIDER_DRAWER, parts: [...SECTION_PARTS], lines: [...SUMMARY_LINES] },
  );
}

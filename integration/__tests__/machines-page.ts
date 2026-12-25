/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the Machines and of the details of a Machine (SPEC-0008), shared by the session of the
// Machines, the restricted session and the walk of the pass: they open the page by its address, find a row by a search
// of its name once the search of the host applies, read the rows that the virtual list of the host draws by scrolling
// it, and read the sections of the details by their test ids, each control that opens something told by what it opens.
// A cell of the page is found by what it holds, its test id, never by the class of its column, which the CSS module of
// the page names (AGENTS.md, "Workflows"). They wait on content, never on a time, and change nothing. Its name does not
// match `*.tests.ts`, so Vitest does not collect it as a session.

import { extensionPageAddress, navigateCluster } from "./extension-helpers";
import { writeSearch } from "./list-search";
import { rendered, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

const viewTimeout = { timeout: 60 * 1000 };

// The id of the page of the Machines, which its registration gives (SPEC-0008, P2).
export const MACHINES_PAGE = "machines";

// The titles of the columns of the list, in their order (SPEC-0008, "The list").
export const MACHINE_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Role",
  "Node",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

// The sections of the details of a Machine that are the Machine's, in their order, each by the end of its test id:
// the Status, which a node of the tree and a Machine share (`capi-details-section-status`), the sections of
// `machine-details.tsx` (`capi-machine-section-<name>`) and the conditions (`capi-details-section-conditions`). The
// metadata, which the details of the page alone show, are not among them (SPEC-0008, P1).
export const MACHINE_SECTIONS: readonly string[] = [
  "status",
  "place",
  "node",
  "versions",
  "certificates",
  "deletion",
  "bootstrap",
  "infrastructure",
  "gates",
  "taints",
  "conditions",
];

// The test id of a section of the details, by its name in `MACHINE_SECTIONS`.
export function sectionTestId(section: string): string {
  return section === "status" || section === "conditions"
    ? `capi-details-section-${section}`
    : `capi-machine-section-${section}`;
}

// The drawer of the details of a Machine over the page of the Machines (SPEC-0008, "The details"), titled
// "Machine: <name>".
export const MACHINE_DRAWER = "capi-machine-details";

// The search of the layout of the host, in its header, by the placeholder that the layout gives it.
const SEARCH = 'input[placeholder^="Search"]';

/** A row of the list as the session reads it from the cells of the page. */
export interface ReadMachineRow {
  readonly name: string;
  readonly namespace: string;
  readonly cluster: string;
  readonly clusterIsLink: boolean;
  readonly role: string;
  // The name of the Node, or N/A, without the mark Gone.
  readonly node: string;
  readonly nodeGone: boolean;
  // The versions of the cell, without its mark.
  readonly version: string;
  readonly versionMark: string | undefined;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or N/A for a Machine that has no health.
  readonly health: string;
  readonly tone: string;
  readonly stale: boolean;
  readonly status: string;
}

// The parameters of the address of the page (SPEC-0008, P2; SPEC-0004, P6), each `<namespace>/<name>`.
export interface MachinesParams {
  readonly cluster?: string;
  readonly details?: string;
}

// The address of the page of the Machines with its parameters.
export function machinesAddress(params: MachinesParams = {}): string {
  const query = new URLSearchParams();

  if (params.cluster !== undefined) query.set("cluster", params.cluster);
  if (params.details !== undefined) query.set("details", params.details);

  const search = query.toString();

  return `${extensionPageAddress(MACHINES_PAGE)}${search === "" ? "" : `?${search}`}`;
}

/**
 * Opens the page of the Machines by its address, with its parameters, and waits until its list shows its head: the
 * rows come with the reads of the page, which a reader waits for by what it reads. What a caller gives as `navigated`
 * runs once the frame has the address and before the wait of the head, while the page mounts: the planted run of the
 * session of the Machines sends there a request that a read of the mount would send.
 */
export async function openMachinesPage(
  frame: Frame,
  params: MachinesParams = {},
  options: { readonly navigated?: () => Promise<void> } = {},
): Promise<Locator> {
  await navigateCluster(frame, machinesAddress(params));
  await options.navigated?.();

  const page = frame.getByTestId("capi-machines-page");

  await page
    .locator(".TableHead")
    .waitFor(viewTimeout)
    .catch((error: unknown) => {
      throw new Error(
        `The page of the Machines at ${machinesAddress(params)} showed no head of its list: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  return page;
}

// The rows of the list that hold the name of a Machine, in the order in which the list draws them, by a selector of CSS
// with `:has`: an inner locator of Playwright that starts from the page, an ancestor of the rows, finds nothing inside
// a row, and one of the main page belongs to another frame than the frame of the cluster.
function rowsOf(page: Locator): Locator {
  return page.locator('.TableRow:has([data-testid="capi-machine-name"])');
}

// The row of a Machine, by the end of the address that its name carries, `<namespace>/<name>`.
function rowNamed(page: Locator, name: string): Locator {
  return page.locator(`.TableRow:has([data-capi-machine$="/${name}"])`);
}

// Each row that the list draws now, read in the frame from its cells by their test ids.
function drawnRows(page: Locator): Promise<ReadMachineRow[]> {
  return rowsOf(page).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (testId: string) => row.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
      // The text of a cell without the marks that it holds before its note.
      const without = (cell: HTMLElement | null, markTestId: string) => {
        if (cell === null) return "";

        const copy = cell.cloneNode(true) as HTMLElement;

        for (const mark of copy.querySelectorAll(`[data-testid="${markTestId}"]`)) mark.remove();
        return (copy.textContent ?? "").trim();
      };
      const address = row.querySelector<HTMLElement>("[data-capi-machine]")?.dataset.capiMachine ?? "";
      const health = one("capi-machine-health");
      const versionMark = one("capi-machine-version-mark");

      return {
        name: (one("capi-machine-name")?.textContent ?? "").trim(),
        namespace: address.includes("/") ? address.slice(0, address.indexOf("/")) : "",
        cluster: (one("capi-machine-cluster")?.textContent ?? "").trim(),
        clusterIsLink: one("capi-machine-cluster-link") !== null,
        role: (one("capi-machine-role")?.textContent ?? "").trim(),
        node: without(one("capi-machine-node"), "capi-machine-node-gone"),
        nodeGone: one("capi-machine-node-gone") !== null,
        version: without(one("capi-machine-version"), "capi-machine-version-mark"),
        versionMark: versionMark?.dataset.word ?? undefined,
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-machine-activity"]')].map((mark) => ({
          word: mark.dataset.word ?? "",
          state: mark.dataset.state ?? "",
          tone: mark.dataset.tone ?? "",
        })),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        tone: health?.dataset.tone ?? "",
        stale: one("capi-machine-stale") !== null,
        status: (one("capi-machine-status")?.textContent ?? "").trim(),
      };
    }),
  );
}

/** The element of the virtual list of the layout that scrolls, on the page of a list of the extension. */
export function scrollerOf(page: Locator): Locator {
  return page.locator(".VirtualList .list, .VirtualList > div").first();
}

/**
 * Every row of the list, in its order, read by scrolling the virtual list of the host from its top to its end, once
 * the marks of every drawn row show no spinner: a row comes in the order in which the list first draws it. The list is
 * scrolled back to its top at the end.
 */
export async function machineRows(page: Locator): Promise<ReadMachineRow[]> {
  await rowsOf(page)
    .first()
    .waitFor(viewTimeout)
    .catch((error: unknown) => {
      throw new Error(
        `The page of the Machines drew no row: ${error instanceof Error ? error.message : String(error)}`,
      );
    });

  const scroller = scrollerOf(page);
  const seen = new Map<string, ReadMachineRow>();
  const keep = (rows: readonly ReadMachineRow[]) => {
    for (const row of rows) {
      const key = `${row.namespace}/${row.name}`;

      if (!seen.has(key)) seen.set(key, row);
    }
  };

  // A list that the host does not draw in a virtual list holds every row at once.
  if ((await scroller.count()) === 0) {
    await until(
      "the rows of the page of the Machines to show their marks with no spinner",
      async () => (await rowsOf(page).locator(".Spinner").count()) === 0,
    );
    keep(await drawnRows(page));
    return [...seen.values()];
  }
  await scroller.evaluate((element) => {
    element.scrollTop = 0;
  });
  for (;;) {
    await rendered(scroller);
    await until(
      "the rows of the page of the Machines to show their marks with no spinner",
      async () => (await rowsOf(page).locator(".Spinner").count()) === 0,
    );
    keep(await drawnRows(page));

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
 * The row of a Machine, found by a search of its name once the list shows only the rows that the search keeps and the
 * marks of the row no longer show the spinner. The search of the host filters the list 250 ms after its input changes
 * (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:41): until then the row is where the whole
 * list has it, and a hover or a click there lands on nothing once the row moves to the top.
 */
export async function machineRow(page: Locator, name: string): Promise<Locator> {
  await writeSearch(page.locator(SEARCH), name);
  await until(`the search of the page of the Machines to keep the rows of ${name} alone`, async () => {
    const names = await page.getByTestId("capi-machine-name").allTextContents();

    return names.length > 0 && names.every((listed) => listed.includes(name));
  });

  const row = rowNamed(page, name);

  await until(
    `the row of ${name} to show its marks with no spinner`,
    async () =>
      (await row.getByTestId("capi-machine-activities").count()) > 0 && (await row.locator(".Spinner").count()) === 0,
  );
  return row;
}

/** The row of a Machine as the session reads it, found by `machineRow`. */
export async function readMachineRow(page: Locator, name: string): Promise<ReadMachineRow> {
  await machineRow(page, name);

  const rows = (await drawnRows(page)).filter((each) => each.name === name);

  if (rows.length !== 1) {
    throw new Error(`The search of ${name} kept ${rows.length} rows of that name, not one`);
  }
  return rows[0];
}

/** The drawer of the details of a Machine over the page of the Machines. */
export function machineDrawer(frame: Frame): Locator {
  return frame.getByTestId(MACHINE_DRAWER);
}

/**
 * Waits until the drawer of the details shows the Machine of a name, by its title, and the view of the Machine with
 * its Status section, and gives the view.
 */
export async function machineDetailsOf(frame: Frame, name: string): Promise<Locator> {
  const drawer = machineDrawer(frame);

  await until(`the details of the Machine ${name}, titled "Machine: ${name}"`, async () => {
    return (await titleOf(drawer)) === `Machine: ${name}`;
  });

  const view = drawer.getByTestId("capi-machine-details-view");

  await view
    .getByTestId("capi-details-section-status")
    .waitFor(viewTimeout)
    .catch((error: unknown) => {
      throw new Error(
        `The details of the Machine ${name} showed no Status section: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
  return view;
}

/**
 * The text of each section of the details that a view shows, by its name in `MACHINE_SECTIONS`, with every control
 * that opens something told by what it opens: a button of the extension as `[<words>](<data-capi-opens>)`, and a link
 * as `[<words>](link)`. The text is the text that the view renders, its hidden parts left out, the lines joined by a
 * space.
 */
export async function readSections(view: Locator): Promise<Record<string, string>> {
  const ids = MACHINE_SECTIONS.map((section) => [section, sectionTestId(section)] as const);

  return view.evaluate((element, sections) => {
    const read: Record<string, string> = {};

    for (const [section, testId] of sections) {
      const found = element.querySelector<HTMLElement>(`[data-testid="${testId}"]`);

      if (found === null) continue;

      const copy = found.cloneNode(true) as HTMLElement;

      for (const hidden of copy.querySelectorAll<HTMLElement>("[hidden]")) hidden.remove();
      for (const control of copy.querySelectorAll<HTMLElement>("[data-capi-opens], a[href]")) {
        const opens = control.dataset.capiOpens ?? "link";

        control.textContent = `[${(control.textContent ?? "").trim()}](${opens})`;
      }
      read[section] = (copy.textContent ?? "").replace(/\s+/g, " ").trim();
    }
    return read;
  }, ids);
}

/** A stage of the Deletion section, by its id, its state and its whole text. */
export interface ReadStage {
  readonly id: string;
  readonly state: string;
  readonly text: string;
}

/** The stages of the Deletion section of a view, in their order. */
export async function readStages(view: Locator): Promise<ReadStage[]> {
  return view.getByTestId("capi-machine-stage").evaluateAll((stages) =>
    stages.map((stage) => {
      const state = stage.querySelector<HTMLElement>('[data-testid="capi-machine-stage-state"]');

      return {
        id: state?.dataset.stage ?? "",
        state: state?.dataset.state ?? "",
        text: (stage.textContent ?? "").replace(/\s+/g, " ").trim(),
      };
    }),
  );
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the Machines and of the details of a Machine (SPEC-0008), shared by the session of the
// Machines, the restricted session and the walk of the pass: what `list-page.ts` shares, which opens the page by its
// address, finds a row by a search of its name once the search of the host applies, reads the rows that the virtual list
// of the host draws by scrolling it, and reads the sections of the details by their test ids, each control that opens
// something told by what it opens, with the cells, the sections and the stages of a Machine.
// A cell of the page is found by what it holds, its test id, never by the class of its column, which the CSS module of
// the page names (TESTING.md, "How a session finds a cell"). They wait on content, never on a time, and change nothing.
// Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { drawerDetailsOf, everyRow, openListPage, rowBySearch, rowsOfList, sectionTexts } from "./list-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";

export { scrollerOf } from "./list-page";

// The id of the page of the Machines, which its registration gives (SPEC-0008, P2).
export const MACHINES_PAGE = "machines";

// The list of the Machines, for the readers of `list-page.ts`.
export const MACHINE_LIST: ListKind = {
  kind: "Machine",
  plural: "Machines",
  pageTestId: "capi-machines",
  cellTestId: "capi-machine",
  nameAttribute: "data-capi-machine",
};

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

// The parameters of the address of the page (SPEC-0008, P2; SPEC-0004, P6), each `<namespace>/<name>`, but `owner`, the
// object whose Machines alone the page lists, `<group>/<kind>/<namespace>/<name>` (SPEC-0009, P10; SPEC-0010, P3). The
// MachineHealthCheck and the MachineDrainRule of the two filters of SPEC-0013, P8 are `<namespace>/<name>` too.
export interface MachinesParams {
  readonly cluster?: string;
  readonly owner?: string;
  readonly healthCheck?: string;
  readonly drainRule?: string;
  readonly details?: string;
}

// The address of the page of the Machines with its parameters.
export function machinesAddress(params: MachinesParams = {}): string {
  const query = new URLSearchParams();

  if (params.cluster !== undefined) query.set("cluster", params.cluster);
  if (params.owner !== undefined) query.set("owner", params.owner);
  if (params.healthCheck !== undefined) query.set("health-check", params.healthCheck);
  if (params.drainRule !== undefined) query.set("drain-rule", params.drainRule);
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
  return openListPage(frame, MACHINE_LIST, machinesAddress(params), options);
}

// Each row that the list draws now, read in the frame from its cells by their test ids.
function drawnRows(page: Locator): Promise<ReadMachineRow[]> {
  return rowsOfList(page, MACHINE_LIST).evaluateAll((rows) =>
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

/** Every row of the list, in its order, read by scrolling the virtual list of the host from its top to its end. */
export async function machineRows(page: Locator): Promise<ReadMachineRow[]> {
  return everyRow(page, MACHINE_LIST, drawnRows);
}

/** The row of a Machine, found by a search of its name once the search applies and its marks show no spinner. */
export async function machineRow(page: Locator, name: string): Promise<Locator> {
  return rowBySearch(page, MACHINE_LIST, name);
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
  return drawerDetailsOf(frame, MACHINE_LIST, name);
}

/**
 * The text of each section of the details that a view shows, by its name in `MACHINE_SECTIONS`, with every control
 * that opens something told by what it opens: a button of the extension as `[<words>](<data-capi-opens>)`, and a link
 * as `[<words>](link)`. The text is the text that the view renders, its hidden parts left out, the lines joined by a
 * space.
 */
export async function readSections(view: Locator): Promise<Record<string, string>> {
  return sectionTexts(
    view,
    MACHINE_SECTIONS.map((section) => [section, sectionTestId(section)] as const),
  );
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

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the MachinePools and of the details of a MachinePool (SPEC-0010), shared by the session of
// the MachinePools, the restricted session, the session of the real tier and the walk of the pass: what `list-page.ts`
// shares, with the cells and the sections of a pool. A cell of the page is found by its test id, never by the class of
// its column (TESTING.md, "How a session finds a cell"). Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { drawerDetailsOf, everyRow, openListPage, rowBySearch, rowsOfList, sectionTexts } from "./list-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";
import type { ExpectedPoolDetails } from "./machine-pool-expectations";

/** The id of the page of the MachinePools, which its registration gives (SPEC-0010, "The page and its sidebar entry"). */
export const MACHINE_POOLS_PAGE = "machine-pools";

/** The list of the MachinePools, for the readers of `list-page.ts`. */
export const MACHINE_POOL_LIST: ListKind = {
  kind: "MachinePool",
  plural: "MachinePools",
  pageTestId: "capi-machine-pools",
  cellTestId: "capi-machine-pool",
  nameAttribute: "data-capi-machine-pool",
};

/** The titles of the columns of the list, in their order (SPEC-0010, "The list"). */
export const MACHINE_POOL_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Replicas",
  "Nodes",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/**
 * The sections of the details of a MachinePool that are the pool's, in their order, each by the end of its test id: the
 * drawer has the metadata of the host before them and the section Events after them (SPEC-0017, P1), which the panel in
 * the details of the host has not (P7) and no reader of the pools takes.
 */
export const MACHINE_POOL_SECTIONS: readonly string[] = [
  "status",
  "place",
  "replicas",
  "nodes",
  "machines",
  "versions",
  "bootstrap",
  "infrastructure",
  "template",
  "provider-ids",
  "conditions",
];

/** The test id of a section of the details, by its name in `MACHINE_POOL_SECTIONS`. */
export function poolSectionTestId(section: string): string {
  return section === "status" || section === "conditions"
    ? `capi-details-section-${section}`
    : `capi-machine-pool-section-${section}`;
}

/** The drawer of the details of a MachinePool over its page, titled "MachinePool: <name>". */
export const MACHINE_POOL_DRAWER = "capi-machine-pool-details";

/** A row of the list as the sessions read it from the cells of the page. */
export interface ReadMachinePoolRow {
  readonly name: string;
  readonly namespace: string;
  readonly cluster: string;
  readonly clusterIsLink: boolean;
  // The text of the Replicas cell, the available of the desired, of the Nodes cell and of the Version cell (P5): the word
  // of the counters is in the Status and in the tooltip of the Replicas (P4).
  readonly replicas: string;
  readonly nodes: string;
  readonly version: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or N/A for a pool that is deleting (P17).
  readonly health: string;
  readonly tone: string;
  readonly stale: boolean;
  readonly status: string;
}

/** The parameters of the address of the page, each `<namespace>/<name>`. */
export interface MachinePoolsParams {
  readonly cluster?: string;
  readonly details?: string;
}

/** The address of the page of the MachinePools with its parameters. */
export function machinePoolsAddress(params: MachinePoolsParams = {}): string {
  const query = new URLSearchParams();

  if (params.cluster !== undefined) query.set("cluster", params.cluster);
  if (params.details !== undefined) query.set("details", params.details);

  const search = query.toString();

  return `${extensionPageAddress(MACHINE_POOLS_PAGE)}${search === "" ? "" : `?${search}`}`;
}

/** Opens the page of the MachinePools by its address and waits until its list shows its head. */
export async function openMachinePoolsPage(
  frame: Frame,
  params: MachinePoolsParams = {},
  options: { readonly navigated?: () => Promise<void> } = {},
): Promise<Locator> {
  return openListPage(frame, MACHINE_POOL_LIST, machinePoolsAddress(params), options);
}

// Each row that the list draws now, read in the frame from its cells by their test ids.
function drawnRows(page: Locator): Promise<ReadMachinePoolRow[]> {
  return rowsOfList(page, MACHINE_POOL_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (testId: string) => row.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
      const text = (testId: string) => (one(testId)?.textContent ?? "").trim();
      const address = row.querySelector<HTMLElement>("[data-capi-machine-pool]")?.dataset.capiMachinePool ?? "";
      const health = one("capi-machine-pool-health");

      return {
        name: text("capi-machine-pool-name"),
        namespace: address.includes("/") ? address.slice(0, address.indexOf("/")) : "",
        cluster: text("capi-machine-pool-cluster"),
        clusterIsLink: one("capi-machine-pool-cluster-link") !== null,
        replicas: text("capi-machine-pool-replicas"),
        nodes: text("capi-machine-pool-nodes"),
        version: text("capi-machine-pool-version"),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-machine-pool-activity"]')].map(
          (mark) => ({
            word: mark.dataset.word ?? "",
            state: mark.dataset.state ?? "",
            tone: mark.dataset.tone ?? "",
          }),
        ),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        tone: health?.dataset.tone ?? "",
        stale: one("capi-machine-pool-stale") !== null,
        status: text("capi-machine-pool-status"),
      };
    }),
  );
}

/** Every row of the list, in its order, read by scrolling the virtual list of the host. */
export async function machinePoolRows(page: Locator): Promise<ReadMachinePoolRow[]> {
  return everyRow(page, MACHINE_POOL_LIST, drawnRows);
}

/** The row of a MachinePool, found by a search of its name. */
export async function machinePoolRow(page: Locator, name: string): Promise<Locator> {
  return rowBySearch(page, MACHINE_POOL_LIST, name);
}

/** The row of a MachinePool as the sessions read it, found by `machinePoolRow`. */
export async function readMachinePoolRow(page: Locator, name: string): Promise<ReadMachinePoolRow> {
  await machinePoolRow(page, name);

  const rows = (await drawnRows(page)).filter((each) => each.name === name);

  if (rows.length !== 1) {
    throw new Error(`The search of ${name} kept ${rows.length} rows of that name, not one`);
  }
  return rows[0];
}

/** The drawer of the details of a MachinePool over its page. */
export function machinePoolDrawer(frame: Frame): Locator {
  return frame.getByTestId(MACHINE_POOL_DRAWER);
}

/** Waits until the drawer shows the MachinePool of a name, with its Status section, and gives its view. */
export async function machinePoolDetailsOf(frame: Frame, name: string): Promise<Locator> {
  return drawerDetailsOf(frame, MACHINE_POOL_LIST, name);
}

/** The mark of the KubeadmConfig of a pool, which the tree alone shows, since no other view reads one (SPEC-0010, P11). */
export const BOOTSTRAP_HEALTH = "capi-machine-pool-bootstrap-health";

/**
 * The text of each section of the details of a MachinePool that a view shows, by its name in `MACHINE_POOL_SECTIONS`,
 * without the rows of the test ids of `leftOut`.
 */
export async function readPoolSections(view: Locator, leftOut?: readonly string[]): Promise<Record<string, string>> {
  return sectionTexts(
    view,
    MACHINE_POOL_SECTIONS.map((section) => [section, poolSectionTestId(section)] as const),
    leftOut,
  );
}

/**
 * The words of the details of a MachinePool that a view shows, by the parts of `ExpectedPoolDetails`, and what the row of
 * its ready Nodes lacks of its label "deprecated" (SPEC-0010, P16), read in one evaluation from the elements that hold
 * them.
 */
export async function readPoolDetails(
  view: Locator,
): Promise<{ readonly details: ExpectedPoolDetails; readonly readyNodesLabelled: boolean | undefined }> {
  return view.evaluate((element) => {
    const one = (testId: string) => element.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
    const all = (root: ParentNode, selector: string) => [...root.querySelectorAll<HTMLElement>(selector)];
    const words = (found: Element | null | undefined) => (found?.textContent ?? "").replace(/\s+/g, " ").trim();
    const value = (testId: string) => one(testId)?.querySelector<HTMLElement>(":scope > .value");
    // The words written straight in an element, without those of the elements inside it.
    const own = (found: Element | null | undefined) =>
      [...(found?.childNodes ?? [])]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? "")
        .join("")
        .replace(/\s+/g, " ")
        .trim();
    // The lines of a message, each without the lines nested under it.
    const lines = (root: ParentNode) =>
      all(root, "li").map((line) => {
        const copy = line.cloneNode(true) as HTMLElement;

        for (const nested of copy.querySelectorAll("ul")) nested.remove();
        return words(copy);
      });
    const bounds = one("capi-machine-pool-autoscaler-bounds");
    const readyNodes = one("capi-machine-pool-ready-nodes-value");
    const bootstrap = one("capi-machine-pool-bootstrap-reference");
    const mark = one("capi-machine-pool-infrastructure-mark");

    return {
      details: {
        counters: ["desired", "current", "ready", "available", "up-to-date"].map((counter) =>
          words(one(`capi-machine-pool-counter-${counter}-value`)),
        ),
        setBy: all(element, '[data-testid="capi-machine-pool-set-by"]').map(words).join(", "),
        ...(bounds === null ? {} : { bounds: words(bounds) }),
        ...(readyNodes === null ? {} : { readyNodes: words(readyNodes) }),
        asItWas: one("capi-machine-pool-as-it-was") !== null,
        nodes: words(value("capi-machine-pool-node-count")),
        machines: words(one("capi-machine-pool-machine-counts") ?? one("capi-machine-pool-no-machines")),
        reported: [...(value("capi-machine-pool-version-reported")?.children ?? [])]
          .map(words)
          .filter((version) => version !== "N/A"),
        topology: words(value("capi-machine-pool-place-topology")),
        ...(bootstrap === null || bootstrap.querySelector("a, button") !== null
          ? {}
          : { noBootstrap: words(bootstrap) }),
        infrastructure: mark?.dataset.word ?? words(mark),
        infrastructureIssues: all(element, '[data-testid="capi-machine-pool-infrastructure-issue"]').flatMap(
          (issue) => [own(issue), ...lines(issue)],
        ),
        deprecatedConditions: all(element, '[data-testid^="capi-details-deprecated-"]').flatMap((row) => [
          `${words(row.querySelector(":scope > .name"))}: ${own(row.querySelector(":scope > .value"))}`,
          ...lines(row),
        ]),
      },
      readyNodesLabelled:
        readyNodes === null
          ? undefined
          : words(value("capi-machine-pool-ready-nodes")) === `${words(readyNodes)}deprecated`,
    };
  });
}

/** What the Status section of the details of a MachinePool says of its state, beside its conditions. */
export interface ReadPoolStatus {
  // The word of the row Health, or N/A for a pool that is deleting (SPEC-0010, P17).
  readonly condition: string;
  readonly restsOn: string;
  readonly activities: readonly string[];
  // Each note of the model, in the order in which the section shows them.
  readonly notes: readonly string[];
}

/** The Status section of the details of a MachinePool that a view shows. */
export async function readPoolStatus(view: Locator): Promise<ReadPoolStatus> {
  return view.getByTestId(poolSectionTestId("status")).evaluate((section) => {
    const one = (testId: string) => section.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
    const words = (found: Element | null | undefined) => (found?.textContent ?? "").replace(/\s+/g, " ").trim();
    const health = one("capi-details-health");

    return {
      condition: health?.dataset.word ?? words(health),
      restsOn: words(one("capi-details-rests-on")?.querySelector(":scope > .value")),
      activities: [...section.querySelectorAll<HTMLElement>('[data-testid="capi-details-activity"]')].map(
        (mark) => mark.dataset.word ?? "",
      ),
      notes: [...section.querySelectorAll('[data-testid="capi-details-notes"] > .value > p')].map(words),
    };
  });
}

/** The names that a list of the details draws, its Node names or its provider IDs, in its order (SPEC-0010, P8). */
export async function drawnNames(view: Locator, list: "node-names" | "provider-ids"): Promise<string[]> {
  return view
    .getByTestId(`capi-machine-pool-${list}-entry`)
    .evaluateAll((entries) => entries.map((entry) => (entry.querySelector("span")?.textContent ?? "").trim()));
}

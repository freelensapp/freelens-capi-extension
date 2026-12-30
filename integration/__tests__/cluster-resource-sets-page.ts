/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the ClusterResourceSets and of the details of a ClusterResourceSet (SPEC-0014), shared by
// their session and by the restricted session: what `list-page.ts` shares, with the cells of a set. A cell of the page is
// found by its test id, never by the class of its column (TESTING.md, "How a session finds a cell"). Its name does not
// match `*.tests.ts`, so Vitest does not collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { drawerDetailsOf, everyRow, openListPage, rowsOfList } from "./list-page";
import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";

/** The id of the page of the ClusterResourceSets, which its registration gives (SPEC-0014, P1). */
export const CLUSTER_RESOURCE_SETS_PAGE = "cluster-resource-sets";

/** The drawer of the details of a ClusterResourceSet over its page, titled "ClusterResourceSet: <name>". */
export const CLUSTER_RESOURCE_SET_DRAWER = "capi-cluster-resource-set-details";

/** The chip of the filter by a Cluster in the header of the page (P3). */
export const CLUSTER_RESOURCE_SETS_CHIP = "capi-cluster-resource-sets-cluster-chip";

/** The list of the ClusterResourceSets, for the readers of `list-page.ts`. */
export const CLUSTER_RESOURCE_SET_LIST: ListKind = {
  kind: "ClusterResourceSet",
  plural: "ClusterResourceSets",
  pageTestId: "capi-cluster-resource-sets",
  cellTestId: "capi-cluster-resource-set",
  nameAttribute: "data-capi-cluster-resource-set",
  drawerTestId: CLUSTER_RESOURCE_SET_DRAWER,
};

/** The titles of the columns of the list, in their order (SPEC-0014, P2). */
export const CLUSTER_RESOURCE_SET_COLUMNS = [
  "Name",
  "Namespace",
  "Clusters",
  "Resources",
  "Strategy",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/** A row of the list as the sessions read it from the cells of the page. */
export interface ReadClusterResourceSetRow {
  readonly name: string;
  readonly namespace: string;
  // `<complete> of <reached>`, "0", or N/A.
  readonly clusters: string;
  readonly resources: string;
  readonly strategy: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or N/A for a set that is deleting.
  readonly health: string;
  readonly stale: boolean;
  readonly status: string;
}

/** The parameters of the page: the Cluster of the chip and the set whose details are open, each `<namespace>/<name>`. */
export interface ClusterResourceSetsParams {
  readonly cluster?: string;
  readonly details?: string;
}

/** The address of the page of the ClusterResourceSets, with its parameters. */
export function clusterResourceSetsAddress(params: ClusterResourceSetsParams = {}): string {
  const query = new URLSearchParams();

  if (params.cluster !== undefined) query.set("cluster", params.cluster);
  if (params.details !== undefined) query.set("details", params.details);

  const search = query.toString();

  return `${extensionPageAddress(CLUSTER_RESOURCE_SETS_PAGE)}${search === "" ? "" : `?${search}`}`;
}

/** Opens the page of the ClusterResourceSets by its address and waits until its list shows its head. */
export async function openClusterResourceSetsPage(
  frame: Frame,
  params: ClusterResourceSetsParams = {},
): Promise<Locator> {
  return openListPage(frame, CLUSTER_RESOURCE_SET_LIST, clusterResourceSetsAddress(params));
}

// Each row that the list draws now, read in the frame from its cells by their test ids.
function drawnRows(page: Locator): Promise<ReadClusterResourceSetRow[]> {
  return rowsOfList(page, CLUSTER_RESOURCE_SET_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (column: string) =>
        row.querySelector<HTMLElement>(`[data-testid="capi-cluster-resource-set-${column}"]`);
      const text = (column: string) => (one(column)?.textContent ?? "").trim();
      const address =
        row.querySelector<HTMLElement>("[data-capi-cluster-resource-set]")?.dataset.capiClusterResourceSet ?? "";
      const health = one("health");

      return {
        name: text("name"),
        namespace: address.includes("/") ? address.slice(0, address.indexOf("/")) : "",
        clusters: text("clusters"),
        resources: text("resources"),
        strategy: text("strategy"),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-cluster-resource-set-activity"]')].map(
          (mark) => ({
            word: mark.dataset.word ?? "",
            state: mark.dataset.state ?? "",
            tone: mark.dataset.tone ?? "",
          }),
        ),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        stale: one("stale") !== null,
        status: text("status"),
      };
    }),
  );
}

/** Every row of the list, in its order, read by scrolling the virtual list of the host. */
export async function clusterResourceSetRows(page: Locator): Promise<ReadClusterResourceSetRow[]> {
  return everyRow(page, CLUSTER_RESOURCE_SET_LIST, drawnRows);
}

/** The addresses of the sets that the list draws, each `<namespace>/<name>`, in the order of the list. */
export async function clusterResourceSetAddresses(page: Locator): Promise<string[]> {
  return page
    .locator("[data-capi-cluster-resource-set]")
    .evaluateAll((names) => names.map((name) => name.getAttribute("data-capi-cluster-resource-set") ?? ""));
}

/** The cell of a column of the row of a set, by the address that its name carries. */
export function clusterResourceSetCell(page: Locator, address: string, column: string): Locator {
  return page
    .locator(`.TableRow:has([data-capi-cluster-resource-set="${address}"])`)
    .getByTestId(`capi-cluster-resource-set-${column}`);
}

/** The drawer of the details of a ClusterResourceSet over its page. */
export function clusterResourceSetDrawer(frame: Frame): Locator {
  return frame.getByTestId(CLUSTER_RESOURCE_SET_DRAWER);
}

/** The details of a ClusterResourceSet as the session reads them. */
export interface ReadClusterResourceSetDetails {
  // The names of the sections, in their order, each as many times as the drawer holds it.
  readonly sections: readonly string[];
  // The text of each section by its name, the first of a name.
  readonly texts: Readonly<Record<string, string>>;
}

/**
 * The details of a ClusterResourceSet, once the drawer shows it with its Status section and no spinner: every section of
 * the view in its order, by its test id, `capi-details-section-<name>`, one that the session does not expect too.
 */
export async function readClusterResourceSetDetails(
  frame: Frame,
  name: string,
): Promise<ReadClusterResourceSetDetails> {
  return readSetSections(
    await drawerDetailsOf(frame, CLUSTER_RESOURCE_SET_LIST, name),
    `the details of the ClusterResourceSet ${name}`,
  );
}

/** The same from a view of a set that stands anywhere, its drawer, its panel or its node, once it shows no spinner. */
export async function readSetSections(view: Locator, what: string): Promise<ReadClusterResourceSetDetails> {
  await settledSet(view, what);

  const read = await view.locator('[data-testid^="capi-details-section-"]').evaluateAll((sections) =>
    sections.map((section) => ({
      name: (section.getAttribute("data-testid") ?? "").slice("capi-details-section-".length),
      text: (section.textContent ?? "").replace(/\s+/g, " ").trim(),
    })),
  );

  return {
    sections: read.map((section) => section.name),
    texts: Object.fromEntries([...read].reverse().map((section) => [section.name, section.text])),
  };
}

// Waits until a view of a set shows its table of the Clusters, or the words in its place, and no spinner.
async function settledSet(view: Locator, what: string): Promise<void> {
  await until(
    `${what} to show the Clusters, with no spinner`,
    async () =>
      (await view.getByTestId("capi-details-section-clusters").count()) === 1 &&
      (await view.locator(".Spinner").count()) === 0,
  );
}

/** A row of the table of the Clusters of a set, with the lines of its resources under it (P5). */
export interface ReadSetCluster {
  readonly name: string;
  readonly reached: string;
  readonly applied: string;
  readonly lastTry: string;
  // What each of its buttons says that it opens.
  readonly opens: readonly string[];
  readonly lines: readonly { readonly resource: string; readonly text: string }[];
}

/** What the sections Status, Selection, Clusters and Resources of a view of a set show; null for what is not there. */
export interface ReadSetTables {
  readonly issues: string | null;
  readonly lastFailure: string | null;
  readonly selector: string | null;
  readonly strategy: string | null;
  readonly clusters: readonly ReadSetCluster[];
  readonly none: string | null;
  readonly notSelected: string | null;
  readonly folded: string | null;
  readonly inTree: string | null;
  readonly unread: string | null;
  readonly resources: readonly { readonly resource: string; readonly text: string }[];
}

/**
 * The tables of a view of a set, from its element. The sessions run it in the frame, through `readSetTables`, which hands
 * it to the page as its text: it reads nothing but its argument. Its unit test reads the sections that it renders with it.
 */
export function setTablesIn(element: Element): ReadSetTables {
  const textOf = (found: Element) => (found.textContent ?? "").replace(/\s+/g, " ").trim();
  // The text of an element, of a row of the drawer its value alone, without its name beside it.
  const one = (testId: string, inside: Element = element) => {
    const found = inside.querySelector(`[data-testid="${testId}"]`);

    return found === null ? null : textOf(found.querySelector(":scope > .value") ?? found);
  };
  const ofSet = (name: string) => one(`capi-cluster-resource-set-${name}`);
  // The rows of the Clusters and the lines of the resources in the order of the document, each line of the last row of a
  // Cluster before it.
  const marks = [...element.querySelectorAll<HTMLElement>("[data-capi-set-cluster], [data-capi-set-resource]")];
  const clusters: { name: string; row: Element; lines: { resource: string; text: string }[] }[] = [];

  for (const mark of marks) {
    const { capiSetCluster, capiSetResource } = mark.dataset;

    if (capiSetCluster !== undefined) {
      clusters.push({ name: capiSetCluster, row: mark.closest(".TableRow") ?? mark, lines: [] });
    }
    if (capiSetResource !== undefined) {
      clusters.at(-1)?.lines.push({ resource: capiSetResource, text: textOf(mark) });
    }
  }
  return {
    issues: one("capi-details-issues-counted"),
    lastFailure: one("capi-details-last-failure"),
    selector: ofSet("selector"),
    strategy: ofSet("strategy"),
    clusters: clusters.map(({ name, row, lines }) => ({
      name,
      reached: one("capi-set-cluster-reached", row) ?? "",
      applied: one("capi-set-cluster-applied", row) ?? "",
      lastTry: one("capi-set-cluster-last-try", row) ?? "",
      opens: [...row.querySelectorAll<HTMLElement>("[data-capi-opens]")].map((door) => door.dataset.capiOpens ?? ""),
      lines,
    })),
    none: ofSet("none"),
    notSelected: ofSet("not-selected"),
    folded: ofSet("complete"),
    inTree: ofSet("in-tree"),
    unread:
      [...element.querySelectorAll('[data-testid="capi-cluster-resource-set-unread"]')].map(textOf).join(" ") || null,
    resources: [...element.querySelectorAll<HTMLElement>("[data-capi-set-names]")].map((resource) => ({
      resource: resource.dataset.capiSetNames ?? "",
      text: textOf(resource),
    })),
  };
}

/** The tables of a view of a set, its drawer, its panel or its node in the tree, once it shows no spinner. */
export async function readSetTables(view: Locator, what: string): Promise<ReadSetTables> {
  await settledSet(view, what);
  return view.evaluate(setTablesIn);
}

/** The row of a Cluster in the table of a view of a set, by its name. */
export function setClusterRow(view: Locator, cluster: string): Locator {
  const mark = `[data-capi-set-cluster="${cluster}"]`;

  return view.locator(`.TableRow${mark}, .TableRow:has(${mark})`);
}

/** The line of a resource under the row of a Cluster, by the places of the two in the tables that were read. */
export function setResourceLine(view: Locator, tables: ReadSetTables, cluster: string, resource: string): Locator {
  const lines = tables.clusters.flatMap((row) => row.lines.map((line) => `${row.name} ${line.resource}`));

  return view.locator("[data-capi-set-resource]").nth(lines.indexOf(`${cluster} ${resource}`));
}

/** The section Add-ons of the details of a Cluster, and its door to the page of the ClusterResourceSets (P3). */
export const ADD_ONS_SECTION = "capi-details-section-add-ons";
export const ADD_ONS_DOOR = "capi-details-add-ons-cluster-resource-sets-link";

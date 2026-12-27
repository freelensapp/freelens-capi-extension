/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the ClusterResourceSets and of the details of a ClusterResourceSet (SPEC-0014), shared by
// their session and by the restricted session: what `list-page.ts` shares, with the cells of a set. A cell of the page is
// found by its test id, never by the class of its column (AGENTS.md, "Workflows"). Its name does not match `*.tests.ts`,
// so Vitest does not collect it as a session.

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
  const view = await drawerDetailsOf(frame, CLUSTER_RESOURCE_SET_LIST, name);

  await until(
    `the details of the ClusterResourceSet ${name} to show no spinner`,
    async () => (await view.locator(".Spinner").count()) === 0,
  );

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

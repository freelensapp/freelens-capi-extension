/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the pages of the MachineDeployments and of the MachineSets and of the details of both (SPEC-0009), shared
// by their session, the restricted session, the session of the real tier and the walk of the pass: what `list-page.ts`
// shares, with the cells and the sections of the two kinds. A cell of a page is found by its test id, never by the class of
// its column (TESTING.md, "How a session finds a cell"). Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { drawerDetailsOf, everyRow, openListPage, rowBySearch, rowsOfList, sectionTexts } from "./list-page";
import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";
import type { ExpectedRolloutSet } from "./machine-deployment-expectations";

/** The ids of the two pages, which their registrations give (SPEC-0009, "The pages and their sidebar entries"). */
export const MACHINE_DEPLOYMENTS_PAGE = "machine-deployments";
export const MACHINE_SETS_PAGE = "machine-sets";

/** The drawers of the details over the two pages, titled "<Kind>: <name>". */
export const MACHINE_DEPLOYMENT_DRAWER = "capi-machine-deployment-details";
export const MACHINE_SET_DRAWER = "capi-machine-set-details";

/** The list of the MachineDeployments, for the readers of `list-page.ts`. */
export const MACHINE_DEPLOYMENT_LIST: ListKind = {
  kind: "MachineDeployment",
  plural: "MachineDeployments",
  pageTestId: "capi-machine-deployments",
  cellTestId: "capi-machine-deployment",
  nameAttribute: "data-capi-machine-deployment",
};

/** The list of the MachineSets, for the readers of `list-page.ts`. */
export const MACHINE_SET_LIST: ListKind = {
  kind: "MachineSet",
  plural: "MachineSets",
  pageTestId: "capi-machine-sets",
  cellTestId: "capi-machine-set",
  nameAttribute: "data-capi-machine-set",
};

/** The row of a MachineSet in the table of the section Rollout, and what begins the test ids of its cells (P9). */
export const ROLLOUT_SET = "capi-machine-deployment-set";

/** The titles of the columns of the list of the MachineDeployments, in their order (SPEC-0009, "The lists"). */
export const MACHINE_DEPLOYMENT_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Replicas",
  "Up to date",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/** The titles of the columns of the list of the MachineSets, in their order (SPEC-0009, "The lists"). */
export const MACHINE_SET_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "MachineDeployment",
  "Revision",
  "Replicas",
  "Version",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/**
 * The sections of the details that are the object's, in their order, each by the end of its test id: the drawer has the
 * metadata of the host before them and the section Events after them, which the panel in the details of the host has not
 * (SPEC-0009, "The details"; P7; SPEC-0017, P7). A MachineSet has no Rollout.
 */
export const MACHINE_DEPLOYMENT_SECTIONS: readonly string[] = [
  "status",
  "place",
  "replicas",
  "versions",
  "rollout",
  "machines",
  "template",
  "remediation",
  "conditions",
];
export const MACHINE_SET_SECTIONS: readonly string[] = MACHINE_DEPLOYMENT_SECTIONS.filter(
  (section) => section !== "rollout",
);

/** The test id of a section of the details of a kind, by its name in the two lists of sections. */
export function replicaSectionTestId(list: ListKind, section: string): string {
  return section === "status" || section === "conditions"
    ? `capi-details-section-${section}`
    : `${list.cellTestId}-section-${section}`;
}

/** What the rows of the two lists share, as the sessions read it from the cells of a page. */
export interface ReadReplicaRow {
  readonly name: string;
  readonly namespace: string;
  readonly cluster: string;
  readonly clusterIsLink: boolean;
  readonly replicas: string;
  readonly version: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or N/A for an object that is deleting.
  readonly health: string;
  readonly tone: string;
  readonly stale: boolean;
  readonly status: string;
}

/** A row of the list of the MachineDeployments. */
export interface ReadMachineDeploymentRow extends ReadReplicaRow {
  readonly upToDate: string;
}

/** A row of the list of the MachineSets. */
export interface ReadMachineSetRow extends ReadReplicaRow {
  readonly machineDeployment: string;
  readonly machineDeploymentIsLink: boolean;
  readonly revision: string;
}

/** The parameters of the address of either page, each `<namespace>/<name>` (SPEC-0009, P5). */
export interface ReplicasPageParams {
  readonly cluster?: string;
  readonly details?: string;
}

/** The address of the page of a kind with its parameters. */
export function replicasAddress(list: ListKind, params: ReplicasPageParams = {}): string {
  const query = new URLSearchParams();

  if (params.cluster !== undefined) query.set("cluster", params.cluster);
  if (params.details !== undefined) query.set("details", params.details);

  const search = query.toString();
  const page = list === MACHINE_DEPLOYMENT_LIST ? MACHINE_DEPLOYMENTS_PAGE : MACHINE_SETS_PAGE;

  return `${extensionPageAddress(page)}${search === "" ? "" : `?${search}`}`;
}

/** Opens the page of the MachineDeployments by its address and waits until its list shows its head. */
export async function openMachineDeploymentsPage(
  frame: Frame,
  params: ReplicasPageParams = {},
  options: { readonly navigated?: () => Promise<void> } = {},
): Promise<Locator> {
  return openListPage(frame, MACHINE_DEPLOYMENT_LIST, replicasAddress(MACHINE_DEPLOYMENT_LIST, params), options);
}

/** Opens the page of the MachineSets by its address and waits until its list shows its head. */
export async function openMachineSetsPage(
  frame: Frame,
  params: ReplicasPageParams = {},
  options: { readonly navigated?: () => Promise<void> } = {},
): Promise<Locator> {
  return openListPage(frame, MACHINE_SET_LIST, replicasAddress(MACHINE_SET_LIST, params), options);
}

// A row as the list draws it, whichever of the two kinds it is of: the cells of the other kind are not there.
type DrawnReplicaRow = ReadMachineDeploymentRow & ReadMachineSetRow;

// Each row that a list draws now, read in the frame from its cells by their test ids, in one evaluation.
function drawnRows(page: Locator, list: ListKind): Promise<DrawnReplicaRow[]> {
  return rowsOfList(page, list).evaluateAll(
    (rows, { cell, attribute }) =>
      rows.map((row) => {
        const one = (end: string) => row.querySelector<HTMLElement>(`[data-testid="${cell}-${end}"]`);
        const text = (end: string) => (one(end)?.textContent ?? "").trim();
        const address = row.querySelector(`[${attribute}]`)?.getAttribute(attribute) ?? "";
        const health = one("health");

        return {
          name: text("name"),
          namespace: address.includes("/") ? address.slice(0, address.indexOf("/")) : "",
          cluster: text("cluster"),
          clusterIsLink: one("cluster-link") !== null,
          replicas: text("replicas"),
          version: text("version"),
          activities: [...row.querySelectorAll<HTMLElement>(`[data-testid="${cell}-activity"]`)].map((mark) => ({
            word: mark.dataset.word ?? "",
            state: mark.dataset.state ?? "",
            tone: mark.dataset.tone ?? "",
          })),
          health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
          tone: health?.dataset.tone ?? "",
          stale: one("stale") !== null,
          status: text("status"),
          upToDate: text("up-to-date"),
          machineDeployment: text("machine-deployment"),
          machineDeploymentIsLink: one("machine-deployment-link") !== null,
          revision: text("revision"),
        };
      }),
    { cell: list.cellTestId, attribute: list.nameAttribute },
  );
}

function deploymentRowOf(row: DrawnReplicaRow): ReadMachineDeploymentRow {
  const { machineDeployment: _owner, machineDeploymentIsLink: _link, revision: _revision, ...own } = row;

  return own;
}

function setRowOf({ upToDate: _upToDate, ...own }: DrawnReplicaRow): ReadMachineSetRow {
  return own;
}

/** Every row of the list of the MachineDeployments, in its order, read by scrolling the virtual list of the host. */
export async function machineDeploymentRows(page: Locator): Promise<ReadMachineDeploymentRow[]> {
  const rows = await everyRow(page, MACHINE_DEPLOYMENT_LIST, (drawn) => drawnRows(drawn, MACHINE_DEPLOYMENT_LIST));

  return rows.map(deploymentRowOf);
}

/** Every row of the list of the MachineSets, in its order, read by scrolling the virtual list of the host. */
export async function machineSetRows(page: Locator): Promise<ReadMachineSetRow[]> {
  const rows = await everyRow(page, MACHINE_SET_LIST, (drawn) => drawnRows(drawn, MACHINE_SET_LIST));

  return rows.map(setRowOf);
}

/**
 * The row of an object of either kind, found by a search of its name, with its marks and no spinner. The search keeps
 * other rows too, the MachineSets of a MachineDeployment under its name among them: the row is that of the address.
 */
export async function replicaRow(page: Locator, list: ListKind, name: string): Promise<Locator> {
  return rowBySearch(page, list, name);
}

// The row of an object that `replicaRow` found, among those that the search keeps.
async function readReplicaRow(page: Locator, list: ListKind, name: string): Promise<DrawnReplicaRow> {
  await replicaRow(page, list, name);

  const rows = (await drawnRows(page, list)).filter((each) => each.name === name);

  if (rows.length !== 1) throw new Error(`The search of ${name} kept ${rows.length} rows of that name, not one`);
  return rows[0];
}

/** The row of a MachineDeployment as the sessions read it, found by `replicaRow`. */
export async function readMachineDeploymentRow(page: Locator, name: string): Promise<ReadMachineDeploymentRow> {
  return deploymentRowOf(await readReplicaRow(page, MACHINE_DEPLOYMENT_LIST, name));
}

/** The row of a MachineSet as the sessions read it, found by `replicaRow`. */
export async function readMachineSetRow(page: Locator, name: string): Promise<ReadMachineSetRow> {
  return setRowOf(await readReplicaRow(page, MACHINE_SET_LIST, name));
}

/** The drawer of the details of a kind over its page. */
export function replicaDrawer(frame: Frame, list: ListKind): Locator {
  return frame.getByTestId(list === MACHINE_DEPLOYMENT_LIST ? MACHINE_DEPLOYMENT_DRAWER : MACHINE_SET_DRAWER);
}

/** Waits until the drawer of a kind shows the object of a name, its Status drawn and no spinner, and gives its view. */
export async function replicaDetailsOf(frame: Frame, list: ListKind, name: string): Promise<Locator> {
  const view = await drawerDetailsOf(frame, list, name);

  await settledReplicaView(view, `the details of the ${list.kind} ${name}`);
  return view;
}

/** Closes the drawer of the details of a kind by its close icon, and waits until it has left. */
export async function closeReplicaDetails(frame: Frame, list: ListKind): Promise<void> {
  const drawer = replicaDrawer(frame, list);

  await frame.getByTestId(`${list.cellTestId}-details-close`).click();
  await until(`the details of the ${list.kind} to close`, async () => (await drawer.count()) === 0);
}

/** Waits until a view of the details of either kind, in the drawer, in the panel or in the tree, shows no spinner. */
export async function settledReplicaView(view: Locator, what: string): Promise<void> {
  await until(
    `${what} to show their Status and no spinner`,
    async () =>
      (await view.getByTestId("capi-details-section-status").count()) > 0 &&
      (await view.locator(".Spinner").count()) === 0,
  );
}

/** The text of each section of the details of a kind that a view shows, by its name, without the test ids of `leftOut`. */
export async function readReplicaSections(
  view: Locator,
  list: ListKind,
  leftOut: readonly string[] = [],
): Promise<Record<string, string>> {
  const sections = list === MACHINE_DEPLOYMENT_LIST ? MACHINE_DEPLOYMENT_SECTIONS : MACHINE_SET_SECTIONS;

  return sectionTexts(
    view,
    sections.map((section) => [section, replicaSectionTestId(list, section)] as const),
    leftOut,
  );
}

/** The whole text of the first element of each test id that a view shows, and none for one that it does not show. */
export async function readTexts(view: Locator, testIds: readonly string[]): Promise<Record<string, string>> {
  return view.evaluate((element, testIds) => {
    const read: Record<string, string> = {};

    for (const testId of testIds) {
      const found = element.querySelector(`[data-testid="${testId}"]`);

      if (found !== null) read[testId] = (found.textContent ?? "").replace(/\s+/g, " ").trim();
    }
    return read;
  }, testIds);
}

/**
 * The value of each row of the details, by its test id, and none for one that a view does not show: the text of the row
 * without its name, or the whole text of an element that is no row of the host; a paragraph, a line of a message or a
 * block under the value stands after a space.
 */
export async function readValues(view: Locator, testIds: readonly string[]): Promise<Record<string, string>> {
  return view.evaluate((element, testIds) => {
    const read: Record<string, string> = {};

    for (const testId of testIds) {
      const found = element.querySelector(`[data-testid="${testId}"]`);

      if (found === null) continue;

      const copy = (found.querySelector(":scope > .value") ?? found).cloneNode(true) as Element;

      for (const block of copy.querySelectorAll("p, li, div")) block.before(" ");
      read[testId] = (copy.textContent ?? "").replace(/\s+/g, " ").trim();
    }
    return read;
  }, testIds);
}

/** What the Status section of the details of either kind says of its state, in the words of the row of its list. */
export interface ReadReplicaStatus {
  // The word of the row Health, or N/A for an object that is deleting, with its mark stale.
  readonly health: string;
  readonly stale: boolean;
  readonly activities: readonly string[];
}

/** The Status section of the details of either kind that a view shows. */
export async function readReplicaStatus(view: Locator): Promise<ReadReplicaStatus> {
  return view.getByTestId("capi-details-section-status").evaluate((section) => {
    const health = section.querySelector<HTMLElement>('[data-testid="capi-details-health"]');

    return {
      health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
      stale: section.querySelector('[data-testid="capi-details-health-stale"]') !== null,
      activities: [...section.querySelectorAll<HTMLElement>('[data-testid="capi-details-activity"]')].map(
        (mark) => mark.dataset.word ?? "",
      ),
    };
  });
}

/**
 * What the Status of the details of a MachineDeployment says of the Machines that are not up to date (SPEC-0009, P2): the
 * message under the row of an activity, by its word, or, with none given, the notes of the model.
 */
export async function readRolloutReason(view: Locator, activity: string | undefined): Promise<string> {
  return view.getByTestId("capi-details-section-status").evaluate((section, activity) => {
    const row = [...section.querySelectorAll('[data-testid="capi-details-activity-row"]')].find(
      (each) => each.querySelector<HTMLElement>('[data-testid="capi-details-activity"]')?.dataset.word === activity,
    );
    const found =
      activity === undefined
        ? section.querySelector('[data-testid="capi-details-notes"] > .value')
        : row?.querySelector('[data-testid="capi-details-activity-message"]');

    return (found?.textContent ?? "").replace(/\s+/g, " ").trim();
  }, activity);
}

/** The rows of the table of the MachineSets of the section Rollout, in their order (P9), read in one call in the page. */
export async function readRolloutSets(view: Locator): Promise<ExpectedRolloutSet[]> {
  return view.getByTestId(ROLLOUT_SET).evaluateAll(
    (rows, cell) =>
      rows.map((row) => {
        const one = (end: string) => row.querySelector<HTMLElement>(`[data-testid="${cell}-${end}"]`);
        const words = (found: Element | null | undefined) => (found?.textContent ?? "").replace(/\s+/g, " ").trim();
        const condition = one("condition");

        return {
          revision: words(one("revision")),
          name: words(one("name")),
          replicas: words(one("replicas")),
          version: words(one("version")),
          activities: [...row.querySelectorAll<HTMLElement>(`[data-testid="${cell}-activity"]`)]
            .map((mark) => mark.dataset.word ?? "")
            .join(", "),
          condition: condition?.dataset.word ?? words(condition),
          // The last cell: a MachineSet with no Machine has words there and no element of their own.
          machines: words([...row.querySelectorAll(".TableCell")].at(-1)),
        };
      }),
    ROLLOUT_SET,
  );
}

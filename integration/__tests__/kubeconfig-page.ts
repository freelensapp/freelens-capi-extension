/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Access of the details of a Cluster, the entries of the catalog of Freelens and the settings of one, as the
// steps of the kubeconfig read and press them (SPEC-0022). Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { ACTION_STATE, confirmationOf, stateOf } from "./actions-page";
import { navigate, openCluster } from "./extension-helpers";
import { CLUSTER_SIDEBAR } from "./extension-pages";
import { until } from "./tree-page";

import type { Frame, Locator, Page } from "playwright";

import type { AppSession } from "./extension-helpers";

/** The rows of the section, and its buttons, by what each is for. */
export const ACCESS_SECTION = "capi-details-section-access";
export type AccessRow = "freelens" | "credential" | "address" | "kubeconfig";
export type AccessAct = "add" | "open" | "update" | "remove" | "save";

const viewTimeout = { timeout: 60 * 1000 };

export const accessButtonId = (act: AccessAct): string => `capi-details-access-${act}`;

export function accessButton(view: Locator, act: AccessAct): Locator {
  return view.getByTestId(ACCESS_SECTION).getByTestId(accessButtonId(act));
}

/** The words of an element, with its spaces as a reader sees them. */
export async function wordsOf(element: Locator): Promise<string> {
  return ((await element.textContent(viewTimeout)) ?? "").replace(/\s+/g, " ").trim();
}

/** The words of a row without its buttons; `undefined` for a row that the section does not have. */
export async function accessWords(view: Locator, row: AccessRow): Promise<string | undefined> {
  const [words] = await view
    .getByTestId(ACCESS_SECTION)
    .getByTestId(`capi-details-access-${row}`)
    .evaluateAll((rows) =>
      rows.map((each) => {
        const copy = (each.querySelector(".value") ?? each).cloneNode(true) as Element;

        for (const left of copy.querySelectorAll("button, [hidden]")) left.remove();
        return (copy.textContent ?? "").replace(/\s+/g, " ").trim();
      }),
    );

  return words;
}

/** Waits until a row says these words, which follow the catalog. */
export async function untilAccess(view: Locator, row: AccessRow, words: string): Promise<void> {
  await until(`the row ${row} of the section Access to say "${words}"`, async () => {
    return (await accessWords(view, row)) === words;
  });
}

/** The buttons that the section shows, by what each is for, in their order. */
export function accessButtons(view: Locator): Promise<string[]> {
  return view
    .getByTestId(ACCESS_SECTION)
    .locator('button[data-testid^="capi-details-access-"]')
    .evaluateAll((buttons) =>
      buttons.map((button) => (button.getAttribute("data-testid") ?? "").replace("capi-details-access-", "")),
    );
}

/** Presses a button of the section that asks, and gives its confirmation. */
export async function openAccess(frame: Frame, view: Locator, act: Exclude<AccessAct, "open">): Promise<Locator> {
  const dialog = confirmationOf(frame);

  await accessButton(view, act).click(viewTimeout);
  await dialog.waitFor(viewTimeout);
  return dialog;
}

/** Waits until a confirmation stands with these words after a failure: an earlier failure has the same state. */
export async function untilRefused(dialog: Locator, words: readonly string[]): Promise<void> {
  const state = dialog.getByTestId(ACTION_STATE);

  await until(`the confirmation to stay open with "${words.join('", "')}"`, async () => {
    if ((await stateOf(dialog)) !== "refused") return false;

    const said = await wordsOf(state);

    return words.every((each) => said.includes(each));
  });
}

// The catalog

export interface CatalogEntry {
  readonly id: string;
  readonly name: string;
  readonly labels: Readonly<Record<string, string>>;
  readonly status: string;
  readonly path: string;
  readonly context: string;
}

/** The entries of the source `cluster-api` in the catalog of the root window. */
export function entriesOf({ window }: AppSession): Promise<CatalogEntry[]> {
  return window.evaluate(() =>
    (
      globalThis.FreelensExtensionApi.Renderer?.Catalog.catalogEntities.getItemsForApiKind(
        "entity.k8slens.dev/v1alpha1",
        "KubernetesCluster",
      ) ?? []
    )
      .filter((entity) => entity.metadata.source === "cluster-api")
      .map((entity) => {
        const spec = entity.spec as { kubeconfigPath?: string; kubeconfigContext?: string };

        return {
          id: entity.getId(),
          name: entity.getName(),
          labels: { ...entity.metadata.labels } as Record<string, string>,
          status: entity.status.phase,
          path: spec.kubeconfigPath ?? "",
          context: spec.kubeconfigContext ?? "",
        };
      }),
  );
}

/** The frame of a cluster that the root window shows, by the id of the cluster. */
async function shownFrame(window: Page, id: string, timeout = viewTimeout.timeout): Promise<Frame> {
  const element = await window.waitForSelector(`#cluster-frame-${id}`, { state: "visible", timeout });
  const frame = await element.contentFrame();

  if (!frame) throw new Error(`The cluster ${id} has no frame`);
  await frame.getByTestId(CLUSTER_SIDEBAR).waitFor({ timeout });
  return frame;
}

/** Presses Open, waits until the window is at the cluster, and gives its frame once that shows its sidebar (P2). */
export async function openEntry(session: AppSession, view: Locator, { id, name }: CatalogEntry): Promise<Frame> {
  const { window } = session;

  await accessButton(view, "open").click(viewTimeout);
  await until(`the window to be at the cluster ${name}`, async () => {
    return new URL(window.url()).pathname === `/cluster/${id}`;
  });
  try {
    return await shownFrame(window, id);
  } catch (error) {
    // Freelens dev can fail a request of a module of a frame, which `openCluster` loads again.
    console.log(`the frame of ${name} did not start: ${error instanceof Error ? error.message : String(error)}`);
    return openCluster(session, name);
  }
}

/** Shows again the cluster of a frame that stayed connected. */
export async function backToCluster({ window }: AppSession, frame: Frame): Promise<void> {
  const [id] = new URL(frame.url()).host.split(".");

  await navigate(window, `/cluster/${id}`);
  await shownFrame(window, id);
}

/** Opens the menu of an entry in the catalog, and gives its words. */
export async function openMenuOf({ window }: AppSession, { id }: CatalogEntry): Promise<string[]> {
  await navigate(window, "/catalog/entity.k8slens.dev/KubernetesCluster");
  await window.getByTestId(`icon-for-menu-actions-for-catalog-for-${id}`).click(viewTimeout);

  const items = window.locator(".MenuActions .MenuItem");

  await items.first().waitFor(viewTimeout);
  return (await items.allTextContents()).map((item) => item.trim());
}

/** Presses an item of the menu that `openMenuOf` opened. */
export async function pressInMenu({ window }: AppSession, words: string): Promise<void> {
  await window.locator(".MenuActions .MenuItem").getByText(words, { exact: true }).click(viewTimeout);
}

/** Removes an entry by its menu in the catalog, and gives the words of the question of the host (P12). */
export async function removeInCatalog(session: AppSession, entry: CatalogEntry): Promise<string> {
  const dialog = session.window.getByTestId("confirmation-dialog");

  await openMenuOf(session, entry);
  await pressInMenu(session, "Remove from Freelens");
  await dialog.waitFor(viewTimeout);

  const words = await wordsOf(dialog);

  await dialog.getByTestId("confirm").click(viewTimeout);
  await until(`${entry.name} to leave the catalog`, async () => {
    return (await entriesOf(session)).every(({ id }) => id !== entry.id);
  });
  return words;
}

// The settings of an entry (P13)

/** The namespaces of a cluster in its settings, the preference of the steps: the page has no tab General for an entry. */
export interface NamespaceSettings {
  read(): Promise<string[]>;
  add(namespace: string): Promise<void>;
  empty(): Promise<void>;
}

/** The tab Namespace of the settings of an entry, which the window shows already. */
export async function shownNamespaceSettings({ window }: AppSession): Promise<NamespaceSettings> {
  await window.getByTestId("namespace-tab").click(viewTimeout);
  await window.getByTestId("namespace-header").waitFor(viewTimeout);

  const input = window.locator('input[placeholder="Add new namespaces (comma-separated)..."]');
  const list = window.locator(".EditableList").filter({ has: input });
  const read = async () =>
    (await list.locator(".el-item .el-value").allTextContents()).map((item) => item.trim()).sort();

  await input.waitFor(viewTimeout);
  return {
    read,
    add: async (namespace) => {
      await input.fill(namespace);
      await input.press("Enter");
      await until(`the settings to list ${namespace}`, async () => (await read()).includes(namespace));
    },
    empty: async () => {
      for (let left = (await read()).length; left > 0; left -= 1) {
        await list.locator(".el-item .el-value-remove .Icon").first().click(viewTimeout);
      }
      await until("the settings to list no namespace", async () => (await read()).length === 0);
    },
  };
}

/** The same, by the address of the settings. */
export async function namespaceSettingsOf(session: AppSession, { id }: CatalogEntry): Promise<NamespaceSettings> {
  await navigate(session.window, `/entity/${id}/settings`);
  return shownNamespaceSettings(session);
}

/** The names of the namespaces that a frame has read. */
export function namespacesIn(frame: Frame): Promise<string[]> {
  return frame.evaluate(
    () =>
      globalThis.FreelensExtensionApi.Renderer?.K8sApi.namespaceStore.items.map((namespace) => namespace.getName()) ??
      [],
  );
}

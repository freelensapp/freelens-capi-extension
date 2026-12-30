/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the runtime extensions and of the details of an ExtensionConfig (SPEC-0015, P10 to P12),
// shared by their session, by the walk of the pass and by the restricted session. A cell of the page is found by its test
// id, never by the class of its column (TESTING.md, "How a session finds a cell"). Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { settledSections } from "./ip-addresses-page";
import { drawerDetailsOf, everyRowOrNone, openListPage, rowsOfList } from "./list-page";

import type { Frame, Locator } from "playwright";

import type { ReadDetailsSections } from "./ip-addresses-page";
import type { ListKind } from "./list-page";

/** The id of the page of the runtime extensions, which its registration gives (SPEC-0015, "Two pages"). */
export const RUNTIME_EXTENSIONS_PAGE = "runtime-extensions";

/** The drawer of the details of an ExtensionConfig over its page, titled "ExtensionConfig: <name>". */
export const EXTENSION_CONFIG_DRAWER = "capi-extension-config-details";

/** The view of an ExtensionConfig, in its drawer and in the panel of the host. */
export const EXTENSION_CONFIG_VIEW = "capi-extension-config-details-view";

/** The list of the ExtensionConfigs, for the readers of `list-page.ts`: its kind has no namespace. */
export const EXTENSION_CONFIG_LIST: ListKind = {
  kind: "ExtensionConfig",
  plural: "ExtensionConfigs",
  pageTestId: "capi-runtime-extensions",
  cellTestId: "capi-extension",
  nameAttribute: "data-capi-extension-config",
  drawerTestId: EXTENSION_CONFIG_DRAWER,
};

/** The titles of the columns of the list, in their order (SPEC-0015, P10). */
export const EXTENSION_CONFIG_COLUMNS = [
  "Name",
  "Endpoint",
  "Handlers",
  "Namespaces",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/** A row of the list as the sessions read it from the cells of the page; its namespace is always empty. */
export interface ReadExtensionConfigRow {
  readonly name: string;
  readonly namespace: "";
  readonly endpoint: string;
  readonly handlers: string;
  readonly namespaces: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  readonly health: string;
  readonly stale: boolean;
  readonly status: string;
}

/** The address of the page of the runtime extensions, with the name of the ExtensionConfig whose details are open. */
export function runtimeExtensionsAddress(details?: string): string {
  const page = extensionPageAddress(RUNTIME_EXTENSIONS_PAGE);

  return details === undefined ? page : `${page}?${new URLSearchParams({ details }).toString()}`;
}

/** Opens the page of the runtime extensions by its address and waits until its list shows its head. */
export async function openRuntimeExtensionsPage(frame: Frame, details?: string): Promise<Locator> {
  return openListPage(frame, EXTENSION_CONFIG_LIST, runtimeExtensionsAddress(details));
}

// Each row that the list draws now, read in the frame from its cells by their test ids.
function drawnRows(page: Locator): Promise<ReadExtensionConfigRow[]> {
  return rowsOfList(page, EXTENSION_CONFIG_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (column: string) => row.querySelector<HTMLElement>(`[data-testid="capi-extension-${column}"]`);
      const text = (column: string) => (one(column)?.textContent ?? "").trim();
      const health = one("health");

      return {
        name: text("name"),
        namespace: "" as const,
        endpoint: text("endpoint"),
        handlers: text("handlers"),
        namespaces: text("namespaces"),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-extension-activity"]')].map((mark) => ({
          word: mark.dataset.word ?? "",
          state: mark.dataset.state ?? "",
          tone: mark.dataset.tone ?? "",
        })),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        stale: one("stale") !== null,
        status: text("status"),
      };
    }),
  );
}

/**
 * Every row of the list, in its order, read by scrolling the virtual list of the host; none once the list says why it has
 * none.
 */
export async function extensionConfigRows(page: Locator): Promise<ReadExtensionConfigRow[]> {
  return everyRowOrNone(page, EXTENSION_CONFIG_LIST, drawnRows);
}

/** The cell of a column of the row of an ExtensionConfig, by its name. */
export function extensionConfigCell(page: Locator, name: string, column: string): Locator {
  return page.locator(`.TableRow:has([data-capi-extension-config="${name}"])`).getByTestId(`capi-extension-${column}`);
}

/** The drawer of the details of an ExtensionConfig over its page. */
export function extensionConfigDrawer(frame: Frame): Locator {
  return frame.getByTestId(EXTENSION_CONFIG_DRAWER);
}

/** The view of an ExtensionConfig in the drawer over the page, once its title and its Status show it. */
export async function extensionConfigDetailsOf(frame: Frame, name: string): Promise<Locator> {
  return drawerDetailsOf(frame, EXTENSION_CONFIG_LIST, name);
}

/** The sections of a view of an ExtensionConfig that stands anywhere, once it shows no spinner. */
export async function readExtensionConfigSections(view: Locator, what: string): Promise<ReadDetailsSections> {
  return settledSections(view, what, "namespaces");
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pages of the extension in the frame of a cluster as the sessions open them, as pure data and functions, which
// their unit test checks with no app: the address of a page, and the entry of the sidebar of the frame that a session
// waits for before it opens one. A frame that starts draws its sidebar before it loads the extensions, which it does
// not wait for, and the host takes an address that no route that it has enabled serves to its start page; it enables
// the pages of an extension in a frame, and shows the entries of the extension in the sidebar of the frame, under one
// condition, once it has loaded the extension there (SPEC-0004 and SPEC-0005, "Notes and deviations"). Its name does
// not match `*.tests.ts`, so Vitest does not collect it as a session.

import { ROOT_MENU, SIDEBAR_ENTRIES } from "../../src/renderer/pages/page-ids";

// The name of the package of the extension.
export const extensionName = "@freelensapp/capi-extension";

// The test id of the sidebar of the frame of a cluster, which the host draws on its element
// (freelens:packages/core/src/renderer/components/layout/sidebar.tsx:52 at v2.2.0): the helpers wait for it as a frame
// starts, and the walk of the pass reads the entries of the extension in it.
export const CLUSTER_SIDEBAR = "cluster-sidebar";

// The name of an extension as the host writes it in the address of its pages and in the ids of its entries of the
// sidebar: without its `@`, and with `--` for its `/`
// (freelens:packages/core/src/extensions/lens-extension.ts:128-130 at v2.2.0).
function sanitizedName(extension: string): string {
  return extension.replace("@", "").replace("/", "--");
}

/**
 * The address of a page of an extension in the cluster frame,
 * `/extension/<name>/<pageId>`, with the `@` of the name of the extension
 * dropped and its `/` turned into `--`, as the host makes it
 * (freelens:packages/core/src/renderer/routes/for-extension.ts:11-15;
 * freelens:packages/core/src/extensions/lens-extension.ts:128-130, at v2.2.0).
 */
export function extensionPageAddress(pageId: string, extension = extensionName): string {
  return `/extension/${sanitizedName(extension)}/${pageId}`;
}

/**
 * The test id of an entry of the extension in the sidebar of the frame, by
 * its id: `sidebar-item-`, the name of the extension and the id, as the host
 * makes it
 * (freelens:packages/core/src/renderer/components/layout/extension-sidebar-item-registrator.injectable.tsx:57-59;
 * freelens:packages/core/src/extensions/lens-extension.ts:140-142, at v2.2.0).
 */
export function sidebarItemOf(id: string): string {
  return `sidebar-item-${sanitizedName(extensionName)}-${id}`;
}

/**
 * The entries that must be expanded for an entry of the extension to be drawn
 * in the sidebar, by their ids, from the root entry down: none for the root
 * entry, the root entry for one under it, and the root entry and the group for
 * the page of a group (SPEC-0008, P10).
 */
export function parentsOf(id: string): readonly string[] {
  if (id === ROOT_MENU) return [];
  for (const entry of SIDEBAR_ENTRIES) {
    if (entry.id === id) return [ROOT_MENU];
    if (entry.pages?.some((page) => page.id === id)) return [ROOT_MENU, entry.id];
  }
  throw new Error(`The extension has no entry ${id} in the sidebar`);
}

/**
 * The test id of the entry of the sidebar of the frame that a session waits
 * for before it opens an address there: for a page of the extension, the root
 * entry of the extension (`ROOT_MENU`; SPEC-0004, P4), which the host shows
 * under the condition that enables the pages of the extension in the frame
 * (freelens:packages/core/src/renderer/components/layout/extension-sidebar-item-registrator.injectable.tsx:77;
 * freelens:packages/core/src/renderer/routes/extension-route-registrator.injectable.tsx:45-55,
 * at v2.2.0); none for any other address, such as a list of the host or a page
 * of another extension.
 */
export function entryBeforeOpening(address: string): string | undefined {
  const path = address.replace(/[?#].*$/, "");

  return path.startsWith(extensionPageAddress("")) ? sidebarItemOf(ROOT_MENU) : undefined;
}

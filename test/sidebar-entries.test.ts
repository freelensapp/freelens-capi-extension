/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The entries of the extension in the sidebar of the frame, as the sessions in Freelens reach them (SPEC-0008, P10):
// their test ids, the entries to expand for one to be drawn, and `showEntry` and `showEntries` of the walk, run here on a
// sidebar that draws and toggles its entries as that of the host does.

import { beforeEach, describe, expect, it } from "vitest";
import { CLUSTER_SIDEBAR, parentsOf, sidebarItemOf } from "../integration/__tests__/extension-pages";
import { showEntries, showEntry } from "../integration/__tests__/pre-review-walk";
import { ROOT_MENU, SIDEBAR_ENTRIES } from "../src/renderer/pages/page-ids";

import type { Frame } from "playwright";

// The links that were clicked and the entries scrolled into view, by the ids of their entries, and the entries that are
// expanded, as the storage of the sidebar of the host keeps them.
let clicked: string[] = [];
let scrolled: string[] = [];
let expanded = new Set<string>();

const idOf = (testId: string) => testId.replace(/^link-for-/, "").slice(sidebarItemOf("").length);

// The children of an entry, by its id: those of the root entry and of the groups of the table.
function childrenOf(id: string): readonly string[] {
  if (id === ROOT_MENU) return SIDEBAR_ENTRIES.map((entry) => entry.id);
  return (SIDEBAR_ENTRIES.find((entry) => entry.id === id)?.pages ?? []).map((page) => page.id);
}

// The entries drawn: an entry with children draws them while it is expanded, and a click on its link toggles it and
// opens nothing (freelens:packages/core/src/renderer/components/layout/sidebar-item.tsx:36-117, at v2.2.0).
function drawn(id: string = ROOT_MENU): string[] {
  return [id, ...(expanded.has(id) ? childrenOf(id).flatMap(drawn) : [])];
}

// The frame, of which the sidebar alone is there, with the methods of a locator that the two functions call.
const frame = {
  getByTestId: (sidebar: string) => {
    if (sidebar !== CLUSTER_SIDEBAR) throw new Error(`The frame has no ${sidebar}`);
    return {
      getByTestId: (testId: string) => {
        const id = idOf(testId);
        const one = () => {
          if (!drawn().includes(id)) throw new Error(`The sidebar draws no ${testId}`);
        };

        return {
          count: async () => (drawn().includes(id) ? 1 : 0),
          waitFor: async () => one(),
          click: async () => {
            one();
            clicked.push(id);
            if (!expanded.delete(id)) expanded.add(id);
          },
          scrollIntoViewIfNeeded: async () => {
            one();
            scrolled.push(id);
          },
        };
      },
    };
  },
} as unknown as Frame;

beforeEach(() => {
  clicked = [];
  scrolled = [];
  expanded = new Set();
});

describe("the entries of the sidebar that the sessions reach (SPEC-0008, P10)", () => {
  it("have the test id that the host makes from the name of the extension and the id of the entry", () => {
    expect(sidebarItemOf("machine-pools")).toBe("sidebar-item-freelensapp--capi-extension-machine-pools");
  });

  it("are drawn once their parents are expanded: none for the root entry, the root entry for a page of every day and for a group, the root entry and the group for a page of a group; and an id with no entry is an error", () => {
    expect(parentsOf("cluster-api")).toEqual([]);
    expect(parentsOf("machines")).toEqual(["cluster-api"]);
    expect(parentsOf("platform")).toEqual(["cluster-api"]);
    expect(parentsOf("machine-sets")).toEqual(["cluster-api", "workers"]);
    expect(parentsOf("providers")).toEqual(["cluster-api", "platform"]);
    expect(() => parentsOf("cluster-tree")).toThrow("The extension has no entry cluster-tree in the sidebar");
  });

  it("are drawn by showEntry, which expands the root entry and then the group of a page, and brings the entry into view", async () => {
    await showEntry(frame, "machine-drain-rules");

    expect(clicked).toEqual(["cluster-api", "machine-rules"]);
    expect(drawn()).toContain("machine-drain-rules");
    expect(scrolled).toEqual(["machine-drain-rules"]);
  });

  it("stay as they are when showEntry finds them drawn, so that it collapses nothing", async () => {
    expanded = new Set(["cluster-api", "platform"]);
    await showEntry(frame, "providers");
    await showEntry(frame, "platform");
    await showEntry(frame, "machines");

    expect(clicked).toEqual([]);
  });

  it("are all drawn by showEntries, whatever was expanded before it, with the root entry in view at its end", async () => {
    expanded = new Set(["cluster-api", "workers"]);
    await showEntries(frame);

    expect(clicked).toEqual(["machine-rules", "platform"]);
    expect(drawn()).toHaveLength(18);
    expect(scrolled.at(-1)).toBe("cluster-api");
  });
});

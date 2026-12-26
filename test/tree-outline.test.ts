// @vitest-environment jsdom

// The rows of the page of the tree as the sessions read them (SPEC-0005, "Tests", "In Freelens"), with no app: the
// rows are made here from the cells that the page draws for each node, as the session finds them in the element of
// each row, and the outline that the session reads from them is the expected tree that `tree-expectations.ts` writes
// by hand, for the Cluster of every state of the fixtures and for the trees of the kinds that cannot be read that the
// restricted session reads. The cell Events of a row is read from elements that the cases write (SPEC-0017, P10), with
// the test ids of the page; the page test reads the whole row from the page that it renders.

import { describe, expect, it } from "vitest";
import { EXPECTED_TREES, outlineRows } from "../integration/__tests__/tree-expectations";
import {
  nodeIdOfRow,
  outlineOfRows,
  outlineTextOf,
  parentsOfRows,
  ROW_ID_PREFIX,
  readDrawnRows,
} from "../integration/__tests__/tree-outline";
import { drawnMarksCells } from "../integration/__tests__/tree-page";
import { rowDomId } from "../src/common/views/tree-keys";
import { countWords } from "../src/common/views/tree-rows";
import { fixtureSet, STATES } from "./fixture-sets";
import { readRows } from "./tree-read-rows";
import { treeOutline } from "./tree-sources";

import type { Locator } from "playwright";

import type { ReadRow } from "../integration/__tests__/tree-outline";
import type { KubeObjectData } from "../src/common/status/index";
import type { ReadFailure } from "../src/common/views/read-state";

const REFUSED: ReadFailure = { refused: true, message: "forbidden" };

describe("the rows of the page of the tree, as the sessions read them", () => {
  it("name their nodes by the ids of their elements", () => {
    expect(rowDomId("cluster.x-k8s.io/Machine/a")).toBe(`${ROW_ID_PREFIX}cluster.x-k8s.io/Machine/a`);
    expect(nodeIdOfRow(`${ROW_ID_PREFIX}virtual:templates:cluster.x-k8s.io/MachineDeployment/b`)).toBe(
      "virtual:templates:cluster.x-k8s.io/MachineDeployment/b",
    );
  });

  it.each(STATES)("give the expected tree of %s, every row once, at its depth, under its node", (state) => {
    const { tree, rows } = readRows(state);

    expect(outlineOfRows(rows)).toEqual(outlineRows(EXPECTED_TREES[state]));
    expect(outlineOfRows([...rows].reverse())).toEqual(outlineRows(EXPECTED_TREES[state]));
    expect(parentsOfRows(rows)).toEqual(new Map(rows.map((row) => [row.id, tree.parents.get(row.id)])));
    expect(rows.every((row) => !row.pending)).toBe(true);
  });

  it("read a node that cannot be read, the node of its kind, and an entry whose binding cannot be read, as the outline writes them", () => {
    const machines = readRows("healthy", { failures: { "cluster.x-k8s.io/Machine": [REFUSED] } });
    const bindings = readRows("healthy", {
      failures: { "addons.cluster.x-k8s.io/ClusterResourceSetBinding": [REFUSED] },
    });

    expect(outlineOfRows(machines.rows)).toEqual(treeOutline(machines.tree));
    expect(outlineOfRows(machines.rows).map((row) => row.text)).toEqual(
      expect.arrayContaining([
        "Machines [not read]",
        "Machine freelens-capi-healthy-d2lgq-zqlcx [not read]",
        "KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx",
      ]),
    );
    expect(outlineOfRows(bindings.rows)).toEqual(treeOutline(bindings.tree));
    expect(outlineOfRows(bindings.rows).map((row) => row.text)).toEqual(
      expect.arrayContaining(["ConfigMap cni-kindnet [not read]", "ClusterResourceSetBindings [not read]"]),
    );
  });

  it("read an entry that its binding records as not applied, and one that no binding of the Cluster records, as the outline writes them", () => {
    const objects = structuredClone(fixtureSet("healthy")) as unknown as Record<string, any>[];
    const binding = objects.find((object) => object.kind === "ClusterResourceSetBinding");
    const set = objects.find((object) => object.kind === "ClusterResourceSet");

    if (binding === undefined || set === undefined) throw new Error("No ClusterResourceSet and binding in healthy");
    // The binding records its one resource as not applied, and the ClusterResourceSet names a second one that no
    // binding of the Cluster records.
    for (const resource of binding.spec.bindings[0].resources) {
      resource.applied = false;
      delete resource.lastAppliedTime;
    }
    set.spec.resources.push({ kind: "ConfigMap", name: "cni-extra" });

    const { tree, rows } = readRows("healthy", { objects: objects as unknown as KubeObjectData[] });

    expect(outlineOfRows(rows)).toEqual(treeOutline(tree));
    expect(outlineOfRows(rows).map((row) => row.text)).toEqual(
      expect.arrayContaining(["ConfigMap cni-kindnet [not applied]", "ConfigMap cni-extra [in no binding]"]),
    );
  });

  it("read the cell Events, None, N/A and Not read among them, and wait while an object of the tree still loads (SPEC-0017, P10)", () => {
    const { rows } = readRows("healthy", {
      failures: { "cluster.x-k8s.io/MachineHealthCheck": [REFUSED] },
      pending: ["bootstrap.cluster.x-k8s.io/KubeadmConfig"],
    });
    const eventsOf = (name: string) => rows.filter((row) => row.name === name).map((row) => [row.events, row.pending]);

    expect(eventsOf("Cluster freelens-capi-healthy")).toEqual([["None", false]]);
    expect(eventsOf("Workers")).toEqual([["N/A", false]]);
    expect(eventsOf("MachineHealthChecks")).toEqual([["Not read", false]]);
    expect(eventsOf("KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx")).toEqual([["", true]]);
    expect(rows.every((row) => row.eventsBelow === null)).toBe(true);
  });

  describe("from the elements of a row (SPEC-0017, P10)", () => {
    // The element of a tree with one row for each cell Events given, its cells of state settled.
    function treeWith(...cells: readonly string[]): HTMLElement {
      const element = document.createElement("div");
      const rows = cells.map(
        (cell, at) =>
          `<div role="row" aria-level="1" id="${ROW_ID_PREFIX}node-${at}">
            <div data-testid="capi-tree-activity">N/A</div>
            <div data-testid="capi-tree-status">N/A</div>
            <div role="gridcell">${cell}</div>
          </div>`,
      );

      element.innerHTML = `<div class="VirtualList"><div class="list">${rows.join("")}</div></div>`;
      return element;
    }

    const NOTES =
      '<div data-testid="capi-tree-events"><span>Warning, 3m</span><span data-testid="capi-tree-events-below">2 below</span></div>';

    it("read the text of the cell Events, its count apart, and that a row whose events load is not settled", () => {
      const rows = readDrawnRows(
        treeWith(
          NOTES,
          '<div data-testid="capi-tree-events">None</div>',
          '<div data-testid="capi-tree-events-loading"></div>',
        ),
        { prefix: ROW_ID_PREFIX, height: 33 },
      );

      expect(rows.map((row) => [row.id, row.events, row.eventsBelow, row.pending])).toEqual([
        ["node-0", "Warning, 3m2 below", "2 below", false],
        ["node-1", "None", null, false],
        ["node-2", "", null, true],
      ]);
    });

    it("measure the parts of the cell Events with those of the cells of marks", async () => {
      const element = treeWith(NOTES);
      const tree = {
        evaluate: async (read: (on: Element, with_: unknown) => unknown, with_: unknown) => read(element, with_),
      } as unknown as Locator;

      expect((await drawnMarksCells(tree)).map((cell) => cell.testId)).toEqual([
        "capi-tree-activity",
        "capi-tree-events",
      ]);
    });
  });

  it("read the counts of a node, which the outline leaves out, apart", () => {
    const { rows } = readRows("healthy");
    const root = rows.find((row) => row.level === 1);

    expect(root?.counts).toBe("21 objects: 17 Healthy, 4 with no health");
    expect(outlineTextOf(root as ReadRow)).toBe("Cluster freelens-capi-healthy");
    expect(countWords({ objects: 1, pending: false, groups: [{ word: "Healthy", count: 1, stale: 0 }] })).toBe(
      "1 object: 1 Healthy",
    );
  });
});

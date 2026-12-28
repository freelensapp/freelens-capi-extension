// What the sessions of the tree decide from what they read in the frame of a cluster (SPEC-0005, "Tests", "In
// Freelens"), with no app (`integration/__tests__/tree-checks.ts`): the marks and the expansion of the rows that the
// page draws for the fixtures, made here from its cells, against the expectations written by hand; the cells Events
// where nothing writes an event; the parts of the cells of marks; the first rows against the answers to the lists; the
// effect of each key, written from the table of P18, against the handler of the page, and the scroll that a move
// leaves; the first row in view; the rows lost by a refresh; the tree of accessibility; and the requests that write.

import { describe, expect, it } from "vitest";
import {
  accessibilityOfTree,
  eventsProblems,
  expansionProblems,
  firstDrawProblems,
  firstInView,
  keyEffect,
  lineProblems,
  linesOf,
  marksProblems,
  moveScrollProblem,
  PARTS_APART,
  partsProblems,
  readsAGroupOfTheTree,
  removalScroll,
  rowsLost,
  waitingReads,
  wholeInView,
  writesOfAnyGroup,
  writesOfTheFrame,
  writesOfTheWalk,
} from "../integration/__tests__/tree-checks";
import { EXPECTED_MARKS, FIRST_EXPANSIONS, TREE_CLUSTERS } from "../integration/__tests__/tree-expectations";
import { buildTree, indexTree } from "../src/common/views/cluster-tree";
import { keyAction, TREE_KEYS } from "../src/common/views/tree-keys";
import { rowsOf } from "../src/common/views/tree-rows";
import { CAPTURE, fixtureSet, fixtureSetWithClass, STATES } from "./fixture-sets";
import { readRows } from "./tree-read-rows";
import { treeSourceOf } from "./tree-sources";

import type { AxNode, FirstDraw, ShownRow } from "../integration/__tests__/tree-checks";
import type { ReadRow } from "../integration/__tests__/tree-outline";
import type { KubeObjectData } from "../src/common/status/index";
import type { ClusterTree } from "../src/common/views/cluster-tree";
import type { TreeRow } from "../src/common/views/tree-rows";

const MINUTE = 60 * 1000;

function withRow(rows: readonly ReadRow[], text: string, change: Partial<ReadRow>): ReadRow[] {
  return rows.map((row) =>
    `${row.name}${row.role === null ? "" : ` (${row.role})`}` === text ? { ...row, ...change } : row,
  );
}

// The objects of a state, with its ClusterClass, as the session reads them: created, and deleted for those that are, at
// the apply, whose moment the API server writes, the capture here (SPEC-0002, "Notes and deviations").
function applied(state: string): KubeObjectData[] {
  const at = new Date(CAPTURE).toISOString().replace(".000Z", "Z");

  return (fixtureSetWithClass(state) as unknown as KubeObjectData[]).map((object) => ({
    ...object,
    metadata: {
      ...object.metadata,
      creationTimestamp: at,
      ...(object.metadata.deletionTimestamp === undefined ? {} : { deletionTimestamp: at }),
    },
  }));
}

function treeOf(state: string): ClusterTree {
  const name = TREE_CLUSTERS[state];
  const source = treeSourceOf(fixtureSet(state) as unknown as KubeObjectData[], { cluster: { namespace: name, name } });
  const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
  return outcome.tree;
}

function shown(rows: readonly TreeRow[]): ShownRow[] {
  return rows.map((row) => ({
    id: row.node.id,
    level: row.depth + 1,
    expanded: row.expandable ? String(row.expanded) : null,
  }));
}

describe("what the sessions of the tree decide", () => {
  it.each(STATES)("find in the rows of %s the marks of step 1, and nothing else to report", (state) => {
    const { rows } = readRows(state, { now: CAPTURE + 5 * MINUTE, objects: applied(state) });

    expect(marksProblems(rows, EXPECTED_MARKS[state])).toEqual([]);
  });

  it("report an activity that is Blocked where the expectation names none, and one that it names Blocked read Progressing (SPEC-0011, P16)", () => {
    const { rows } = readRows("control-plane-single", { now: CAPTURE + 5 * MINUTE });
    const machine = "Machine freelens-capi-control-plane-single-k4n7w-p9r2t";
    const marks = EXPECTED_MARKS["control-plane-single"];
    const named = marks.find((each) => each.text === machine);

    expect(named?.blocked).toEqual(["Remediating"]);
    expect(
      marksProblems(
        rows,
        marks.map((each) => (each.text === machine ? { ...each, blocked: undefined } : each)),
      ),
    ).toEqual([`${machine}: Remediating is Blocked, expected Progressing`]);
    expect(
      marksProblems(
        withRow(rows, machine, {
          activities: [
            { word: "Provisioning", state: "", tone: "info" },
            { word: "Remediating", state: "", tone: "info" },
          ],
        }),
        marks,
      ),
    ).toEqual([
      `${machine}: Remediating is Progressing, expected Blocked`,
      `${machine}: Remediating in the tone info, expected warning`,
    ]);
  });

  it("report a health, a tone, an activity, a state, a stale, a note or a row that differs", () => {
    const { rows } = readRows("paused", { now: CAPTURE + 5 * MINUTE });
    const cluster = "Cluster freelens-capi-paused";
    const marks = EXPECTED_MARKS.paused;
    const pool = readRows("machine-pool-without-machines", { now: CAPTURE + 5 * MINUTE }).rows;

    expect(
      marksProblems(withRow(rows, cluster, { health: { word: "Degraded", state: "", tone: "ok" } }), marks),
    ).toEqual([`${cluster}: health Degraded, expected Healthy`]);
    expect(
      marksProblems(withRow(rows, cluster, { health: { word: "Healthy", state: "", tone: "info" } }), marks),
    ).toEqual([`${cluster}: the tone of its health is info, expected one of ok`]);
    expect(
      marksProblems(withRow(rows, cluster, { activities: [{ word: "Idle", state: "", tone: "info" }] }), marks),
    ).toEqual([`${cluster}: activities Idle, expected Paused`]);
    expect(
      marksProblems(
        withRow(rows, cluster, { activities: [{ word: "Paused", state: "Blocked", tone: "terminated" }] }),
        marks,
      ),
    ).toEqual([`${cluster}: Paused is Blocked, expected Progressing`]);
    expect(
      marksProblems(withRow(rows, cluster, { activities: [{ word: "Paused", state: "", tone: "info" }] }), marks),
    ).toEqual([`${cluster}: Paused in the tone info, expected terminated`]);
    expect(marksProblems(withRow(rows, cluster, { stale: false }), marks)).toEqual([
      `${cluster}: not stale, expected stale`,
    ]);
    expect(marksProblems(withRow(rows, cluster, { pending: true }), marks)).toEqual([
      `${cluster}: its cells still load`,
    ]);
    expect(
      marksProblems(
        withRow(pool, "Cluster freelens-capi-pool-without-machines", { condition: "Degraded" }),
        EXPECTED_MARKS["machine-pool-without-machines"],
      ),
    ).toEqual([
      'Cluster freelens-capi-pool-without-machines: the cell Condition says Degraded, with no "1 MachinePool of unknown health"',
    ]);
    expect(
      marksProblems(
        rows.filter((row) => row.level !== 1),
        marks,
      ),
    ).toEqual([`${cluster}: 0 rows`]);
    // A kind with no status says N/A in its cells Activity and Condition.
    const binding = "ClusterResourceSetBinding freelens-capi-healthy";
    const healthy = readRows("healthy").rows;

    expect(
      marksProblems(withRow(healthy, binding, { activityWords: "Idle", condition: "Healthy" }), EXPECTED_MARKS.healthy),
    ).toEqual([
      `${binding}: the cell Condition says Healthy, expected N/A`,
      `${binding}: the cell Activity says Idle, expected N/A`,
    ]);
  });

  it("report the Upgrading of a Cluster read Blocked that the expectation does not name so, and one that it names Blocked read Progressing or in another tone (SPEC-0012, P15)", () => {
    const { rows } = readRows("topology-hook-blocked", { now: CAPTURE + 5 * MINUTE });
    const cluster = "Cluster freelens-capi-topology-hook-blocked";
    const marks = EXPECTED_MARKS["topology-hook-blocked"];
    const read = (state: string, tone: string) =>
      marksProblems(withRow(rows, cluster, { activities: [{ word: "Upgrading", state, tone }] }), marks);

    expect(marks.find((each) => each.text === cluster)?.blocked).toEqual(["Upgrading"]);
    expect(
      marksProblems(
        rows,
        marks.map((each) => (each.text === cluster ? { ...each, blocked: undefined } : each)),
      ),
    ).toEqual([`${cluster}: Upgrading is Blocked, expected Progressing`]);
    expect(read("", "warning")).toEqual([`${cluster}: Upgrading is Progressing, expected Blocked`]);
    expect(read("Blocked", "info")).toEqual([`${cluster}: Upgrading in the tone info, expected warning`]);
  });

  it("report the wait of an IPAddressClaim read as the Unknown that it was, and that of a pool with no free address read Progressing (SPEC-0015, P6)", () => {
    const { rows } = readRows("ip-addresses", { now: CAPTURE + 5 * MINUTE });
    const marks = EXPECTED_MARKS["ip-addresses"];
    const read = (claim: string, activities: ReadRow["activities"]) =>
      marksProblems(withRow(rows, `IPAddressClaim ${claim}`, { activities }), marks);

    expect(marksProblems(rows, marks)).toEqual([]);
    expect(read("waiting", [{ word: "Unknown", state: "", tone: "vague" }])).toEqual([
      "IPAddressClaim waiting: activities Unknown, expected Provisioning",
    ]);
    // Within its threshold and past it, both in the window of the session.
    for (const tone of ["info", "warning"]) {
      expect(read("waiting", [{ word: "Provisioning", state: "", tone }]), tone).toEqual([]);
    }
    expect(read("exhausted", [{ word: "Provisioning", state: "", tone: "warning" }])).toEqual([
      "IPAddressClaim exhausted: Provisioning is Progressing, expected Blocked",
    ]);
  });

  it.each(STATES)(
    "find in the cells Events of %s, where nothing writes an event, nothing to report (SPEC-0017, P10)",
    (state) => {
      const { rows } = readRows(state);

      expect(eventsProblems(rows)).toEqual([]);
      expect(rows.some((row) => row.events === "None")).toBe(true);
    },
  );

  it("take in the cells Events the word of a node not read, and N/A for an entry whose binding is not read (SPEC-0017, P10)", () => {
    const refused = [{ refused: true, message: "forbidden" }];
    const { rows } = readRows("healthy", {
      failures: {
        "bootstrap.cluster.x-k8s.io/KubeadmConfig": refused,
        "addons.cluster.x-k8s.io/ClusterResourceSetBinding": refused,
      },
    });
    const wordOf = (name: string) => rows.find((row) => row.name === name)?.events;

    expect(eventsProblems(rows)).toEqual([]);
    expect(wordOf("KubeadmConfigs")).toBe("Not read");
    expect(wordOf("ConfigMap cni-kindnet")).toBe("N/A");
  });

  it("report a cell Events that says another word than that of its row, one that is empty and a count (SPEC-0017, P10)", () => {
    const { rows } = readRows("topology-shared-class");
    const cluster = "Cluster freelens-capi-topology-shared-class";
    const shared = "ClusterClass freelens-capi-topology-states/topology-full";
    const template = "DevMachineTemplate freelens-capi-topology-shared-class-8rkqs";
    const missing = readRows("deleting").rows;
    const gone = "DevMachineTemplate freelens-capi-deleting-md-0-gq8t7 (template)";

    expect(eventsProblems(withRow(rows, cluster, { events: "Warning, 3m" }))).toEqual([
      `${cluster}: the cell Events says Warning, 3m, expected None`,
    ]);
    expect(eventsProblems(withRow(rows, "Workers", { events: "None" }))).toEqual([
      "Workers: the cell Events says None, expected N/A",
    ]);
    expect(eventsProblems(withRow(rows, shared, { events: "None" }))).toEqual([
      `${shared}: the cell Events says None, expected N/A`,
    ]);
    expect(eventsProblems(withRow(rows, `${template} (template)`, { events: "" }))).toEqual([
      `${template} (template): the cell Events says nothing, expected None`,
    ]);
    expect(eventsProblems(withRow(missing, gone, { events: "Not read" }))).toEqual([
      `${gone} [not found]: the cell Events says Not read, expected Not found`,
    ]);
    expect(eventsProblems(withRow(rows, cluster, { eventsBelow: "1 below" }))).toEqual([
      `${cluster}: the cell Events counts 1 below, expected no count`,
    ]);
  });

  it("take Not read in the cell Events of every object while the events are refused, the rows that are no object and those not read as they are otherwise (SPEC-0017, P12)", () => {
    const { rows } = readRows("healthy", {
      failures: { "bootstrap.cluster.x-k8s.io/KubeadmConfig": [{ refused: true, message: "forbidden" }] },
    });
    const unread = rows.map((row) => (row.events === "None" ? { ...row, events: "Not read" } : row));
    const cluster = "Cluster freelens-capi-healthy";

    expect(rows.some((row) => row.events === "None")).toBe(true);
    expect(eventsProblems(unread, "Not read")).toEqual([]);
    expect(eventsProblems(withRow(unread, cluster, { events: "None" }), "Not read")).toEqual([
      `${cluster}: the cell Events says None, expected Not read`,
    ]);
    expect(eventsProblems(withRow(unread, "Workers", { events: "Not read" }), "Not read")).toEqual([
      "Workers: the cell Events says Not read, expected N/A",
    ]);
  });

  it("read a cell as one line when each of its texts lies on one line, the marks that stand into its padding included, and report a text on two lines or a box beyond its row", () => {
    // The pieces of a text on one line start at the same height, within half the height of a piece.
    expect(linesOf([])).toBe(0);
    expect(
      linesOf([
        { top: 412, height: 16 },
        { top: 412.6, height: 16 },
      ]),
    ).toBe(1);
    expect(
      linesOf([
        { top: 412, height: 16 },
        { top: 428, height: 16 },
      ]),
    ).toBe(2);

    // A cell of marks: the words of each mark and the counts, each on one line, at heights a little apart, as the marks
    // stand at the middle of the line and taller than the room of the cell, which its scroll height would count.
    const marks = {
      testId: "capi-tree-condition",
      text: "Degraded12 objects: 1 Degraded, 11 Healthy",
      texts: [[{ top: 409, height: 16 }], [{ top: 411, height: 16 }]],
      beyond: null,
    };
    const wrapped = {
      testId: "capi-tree-status",
      text: "Minimum availability requires 2 replicas, current 1 available",
      texts: [
        [
          { top: 409, height: 15 },
          { top: 424, height: 15 },
        ],
      ],
      beyond: null,
    };

    expect(lineProblems("capi-tree-row-a", [marks])).toEqual([]);
    expect(lineProblems("capi-tree-row-a", [marks, wrapped])).toEqual([
      'capi-tree-row-a: the cell capi-tree-status on 2 lines: "Minimum availability requires 2 replicas, current 1 available"',
    ]);
    expect(
      lineProblems("capi-tree-row-a", [{ ...marks, beyond: 'span "mark", -3 to 30 px of a row of 33 px' }]),
    ).toEqual([
      'capi-tree-row-a: the cell capi-tree-condition draws span "mark", -3 to 30 px of a row of 33 px beyond its row: "Degraded12 objects: 1 Degraded, 11 Healthy"',
    ]);
  });

  it("report a part of a cell of marks that stands closer than a quarter of an em to the part before it, whichever parts they are", () => {
    // The health of a node and its counts, a quarter of an em apart, as the stylesheet of the marks sets them.
    const apart = {
      row: "capi-tree-row-a",
      testId: "capi-tree-condition",
      parts: [
        { text: "Healthy", left: 857, right: 919.5 },
        { text: "4 objects: 3 Healthy, 1 with no health", left: 922.75, right: 1080 },
      ],
    };
    // The words N/A of a node with no health and its counts, touching, as the stylesheet of the merge of the page drew
    // them; and a spinner, which holds no words, after a mark.
    const touching = {
      row: "capi-tree-row-b",
      testId: "capi-tree-condition",
      parts: [
        { text: "N/A", left: 866, right: 893.4 },
        { text: "15 objects: 2 not found, 9 Healthy", left: 893.4, right: 1080 },
      ],
    };
    const spinner = {
      row: "capi-tree-row-c",
      testId: "capi-tree-condition",
      parts: [
        { text: "Healthy", left: 857, right: 919.5 },
        { text: "", left: 920.5, right: 944.5 },
      ],
    };

    expect(partsProblems([])).toEqual([]);
    expect(partsProblems([{ ...apart, parts: apart.parts.slice(0, 1) }])).toEqual([]);
    expect(partsProblems([apart])).toEqual([]);
    expect(partsProblems([apart, touching, spinner])).toEqual([
      'capi-tree-row-b: in the cell capi-tree-condition, "15 objects: 2 not found, 9 Healthy" 0.0 px after "N/A"',
      'capi-tree-row-c: in the cell capi-tree-condition, "" 1.0 px after "Healthy"',
    ]);
    // The least room counts as apart, and a part that overlaps the one before it counts as touching.
    expect(
      partsProblems([{ ...apart, parts: [apart.parts[0], { ...apart.parts[1], left: 919.5 + PARTS_APART }] }]),
    ).toEqual([]);
    expect(partsProblems([{ ...apart, parts: [apart.parts[0], { ...apart.parts[1], left: 918 }] }])).toEqual([
      'capi-tree-row-a: in the cell capi-tree-condition, "4 objects: 3 Healthy, 1 with no health" -1.5 px after "Healthy"',
    ]);
  });

  it.each(Object.keys(FIRST_EXPANSIONS))(
    "find in the rows of %s as it opens the expansion and the counts of step 2",
    (state) => {
      const { rows } = readRows(state, { now: CAPTURE + 5 * MINUTE, expansion: "first" });

      expect(expansionProblems(rows, FIRST_EXPANSIONS[state])).toEqual([]);
      expect(expansionProblems([...rows].reverse(), FIRST_EXPANSIONS[state])).toEqual([]);
    },
  );

  it("report the rows, an expansion and counts that differ from the expansion at first", () => {
    const { rows } = readRows("healthy", { now: CAPTURE + 5 * MINUTE, expansion: "first" });
    const expected = FIRST_EXPANSIONS.healthy;
    const workers = rows.map((row) => (row.name === "Workers" ? { ...row, expanded: "true" } : row));
    const counts = rows.map((row) => (row.name === "Workers" ? { ...row, counts: "10 objects: 10 Healthy" } : row));

    expect(expansionProblems(workers, expected)).toEqual(["Workers: aria-expanded true, expected false"]);
    expect(expansionProblems(counts, expected)).toEqual([
      "Workers: counts 10 objects: 10 Healthy, expected 10 objects: 8 Healthy, 2 with no health",
    ]);
    expect(expansionProblems(rows.slice(0, -1), expected)[0]).toMatch(/^The rows are\n/);
    expect(expansionProblems(readRows("healthy").rows, expected).length).toBeGreaterThan(0);
  });

  it("take the first rows drawn once every answer of the tree had arrived, and report a draw before one", () => {
    const namespace = "freelens-capi-healthy";
    const settled = [
      { id: "cluster.x-k8s.io/Cluster/freelens-capi-healthy", expanded: "true" },
      { id: "infrastructure.cluster.x-k8s.io/DevCluster/freelens-capi-healthy-8fgcf", expanded: null },
    ];
    const first: FirstDraw = { at: 500, rows: settled.slice(0, 1) };
    const api = "https://f.renderer.freelens.app/api-kube/apis";
    const clusters = { url: `${api}/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/clusters`, start: 100, end: 300 };
    const machines = { url: `${api}/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machines`, start: 120, end: 480 };
    const definition = {
      url: `${api}/apiextensions.k8s.io/v1/customresourcedefinitions/devmachines.infrastructure.cluster.x-k8s.io`,
      start: 320,
      end: 499,
    };

    expect(firstDrawProblems(first, settled, [clusters, machines, definition], namespace)).toEqual([]);
    // A list whose answer ends after the draw.
    expect(firstDrawProblems(first, settled, [clusters, { ...machines, end: 520 }], namespace)).toEqual([
      `The rows were drawn at 500.0 ms, before the answer to /api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machines ended at 520.0 ms`,
    ]);
    expect(firstDrawProblems(first, settled, [clusters, { ...definition, end: 600 }], namespace)).toHaveLength(1);
    // A watch, a list of another namespace and a list sent after the draw are not answers that the draw waits for.
    expect(
      firstDrawProblems(
        first,
        settled,
        [
          clusters,
          { url: `${machines.url}?watch=1&resourceVersion=4`, start: 200, end: 9000 },
          { url: machines.url.replace(namespace, "freelens-capi-paused"), start: 120, end: 800 },
          { ...machines, start: 600, end: 700 },
        ],
        namespace,
      ),
    ).toEqual([]);
    // No answer to the list of the Clusters, rows that differ, and no draw at all.
    expect(firstDrawProblems(first, settled, [machines], namespace)).toEqual([
      `No answer to the list of the Clusters of ${namespace} came before the first rows`,
    ]);
    expect(
      firstDrawProblems({ at: 500, rows: [{ ...settled[0], expanded: "false" }] }, settled, [clusters], namespace),
    ).toEqual([
      "The first frame drew cluster.x-k8s.io/Cluster/freelens-capi-healthy (aria-expanded false) at row 0, where the tree shows cluster.x-k8s.io/Cluster/freelens-capi-healthy (aria-expanded true)",
    ]);
    expect(firstDrawProblems({ at: 500, rows: settled.slice(1) }, settled, [clusters], namespace)).toHaveLength(1);
    expect(firstDrawProblems(undefined, settled, [clusters], namespace)).toEqual([
      "The observer recorded no row drawn",
    ]);
  });

  it("give each key the effect that the handler of the page gives it, on every row of the tree of every state", () => {
    for (const state of STATES) {
      const tree = treeOf(state);

      for (const expanded of [new Set(tree.nodes.keys()), new Set([tree.root.id])]) {
        const rows = rowsOf(tree, expanded);
        const shownRows = shown(rows);

        for (const row of rows) {
          for (const key of TREE_KEYS) {
            const action = keyAction(tree, rows, row.node.id, key, 7);
            const effect = keyEffect(shownRows, row.node.id, key, 7);
            const where = `${state}, ${row.node.id}, ${key}`;

            switch (action?.type) {
              case "move":
                expect(effect, where).toEqual({ active: action.to });
                break;
              case "expand":
                expect(effect, where).toEqual({ active: row.node.id, toggles: "expands" });
                break;
              case "collapse":
                expect(effect, where).toEqual({ active: row.node.id, toggles: "collapses" });
                break;
              case "open":
                expect(effect, where).toEqual({ active: row.node.id, opens: true });
                break;
              default:
                expect(effect, where).toEqual({ active: row.node.id });
            }
          }
        }
      }
    }
  });

  it("take a scroll of the list for a move of the page only when the key moved to a row that was not whole in view", () => {
    const view = 700;
    const inView = { top: 33, bottom: 66 };
    const below = { top: 800, bottom: 833 };
    const shownAfter = { top: 667, bottom: 700 };
    const move = { active: "b" };

    // A move to a row whole in view leaves the scroll where it was; one to a row out of view leaves that row whole in it.
    expect(
      moveScrollProblem(
        "ArrowDown",
        move,
        true,
        { scrollTop: 0, target: inView },
        { scrollTop: 0, target: inView },
        view,
      ),
    ).toBeUndefined();
    expect(
      moveScrollProblem(
        "ArrowDown",
        move,
        true,
        { scrollTop: 0, target: inView },
        { scrollTop: 40, target: { top: -7, bottom: 26 } },
        view,
      ),
    ).toBe("ArrowDown moved the list from 0 to 40 px to a row that was whole in view");
    expect(
      moveScrollProblem(
        "End",
        move,
        true,
        { scrollTop: 0, target: below },
        { scrollTop: 133, target: shownAfter },
        view,
      ),
    ).toBeUndefined();
    expect(
      moveScrollProblem(
        "End",
        move,
        true,
        { scrollTop: 0, target: undefined },
        { scrollTop: 133, target: shownAfter },
        view,
      ),
    ).toBeUndefined();
    expect(
      moveScrollProblem("PageDown", move, true, { scrollTop: 0, target: below }, { scrollTop: 0, target: below }, view),
    ).toBe("PageDown left the row of b out of view, at 800 px");
    // No move, an expansion and the details leave the scroll where it was.
    for (const effect of [
      { active: "a" },
      { active: "a", toggles: "expands" as const },
      { active: "a", opens: true },
    ]) {
      expect(
        moveScrollProblem(
          "ArrowRight",
          effect,
          effect.toggles !== undefined || effect.opens !== undefined,
          { scrollTop: 66, target: inView },
          { scrollTop: 66, target: inView },
          view,
        ),
      ).toBeUndefined();
      expect(
        moveScrollProblem(
          "ArrowRight",
          effect,
          false,
          { scrollTop: 66, target: inView },
          { scrollTop: 106, target: inView },
          view,
        ),
      ).toBe("ArrowRight moved the list from 66 to 106 px with no move");
    }
    expect(
      moveScrollProblem(
        "Enter",
        { active: "a", opens: true },
        true,
        { scrollTop: 0, target: inView },
        { scrollTop: 40, target: inView },
        view,
      ),
    ).toBe("Enter moved the list from 0 to 40 px with no move");
  });

  it("wait for the answers of every list and get of the tree that the frame sent, and see a list of the Clusters among them", () => {
    const namespace = "freelens-capi-healthy";
    const api = "https://f.renderer.freelens.app/api-kube/apis";
    const clusters = `${api}/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/clusters`;
    const machines = `${api}/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machines`;
    const sent = [
      { method: "GET", url: clusters },
      { method: "GET", url: machines },
      { method: "GET", url: `${machines}?watch=1` },
      { method: "GET", url: `${api}/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-paused/machines` },
    ];

    expect(waitingReads(sent, [{ url: clusters, start: 120, end: 130 }], 100, namespace)).toEqual({
      waiting: [machines],
      clusters: true,
    });
    expect(
      waitingReads(
        sent,
        [
          { url: clusters, start: 120, end: 130 },
          { url: machines, start: 110, end: 300 },
        ],
        100,
        namespace,
      ),
    ).toEqual({ waiting: [], clusters: true });
    // An answer that started before the time is that of another request.
    expect(waitingReads(sent, [{ url: clusters, start: 90, end: 95 }], 100, namespace).waiting).toEqual([
      clusters,
      machines,
    ]);
    expect(waitingReads(sent.slice(1), [], 100, namespace).clusters).toBe(false);
  });

  it("find the first row in view, partly in view at the top included, and a row whole in view", () => {
    const rows = [
      { id: "c", top: 30, bottom: 63 },
      { id: "a", top: -40, bottom: -7 },
      { id: "b", top: -3, bottom: 30 },
    ];

    expect(firstInView(rows)?.id).toBe("b");
    expect(firstInView(rows.filter((row) => row.id !== "b"))?.id).toBe("c");
    expect(firstInView([])).toBeUndefined();
    expect(wholeInView({ top: 0, bottom: 33 }, 33)).toBe(true);
    expect(wholeInView({ top: -3, bottom: 30 }, 700)).toBe(false);
    expect(wholeInView({ top: 690, bottom: 723 }, 700)).toBe(false);
  });

  it("scroll the list so that the rows that go are above the first row in view, with the list short of its end, or say it cannot", () => {
    // 30 rows of 33 px in a list of 787 px, the scroll up to 203 px: the rows at 3 and 4 end at 165 px.
    expect(removalScroll([3, 4], 990, 787, 33)).toBe(176);
    // Short of its end by one pixel at least, where the browser would take the scroll back as the page does.
    expect(removalScroll([3, 4], 990, 815, 33)).toBe(174);
    expect(removalScroll([3, 4], 990, 820, 33)).toBe(169);
    // A list too tall to hold the rows that go above its view and stay short of its end.
    expect(removalScroll([3, 4], 990, 825, 33)).toBeUndefined();
    expect(removalScroll([3], 957, 787, 33)).toBe(143);
    expect(removalScroll([], 957, 787, 33)).toBeUndefined();
  });

  it("report the rows drawn before a refresh that a record after it does not hold", () => {
    expect(
      rowsLost(
        ["a", "b"],
        [
          { at: 1, ids: ["a", "b", "c"] },
          { at: 2, ids: ["b", "a"] },
        ],
      ),
    ).toEqual([]);
    expect(
      rowsLost(
        ["a", "b"],
        [
          { at: 1, ids: ["a"] },
          { at: 2, ids: ["a", "b"] },
        ],
      ),
    ).toEqual(["b"]);
    expect(rowsLost(["a", "b"], [])).toEqual([]);
  });

  it("read the rows drawn in the tree of accessibility as rows of the treegrid, and report those that are not", () => {
    const titles = ["Name", "Replicas"];
    const ax = (nodeId: string, role: string, extra: Partial<AxNode> = {}): AxNode => ({
      nodeId,
      ignored: false,
      role: { value: role },
      ...extra,
    });
    const cell = (nodeId: string, role = "gridcell", name = "") => ax(nodeId, role, { name: { value: name } });
    const row = (nodeId: string, backend: number, level: number, cells: string[]) =>
      ax(nodeId, "row", {
        backendDOMNodeId: backend,
        childIds: cells,
        properties: [{ name: "level", value: { value: level } }],
      });
    const tree = (owned: string[], listChildren: string[] = []): AxNode[] => [
      ax("1", "treegrid", { childIds: ["2", "h", ...owned] }),
      ax("2", "generic", { childIds: ["3"] }),
      ax("3", "list", { childIds: listChildren }),
      ax("h", "row", { childIds: ["h1", "h2"] }),
      cell("h1", "columnheader", "Name"),
      cell("h2", "columnheader", "Replicas"),
      row("r1", 11, 1, ["c1", "c2"]),
      cell("c1"),
      cell("c2"),
      row("r2", 12, 2, ["c3", "c4"]),
      cell("c3"),
      cell("c4"),
    ];
    const ids = new Map([
      [11, "capi-tree-row-a"],
      [12, "capi-tree-row-b"],
    ]);
    const drawn = [
      { id: "capi-tree-row-a", level: 1 },
      { id: "capi-tree-row-b", level: 2 },
    ];

    expect(accessibilityOfTree(tree(["r1", "r2"]), ids, drawn, titles)).toEqual({
      problems: [],
      list: "a node with the role list, not ignored, with 0 children",
    });
    // A row that the list holds, as with no `aria-owns`, a level that differs, and a cell that is no gridcell.
    expect(accessibilityOfTree(tree(["r1"], ["r2"]), ids, drawn, titles).problems).toEqual([
      "capi-tree-row-b: a row of list, not of the treegrid",
    ]);
    expect(
      accessibilityOfTree(tree(["r1", "r2"]), ids, [drawn[0], { ...drawn[1], level: 3 }], titles).problems,
    ).toEqual(["capi-tree-row-b: the level 2, expected 3"]);
    expect(
      accessibilityOfTree(
        tree(["r1", "r2"]).map((node) => (node.nodeId === "c4" ? cell("c4", "cell") : node)),
        ids,
        drawn,
        titles,
      ).problems,
    ).toEqual(["capi-tree-row-b: its cells are gridcell, cell, expected 2 gridcells"]);
    // A row with fewer gridcells than the columns, all of them gridcells.
    expect(
      accessibilityOfTree(
        tree(["r1", "r2"]).map((node) => (node.nodeId === "r2" ? { ...node, childIds: ["c3"] } : node)),
        ids,
        drawn,
        titles,
      ).problems,
    ).toEqual(["capi-tree-row-b: its cells are gridcell, expected 2 gridcells"]);
    expect(
      accessibilityOfTree(tree(["r1", "r2"]), ids, [...drawn, { id: "capi-tree-row-c", level: 1 }], titles).problems,
    ).toEqual(["capi-tree-row-c: no node of the tree of accessibility"]);
    expect(accessibilityOfTree(tree(["r1", "r2"]), ids, drawn, ["Name", "Version"]).problems).toEqual([
      "The header holds columnheader Name, columnheader Replicas",
    ]);
    expect(
      accessibilityOfTree(
        tree(["r1", "r2"]).filter((node) => node.nodeId !== "h"),
        ids,
        drawn,
        titles,
      ).problems,
    ).toEqual(["The tree of accessibility holds 0 rows of columnheaders"]);
    expect(accessibilityOfTree([], ids, drawn, titles).problems).toEqual([
      "The tree of accessibility holds 0 treegrids",
    ]);
  });

  it("take for a write of the frame a request to a group of the tree that is not a GET", () => {
    const api = "https://f.renderer.freelens.app/api-kube";
    const requests = [
      { method: "GET", url: `${api}/apis/cluster.x-k8s.io/v1beta2/namespaces/a/machines?watch=1` },
      { method: "PATCH", url: `${api}/apis/cluster.x-k8s.io/v1beta2/namespaces/a/machines/m` },
      { method: "DELETE", url: `${api}/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/a/devmachines/m` },
      { method: "POST", url: `${api}/apis/ipam.cluster.x-k8s.io/v1beta2/namespaces/a/ipaddressclaims` },
      { method: "PUT", url: `${api}/apis/apiextensions.k8s.io/v1/customresourcedefinitions/x` },
      { method: "POST", url: `${api}/apis/authorization.k8s.io/v1/selfsubjectaccessreviews` },
      { method: "PATCH", url: `${api}/api/v1/namespaces/a/pods/p` },
    ];

    expect(writesOfTheFrame(requests).map((request) => request.method)).toEqual(["PATCH", "DELETE", "POST", "PUT"]);
    expect(readsAGroupOfTheTree(`${api}/apis/addons.cluster.x-k8s.io/v1beta2/clusterresourcesets`)).toBe(true);
    expect(readsAGroupOfTheTree(`${api}/apis/cluster.x-k8s.io.example/v1/x`)).toBe(false);
  });

  it("leave out, for the walk of the pass alone, the question that each opened confirmation asks about a permission, and no other request (SPEC-0018, G6; SPEC-0007, Safety)", () => {
    const api = "https://f.renderer.freelens.app/api-kube";
    const ask = { method: "POST", url: `${api}/apis/authorization.k8s.io/v1/selfsubjectaccessreviews` };
    const metrics = { method: "POST", url: "https://f.renderer.freelens.app/api/metrics?step=60" };
    const get = { method: "GET", url: `${api}/apis/cluster.x-k8s.io/v1beta2/machinedeployments` };

    expect(writesOfTheWalk([get, metrics, ask], 1)).toEqual([]);
    // The other sessions count it.
    expect(writesOfAnyGroup([get, metrics, ask])).toEqual([ask]);
    // One question for each confirmation, and none without one.
    expect(writesOfTheWalk([ask, ask], 2)).toEqual([]);
    expect(writesOfTheWalk([ask, get, ask], 1)).toEqual([ask]);
    expect(writesOfTheWalk([ask], 0)).toEqual([ask]);

    for (const other of [
      { ...ask, method: "PUT" },
      { ...ask, method: "PATCH" },
      { ...ask, url: `${api}/apis/authorization.k8s.io/v1/subjectaccessreviews` },
      { ...ask, url: `${api}/apis/authorization.k8s.io/v1/namespaces/a/localsubjectaccessreviews` },
      { ...ask, url: `${ask.url}/one` },
      { ...ask, url: "https://f.renderer.freelens.app/apis/authorization.k8s.io/v1/selfsubjectaccessreviews" },
      { method: "PATCH", url: `${api}/apis/cluster.x-k8s.io/v1beta2/namespaces/a/machinedeployments/m` },
    ]) {
      expect(writesOfTheWalk([other, ask], 1), `${other.method} ${other.url}`).toEqual([other]);
      expect(writesOfAnyGroup([other])).toEqual([other]);
    }
  });

  it("the group of the TenantControlPlanes of Kamaji is among those that the tree reads, so that a write to it is found (SPEC-0028, P16, Safety)", () => {
    const api = "https://c.renderer.freelens.app:1/api-kube";
    const tenants = `${api}/apis/kamaji.clastix.io/v1alpha1/namespaces/a/tenantcontrolplanes`;

    expect(readsAGroupOfTheTree(tenants)).toBe(true);
    expect(readsAGroupOfTheTree(`${api}/apis/other-kamaji.clastix.io.example/v1/x`)).toBe(false);
    expect(
      writesOfTheFrame([
        { method: "GET", url: tenants },
        { method: "GET", url: `${tenants}?watch=1` },
        { method: "PATCH", url: `${tenants}/t` },
      ]).map((request) => request.method),
    ).toEqual(["PATCH"]);
  });

  it("take for a write of the frame a request to the Events of the core group that is not a GET, and leave the rest of that group to the check of any group (SPEC-0017, Safety)", () => {
    const api = "https://c.renderer.freelens.app:1/api-kube/api/v1";
    const events = `${api}/namespaces/a/events`;
    const writes = [
      { method: "POST", url: events },
      { method: "PATCH", url: `${events}/e?fieldManager=x` },
      { method: "DELETE", url: `${events}/e` },
      { method: "DELETE", url: `${api}/events` },
    ];

    expect(writesOfTheFrame(writes)).toEqual(writes);
    expect(
      writesOfTheFrame([
        { method: "GET", url: events },
        { method: "GET", url: `${events}?watch=1&fieldSelector=type%3DWarning` },
        { method: "POST", url: `${api}/namespaces/a/pods` },
        { method: "DELETE", url: `${api}/namespaces/events` },
        { method: "PATCH", url: `${api}/namespaces/a/configmaps/events` },
      ]),
    ).toEqual([]);
    // The first rows of the tree never wait for its events (P8), so they are no group of its first loads.
    expect(readsAGroupOfTheTree(events)).toBe(false);
  });
});

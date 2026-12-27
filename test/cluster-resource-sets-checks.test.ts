// What the session of the ClusterResourceSets expects of its objects and decides from what it reads in Freelens, with no
// app (SPEC-0014, "In Freelens", cases 1 and 2; P2, P5 to P8, "Safety"): the rows and the details that it works out from
// the objects are those of a table written by hand and those that the model of the views gives, and each check passes
// on what the session expects and says each thing that differs.

import { describe, expect, it } from "vitest";
import { CAPTURE_TIME } from "../e2e/scripts/fixtures.mts";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, ADD_ON_SETS, addOnObjects } from "../integration/__tests__/add-on-objects";
import {
  addOnsDoorWords,
  CLUSTER_RESOURCE_SET_NODE_SECTIONS,
  CLUSTER_RESOURCE_SET_PANEL_SECTIONS,
  CLUSTER_RESOURCE_SET_SECTIONS,
  clustersSortProblems,
  configMapRequests,
  expectedClusterResourceSets,
  inTheDefaultOrder,
  inTheTreeOf,
  keptSetsProblems,
  neverShownProblems,
  STRATEGY_TOOLTIPS,
  setDetailsProblems,
  setListProblems,
  setRowProblems,
  setsRequestProblems,
  setTablesProblems,
} from "../integration/__tests__/cluster-resource-sets-checks";
import { readsOf } from "../integration/__tests__/machines-checks";
import { rowCells } from "../src/common/views/cluster-resource-set-cells";
import { clusterResourceSetDetailsOf } from "../src/common/views/cluster-resource-set-details";
import { clusterResourceSetRowOf, indexContext, StatusMemo } from "../src/common/views/context";
import { CAPTURE } from "./fixture-sets";
import { READ_NO_DEPLOYMENT } from "./provider-sources";

import type { ExpectedClusterResourceSet } from "../integration/__tests__/cluster-resource-sets-checks";
import type {
  ReadClusterResourceSetDetails,
  ReadClusterResourceSetRow,
  ReadSetCluster,
  ReadSetTables,
} from "../integration/__tests__/cluster-resource-sets-page";
import type { RecordedRequest } from "../integration/__tests__/request-checks";
import type { Time } from "../src/common/views/cluster-cells";

type SetName = (typeof ADD_ON_SETS)[number];

const { a, b, c } = ADD_ON_CLUSTERS;
const NETWORK_ID = "ConfigMap/network-manifests";
const OBJECTS = addOnObjects();
const EXPECTED = expectedClusterResourceSets(OBJECTS);

function expectedOf(name: SetName): ExpectedClusterResourceSet {
  const found = EXPECTED.find((set) => set.name === name);

  if (found === undefined) throw new Error(`No ClusterResourceSet ${name}`);
  return found;
}

const addressOf = (name: string) => `${ADD_ON_NAMESPACE}/${name}`;

// The row that a page would show for an expectation.
function readOf(
  expected: ExpectedClusterResourceSet,
  change: Partial<ReadClusterResourceSetRow> = {},
): ReadClusterResourceSetRow {
  const { name, namespace, clusters, resources, strategy, health, stale, status } = expected;

  return {
    ...{ name, namespace, clusters, resources, strategy, health, stale, status },
    activities: expected.activities.map((word) => ({ word, state: "", tone: word === "Idle" ? "info" : "terminated" })),
    ...change,
  };
}

// The rows that the page would show, in the default order of the list.
const readRows = () =>
  inTheDefaultOrder(EXPECTED).map((address) => readOf(expectedOf(address.slice(address.indexOf("/") + 1) as SetName)));

// The row of a set as the model of the views builds it from the objects, each time of the capture.
function modelRowOf(name: SetName) {
  const items = (kind: string) => OBJECTS.filter((object) => object.kind === kind) as never[];
  const none = { key: undefined, items: [] };
  const index = indexContext({
    reads: readsOf(["Cluster", "ClusterResourceSet", "ClusterResourceSetBinding"], OBJECTS, CAPTURE),
    clusters: { key: "Cluster", items: items("Cluster") },
    clusterClasses: none,
    machines: none,
    machineSets: none,
    machineDeployments: none,
    machinePools: none,
    healthChecks: none,
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
    addOns: {
      sets: { key: "ClusterResourceSet", items: items("ClusterResourceSet") },
      bindings: { key: "ClusterResourceSetBinding", items: items("ClusterResourceSetBinding") },
    },
  });
  const set = index.objects.addOns?.sets.items.find((each) => each.metadata?.name === name);

  if (set === undefined) throw new Error(`The index holds no ClusterResourceSet ${name}`);
  return clusterResourceSetRowOf(index, set, CAPTURE, new StatusMemo());
}

describe("the rows that the session works out from its objects (SPEC-0014, P2, P5, P6)", () => {
  const COULD_NOT_APPLY = "A resource could not be applied to a workload cluster";

  it.each<[SetName, string, string, string, string]>([
    ["complete", "2 of 2", "Idle", "Healthy", "Applied"],
    ["missing", "0 of 2", "Idle", "Degraded", "A resource missing"],
    ["apply-failed", "1 of 2", "Idle", "Unhealthy", COULD_NOT_APPLY],
    ["unreadable", "0 of 2", "Idle", "Unknown", "A resource not applied"],
    ["wrong-type", "0 of 1", "Idle", "Unhealthy", "A Secret is not of the type addons.cluster.x-k8s.io/resource-set"],
    ["read-failed", "0 of 1", "Idle", "Unhealthy", "A resource could not be read"],
    ["unreachable", "0 of 1", "Idle", "Unhealthy", "A workload cluster could not be reached"],
    ["left-behind", "0", "Idle", "Unhealthy", "It reaches no Cluster"],
    ["stale", "1 of 1", "Idle", "Healthy", "Applied"],
    ["no-selector", "0", "Idle", "Unknown", "It reaches no Cluster"],
    ["paused", "0 of 1", "Paused", "Unknown, stale", "N/A"],
    ["reconcile", "2 of 2", "Idle", "Healthy", "Applied"],
    ["deleting", "1 of 1", "Deleting", "N/A", "Applied"],
  ])("%s: %s, %s, %s, %s", (name, clusters, activities, condition, status) => {
    const set = expectedOf(name);

    expect([set.clusters, set.activities.join(", "), `${set.health}${set.stale ? ", stale" : ""}`, set.status]).toEqual(
      [clusters, activities, condition, status],
    );
  });

  it("are one for each ClusterResourceSet of the objects, with its resources and its strategy", () => {
    expect(EXPECTED.map((set) => set.name)).toEqual([...ADD_ON_SETS]);
    expect(EXPECTED.filter((set) => set.resources === "2").map((set) => set.name)).toEqual(["complete", "missing"]);
    expect(EXPECTED.filter((set) => set.strategy === "Reconcile").map((set) => set.name)).toEqual(["reconcile"]);
  });

  it("say in the tooltip of the Clusters which are not complete, how many are no longer reached, and that none is", () => {
    expect(expectedOf("complete").clustersTooltip).toEqual([]);
    expect(expectedOf("missing").clustersTooltip).toEqual([`Not every resource applied: ${a} and ${b}`]);
    expect(expectedOf("stale").clustersTooltip).toEqual(["It no longer reaches 1 Cluster"]);
    expect(expectedOf("left-behind").clustersTooltip).toEqual(["It reaches no Cluster"]);
  });

  it("are of the Clusters that they select and of those whose binding names them (P5)", () => {
    const of = (cluster: string) => EXPECTED.filter((set) => set.of.includes(cluster)).map((set) => set.name);

    expect(of(a)).toEqual([
      ...["complete", "missing", "apply-failed", "unreadable", "wrong-type", "read-failed"],
      ...["stale", "paused", "reconcile", "deleting"],
    ]);
    expect(of(b)).toEqual(["complete", "missing", "apply-failed", "unreadable", "unreachable", "reconcile"]);
    expect(of(c)).toEqual(["stale"]);
  });

  it("refuse a selector with expressions, which they do not read", () => {
    const objects = addOnObjects();
    const set = objects.find((object) => object.metadata.name === "complete");

    (set?.spec as { clusterSelector: object }).clusterSelector = { matchExpressions: [] };
    expect(() => expectedClusterResourceSets(objects)).toThrow("The selector of complete has expressions");
  });

  it.each([...ADD_ON_SETS])("are what the model and the cells of the page give: %s", (name) => {
    const row = modelRowOf(name);
    const cells = rowCells(row);
    const expected = expectedOf(name);

    expect(cells.clusters.tooltip).toEqual(expected.clustersTooltip);
    expect(-cells.clusters.sort).toBeCloseTo(expected.notComplete);
    expect(
      setRowProblems(
        {
          name,
          namespace: ADD_ON_NAMESPACE,
          clusters: cells.clusters.text,
          resources: cells.resources.text,
          strategy: cells.strategy.text,
          activities: cells.activity.marks.map(({ word, state, tone }) => ({ word, state: state ?? "", tone })),
          health: cells.condition.mark?.word ?? "N/A",
          // The page draws the mark beside the word of a health alone.
          stale: cells.condition.mark !== undefined && cells.condition.stale.length > 0,
          status: cells.status.text,
        },
        expected,
      ),
    ).toEqual([]);
  });
});

describe("the list that the session reads", () => {
  const full = expectedOf("apply-failed");

  it("has no problem when each row reads as its expectation, in the default order", () => {
    expect(setListProblems(readRows(), EXPECTED)).toEqual([]);
  });

  it.each<[string, Partial<ReadClusterResourceSetRow>, string]>([
    ["the Clusters", { clusters: "2 of 2" }, 'the Clusters reads "2 of 2", expected "1 of 2"'],
    ["the Resources", { resources: "0" }, 'the Resources reads "0", expected "1"'],
    ["the Strategy", { strategy: "N/A" }, 'the Strategy reads "N/A", expected "ApplyOnce"'],
    ["the Condition", { health: "Healthy" }, 'the Condition reads "Healthy", expected "Unhealthy"'],
    ["the mark stale", { stale: true }, "the Condition is marked stale"],
    [
      "the Status",
      { status: "Failed to apply" },
      'the Status reads "Failed to apply", expected "A resource could not be applied to a workload cluster"',
    ],
    ["the activities", { activities: [] }, 'the activities reads "", expected "Idle"'],
  ])("says that %s of a row differs", (_what, change, problem) => {
    const rows = readRows().map((row) => (row.name === full.name ? { ...row, ...change } : row));

    expect(setListProblems(rows, EXPECTED)).toEqual([`${full.name}: ${problem}`]);
  });

  it("says a row that is missing, one that no object gives and one out of its place", () => {
    const [first, second, ...others] = readRows();

    expect(setListProblems([second, ...others], EXPECTED)).toEqual([`${addressOf(first.name)} is not listed`]);
    expect(setListProblems([first, second, ...others, { ...first, name: "zzz" }], EXPECTED)).toEqual([
      `${addressOf("zzz")} is listed and not expected`,
    ]);
    expect(setListProblems([second, first, ...others], EXPECTED)).toHaveLength(2);
  });

  it("keeps under a search or a chip the sets expected, in any order, and says one more and one less", () => {
    const kept = [expectedOf("stale"), expectedOf("complete")];

    expect(keptSetsProblems([addressOf("stale"), addressOf("complete")], kept)).toEqual([]);
    expect(keptSetsProblems([addressOf("complete"), addressOf("paused")], kept)).toEqual([
      `${addressOf("stale")} is not listed`,
      `${addressOf("paused")} is listed and not expected`,
    ]);
  });

  it("is sorted by its Clusters when no row comes after one that is more complete, whatever the order of two alike", () => {
    const sorted = (["unreadable", "missing", "paused", "apply-failed", "stale", "left-behind"] as const).map(
      addressOf,
    );

    expect(clustersSortProblems(sorted, EXPECTED)).toEqual([]);
    expect(clustersSortProblems([...sorted].reverse(), EXPECTED)).toEqual([
      `${addressOf("apply-failed")}, not complete in 1, comes after ${addressOf("stale")}, not complete in 0`,
      `${addressOf("missing")}, not complete in 2, comes after ${addressOf("paused")}, not complete in 1`,
    ]);
    // The default order of the list is not that of its Clusters, so the check of the session can fail.
    expect(clustersSortProblems(inTheDefaultOrder(EXPECTED), EXPECTED)).not.toEqual([]);
    expect(clustersSortProblems([addressOf("other")], EXPECTED)).toEqual([
      `${addressOf("other")} is listed and not expected`,
    ]);
  });
});

// The details that a view would show of an expectation, `since` seconds after the objects were applied.
function tablesRead(name: SetName, since = 0, change: Partial<ReadSetTables> = {}): ReadSetTables {
  const { tables } = expectedOf(name);
  const age = (seconds: number | undefined) => (seconds === undefined ? "" : `${seconds + since}s`);

  return {
    issues: tables.issues ?? null,
    lastFailure:
      tables.lastFailure === undefined
        ? null
        : `${tables.lastFailure}, reported 5m ago. The controller logs hold the error.`,
    selector: tables.selector,
    strategy: tables.strategy.join(": "),
    clusters: tables.clusters.map((row) => ({
      name: row.name,
      reached: `${row.reached}${row.reachedRemark}`,
      applied: `${row.applied}${row.appliedWhy}`,
      lastTry: row.lastTry === undefined ? "N/A" : age(row.lastTry),
      opens: [],
      lines: row.lines.map((line) => ({
        resource: line.resource,
        text: `${line.resource.replace("/", " ")} ${line.words} ${age(line.age)}`.trim(),
      })),
    })),
    none: tables.none ?? null,
    notSelected: tables.notSelected ?? null,
    folded: null,
    inTree: null,
    unread: null,
    resources: tables.resources.map(({ resource, appliedTo = "" }) => ({
      resource,
      text: `${resource.replace("/", " ")} ${appliedTo}`.trim(),
    })),
    ...change,
  };
}

describe("the details that the session works out from its objects (SPEC-0014, P5 to P8)", () => {
  // Each Cluster of the table: its name, Reached, Applied, the age of the last try, and its resources with their words.
  const said = (name: SetName) =>
    expectedOf(name).tables.clusters.map(
      (row) =>
        `${row.name}: ${row.reached}, ${row.applied}, ${row.lastTry ?? "N/A"}; ${row.lines.map((line) => `${line.resource} ${line.words} ${line.age ?? ""}`.trim()).join("; ")}`,
    );
  const MISSING = "in no binding of this Cluster";
  const [NETWORK, STORAGE, REGISTRY] = [
    "ConfigMap/network-manifests",
    "ConfigMap/storage-manifests",
    "Secret/registry-manifests",
  ];

  it.each<[SetName, string[]]>([
    [
      "complete",
      [
        `${a}: Selected, 2 of 2, 1505; ${NETWORK} applied 1510; ${REGISTRY} applied 1505`,
        `${b}: Selected, 2 of 2, 1500; ${NETWORK} applied 1502; ${REGISTRY} applied 1500`,
      ],
    ],
    [
      "missing",
      [
        `${a}: Selected, 1 of 2, 1410; ${NETWORK} applied 1410; ${STORAGE} ${MISSING}`,
        `${b}: Selected, 1 of 2, 1400; ${NETWORK} applied 1400; ${STORAGE} ${MISSING}`,
      ],
    ],
    // The Cluster not complete first, though its name comes after.
    [
      "apply-failed",
      [
        `${b}: Selected, 0 of 1, 90; ${NETWORK} not applied, last tried 90`,
        `${a}: Selected, 1 of 1, 1310; ${NETWORK} applied 1310`,
      ],
    ],
    [
      "unreadable",
      [
        `${a}: Selected, 0 of 1, 120; ${STORAGE} not applied, last tried 120`,
        `${b}: Selected, 0 of 1, 110; ${STORAGE} not applied, last tried 110`,
      ],
    ],
    ["wrong-type", [`${a}: Selected, Nothing recorded, N/A; `]],
    ["unreachable", [`${b}: Selected, 0 of 1, N/A; ${NETWORK} ${MISSING}`]],
    ["left-behind", []],
    // The Cluster that it no longer selects before the one that is complete.
    [
      "stale",
      [
        `${c}: No longer selected, 0 of 1, 1700; ${NETWORK} ${MISSING}; ${STORAGE} no longer named by the set`,
        `${a}: Selected, 1 of 1, 900; ${NETWORK} applied 900`,
      ],
    ],
    ["no-selector", []],
  ])("%s: the Clusters of its table and their resources", (name, rows) => {
    expect(said(name)).toEqual(rows);
  });

  it("count the issues, say the last failure, the selector, why a Cluster has nothing recorded and those not selected", () => {
    const of = (name: SetName) => expectedOf(name).tables;
    const why = (name: SetName) => of(name).clusters.map((row) => row.appliedWhy);

    expect(of("missing").issues).toBe("2 resources missing or not applied in 2 Clusters");
    expect(of("apply-failed").issues).toBe("1 resource missing or not applied in 1 Cluster");
    expect(of("stale").issues).toBeUndefined();
    expect(of("apply-failed").lastFailure).toBe("A resource could not be applied to a workload cluster");
    expect(of("complete").lastFailure).toBeUndefined();
    expect(of("no-selector").selector).toBe("None: it selects no Cluster");
    expect(of("complete").selector).toBe("test-environment.freelens.app/add-ons=true");
    expect(why("wrong-type")).toEqual(["A Secret is not of the type addons.cluster.x-k8s.io/resource-set"]);
    expect(why("read-failed")).toEqual(["A resource could not be read"]);
    expect(why("paused")).toEqual(["The ClusterResourceSet is paused: it applies nothing until it is resumed."]);
    expect(why("unreachable")).toEqual([""]);
    expect(of("no-selector").none).toBe("It reaches no Cluster");
    expect(of("no-selector").notSelected).toBe(`Not selected in this namespace: ${a}, ${b} and ${c}`);
    expect(of("stale").notSelected).toBe(`Not selected in this namespace: ${b}`);
    expect(of("missing").resources.map(({ appliedTo }) => appliedTo)).toEqual([
      "applied to 2 of 2 Clusters",
      "applied to 0 of 2 Clusters",
    ]);
    expect(of("stale").resources.map(({ appliedTo }) => appliedTo)).toEqual(["applied to 1 of 1 Cluster"]);
    expect(of("left-behind").resources.map(({ appliedTo }) => appliedTo)).toEqual([undefined]);
  });

  it.each([...ADD_ON_SETS])("are what the model of the details gives: %s", (name) => {
    const details = clusterResourceSetDetailsOf(modelRowOf(name), {
      clustersOfNamespace: OBJECTS.filter((object) => object.kind === "Cluster") as never[],
      inTree: false,
    });
    const age = (since: Time | undefined) =>
      since?.state === "written" ? `${(Date.parse(CAPTURE_TIME) - Date.parse(since.text)) / 1000}s` : "";
    const { status, selection, clusters, resources } = details;

    expect(clusters).toMatchObject({ pending: false, folded: [], unread: [] });
    expect(details.inTree).toBe(false);
    expect(selection.strategy.tooltip).toEqual(STRATEGY_TOOLTIPS[selection.strategy.text]);
    expect(clusters.rows.flatMap((row) => row.resources.flatMap((line) => line.tooltip))).toEqual(
      expectedOf(name).tables.clusters.flatMap((row) => row.lines.flatMap((line) => line.tooltip ?? [])),
    );
    expect(
      setTablesProblems(
        {
          issues: status.issuesCounted ?? null,
          lastFailure:
            status.lastFailure === undefined
              ? null
              : `${status.lastFailure.words}, reported ${age(status.lastFailure.since)}. The controller logs hold the error.`,
          selector: selection.selector,
          strategy: `${selection.strategy.text}, ${selection.strategy.sentence}`,
          clusters: clusters.rows.map(
            (row): ReadSetCluster => ({
              name: row.name,
              reached: `${row.reached.text}${row.reachedRemark ?? ""}`,
              applied: `${row.applied.text}${row.appliedWhy ?? ""}`,
              lastTry: age(row.lastTry) || "N/A",
              opens: [],
              lines: row.resources.map((line) => ({
                resource: `${line.kind}/${line.name}`,
                text: `${line.kind} ${line.name} ${line.text} ${age(line.since)}`,
              })),
            }),
          ),
          none: clusters.none ?? null,
          notSelected: clusters.notSelected ?? null,
          folded: null,
          inTree: null,
          unread: null,
          resources: resources.map(({ kind, name, appliedTo = "" }) => ({
            resource: `${kind}/${name}`,
            text: `${kind} ${name} ${appliedTo}`,
          })),
        },
        expectedOf(name),
        0,
      ),
    ).toEqual([]);
  });
});

describe("the tables of the details that the session reads (SPEC-0014, P5 to P8)", () => {
  const failed = expectedOf("apply-failed");
  const [notApplied, applied] = tablesRead("apply-failed").clusters;
  const withRow = (change: Partial<ReadSetCluster>) =>
    tablesRead("apply-failed", 0, { clusters: [{ ...notApplied, ...change }, applied] });

  it.each([...ADD_ON_SETS])("have no problem when they read as %s is expected, also some minutes later", (name) => {
    expect(setTablesProblems(tablesRead(name), expectedOf(name), 0)).toEqual([]);
    expect(setTablesProblems(tablesRead(name, 200), expectedOf(name), 200)).toEqual([]);
  });

  it.each<[string, ReadSetTables, string]>([
    ["the issues", tablesRead("apply-failed", 0, { issues: null }), "apply-failed: the issues: null, expected"],
    [
      "a last failure that is not there",
      tablesRead("apply-failed", 0, { lastFailure: null }),
      'the last failure: null, expected "A resource could not be applied',
    ],
    [
      "another last failure",
      tablesRead("apply-failed", 0, { lastFailure: "A resource could not be read, reported 5m ago" }),
      "apply-failed: the last failure: ",
    ],
    ["the selector", tablesRead("apply-failed", 0, { selector: "a=b" }), 'the selector: "a=b", expected'],
    ["the strategy", tablesRead("apply-failed", 0, { strategy: "Reconcile" }), 'the strategy: "Reconcile", expected'],
    ["the sentence of the strategy", tablesRead("apply-failed", 0, { strategy: "ApplyOnce" }), "the strategy: "],
    ["the order of the Clusters", tablesRead("apply-failed", 0, { clusters: [applied, notApplied] }), "in this order"],
    ["no Cluster", tablesRead("apply-failed", 0, { clusters: [] }), "the Clusters are none, expected"],
    ["Clusters not selected", tablesRead("apply-failed", 0, { notSelected: null }), "the Clusters not selected: null"],
    ["words for no Cluster", tablesRead("apply-failed", 0, { none: "It reaches no Cluster" }), "words for no Cluster"],
    ["a button of folded Clusters", tablesRead("apply-failed", 0, { folded: "6 Clusters" }), "the button of the comp"],
    ["the line of the tree", tablesRead("apply-failed", 0, { inTree: "counted" }), "the line of the tree"],
    ["a kind not read", tablesRead("apply-failed", 0, { unread: "Clusters" }), "the kinds not read"],
    ["the resources", tablesRead("apply-failed", 0, { resources: [] }), "the Resources: "],
    ["Reached", withRow({ reached: "Being deleted" }), `on ${b}: Reached says "Being deleted", expected "Selected"`],
    ["Applied", withRow({ applied: "1 of 1" }), `on ${b}: Applied says "1 of 1", expected "0 of 1"`],
    ["the last try", withRow({ lastTry: "N/A" }), `on ${b}: Last try says "N/A", expected an age of 90 s`],
    ["an older last try", withRow({ lastTry: "21m" }), `on ${b}: Last try says "21m", expected an age of 90 s`],
    ["a younger last try", withRow({ lastTry: "10s" }), `on ${b}: Last try says "10s", expected an age of 90 s`],
    ["a resource with no line", withRow({ lines: [] }), "the resources are none, expected ConfigMap/network-manifests"],
    [
      "the words of a resource",
      withRow({ lines: [{ resource: NETWORK_ID, text: "ConfigMap network-manifests applied 90s" }] }),
      'the line of ConfigMap/network-manifests says "ConfigMap network-manifests applied 90s", expected "not applied, last tried" and an age of 90 s',
    ],
    [
      "the age of a resource",
      withRow({ lines: [{ resource: NETWORK_ID, text: "ConfigMap network-manifests not applied, last tried" }] }),
      "the line of ConfigMap/network-manifests says",
    ],
  ])("say %s that differs, and that alone", (_what, read, problem) => {
    const problems = setTablesProblems(read, failed, 0);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(problem);
  });

  it("say a last try and a last failure of a set that has none, and an age beside words that take none", () => {
    const [on] = tablesRead("wrong-type").clusters;
    const [entered] = tablesRead("unreachable").clusters;
    const missing = "in no binding of this Cluster";

    expect(
      setTablesProblems(
        tablesRead("wrong-type", 0, { clusters: [{ ...on, lastTry: "5m" }] }),
        expectedOf("wrong-type"),
        0,
      ),
    ).toEqual([`wrong-type on ${a}: Last try says "5m", expected "N/A"`]);
    expect(
      setTablesProblems(
        tablesRead("unreachable", 0, {
          clusters: [
            { ...entered, lines: [{ resource: NETWORK_ID, text: `ConfigMap network-manifests ${missing} 5m` }] },
          ],
        }),
        expectedOf("unreachable"),
        0,
      ),
    ).toEqual([
      `unreachable on ${b}: the line of ${NETWORK_ID} says "ConfigMap network-manifests ${missing} 5m", expected "${missing}"`,
    ]);
    expect(
      setTablesProblems(tablesRead("complete", 0, { lastFailure: "reported 5m ago" }), expectedOf("complete"), 0),
    ).toEqual(['complete: the last failure: "reported 5m ago", expected null']);
  });

  it("are, at the node of the tree, the row of its Cluster alone with the line that says so and no count of the others", () => {
    const node = inTheTreeOf(expectedOf("stale"), a);
    const words = "counted in this tree alone: the page Cluster Resource Sets shows every Cluster";
    const read = tablesRead("stale", 0, {
      clusters: tablesRead("stale").clusters.filter((row) => row.name === a),
      notSelected: null,
      inTree: words,
      resources: [{ resource: NETWORK_ID, text: "ConfigMap network-manifests" }],
    });

    expect(setTablesProblems(read, node, 0)).toEqual([]);
    expect(setTablesProblems({ ...read, inTree: null }, node, 0)).toEqual([
      `stale: the line of the tree: null, expected ${JSON.stringify(words)}`,
    ]);
    // What the page shows is not what the node shows: the row of the other Cluster is the first of its problems.
    expect(setTablesProblems(tablesRead("stale"), node, 0).join()).toContain(
      `the Clusters are ${c}, ${a}, expected ${a}`,
    );
    expect(() => inTheTreeOf(expectedOf("wrong-type"), b)).toThrow(`The set wrong-type is not of the Cluster ${b}`);
  });

  it("count behind the door of a Cluster one set, or more", () => {
    expect([1, 2].map(addOnsDoorWords)).toEqual(["1 ClusterResourceSet", "2 ClusterResourceSets"]);
  });

  it("take the ages as the host writes them, and no text that is none", () => {
    const at = (lastTry: string) =>
      setTablesProblems(
        tablesRead("complete", 0, {
          clusters: tablesRead("complete").clusters.map((row) => (row.name === a ? { ...row, lastTry } : row)),
        }),
        expectedOf("complete"),
        0,
      );

    // 1505 seconds.
    for (const age of ["25m", "25m 5s", "25m5s"]) expect(at(age), age).toEqual([]);
    for (const age of ["", "yesterday", "25", "1h25m"]) expect(at(age), age).toHaveLength(1);
  });
});

describe("the details that the session reads (SPEC-0014, 'The details of a ClusterResourceSet')", () => {
  const set = expectedOf("apply-failed");
  const read: ReadClusterResourceSetDetails = {
    sections: [...CLUSTER_RESOURCE_SET_SECTIONS],
    texts: {
      metadata: "Metadata",
      status: "Status Condition Unhealthy ResourcesApplied: False",
      selection: "Selection",
      clusters: "Clusters",
      resources: "Resources",
      conditions: "Conditions ResourcesApplied False, NotApplied Paused False, NotPaused",
      events: "Events",
    },
  };

  it("have no problem with every section once, the metadata first and the events last, which the panel leaves out", () => {
    const inPanel = { ...read, sections: ["status", "selection", "clusters", "resources", "conditions"] };

    expect(CLUSTER_RESOURCE_SET_SECTIONS.join(", ")).toBe(
      "metadata, status, selection, clusters, resources, conditions, events",
    );
    expect(CLUSTER_RESOURCE_SET_NODE_SECTIONS.join(", ")).toBe(
      "status, selection, clusters, resources, conditions, events",
    );
    expect(setDetailsProblems(read, set)).toEqual([]);
    expect(setDetailsProblems(inPanel, set, CLUSTER_RESOURCE_SET_PANEL_SECTIONS)).toEqual([]);
    expect(setDetailsProblems(read, set, CLUSTER_RESOURCE_SET_PANEL_SECTIONS)).toHaveLength(1);
  });

  it("say a section twice, one missing, the events that are not last, a health, what it rests on, and a condition", () => {
    const sections = (...names: string[]) => setDetailsProblems({ ...read, sections: names }, set);
    const inner = ["selection", "clusters", "resources"];
    const wanted = "expected metadata, status, selection, clusters, resources, conditions, events";

    expect(sections("metadata", "status", ...inner, "conditions", "conditions", "events")).toEqual([
      `apply-failed: the sections metadata, status, selection, clusters, resources, conditions, conditions, events, ${wanted}`,
    ]);
    expect(sections("metadata", "status", "conditions", "events")).toEqual([
      `apply-failed: the sections metadata, status, conditions, events, ${wanted}`,
    ]);
    expect(sections("metadata", "events", "status", ...inner, "conditions")).toHaveLength(1);
    expect(
      setDetailsProblems({ ...read, texts: { ...read.texts, status: "Healthy", conditions: "ResourcesApplied" } }, set),
    ).toEqual([
      'apply-failed: the section status does not say "Unhealthy"',
      'apply-failed: the section status does not say "ResourcesApplied: False"',
      'apply-failed: the section conditions does not say "Paused"',
    ]);
  });

  it("rest on a condition that is not written yet, and on none with its status for a set that is deleting", () => {
    expect(expectedOf("paused").restsOn).toBe("ResourcesApplied, not written yet");
    expect(expectedOf("deleting").restsOn).toBe("ResourcesApplied");
  });
});

describe("what no view shows, and what the page never asks for (SPEC-0014, 'Safety')", () => {
  it("says each marked message and each hash of a text once, those that the objects of the session hold among them", () => {
    const json = JSON.stringify(OBJECTS);

    expect(neverShownProblems("the list", "Applied, ConfigMap network-manifests")).toEqual([]);
    expect(neverShownProblems("the list", "error of the add-on: never-shown-missing never-shown-missing")).toEqual([
      "the list shows never-shown-missing",
    ]);
    expect(neverShownProblems("the details", "Hash sha256:0123ab")).toEqual(["the details shows sha256:0123ab"]);
    // Five messages and the one hash that every entry carries.
    expect(neverShownProblems("the objects", json)).toHaveLength(6);
  });

  const HOST = "https://127-0-0-1.renderer.freelens.app:9191/api-kube";
  const SETS = `/apis/addons.cluster.x-k8s.io/v1beta2/namespaces/${ADD_ON_NAMESPACE}/clusterresourcesets`;
  const request = (path: string, method = "GET"): RecordedRequest => ({ method, url: `${HOST}${path}`, at: 1 });
  const page = [
    request(SETS),
    request(`${SETS}?watch=1`),
    request(SETS.replace("clusterresourcesets", "clusterresourcesetbindings")),
    request(`/apis/cluster.x-k8s.io/v1beta2/namespaces/${ADD_ON_NAMESPACE}/clusters`),
    request(`/api/v1/namespaces/${ADD_ON_NAMESPACE}/events?fieldSelector=involvedObject.name%3Dconfigmaps`),
  ];

  it("finds nothing among the requests of the page", () => {
    expect(setsRequestProblems(page)).toEqual([]);
  });

  it.each([
    ["a write to a set", request(`${SETS}/complete`, "PATCH"), "The frame sent requests other than a GET"],
    [
      "a write to the core group",
      request(`/api/v1/namespaces/${ADD_ON_NAMESPACE}/events`, "POST"),
      "The frame sent requests other than a GET",
    ],
    ["a list of the Secrets", request(`/api/v1/namespaces/${ADD_ON_NAMESPACE}/secrets`), "The frame read a Secret"],
    ["a ConfigMap by its name", request("/api/v1/namespaces/x/configmaps/network"), "The frame read a ConfigMap"],
    ["the ConfigMaps of the whole cluster", request("/api/v1/configmaps?watch=1"), "The frame read a ConfigMap"],
    [
      "the sets at v1beta1",
      request(SETS.replace("v1beta2", "v1beta1")),
      "The frame asked for a kind of Cluster API at v1beta1",
    ],
    [
      "the KubeadmConfigs",
      request("/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/x/kubeadmconfigs"),
      "The frame asked for a KubeadmConfig",
    ],
    [
      "the KubeadmConfigTemplates",
      request("/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/x/kubeadmconfigtemplates"),
      "The frame asked for a template of the kubeadm providers",
    ],
  ])("says %s among them, with its line", (_what, planted, words) => {
    expect(setsRequestProblems([...page, planted])).toEqual([`${words}:\n${planted.method} ${planted.url}`]);
  });

  it("allows the kubeadm kinds outside of the page, as the tree of a Cluster reads them, and there no Secret", () => {
    const kubeadm = request("/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/x/kubeadmconfigs");
    const secret = request("/api/v1/namespaces/x/secrets");

    expect(setsRequestProblems([...page, kubeadm], page)).toEqual([]);
    expect(setsRequestProblems([...page, kubeadm], [...page, kubeadm])).toHaveLength(1);
    expect(setsRequestProblems([...page, secret], page)).toEqual([
      `The frame read a Secret:\n${secret.method} ${secret.url}`,
    ]);
  });

  it("does not take for a ConfigMap an object of another group or a parameter that names one", () => {
    expect(configMapRequests([...page, request("/apis/example.com/v1/configmaps")])).toEqual([]);
  });
});

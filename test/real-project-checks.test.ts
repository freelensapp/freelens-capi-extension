// What the sessions of the real tier compare (SPEC-0004, "With the real project"; SPEC-0005, "With the real project"),
// with no cluster: the row of a Cluster that `clusterctl describe cluster` prints, the counters of the details, the row
// that they give, summed as the project sums them (SPEC-0001, R4.21, R4.22), the lists of the Clusters that the page of
// the Sveltos extension sends without a watch, the tree that the tool prints with every row of an object shown,
// against the tree of the extension, the Machines that kubectl prints with `--output wide`, against the list and the
// details of the Machines (SPEC-0008, "With the real project"), a MachinePool as kubectl reads it with a jsonpath,
// against its row, its Machines, its health and the end of a scale of it (SPEC-0010, "With the real project"), the
// MachineDeployment and its MachineSets that kubectl and the tool print, against their rows, the details and the
// section Rollout, during a rollout and at its end (SPEC-0009, "With the real project"), a MachineHealthCheck as kubectl
// reads it, against its row and after a remediation (SPEC-0013, "With the real project"), and what kubectl and the tool
// print of a ClusterClass and of the topologies, against its row, its details and the section Topology (SPEC-0012,
// "With the real project"). The tables of the tool are written for these cases, in the layout of R4.21: the columns of
// R4.21, no border, and cells at least two spaces apart, each column as wide as its widest cell, a cell that the tool
// leaves empty with no mark in its place (internal/util/tree/tree.go:69-93). Those of kubectl are made below from their
// cells, as its printer aligns them. Every counter of a row, and of a sum, has a value of its own, so that two counters
// read in each other's place fail.

import { describe, expect, it } from "vitest";
import {
  ageBounds,
  CERTIFICATES_EXPIRY,
  CLASS_REFERENCES_PATH,
  CONTROL_PLANE_MACHINE_PATH,
  CONTROL_PLANE_PATH,
  certificatesDifference,
  checkOfWorkers,
  clusterClassDifferences,
  clusterListsBetween,
  clustersOfClass,
  controlPlaneDifferences,
  countersDifferences,
  countersOf,
  describedCluster,
  describedConditionType,
  describedControlPlaneDifferences,
  describedMachinesOf,
  describedSetsDifferences,
  describedTree,
  describedVersion,
  desiredProblem,
  HEALTH_CHECK_PATH,
  healthCheckDifferences,
  MACHINE_POOL_PATH,
  machineDifferences,
  machinePoolDifferences,
  memberDifferences,
  memberExpiryDifferences,
  namesDifferences,
  OWNED_MACHINE_PATH,
  objectOfNode,
  partPath,
  partsDifferences,
  poolHealthProblems,
  poolMachinesDifferences,
  printedClusterClasses,
  printedControlPlanes,
  printedHealthChecks,
  printedMachinePools,
  printedMembers,
  printedNames,
  printedOwnedMachines,
  printedParts,
  printedRollout,
  ROLLOUT_PATH,
  replicaCountersOf,
  replicaDetailDifferences,
  replicaRowDifferences,
  rolloutDifferences,
  rolloutEndProblems,
  rolloutReadProblems,
  scaleEndProblems,
  scaleOfRow,
  shownVersions,
  summaryConditionOf,
  summaryOf,
  summedCounters,
  TREE_FLAGS,
  treeDifferences,
  unhealthyChecks,
  unsettledCheck,
  unsettledRollout,
  unsettledWorkers,
  upgradePlanRows,
  wideMachineDeployments,
  wideMachineSets,
  wideMachines,
} from "../integration/__tests__/real-project-checks";

import type {
  DetailedMachine,
  ListedMachine,
  PoolEnd,
  PrintedPart,
  ReadNode,
  ShownControlPlane,
  ShownMachinePool,
  ShownMember,
  ShownPart,
  ShownReplicaRow,
  ShownRollout,
  WideMachine,
  WideMachineDeployment,
  WideMachineSet,
} from "../integration/__tests__/real-project-checks";

const HEADER =
  "NAME                                       REPLICAS  AVAILABLE  READY  UP TO DATE  STATUS  REASON     SINCE  MESSAGE";

function table(...rows: string[]): string {
  return [HEADER, ...rows, ""].join("\n");
}

describe("the row of a Cluster that clusterctl describe cluster prints (R4.21, R4.22)", () => {
  it("is the line of the Cluster, with the version of its topology, its counters, and the status and reason of Available", () => {
    const output = table(
      "Cluster default/workload-a, v1.37.0         5/6       4          3      2           True    Available  12m",
      // The prefixes of the tree, which clusterctl draws with the box drawing characters.
      "\u251c\u2500ClusterInfrastructure - DevCluster default/workload-a-x1",
      "\u2514\u2500Workers",
      "  \u2514\u2500MachineDeployment default/workload-a-md-0, v1.37.0  2/2  2  2  2  True  Available  10m",
    );

    expect(describedCluster(output, "default", "workload-a")).toEqual({
      replicas: "5/6",
      available: "4",
      ready: "3",
      upToDate: "2",
      status: "True",
      reason: "Available",
    });
  });

  it("is read without the colors of a terminal, the message of its first line left aside, and without a topology", () => {
    const output = table(
      "\u001b[1mCluster default/workload-b\u001b[0m  3/4  2  1  0  \u001b[32mTrue\u001b[0m  Available  3m  * ControlPlaneAvailable: ok",
    );

    expect(describedCluster(output, "default", "workload-b")).toEqual({
      replicas: "3/4",
      available: "2",
      ready: "1",
      upToDate: "0",
      status: "True",
      reason: "Available",
    });
  });

  it("is none for another Cluster, a Cluster of another namespace, or a row with a cell not written yet", () => {
    const output = table(
      "Cluster default/workload-ab, v1.37.0  3/3  3  3  3  True  Available  12m",
      "Cluster other/workload-a, v1.37.0  3/3  3  3  3  True  Available  12m",
      "Cluster default/workload-c, v1.37.0  0/1  1  1  False  NotAvailable  1m",
      "Cluster default/workload-d  1  1  1  True  Available  1m",
    );

    expect(describedCluster(output, "default", "workload-a")).toBeUndefined();
    expect(describedCluster(output, "default", "workload-c")).toBeUndefined();
    expect(describedCluster(output, "default", "workload-d")).toBeUndefined();
    expect(describedCluster("", "default", "workload-a")).toBeUndefined();
  });
});

describe("the counters of the details, summed as the project sums them (R4.22)", () => {
  it("reads each count with its label, N/A for one not written", () => {
    expect(countersOf("1 desired, 1 current, 0 ready, 1 available, N/A up to date")).toEqual(
      new Map<string, number | undefined>([
        ["desired", 1],
        ["current", 1],
        ["ready", 0],
        ["available", 1],
        ["up to date", undefined],
      ]),
    );
    expect(countersOf("")).toEqual(new Map());
  });

  it("refuses the text of the whole item of the drawer, which starts with its name, so that the first count is never lost", () => {
    // The host renders the name of an item of a drawer next to its value with nothing between them, so the text of the
    // whole item reads "Machines1 desired, ...": the session reads the value of the item alone.
    expect(() => countersOf("Machines1 desired, 1 current, 0 ready, 1 available, N/A up to date")).toThrow(
      /"Machines1 desired" of .* is not a count with its label/,
    );
  });

  it("gives the current of the desired, and the sum of each counter, a counter not written counting as zero", () => {
    const controlPlane = countersOf("3 desired, 3 current, 2 ready, 1 available, 0 up to date");
    const workers = countersOf("4 desired, 5 current, 4 ready, 3 available, N/A up to date");

    expect(summedCounters(controlPlane, workers)).toEqual({
      replicas: "8/7",
      available: "4",
      ready: "6",
      upToDate: "0",
    });
    expect(summedCounters(new Map(), new Map())).toEqual({ replicas: "", available: "", ready: "", upToDate: "" });
  });
});

describe("the summary of the details", () => {
  it("gives the status and the reason of Available", () => {
    expect(summaryOf("Available: True, Available since 26/11/2026, 10:04:00")).toEqual({
      status: "True",
      reason: "Available",
    });
    expect(summaryOf("Available: N/A, N/A")).toEqual({ status: "N/A", reason: "N/A" });
    expect(summaryOf("Health: Degraded")).toBeUndefined();
  });
});

describe("the lists of the Clusters that the page of the Sveltos extension sends without a watch", () => {
  it("are the GETs of the Clusters at v1beta1, in a namespace or over the whole cluster, with no watch, sent from the write to the update", () => {
    const origin = "https://0123abcd.renderer.freelens.app:9081/api-kube/apis/cluster.x-k8s.io";
    const requests = [
      { method: "GET", url: `${origin}/v1beta1/namespaces/default/clusters`, at: 1000 },
      { method: "GET", url: `${origin}/v1beta1/namespaces/default/clusters?watch=1&resourceVersion=7`, at: 1200 },
      { method: "GET", url: `${origin}/v1beta2/namespaces/default/clusters`, at: 1300 },
      { method: "GET", url: `${origin}/v1beta1/namespaces/default/machines`, at: 1400 },
      { method: "GET", url: `${origin}/v1beta1/clusters?limit=500`, at: 1500 },
      { method: "POST", url: `${origin}/v1beta1/namespaces/default/clusters`, at: 1600 },
      { method: "GET", url: `${origin}/v1beta1/namespaces/default/clusters/freelens-capi-md`, at: 1700 },
      { method: "GET", url: `${origin}/v1beta1/namespaces/default/clusters`, at: 999 },
      { method: "GET", url: `${origin}/v1beta1/namespaces/default/clusters`, at: 2001 },
    ];

    // The list in default and the one over the whole cluster; not a watch, the list of this extension at v1beta2,
    // another kind, a create, the get of one Cluster, or a list before the write or after the update.
    expect(clusterListsBetween(requests, 1000, 2000).map((request) => request.at)).toEqual([1000, 1500]);
    expect(clusterListsBetween(requests, 1001, 1499)).toEqual([]);
  });
});

// A table of the tool: the header, then a row for each list of cells, each column padded to its widest cell, two
// spaces after a cell of a row and one after a title of the header, as the tool lays them out, by the width that a
// cell shows, the colors of a terminal left out (internal/util/tree/tree.go:69-93).
const TITLES = ["NAME", "REPLICAS", "AVAILABLE", "READY", "UP TO DATE", "STATUS", "REASON", "SINCE", "MESSAGE"];

function shown(cell: string): number {
  return cell.replaceAll(/\u001b\[[0-9;]*m/g, "").length;
}

function laidOut(rows: readonly (readonly string[])[]): string {
  const widths = TITLES.map((title, column) =>
    Math.max(title.length + 1, ...rows.map((row) => shown(row[column] ?? "") + 2)),
  );
  const line = (cells: readonly string[]) =>
    TITLES.map((_, column) => {
      const cell = cells[column] ?? "";

      return `${cell}${" ".repeat(widths[column] - shown(cell))}`;
    }).join("");

  return [line(TITLES), ...rows.map(line), ""].join("\n");
}

const [T, L, P] = ["\u251c\u2500", "\u2514\u2500", "\u2502 "];

// What the tool prints of freelens-capi-md with the flags of the session of the tree, children by z-order, the node
// Templates first, then by the text of their rows (R4.13), with a message that it wraps on two more rows (R4.26).
const MD_TREE = laidOut([
  ["Cluster default/freelens-capi-md, v1.37.0", "3/3", "3", "3", "3", "True", "Available", "5m"],
  [`${T}ClusterResourceSets`],
  [`${P}${L}ClusterResourceSet default/freelens-capi-md-kindnet`],
  [`${T}DevCluster default/freelens-capi-md-p4sj9`, "", "", "", "", "True", "Ready", "6m"],
  [`${T}KubeadmControlPlane default/freelens-capi-md-wqmfr, v1.37.0`, "1/1", "1", "1", "1", "True", "Available", "5m"],
  [`${P}${T}Templates`],
  [`${P}${P}${L}DevMachineTemplate default/freelens-capi-md-control-plane-7k2fs`],
  [`${P}${L}Machine default/freelens-capi-md-wqmfr-zq9pl, v1.37.0`, "1", "1", "1", "1", "True", "Ready", "5m"],
  [`${P}  ${T}DevMachine default/freelens-capi-md-wqmfr-zq9pl`, "", "", "", "", "True", "Ready", "5m"],
  [`${P}  ${L}KubeadmConfig default/freelens-capi-md-wqmfr-zq9pl`, "", "", "", "", "True", "Ready", "6m"],
  [`${L}Workers`],
  [
    `  ${L}MachineDeployment default/freelens-capi-md-md-0-ttd2x, v1.37.0`,
    "2/2",
    "2",
    "1",
    "2",
    "False",
    "NotAvailable",
    "1m",
    "* Machine freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q:",
  ],
  ["    ", "", "", "", "", "", "", "", "  * NodeHealthy: Node is not ready"],
  [`    ${T}Templates`],
  [`    ${P}${T}DevMachineTemplate default/freelens-capi-md-md-0-hzs4n`],
  [`    ${P}${L}KubeadmConfigTemplate default/freelens-capi-md-md-0-b2kgl`],
  [`    ${L}MachineSet default/freelens-capi-md-md-0-ttd2x-b4lzj, v1.37.0`, "2/2", "2", "1", "2"],
  [
    `      ${T}Machine default/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q, v1.37.0`,
    "1",
    "1",
    "0",
    "1",
    "False",
    "NotReady",
    "1m",
    "* NodeHealthy:",
  ],
  [`      ${P}${P}`, "", "", "", "", "", "", "", "  * Node is not ready"],
  [`      ${P}${T}DevMachine default/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q`, "", "", "", "", "True", "Ready", "2m"],
  [
    `      ${P}${L}KubeadmConfig default/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q`,
    "",
    "",
    "",
    "",
    "True",
    "Ready",
    "2m",
  ],
  [
    `      ${L}Machine default/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d, v1.37.0`,
    "1",
    "1",
    "1",
    "1",
    "True",
    "Ready",
    "3m",
  ],
  [`        ${T}DevMachine default/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`, "", "", "", "", "True", "Ready", "3m"],
  [`        ${L}KubeadmConfig default/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`, "", "", "", "", "True", "Ready", "3m"],
]);

const CORE = "cluster.x-k8s.io";
const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
const BOOTSTRAP = "bootstrap.cluster.x-k8s.io";
const ROOT = `${CORE}/Cluster/freelens-capi-md`;
const KCP = "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-md-wqmfr";
const MD = `${CORE}/MachineDeployment/freelens-capi-md-md-0-ttd2x`;
const MS = `${CORE}/MachineSet/freelens-capi-md-md-0-ttd2x-b4lzj`;
const CRS = "addons.cluster.x-k8s.io/ClusterResourceSet/freelens-capi-md-kindnet";

function node(id: string, depth: number, parent?: string): ReadNode {
  return { id, depth, parent };
}

// The tree of the extension of the same Cluster, as the session reads it with every node expanded, in the order of
// P14, with what the tool leaves out: the class, the binding, the entry of the ClusterResourceSet, and the checks.
const MD_NODES: readonly ReadNode[] = [
  node(ROOT, 0),
  node(`${INFRASTRUCTURE}/DevCluster/freelens-capi-md-p4sj9`, 1, ROOT),
  node(KCP, 1, ROOT),
  node(`${CORE}/Machine/freelens-capi-md-wqmfr-zq9pl`, 2, KCP),
  node(`${INFRASTRUCTURE}/DevMachine/freelens-capi-md-wqmfr-zq9pl`, 3, `${CORE}/Machine/freelens-capi-md-wqmfr-zq9pl`),
  node(`${BOOTSTRAP}/KubeadmConfig/freelens-capi-md-wqmfr-zq9pl`, 3, `${CORE}/Machine/freelens-capi-md-wqmfr-zq9pl`),
  node(`virtual:templates:${KCP}`, 2, KCP),
  node(`${INFRASTRUCTURE}/DevMachineTemplate/freelens-capi-md-control-plane-7k2fs`, 3, `virtual:templates:${KCP}`),
  node("virtual:workers", 1, ROOT),
  node(MD, 2, "virtual:workers"),
  node(MS, 3, MD),
  node(`${CORE}/Machine/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q`, 4, MS),
  node(
    `${INFRASTRUCTURE}/DevMachine/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q`,
    5,
    `${CORE}/Machine/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q`,
  ),
  node(
    `${BOOTSTRAP}/KubeadmConfig/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q`,
    5,
    `${CORE}/Machine/freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q`,
  ),
  node(`${CORE}/Machine/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`, 4, MS),
  node(
    `${INFRASTRUCTURE}/DevMachine/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`,
    5,
    `${CORE}/Machine/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`,
  ),
  node(
    `${BOOTSTRAP}/KubeadmConfig/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`,
    5,
    `${CORE}/Machine/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`,
  ),
  node(`virtual:templates:${MD}`, 3, MD),
  node(`${INFRASTRUCTURE}/DevMachineTemplate/freelens-capi-md-md-0-hzs4n`, 4, `virtual:templates:${MD}`),
  node(`${BOOTSTRAP}/KubeadmConfigTemplate/freelens-capi-md-md-0-b2kgl`, 4, `virtual:templates:${MD}`),
  node(`${CORE}/ClusterClass/quick-start`, 1, ROOT),
  node("virtual:add-ons", 1, ROOT),
  node(CRS, 2, "virtual:add-ons"),
  node("entry:freelens-capi-md-kindnet:ConfigMap/cni-freelens-capi-md-kindnet", 3, CRS),
  node("addons.cluster.x-k8s.io/ClusterResourceSetBinding/freelens-capi-md", 2, "virtual:add-ons"),
  node("virtual:health-checks", 1, ROOT),
  node(`${CORE}/MachineHealthCheck/freelens-capi-md-md-0-ttd2x`, 2, "virtual:health-checks"),
];

describe("the tree that clusterctl describe cluster prints with every row of an object shown (SPEC-0005, With the real project)", () => {
  it("is asked with the flags that show every MachineSet, the templates, the ClusterResourceSets, every infrastructure machine and bootstrap config, and every Machine", () => {
    expect(TREE_FLAGS).toEqual([
      "--show-machinesets",
      "--show-templates",
      "--show-resourcesets",
      "--echo",
      "--grouping=false",
    ]);
  });

  it("reads each row: its depth from its prefix, the object that it names or its virtual node, the row above it, and its cells read where its header puts them", () => {
    const rows = describedTree(MD_TREE);
    const names = rows.map((row) =>
      row.object === undefined ? `${row.depth} ${row.virtual}` : `${row.depth} ${row.object.kind} ${row.object.name}`,
    );

    expect(names).toEqual([
      "0 Cluster freelens-capi-md",
      "1 ClusterResourceSets",
      "2 ClusterResourceSet freelens-capi-md-kindnet",
      "1 DevCluster freelens-capi-md-p4sj9",
      "1 KubeadmControlPlane freelens-capi-md-wqmfr",
      "2 Templates",
      "3 DevMachineTemplate freelens-capi-md-control-plane-7k2fs",
      "2 Machine freelens-capi-md-wqmfr-zq9pl",
      "3 DevMachine freelens-capi-md-wqmfr-zq9pl",
      "3 KubeadmConfig freelens-capi-md-wqmfr-zq9pl",
      "1 Workers",
      "2 MachineDeployment freelens-capi-md-md-0-ttd2x",
      "3 Templates",
      "4 DevMachineTemplate freelens-capi-md-md-0-hzs4n",
      "4 KubeadmConfigTemplate freelens-capi-md-md-0-b2kgl",
      "3 MachineSet freelens-capi-md-md-0-ttd2x-b4lzj",
      "4 Machine freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q",
      "5 DevMachine freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q",
      "5 KubeadmConfig freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q",
      "4 Machine freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d",
      "5 DevMachine freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d",
      "5 KubeadmConfig freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d",
    ]);
    // The row above each row, by its name.
    expect(
      rows.map((row) => (row.parent === undefined ? "" : (rows[row.parent].object?.name ?? rows[row.parent].virtual))),
    ).toEqual([
      "",
      "freelens-capi-md",
      "ClusterResourceSets",
      "freelens-capi-md",
      "freelens-capi-md",
      "freelens-capi-md-wqmfr",
      "Templates",
      "freelens-capi-md-wqmfr",
      "freelens-capi-md-wqmfr-zq9pl",
      "freelens-capi-md-wqmfr-zq9pl",
      "freelens-capi-md",
      "Workers",
      "freelens-capi-md-md-0-ttd2x",
      "Templates",
      "Templates",
      "freelens-capi-md-md-0-ttd2x",
      "freelens-capi-md-md-0-ttd2x-b4lzj",
      "freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q",
      "freelens-capi-md-md-0-ttd2x-b4lzj-5rk7q",
      "freelens-capi-md-md-0-ttd2x-b4lzj",
      "freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d",
      "freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d",
    ]);
    expect(rows[0].object).toEqual({
      kind: "Cluster",
      namespace: "default",
      name: "freelens-capi-md",
      version: "v1.37.0",
      deleted: false,
    });
    // A cell that the tool leaves empty stays empty, and the cells after it stay in their columns.
    expect(rows[3]).toMatchObject({ replicas: "", available: "", status: "True", reason: "Ready" });
    expect(rows[11]).toMatchObject({
      replicas: "2/2",
      available: "2",
      ready: "1",
      upToDate: "2",
      status: "False",
      reason: "NotAvailable",
    });
    expect(rows[15]).toMatchObject({
      replicas: "2/2",
      available: "2",
      ready: "1",
      upToDate: "2",
      status: "",
      reason: "",
    });
    expect(rows[5]).toMatchObject({ virtual: "Templates", replicas: "", status: "" });
  });

  it("reads a row of an object that is deleting by its mark, the colors of a terminal left out, and nothing without a header", () => {
    const rows = describedTree(
      laidOut([
        [
          "\u001b[1mCluster default/workload, v1.37.0\u001b[0m",
          "1/1",
          "1",
          "1",
          "1",
          "\u001b[32mTrue\u001b[0m",
          "Available",
          "1m",
        ],
        [
          `${L}\u001b[31m!! DELETED !!\u001b[0m Machine default/workload-a, v1.37.0`,
          "1",
          "0",
          "0",
          "1",
          "False",
          "Deleting",
          "1m",
        ],
      ]),
    );

    expect(rows.map((row) => row.object)).toEqual([
      { kind: "Cluster", namespace: "default", name: "workload", version: "v1.37.0", deleted: false },
      { kind: "Machine", namespace: "default", name: "workload-a", version: "v1.37.0", deleted: true },
    ]);
    expect(rows[0].status).toBe("True");
    expect(describedTree("Error: not found\n")).toEqual([]);
  });

  it("agrees with the tree of the extension of the same Cluster, which has the class, the binding, the entries and the checks beside it", () => {
    expect(objectOfNode(KCP)).toEqual({
      group: "controlplane.cluster.x-k8s.io",
      kind: "KubeadmControlPlane",
      name: "freelens-capi-md-wqmfr",
    });
    expect(objectOfNode("cluster.x-k8s.io/ClusterClass/classes/quick-start")).toMatchObject({ name: "quick-start" });
    expect(objectOfNode("virtual:workers")).toBeUndefined();
    expect(treeDifferences(describedTree(MD_TREE), MD_NODES)).toEqual([]);
  });

  it("finds a row of an object that is no node of the tree, a node under another node or at another depth, and a node that the tool does not print", () => {
    const described = describedTree(MD_TREE);
    const machine = `${CORE}/Machine/freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d`;
    const elsewhere = MD_NODES.map((each) =>
      each.id === machine
        ? node(machine, 3, MD)
        : each.id === `${CORE}/ClusterClass/quick-start`
          ? node("virtual:other-objects", 1, ROOT)
          : each,
    );

    expect(treeDifferences(described, elsewhere)).toEqual([
      `Machine freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d sits under ${MD}, and under ${MS} in clusterctl`,
      "Machine freelens-capi-md-md-0-ttd2x-b4lzj-x8m2d is at depth 3, and 4 in clusterctl",
      `the tree has virtual:other-objects under ${ROOT}, which clusterctl does not print`,
    ]);
    expect(
      treeDifferences(
        described,
        MD_NODES.filter((each) => each.id !== CRS),
      ),
    ).toEqual(["clusterctl prints ClusterResourceSet freelens-capi-md-kindnet, of which the tree has 0 nodes"]);
    expect(
      treeDifferences(
        described,
        MD_NODES.filter((each) => each.id !== "virtual:workers"),
      ),
    ).toEqual(["clusterctl prints the virtual node Workers, which the tree has no node of"]);
  });

  it("leaves a template that only an older MachineSet names, with its node Templates, among what the tool does not print", () => {
    const older = `${CORE}/MachineSet/freelens-capi-md-md-0-ttd2x-older`;
    const nodes = [
      ...MD_NODES,
      node(older, 3, MD),
      node(`virtual:templates:${older}`, 4, older),
      node(`${INFRASTRUCTURE}/DevMachineTemplate/freelens-capi-md-md-0-older`, 5, `virtual:templates:${older}`),
    ];

    expect(treeDifferences(describedTree(MD_TREE), nodes)).toEqual([
      `the tree has ${older} under ${MD}, which clusterctl does not print`,
    ]);
  });

  it("reads a Machine under the virtual node Other of the tool where the tree places it, by its own node above it alone", () => {
    const orphan = "freelens-capi-md-orphan";
    const described = describedTree(
      laidOut([
        ["Cluster default/freelens-capi-md, v1.37.0", "1/1", "1", "1", "1", "True", "Available", "5m"],
        [`${L}Workers`],
        [`  ${L}Other`],
        [`    ${L}Machine default/${orphan}, v1.37.0`, "1", "0", "0", "0", "False", "NotReady", "1m"],
        [`      ${L}DevMachine default/${orphan}`, "", "", "", "", "False", "NotReady", "1m"],
      ]),
    );
    const nodes = [
      node(ROOT, 0),
      node("virtual:workers", 1, ROOT),
      node("virtual:other-objects", 1, ROOT),
      node(`${CORE}/Machine/${orphan}`, 2, "virtual:other-objects"),
      node(`${INFRASTRUCTURE}/DevMachine/${orphan}`, 3, `${CORE}/Machine/${orphan}`),
    ];

    expect(treeDifferences(described, nodes)).toEqual([
      `the tree has virtual:other-objects under ${ROOT}, which clusterctl does not print`,
    ]);
    expect(
      treeDifferences(
        described,
        nodes.map((each) =>
          each.id.endsWith(`DevMachine/${orphan}`) ? node(each.id, 3, "virtual:other-objects") : each,
        ),
      ),
    ).toContain(
      `DevMachine ${orphan} sits under virtual:other-objects, and under ${CORE}/Machine/${orphan} in clusterctl`,
    );
  });

  it("gives each row the condition that the tool shows: Available on a Cluster, a MachineDeployment and a control plane, else Ready, and none on a MachineSet or a MachinePool", () => {
    const rows = describedTree(MD_TREE);
    const type = (name: string) => {
      const row = rows.find((each) => each.object?.name === name || each.virtual === name);

      if (row === undefined) throw new Error(`No row ${name}`);
      return describedConditionType(row, rows);
    };

    expect(type("freelens-capi-md")).toBe("Available");
    expect(type("freelens-capi-md-wqmfr")).toBe("Available");
    expect(type("freelens-capi-md-p4sj9")).toBe("Ready");
    expect(type("freelens-capi-md-md-0-ttd2x")).toBe("Available");
    expect(type("freelens-capi-md-md-0-ttd2x-b4lzj")).toBeUndefined();
    expect(type("freelens-capi-md-wqmfr-zq9pl")).toBe("Ready");
    expect(type("Workers")).toBeUndefined();

    const pool = describedTree(
      laidOut([
        ["Cluster default/freelens-capi-mp, v1.37.0", "2/2", "1", "1", "2", "True", "Available", "5m"],
        [`${L}Workers`],
        [`  ${L}MachinePool default/freelens-capi-mp-mp-0-ab12c, v1.37.0`],
      ]),
    );

    expect(describedConditionType(pool[2], pool)).toBeUndefined();
  });

  it("reads the condition of the summary of the details of a node", () => {
    expect(summaryConditionOf("Ready: True, Ready since 27/11/2026, 05:00:00")).toEqual({
      type: "Ready",
      status: "True",
      reason: "Ready",
    });
    expect(summaryConditionOf("Available: False, NotAvailable")).toEqual({
      type: "Available",
      status: "False",
      reason: "NotAvailable",
    });
    expect(summaryConditionOf("No summary")).toBeUndefined();
  });

  it("compares the counters of a row of a control plane or a MachineDeployment with those of the tooltip of the cell Replicas of its node", () => {
    const rows = describedTree(MD_TREE);
    const deployment = rows[11];
    const counters = replicaCountersOf([
      "Desired: 2 Machines",
      "Current: 2 Machines",
      "Ready: 1 Machine",
      "Available: 2 Machines",
      "Up to date: 2 Machines",
    ]);

    expect(counters).toEqual(
      new Map([
        ["desired", 2],
        ["current", 2],
        ["ready", 1],
        ["available", 2],
        ["up to date", 2],
      ]),
    );
    expect(countersDifferences(deployment, counters)).toEqual([]);
    expect(
      countersDifferences(
        deployment,
        replicaCountersOf([
          "Desired: 2 Machines",
          "Current: 3 Machines",
          "Ready: N/A, not written yet",
          "Available: 2 Machines, the desired less 0 unavailable",
          "Up to date: 2 Machines",
        ]),
      ),
    ).toEqual([
      "MachineDeployment freelens-capi-md-md-0-ttd2x: replicas 3/2 in the tree, 2/2 in clusterctl",
      "MachineDeployment freelens-capi-md-md-0-ttd2x: ready nothing in the tree, 1 in clusterctl",
    ]);
  });
});

// The table of `clusterctl upgrade plan` (SPEC-0006, "With the real project", 1): the lines before its header skipped,
// as its standard error holds the lines of progress and its standard output lines of words before the table, and each
// row with the first four columns, the next version, which may hold spaces, left out.
describe("the providers that clusterctl upgrade plan prints", () => {
  it("reads the rows of each table, and nothing before its header or after it", () => {
    // The standard output of clusterctl v1.14.4 (cmd/clusterctl/cmd/upgrade_plan.go): the words on cert-manager, then
    // a table for each contract, under its line; "Checking new release availability..." goes to its standard error.
    const output = [
      "Cert-Manager is already up to date",
      "",
      "",
      "Latest release available for the v1beta2 Cluster API contract version:",
      "",
      "NAME                    NAMESPACE                           TYPE                     CURRENT VERSION   NEXT VERSION",
      "cluster-api             capi-system                         CoreProvider             v1.12.0           Already up to date",
      "bootstrap-kubeadm       capi-kubeadm-bootstrap-system       BootstrapProvider        v1.12.0           Already up to date",
      "",
      "You are already up to date!",
      "",
    ].join("\n");

    expect(upgradePlanRows(output)).toEqual([
      { name: "cluster-api", namespace: "capi-system", type: "CoreProvider", version: "v1.12.0" },
      {
        name: "bootstrap-kubeadm",
        namespace: "capi-kubeadm-bootstrap-system",
        type: "BootstrapProvider",
        version: "v1.12.0",
      },
    ]);
    expect(upgradePlanRows("No provider\n")).toEqual([]);
  });

  it("reads a row whose cells a terminal colored as its words alone, and leaves out a line of the table with fewer than four cells", () => {
    const output = [
      "NAME                    NAMESPACE                           TYPE                     CURRENT VERSION   NEXT VERSION",
      "\u001b[1mcluster-api\u001b[0m             capi-system                         CoreProvider             \u001b[32mv1.12.0\u001b[0m           Already up to date",
      "bootstrap-kubeadm       capi-kubeadm-bootstrap-system",
      "",
    ].join("\n");

    expect(upgradePlanRows(output)).toEqual([
      { name: "cluster-api", namespace: "capi-system", type: "CoreProvider", version: "v1.12.0" },
    ]);
  });
});

// The titles of the table of `kubectl get machines.v1beta2.cluster.x-k8s.io --output wide`, the printer columns of the
// definition at v1beta2 in their order, in capitals (api/core/v1beta2/machine_types.go:801-814).
const WIDE_TITLES = [
  "NAME",
  "CLUSTER",
  "NODE NAME",
  "PROVIDER ID",
  "FAILURE DOMAIN",
  "READY",
  "AVAILABLE",
  "UP-TO-DATE",
  "INTERNAL-IP",
  "EXTERNAL-IP",
  "OS-IMAGE",
  "PAUSED",
  "PHASE",
  "AGE",
  "VERSION",
];

// A table as the printer of kubectl aligns it: each column as wide as its widest cell, the title included, then the
// padding, three spaces by default, the last column not padded.
function kubectlTable(titles: readonly string[], rows: readonly (readonly string[])[], padding = 3): string {
  const widths = titles.map((title, column) => Math.max(title.length, ...rows.map((row) => row[column].length)));
  const line = (cells: readonly string[]) =>
    cells
      .map((cell, column) => (column === cells.length - 1 ? cell : cell.padEnd(widths[column] + padding)))
      .join("")
      .trimEnd();

  return [line(titles), ...rows.map(line), ""].join("\n");
}

// Two Machines of a Cluster, each cell of a value of its own: a control plane Machine with every cell, an OS image with
// spaces in it, and a worker with no Node yet, whose empty cells kubectl leaves empty or writes `<none>` or `<nil>`.
const WIDE_ROWS = [
  [
    "workload-a-cp-x1",
    "workload-a",
    "workload-a-cp-x1",
    "dev:////workload-a-cp-x1",
    "zone-1",
    "True",
    "False",
    "Unknown",
    "172.18.0.5",
    "172.18.0.6",
    "Test OS 24.04.2 LTS",
    "False",
    "Running",
    "12m",
    "v1.37.0",
  ],
  [
    "workload-a-md-0-a1",
    "workload-a",
    "",
    "<none>",
    "",
    "False",
    "",
    "True",
    "",
    "<nil>",
    "",
    "<none>",
    "Provisioning",
    "3m4s",
    "v1.36.4",
  ],
];

const CONTROL_PLANE: WideMachine = {
  name: "workload-a-cp-x1",
  cluster: "workload-a",
  nodeName: "workload-a-cp-x1",
  providerID: "dev:////workload-a-cp-x1",
  failureDomain: "zone-1",
  ready: "True",
  available: "False",
  upToDate: "Unknown",
  internalIP: "172.18.0.5",
  externalIP: "172.18.0.6",
  osImage: "Test OS 24.04.2 LTS",
  paused: "False",
  phase: "Running",
  age: "12m",
  version: "v1.37.0",
};

const WORKER: WideMachine = {
  name: "workload-a-md-0-a1",
  cluster: "workload-a",
  nodeName: undefined,
  providerID: undefined,
  failureDomain: undefined,
  ready: "False",
  available: undefined,
  upToDate: "True",
  internalIP: undefined,
  externalIP: undefined,
  osImage: undefined,
  paused: undefined,
  phase: "Provisioning",
  age: "3m4s",
  version: "v1.36.4",
};

describe("the Machines that kubectl get machines --output wide prints (SPEC-0008, With the real project)", () => {
  it("reads each cell by the column that the header names, an empty cell, <none> and <nil> as none, whatever the widths", () => {
    expect(wideMachines(kubectlTable(WIDE_TITLES, WIDE_ROWS))).toEqual([CONTROL_PLANE, WORKER]);
    // The same table with wider padding, and with the colors of a terminal, reads the same.
    expect(wideMachines(`\u001b[1m${kubectlTable(WIDE_TITLES, WIDE_ROWS, 6)}\u001b[0m`)).toEqual([
      CONTROL_PLANE,
      WORKER,
    ]);
  });

  it("refuses a header without a column of the definition at v1beta2, naming it, and gives no Machine with no header", () => {
    // The printer columns of the definition at v1beta1, which name the Node and the provider ID otherwise.
    const older = kubectlTable(
      ["NAME", "CLUSTER", "NODENAME", "PROVIDERID", "PHASE", "AGE", "VERSION"],
      [["workload-a-cp-x1", "workload-a", "workload-a-cp-x1", "dev:////workload-a-cp-x1", "Running", "12m", "v1.37.0"]],
    );

    expect(() => wideMachines(older)).toThrow(/no column NODE NAME: NAME +CLUSTER +NODENAME/);
    expect(wideMachines("")).toEqual([]);
  });
});

describe("the Machines of the list and of their details against kubectl (SPEC-0008, With the real project)", () => {
  const rows: ListedMachine[] = [
    { name: "workload-a-cp-x1", cluster: "workload-a", node: "workload-a-cp-x1", version: "v1.37.0" },
    // A kubelet that reports another version: the list shows both, and the version wanted is compared.
    { name: "workload-a-md-0-a1", cluster: "workload-a", node: "N/A", version: "wanted v1.36.4, reported v1.35.2" },
  ];
  const shown: DetailedMachine = {
    addresses: ["Hostname workload-a-cp-x1", "InternalIP 172.18.0.5", "ExternalIP 172.18.0.6", "InternalIP 10.0.0.9"],
    providerID: "dev:////workload-a-cp-x1",
    failureDomain: "zone-1",
    osImage: "Test OS 24.04.2 LTS",
    phase: "Running",
  };
  const none: DetailedMachine = {
    addresses: [],
    providerID: undefined,
    failureDomain: undefined,
    osImage: undefined,
    phase: "Provisioning",
  };
  const details = new Map([
    ["workload-a-cp-x1", shown],
    ["workload-a-md-0-a1", none],
  ]);

  it("says nothing when both agree, the first address of each type compared", () => {
    expect(machineDifferences([CONTROL_PLANE, WORKER], rows, details)).toEqual([]);
  });

  it("reports a Machine on one side alone and each cell that differs, in the list and in the details", () => {
    const other: WideMachine = { ...WORKER, name: "workload-a-md-0-b2" };

    expect(
      machineDifferences(
        [CONTROL_PLANE, other],
        [{ ...rows[0], cluster: "workload-b", node: "N/A", version: "wanted v1.36.4, reported v1.37.0" }, rows[1]],
        details,
      ),
    ).toEqual([
      'workload-a-cp-x1: Cluster "workload-b" in the list, "workload-a" in kubectl',
      'workload-a-cp-x1: Node "N/A" in the list, "workload-a-cp-x1" in kubectl',
      'workload-a-cp-x1: version "v1.36.4" in the list, "v1.37.0" in kubectl',
      "kubectl prints the Machine workload-a-md-0-b2 of workload-a, which the list does not show",
      "the list shows the Machine workload-a-md-0-a1, which kubectl does not print",
    ]);
    expect(
      machineDifferences(
        [CONTROL_PLANE],
        [rows[0]],
        new Map([
          [
            "workload-a-cp-x1",
            {
              addresses: ["ExternalIP 172.18.0.5", "InternalIP 172.18.0.6"],
              providerID: "dev:////workload-a-cp-x2",
              failureDomain: undefined,
              osImage: "Test OS 24.04.1 LTS",
              phase: "Provisioned",
            },
          ],
        ]),
      ),
    ).toEqual([
      'workload-a-cp-x1: InternalIP "172.18.0.6" in the details, "172.18.0.5" in kubectl',
      'workload-a-cp-x1: ExternalIP "172.18.0.5" in the details, "172.18.0.6" in kubectl',
      'workload-a-cp-x1: provider ID "dev:////workload-a-cp-x2" in the details, "dev:////workload-a-cp-x1" in kubectl',
      'workload-a-cp-x1: failure domain nothing in the details, "zone-1" in kubectl',
      'workload-a-cp-x1: OS image "Test OS 24.04.1 LTS" in the details, "Test OS 24.04.2 LTS" in kubectl',
      'workload-a-cp-x1: phase "Provisioned" in the details, "Running" in kubectl',
    ]);
  });
});

describe("the certificates of a control plane Machine against the annotation of its KubeadmConfig (SPEC-0008, fact 8)", () => {
  it("agrees on the same instant, in another time zone or not, read beside the time left, and on N/A with no annotation", () => {
    expect(certificatesDifference("2027-01-01T00:00:00Z", "2027-01-01T00:00:00Zin 11 months")).toBeUndefined();
    expect(certificatesDifference("2027-01-01T00:00:00Z\n", "2027-01-01T01:00:00+01:00 in 11 months")).toBeUndefined();
    // The annotation not written yet, which the details say as N/A.
    expect(certificatesDifference(undefined, "N/A")).toBeUndefined();
    expect(certificatesDifference("", " N/A ")).toBeUndefined();
  });

  it("says an instant that differs, an instant with no annotation, an annotation that is not a time, and a row with no instant", () => {
    expect(certificatesDifference("2027-01-01T00:00:00Z", "2027-01-01T00:00:01Zin 11 months")).toBe(
      `The row Expiry shows 2027-01-01T00:00:01Z, and the annotation ${CERTIFICATES_EXPIRY} 2027-01-01T00:00:00Z`,
    );
    expect(certificatesDifference(undefined, "2027-01-01T00:00:00Zin 11 months")).toBe(
      `The row Expiry shows "2027-01-01T00:00:00Zin 11 months", while the KubeadmConfig has no annotation ${CERTIFICATES_EXPIRY}`,
    );
    expect(certificatesDifference("", "2027-01-01T00:00:00Z")).toBe(
      `The row Expiry shows "2027-01-01T00:00:00Z", while the KubeadmConfig has no annotation ${CERTIFICATES_EXPIRY}`,
    );
    expect(certificatesDifference("next year", "2027-01-01T00:00:00Z")).toBe(
      `The annotation ${CERTIFICATES_EXPIRY} holds "next year", which is not a time`,
    );
    expect(certificatesDifference("2027-01-01T00:00:00Z", "N/A")).toBe('The row Expiry shows no instant: "N/A"');
  });
});

describe('a MachinePool of the real project (SPEC-0010, "With the real project")', () => {
  // Every counter of the pool has a value of its own, so that two read in each other's place fail.
  const LINE = "freelens-capi-mp-mp-0-n4gwm|7|5|2|1|4|v1.37.0|node-b node-a|freelens-capi-mp-mp-0-tq2sl|mp-0";
  const [printed] = printedMachinePools(LINE);
  const shown: ShownMachinePool = {
    name: "freelens-capi-mp-mp-0-n4gwm",
    replicas: "1/7",
    nodes: "2",
    version: "v1.37.0",
    activities: ["Scaling up"],
    replicasLines: [
      "Desired: 7 Machines, set by the topology of its Cluster",
      "Current: 5 Machines",
      "Ready: 2 Machines",
      "Available: 1 Machine",
      "Up to date: 4 Machines",
      "Ready Nodes: 0 of 5 (deprecated)",
    ],
    nodeNames: ["node-a", "node-b"],
  };

  it("is read from the line of the jsonpath, field by field, a field that the object does not hold undefined and never 0", () => {
    expect(printed).toEqual({
      name: "freelens-capi-mp-mp-0-n4gwm",
      desired: 7,
      current: 5,
      ready: 2,
      available: 1,
      upToDate: 4,
      version: "v1.37.0",
      nodes: ["node-b", "node-a"],
      infrastructure: "freelens-capi-mp-mp-0-tq2sl",
      topologyName: "mp-0",
    });
    expect(printedMachinePools("pool|1||0|||||| \n\n")).toEqual([
      {
        name: "pool",
        desired: 1,
        current: undefined,
        ready: 0,
        available: undefined,
        upToDate: undefined,
        version: undefined,
        nodes: [],
        infrastructure: undefined,
        topologyName: undefined,
      },
    ]);
    expect(printedMachinePools("")).toEqual([]);
    expect(() => printedMachinePools("pool|1|1")).toThrow('Not a MachinePool of the jsonpath: "pool|1|1"');
    // The path writes as many fields as a line is read with, a line for each object, and a key with its dots escaped.
    expect(MACHINE_POOL_PATH.split('{"|"}')).toHaveLength(10);
    expect(MACHINE_POOL_PATH.startsWith("{range .items[*]}{.metadata.name}")).toBe(true);
    expect(MACHINE_POOL_PATH.endsWith('{.metadata.labels.topology\\.cluster\\.x-k8s\\.io/pool-name}{"\\n"}{end}')).toBe(
      true,
    );
  });

  it("agrees with its row when each counter, the fraction, the Nodes and the version do, and says each that does not", () => {
    expect(machinePoolDifferences(printed, shown)).toEqual([]);

    const name = printed.name;
    const line = (index: number, text: string): ShownMachinePool => ({
      ...shown,
      replicasLines: shown.replicasLines.map((each, at) => (at === index ? text : each)),
    });

    expect(machinePoolDifferences(printed, line(0, "Desired: 6 Machines"))).toEqual([
      `${name}: Desired 6 in the list, 7 in kubectl`,
    ]);
    expect(machinePoolDifferences(printed, line(1, "Current: 7 Machines"))).toEqual([
      `${name}: Current 7 in the list, 5 in kubectl`,
    ]);
    expect(machinePoolDifferences(printed, line(2, "Ready: N/A, not written yet"))).toEqual([
      `${name}: Ready N/A in the list, 2 in kubectl`,
    ]);
    expect(machinePoolDifferences(printed, line(3, ""))).toEqual([
      `${name}: the tooltip of its Replicas has no line Available`,
    ]);
    expect(machinePoolDifferences({ ...printed, upToDate: undefined }, shown)).toEqual([
      `${name}: Up to date 4 in the list, N/A in kubectl`,
    ]);
    expect(machinePoolDifferences(printed, { ...shown, replicas: "2/7" })).toEqual([
      `${name}: Replicas "2/7" in the list, "1/7" in kubectl`,
    ]);
    expect(machinePoolDifferences(printed, { ...shown, nodes: "3" })).toEqual([
      `${name}: 3 Nodes in the list, 2 in kubectl`,
    ]);
    expect(machinePoolDifferences(printed, { ...shown, nodeNames: ["node-a", "node-c"] })).toEqual([
      `${name}: the Nodes node-a, node-c in the list, node-b, node-a in kubectl`,
    ]);
    expect(machinePoolDifferences(printed, { ...shown, version: "wanted v1.37.0, reported v1.36.4" })).toEqual([]);
    expect(machinePoolDifferences(printed, { ...shown, version: "wanted v1.36.4, reported v1.37.0" })).toEqual([
      `${name}: the version "wanted v1.36.4, reported v1.37.0" in the list, "v1.37.0" in kubectl`,
    ]);
  });

  const TREE = describedTree(
    laidOut([
      ["Cluster default/freelens-capi-mp, v1.37.0", "2/2", "1", "1", "2", "True", "Available", "5m"],
      [`${L}Workers`],
      [`  ${L}MachinePool default/pool-a, v1.37.0`],
      [`    ${L}Machine default/worker-b, v1.37.0`, "", "", "", "", "False", "NotReady", "5m"],
      [`      ${L}MachineInfrastructure - DevMachine default/worker-b`],
      [`    ${L}Machine default/worker-a, v1.37.0`, "", "", "", "", "False", "NotReady", "5m"],
      [`  ${L}MachinePool default/pool-b, v1.37.0`],
      [`    ${L}Machine default/worker-c, v1.37.0`, "", "", "", "", "False", "NotReady", "5m"],
    ]),
  );

  it("has the Machines that clusterctl prints right under its row, and none of another MachinePool nor of a deeper row", () => {
    expect(describedMachinesOf(TREE, "pool-a")).toEqual(["worker-b", "worker-a"]);
    expect(describedMachinesOf(TREE, "pool-b")).toEqual(["worker-c"]);
    expect(describedMachinesOf(TREE, "pool-c")).toBeUndefined();
  });

  it("agrees with clusterctl on its Machines when the count, the names under the chip and the kind do, and says each that does not", () => {
    const described = ["worker-b", "worker-a"];
    const view = {
      count: "2 Machines: 2 Unhealthy",
      keptAs: "kept by its provider as DevMachine",
      listed: ["worker-a", "worker-b"],
    };

    expect(poolMachinesDifferences(described, "DevMachine", view)).toEqual([]);
    expect(poolMachinesDifferences(undefined, "DevMachine", view)).toEqual([
      "clusterctl prints no row of the MachinePool",
    ]);
    expect(poolMachinesDifferences(described, "DevMachine", { ...view, count: "1 Machine: 1 Unhealthy" })).toEqual([
      'the section Machines says "1 Machine: 1 Unhealthy", and clusterctl prints 2',
    ]);
    expect(poolMachinesDifferences(described, "DevMachine", { ...view, listed: ["worker-a", "worker-c"] })).toEqual([
      "the page of the Machines lists worker-a, worker-c under the chip, and clusterctl prints worker-b, worker-a",
    ]);
    expect(poolMachinesDifferences(described, "DockerMachine", view)).toEqual([
      'the section Machines says "kept by its provider as DevMachine", and the infrastructure pool "DockerMachine"',
    ]);
    expect(poolMachinesDifferences(described, "", { ...view, keptAs: "" })).toEqual([
      'the section Machines says "", and the infrastructure pool ""',
    ]);
    // Nothing on both sides is no agreement: the pool of the real project has a Machine.
    expect(poolMachinesDifferences([], "DevMachine", { ...view, count: "0 Machines", listed: [] })).toEqual([
      "clusterctl prints no Machine under the MachinePool",
    ]);
  });

  it("is Unhealthy with an issue of its Machine that is that of the condition of the Machine, and says what is not so", () => {
    const conditions = new Map([
      [
        "worker-a",
        new Map([
          ["Ready", "False"],
          ["NodeReady", "Unknown"],
          ["BootstrapConfigReady", "True"],
        ]),
      ],
    ]);

    expect(poolHealthProblems("Unhealthy", ["Machine worker-a: Ready False"], conditions)).toEqual([]);
    expect(poolHealthProblems("Unhealthy", ["Machine worker-a: NodeReady Unknown"], conditions)).toEqual([]);
    expect(poolHealthProblems("Healthy", ["Machine worker-a: Ready False"], conditions)).toEqual([
      'the health of the MachinePool reads "Healthy", not Unhealthy',
    ]);
    expect(poolHealthProblems("Unhealthy", [], conditions)).toEqual(["the details of the MachinePool show no issue"]);
    expect(poolHealthProblems("Unhealthy", ["Ready: False, NotReady"], conditions)).toEqual([
      'the issue "Ready: False, NotReady" names no Machine with a condition',
    ]);
    expect(poolHealthProblems("Unhealthy", ["Machine worker-b: Ready False"], conditions)).toEqual([
      'the issue "Machine worker-b: Ready False" names a Machine that is not of the MachinePool',
    ]);
    expect(poolHealthProblems("Unhealthy", ["Machine worker-a: Ready Unknown"], conditions)).toEqual([
      'the issue "Machine worker-a: Ready Unknown": Ready is False',
    ]);
    expect(poolHealthProblems("Unhealthy", ["Machine worker-a: BootstrapConfigReady True"], conditions)).toEqual([
      'the issue "Machine worker-a: BootstrapConfigReady True" is of a condition that is True',
    ]);
  });

  it("shows Scaling up when, and only when, Current is below Desired in the tooltip read with it, and refuses a tooltip that gives neither", () => {
    const row = (current: number, activities: string[]): ShownMachinePool => ({
      ...shown,
      activities,
      replicasLines: ["Desired: 2 Machines, set by the topology of its Cluster", `Current: ${current} Machines`],
    });
    const name = shown.name;

    expect(scaleOfRow(row(1, ["Scaling up"]))).toEqual({ desired: 2, current: 1, problem: undefined });
    expect(scaleOfRow(row(2, []))).toEqual({ desired: 2, current: 2, problem: undefined });
    expect(scaleOfRow(row(3, ["Scaling down"])).problem).toBeUndefined();
    expect(scaleOfRow(row(1, ["Provisioning"])).problem).toBe(
      `${name}: no Scaling up with Current 1 and Desired 2: Provisioning`,
    );
    expect(scaleOfRow(row(2, ["Scaling up"])).problem).toBe(
      `${name}: Scaling up with Current 2 and Desired 2: Scaling up`,
    );
    expect(() => scaleOfRow({ ...shown, replicasLines: ["Desired: 2 Machines"] })).toThrow(
      `${name}: the tooltip of its Replicas gives no Desired and Current: Desired: 2 Machines`,
    );
  });

  it("is at the end of a scale when both sides read the number asked four times, under the same names, and says what is not yet so on each", () => {
    const end = (change: Partial<PoolEnd> = {}): PoolEnd => ({
      desired: 2,
      current: 2,
      nodes: ["node-a", "node-b"],
      machines: ["worker-a", "worker-b"],
      ...change,
    });

    expect(
      scaleEndProblems(2, end(), end({ nodes: ["node-b", "node-a"], machines: ["worker-b", "worker-a"] })),
    ).toEqual([]);
    // The row alone reads no Machine, and those that the scripts read are still counted.
    expect(scaleEndProblems(2, end(), end({ machines: undefined }))).toEqual([]);
    expect(scaleEndProblems(2, end({ machines: ["worker-a"] }), end({ machines: undefined }))).toEqual([
      "kubectl: Machines 1, not 2",
    ]);
    expect(scaleEndProblems(2, end({ desired: 1 }), end())).toEqual(["kubectl: Desired 1, not 2"]);
    expect(scaleEndProblems(2, end(), end({ current: undefined }))).toEqual(["the view: Current N/A, not 2"]);
    expect(scaleEndProblems(2, end(), end({ nodes: ["node-a"] }))).toEqual([
      "the view: node references 1, not 2",
      "the Nodes node-a in the view, node-a, node-b in kubectl",
    ]);
    expect(scaleEndProblems(2, end(), end({ machines: ["worker-a", "worker-c"] }))).toEqual([
      "the Machines worker-a, worker-c in the view, worker-a, worker-b in kubectl",
    ]);
  });

  it("says in Desired the number asked and that the topology of its Cluster sets it", () => {
    expect(desiredProblem("Desired: 2 Machines, set by the topology of its Cluster", 2)).toBeUndefined();
    // The row of the details, the name of the item and its value with nothing between them.
    expect(desiredProblem("Desired1 Machine, set by the topology of its Cluster", 1)).toBeUndefined();
    expect(desiredProblem("Desired: 1 Machine, set by the topology of its Cluster", 2)).toBe(
      'Desired reads "Desired: 1 Machine, set by the topology of its Cluster", not 2 set by the topology of its Cluster',
    );
    expect(desiredProblem("Desired: 2 Machines", 2)).toBe(
      'Desired reads "Desired: 2 Machines", not 2 set by the topology of its Cluster',
    );
  });
});

describe('the MachineDeployment and the MachineSets of the real project (SPEC-0009, "With the real project")', () => {
  // The titles of the printer columns of both definitions at v1beta2, in their order, in capitals
  // (api/core/v1beta2/machinedeployment_types.go and machineset_types.go, at v1.15.1): the first names two columns
  // AVAILABLE, the condition and then the count. Every count has a value of its own.
  const DEPLOYMENT_TITLES = [
    ...["NAME", "CLUSTER", "AVAILABLE", "DESIRED", "CURRENT", "READY", "AVAILABLE", "UP-TO-DATE"],
    ...["PAUSED", "PHASE", "AGE", "VERSION"],
  ];
  const SET_TITLES = [
    ...["NAME", "CLUSTER", "DESIRED", "CURRENT", "READY", "AVAILABLE", "UP-TO-DATE", "PAUSED", "AGE", "VERSION"],
  ];
  const DEPLOYMENT_ROW = [
    "md-0",
    "workload-a",
    "True",
    "7",
    "8",
    "5",
    "4",
    "3",
    "False",
    "ScalingUp",
    "12m",
    "v1.37.0",
  ];
  const SET_ROW = ["md-0-new", "workload-a", "6", "5", "4", "3", "2", "False", "1m", "v1.37.0"];
  const EMPTY_SET_ROW = ["md-0-empty", "workload-a", "1", "", "<none>", "0", "<nil>", "", "5s", ""];
  // What those rows hold.
  const deployment: WideMachineDeployment = {
    name: "md-0",
    cluster: "workload-a",
    availableCondition: "True",
    desired: 7,
    current: 8,
    ready: 5,
    available: 4,
    upToDate: 3,
    paused: "False",
    phase: "ScalingUp",
    age: "12m",
    version: "v1.37.0",
  };
  const set: WideMachineSet = {
    name: "md-0-new",
    cluster: "workload-a",
    desired: 6,
    current: 5,
    ready: 4,
    available: 3,
    upToDate: 2,
    paused: "False",
    age: "1m",
    version: "v1.37.0",
  };
  const empty: WideMachineSet = {
    name: "md-0-empty",
    cluster: "workload-a",
    desired: 1,
    current: undefined,
    ready: undefined,
    available: 0,
    upToDate: undefined,
    paused: undefined,
    age: "5s",
    version: undefined,
  };

  describe("as kubectl prints them with --output wide", () => {
    it("reads the two columns AVAILABLE of a MachineDeployment by their place, the condition and the count", () => {
      expect(wideMachineDeployments(kubectlTable(DEPLOYMENT_TITLES, [DEPLOYMENT_ROW]))).toEqual([deployment]);
    });

    it("reads each counter of a MachineSet by its column, one with no value undefined and a 0 as a 0", () => {
      expect(wideMachineSets(kubectlTable(SET_TITLES, [SET_ROW, EMPTY_SET_ROW]))).toEqual([set, empty]);
      expect(wideMachineSets("")).toEqual([]);
    });

    it("refuses a header with one column AVAILABLE for a MachineDeployment, and a cell of a counter that is no count", () => {
      const one = DEPLOYMENT_TITLES.filter((_, index) => index !== 6);

      expect(() =>
        wideMachineDeployments(kubectlTable(one, [DEPLOYMENT_ROW.filter((_, index) => index !== 6)])),
      ).toThrow(/no column AVAILABLE number 2: NAME +CLUSTER +AVAILABLE/);
      expect(() => wideMachineSets(kubectlTable(SET_TITLES, [SET_ROW.with(5, "True")]))).toThrow(
        'md-0-new: the cell available of the table of kubectl is "True", not a count',
      );
    });
  });

  describe("against their rows and the details", () => {
    const row: ShownReplicaRow = {
      name: "md-0",
      cluster: "workload-a",
      replicas: "4/7",
      upToDate: "3/7",
      version: "v1.37.0",
      replicasLines: [
        "Desired: 7 Machines, set by the topology of its Cluster",
        "Current: 8 Machines",
        "Ready: 5 Machines",
        "Available: 4 Machines",
        "Up to date: 3 Machines",
      ],
    };

    it("says nothing when they agree, a MachineSet having no cell Up to date", () => {
      expect(replicaRowDifferences(deployment, row)).toEqual([]);
      expect(
        replicaRowDifferences(empty, {
          name: "md-0-empty",
          cluster: "workload-a",
          replicas: "0/1",
          version: "N/A",
          replicasLines: [
            "Desired: 1 Machine, set by its MachineDeployment",
            "Current: N/A, not written yet",
            "Ready: N/A, not written yet",
            "Available: 0 Machines",
            "Up to date: N/A, not written yet",
          ],
        }),
      ).toEqual([]);
    });

    it.each([
      ["Replicas", { replicas: "5/7" }, 'md-0: Replicas "5/7" in the list, "4/7" in kubectl'],
      ["Up to date", { upToDate: "7/7" }, 'md-0: Up to date "7/7" in the list, "3/7" in kubectl'],
      ["the version", { version: "v1.36.4" }, 'md-0: the version "v1.36.4" in the list, "v1.37.0" in kubectl'],
      ["the Cluster", { cluster: "workload-b" }, 'md-0: the Cluster "workload-b" in the list, "workload-a" in kubectl'],
      [
        "a counter of the tooltip",
        { replicasLines: row.replicasLines.with(2, "Ready: 7 Machines") },
        "md-0: Ready 7 in the list, 5 in kubectl",
      ],
      [
        "a counter with no line",
        { replicasLines: row.replicasLines.slice(0, 4) },
        "md-0: the tooltip of its Replicas has no line Up to date",
      ],
    ])("says %s that differs, and that alone", (_what, changed, difference) => {
      expect(replicaRowDifferences(deployment, { ...row, ...changed })).toEqual([difference]);
    });

    it("compares each counter of the section Replicas of the details, one with no value said", () => {
      const values = new Map([
        ["Desired", "7 Machines"],
        ["Current", "8 Machines"],
        ["Ready", "5 Machines"],
        ["Available", "4 Machines"],
        ["Up to date", "3 Machines"],
      ]);

      expect(replicaDetailDifferences(deployment, values)).toEqual([]);
      expect(replicaDetailDifferences(deployment, new Map([...values, ["Current", "7 Machines"]]))).toEqual([
        "md-0: Current 7 in the details, 8 in kubectl",
      ]);
      expect(replicaDetailDifferences(deployment, new Map([...values, ["Available", ""]]))).toEqual([
        "md-0: the section Replicas of its details has no line Available",
      ]);
    });
  });

  describe("the rows of the Rollout against those that clusterctl prints under the MachineDeployment", () => {
    const NAME = "freelens-capi-md-md-0-ttd2x";
    const rows = describedTree(MD_TREE);
    const shown = [
      {
        revision: "1 Current",
        name: `${NAME}-b4lzj`,
        replicas: "2/2",
        version: "v1.37.0",
        machines: "2 Machines: 1 Healthy, 1 Unhealthy",
      },
    ];

    it("says nothing when they agree", () => {
      expect(describedSetsDifferences(rows, NAME, shown)).toEqual([]);
    });

    it.each([
      ["replicas", "1/2", `${NAME}-b4lzj: Replicas "1/2" in the Rollout, "2/2" in clusterctl`],
      ["version", "v1.36.4", `${NAME}-b4lzj: the version "v1.36.4" in the Rollout, "v1.37.0" in clusterctl`],
      ["machines", "3 Machines: 3 Healthy", `${NAME}-b4lzj: Machines "3" in the Rollout, "2" in clusterctl`],
      ["machines", "No Machines", `${NAME}-b4lzj: Machines "0" in the Rollout, "2" in clusterctl`],
    ])("says the %s that differ: %s", (field, value, difference) => {
      expect(describedSetsDifferences(rows, NAME, [{ ...shown[0], [field]: value }])).toEqual([difference]);
    });

    it("says a MachineSet that one side alone has, and a tree with no row of the MachineDeployment or of its MachineSets", () => {
      expect(describedSetsDifferences(rows, NAME, [])).toEqual([
        `the Rollout has no row of ${NAME}-b4lzj, which clusterctl prints`,
      ]);
      expect(describedSetsDifferences(rows, NAME, [...shown, { ...shown[0], name: "another" }])).toEqual([
        "the Rollout has a row of another, which clusterctl does not print",
      ]);
      expect(describedSetsDifferences(rows, "another", shown)).toEqual([
        "clusterctl prints no row of the MachineDeployment another",
      ]);
      expect(
        describedSetsDifferences(
          rows.filter((row) => row.object?.kind !== "MachineSet"),
          NAME,
          shown,
        ),
      ).toEqual([`clusterctl prints no MachineSet under ${NAME}`]);
    });
  });

  describe("during a rollout and at its end", () => {
    // What kubectl reads half way: the old MachineSet first, as it lists them by name, and one of another
    // MachineDeployment, each count with a value of its own.
    const HALF_WAY = [
      "MachineDeployment|md-0|7|8|5|4|3|v1.37.0|10|True|",
      "MachineSet|md-0-a|5|6|2|1|0|v1.36.4|9||md-0",
      "MachineSet|md-0-b|2|3|1|0||v1.37.0|10||md-0",
      "MachineSet|md-1-a|1|1|1|1|1|v1.37.0|1||md-1",
    ].join("\n");
    const halfWay = printedRollout(HALF_WAY);
    const rolling = { word: "Rolling out", text: "Rolling out 45s" };
    const shown: ShownRollout = {
      replicas: "4/7",
      upToDate: "3/7",
      version: "v1.37.0",
      activities: [rolling, { word: "Scaling up", text: "Scaling up 40s" }],
      detailActivities: [rolling],
      counters: new Map([
        ["Desired", "7 Machines"],
        ["Current", "8 Machines"],
        ["Ready", "5 Machines"],
        ["Available", "4 Machines"],
        ["Up to date", "3 Machines"],
      ]),
      revision: "10",
      sets: [
        { revision: "10 Current", name: "md-0-b", replicas: "0/2", version: "v1.37.0" },
        { revision: "9 Old", name: "md-0-a", replicas: "1/5", version: "v1.36.4" },
      ],
    };
    const idle = [{ word: "Idle", text: "Idle" }];
    // Before the rollout and at its end, with two Machines.
    const before = printedRollout(
      "MachineDeployment|md-0|2|2|2|2|2|v1.37.0|9|False|\nMachineSet|md-0-a|2|2|2|2|2|v1.37.0|9||md-0",
    );
    const after = printedRollout(
      "MachineDeployment|md-0|2|2|2|2|2|v1.37.0|10|False|\nMachineSet|md-0-b|2|2|2|2|2|v1.37.0|10||md-0",
    );
    const machines = printedOwnedMachines("m-1|md-0-b||True|True\nm-2|md-0-b||True|True\ncp-1|kcp||False|False");
    const machinesBefore = printedOwnedMachines("m-8|md-0-a||True|True\nm-9|md-0-a||True|True\ncp-1|kcp||False|False");
    const settled: ShownRollout = {
      replicas: "2/2",
      upToDate: "2/2",
      version: "v1.37.0",
      activities: idle,
      detailActivities: idle,
      counters: new Map([...shown.counters.keys()].map((label) => [label, "2 Machines"])),
      revision: "10",
      sets: [{ revision: "10 Current", name: "md-0-b", replicas: "2/2", version: "v1.37.0" }],
    };

    it("reads the lines of the jsonpath, the MachineSets of the MachineDeployment alone, the highest revision first as a number", () => {
      expect(halfWay.deployment).toEqual({
        kind: "MachineDeployment",
        name: "md-0",
        desired: 7,
        current: 8,
        ready: 5,
        available: 4,
        upToDate: 3,
        version: "v1.37.0",
        revision: "10",
        rollingOut: "True",
        controller: undefined,
      });
      expect(halfWay.sets.map(({ name, revision }) => [name, revision])).toEqual([
        ["md-0-b", "10"],
        ["md-0-a", "9"],
      ]);
      expect(halfWay.sets[0].upToDate).toBeUndefined();
      expect(halfWay.sets[1].upToDate).toBe(0);
      expect(() => printedRollout("")).toThrow("kubectl prints 0 MachineDeployments, not one");
      expect(() => printedRollout("MachineSet|md-0-a")).toThrow('Not an object of the jsonpath: "MachineSet|md-0-a"');
      // Each path writes as many fields as a line is read with, and the annotation has the dots of its key escaped.
      expect(ROLLOUT_PATH.split('{"|"}')).toHaveLength(11);
      expect(ROLLOUT_PATH).toContain("{.metadata.annotations.machinedeployment\\.clusters\\.x-k8s\\.io/revision}");
      expect(OWNED_MACHINE_PATH.split('{"|"}')).toHaveLength(5);
    });

    it("reads a Machine with its controller, its deletion and its two conditions, a field not written undefined", () => {
      expect(printedOwnedMachines("m-1|md-0-a|2026-12-27T10:00:00Z|False|True\nm-2|||| \n")).toEqual([
        { name: "m-1", controller: "md-0-a", deleting: true, upToDate: "False", available: "True" },
        { name: "m-2", controller: undefined, deleting: false, upToDate: undefined, available: undefined },
      ]);
    });

    it("says nothing when the page agrees with kubectl, half way and at the end", () => {
      expect(rolloutDifferences(halfWay, shown)).toEqual([]);
      expect(rolloutDifferences(after, settled)).toEqual([]);
    });

    it.each<[string, Partial<ShownRollout>, string]>([
      ["the cell Up to date", { upToDate: "4/7" }, 'md-0: Up to date "4/7" in the list, "3/7" in kubectl'],
      [
        "a counter of the details",
        { counters: new Map([...shown.counters, ["Up to date", "4 Machines"]]) },
        "md-0: Up to date 4 in the details, 3 in kubectl",
      ],
      ["a row with no Rolling out", { activities: idle }, "md-0: Idle in the list, RollingOut True in kubectl"],
      [
        "details with no Rolling out",
        { detailActivities: [] },
        "md-0: no activity in the details, RollingOut True in kubectl",
      ],
      ["the revision", { revision: "9" }, 'md-0: Revision "9" in the details, "10" in kubectl'],
      [
        "an old MachineSet that reads Current",
        { sets: [shown.sets[0], { ...shown.sets[1], revision: "9 Current" }] },
        "the MachineSets 10 Current, md-0-b; 9 Current, md-0-a in the Rollout, 10 Current, md-0-b; 9 Old, md-0-a in kubectl",
      ],
      [
        "the MachineSets in another order",
        { sets: [...shown.sets].reverse() },
        "the MachineSets 9 Old, md-0-a; 10 Current, md-0-b in the Rollout, 10 Current, md-0-b; 9 Old, md-0-a in kubectl",
      ],
      [
        "the replicas of a MachineSet",
        { sets: [shown.sets[0], { ...shown.sets[1], replicas: "5/5" }] },
        'md-0-a: Replicas "5/5" in the Rollout, "1/5" in kubectl',
      ],
    ])("says %s that differs, and that alone", (_what, changed, difference) => {
      expect(rolloutDifferences(halfWay, { ...shown, ...changed })).toEqual([difference]);
    });

    it("says a Rolling out that kubectl does not read", () => {
      expect(rolloutDifferences(after, { ...settled, activities: [rolling] })).toEqual([
        "md-0: Rolling out in the list, RollingOut False in kubectl",
      ]);
    });

    it("says a Rolling out with no duration, in the row or in the details, and two MachineSets that read Current, in any read", () => {
      expect(rolloutReadProblems(shown)).toEqual([]);
      expect(rolloutReadProblems({ ...shown, activities: [{ word: "Rolling out", text: "Rolling out" }] })).toEqual([
        'the activity "Rolling out" says no duration',
      ]);
      expect(
        rolloutReadProblems({ ...shown, detailActivities: [{ word: "Rolling out", text: "Rolling out N/A" }] }),
      ).toEqual(['the activity "Rolling out N/A" says no duration']);
      expect(
        rolloutReadProblems({ ...shown, activities: [{ word: "Rolling out", text: "Rolling out 2m5s" }] }),
      ).toEqual([]);
      expect(
        rolloutReadProblems({ ...shown, sets: [shown.sets[0], { ...shown.sets[1], revision: "9 Current" }] }),
      ).toEqual(["md-0-b and md-0-a both read Current"]);
    });

    it("says what of a rollout is left running: RollingOut, a second MachineSet, a counter, and a Machine", () => {
      expect(unsettledRollout(after, machines, ["md-0-a"])).toEqual([]);
      expect(unsettledRollout(before, machinesBefore)).toEqual([]);
      expect(unsettledRollout({ ...after, deployment: { ...after.deployment, rollingOut: "True" } }, machines)).toEqual(
        ["md-0: RollingOut is True"],
      );
      expect(unsettledRollout({ ...after, sets: [...after.sets, ...before.sets] }, machines)).toEqual([
        "md-0 controls 2 MachineSets, not one",
      ]);
      expect(unsettledRollout(after, machines, ["md-0-b"])).toEqual(["the MachineSet md-0-b is still there"]);
      expect(unsettledRollout({ ...after, deployment: { ...after.deployment, upToDate: 1 } }, machines)).toEqual([
        "md-0: Up to date 1 of 2 desired",
      ]);
      expect(unsettledRollout(after, machines.slice(1))).toEqual(["md-0 has 1 Machines, of 2 desired"]);
      expect(
        unsettledRollout(after, [
          { ...machines[0], deleting: true },
          { ...machines[1], upToDate: "False", available: undefined },
        ]),
      ).toEqual([
        "the Machine m-1 is deleting",
        "the Machine m-2: UpToDate False",
        "the Machine m-2: Available not written",
      ]);
    });

    it("says the end of a rollout only with the next revision, the old MachineSet gone, and Idle in the row and in the details", () => {
      expect(rolloutEndProblems(before, after, machines, settled)).toEqual([]);
      // Before its controller begins, everything is at rest, and nothing has ended.
      expect(
        rolloutEndProblems(before, before, machinesBefore, {
          ...settled,
          revision: "9",
          sets: [{ ...settled.sets[0], revision: "9 Current", name: "md-0-a" }],
        }),
      ).toEqual(["the MachineSet md-0-a is still there", "md-0 is at the revision 9, not 10"]);
      expect(
        rolloutEndProblems(before, after, machines, {
          ...settled,
          activities: [{ word: "Scaling down", text: "Scaling down 5s" }],
          detailActivities: [],
        }),
      ).toEqual(["md-0: Scaling down in the list, not Idle", "md-0: no activity in the details, not Idle"]);
      // A page that has not followed the end yet.
      expect(rolloutEndProblems(before, after, machines, { ...settled, replicas: "1/2" })).toEqual([
        'md-0: Replicas "1/2" in the list, "2/2" in kubectl',
      ]);
    });
  });
});

describe("the ClusterClasses that kubectl prints, against the list (SPEC-0012, With the real project)", () => {
  // As the printer of kubectl aligns them, at least three spaces apart, a cell with no value empty.
  const printed = (...rows: string[]) => ["NAME          VARIABLES READY   AGE", ...rows, ""].join("\n");
  const row = { name: "quick-start", variablesReady: "True", age: "42m" };
  const listed = { name: "quick-start", health: "Healthy", age: "42m" };

  it("are read by the columns that the header names, a cell with no value undefined", () => {
    expect(
      printedClusterClasses(printed("quick-start   True              42m", "other                           5d3h")),
    ).toEqual([row, { name: "other", variablesReady: undefined, age: "5d3h" }]);
    // The column Paused, of a priority above 0, which --output wide alone prints.
    expect(
      printedClusterClasses(
        "NAME          PAUSED   VARIABLES READY   AGE\nquick-start   False    True              42m\n",
      ),
    ).toEqual([row]);
  });

  it("are none in a namespace with none, and are refused with the header of another version of the definition", () => {
    expect(printedClusterClasses("")).toEqual([]);
    expect(() => printedClusterClasses("NAME          AGE\nquick-start   42m\n")).toThrow(
      "The table of kubectl has no column VARIABLES READY: NAME          AGE",
    );
  });

  it.each([
    ["45s", [45, 46]],
    ["9m12s", [552, 553]],
    ["42m", [2520, 2580]],
    ["3h", [10800, 14400]],
    ["3h20m", [12000, 12060]],
    ["2d5h", [190800, 194400]],
    ["30d", [2592000, 2678400]],
  ])("have an age of %s from its first second up to its last unit", (text, bounds) => {
    expect(ageBounds(text)).toEqual(bounds);
  });

  it.each([[""], ["N/A"], ["<unknown>"], ["42"], ["m"], ["-3m"], ["42 m"], ["42m ago"]])(
    'have no age in the text "%s"',
    (text) => {
      expect(ageBounds(text)).toBeUndefined();
    },
  );

  it("agree with a row of the same Condition and of an age that both texts may stand for, whatever the unit at which each is cut", () => {
    expect(clusterClassDifferences(row, listed)).toEqual([]);
    expect(clusterClassDifferences(row, { ...listed, health: "Degraded" })).toEqual([]);
    expect(clusterClassDifferences({ ...row, variablesReady: "False" }, { ...listed, health: "Unhealthy" })).toEqual(
      [],
    );
    expect(clusterClassDifferences({ ...row, variablesReady: undefined }, { ...listed, health: "Unknown" })).toEqual(
      [],
    );
    expect(clusterClassDifferences({ ...row, age: "9m59s" }, { ...listed, age: "9m59s" })).toEqual([]);
    expect(clusterClassDifferences({ ...row, age: "3h" }, { ...listed, age: "3h20m" })).toEqual([]);
  });

  it.each([
    ["Healthy", "False", "the Condition of quick-start is Healthy, and kubectl prints Variables Ready False"],
    ["Unhealthy", "True", "the Condition of quick-start is Unhealthy, and kubectl prints Variables Ready True"],
    ["Healthy", undefined, "the Condition of quick-start is Healthy, and kubectl prints Variables Ready with no value"],
    ["", "True", "the Condition of quick-start is , and kubectl prints Variables Ready True"],
  ])("differ from a row whose Condition is %s with Variables Ready %s", (health, variablesReady, problem) => {
    expect(clusterClassDifferences({ ...row, variablesReady }, { ...listed, health })).toEqual([problem]);
  });

  it.each([["43m"], ["41m"], ["42s"], ["N/A"], [""]])('differ from a row whose Age is "%s"', (age) => {
    expect(clusterClassDifferences(row, { ...listed, age })).toEqual([
      `the Age of quick-start is "${age}", and kubectl prints "42m"`,
    ]);
  });

  it("differ from the row of another class, and when kubectl prints no age", () => {
    expect(clusterClassDifferences(row, { ...listed, name: "other" })).toEqual([
      "the row is of other, and kubectl prints quick-start",
    ]);
    expect(clusterClassDifferences({ ...row, age: undefined }, listed)).toEqual([
      'the Age of quick-start is "42m", and kubectl prints ""',
    ]);
  });
});

describe("the Clusters of a ClusterClass by their class references (SPEC-0012, P4)", () => {
  const references = [
    "default|freelens-capi-md||quick-start",
    "default|freelens-capi-mp|default|quick-start",
    "other|elsewhere||quick-start",
    "other|shared|default|quick-start",
    "default|of-another|other|quick-start",
    "default|without-topology||",
    "default|longer||quick-start-2",
    "",
  ].join("\n");

  it("are those whose reference names it, in the namespace of the Cluster when it names none, never by the name alone", () => {
    expect(clustersOfClass(references, "default", "quick-start")).toEqual([
      "default/freelens-capi-md",
      "default/freelens-capi-mp",
      "other/shared",
    ]);
    expect(clustersOfClass(references, "other", "quick-start")).toEqual(["other/elsewhere", "default/of-another"]);
    expect(clustersOfClass("", "default", "quick-start")).toEqual([]);
  });

  it("are refused from a line that is not a reference, as of an output cut short", () => {
    for (const line of ["default|freelens-capi-md", "default|freelens-capi-md||quick-start|more", "|a||b", "error"]) {
      expect(() => clustersOfClass(line, "default", "quick-start"), line).toThrow(
        `"${line}" is not the class reference of a Cluster`,
      );
    }
  });

  it("are asked with the reference alone, never with the object whole", () => {
    expect([...CLASS_REFERENCES_PATH.matchAll(/\{(\.[^}]+)\}/g)].map(([, path]) => path)).toEqual([
      ".metadata.namespace",
      ".metadata.name",
      ".spec.topology.classRef.namespace",
      ".spec.topology.classRef.name",
    ]);
    // The end of the line, as the jsonpath of kubectl writes it.
    expect(CLASS_REFERENCES_PATH.endsWith('{"\\n"}{end}')).toBe(true);
  });
});

describe("the names of the variables and of the patches (SPEC-0012, With the real project)", () => {
  it("are read one on each line", () => {
    expect(printedNames("imageRepository\netcdImageTag\n")).toEqual(["imageRepository", "etcdImageTag"]);
    expect(printedNames("")).toEqual([]);
  });

  it("agree in their order, and differ by a name of one side, by the order, and when kubectl prints none", () => {
    expect(namesDifferences("Patches", ["a", "b"], ["a", "b"])).toEqual([]);
    expect(namesDifferences("Patches", ["a", "b"], ["a", "c"])).toEqual([
      "the table of the Patches lacks b",
      "the table of the Patches shows c, which kubectl does not print",
    ]);
    expect(namesDifferences("Patches", ["a", "b"], ["b", "a"])).toEqual([
      "the table of the Patches reads b, a, and kubectl prints a, b",
    ]);
    expect(namesDifferences("Patches", ["a"], ["a", "a"])).toEqual([
      "the table of the Patches reads a, a, and kubectl prints a",
    ]);
    expect(namesDifferences("Patches", [], [])).toEqual(["kubectl prints no name of the Patches"]);
  });
});

describe("the version on the row of a Cluster of clusterctl describe cluster (R4.25; SPEC-0012, With the real project)", () => {
  // The prefix of the tree at one level, and the row of a part with a version of its own.
  const rows = (cluster: string) =>
    table(
      `${cluster.padEnd(43)}2/2       2          2      2           True    Available  5m`,
      "\u2514\u2500KubeadmControlPlane default/workload-a, v0.0.9  1/1       1          1      1           True    Available  5m",
    );

  it("is that of its topology, and none on the row of a Cluster with no topology, with no row, or of another namespace", () => {
    expect(describedVersion(rows("Cluster default/workload-a, v0.0.2"), "default", "workload-a")).toBe("v0.0.2");
    expect(describedVersion(rows("Cluster default/workload-a"), "default", "workload-a")).toBeUndefined();
    expect(describedVersion(rows("Cluster default/workload-a, v0.0.2"), "default", "workload")).toBeUndefined();
    expect(describedVersion(rows("Cluster other/workload-a, v0.0.2"), "default", "workload-a")).toBeUndefined();
    expect(describedVersion("", "default", "workload-a")).toBeUndefined();
  });
});

describe("the parts of a topology that kubectl reads, against the section Topology (SPEC-0012, P11, P12)", () => {
  const PLANE: PrintedPart = { kind: "KubeadmControlPlane", name: "md-x1", version: "v2", reported: ["v2"] };
  const WORKERS: PrintedPart = { kind: "MachineDeployment", name: "md-0", version: "v2", reported: ["v2"] };
  const shown = (part: PrintedPart, change: Partial<ShownPart> = {}): ShownPart => ({
    kind: part.kind,
    name: part.name,
    versions: part.version,
    stage: undefined,
    ...change,
  });

  it("are read from their lines, with each version that they report, and none before the project writes them", () => {
    expect(printedParts("MachineDeployment", "md-0|v2|v1 v2 \nmd-1|v2|\n")).toEqual([
      { kind: "MachineDeployment", name: "md-0", version: "v2", reported: ["v1", "v2"] },
      { kind: "MachineDeployment", name: "md-1", version: "v2", reported: [] },
    ]);
    expect(printedParts("MachinePool", "")).toEqual([]);
    for (const line of ["|v2|v2", "md-0||v2", "md-0|v2", "md-0|v2|v2|more"]) {
      expect(() => printedParts("MachinePool", line), line).toThrow(`"${line}" is not a part of the kind MachinePool`);
    }
    expect(partPath(".metadata.name", ".spec.version")).toBe(
      '{range .items[*]}{.metadata.name}{"|"}{.spec.version}{"|"}{range .status.versions[*]}{.version}{" "}{end}{"\\n"}{end}',
    );
  });

  it("read a cell Versions with the version asked alone, or with those reported without their counts", () => {
    expect(shownVersions("v2")).toEqual({ wanted: "v2", reported: undefined });
    expect(shownVersions("wanted v2, reported v1: 1, v2: 2")).toEqual({ wanted: "v2", reported: ["v1", "v2"] });
    expect(shownVersions("wanted v2, reported v1")).toEqual({ wanted: "v2", reported: ["v1"] });
  });

  it("agree with the versions of their objects, with no stage, or with the stage that their versions give while an upgrade is on", () => {
    expect(partsDifferences("v2", [PLANE, WORKERS], [shown(PLANE), shown(WORKERS)])).toEqual([]);
    expect(
      partsDifferences("v2", [PLANE, WORKERS], [shown(PLANE, { stage: "done" }), shown(WORKERS, { stage: "done" })]),
    ).toEqual([]);
    // Nothing reported yet.
    expect(partsDifferences("v2", [{ ...WORKERS, reported: [] }], [shown(WORKERS)])).toEqual([]);

    const upgrading = { ...WORKERS, reported: ["v1", "v2"] };

    expect(
      partsDifferences(
        "v2",
        [upgrading],
        [shown(upgrading, { versions: "wanted v2, reported v1: 1, v2: 1", stage: "in progress" })],
      ),
    ).toEqual([]);

    const waiting = { ...WORKERS, version: "v1", reported: ["v1"] };

    expect(partsDifferences("v2", [waiting], [shown(waiting, { stage: "not yet" })])).toEqual([]);
    expect(partsDifferences("v3", [WORKERS], [shown(WORKERS, { stage: "at the step v2" })])).toEqual([]);
    // The control plane by its own activity.
    expect(partsDifferences("v2", [PLANE], [shown(PLANE, { stage: "in progress" })])).toEqual([]);
  });

  it("differ by a part of one side alone, by its kind too", () => {
    expect(
      partsDifferences("v2", [PLANE, WORKERS], [shown(PLANE), shown({ ...WORKERS, kind: "MachinePool" })]),
    ).toEqual([
      "the section shows the part MachinePool md-0, which kubectl does not read",
      "the section lacks the part MachineDeployment md-0",
    ]);
  });

  it("differ by the version asked, by those reported, and by one reported that the section does not show", () => {
    expect(partsDifferences("v2", [WORKERS], [shown(WORKERS, { versions: "v1" })])).toEqual([
      "the part MachineDeployment md-0 asks v1, and its object v2",
    ]);

    const upgrading = { ...WORKERS, reported: ["v1", "v2"] };

    for (const versions of ["v2", "wanted v2, reported v1: 2", "wanted v2, reported v2: 1, v1: 1"]) {
      expect(partsDifferences("v2", [upgrading], [shown(upgrading, { versions })]), versions).toEqual([
        `the part MachineDeployment md-0 shows "${versions}", and its object reports v1, v2`,
      ]);
    }
    expect(partsDifferences("v2", [WORKERS], [shown(WORKERS, { versions: "wanted v2, reported v1: 1" })])).toEqual([
      'the part MachineDeployment md-0 shows "wanted v2, reported v1: 1", and its object reports v2',
    ]);
  });

  it("differ by a stage that their versions do not give", () => {
    const stage = (part: PrintedPart, word: string, versions = part.version) =>
      partsDifferences("v2", [part], [shown(part, { stage: word, versions })]);

    expect(stage(WORKERS, "in progress")).toEqual([
      'the stage of the part MachineDeployment md-0 is "in progress", and its object asks v2 of v2 and reports v2',
    ]);
    expect(stage(WORKERS, "not yet")).toHaveLength(1);
    expect(stage({ ...WORKERS, version: "v1", reported: ["v1"] }, "done")).toHaveLength(1);
    expect(stage({ ...WORKERS, reported: ["v1"] }, "done", "wanted v2, reported v1: 1")).toHaveLength(1);
    expect(stage(PLANE, "not yet")).toHaveLength(1);
    expect(stage(PLANE, "")).toHaveLength(1);
  });
});

describe('a KubeadmControlPlane of the real project (SPEC-0011, "With the real project")', () => {
  // Every counter has a value of its own, so that two read in each other's place fail.
  const LINE = "md-8f2kx|freelens-capi-md|7|5|2|1|4|v1.37.0|v1.36.4 v1.37.0|true|True|Available";
  const [printed] = printedControlPlanes(LINE);
  const shown: ShownControlPlane = {
    name: "md-8f2kx",
    cluster: "freelens-capi-md",
    replicas: "1/7",
    version: "wanted v1.37.0, reported v1.36.4: 3, v1.37.0: 2",
    initialized: "Yes",
    status: "Available",
    replicasLines: [
      "Desired: 7 Machines, set by the topology of its Cluster",
      "Current: 5 Machines",
      "Ready: 2 Machines",
      "Available: 1 Machine",
      "Up to date: 4 Machines",
    ],
  };
  const tree = (cells: readonly string[]) =>
    describedTree(
      laidOut([
        ["Cluster default/freelens-capi-md, v1.37.0", "9/9", "9", "9", "9", "True", "Available", "5m"],
        [`${T}DevCluster default/md-8f2kx`],
        [`${T}KubeadmControlPlane default/md-8f2kx, v1.37.0`, ...cells, "5m"],
        [`${L}Workers`],
      ]),
    );

  it("is read from the line of the jsonpath, field by field, a field that the object does not hold undefined and never 0", () => {
    expect(printed).toEqual({
      name: "md-8f2kx",
      cluster: "freelens-capi-md",
      desired: 7,
      current: 5,
      ready: 2,
      available: 1,
      upToDate: 4,
      version: "v1.37.0",
      versions: ["v1.36.4", "v1.37.0"],
      initialized: "true",
      status: "True",
      reason: "Available",
    });
    expect(printedControlPlanes("plane||1||0||||||| \n\n")).toEqual([
      {
        name: "plane",
        cluster: undefined,
        desired: 1,
        current: undefined,
        ready: 0,
        available: undefined,
        upToDate: undefined,
        version: undefined,
        versions: [],
        initialized: undefined,
        status: undefined,
        reason: undefined,
      },
    ]);
    expect(printedControlPlanes("")).toEqual([]);
    expect(() => printedControlPlanes("plane|md|1")).toThrow('Not a KubeadmControlPlane of the jsonpath: "plane|md|1"');
    // The path writes as many fields as a line is read with, a line for each object, a key with its dots escaped, and
    // nothing of the kubeadm configuration.
    expect(CONTROL_PLANE_PATH.split('{"|"}')).toHaveLength(12);
    expect(CONTROL_PLANE_PATH.startsWith("{range .items[*]}{.metadata.name}")).toBe(true);
    expect(CONTROL_PLANE_PATH.endsWith('{"\\n"}{end}')).toBe(true);
    expect(CONTROL_PLANE_PATH).toContain("{.metadata.labels.cluster\\.x-k8s\\.io/cluster-name}");
    expect(CONTROL_PLANE_PATH.match(/\.spec\.[a-zA-Z]+/g)).toEqual([".spec.replicas", ".spec.version"]);
  });

  it("agrees with its row when each cell does, and says each that does not", () => {
    expect(controlPlaneDifferences(printed, shown)).toEqual([]);

    const { name } = printed;
    const line = (index: number, text: string): ShownControlPlane => ({
      ...shown,
      replicasLines: shown.replicasLines.map((each, at) => (at === index ? text : each)),
    });

    expect(controlPlaneDifferences(printed, line(0, "Desired: 6 Machines"))).toEqual([
      `${name}: Desired "6" in the list, "7" in kubectl`,
    ]);
    expect(controlPlaneDifferences(printed, line(2, "Ready: N/A, not written yet"))).toEqual([
      `${name}: Ready "N/A" in the list, "2" in kubectl`,
    ]);
    expect(controlPlaneDifferences(printed, line(4, ""))).toEqual([
      `${name}: the tooltip of its Replicas has no line Up to date`,
    ]);
    expect(controlPlaneDifferences(printed, { ...shown, replicas: "2/7" })).toEqual([
      `${name}: Replicas "2/7" in the list, "1/7" in kubectl`,
    ]);
    expect(controlPlaneDifferences(printed, { ...shown, cluster: "freelens-capi-mp" })).toEqual([
      `${name}: Cluster "freelens-capi-mp" in the list, "freelens-capi-md" in kubectl`,
    ]);
    expect(controlPlaneDifferences(printed, { ...shown, initialized: "No" })).toEqual([
      `${name}: Initialized "No" in the list, "Yes" in kubectl`,
    ]);
    expect(controlPlaneDifferences({ ...printed, initialized: undefined }, { ...shown, initialized: "No" })).toEqual(
      [],
    );
  });

  it("agrees on the versions when the cell gives those reported only where one is not the version wanted", () => {
    const { name } = printed;

    expect(controlPlaneDifferences(printed, { ...shown, version: "v1.37.0" })).toEqual([
      `${name}: the versions reported "" in the list, "v1.36.4, v1.37.0" in kubectl`,
    ]);
    expect(controlPlaneDifferences({ ...printed, versions: ["v1.37.0"] }, { ...shown, version: "v1.37.0" })).toEqual(
      [],
    );
    expect(controlPlaneDifferences({ ...printed, versions: [] }, { ...shown, version: "v1.37.0" })).toEqual([]);
    expect(
      controlPlaneDifferences(printed, { ...shown, version: "wanted v1.36.4, reported v1.36.4: 3, v1.37.0: 2" }),
    ).toEqual([`${name}: the version wanted "v1.36.4" in the list, "v1.37.0" in kubectl`]);
  });

  it("agrees on the Status with the reason of an Available that is True, and asks some word of any other", () => {
    const { name } = printed;
    const failing = { ...printed, status: "False", reason: "NotAvailable" };

    expect(controlPlaneDifferences(printed, { ...shown, status: "NotAvailable" })).toEqual([
      `${name}: Status "NotAvailable" in the list, "Available" in kubectl`,
    ]);
    expect(controlPlaneDifferences(failing, { ...shown, status: "Control plane not yet initialized" })).toEqual([]);
    expect(controlPlaneDifferences(failing, { ...shown, status: "N/A" })).toEqual([
      `${name}: Status "N/A" in the list, while its Available is False in kubectl`,
    ]);
    expect(
      controlPlaneDifferences({ ...printed, status: undefined, reason: undefined }, { ...shown, status: "N/A" }),
    ).toEqual([]);
  });

  it("agrees with its row of clusterctl on the counters, on Available and on the health that it allows, and says each that does not", () => {
    const details = {
      health: "Healthy",
      summary: "Available: True, Available 5m ago",
      counters: replicaCountersOf(shown.replicasLines),
    };
    const rows = tree(["5/7", "1", "2", "4", "True", "Available"]);
    const { name } = printed;

    expect(describedControlPlaneDifferences(rows, name, details)).toEqual([]);
    expect(describedControlPlaneDifferences(rows, name, { ...details, health: "Degraded" })).toEqual([]);
    expect(describedControlPlaneDifferences(rows, name, { ...details, health: "Unhealthy" })).toEqual([
      `${name}: the health Unhealthy, while clusterctl prints True`,
    ]);
    expect(
      describedControlPlaneDifferences(rows, name, { ...details, summary: "Available: False, NotAvailable" }),
    ).toEqual([
      `${name}: status False in the summary, True in clusterctl`,
      `${name}: reason NotAvailable in the summary, Available in clusterctl`,
    ]);
    expect(describedControlPlaneDifferences(rows, name, { ...details, summary: "Ready: True, Available" })).toEqual([
      `${name}: type Ready in the summary, Available in clusterctl`,
    ]);
    expect(describedControlPlaneDifferences(rows, name, { ...details, summary: "" })).toEqual([
      `${name}: the details give no summary: ""`,
    ]);
    expect(
      describedControlPlaneDifferences(tree(["5/7", "1", "3", "4", "True", "Available"]), name, details),
    ).toHaveLength(1);
    // A control plane that is not available is Unhealthy, and one that says neither is Unknown.
    for (const [status, health] of [
      ["False", "Unhealthy"],
      ["Unknown", "Unknown"],
    ]) {
      const described = tree(["5/7", "1", "2", "4", status, "SomeReason"]);

      expect(
        describedControlPlaneDifferences(described, name, {
          ...details,
          health,
          summary: `Available: ${status}, SomeReason`,
        }),
      ).toEqual([]);
      expect(
        describedControlPlaneDifferences(described, name, { ...details, summary: `Available: ${status}, SomeReason` }),
      ).toEqual([`${name}: the health Healthy, while clusterctl prints ${status}`]);
    }
    expect(describedControlPlaneDifferences(rows, "another", details)).toEqual([
      "clusterctl prints no row of the KubeadmControlPlane another",
    ]);
  });
});

describe("the Members of a KubeadmControlPlane of the real project and their certificates (SPEC-0011, P10, With the real project)", () => {
  const LINES = [
    "md-b|Available=True=Available APIServerPodHealthy=True=PodRunning ControllerManagerPodHealthy=False=PodFailed SchedulerPodHealthy=Unknown=InspectionFailed EtcdPodHealthy=True=PodRunning |2027-11-02T10:11:12Z",
    "md-a|APIServerPodHealthy=True=PodRunning ControllerManagerPodHealthy=True=PodRunning SchedulerPodHealthy=True=PodRunning EtcdPodHealthy=True=PodRunning EtcdMemberHealthy=True=Healthy |",
  ].join("\n");
  const printed = printedMembers(LINES);
  const ok = (reason: string) => ({ weight: "Ok", reason });
  const shown: ShownMember[] = [
    {
      name: "md-a",
      conditions: {
        "API server": ok("PodRunning"),
        "Controller manager": ok("PodRunning"),
        Scheduler: ok("PodRunning"),
        "etcd Pod": ok("PodRunning"),
        "etcd member": ok("Healthy"),
      },
    },
    {
      name: "md-b",
      conditions: {
        "API server": ok("PodRunning"),
        "Controller manager": { weight: "Issue", reason: "PodFailed" },
        Scheduler: { weight: "Unknown", reason: "InspectionFailed" },
        "etcd Pod": ok("PodRunning"),
        "etcd member": { weight: undefined, reason: undefined },
      },
    },
  ];
  const withCell = (title: string, cell: ShownMember["conditions"][string]): ShownMember[] => [
    shown[0],
    { ...shown[1], conditions: { ...shown[1].conditions, [title]: cell } },
  ];

  it("are read from the lines of the jsonpath, each condition by its type, and refused with another number of parts", () => {
    expect(printed.map(({ name, expiry }) => [name, expiry])).toEqual([
      ["md-b", "2027-11-02T10:11:12Z"],
      ["md-a", undefined],
    ]);
    expect(printed[0].conditions.get("ControllerManagerPodHealthy")).toEqual({ status: "False", reason: "PodFailed" });
    expect(printed[0].conditions.has("EtcdMemberHealthy")).toBe(false);
    expect(printedMembers("md-c||\n")).toEqual([{ name: "md-c", conditions: new Map(), expiry: undefined }]);
    expect(() => printedMembers("md-c|Ready=True=Ready")).toThrow("Not a Machine of the jsonpath");
    expect(() => printedMembers("md-c|Ready=True|")).toThrow('Not a condition of the jsonpath: "Ready=True"');
    expect(CONTROL_PLANE_MACHINE_PATH.split('{"|"}')).toHaveLength(3);
    // A range for the Machines and one for the conditions of each, each closed.
    expect(CONTROL_PLANE_MACHINE_PATH.match(/\{range /g)).toHaveLength(2);
    expect(CONTROL_PLANE_MACHINE_PATH.match(/\{end\}/g)).toHaveLength(2);
  });

  it("agree with the table type by type, on the status by its weight and on the reason, whatever the order of the rows", () => {
    expect(memberDifferences(printed, shown)).toEqual([]);
    expect(memberDifferences(printed, withCell("Controller manager", ok("PodFailed")))).toEqual([
      'md-b: ControllerManagerPodHealthy "Ok PodFailed" in the details, "Issue PodFailed" in kubectl',
    ]);
    expect(memberDifferences(printed, withCell("Scheduler", { weight: "Unknown", reason: "PodRunning" }))).toEqual([
      'md-b: SchedulerPodHealthy "Unknown PodRunning" in the details, "Unknown InspectionFailed" in kubectl',
    ]);
    // A condition that the Machine does not report reads N/A, never a weight.
    expect(memberDifferences(printed, withCell("etcd member", ok("Healthy")))).toEqual([
      'md-b: EtcdMemberHealthy "Ok Healthy" in the details, "N/A" in kubectl',
    ]);
    expect(memberDifferences(printed, [shown[0], { name: "md-b", conditions: {} }])).toHaveLength(5);
    expect(memberDifferences(printed, [shown[0]])).toEqual(["the Members md-a in the details, md-b, md-a in kubectl"]);
    expect(memberDifferences([], shown)).toEqual(["the Members md-a, md-b in the details, none in kubectl"]);
  });

  it("have the time of their certificates, the same instant in any time zone, and N/A with no date", () => {
    const rows = (b: string, a = "N/A") => [
      { name: "md-a", expiry: a },
      { name: "md-b", expiry: b },
    ];

    expect(memberExpiryDifferences(printed, rows("310d ago (2027-11-02T10:11:12Z)in 310d"))).toEqual([]);
    expect(memberExpiryDifferences(printed, rows("2027-11-02T12:11:12+02:00in 310d"))).toEqual([]);
    expect(memberExpiryDifferences(printed, rows("2027-11-02T10:11:13Zin 310d"))).toEqual([
      "md-b: the certificates show 2027-11-02T10:11:13Z, and kubectl 2027-11-02T10:11:12Z",
    ]);
    expect(memberExpiryDifferences(printed, rows("N/A"))).toEqual(['md-b: the certificates show no instant: "N/A"']);
    expect(memberExpiryDifferences(printed, rows("2027-11-02T10:11:12Z", "2027-11-02T10:11:12Zin 310d"))).toEqual([
      'md-a: the certificates read "2027-11-02T10:11:12Zin 310d", and kubectl prints no date',
    ]);
    expect(memberExpiryDifferences([{ ...printed[0], expiry: "soon" }], [rows("N/A")[1]])).toEqual([
      'md-b: status.certificatesExpiryDate holds "soon", which is not a time',
    ]);
    expect(memberExpiryDifferences(printed, [rows("N/A")[1]])).toEqual([
      "the certificates of md-b in the details, md-b, md-a in kubectl",
    ]);
  });
});

describe("the health checks of the real project (SPEC-0013, With the real project)", () => {
  const LINE = "md-check|freelens-capi-md|2|1|True|worker-a worker-b\n";
  const [printed] = printedHealthChecks(LINE);
  const shown = {
    name: "md-check",
    cluster: "freelens-capi-md",
    targets: "1 of 2 healthy",
    remediation: "Allowed",
  };

  it("are read from the line of the jsonpath, field by field, a field that the object does not hold undefined and never 0", () => {
    expect(printed).toEqual({
      name: "md-check",
      cluster: "freelens-capi-md",
      expected: 2,
      healthy: 1,
      allowed: "True",
      targets: ["worker-a", "worker-b"],
    });
    expect(printedHealthChecks("\nnew|one||0|| \n")).toEqual([
      { name: "new", cluster: "one", expected: undefined, healthy: 0, allowed: undefined, targets: [] },
    ]);
    expect(printedHealthChecks("")).toEqual([]);
    expect(() => printedHealthChecks("new|one")).toThrow('Not a MachineHealthCheck of the jsonpath: "new|one"');
    // The path writes as many fields as a line is read with, a line for each object.
    expect(HEALTH_CHECK_PATH.split('{"|"}')).toHaveLength(6);
    expect(HEALTH_CHECK_PATH.startsWith("{range .items[*]}{.metadata.name}")).toBe(true);
    expect(HEALTH_CHECK_PATH.endsWith('{.status.targets[*]}{"\\n"}{end}')).toBe(true);
  });

  it("agree with their rows, whatever number follows Allowed, with no target and with no status", () => {
    expect(healthCheckDifferences([printed], [shown])).toEqual([]);
    expect(healthCheckDifferences([printed], [{ ...shown, remediation: "Allowed 1 more" }])).toEqual([]);
    expect(
      healthCheckDifferences(
        [{ ...printed, expected: 0, healthy: 0, allowed: "False" }],
        [{ ...shown, targets: "No targets", remediation: "Not allowed" }],
      ),
    ).toEqual([]);
    expect(
      healthCheckDifferences(
        [{ ...printed, expected: undefined, healthy: undefined, allowed: undefined }],
        [{ ...shown, targets: "N/A", remediation: "N/A" }],
      ),
    ).toEqual([]);
    // One counter alone is no count of the healthy: the cell says N/A for either.
    for (const missing of [{ healthy: undefined }, { expected: undefined }]) {
      expect(healthCheckDifferences([{ ...printed, ...missing }], [{ ...shown, targets: "N/A" }])).toEqual([]);
    }
  });

  it("are at rest, with the workers, once each worker runs and each check of the Cluster counts every target healthy", () => {
    const worker = (name: string, phase: string, deleting = false) => ({ name, phase, deleting });

    expect(unsettledWorkers([worker("a", "Running")])).toEqual([]);
    expect(
      unsettledWorkers([
        worker("a", "Running", true),
        worker("b", "Provisioning"),
        worker("c", ""),
        worker("d", "Running"),
      ]),
    ).toEqual(["a is deleting", "b is Provisioning", "c is of no phase"]);

    const healthy = { ...printed, healthy: 2 };

    expect(unhealthyChecks([healthy, { ...printed, cluster: "another" }], "freelens-capi-md")).toEqual([]);
    expect(
      unhealthyChecks(
        [printed, { ...printed, name: "new", expected: undefined, healthy: undefined }],
        "freelens-capi-md",
      ),
    ).toEqual(["md-check has 1 healthy of 2 targets", "new has N/A healthy of N/A targets"]);
  });

  it("differ from their rows in each thing that the comparison reads", () => {
    for (const [change, difference] of [
      [{ cluster: "freelens-capi-mp" }, "the Cluster freelens-capi-mp in the list, freelens-capi-md in kubectl"],
      [{ targets: "2 of 2 healthy" }, 'Targets "2 of 2 healthy" in the list, "1 of 2 healthy" by kubectl'],
      [{ remediation: "Not allowed" }, 'Remediation "Not allowed" in the list, "Allowed" by kubectl'],
      [{ remediation: "Allowed soon" }, 'Remediation "Allowed soon" in the list, "Allowed" by kubectl'],
    ] as const) {
      expect(healthCheckDifferences([printed], [{ ...shown, ...change }])).toEqual([`md-check: ${difference}`]);
    }
    expect(healthCheckDifferences([printed], [])).toEqual(["the list does not show the check md-check"]);
    expect(healthCheckDifferences([printed], [shown, { ...shown, name: "other" }])).toEqual([
      "the list shows the check other, which kubectl does not print",
    ]);
    expect(healthCheckDifferences([], [])).toEqual(["kubectl prints no MachineHealthCheck"]);
  });

  it("give the one check of the workers of a Cluster, and fail with words that say there is none, or more", () => {
    const workers = ["worker-b", "worker-a"];
    const ofControlPlane = { ...printed, name: "control-plane", targets: ["control-plane-a"] };

    expect(checkOfWorkers([ofControlPlane, printed], "freelens-capi-md", workers)).toBe(printed);
    for (const [checks, cluster, of] of [
      [[ofControlPlane], "freelens-capi-md", workers],
      [[printed], "freelens-capi-mp", workers],
      [[printed], "freelens-capi-md", [...workers, "worker-c"]],
      [[printed], "freelens-capi-md", []],
    ] as const) {
      expect(() => checkOfWorkers(checks, cluster, of)).toThrow(
        `The real project has no MachineHealthCheck for the workers of ${cluster}`,
      );
    }
    expect(() => checkOfWorkers([printed, { ...printed, name: "two" }], "freelens-capi-md", workers)).toThrow(
      "2 MachineHealthChecks, not one",
    );
  });

  it("are as a remediation leaves them once the target is gone, its replacement counted and every target healthy", () => {
    const before = { ...printed, healthy: 2 };
    const after = { ...before, targets: ["worker-b", "worker-c"] };

    expect(unsettledCheck(before, after, "worker-a")).toEqual([]);
    expect(unsettledCheck(before, before, "worker-a")).toEqual(["md-check still watches worker-a"]);
    expect(unsettledCheck(before, { ...after, expected: 1, healthy: 1 }, "worker-a")).toEqual([
      "md-check has 1 targets, and 2 before",
    ]);
    expect(unsettledCheck(before, { ...after, healthy: 1 }, "worker-a")).toEqual([
      "md-check has 1 healthy of 2 targets",
    ]);
    expect(unsettledCheck(before, { ...after, expected: undefined, healthy: undefined }, "worker-a")).toEqual([
      "md-check has N/A targets, and 2 before",
      "md-check has N/A healthy of N/A targets",
    ]);
    expect(unsettledCheck(before, undefined, "worker-a")).toEqual(["the check md-check is not there"]);
  });
});

import { describe, expect, it } from "vitest";
import { TREE_CLUSTERS } from "../../../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { withCondition, withMetadata, withSpec, withStatus } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import { versionRanks } from "./cluster-cells";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { indexContext, machineSetRowOf, StatusMemo } from "./context";
import { rowCells } from "./machine-set-cells";
import { NO_READS, reduceReads } from "./read-state";
import { treeCellsOf } from "./tree-cells";
import { rowsOf as treeRowsOf } from "./tree-rows";
import { MACHINE_SET_WORDS, REPLICA_WORDS } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../status/index";
import type { MachineSetRow } from "./context";
import type { MachineSetRowCells } from "./machine-set-cells";
import type { ReadEvent } from "./read-state";

// The cases of SPEC-0009, "Tests", "Unit", `machine-set-cells.test.ts`: the cells of the list of the MachineSets (P3,
// P4, P6, P8, "The lists") from every MachineSet of the fixtures of SPEC-0002, and from objects that a case changes for
// what no set holds. The cells that every kind with replicas shares have the rest of their cases in
// `replica-cells.test.ts`.

const KINDS = ["Cluster", "Machine", "MachineSet", "MachineDeployment", "MachineHealthCheck"];
const REVISION = "machinedeployment.clusters.x-k8s.io/revision";

type Change = (object: KubeObject) => KubeObject;

interface RowOptions {
  // The kinds whose load has not ended.
  readonly pending?: readonly string[];
  // The kinds refused in every namespace of their load, held back (SPEC-0004, P25).
  readonly held?: readonly string[];
  // The kinds that the cluster does not serve, which have no store.
  readonly notServed?: readonly string[];
  // The namespaces of the filter, which the loads hold: those of the objects by default.
  readonly namespaces?: readonly string[];
  readonly change?: Change;
  // The kinds and the names of the objects that are not there.
  readonly without?: (object: KubeObject) => boolean;
}

// The rows of the MachineSets of fixture sets, as their page gives them: the Clusters, the Machines, the MachineSets,
// the MachineDeployments and the health checks read in the namespaces of the objects, the other kinds not served.
function rowsOf(states: readonly string[], options: RowOptions = {}): MachineSetRow[] {
  const objects = states
    .flatMap((state) => fixtureSet(state))
    .filter((object) => options.without?.(object) !== true)
    .map(options.change ?? ((object) => object));
  const namespaces = [...(options.namespaces ?? new Set(objects.map((object) => object.metadata.namespace ?? "")))];
  const events: ReadEvent[] = [{ type: "filter-changed", namespaces, selectedAll: false }];

  KINDS.forEach((kind, id) => {
    events.push({ type: "load-started", kind, id, namespaces });
    if (options.pending?.includes(kind)) return;
    if (options.held?.includes(kind)) {
      for (const _ of namespaces) {
        events.push({ type: "load-failed", kind, id, failure: { refused: true, message: "forbidden" } });
      }
    }
    events.push({ type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE });
  });

  const read = (kind: string) =>
    options.notServed?.includes(kind)
      ? { key: undefined, items: [] }
      : { key: kind, items: objects.filter((object) => object.kind === kind) as never[] };
  const index = indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: read("Cluster"),
    machines: read("Machine"),
    machineSets: read("MachineSet"),
    machineDeployments: read("MachineDeployment"),
    machinePools: { key: undefined, items: [] },
    healthChecks: read("MachineHealthCheck"),
    clusterClasses: { key: undefined, items: [] },
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });

  return index.objects.machineSets.items.map((set) => machineSetRowOf(index, set, CAPTURE, new StatusMemo()));
}

const nameOf = (row: MachineSetRow) => row.set.metadata.name ?? "";

// The one MachineSet of a set, or the one whose name ends so.
function rowOf(state: string, options: RowOptions = {}, end = ""): MachineSetRow {
  const found = rowsOf([state], options).filter((row) => nameOf(row).endsWith(end));

  if (found.length !== 1) throw new Error(`${found.length} MachineSets in ${state}`);
  return found[0];
}

function cellsOf(state: string, options: RowOptions = {}, end = ""): MachineSetRowCells {
  return rowCells(rowOf(state, options, end));
}

// A change of the objects of a kind of a set, or of the ones whose name ends so.
function changing(kind: string, change: (object: KubeObjectData) => KubeObjectData, end = ""): Change {
  return (object) =>
    object.kind === kind && (object.metadata.name ?? "").endsWith(end)
      ? (change(object as unknown as KubeObjectData) as unknown as KubeObject)
      : object;
}

const both =
  (...changes: readonly Change[]): Change =>
  (object) =>
    changes.reduce((changed, change) => change(changed), object);

// The same object with the annotation of its revision changed, or without it.
const revised = (revision: string | undefined) => (object: KubeObjectData) =>
  withMetadata(object, { annotations: { ...object.metadata.annotations, [REVISION]: revision } });

// The same object with these owner references.
const ownedBy =
  (...ownerReferences: readonly object[]) =>
  (object: KubeObjectData) =>
    withMetadata(object, { ownerReferences });

// The words of a cell of state: each mark with its state.
const wordsOf = (marks: MachineSetRowCells["activity"]["marks"]) =>
  marks.map((mark) => (mark.state === undefined ? mark.word : `${mark.word} ${mark.state}`)).join(", ");

const of = (available: number | "N/A", replicas: number) => `${available} of ${replicas} Machines available`;
const ALONE = "Stand-alone";

// The cells of every MachineSet of the fixtures, written by hand: the MachineDeployment, the revision, the counters and
// the version from the files of its set, the health, stale and the activities from the rules of SPEC-0003 on the
// conditions of the MachineSet and of its Machines, and the Status from its replicas. A MachineSet of an `OnDelete`
// whose Machines wait for a new one reads Idle: it is no activity of its own (SPEC-0003, P4).
type ExpectedRow = readonly [
  state: string,
  name: string,
  machineDeployment: string,
  revision: string,
  replicas: string,
  version: string,
  health: string,
  activities: string,
  status: string,
];

const EXPECTED: readonly ExpectedRow[] = [
  ["bootstrap-content", "md-0-x6v2r", "md-0", "1 Current", "0/1", "v1.37.0", "Unhealthy", "Provisioning", of(0, 1)],
  ["deleting", "md-0-8dcql-vp49h", "md-0-8dcql", "1 Current", "0/2", "v1.37.0", "N/A", "Deleting", "N/A"],
  [
    "health-check-states",
    "workers",
    ALONE,
    "N/A",
    "5/11",
    "v1.37.0",
    "Unhealthy",
    "Provisioning, Remediating, Replacing",
    of(5, 11),
  ],
  ["healthy", "md-0-m9x7h-m5gtb", "md-0-m9x7h", "1 Current", "2/2", "v1.37.0", "Healthy", "Idle", of(2, 2)],
  ["kamaji-healthy", "md-0-7gpjd", "md-0", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  [
    "kamaji-not-ready",
    "md-0-jnlth",
    "md-0",
    "1 Current",
    "0/1",
    "v1.36.4",
    "Unhealthy stale",
    "Provisioning",
    of(0, 1),
  ],
  ["kamaji-paused", "md-0-tdm64", "md-0", "1 Current", "1/1", "v1.36.4", "Healthy stale", "Paused", of(1, 1)],
  ["kamaji-scaling", "md-0-4lkln", "md-0", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["kamaji-sleeping", "md-0-w82mz", "md-0", "1 Current", "0/1", "v1.36.4", "Unhealthy stale", "Provisioning", of(0, 1)],
  ["kamaji-upgrading", "md-0-s75j7", "md-0", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["kamaji-version-refused", "md-0-nmk5k", "md-0", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  [
    "machine-states",
    "md-0-h6t4w-n8vkb",
    "md-0-h6t4w",
    "1 Current",
    "1/2",
    "v1.37.0",
    "Unhealthy",
    "Provisioning, Scaling down",
    of(1, 2),
  ],
  [
    "machine-without-node",
    "md-0-glbqj-j9nhm",
    "md-0-glbqj",
    "1 Current",
    "1/1",
    "v1.37.0",
    "Healthy",
    "Idle",
    of(1, 1),
  ],
  ["machine-without-node", "node-without-node", ALONE, "N/A", "0/1", "v1.37.0", "Unhealthy", "Provisioning", of(0, 1)],
  ["no-status", "no-status-set", ALONE, "N/A", "N/A/1", "v1.37.0", "Unknown", "Unknown", of("N/A", 1)],
  ["paused", "md-0-vzf8f-62l5g", "md-0-vzf8f", "1 Current", "1/1", "v1.37.0", "Healthy stale", "Paused", of(1, 1)],
  [
    "provisioning",
    "md-0-5cs96-hbvpm",
    "md-0-5cs96",
    "1 Current",
    "0/1",
    "v1.37.0",
    "Unhealthy",
    "Provisioning",
    of(0, 1),
  ],
  [
    "remediation",
    "md-0-qrjs5-t4crs",
    "md-0-qrjs5",
    "1 Current",
    "0/2",
    "v1.37.0",
    "Unhealthy",
    "Provisioning, Remediating, Replacing",
    of(0, 2),
  ],
  [
    "rolling-out",
    "md-0-t96dp-k525t",
    "md-0-t96dp",
    "2 Current",
    "0/1",
    "v1.37.0",
    "Unhealthy",
    "Provisioning",
    of(0, 1),
  ],
  ["rolling-out", "md-0-t96dp-xkg62", "md-0-t96dp", "1 Old", "2/2", "v1.37.0", "Healthy", "Idle", of(2, 2)],
  ["rollout-states", "on-delete-9tgkt", "on-delete", "2 Current", "0/0", "v1.37.0", "Healthy", "Idle", of(0, 0)],
  ["rollout-states", "on-delete-wrd8d", "on-delete", "1 Old", "2/2", "v1.37.0", "Healthy", "Idle", of(2, 2)],
  ["rollout-states", "paused-jvgt4", "paused", "1 Old", "1/1", "v1.37.0", "Healthy", "Idle", of(1, 1)],
  ["rollout-states", "percentages-6zn7d", "percentages", "1 Current", "2/2", "v1.37.0", "Healthy", "Idle", of(2, 2)],
  [
    "scaling-down",
    "md-0-97cl7-8p6v4",
    "md-0-97cl7",
    "1 Current",
    "1/1",
    "v1.37.0",
    "Degraded",
    "Scaling down",
    of(1, 1),
  ],
  [
    "scaling-up",
    "md-0-474jl-xnzdc",
    "md-0-474jl",
    "1 Current",
    "1/2",
    "v1.37.0",
    "Unhealthy",
    "Provisioning",
    of(1, 2),
  ],
  [
    "scaling-up-held",
    "md-0-fn7vm-v7kvn",
    "md-0-fn7vm",
    "1 Current",
    "1/2",
    "v1.36.4",
    "Unhealthy",
    "Scaling up",
    of(1, 2),
  ],
  ["topology-deferred", "md-0-t5lqx-gw8nd", "md-0-t5lqx", "2 Current", "1/1", "v1.37.0", "Healthy", "Idle", of(1, 1)],
  ["topology-deferred", "md-1-h4dxw-z6rqk", "md-1-h4dxw", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["topology-deferred", "md-2-r9gpz-l7csb", "md-2-r9gpz", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["topology-failed", "md-0-8f9bq-p6hf4", "md-0-8f9bq", "1 Current", "1/1", "v1.37.0", "Healthy", "Idle", of(1, 1)],
  [
    "topology-hook-blocked",
    "md-0-5z68p-lg7kt",
    "md-0-5z68p",
    "1 Current",
    "1/1",
    "v1.36.4",
    "Healthy",
    "Idle",
    of(1, 1),
  ],
  ["topology-pending", "md-0-j8xwd-r5vcl", "md-0-j8xwd", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["topology-pending", "md-1-q2lpv-n7dbj", "md-1-q2lpv", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["topology-pending", "md-2-v5nqr-m8jxc", "md-2-v5nqr", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["topology-pending", "md-3-d9krs-h5qgt", "md-3-d9krs", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["topology-pending", "md-4-t4zdj-k9lhb", "md-4-t4zdj", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  [
    "topology-shared-class",
    "md-0-p7cvg-d9qtx",
    "md-0-p7cvg",
    "1 Current",
    "1/1",
    "v1.37.0",
    "Healthy",
    "Idle",
    of(1, 1),
  ],
  ["topology-states", "md-0-rz8kw-5xcjq", "md-0-rz8kw", "1 Old", "1/1", "v1.35.2", "Healthy", "Idle", of(1, 1)],
  [
    "topology-states",
    "md-0-rz8kw-tv2md",
    "md-0-rz8kw",
    "2 Current",
    "0/1",
    "v1.36.4",
    "Unhealthy",
    "Provisioning",
    of(0, 1),
  ],
  ["topology-states", "md-1-jd5hr-c8wtn", "md-1-jd5hr", "1 Current", "1/1", "v1.35.2", "Healthy", "Idle", of(1, 1)],
  ["upgrading", "md-0-82krw-g5cdv", "md-0-82krw", "1 Current", "1/1", "v1.36.4", "Healthy", "Idle", of(1, 1)],
  ["without-topology", "md-0-rpwxk", "md-0", "1 Current", "2/2", "v1.37.0", "Healthy", "Idle", of(2, 2)],
];

describe("the cells of every MachineSet of the fixtures (The lists)", () => {
  it("are written for each of them, and for no other", () => {
    const names = STATES.flatMap((state) => rowsOf([state]).map((row) => [state, nameOf(row)] as const));

    expect(names.map(([state]) => state)).toEqual(EXPECTED.map(([state]) => state));
    for (const [index, [, name]] of names.entries()) expect(name.endsWith(`-${EXPECTED[index][1]}`)).toBe(true);
  });

  it.each(EXPECTED)(
    "are those of its file and of the model for the one of %s that ends with %s",
    (state, end, machineDeployment, revision, replicas, version, health, activities, status) => {
      const row = rowOf(state, {}, end);
      const cells = rowCells(row);
      const { mark, stale } = cells.health;
      const cluster = TREE_CLUSTERS[state];
      const owner = machineDeployment === ALONE ? ALONE : `${cluster}-${machineDeployment}`;

      expect(cells.cluster).toMatchObject({ text: cluster, link: true, tooltip: undefined });
      expect(cells.machineDeployment).toMatchObject({ text: owner, link: owner !== ALONE });
      expect(cells.revision.text).toBe(revision);
      expect(cells.replicas.text).toBe(replicas);
      expect(cells.version.text).toBe(version);
      expect(`${mark?.word ?? "N/A"}${stale.length > 0 ? " stale" : ""}`).toBe(health);
      expect(wordsOf(cells.activity.marks)).toBe(activities);
      expect(cells.status.text).toBe(status);
      expect(cells.pending).toBe(false);
    },
  );

  it("leave no text empty: each holds a value or N/A", () => {
    for (const cells of rowsOf(STATES).map(rowCells)) {
      const { cluster, machineDeployment, revision, replicas, version, status, activity } = cells;
      const texts = [cluster.text, machineDeployment.text, revision.text, replicas.text, version.text, status.text];

      for (const text of [...texts, wordsOf(activity.marks)]) expect(text).not.toBe("");
      for (const line of [...machineDeployment.tooltip, ...revision.tooltip]) expect(line).not.toBe("");
    }
  });
});

describe("the MachineDeployment (P4, P11)", () => {
  const NAME = "freelens-capi-healthy-md-0-m9x7h";
  const OF_HEALTHY = "freelens-capi-healthy";

  it("is a link with its whole name in the tooltip, when the view read it", () => {
    expect(cellsOf("healthy").machineDeployment).toEqual({ text: NAME, link: true, tooltip: [NAME], sort: NAME });
  });

  it.each([
    ["is loading", { pending: ["MachineDeployment"] }, "The MachineDeployments of this namespace are still loading."],
    [
      "is held back",
      { held: ["MachineDeployment"] },
      "The MachineDeployments of this namespace could not be read, and are held back until a load of them ends well.",
    ],
    [
      "is in a namespace that the filter does not select",
      { namespaces: ["another-namespace"] },
      `The MachineDeployments of the namespace ${OF_HEALTHY} are not read: it is not selected in the namespace filter.`,
    ],
    [
      "is not there",
      { without: (object: KubeObject) => object.kind === "MachineDeployment" },
      `No MachineDeployment named ${NAME} in the namespace ${OF_HEALTHY}, which was read.`,
    ],
    [
      "is of a kind that is not served",
      { notServed: ["MachineDeployment"] },
      "This cluster serves no MachineDeployment at cluster.x-k8s.io/v1beta2.",
    ],
  ] as const)("is text with its name and why, when it %s, and the revision then carries no word", (_, options, why) => {
    const cells = cellsOf("healthy", options);

    expect(cells.machineDeployment).toEqual({ text: NAME, link: false, tooltip: [NAME, why], sort: NAME });
    expect(cells.revision).toEqual({ text: "1", word: undefined, tooltip: [why], sort: -1 });
  });

  // `no-status` holds a MachineSet with no owner and `machine-without-node` one that its Cluster owns; the other owners
  // are written by the case.
  const CLUSTER = {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    name: "freelens-capi-no-status",
    uid: "1",
  };
  const alone = (change: (object: KubeObjectData) => KubeObjectData) =>
    cellsOf("no-status", { change: changing("MachineSet", change) }).machineDeployment;

  it("is Stand-alone with no link when no MachineDeployment controls it, with who owns it in the tooltip", () => {
    const text = { text: "Stand-alone", link: false };

    expect(cellsOf("machine-without-node", {}, "-without-node-without-node").machineDeployment).toMatchObject({
      ...text,
      tooltip: ["No MachineDeployment controls it: its Cluster owns it."],
    });
    expect(cellsOf("no-status").machineDeployment).toMatchObject({
      ...text,
      tooltip: ["No MachineDeployment controls it: it has no owner yet."],
    });
    expect(
      alone(ownedBy(CLUSTER, { apiVersion: "example.com/v1", kind: "Fleet", name: "fleet-1", controller: true })),
    ).toMatchObject({ ...text, tooltip: ["No MachineDeployment controls it: Fleet fleet-1 of example.com does."] });
    // One of Cluster API needs no group.
    expect(
      alone(ownedBy({ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachinePool", name: "mp-0", controller: true }))
        .tooltip,
    ).toEqual(["No MachineDeployment controls it: MachinePool mp-0 does."]);
    // One of the core group, whose name is empty, has none to say.
    expect(alone(ownedBy({ apiVersion: "v1", kind: "ConfigMap", name: "holder", controller: true })).tooltip).toEqual([
      "No MachineDeployment controls it: ConfigMap holder does.",
    ]);
  });

  it("is Stand-alone for a MachineDeployment among its owners that does not control it, and for another Cluster", () => {
    const words = ["No MachineDeployment controls it."];

    expect(
      alone(ownedBy({ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachineDeployment", name: "md-0" })),
    ).toMatchObject({ text: "Stand-alone", tooltip: words });
    expect(alone(ownedBy({ ...CLUSTER, name: "another" })).tooltip).toEqual(words);
    // A MachineDeployment of another group is a controller of another kind, whose group tells the two apart.
    expect(
      alone(ownedBy({ apiVersion: "example.com/v1", kind: "MachineDeployment", name: "md-0", controller: true })),
    ).toMatchObject({
      text: "Stand-alone",
      tooltip: ["No MachineDeployment controls it: MachineDeployment md-0 of example.com does."],
    });
  });

  it("is Stand-alone with the MachineDeployment that its label names and that has not adopted it", () => {
    const labelled = (name: string) => (object: KubeObjectData) =>
      withMetadata(object, { labels: { ...object.metadata.labels, "cluster.x-k8s.io/deployment-name": name } });

    expect(alone(labelled("freelens-capi-no-status-md-0")).tooltip).toEqual([
      "No MachineDeployment controls it: it has no owner yet.",
      "Its label cluster.x-k8s.io/deployment-name names the MachineDeployment freelens-capi-no-status-md-0, which has not adopted it.",
    ]);
    expect(alone(labelled("")).tooltip).toEqual(["No MachineDeployment controls it: it has no owner yet."]);
    // A MachineSet that its MachineDeployment controls carries the label too.
    expect(cellsOf("healthy").machineDeployment.tooltip).toEqual([NAME]);
  });
});

describe("the Revision (P4)", () => {
  // The two annotations of `healthy`, both `1` in its files: the test of the word is that of the MachineSet controller,
  // which takes a missing annotation for an empty one (core/reconcilers/machineset/machineset_controller.go:1452-1458).
  const revisions = (set: string | undefined, deployment: string | undefined) =>
    cellsOf("healthy", {
      change: both(changing("MachineSet", revised(set)), changing("MachineDeployment", revised(deployment))),
    }).revision;

  it("reads Current beside the number of its MachineDeployment, and Old beside another, with that of the latter", () => {
    expect(revisions("7", "7")).toEqual({
      text: "7 Current",
      word: "Current",
      tooltip: ["Its MachineDeployment is at this revision."],
      sort: -7,
    });
    expect(revisions("7", "12")).toEqual({
      text: "7 Old",
      word: "Old",
      tooltip: ["Its MachineDeployment is at revision 12."],
      sort: -7,
    });
  });

  it("reads N/A Old, not written yet, when the MachineSet has none, and Old when the MachineDeployment has none", () => {
    for (const none of [undefined, ""]) {
      expect(revisions(none, "7")).toEqual({
        text: "N/A Old",
        word: "Old",
        tooltip: ["not written yet", "Its MachineDeployment is at revision 7."],
        sort: Number.POSITIVE_INFINITY,
      });
      expect(revisions("7", none)).toEqual({
        text: "7 Old",
        word: "Old",
        tooltip: ["Its MachineDeployment carries no revision, so this MachineSet is not the current one."],
        sort: -7,
      });
    }
  });

  it("reads N/A Current when neither has one, a missing and an empty one alike, as the controller takes them", () => {
    for (const [set, deployment] of [
      [undefined, undefined],
      ["", undefined],
      [undefined, ""],
      ["", ""],
    ]) {
      expect(revisions(set, deployment)).toEqual({
        text: "N/A Current",
        word: "Current",
        tooltip: ["not written yet, neither here nor on its MachineDeployment: the project takes the two for equal."],
        sort: Number.POSITIVE_INFINITY,
      });
    }
  });

  it("shows a value that is no number as written, sorted last", () => {
    expect(revisions("next", "2")).toMatchObject({ text: "next Old", word: "Old", sort: Number.POSITIVE_INFINITY });
    expect(revisions("next", "next")).toMatchObject({ text: "next Current", word: "Current" });
  });

  it("carries no word when none controls the MachineSet, nor when its MachineDeployment was not read", () => {
    const missing = changing("MachineSet", revised(undefined));
    const LOADING = "The MachineDeployments of this namespace are still loading.";
    const alone = (revision: string | undefined) =>
      cellsOf("no-status", { change: changing("MachineSet", revised(revision)) }).revision;

    for (const revision of [undefined, "3"]) {
      expect(alone(revision)).toMatchObject({
        text: revision ?? "N/A",
        word: undefined,
        tooltip: ["No MachineDeployment controls it."],
      });
    }
    expect(cellsOf("healthy", { change: missing, pending: ["MachineDeployment"] }).revision).toMatchObject({
      text: "N/A",
      word: undefined,
      tooltip: ["not written yet", LOADING],
    });
  });
});

describe("the Replicas (The lists, Replicas; P8)", () => {
  it("are the available of the desired, with every counter in Machines, set by the MachineDeployment", () => {
    const { replicas } = cellsOf("machine-states");

    expect(replicas).toMatchObject({ text: "1/2", sort: [1, 2] });
    expect(replicas.counters).toEqual([
      { label: "Desired", value: "2 Machines" },
      { label: "Current", value: "3 Machines" },
      { label: "Ready", value: "1 Machine" },
      { label: "Available", value: "1 Machine" },
      { label: "Up to date", value: "2 Machines" },
    ]);
    expect(replicas.setBy).toMatchObject({
      answers: [{ text: "set by its MachineDeployment", tooltip: [], target: "controller" }],
      bounds: undefined,
    });
  });

  it("have no bounds while a MachineDeployment controls the MachineSet, whose annotations are a copy of its own", () => {
    const row = rowOf("rollout-states", {}, "-percentages-6zn7d");

    expect(row.set.metadata.annotations).toHaveProperty(
      ["cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size"],
      "5",
    );
    expect(rowCells(row).replicas.setBy).toMatchObject({ text: "set by its MachineDeployment", bounds: undefined });
    // From the reference alone, with the MachineDeployment not read.
    expect(cellsOf("rollout-states", { held: ["MachineDeployment"] }, "-6zn7d").replicas.setBy).toMatchObject({
      text: "set by its MachineDeployment",
      bounds: undefined,
    });
  });

  it("have the bounds of its own annotations, and no answer, while no MachineDeployment controls the MachineSet", () => {
    const bounds = changing("MachineSet", (set) =>
      withMetadata(set, {
        annotations: {
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size": "1",
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size": "5",
        },
      }),
    );

    expect(cellsOf("no-status").replicas.setBy).toMatchObject({ answers: [], bounds: undefined });
    expect(cellsOf("no-status", { change: bounds }).replicas.setBy).toMatchObject({
      answers: [],
      bounds: { text: "Autoscaler bounds: 1 to 5" },
    });
  });
});

describe("the Version (P3)", () => {
  it("is the version wanted, both when another is reported, and N/A when none is wanted, each count in Machines", () => {
    const upgraded = changing("MachineSet", (set) =>
      withStatus(set, {
        versions: [
          { version: "v1.36.4", replicas: 1 },
          { version: "v1.37.0", replicas: 1 },
        ],
      }),
    );
    const unset = changing("MachineSet", (set) => withSpec(set, { template: { spec: {} } }));

    expect(cellsOf("healthy").version).toMatchObject({
      text: "v1.37.0",
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0: 2 Machines"],
    });
    expect(cellsOf("healthy", { change: upgraded }).version).toMatchObject({
      text: "wanted v1.37.0, reported v1.36.4, v1.37.0",
      tooltip: ["Wanted: v1.37.0", "Reported: v1.36.4: 1 Machine, v1.37.0: 1 Machine"],
    });
    expect(cellsOf("healthy", { change: unset }).version).toMatchObject({ text: "N/A", wanted: undefined });
  });
});

describe("the Condition of a MachineSet that is deleting (The lists, Condition; fact 10)", () => {
  it("is N/A with the first line of the message of its Deleting", () => {
    const row = rowOf("deleting");
    const message = row.set.status?.conditions?.find(({ type }) => type === "Deleting")?.message ?? "";

    expect(message).not.toBe("");
    expect(rowCells(row).health).toMatchObject({ mark: undefined, none: "deleting", lines: [message.split("\n")[0]] });
  });

  it("says that the MachineSet is deleting when its Deleting has no message yet, or is not written", () => {
    const silent = changing("MachineSet", (set) => withCondition(set, "Deleting", { message: "" }));
    const bare = changing("MachineSet", (set) => withStatus(set, { conditions: undefined }));

    for (const change of [silent, bare]) {
      expect(cellsOf("deleting", { change }).health).toMatchObject({
        none: "deleting",
        lines: ["No health: the MachineSet is deleting"],
      });
    }
  });
});

describe("the Status (The lists, Status; SPEC-0005, P10)", () => {
  // The cell Status of the MachineSet in the tree of its Cluster, on the same objects.
  function treeStatusOf(state: string, name: string, change: Change) {
    const cluster = TREE_CLUSTERS[state];
    const objects = fixtureSet(state).map(change) as unknown as KubeObjectData[];
    const source = treeSourceOf(objects, {
      cluster: { namespace: cluster, name: cluster },
      providers: READ_NO_DEPLOYMENT,
    });
    const index = indexTree(source.clusters, source.objects);
    const outcome = buildTree(index, cluster, cluster);

    if (outcome.state !== "found") throw new Error(`No tree of ${cluster}: ${outcome.state}`);

    const { tree } = outcome;
    const memo = new StatusMemo();
    const statuses = evaluateTree(tree, index, CAPTURE, memo);
    const row = treeRowsOf(tree, new Set(tree.nodes.keys())).find(
      ({ node }) => node.form === "object" && node.kind === "MachineSet" && node.object.metadata.name === name,
    );
    const status = row === undefined ? undefined : statuses.get(row.node.id);

    if (row?.node.form !== "object" || status === undefined) throw new Error(`No node of ${name}`);

    return treeCellsOf(tree, row, {
      status,
      counts: undefined,
      conditions: memo.conditions(row.node.object, status.context, status.key),
    }).status;
  }

  // One MachineSet reads the same in the list and in the tree: its text and every line of its tooltip.
  function expectTheTree(state: string, name: string, end: string, change: Change = (object) => object) {
    const { text, lines } = cellsOf(state, { change }, end).status;

    expect(treeStatusOf(state, name, change)).toEqual({ form: "words", words: { text, tooltip: lines } });
  }

  it.each(EXPECTED.map(([state, end]) => [state, end]))("is that of the tree for the one of %s %s", (state, end) => {
    expectTheTree(state, nameOf(rowOf(state, {}, end)), end);
  });

  it("is that of the tree for a status of the wrong type, on which no health rests", () => {
    const wrong = changing("MachineSet", (set) => ({ ...set, status: "text" }) as unknown as KubeObjectData);

    expect(cellsOf("healthy", { change: wrong }).status.text).toBe("N/A");
    expect(cellsOf("healthy", { change: wrong }).status.lines).not.toEqual([]);
    expectTheTree("healthy", "freelens-capi-healthy-md-0-m9x7h-m5gtb", "", wrong);
  });

  it("has the message of MachinesReady under the text, and why a MachineSet that is deleting has none", () => {
    expect(cellsOf("kamaji-not-ready").status.lines).toEqual([
      { indentation: 0, text: "0 of 1 Machines available" },
      { indentation: 0, text: "MachinesReady: Unknown, ReadyUnknown" },
      { indentation: 0, text: "* Machine freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6:" },
      { indentation: 2, text: "* NodeHealthy: Last successful probe at 2025-12-31T23:54:33Z" },
    ]);
    expect(cellsOf("deleting").status).toEqual({
      text: "N/A",
      lines: [{ indentation: 0, text: "No health: it is deleting. The stage of its deletion is in its details." }],
      reported: true,
    });
  });
});

describe("the sort orders (P6; SPEC-0004, P28)", () => {
  const compare = (one: string | number, other: string | number) => (one === other ? 0 : one < other ? -1 : 1);
  const pairs = (one: readonly (string | number)[], other: readonly (string | number)[]) =>
    one.map((value, index) => compare(value, other[index])).find((order) => order !== 0) ?? 0;
  // The ends of the names of rows, sorted by a key of their cells, from the reverse of their order.
  const sorted = (rows: readonly MachineSetRow[], key: (cells: MachineSetRowCells) => readonly (string | number)[]) =>
    [...rows]
      .reverse()
      .sort((one, other) => pairs(key(rowCells(one)), key(rowCells(other))))
      .map((row) => nameOf(row).replace("freelens-capi-", ""));

  it("sorts by the Cluster, the MachineDeployment, Stand-alone last, the revision and the name, which is the default", () => {
    // `on-delete-wrd8d` is given revision 10 and `on-delete-9tgkt` revision 9, which come by number and not by text nor
    // by name; `paused-jvgt4` is given no owner, and comes after the ones of `percentages`; a second MachineSet of the
    // revision of `percentages-6zn7d` comes by its name.
    const change = both(
      changing("MachineSet", revised("10"), "-on-delete-wrd8d"),
      changing("MachineSet", revised("9"), "-on-delete-9tgkt"),
      changing("MachineSet", ownedBy(), "-paused-jvgt4"),
    );
    const rows = rowsOf(["rollout-states", "healthy"], { change });
    const percentages = rows.find((row) => nameOf(row).endsWith("-6zn7d")) as MachineSetRow;
    const second = { ...percentages, set: withMetadata(percentages.set, { name: "freelens-capi-a-second" }) };

    expect(sorted([...rows, second], (cells) => cells.cluster.sort)).toEqual([
      "healthy-md-0-m9x7h-m5gtb",
      "rollout-states-on-delete-wrd8d",
      "rollout-states-on-delete-9tgkt",
      "a-second",
      "rollout-states-percentages-6zn7d",
      "rollout-states-paused-jvgt4",
    ]);
  });

  it("sorts the MachineDeployment by its name with Stand-alone last, and the Revision by the number, N/A last", () => {
    const rows = [
      rowOf("no-status"),
      rowOf("rolling-out", {}, "-xkg62"),
      rowOf("rolling-out", {}, "-k525t"),
      rowOf("healthy", { change: changing("MachineSet", revised("10")) }),
    ];

    expect(sorted(rows, (cells) => [cells.machineDeployment.sort])).toEqual([
      "healthy-md-0-m9x7h-m5gtb",
      "rolling-out-md-0-t96dp-k525t",
      "rolling-out-md-0-t96dp-xkg62",
      "no-status-set",
    ]);
    expect(sorted(rows, (cells) => [cells.revision.sort])).toEqual([
      "healthy-md-0-m9x7h-m5gtb",
      "rolling-out-md-0-t96dp-k525t",
      "rolling-out-md-0-t96dp-xkg62",
      "no-status-set",
    ]);
  });

  it("sorts the Replicas by the available then the desired, and the Version by the version wanted", () => {
    const rows = [
      rowOf("no-status"),
      rowOf("healthy"),
      rowOf("scaling-up-held"),
      rowOf("deleting"),
      rowOf("upgrading"),
    ];
    const ranks = versionRanks(rows.map((row) => rowCells(row).version.wanted ?? ""));

    // N/A/1, 2/2, 1/2, 0/2 and 1/1.
    expect(sorted(rows, (cells) => cells.replicas.sort)).toEqual([
      "deleting-md-0-8dcql-vp49h",
      "upgrading-md-0-82krw-g5cdv",
      "scaling-up-held-md-0-fn7vm-v7kvn",
      "healthy-md-0-m9x7h-m5gtb",
      "no-status-set",
    ]);
    expect(
      sorted(rows, (cells) => [ranks.get(cells.version.wanted ?? "") ?? 0]).map((name) => name.split("-md-0")[0]),
    ).toEqual(["upgrading", "scaling-up-held", "deleting", "healthy", "no-status-set"]);
  });

  it("sorts the Activity, the Condition and the Status by the orders of the other lists", () => {
    const rows = ["healthy", "no-status", "scaling-up-held", "paused", "deleting", "scaling-down"].map((state) =>
      rowOf(state),
    );
    const states = (names: readonly string[]) => names.map((name) => name.replace(/-md-0-.*$|-set$/, ""));

    expect(states(sorted(rows, (cells) => [cells.activity.sort]))).toEqual([
      "deleting",
      "paused",
      "scaling-up-held",
      "scaling-down",
      "no-status",
      "healthy",
    ]);
    expect(states(sorted(rows, (cells) => [cells.health.sort]))).toEqual([
      "scaling-up-held",
      "scaling-down",
      "no-status",
      "paused",
      "healthy",
      "deleting",
    ]);
    expect(states(sorted(rows, (cells) => [cells.status.text]))).toEqual([
      "scaling-down",
      "paused",
      "scaling-up-held",
      "healthy",
      "deleting",
      "no-status",
    ]);
  });
});

describe("the search (P6)", () => {
  it("holds the words of every kind of the spec, then the MachineDeployment and the word of the revision", () => {
    expect(cellsOf("healthy").search).toEqual([
      "freelens-capi-healthy",
      "v1.37.0",
      "v1.37.0",
      "Healthy",
      "Idle",
      "2 of 2 Machines available",
      "freelens-capi-healthy-md-0-m9x7h",
      "Current",
    ]);
    expect(cellsOf("rolling-out", {}, "-xkg62").search.slice(-2)).toEqual([
      "freelens-capi-rolling-out-md-0-t96dp",
      "Old",
    ]);
  });

  it("holds Stand-alone with no word of a revision, and never the N/A of a cell that has no value", () => {
    expect(cellsOf("no-status").search).toEqual([
      "freelens-capi-no-status",
      "v1.37.0",
      "Unknown",
      "Unknown",
      "N/A of 1 Machines available",
      "Stand-alone",
    ]);
    expect(cellsOf("deleting").search).toEqual([
      "freelens-capi-deleting",
      "v1.37.0",
      "v1.37.0",
      "Deleting",
      "freelens-capi-deleting-md-0-8dcql",
      "Current",
    ]);
  });

  it("holds no word of state while an input of the row loads, and still the facts of the object", () => {
    const cells = cellsOf("rolling-out", { pending: ["Machine"] }, "-k525t");

    expect(cells.pending).toBe(true);
    expect(cells.search).toEqual([
      "freelens-capi-rolling-out",
      "v1.37.0",
      "v1.37.0",
      "freelens-capi-rolling-out-md-0-t96dp",
      "Current",
    ]);
  });
});

describe("the words of the view (Words)", () => {
  it("are those that SPEC-0009 writes", () => {
    const { standAlone, current, old } = MACHINE_SET_WORDS;

    expect({ standAlone, current, old, setBy: REPLICA_WORDS.setByOwner }).toEqual({
      standAlone: "Stand-alone",
      current: "Current",
      old: "Old",
      setBy: "set by its MachineDeployment",
    });
  });
});

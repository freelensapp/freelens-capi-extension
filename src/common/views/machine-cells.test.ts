import { describe, expect, it } from "vitest";
import { MACHINE_STATES } from "../../../integration/__tests__/machine-expectations";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, READ_NO_DEPLOYMENT, source } from "../../../test/provider-sources";
import { withCondition, withMetadata, withoutCondition, withSpec, withStatus } from "../../../test/status-objects";
import { versionRanks } from "./cluster-cells";
import { indexContext, machineRowOf, StatusMemo } from "./context";
import {
  clusterCell,
  conditionCell,
  machineVersionCell,
  nodeCell,
  noHealthWords,
  referenceWords,
  roleCell,
  roleOf,
  rowCells,
  searchWords,
} from "./machine-cells";
import { fieldsOf } from "./objects";
import { NO_READS, reduceReads } from "./read-state";
import { ACTIVITY_ORDER, MACHINE_WORDS } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { MachineObject } from "../status/index";
import type { ContextIndex, MachineRow } from "./context";
import type { ProvidersObjects } from "./providers";
import type { ReadEvent } from "./read-state";

// The cases of SPEC-0008, "Tests", "Unit", `machine-cells.test.ts`: the cells of the list (P3, P4, "The list") from the
// Machines of the fixtures of SPEC-0002 and what the status model gives them, from made-up statuses for the mark Gone,
// the differing versions and the marks of `UpToDate` on a Machine of `healthy`, and, last, from the fixture set of P9,
// `machine-states`, which holds those states as the controllers write them.

const KINDS = [
  "Cluster",
  "Machine",
  "MachineSet",
  "MachineDeployment",
  "MachinePool",
  "MachineHealthCheck",
  "ClusterClass",
];

interface IndexOptions {
  // The kinds whose load has not ended.
  readonly pending?: readonly string[];
  // The kinds refused in every namespace of their load, held back (SPEC-0004, P25).
  readonly held?: readonly string[];
  // The namespaces that the filter selects; those of the objects by default.
  readonly filter?: readonly string[];
  // Whether the cluster serves Clusters.
  readonly clustersServed?: boolean;
  readonly providers?: ProvidersObjects;
  readonly change?: (object: KubeObject) => KubeObject;
}

// The index of the context of the Machines of fixture sets, with every kind read in the namespaces of the objects,
// as the case changes it.
function indexOf(states: readonly string[], options: IndexOptions = {}): ContextIndex {
  const objects = states.flatMap((state) => fixtureSet(state)).map(options.change ?? ((object) => object));
  const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces: [...(options.filter ?? namespaces)], selectedAll: false },
  ];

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

  const reads = events.reduce(reduceReads, NO_READS);
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];

  return indexContext({
    reads,
    clusters: { key: options.clustersServed === false ? undefined : "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    machineSets: { key: "MachineSet", items: items("MachineSet") },
    machineDeployments: { key: "MachineDeployment", items: items("MachineDeployment") },
    machinePools: { key: "MachinePool", items: items("MachinePool") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    clusterClasses: { key: "ClusterClass", items: items("ClusterClass") },
    providers: options.providers ?? READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
}

function machinesOf(index: ContextIndex): MachineObject[] {
  return [...index.objects.machines.items];
}

// The rows of the Machines of fixture sets, in the order of the files.
function rowsOf(states: readonly string[], options: IndexOptions = {}, memo = new StatusMemo()): MachineRow[] {
  const index = indexOf(states, options);

  return machinesOf(index).map((machine) => machineRowOf(index, machine, CAPTURE, memo));
}

function rowOf(state: string, name: string, options: IndexOptions = {}): MachineRow {
  const row = rowsOf([state], options).find((entry) => entry.machine.metadata.name === name);

  if (row === undefined) throw new Error(`no Machine ${name} in ${state}`);
  return row;
}

// The one control plane Machine of healthy, and its two workers.
const HEALTHY = "freelens-capi-healthy";
const CONTROL_PLANE = "freelens-capi-healthy-d2lgq-zqlcx";
const WORKER_A = "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";
const WORKER_B = "freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9";
// The Machine of machine-without-node that waits for its Node.
const WITHOUT_NODE = "freelens-capi-without-node-without-node-h5zrd";
// The deleting worker of deleting.
const DELETING = "freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw";

// The sets of the fixtures that hold Machines.
const WITH_MACHINES = STATES.filter((state) => ofKind(fixtureSet(state), "Machine").length > 0);

// A change of one Machine of a set, by its name.
function changing(name: string, change: (machine: MachineObject) => MachineObject): (object: KubeObject) => KubeObject {
  return (object) =>
    object.kind === "Machine" && object.metadata.name === name
      ? (change(object as unknown as MachineObject) as unknown as KubeObject)
      : object;
}

// The order of the healths, worst first (SPEC-0004, P28).
// A copy of a Machine whose Node reports another kubelet version (fact 7); no fixture holds one.
function reporting(machine: MachineObject, kubeletVersion: string): MachineObject {
  const nodeInfo = fieldsOf(fieldsOf(machine.status)?.nodeInfo) ?? {};

  return withStatus(machine, { nodeInfo: { ...nodeInfo, kubeletVersion } });
}

const HEALTH_WORDS = ["Unhealthy", "Degraded", "Unknown", "Healthy"];

describe("the Cluster column (P3)", () => {
  it("is spec.clusterName, a link when the Cluster is read, with no tooltip", () => {
    const cell = clusterCell(rowOf("healthy", CONTROL_PLANE));

    expect(cell).toEqual({ text: HEALTHY, link: true, tooltip: undefined, sort: [HEALTHY, "0", CONTROL_PLANE] });
  });

  it("is text with why while the Clusters of its namespace load, are held back, are not read, or are not served", () => {
    const pending = clusterCell(rowOf("healthy", WORKER_A, { pending: ["Cluster"] }));
    const held = clusterCell(rowOf("healthy", WORKER_A, { held: ["Cluster"] }));
    const outside = clusterCell(rowOf("healthy", WORKER_A, { filter: ["another"] }));
    const notServed = clusterCell(rowOf("healthy", WORKER_A, { clustersServed: false }));

    expect(pending).toMatchObject({
      text: HEALTHY,
      link: false,
      tooltip: "The Clusters of this namespace are still loading.",
    });
    expect(held.link).toBe(false);
    expect(held.tooltip).toMatch(/could not be read, and are held back/);
    expect(outside.link).toBe(false);
    expect(outside.tooltip).toBe(
      "The Clusters of the namespace freelens-capi-healthy are not read: it is not selected in the namespace filter.",
    );
    expect(notServed.link).toBe(false);
    expect(notServed.tooltip).toBe("This cluster serves no Cluster at cluster.x-k8s.io/v1beta2.");
  });

  it("is text when no Cluster of that name is in its namespace, which was read", () => {
    const cell = clusterCell(
      rowOf("healthy", WORKER_A, {
        change: (object) => (object.kind === "Cluster" ? { ...object, kind: "Other" } : object),
      }),
    );

    expect(cell.link).toBe(false);
    expect(cell.tooltip).toBe(`No Cluster named ${HEALTHY} in the namespace freelens-capi-healthy, which was read.`);
  });

  it("sorts by the triple of the Cluster, the Role and the name, the control plane first, within two sets at once", () => {
    const sorted = rowsOf(["machine-without-node", "healthy"])
      .map((row) => clusterCell(row).sort)
      .sort((one, other) => String(one).localeCompare(String(other)));

    expect(sorted).toEqual([
      [HEALTHY, "0", CONTROL_PLANE],
      [HEALTHY, "1", WORKER_A],
      [HEALTHY, "1", WORKER_B],
      ["freelens-capi-without-node", "0", "freelens-capi-without-node-glvg7-tjzjx"],
      ["freelens-capi-without-node", "1", "freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn"],
      ["freelens-capi-without-node", "1", WITHOUT_NODE],
    ]);
  });
});

describe("why an object that another names is text and no link (SPEC-0004, P18; SPEC-0009, P11)", () => {
  it("is said by its kind, its plural, its name and its namespace, for each way in which the view does not have it", () => {
    const words = (["pending", "held", "not-read", "not-found", "not-served"] as const).map((state) =>
      referenceWords("MachineDeployment", "MachineDeployments", state, "md-0", "a-namespace"),
    );

    expect(words).toEqual([
      "The MachineDeployments of this namespace are still loading.",
      "The MachineDeployments of this namespace could not be read, and are held back until a load of them ends well.",
      "The MachineDeployments of the namespace a-namespace are not read: it is not selected in the namespace filter.",
      "No MachineDeployment named md-0 in the namespace a-namespace, which was read.",
      "This cluster serves no MachineDeployment at cluster.x-k8s.io/v1beta2.",
    ]);
  });
});

describe("the Role (fact 3)", () => {
  it("is Control plane with the label cluster.x-k8s.io/control-plane present with an empty value, else Worker", () => {
    const controlPlane = rowOf("healthy", CONTROL_PLANE).machine;
    const worker = rowOf("machine-pools", "worker-bpnyd0").machine;

    expect(controlPlane.metadata.labels?.["cluster.x-k8s.io/control-plane"]).toBe("");
    expect(roleOf(controlPlane)).toBe("Control plane");
    expect(roleOf(worker)).toBe("Worker");
    expect(roleOf(withMetadata(worker, { labels: {} }))).toBe("Worker");
  });

  it("sorts the control plane first", () => {
    expect(roleCell(rowOf("healthy", CONTROL_PLANE).machine)).toEqual({ text: "Control plane", sort: 0 });
    expect(roleCell(rowOf("healthy", WORKER_A).machine)).toEqual({ text: "Worker", sort: 1 });
  });
});

describe("the Node", () => {
  it("is status.nodeRef.name, with no mark and no tooltip while the Node is healthy", () => {
    const row = rowOf("healthy", CONTROL_PLANE);

    expect(nodeCell(row.machine, row.conditions)).toEqual({
      text: CONTROL_PLANE,
      gone: false,
      tooltip: [],
      sort: CONTROL_PLANE,
    });
  });

  it("is N/A for a Machine without a Node, with the reason and the message of NodeReady in the tooltip (fact 5)", () => {
    const row = rowOf("machine-without-node", WITHOUT_NODE);
    const cell = nodeCell(row.machine, row.conditions);

    expect(cell.text).toBe("N/A");
    expect(cell.gone).toBe(false);
    expect(cell.tooltip[0]).toBe("No Node: NodeReady is Unknown, InspectionFailed.");
    expect(cell.tooltip[1]).toMatch(/^Waiting for a Node with spec.providerID docker:\/\/\/\/.* to exist$/);
    expect(cell.sort).toBe("\uffff");
  });

  it("carries the mark Gone from NodeHealthy False NodeDeleted, with its message in the tooltip (SPEC-0001, R2.44)", () => {
    const message = `Node ${WORKER_A} has been deleted`;
    const row = rowOf("healthy", WORKER_A, {
      // The project writes `Ready` `False` from it (SPEC-0001, R2.44, R2.46).
      change: changing(WORKER_A, (machine) =>
        withCondition(
          withCondition(machine, "NodeHealthy", { status: "False", reason: "NodeDeleted", message }),
          "Ready",
          { status: "False", reason: "NotReady", message: `* NodeHealthy: ${message}` },
        ),
      ),
    });
    const cell = nodeCell(row.machine, row.conditions);

    expect(cell).toEqual({
      text: WORKER_A,
      gone: true,
      tooltip: ["Gone: NodeHealthy is False, NodeDeleted.", message],
      sort: WORKER_A,
    });
    // The Machine is Unhealthy from it: the view adds no state of its own.
    expect(row.status.health).toMatchObject({ health: "Unhealthy" });
  });

  it("sorts by the name of the Node, those with none last", () => {
    const sorts = rowsOf(["machine-without-node"])
      .map((row) => nodeCell(row.machine, row.conditions).sort)
      .sort();

    expect(sorts.at(-1)).toBe("\uffff");
    expect(sorts.slice(0, -1).every((sort) => sort.startsWith("freelens-capi-without-node"))).toBe(true);
  });
});

describe("the Version (P4)", () => {
  it("is spec.version alone when the kubelet reports the same, with no mark while UpToDate is True", () => {
    const row = rowOf("healthy", CONTROL_PLANE);

    expect(machineVersionCell(row.machine, row.conditions)).toEqual({
      text: "v1.37.0",
      wanted: "v1.37.0",
      reported: "v1.37.0",
      mark: undefined,
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0"],
    });
  });

  it("shows both as wanted and reported when they differ, with the mark Updating of UpToDate False Updating", () => {
    const row = rowOf("healthy", WORKER_A, {
      change: changing(WORKER_A, (machine) =>
        withCondition(reporting(machine, "v1.36.4"), "UpToDate", {
          status: "False",
          reason: "Updating",
          message: "* In-place update in progress",
        }),
      ),
    });
    const cell = machineVersionCell(row.machine, row.conditions);

    expect(cell.text).toBe("wanted v1.37.0, reported v1.36.4");
    expect(cell).toMatchObject({ wanted: "v1.37.0", reported: "v1.36.4", mark: { word: "Updating", tone: "info" } });
    expect(cell.tooltip).toEqual(["Wanted: v1.37.0", "Reported: v1.36.4", "Updating: * In-place update in progress"]);
  });

  it("marks Not up to date, in the tone of a warning, for UpToDate False with another reason, the first line of its message in the tooltip", () => {
    const row = rowOf("healthy", WORKER_A, {
      change: changing(WORKER_A, (machine) =>
        withCondition(machine, "UpToDate", {
          status: "False",
          reason: "NotUpToDate",
          message: "* Version v1.36.4, v1.37.0 required\n* Failure domain fd-1, fd-2 required",
        }),
      ),
    });
    const cell = machineVersionCell(row.machine, row.conditions);

    expect(cell.mark).toEqual({ word: "Not up to date", tone: "warning" });
    expect(cell.tooltip.at(-1)).toBe("Not up to date: * Version v1.36.4, v1.37.0 required");
  });

  it("has no mark when the Machine has no UpToDate", () => {
    const row = rowOf("healthy", WORKER_A, {
      change: changing(WORKER_A, (machine) => withoutCondition(machine, "UpToDate")),
    });

    expect(machineVersionCell(row.machine, row.conditions).mark).toBeUndefined();
  });

  it("is N/A with not set in the tooltip when spec.version is unset, and reports the kubelet version still", () => {
    const row = rowOf("healthy", WORKER_A, {
      change: changing(WORKER_A, (machine) => withSpec(machine, { version: undefined })),
    });
    const cell = machineVersionCell(row.machine, row.conditions);

    expect(cell).toMatchObject({ text: "N/A", wanted: undefined, reported: "v1.37.0" });
    expect(cell.tooltip[0]).toBe("Wanted: not set");
  });

  it("is the version wanted alone, with Reported N/A in the tooltip, while the Node has reported no nodeInfo yet", () => {
    const row = rowOf("healthy", WORKER_A, {
      change: changing(WORKER_A, (machine) => withStatus(machine, { nodeInfo: undefined })),
    });
    const cell = machineVersionCell(row.machine, row.conditions);

    expect(cell).toMatchObject({ text: "v1.37.0", wanted: "v1.37.0", reported: undefined, mark: undefined });
    expect(cell.tooltip).toEqual(["Wanted: v1.37.0", "Reported: N/A, the Node has reported no kubelet version"]);
    // The Node is there, with no mark: the kubelet has not reported yet.
    expect(nodeCell(row.machine, row.conditions)).toEqual({ text: WORKER_A, gone: false, tooltip: [], sort: WORKER_A });
  });

  it("sorts on the version wanted through versionRanks, an unknown version last", () => {
    const ranks = versionRanks(["v1.37.0", "v1.36.4", "ten", undefined, "v1.37.0"]);

    expect(ranks.get("v1.36.4")).toBe(0);
    expect(ranks.get("v1.37.0")).toBe(1);
    expect(ranks.get("ten")).toBe(2);
  });
});

describe("the Activity and the Condition, from the status model", () => {
  it("give the words of the closed sets for every Machine of every set that holds Machines, in the orders of SPEC-0004, P28", () => {
    const rows = WITH_MACHINES.flatMap((state) => rowsOf([state]));

    expect(rows.length).toBeGreaterThan(30);
    for (const row of rows) {
      const cells = rowCells(row);

      expect(cells.pending).toBe(false);
      for (const mark of cells.activity.marks) {
        expect([...ACTIVITY_ORDER, "Unknown", "Idle"]).toContain(mark.word);
      }
      expect(cells.activity.sort).toBeGreaterThanOrEqual(0);
      expect(cells.activity.sort).toBeLessThanOrEqual(ACTIVITY_ORDER.length + 2);
      if (cells.health.mark === undefined) {
        expect(cells.health.none).toBeDefined();
        expect(cells.health.sort).toBe(HEALTH_WORDS.length);
      } else {
        expect(HEALTH_WORDS).toContain(cells.health.mark.word);
        expect(cells.health.sort).toBe(HEALTH_WORDS.indexOf(cells.health.mark.word));
      }
    }
  });

  it("read Idle, Healthy and no mark of freshness for the healthy Machines, with every input given", () => {
    const cells = rowCells(rowOf("healthy", CONTROL_PLANE));

    expect(cells.activity.marks).toEqual([{ word: "Idle", tone: "info" }]);
    expect(cells.health).toMatchObject({ mark: { word: "Healthy", tone: "ok" }, none: undefined, stale: [], sort: 3 });
    expect(rowOf("healthy", CONTROL_PLANE).inputs).toEqual({
      cluster: "given",
      healthChecks: "given",
      controllers: "given",
    });
  });

  it("show the spinner while the Clusters or the health checks of the namespace load, never a mark computed without them", () => {
    const clustersPending = rowCells(rowOf("healthy", WORKER_A, { pending: ["Cluster"] }));
    const checksPending = rowCells(rowOf("healthy", WORKER_A, { pending: ["MachineHealthCheck"] }));

    expect(clustersPending.pending).toBe(true);
    expect(checksPending.pending).toBe(true);
    expect(clustersPending.search).not.toContain("Healthy");
    expect(clustersPending.search).not.toContain("Idle");
    expect(rowOf("healthy", WORKER_A, { pending: ["Cluster"] }).inputs.cluster).toBe("pending");
  });

  it("read the stage of the deletion of the deleting Machine, to which the model gives no health, for the tooltip of its N/A", () => {
    const row = rowOf("deleting", DELETING);
    const cell = conditionCell(row.status, row.conditions);

    expect(cell.mark).toBeUndefined();
    expect(cell.none).toBe("deleting");
    expect(cell.deletingStage).toBe("WaitingForPreTerminateHook");
    expect(rowCells(row).activity.marks[0]).toMatchObject({ word: "Deleting" });
    expect(
      conditionCell(rowOf("healthy", CONTROL_PLANE).status, rowOf("healthy", CONTROL_PLANE).conditions).deletingStage,
    ).toBeUndefined();
  });

  it("say why a Machine has no health, with the stage of its deletion when its Deleting gives one", () => {
    const { status, conditions } = rowOf("deleting", DELETING);
    const cell = conditionCell(status, conditions);

    expect(noHealthWords(cell)).toBe("No health: the Machine is deleting, at the stage WaitingForPreTerminateHook");
    expect(noHealthWords({ ...cell, deletingStage: undefined })).toBe("No health: the Machine is deleting");
    expect(noHealthWords({ ...cell, none: "no status", deletingStage: undefined })).toBe("No health");
  });
});

describe("the Status", () => {
  it("is the reason of Ready when its message is empty, the headline of its message otherwise, the whole nested in the tooltip", () => {
    expect(rowCells(rowOf("healthy", CONTROL_PLANE)).status).toEqual({ text: "Ready", lines: [], reported: true });

    const waiting = rowCells(rowOf("machine-without-node", WITHOUT_NODE)).status;

    expect(waiting.text).toMatch(/^NodeHealthy: Waiting for a Node with spec.providerID docker:\/\/\/\/.* to exist$/);
    expect(waiting.lines[0].text.startsWith("* NodeHealthy:")).toBe(true);

    const deleting = rowCells(rowOf("deleting", DELETING)).status;

    expect(deleting.text).toBe("Deleting: Machine deletion in progress, stage: WaitingForPreTerminateHook");
  });

  it("is N/A, not reported, when the Machine has no Ready yet", () => {
    expect(rowCells(rowOf("no-status", "freelens-capi-no-status-machine-0")).status).toEqual({
      text: "N/A",
      lines: [],
      reported: false,
    });
  });
});

describe("the search (P3)", () => {
  it("matches the Cluster, the role, the Node, the provider ID, the versions, the health, the activities and the headline of Ready", () => {
    const cells = rowCells(rowOf("healthy", CONTROL_PLANE));

    expect(cells.search).toEqual([
      HEALTHY,
      "Control plane",
      CONTROL_PLANE,
      `docker:////${CONTROL_PLANE}`,
      "v1.37.0",
      "v1.37.0",
      "Healthy",
      "Idle",
      "Ready",
    ]);
  });

  it("gives the version reported when it differs, stale for a mark of freshness, each activity with its state, and no word of an N/A", () => {
    const differing = rowCells(
      rowOf("healthy", WORKER_A, {
        change: changing(WORKER_A, (machine) => reporting(machine, "v1.36.4")),
      }),
    );

    expect(differing.search).toContain("v1.36.4");
    expect(differing.search).toContain("v1.37.0");

    const paused = rowsOf(["paused"]).map(rowCells);

    expect(paused.some((cells) => cells.search.includes("stale"))).toBe(true);
    expect(paused.some((cells) => cells.search.includes("Paused"))).toBe(true);

    const withoutNode = rowCells(rowOf("machine-without-node", WITHOUT_NODE));

    expect(withoutNode.search).not.toContain("N/A");
    expect(withoutNode.search).toContain("Unknown");
  });

  it("matches the marks Gone and Updating or Not up to date that the Node and the Version columns show", () => {
    const gone = rowCells(
      rowOf("healthy", WORKER_A, {
        change: changing(WORKER_A, (machine) =>
          withCondition(machine, "NodeHealthy", { status: "False", reason: "NodeDeleted", message: "deleted" }),
        ),
      }),
    );
    const updating = rowCells(
      rowOf("healthy", WORKER_A, {
        change: changing(WORKER_A, (machine) =>
          withCondition(machine, "UpToDate", { status: "False", reason: "Updating", message: "" }),
        ),
      }),
    );
    const behind = rowCells(
      rowOf("healthy", WORKER_A, {
        change: changing(WORKER_A, (machine) =>
          withCondition(machine, "UpToDate", { status: "False", reason: "NotUpToDate", message: "" }),
        ),
      }),
    );

    expect(gone.search).toContain(MACHINE_WORDS.gone);
    expect(updating.search).toContain(MACHINE_WORDS.updating);
    expect(behind.search).toContain(MACHINE_WORDS.notUpToDate);
    expect(rowCells(rowOf("healthy", WORKER_A)).search).not.toContain(MACHINE_WORDS.gone);
  });

  it("gives no word of state for a row whose marks show the spinner, and keeps the facts", () => {
    const words = searchWords({
      ...rowCells(rowOf("healthy", WORKER_A)),
      providerID: `docker:////${WORKER_A}`,
      health: undefined,
      activity: undefined,
    });

    expect(words).toEqual([HEALTHY, "Worker", WORKER_A, `docker:////${WORKER_A}`, "v1.37.0", "v1.37.0", "Ready"]);
  });
});

describe("the context of a Machine (machineRowOf)", () => {
  it("holds its Cluster, the health checks of its namespace and the controllers, and notes no input not given", () => {
    const row = rowOf("healthy", WORKER_A);

    expect(row.cluster).toMatchObject({ object: { kind: "Cluster", metadata: { name: HEALTHY } } });
    expect(row.inputs).toEqual({ cluster: "given", healthChecks: "given", controllers: "given" });
    expect(row.pending).toBe(false);
    expect(row.status.notes.filter((note) => note.code === "input-not-given")).toEqual([]);
  });

  it("is pending while the Clusters, the health checks or the controllers are pending, and the Cluster not-found when its namespace holds none", () => {
    expect(rowOf("healthy", WORKER_A, { pending: ["Cluster"] })).toMatchObject({ pending: true, cluster: "pending" });
    expect(rowOf("healthy", WORKER_A, { pending: ["MachineHealthCheck"] })).toMatchObject({
      pending: true,
      inputs: { healthChecks: "pending" },
    });
    expect(rowOf("healthy", WORKER_A, { held: ["Cluster"] })).toMatchObject({
      pending: false,
      cluster: "held",
      inputs: { cluster: "held" },
    });

    const notFound = rowOf("healthy", WORKER_A, {
      change: (object) => (object.kind === "Cluster" ? { ...object, kind: "Other" } : object),
    });

    expect(notFound.cluster).toBe("not-found");
    expect(notFound.inputs.cluster).toBe("not-read");
    expect(notFound.status.notes).toContainEqual({ code: "input-not-given", input: "cluster" });
  });

  it("computes once for a render that changes nothing, and again with the resourceVersion of the Cluster or the version of the controllers", () => {
    const memo = new StatusMemo();
    const index = indexOf(["healthy"]);
    const machine = machinesOf(index).find((entry) => entry.metadata.name === WORKER_A) as MachineObject;

    machineRowOf(index, machine, CAPTURE, memo);
    machineRowOf(index, machine, CAPTURE, memo);
    // An index built again from the same objects changes nothing: no computation.
    machineRowOf(indexOf(["healthy"]), machine, CAPTURE, memo);
    expect(memo.computed).toBe(1);

    const bump = (object: KubeObject): KubeObject =>
      object.kind === "Cluster" ? { ...object, metadata: { ...object.metadata, resourceVersion: "2" } } : object;

    machineRowOf(indexOf(["healthy"], { change: bump }), machine, CAPTURE, memo);
    expect(memo.computed).toBe(2);

    // The same Cluster, and the controllers read with a Deployment: the version of the controllers alone changes.
    const controllers = indexOf(["healthy"], {
      change: bump,
      providers: providersOf(
        source("deployments", [
          providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "True", { availableReplicas: 1 }),
        ]),
      ),
    });

    machineRowOf(controllers, machine, CAPTURE, memo);
    expect(memo.computed).toBe(3);
    machineRowOf(controllers, machine, CAPTURE, memo);
    expect(memo.computed).toBe(3);
  });
});

describe("from the set of P9 (SPEC-0008, P9)", () => {
  const { certificatesSoon, certificatesExpired, outdated, nodeGone, draining } = MACHINE_STATES.machines;
  const P9 = MACHINE_STATES.state;
  // Its five Machines, in the default order of the list: the control plane first, then by name.
  const ORDER = [certificatesSoon, certificatesExpired, outdated, draining, nodeGone];
  const GONE_MESSAGE = `Node ${nodeGone} has been deleted while the Machine still exists`;
  const cellsOf = (name: string) => rowCells(rowOf(P9, name));

  // The rows of the set in an order: sorted by what the callback of a column returns, as the host compares it.
  function sortedBy(sort: (name: string) => number | string | readonly string[]): string[] {
    return [...ORDER].reverse().sort((one, other) => {
      const [x, y] = [sort(one), sort(other)].map((value) => (typeof value === "number" ? value : String(value)));

      return x === y ? 0 : x < y ? -1 : 1;
    });
  }

  it("each column of its five Machines: the Cluster a link, the Role, the Node, the Version with its mark, the Activity, the Condition and the Status", () => {
    expect(
      rowsOf([P9])
        .map((row) => row.machine.metadata.name)
        .sort(),
    ).toEqual([...ORDER].sort());
    expect(
      ORDER.map((name) => {
        const cells = cellsOf(name);

        return [
          `${cells.cluster.text}${cells.cluster.link ? " (link)" : ""}`,
          cells.role.text,
          `${cells.node.text}${cells.node.gone ? " Gone" : ""}`,
          `${cells.version.text}${cells.version.mark === undefined ? "" : ` [${cells.version.mark.word}]`}`,
          cells.activity.marks.map((mark) => mark.word).join(", "),
          cells.health.mark?.word ?? "N/A",
          cells.status.text,
        ];
      }),
    ).toEqual([
      ...[certificatesSoon, certificatesExpired].map((name) => [
        `${MACHINE_STATES.cluster} (link)`,
        "Control plane",
        name,
        "v1.37.0 [Not up to date]",
        "Idle",
        "Healthy",
        "Ready",
      ]),
      [
        `${MACHINE_STATES.cluster} (link)`,
        "Worker",
        outdated,
        "wanted v1.37.0, reported v1.36.4 [Updating]",
        "Idle",
        "Healthy",
        "Ready",
      ],
      [
        `${MACHINE_STATES.cluster} (link)`,
        "Worker",
        draining,
        "v1.37.0",
        "Deleting",
        "N/A",
        "Deleting: Machine deletion in progress, stage: DrainingNode",
      ],
      [
        `${MACHINE_STATES.cluster} (link)`,
        "Worker",
        `${nodeGone} Gone`,
        "v1.37.0",
        "Provisioning",
        "Unhealthy",
        `NodeHealthy: ${GONE_MESSAGE}`,
      ],
    ]);
  });

  it("the Node with the mark Gone and the message of NodeHealthy in its tooltip, the Machine still Running, and no mark on the other four", () => {
    const row = rowOf(P9, nodeGone);

    expect(nodeCell(row.machine, row.conditions)).toEqual({
      text: nodeGone,
      gone: true,
      tooltip: ["Gone: NodeHealthy is False, NodeDeleted.", GONE_MESSAGE],
      sort: nodeGone,
    });
    expect(fieldsOf(row.machine.status)?.phase).toBe("Running");
    expect(row.status.health).toMatchObject({ health: "Unhealthy" });
    for (const name of ORDER.filter((each) => each !== nodeGone)) {
      expect(cellsOf(name).node, name).toEqual({ text: name, gone: false, tooltip: [], sort: name });
    }
  });

  it("both versions, wanted v1.37.0 and reported v1.36.4, with the mark Updating in the tone of progress, the message of the controller in the tooltip", () => {
    expect(cellsOf(outdated).version).toEqual({
      text: "wanted v1.37.0, reported v1.36.4",
      wanted: "v1.37.0",
      reported: "v1.36.4",
      mark: { word: "Updating", tone: "info" },
      // The project writes each reason of `UpToDate` as an item of a list, and the cell shows its first line as written.
      tooltip: [
        "Wanted: v1.37.0",
        "Reported: v1.36.4",
        "Updating: * Node.status.nodeInfo.kubeletVersion v1.36.4, v1.37.0 required",
      ],
    });
  });

  it("the mark Not up to date of the control plane Machines, in the tone of a warning, with the first line of its message, the version shown once", () => {
    for (const name of [certificatesSoon, certificatesExpired]) {
      expect(cellsOf(name).version, name).toEqual({
        text: "v1.37.0",
        wanted: "v1.37.0",
        reported: "v1.37.0",
        mark: { word: "Not up to date", tone: "warning" },
        tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0", "Not up to date: * Certificates will expire soon"],
      });
    }
    // The two workers whose UpToDate is True carry no mark.
    for (const name of [draining, nodeGone]) expect(cellsOf(name).version.mark, name).toBeUndefined();
  });

  it("the Condition N/A of the draining Machine with the stage DrainingNode for its tooltip, its Activity Deleting, and its Status the headline of its Ready, which holds no time", () => {
    const row = rowOf(P9, draining);
    const cells = rowCells(row);

    expect(cells.health).toMatchObject({ mark: undefined, none: "deleting", deletingStage: "DrainingNode", sort: 4 });
    // Deleting since the start of its deletion, within its 15 minutes at the capture.
    expect(cells.activity).toEqual({
      marks: [{ word: "Deleting", tone: "terminated", since: { state: "written", text: "2025-12-31T23:59:48Z" } }],
      sort: 0,
    });
    expect(fieldsOf(row.machine.metadata)?.deletionTimestamp).toBe("2025-12-31T23:59:48Z");
    expect(cells.status).toEqual({
      text: "Deleting: Machine deletion in progress, stage: DrainingNode",
      lines: [{ indentation: 0, text: "* Deleting: Machine deletion in progress, stage: DrainingNode" }],
      reported: true,
    });
    // No other Machine of the set is deleting, so none has a stage.
    for (const name of ORDER.filter((each) => each !== draining)) {
      expect(cellsOf(name).health.deletingStage, name).toBeUndefined();
    }
  });

  it("the sort orders over its five rows: the Cluster column, the Role, the Node with none last, the Version, the Activity, the Condition and the Status", () => {
    const sorts = (name: string) => cellsOf(name);

    // The Cluster column: the triple of the Cluster, the Role and the name, the default order.
    expect(sortedBy((name) => sorts(name).cluster.sort)).toEqual(ORDER);
    expect(ORDER.map((name) => sorts(name).cluster.sort)).toEqual([
      [MACHINE_STATES.cluster, "0", certificatesSoon],
      [MACHINE_STATES.cluster, "0", certificatesExpired],
      [MACHINE_STATES.cluster, "1", outdated],
      [MACHINE_STATES.cluster, "1", draining],
      [MACHINE_STATES.cluster, "1", nodeGone],
    ]);
    // The Role: the control plane first.
    expect(ORDER.map((name) => sorts(name).role.sort)).toEqual([0, 0, 1, 1, 1]);
    // The Node: by its name, the gone one where its name puts it, and a Machine with none after them all.
    expect(sortedBy((name) => sorts(name).node.sort)).toEqual([
      outdated,
      draining,
      nodeGone,
      certificatesSoon,
      certificatesExpired,
    ]);
    expect(
      [...ORDER.map((name) => sorts(name).node.sort), rowCells(rowOf("machine-without-node", WITHOUT_NODE)).node.sort]
        .sort()
        .at(-1),
    ).toBe("\uffff");
    // The Version: the cell keeps the version wanted apart from the one reported, which differs on one row alone;
    // the page sorts on the first (machines-page-v1beta2.test.tsx).
    expect(ORDER.map((name) => sorts(name).version.wanted)).toEqual(ORDER.map(() => "v1.37.0"));
    expect(ORDER.filter((name) => sorts(name).version.reported !== sorts(name).version.wanted)).toEqual([outdated]);
    // The Activity: Deleting first, then Provisioning, the Idle ones last (SPEC-0004, P28).
    expect(ORDER.map((name) => sorts(name).activity.sort)).toEqual([
      ACTIVITY_ORDER.length + 1,
      ACTIVITY_ORDER.length + 1,
      ACTIVITY_ORDER.length + 1,
      ACTIVITY_ORDER.indexOf("Deleting"),
      ACTIVITY_ORDER.indexOf("Provisioning"),
    ]);
    expect(sortedBy((name) => sorts(name).activity.sort).slice(0, 2)).toEqual([draining, nodeGone]);
    // The Condition: the worst first, Unhealthy, then the three Healthy, then the Machine with no health.
    expect(ORDER.map((name) => sorts(name).health.sort)).toEqual([3, 3, 3, 4, 0]);
    expect(sortedBy((name) => sorts(name).health.sort).at(0)).toBe(nodeGone);
    expect(sortedBy((name) => sorts(name).health.sort).at(-1)).toBe(draining);
    // The Status: by its text.
    expect(sortedBy((name) => sorts(name).status.text).slice(0, 2)).toEqual([draining, nodeGone]);
  });

  it("the search words: Gone, Updating, Not up to date, the provider ID and the version reported, each on the rows that show it", () => {
    const matching = (word: string) => ORDER.filter((name) => cellsOf(name).search.includes(word));

    expect(matching("Gone")).toEqual([nodeGone]);
    expect(matching("Updating")).toEqual([outdated]);
    expect(matching("Not up to date")).toEqual([certificatesSoon, certificatesExpired]);
    expect(matching("v1.36.4")).toEqual([outdated]);
    expect(matching("v1.37.0")).toEqual(ORDER);
    for (const name of ORDER) expect(matching(`docker:////${name}`), name).toEqual([name]);
    // The words of the state columns, the filter by state of the list (P3).
    expect(matching("Unhealthy")).toEqual([nodeGone]);
    expect(matching("Deleting")).toEqual([draining]);
    expect(matching("Provisioning")).toEqual([nodeGone]);
    expect(matching("Healthy")).toEqual([certificatesSoon, certificatesExpired, outdated]);
    expect(cellsOf(draining).search).toEqual([
      MACHINE_STATES.cluster,
      "Worker",
      draining,
      `docker:////${draining}`,
      "v1.37.0",
      "v1.37.0",
      "Deleting",
      "Deleting: Machine deletion in progress, stage: DrainingNode",
    ]);
  });
});

describe("the words of the view (SPEC-0008, Words)", () => {
  it("are the seven of DESIGN.md, Words, as written", () => {
    expect(MACHINE_WORDS).toEqual({
      controlPlane: "Control plane",
      worker: "Worker",
      gone: "Gone",
      wanted: "wanted",
      reported: "reported",
      updating: "Updating",
      notUpToDate: "Not up to date",
    });
  });
});

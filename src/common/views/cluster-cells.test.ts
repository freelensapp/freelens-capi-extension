import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { parseConditionMessage } from "../parsers/condition-message";
import { ACTIVITY_NAMES } from "../status/activity";
import { conditionsOf } from "../status/index";
import {
  activityCell,
  classCell,
  compareVersions,
  countersCell,
  flatLinesOf,
  hasMachineTemplate,
  headlineOf,
  healthCell,
  rowCells,
  searchWords,
  statusCell,
  versionCell,
  versionRanks,
} from "./cluster-cells";
import { clusterRowOf, indexContext, StatusMemo } from "./context";
import { fieldsOf } from "./objects";
import { NO_READS, reduceReads } from "./read-state";
import { ACTIVITY_ORDER } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { Activity, ClusterObject, KubeObjectData, MachineObject, ObjectStatus } from "../status/index";
import type { ClusterRow } from "./context";
import type { ReadEvent } from "./read-state";

// The cases of SPEC-0004, "Tests", "Unit", `cluster-cells.test.ts`: the cells of the list (P7 to P12, P14, P28), from
// the Clusters of the fixtures of SPEC-0002 and what the status model gives them.

const KINDS = ["Machine", "MachineSet", "MachineDeployment", "MachinePool", "MachineHealthCheck", "ClusterClass"];

// The row of the Cluster of a state of the fixtures, with every kind of its context read, and the Cluster as a case
// changes it; the kind of its control plane, a KubeadmControlPlane or a KamajiControlPlane, read, still loading, or
// refused, as the case asks (SPEC-0028, P10, P11), and its objects as the case changes them.
function rowOf(
  state: string,
  now = CAPTURE,
  change: (cluster: ClusterObject) => ClusterObject = (cluster) => cluster,
  controlPlaneRead: "read" | "loading" | "refused" = "read",
  changeObject: (object: KubeObject) => KubeObject = (object) => object,
): ClusterRow {
  const objects = fixtureSet(state).map(changeObject);
  const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
  const keys = [...KINDS, "KubeadmControlPlane", "KamajiControlPlane"];
  const events: ReadEvent[] = [{ type: "filter-changed", namespaces, selectedAll: false }];

  keys.forEach((key, index) => {
    const controlPlane = key === "KubeadmControlPlane" || key === "KamajiControlPlane";

    events.push({ type: "load-started", kind: key, id: index, namespaces });
    if (controlPlane && controlPlaneRead === "loading") return;
    if (controlPlane && controlPlaneRead === "refused") {
      events.push({
        type: "load-failed",
        kind: key,
        id: index,
        failure: { refused: true, message: "forbidden" },
      });
    }
    events.push({ type: "load-ended", kind: key, id: index, overWholeCluster: false, followed: true, at: CAPTURE });
  });

  const reads = events.reduce(reduceReads, NO_READS);
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  const index = indexContext({
    reads,
    machines: { key: "Machine", items: items("Machine") },
    machineSets: { key: "MachineSet", items: items("MachineSet") },
    machineDeployments: { key: "MachineDeployment", items: items("MachineDeployment") },
    machinePools: { key: "MachinePool", items: items("MachinePool") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    clusterClasses: { key: "ClusterClass", items: items("ClusterClass") },
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map([
      [
        "controlplane.cluster.x-k8s.io/KubeadmControlPlane",
        {
          key: "KubeadmControlPlane",
          items: items("KubeadmControlPlane"),
          resolution: {
            state: "resolved",
            reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "" },
            apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
            plural: "kubeadmcontrolplanes",
            contract: "v1beta2",
            provider: "control-plane-kubeadm",
          },
        },
      ],
      [
        "controlplane.cluster.x-k8s.io/KamajiControlPlane",
        {
          key: "KamajiControlPlane",
          items: items("KamajiControlPlane"),
          resolution: {
            state: "resolved",
            reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: "" },
            apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
            plural: "kamajicontrolplanes",
            contract: "v1beta2",
            provider: "control-plane-kamaji",
          },
        },
      ],
    ]),
  });

  return clusterRowOf(index, change(ofKind<ClusterObject>(objects, "Cluster")[0]), now, new StatusMemo());
}

function clusterOf(state: string): ClusterObject {
  return ofKind<ClusterObject>(fixtureSet(state), "Cluster")[0];
}

function withStatus(cluster: ClusterObject, status: Record<string, unknown>): ClusterObject {
  return { ...cluster, status: { ...cluster.status, ...status } };
}

describe("the counters (P8)", () => {
  it("show the available Machines of the desired, with every counter and its unit in the tooltip", () => {
    const cell = countersCell(clusterOf("scaling-up"), "controlPlane");

    expect(cell.text).toBe("1/3");
    expect(cell.tooltip).toEqual([
      "Desired: 3 Machines",
      "Current: 2 Machines",
      "Ready: 1 Machine",
      "Available: 1 Machine",
      "Up to date: 2 Machines",
    ]);
  });

  it("read N/A for each counter not written, and N/A when none is", () => {
    const cluster = clusterOf("healthy");
    const partial = withStatus(cluster, { workers: { desiredReplicas: 2 } });

    expect(countersCell(partial, "workers").text).toBe("N/A/2");
    expect(countersCell(partial, "workers").tooltip).toContain("Available: N/A, not written yet");
    expect(countersCell(clusterOf("no-status"), "workers").text).toBe("N/A");
  });

  it("say why a counter is N/A: that the Cluster counts none for the empty block of a part that it counts itself, and that nothing is written yet otherwise", () => {
    const LABELS = ["Desired", "Current", "Ready", "Available", "Up to date"];
    const saying = (why: string) => LABELS.map((label) => `${label}: N/A, ${why}`);
    const cluster = clusterOf("without-topology");
    const planeOf = (spec: Record<string, unknown>) =>
      countersCell(
        withStatus({ ...cluster, spec: { ...cluster.spec, ...spec } } as unknown as ClusterObject, {
          controlPlane: {},
        }),
        "controlPlane",
      ).tooltip;

    // The set control-plane-single has no worker: a capture of the project, with `workers: {}`.
    expect(countersCell(clusterOf("control-plane-single"), "workers")).toMatchObject({
      text: "N/A",
      tooltip: saying("the Cluster counts none"),
    });
    expect(countersCell(withStatus(cluster, { workers: undefined }), "workers").tooltip).toEqual(
      saying("not written yet"),
    );
    expect(planeOf({ controlPlaneRef: undefined })).toEqual(saying("the Cluster counts none"));
    expect(planeOf({})).toEqual(saying("not written yet"));
    expect(planeOf({ controlPlaneRef: undefined, topology: {} })).toEqual(saying("not written yet"));
  });

  it("say on the workers that a MachinePool without Machines counts the instances of its provider", () => {
    const row = rowOf("machine-pool-without-machines");

    expect(row.poolsWithoutMachines).toBe(1);
    expect(rowCells(row).workers.tooltip.join(" ")).toMatch(/count the instances of its provider/);
    expect(rowCells(rowOf("machine-pools")).workers.tooltip.join(" ")).not.toMatch(/instances of its provider/);
  });
});

describe("the sort of the counters and of the class (P28)", () => {
  it("is by the available Machines, then the desired, a counter not written last", () => {
    expect(countersCell(clusterOf("scaling-up"), "controlPlane").sort).toEqual([1, 3]);
    expect(countersCell(clusterOf("scaling-up"), "workers").sort).toEqual([1, 2]);
    expect(countersCell(clusterOf("no-status"), "workers").sort).toEqual([
      Number.POSITIVE_INFINITY,
      Number.POSITIVE_INFINITY,
    ]);
  });

  it("is by the name of the class, then its namespace, N/A last", () => {
    const cluster = clusterOf("healthy");
    const elsewhere: ClusterObject = {
      ...cluster,
      spec: {
        ...cluster.spec,
        topology: { classRef: { name: "quick-start", namespace: "classes" }, version: "v1.37.0" },
      },
    };
    const sorts = [classCell(elsewhere).sort, classCell(clusterOf("without-topology")).sort, classCell(cluster).sort];

    // The class of the namespace classes comes before the same class in the namespace of the Cluster.
    expect([...sorts].sort((one, other) => one.join("\u0000").localeCompare(other.join("\u0000")))).toEqual([
      ["quick-start", "classes"],
      ["quick-start", "freelens-capi-healthy"],
      classCell(clusterOf("without-topology")).sort,
    ]);
  });
});

describe("the version (P9)", () => {
  it("is that of the topology, else the versions of the control plane oldest first, else N/A", () => {
    const withoutTopology = clusterOf("without-topology");
    const mixed = withStatus(withoutTopology, {
      controlPlane: {
        versions: [
          { version: "v1.37.0", replicas: 2 },
          { version: "v1.36.4", replicas: 1 },
        ],
      },
    });

    expect(versionCell(clusterOf("healthy")).text).toBe("v1.37.0");
    expect(versionCell(mixed)).toMatchObject({ text: "v1.36.4, v1.37.0", first: "v1.36.4" });
    expect(versionCell(mixed).tooltip).toContain("Control plane: v1.36.4: 1 Machine, v1.37.0: 2 Machines");
    expect(versionCell(clusterOf("no-status"))).toMatchObject({ text: "N/A", first: undefined });
  });

  const workersOf = (cluster: ClusterObject) => versionCell(cluster).tooltip.at(-1);

  it("says of workers that are none that no Machine reports a version, at 0 and with the empty block that the project leaves for a Cluster with no worker, and that nothing is written yet with no block", () => {
    const cluster = clusterOf("without-topology");

    expect(workersOf(withStatus(cluster, { workers: { replicas: 0, desiredReplicas: 0 } }))).toBe(
      "Workers: N/A, no Machine reports a version",
    );
    // The set control-plane-single has no worker: a capture of the project, with `workers: {}`.
    expect(fieldsOf(clusterOf("control-plane-single").status)?.workers).toEqual({});
    expect(workersOf(clusterOf("control-plane-single"))).toBe("Workers: N/A, no Machine reports a version");
    expect(workersOf(withStatus(cluster, { workers: undefined }))).toBe("Workers: N/A, not written yet");
    expect(workersOf(clusterOf("no-status"))).toBe("Workers: N/A, not written yet");
    // Machines that a Cluster API before v1.14 counts, and whose versions it does not write.
    expect(workersOf(withStatus(cluster, { workers: { replicas: 2 } }))).toBe("Workers: N/A, not written yet");
  });

  it("says it of a control plane at 0 in the word of what its counters count, and of an empty block only where the Cluster counts the Machines itself", () => {
    const planeOf = (cluster: ClusterObject, controlPlane?: { object: KubeObjectData }) =>
      versionCell(cluster, controlPlane).tooltip.find((line) => line.startsWith("Control plane: "));
    const plane = {
      object: { apiVersion: "example.io/v1", kind: "ExamplePlane", metadata: { name: "plane" }, spec: {} },
    };
    const other = { apiGroup: "example.io", kind: "ExamplePlane", name: "plane" };
    const cluster = withStatus(clusterOf("without-topology"), { controlPlane: { replicas: 0 } });
    const standAlone = { ...cluster, spec: { ...cluster.spec, controlPlaneRef: undefined } } as ClusterObject;

    expect(planeOf(cluster)).toBe("Control plane: N/A, no Machine reports a version");
    expect(
      planeOf({ ...cluster, spec: { ...cluster.spec, controlPlaneRef: other } } as unknown as ClusterObject, plane),
    ).toBe("Control plane: N/A, no replica reports a version");
    expect(planeOf(withStatus(cluster, { controlPlane: {} }))).toBe("Control plane: N/A, not written yet");
    expect(planeOf(withStatus(standAlone, { controlPlane: {} }))).toBe(
      "Control plane: N/A, no Machine reports a version",
    );
    expect(
      planeOf(
        withStatus({ ...standAlone, spec: { ...standAlone.spec, topology: {} } } as unknown as ClusterObject, {
          controlPlane: {},
        }),
      ),
    ).toBe("Control plane: N/A, not written yet");
  });

  it("shows a version that the parser does not know as written, and sorts it last", () => {
    const cluster = withStatus(clusterOf("without-topology"), {
      controlPlane: { versions: [{ version: "latest" }, { version: "v1.36.4" }] },
    });

    expect(versionCell(cluster).text).toBe("v1.36.4, latest");
    expect(compareVersions("latest", "v1.37.0")).toBeGreaterThan(0);

    const ranks = versionRanks(["v1.37.0", "latest", "v1.36.4", undefined, "v1.37.0"]);

    expect([ranks.get("v1.36.4"), ranks.get("v1.37.0"), ranks.get("latest")]).toEqual([0, 1, 2]);
  });
});

describe("the ClusterClass", () => {
  it("is the name of the class, with its namespace when it is not that of the Cluster, and N/A with no topology", () => {
    const cluster = clusterOf("healthy");
    const elsewhere: ClusterObject = {
      ...cluster,
      spec: {
        ...cluster.spec,
        topology: { classRef: { name: "quick-start", namespace: "classes" }, version: "v1.37.0" },
      },
    };

    expect(classCell(cluster)).toMatchObject({ text: "quick-start", tooltip: undefined });
    // With no tooltip of its own the host shows the text of the cell in it, whole, the name of the class too.
    expect(classCell(elsewhere)).toMatchObject({ text: "classes/quick-start", tooltip: undefined });
    expect(classCell(clusterOf("without-topology"))).toMatchObject({
      text: "N/A",
      tooltip: "This Cluster has no managed topology",
    });
  });
});

// A result of the model with these activities, the rest as statusOf writes it.
function statusWith(activities: Partial<Activity>[], flags: { idle?: boolean; unknown?: boolean } = {}): ObjectStatus {
  return {
    ...rowOf("healthy").status,
    activities: {
      state: "read",
      activities: activities.map((activity) => ({
        name: "Rolling out",
        state: "Progressing",
        since: undefined,
        threshold: undefined,
        tone: "progress",
        condition: undefined,
        source: undefined,
        ...activity,
      })),
      idle: flags.idle ?? false,
      unknown: flags.unknown ?? false,
      changesAt: undefined,
      notes: [],
    },
  };
}

describe("the activities (P7)", () => {
  it("are in the order of the closed set of SPEC-0003, Replacing included, which is the model's", () => {
    expect([...ACTIVITY_ORDER]).toEqual([...ACTIVITY_NAMES]);
  });

  it("say each activity in its words, its state when it is not Progressing, and its duration from its start", () => {
    const cell = activityCell(
      statusWith([
        {
          name: "Rolling out",
          state: "Progressing",
          since: { state: "accepted", text: "2025-12-31T23:50:00Z", instant: 0 },
        },
        { name: "Scaling up", state: "Blocked", tone: "warning" },
        { name: "Remediating", state: "Unknown", tone: "vague" },
        { name: "Replacing", since: { state: "unavailable" } },
      ]),
    );

    expect(cell.marks).toEqual([
      { word: "Rolling out", tone: "info", since: { state: "written", text: "2025-12-31T23:50:00Z" } },
      { word: "Scaling up", tone: "warning", state: "Blocked" },
      { word: "Remediating", tone: "vague", state: "Unknown" },
      { word: "Replacing", tone: "info", since: { state: "unavailable" } },
    ]);
  });

  it("are Idle when none holds and every source was read, and Unknown next to them when a source was not", () => {
    expect(activityCell(rowOf("healthy").status).marks).toEqual([{ word: "Idle", tone: "info" }]);
    expect(activityCell(statusWith([{ name: "Deleting", tone: "terminated" }], { unknown: true })).marks).toEqual([
      { word: "Deleting", tone: "terminated" },
      { word: "Unknown", tone: "vague" },
    ]);
    expect(activityCell(statusWith([], { unknown: true })).marks).toEqual([{ word: "Unknown", tone: "vague" }]);
  });

  it("sort worst first: by the first activity in the order of the closed set, then Unknown alone, then Idle (P28)", () => {
    const deleting = activityCell(statusWith([{ name: "Deleting" }, { name: "Paused" }])).sort;
    const replacing = activityCell(statusWith([{ name: "Replacing" }])).sort;
    const unknown = activityCell(statusWith([], { unknown: true })).sort;
    const idle = activityCell(statusWith([], { idle: true })).sort;

    expect([deleting, replacing, unknown, idle]).toEqual([0, 10, 11, 12]);
  });
});

describe("the health (P12)", () => {
  it("is the word of the model in its tone, the tone of progress while an activity sets it", () => {
    expect(healthCell(rowOf("healthy").status).mark).toEqual({ word: "Healthy", tone: "ok" });
    expect(healthCell(rowOf("upgrading").status).mark).toEqual({ word: "Degraded", tone: "info" });
    expect(healthCell(rowOf("provisioning").status).mark).toEqual({ word: "Unhealthy", tone: "info" });
    expect(healthCell(rowOf("no-status").status).mark).toEqual({ word: "Unknown", tone: "vague" });
  });

  it("turns to the tone of a warning at the time that the result names, with no other input changed", () => {
    const row = rowOf("provisioning");
    const changesAt = row.status.changesAt as number;

    expect(healthCell(row.status).mark).toEqual({ word: "Unhealthy", tone: "info" });
    expect(healthCell(rowOf("provisioning", changesAt - 1).status).mark?.tone).toBe("info");
    expect(healthCell(rowOf("provisioning", changesAt).status).mark).toEqual({ word: "Unhealthy", tone: "warning" });
  });

  it("is in its own tone when no activity sets one: Degraded in that of a warning, Unhealthy in that of an error", () => {
    // Past the 28 minutes in which the MachinePool of machine-pools provisions, the Cluster is Idle and Degraded.
    const degraded = rowOf("machine-pools", CAPTURE + 29 * 60 * 1000);
    // The Cluster of healthy, with its Available False, written at this layer alone: Idle and Unhealthy.
    const unhealthy = rowOf("healthy", CAPTURE, (cluster) =>
      withStatus(cluster, {
        conditions: ((cluster.status?.conditions as Record<string, unknown>[] | undefined) ?? []).map((condition) =>
          condition.type === "Available"
            ? { ...condition, status: "False", reason: "NotAvailable", message: "* WorkersAvailable: not available" }
            : condition,
        ),
      }),
    );

    expect(activityCell(degraded.status).marks).toEqual([{ word: "Idle", tone: "info" }]);
    expect(healthCell(degraded.status).mark).toEqual({ word: "Degraded", tone: "warning" });
    expect(activityCell(unhealthy.status).marks).toEqual([{ word: "Idle", tone: "info" }]);
    expect(healthCell(unhealthy.status).mark).toEqual({ word: "Unhealthy", tone: "error" });
  });

  it("is N/A for a Cluster that is deleting, with the reason", () => {
    expect(healthCell(rowOf("deleting").status)).toMatchObject({ mark: undefined, none: "deleting" });
  });

  it("says stale with each cause and when it began, and counts the MachinePools of unknown health", () => {
    const paused = healthCell(rowOf("paused").status);
    const pool = healthCell(rowOf("machine-pool-without-machines").status);

    expect(paused.stale).toEqual([
      { cause: "Paused", detail: undefined, since: { state: "written", text: "2025-12-31T23:59:45Z" } },
    ]);
    expect(pool.poolsUnknown).toBe(1);
    expect(healthCell(rowOf("machine-pools").status).poolsUnknown).toBe(0);
  });

  it("names each cause of stale, with its detail and when it began", () => {
    const since = { state: "accepted", text: "2025-12-31T23:40:00Z", instant: CAPTURE - 20 * 60 * 1000 } as const;
    const cell = healthCell({
      ...rowOf("healthy").status,
      freshness: [
        { cause: "Older generation", generation: 3, observedGeneration: 2, topologiesHeld: false },
        { cause: "Controller not available", provider: "infrastructure-docker", since },
        { cause: "Workload cluster unreachable", since },
      ],
    });

    expect(cell.stale).toEqual([
      { cause: "Older generation", detail: "generation 3, observed 2", since: undefined },
      {
        cause: "Controller not available",
        detail: "infrastructure-docker",
        since: { state: "written", text: "2025-12-31T23:40:00Z" },
        // The label that the link beside the cause opens, on this cause alone (SPEC-0016, P14).
        provider: "infrastructure-docker",
      },
      {
        cause: "Workload cluster unreachable",
        detail: undefined,
        since: { state: "written", text: "2025-12-31T23:40:00Z" },
      },
    ]);
  });

  it("says of CA not injected the whole sentence, with the Secret as written, and no time (SPEC-0015, P12)", () => {
    const cell = healthCell({
      ...rowOf("healthy").status,
      freshness: [{ cause: "CA not injected", secret: "extensions/test-extension-ca" }],
    });

    expect(cell.mark).toEqual({ word: "Healthy", tone: "ok" });
    expect(cell.stale).toEqual([
      {
        cause: "CA not injected",
        detail:
          "The controller runs no discovery until it can copy the CA from the Secret extensions/test-extension-ca",
        since: undefined,
      },
    ]);
  });

  it("names the provider and the reason of Controller not available, and the time of a read that is not followed (SPEC-0006, P20)", () => {
    const status = {
      ...rowOf("healthy").status,
      freshness: [
        {
          cause: "Controller not available",
          provider: "cluster-api",
          since: { state: "absent" },
          reason: "no replica runs",
        } as const,
      ],
    };

    expect(healthCell(status).stale).toEqual([
      {
        cause: "Controller not available",
        detail: "cluster-api: no replica runs",
        since: undefined,
        provider: "cluster-api",
      },
    ]);
    expect(healthCell(status, 5_000).stale).toEqual([
      {
        cause: "Controller not available",
        detail: "cluster-api: no replica runs",
        since: undefined,
        readOnce: 5_000,
        provider: "cluster-api",
      },
    ]);
    expect(
      rowCells({ ...rowOf("healthy"), status, controllersReadOnce: 5_000 }).health.stale.map((cause) => cause.readOnce),
    ).toEqual([5_000]);
  });

  it("sorts worst first: Unhealthy, Degraded, Unknown, Healthy, then no health (P28)", () => {
    const sorts = ["provisioning", "upgrading", "no-status", "healthy", "deleting"].map(
      (state) => healthCell(rowOf(state).status).sort,
    );

    expect(sorts).toEqual([0, 1, 2, 3, 4]);
  });
});

describe("the status (P11)", () => {
  it("is the first line of the message of Available when it has words of its own, without its bullet, which its tooltip keeps", () => {
    const cell = statusCell(rowOf("provisioning").conditions);

    expect(cell.text).toBe("RemoteConnectionProbe: Remote connection not established yet");
    expect(cell.lines).toHaveLength(4);
    expect(cell.lines[0]).toEqual({
      indentation: 0,
      text: "* RemoteConnectionProbe: Remote connection not established yet",
    });
  });

  it("never starts with the bullet of the parser, in any state of the fixtures", () => {
    const texts = STATES.map((state) => statusCell(rowOf(state).conditions).text);

    expect(texts.filter((text) => text.startsWith("* "))).toEqual([]);
    expect(texts).toContain("RemoteConnectionProbe: Remote connection not established yet");
  });

  it("is the subject of a first line with no words of its own and the first line under it that has some", () => {
    const cell = statusCell(rowOf("scaling-up").conditions);

    expect(cell.text).toBe(
      "WorkersAvailable: MachineDeployment freelens-capi-scaling-up-md-0-474jl: 1 available replicas, at least 2 required (spec.strategy.rollout.maxUnavailable is 0, spec.replicas is 2)",
    );
    expect(cell.lines).toHaveLength(2);
    expect(cell.lines[0]).toEqual({ indentation: 0, text: "* WorkersAvailable:" });
    expect(cell.lines[1].indentation).toBe(2);
    expect(cell.lines[1].text).toMatch(/^\* MachineDeployment freelens-capi-scaling-up-md-0-/);
    expect(statusCell(rowOf("upgrading").conditions).text).toBe(
      "ControlPlaneAvailable: 1 of 2 Machines has healthy control plane components, at least 1 required",
    );
    // A line of words that ends with a colon, as v1.15 writes this one, is not a subject alone.
    expect(statusCell(rowOf("machine-pool-states").conditions).text).toBe(
      "TopologyReconciled: Cluster is upgrading to v1.37.0:",
    );
  });

  it("skips the subjects with no words of their own under the first line, and keeps the subject alone when none has", () => {
    const message = (text: string) =>
      parseConditionMessage(text) as Extract<ReturnType<typeof parseConditionMessage>, { state: "read" }>;

    expect(headlineOf(message("* Deleting:\n  * MachineDeployment md-0:\n    * Machine m-1: draining"))).toBe(
      "Deleting: Machine m-1: draining",
    );
    expect(headlineOf(message("* Deleting:\n  * MachineDeployment md-0:"))).toBe("Deleting:");
    expect(headlineOf(message("* Deleting:"))).toBe("Deleting:");
    expect(headlineOf(message("  * Deleting: Machine m-1"))).toBe("Deleting: Machine m-1");
    expect(headlineOf(message(""))).toBeUndefined();
  });

  it("lists the lines of a message one after the other, each before those nested under it, as written after its spaces", () => {
    const message = parseConditionMessage(
      "* Machine m-1:\n  * NodeHealthy:\n    * Node.Ready: not ready\n* Machine m-2: draining\nand a line with no bullet",
    ) as Extract<ReturnType<typeof parseConditionMessage>, { state: "read" }>;

    expect(flatLinesOf(message.lines)).toEqual([
      { indentation: 0, text: "* Machine m-1:" },
      { indentation: 2, text: "* NodeHealthy:" },
      { indentation: 4, text: "* Node.Ready: not ready" },
      { indentation: 0, text: "* Machine m-2: draining" },
      { indentation: 0, text: "and a line with no bullet" },
    ]);
    expect(flatLinesOf([])).toEqual([]);
  });

  it("is the reason of Available when its message is empty, and N/A when the Cluster reports none", () => {
    expect(statusCell(rowOf("healthy").conditions)).toMatchObject({ text: "Available", reported: true });
    expect(statusCell(rowOf("no-status").conditions)).toMatchObject({ text: "N/A", reported: false });
  });

  it("reads the condition of the type given, Ready for a Machine (SPEC-0008, The list, Status): its headline or its reason, and N/A with none", () => {
    const conditionsOfMachine = (state: string, index: number) =>
      conditionsOf(ofKind<MachineObject>(fixtureSet(state), "Machine")[index], { now: CAPTURE });

    expect(statusCell(conditionsOfMachine("healthy", 0), "Ready")).toMatchObject({ text: "Ready", reported: true });
    expect(statusCell(conditionsOfMachine("deleting", 1), "Ready").text).toBe(
      "Deleting: Machine deletion in progress, stage: WaitingForPreTerminateHook",
    );
    // The default reads Available, which a Machine of healthy has, with its reason.
    expect(statusCell(conditionsOfMachine("healthy", 0)).text).toBe("Available");
    expect(statusCell(conditionsOfMachine("no-status", 0), "Ready")).toMatchObject({ text: "N/A", reported: false });
  });
});

describe("the search (P14)", () => {
  it("matches the words that the columns show: the health, stale, the activities, the version and the class", () => {
    const words = rowCells(rowOf("paused")).search;

    expect(words).toEqual(expect.arrayContaining(["Healthy", "stale", "Paused", "v1.37.0", "quick-start"]));
  });

  it("gives no word of a mark that shows the spinner", () => {
    const row = rowOf("healthy");
    const cells = rowCells({ ...row, pending: true });

    expect(cells.search).toEqual(["v1.37.0", "quick-start"]);
    expect(
      searchWords({ health: undefined, activity: undefined, version: cells.version, clusterClass: cells.clusterClass }),
    ).toEqual(["v1.37.0", "quick-start"]);
  });
});

// The cells of the Kamaji Clusters (SPEC-0028, P9 to P11), from the sets of SPEC-0028, written from them.
describe("the reason of TopologyReconciled, a word of the search of the page of the Clusters alone (SPEC-0012, P4)", () => {
  // The Cluster of topology-failed with that condition changed by a function of it.
  const changed = (change: (condition: { type: string; reason?: string }) => { type: string; reason?: string }[]) =>
    rowCells(
      rowOf("topology-failed", CAPTURE, (cluster) => {
        const copy = structuredClone(cluster) as unknown as {
          status: { conditions: { type: string; reason?: string }[] };
        };

        copy.status.conditions = copy.status.conditions.flatMap((condition) =>
          condition.type === "TopologyReconciled" ? change(condition) : [condition],
        );
        return copy as unknown as ClusterObject;
      }),
    );

  it("is as the Cluster writes it, whether its topology is reconciled or not", () => {
    expect(rowCells(rowOf("topology-failed")).topologyReason).toBe("ReconcileFailed");
    expect(rowCells(rowOf("healthy")).topologyReason).toBe("ReconcileSucceeded");
    expect(rowCells(rowOf("topology-states")).topologyReason).toBe("ClusterUpgrading");
    expect(changed((condition) => [{ ...condition, reason: "AReasonOfTheCase" }]).topologyReason).toBe(
      "AReasonOfTheCase",
    );
  });

  it("is none for a Cluster that does not write the condition, or that writes it with an empty reason", () => {
    expect(changed(() => []).topologyReason).toBeUndefined();
    expect(changed((condition) => [{ ...condition, reason: "" }]).topologyReason).toBeUndefined();
  });

  it("is not among the words of the row, which the overview searches too", () => {
    expect(rowCells(rowOf("topology-failed")).search).not.toContain("ReconcileFailed");
  });
});

describe("the counters of a control plane, in the unit of what it counts (SPEC-0028, P10)", () => {
  it.each([
    [
      "kamaji-healthy",
      "1/1",
      ["Desired: 1 replica", "Current: 1 replica", "Ready: 1 replica", "Available: 1 replica", "Up to date: 1 replica"],
    ],
    [
      "kamaji-scaling",
      "1/3",
      [
        "Desired: 3 replicas",
        "Current: 1 replica",
        "Ready: 1 replica",
        "Available: 1 replica",
        "Up to date: 1 replica",
      ],
    ],
    [
      "kamaji-sleeping",
      "0/0",
      [
        "Desired: 0 replicas",
        "Current: 0 replicas",
        "Ready: 0 replicas",
        "Available: 0 replicas",
        "Up to date: 0 replicas",
      ],
    ],
    [
      "kamaji-not-ready",
      "0/1",
      [
        "Desired: 1 replica",
        "Current: 0 replicas",
        "Ready: 0 replicas",
        "Available: 0 replicas",
        "Up to date: 0 replicas",
      ],
    ],
    [
      "kamaji-provisioning",
      "N/A/1",
      [
        "Desired: 1 replica",
        "Current: N/A, not written yet",
        "Ready: N/A, not written yet",
        "Available: N/A, not written yet",
        "Up to date: N/A, not written yet",
      ],
    ],
  ] as const)("%s: %s, every counter in replicas in the tooltip", (state, text, tooltip) => {
    const cell = rowCells(rowOf(state)).controlPlane;

    expect(cell).toMatchObject({ text, tooltip, pending: false });
  });

  it("are in replicas for a KamajiControlPlane that is not read, and the spinner while it loads", () => {
    expect(rowCells(rowOf("kamaji-healthy", CAPTURE, undefined, "refused")).controlPlane).toMatchObject({
      text: "1/1",
      pending: false,
      tooltip: expect.arrayContaining(["Desired: 1 replica"]),
    });
    expect(rowCells(rowOf("kamaji-healthy", CAPTURE, undefined, "loading")).controlPlane).toMatchObject({
      text: "1/1",
      pending: true,
      tooltip: [],
    });
  });

  it("are in Machines for a KubeadmControlPlane, read, loading or not read, with no spinner", () => {
    for (const read of ["read", "loading", "refused"] as const) {
      expect(rowCells(rowOf("healthy", CAPTURE, undefined, read)).controlPlane, read).toMatchObject({
        pending: false,
        tooltip: expect.arrayContaining(["Desired: 1 Machine"]),
      });
    }
  });

  it("are in Machines for the control plane Machines of a Cluster with no reference", () => {
    const row = rowOf("without-topology", CAPTURE, (cluster) => ({
      ...cluster,
      spec: { ...cluster.spec, controlPlaneRef: undefined },
      status: { ...cluster.status, controlPlane: { desiredReplicas: 1, availableReplicas: 1 } },
    }));

    expect(rowCells(row).controlPlane).toMatchObject({ text: "1/1", pending: false });
    expect(rowCells(row).controlPlane.tooltip).toContain("Desired: 1 Machine");
  });

  it("are in Machines for a control plane of a provider whose object has spec.machineTemplate, written by the case", () => {
    // The KamajiControlPlane of kamaji-healthy with `spec.machineTemplate`, which a control plane of Machines has.
    const row = rowOf("kamaji-healthy", CAPTURE, undefined, "read", (object) =>
      object.kind === "KamajiControlPlane" ? { ...object, spec: { ...object.spec, machineTemplate: {} } } : object,
    );

    expect(rowCells(row).controlPlane.tooltip).toContain("Desired: 1 Machine");
  });

  it("read spec.machineTemplate for its presence alone, as an object, and nothing under it (SPEC-0028, P10)", () => {
    // A template whose every field throws when it is read: its presence is enough, and nothing under it is read.
    const unreadable = new Proxy(
      {},
      {
        get: () => {
          throw new Error("a field under spec.machineTemplate was read");
        },
        has: () => {
          throw new Error("a field under spec.machineTemplate was asked for");
        },
        ownKeys: () => {
          throw new Error("the fields under spec.machineTemplate were listed");
        },
        getOwnPropertyDescriptor: () => {
          throw new Error("a field under spec.machineTemplate was described");
        },
      },
    );
    const controlPlane = (machineTemplate: unknown) => ({
      apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
      kind: "KamajiControlPlane",
      metadata: { name: "freelens-capi-kamaji-healthy", namespace: "freelens-capi-kamaji-healthy" },
      spec: machineTemplate === undefined ? {} : { machineTemplate },
    });

    expect(hasMachineTemplate(controlPlane(unreadable))).toBe(true);
    expect(hasMachineTemplate(controlPlane({}))).toBe(true);
    for (const value of [undefined, null, [], "template", 1]) {
      expect(hasMachineTemplate(controlPlane(value)), String(value)).toBe(false);
    }
  });

  it("count a version in the same unit: replicas for a control plane of another kind, as the case writes its versions", () => {
    // The Cluster of kamaji-healthy with the versions of its control plane copied, which no Kamaji Cluster holds.
    const row = rowOf("kamaji-healthy", CAPTURE, (cluster) =>
      withStatus(cluster, {
        controlPlane: {
          ...((cluster.status as Record<string, unknown> | undefined)?.controlPlane as object),
          versions: [{ version: "v1.36.4", replicas: 1 }],
        },
      }),
    );

    expect(rowCells(row).version.tooltip).toContain("Control plane: v1.36.4: 1 replica");
  });
});

describe("the version of a Cluster whose control plane reports it (SPEC-0028, P11)", () => {
  it.each([
    "kamaji-healthy",
    "kamaji-scaling",
    "kamaji-upgrading",
    "kamaji-version-refused",
    "kamaji-sleeping",
    "kamaji-not-ready",
    "kamaji-paused",
    "kamaji-deleting",
  ])("%s: v1.36.4, from the status.version of its control plane, which the tooltip names, deprecated", (state) => {
    const cell = rowCells(rowOf(state)).version;

    expect(cell).toMatchObject({ text: "v1.36.4", first: "v1.36.4", pending: false });
    expect(cell.tooltip).toContain(
      "Control plane: v1.36.4, as the control plane reports it in status.version, a field that the contract deprecates",
    );
    expect(cell.text).not.toMatch(/deprecated/);
  });

  it("is N/A, not written yet, for the empty status.version of kamaji-provisioning", () => {
    const cell = rowCells(rowOf("kamaji-provisioning")).version;

    expect(cell).toMatchObject({ text: "N/A", first: undefined, pending: false });
    expect(cell.tooltip).toContain("Control plane: N/A, not written yet");
  });

  it("is the status.versions of the control plane when the case writes them, oldest first", () => {
    // The KamajiControlPlane of kamaji-healthy with the versions of the contract, which the provider does not write.
    const row = rowOf("kamaji-healthy", CAPTURE, undefined, "read", (object) =>
      object.kind === "KamajiControlPlane"
        ? {
            ...object,
            status: {
              ...object.status,
              versions: [
                { version: "v1.37.0", replicas: 1 },
                { version: "v1.36.4", replicas: 2 },
              ],
            },
          }
        : object,
    );

    expect(rowCells(row).version).toMatchObject({ text: "v1.36.4, v1.37.0", first: "v1.36.4" });
    expect(rowCells(row).version.tooltip).toContain(
      "Control plane: v1.36.4: 2 replicas, v1.37.0: 1 replica, as the control plane reports them in status.versions",
    );
  });

  it("is the versions of the Cluster before those of its control plane, and the version of its topology before all, with no spinner", () => {
    const copied = rowOf("kamaji-healthy", CAPTURE, (cluster) =>
      withStatus(cluster, { controlPlane: { versions: [{ version: "v1.35.0" }] } }),
    );
    const topology = rowOf(
      "kamaji-healthy",
      CAPTURE,
      // The Cluster of kamaji-healthy with a managed topology, which no Kamaji Cluster has, its class named by the case.
      (cluster) => ({
        ...cluster,
        spec: { ...cluster.spec, topology: { classRef: { name: "kamaji" }, version: "v1.34.0" } },
      }),
      "loading",
    );

    // The same Cluster with its KamajiControlPlane read, which reports `v1.36.4`.
    const topologyRead = rowOf("kamaji-healthy", CAPTURE, (cluster) => ({
      ...cluster,
      spec: { ...cluster.spec, topology: { classRef: { name: "kamaji" }, version: "v1.34.0" } },
    }));

    expect(rowCells(copied).version).toMatchObject({ text: "v1.35.0", pending: false });
    expect(rowCells(topology).version).toMatchObject({ text: "v1.34.0", pending: false });
    expect(rowCells(topologyRead).version).toMatchObject({ text: "v1.34.0", first: "v1.34.0", pending: false });
    expect(
      rowCells(
        rowOf(
          "kamaji-healthy",
          CAPTURE,
          (cluster) => withStatus(cluster, { controlPlane: { versions: [{ version: "v1.35.0" }] } }),
          "loading",
        ),
      ).version,
    ).toMatchObject({ text: "v1.35.0", pending: false });
  });

  it("is the spinner while the object of the control plane loads and nothing else gives one, and N/A when it is not read", () => {
    expect(rowCells(rowOf("kamaji-healthy", CAPTURE, undefined, "loading")).version).toMatchObject({ pending: true });

    const refused = rowCells(rowOf("kamaji-healthy", CAPTURE, undefined, "refused")).version;

    expect(refused).toMatchObject({ text: "N/A", pending: false });
    expect(refused.tooltip).toContain("Control plane: N/A, the control plane was not read");
  });

  it("sorts on the version shown", () => {
    const ranks = versionRanks(
      ["kamaji-healthy", "kamaji-provisioning", "healthy"].map((state) => rowCells(rowOf(state)).version.first),
    );

    expect([ranks.get("v1.36.4"), ranks.get("v1.37.0")]).toEqual([0, 1]);
  });
});

describe("the activity of a control plane that writes none of the conditions of its activities (SPEC-0028, P9)", () => {
  const WORDS =
    "has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.";

  it("says why next to Unknown in the tooltip of the cell of the Cluster, naming its control plane", () => {
    const marks = rowCells(rowOf("kamaji-healthy")).activity.marks;

    expect(marks).toEqual([
      {
        word: "Unknown",
        tone: "vague",
        why: `Its control plane, KamajiControlPlane freelens-capi-kamaji-healthy, ${WORDS}`,
      },
    ]);
  });

  it("says why on the control plane itself, and nothing for any other Unknown", () => {
    // The row of the control plane, as the tree draws it from the result of the KamajiControlPlane in the parts of its
    // Cluster, says it of itself, next to an activity that holds too; the row of its Cluster names it.
    const controlPlaneOf = (state: string) => {
      const part = rowOf(state).controlPlane;

      if (part === undefined || typeof part === "string") throw new Error(`No control plane read in ${state}`);
      expect(part.object.kind).toBe("KamajiControlPlane");
      return activityCell(part.status).marks;
    };

    expect(controlPlaneOf("kamaji-healthy")).toEqual([
      { word: "Unknown", tone: "vague", why: `This control plane ${WORDS}` },
    ]);
    expect(controlPlaneOf("kamaji-provisioning").find((mark) => mark.word === "Unknown")?.why).toBe(
      `This control plane ${WORDS}`,
    );

    const row = rowOf("kamaji-provisioning");

    expect(rowCells(row).activity.marks.find((mark) => mark.word === "Unknown")?.why).toBe(
      `Its control plane, KamajiControlPlane freelens-capi-kamaji-provisioning, ${WORDS}`,
    );
    expect(rowCells(rowOf("no-status")).activity.marks.every((mark) => mark.why === undefined)).toBe(true);
    expect(rowCells(rowOf("kamaji-deleting")).activity.marks).toEqual([expect.objectContaining({ word: "Deleting" })]);
  });
});

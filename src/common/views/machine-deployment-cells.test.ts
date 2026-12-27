import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, READ_NO_DEPLOYMENT, source } from "../../../test/provider-sources";
import { withCondition, withSpec, withStatus } from "../../../test/status-objects";
import { versionRanks } from "./cluster-cells";
import { indexContext, machineDeploymentRowOf, StatusMemo } from "./context";
import { rowCells } from "./machine-deployment-cells";
import { NO_READS, reduceReads } from "./read-state";
import { MACHINE_DEPLOYMENT_WORDS } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../status/index";
import type { ContextIndex, MachineDeploymentRow } from "./context";
import type { MachineDeploymentRowCells } from "./machine-deployment-cells";
import type { ProvidersObjects } from "./providers";
import type { ReadEvent } from "./read-state";

// The cases of SPEC-0009, "Tests", "Unit", `machine-deployment-cells.test.ts`: the cells of the list of the
// MachineDeployments (P2, P3, P6, P8, "The lists") from every MachineDeployment of the fixtures of SPEC-0002, those of
// P14 among them, with what the status model gives each, and from objects that a case changes for what no set holds.
// The cells that every kind with replicas shares have the rest of their cases in `replica-cells.test.ts`, and the
// filter by Cluster (P5) its own in `cluster-filter.test.ts`.

const KINDS = ["Cluster", "Machine", "MachineSet", "MachineDeployment", "MachineHealthCheck"];

interface IndexOptions {
  // The kinds whose load has not ended.
  readonly pending?: readonly string[];
  // The kinds refused in every namespace of their load, held back (SPEC-0004, P25).
  readonly held?: readonly string[];
  readonly providers?: ProvidersObjects;
  readonly change?: (object: KubeObject) => KubeObject;
}

// The index of the context of the MachineDeployments of fixture sets, as their page gives it: the Clusters, the
// Machines, the MachineSets, the MachineDeployments and the health checks read in the namespaces of the objects, the
// other kinds not served.
function indexOf(states: readonly string[], options: IndexOptions = {}): ContextIndex {
  const objects = states.flatMap((state) => fixtureSet(state)).map(options.change ?? ((object) => object));
  const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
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

  const read = (kind: string) => ({ key: kind, items: objects.filter((object) => object.kind === kind) as never[] });

  return indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: read("Cluster"),
    machines: read("Machine"),
    machineSets: read("MachineSet"),
    machineDeployments: read("MachineDeployment"),
    machinePools: { key: undefined, items: [] },
    healthChecks: read("MachineHealthCheck"),
    clusterClasses: { key: undefined, items: [] },
    providers: options.providers ?? READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
}

function rowsOf(states: readonly string[], options: IndexOptions = {}): MachineDeploymentRow[] {
  const index = indexOf(states, options);

  return index.objects.machineDeployments.items.map((deployment) =>
    machineDeploymentRowOf(index, deployment, CAPTURE, new StatusMemo()),
  );
}

const nameOf = (row: MachineDeploymentRow) => row.deployment.metadata.name ?? "";

// The one MachineDeployment of a set, or the one whose name ends so.
function rowOf(state: string, options: IndexOptions = {}, end = ""): MachineDeploymentRow {
  const found = rowsOf([state], options).filter((row) => nameOf(row).endsWith(end));

  if (found.length !== 1) throw new Error(`${found.length} MachineDeployments in ${state}`);
  return found[0];
}

function cellsOf(state: string, options: IndexOptions = {}, end = ""): MachineDeploymentRowCells {
  return rowCells(rowOf(state, options, end));
}

// A change of the objects of a kind of a set, or of the one of a name.
function changing(
  kind: string,
  change: (object: KubeObjectData) => KubeObjectData,
  name?: string,
): (object: KubeObject) => KubeObject {
  return (object) =>
    object.kind === kind && (name === undefined || object.metadata.name === name)
      ? (change(object as unknown as KubeObjectData) as unknown as KubeObject)
      : object;
}

// The words of a cell of state: each mark with its state.
const wordsOf = (marks: MachineDeploymentRowCells["activity"]["marks"]) =>
  marks.map((mark) => (mark.state === undefined ? mark.word : `${mark.word} ${mark.state}`)).join(", ");

const SET = "set by the topology of its Cluster";
const short = (available: number, required: number) =>
  `${available} available replicas, at least ${required} required (spec.strategy.rollout.maxUnavailable is 0, spec.replicas is ${required})`;

// The cells of every MachineDeployment of the fixtures, written by hand: the counters, the version and who sets the
// replicas from the files of its set, the health, stale and the activities from the marks that SPEC-0003 gives it ("The
// fixtures of SPEC-0002 give these results") and that the session of the tree expects, and the text of its Available.
type ExpectedRow = readonly [
  state: string,
  name: string,
  replicas: string,
  upToDate: string,
  version: string,
  setBy: string | undefined,
  health: string,
  activities: string,
  status: string,
];

const EXPECTED: readonly ExpectedRow[] = [
  ["bootstrap-content", "md-0", "0/1", "1/1", "v1.37.0", undefined, "Unhealthy", "Provisioning", short(0, 1)],
  ["deleting", "md-0-8dcql", "0/2", "1/2", "v1.37.0", SET, "N/A", "Deleting", "Deletion in progress"],
  ["healthy", "md-0-m9x7h", "2/2", "2/2", "v1.37.0", SET, "Healthy", "Idle", "Available"],
  ["kamaji-healthy", "md-0", "1/1", "1/1", "v1.36.4", undefined, "Healthy", "Idle", "Available"],
  ["kamaji-not-ready", "md-0", "0/1", "1/1", "v1.36.4", undefined, "Unhealthy stale", "Provisioning", short(0, 1)],
  ["kamaji-paused", "md-0", "1/1", "1/1", "v1.36.4", undefined, "Healthy stale", "Paused", "Available"],
  ["kamaji-scaling", "md-0", "1/1", "1/1", "v1.36.4", undefined, "Healthy", "Idle", "Available"],
  ["kamaji-sleeping", "md-0", "0/1", "1/1", "v1.36.4", undefined, "Unhealthy stale", "Provisioning", short(0, 1)],
  ["kamaji-upgrading", "md-0", "1/1", "1/1", "v1.36.4", undefined, "Healthy", "Idle", "Available"],
  ["kamaji-version-refused", "md-0", "1/1", "1/1", "v1.36.4", undefined, "Healthy", "Idle", "Available"],
  [
    "machine-states",
    "md-0-h6t4w",
    "1/2",
    "2/2",
    "v1.37.0",
    SET,
    "Unhealthy",
    "Provisioning, Rolling out, Scaling down",
    short(1, 2),
  ],
  ["machine-without-node", "md-0-glbqj", "1/1", "1/1", "v1.37.0", SET, "Healthy", "Idle", "Available"],
  ["no-status", "md-0", "N/A/2", "N/A/2", "v1.37.0", undefined, "Unknown", "Unknown", "N/A"],
  ["paused", "md-0-vzf8f", "1/1", "1/1", "v1.37.0", SET, "Healthy stale", "Paused", "Available"],
  ["provisioning", "md-0-5cs96", "0/1", "1/1", "v1.37.0", SET, "Unhealthy", "Provisioning", short(0, 1)],
  [
    "remediation",
    "md-0-qrjs5",
    "0/2",
    "2/2",
    "v1.37.0",
    SET,
    "Unhealthy",
    "Provisioning, Remediating, Replacing",
    short(0, 2),
  ],
  [
    "rolling-out",
    "md-0-t96dp",
    "2/2",
    "1/2",
    "v1.37.0",
    SET,
    "Degraded",
    "Provisioning, Rolling out, Scaling down",
    "Available",
  ],
  ["rollout-states", "on-delete", "2/2", "0/2", "v1.37.0", undefined, "Healthy", "Idle", "Available"],
  ["rollout-states", "paused", "1/1", "0/1", "v1.37.0", undefined, "Healthy", "Rollout paused", "Available"],
  ["rollout-states", "percentages", "2/2", "2/2", "v1.37.0", undefined, "Healthy", "Idle", "Available"],
  ["scaling-down", "md-0-97cl7", "1/1", "2/1", "v1.37.0", SET, "Degraded", "Scaling down", "Available"],
  ["scaling-up", "md-0-474jl", "1/2", "2/2", "v1.37.0", SET, "Unhealthy", "Provisioning", short(1, 2)],
  [
    "scaling-up-held",
    "md-0-fn7vm",
    "1/2",
    "1/2",
    "v1.36.4",
    "not set by the topology",
    "Unhealthy",
    "Scaling up",
    short(1, 2),
  ],
  ["topology-deferred", "md-0-t5lqx", "1/1", "1/1", "v1.37.0", SET, "Healthy", "Idle", "Available"],
  ["topology-deferred", "md-1-h4dxw", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-deferred", "md-2-r9gpz", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-failed", "md-0-8f9bq", "1/1", "1/1", "v1.37.0", SET, "Healthy", "Idle", "Available"],
  ["topology-hook-blocked", "md-0-5z68p", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-pending", "md-0-j8xwd", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-pending", "md-1-q2lpv", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-pending", "md-2-v5nqr", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-pending", "md-3-d9krs", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-pending", "md-4-t4zdj", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["topology-shared-class", "md-0-p7cvg", "1/1", "1/1", "v1.37.0", SET, "Healthy", "Idle", "Available"],
  [
    "topology-states",
    "md-0-rz8kw",
    "1/1",
    "1/1",
    "wanted v1.36.4, reported v1.35.2, v1.36.4",
    SET,
    "Degraded",
    "Provisioning, Rolling out, Scaling down",
    "Available",
  ],
  ["topology-states", "md-1-jd5hr", "1/1", "1/1", "v1.35.2", SET, "Healthy", "Idle", "Available"],
  ["upgrading", "md-0-82krw", "1/1", "1/1", "v1.36.4", SET, "Healthy", "Idle", "Available"],
  ["without-topology", "md-0", "2/2", "2/2", "v1.37.0", undefined, "Healthy", "Idle", "Available"],
];

describe("the cells of every MachineDeployment of the fixtures (The lists)", () => {
  it("are written for each of them, and for no other", () => {
    const names = STATES.flatMap((state) => rowsOf([state]).map((row) => [state, nameOf(row)] as const));

    expect(names.map(([state]) => state)).toEqual(EXPECTED.map(([state]) => state));
    for (const [index, [, name]] of names.entries()) expect(name.endsWith(`-${EXPECTED[index][1]}`)).toBe(true);
  });

  it.each(EXPECTED)(
    "are those of its file and of the model for the one of %s that ends with %s",
    (state, end, replicas, upToDate, version, setBy, health, activities, status) => {
      const row = rowOf(state, {}, end);
      const cells = rowCells(row);
      const { mark, stale } = cells.health;

      expect(cells.replicas.text).toBe(replicas);
      expect(cells.upToDate.text).toBe(upToDate);
      expect(cells.version.text).toBe(version);
      expect(cells.replicas.setBy.text).toBe(setBy);
      expect(`${mark?.word ?? "N/A"}${stale.length > 0 ? " stale" : ""}`).toBe(health);
      expect(wordsOf(cells.activity.marks)).toBe(activities);
      expect(cells.status.text).toBe(status);
      expect(cells.cluster).toMatchObject({
        text: (row.deployment.spec as { clusterName?: string }).clusterName,
        link: true,
        tooltip: undefined,
      });
      expect(cells.pending).toBe(false);
    },
  );

  it("never show the phase, which reads ScalingDown during a rollout with a surge (SPEC-0004, P10; fact 6)", () => {
    const row = rowOf("rolling-out");

    expect((row.deployment.status as { phase?: string }).phase).toBe("ScalingDown");
    expect(JSON.stringify(rowCells(row))).not.toContain("ScalingDown");
  });

  it("leave no text empty: each holds a value or N/A", () => {
    for (const cells of rowsOf(STATES).map(rowCells)) {
      const texts = [cells.cluster.text, cells.replicas.text, cells.upToDate.text, cells.version.text];

      for (const text of [...texts, cells.status.text, wordsOf(cells.activity.marks)]) expect(text).not.toBe("");
    }
  });
});

describe("the Replicas (The lists, Replicas; P8)", () => {
  it("are the available of the desired, with every counter in Machines and who sets the desired in the tooltip", () => {
    const { replicas } = cellsOf("rolling-out");

    expect(replicas.counters).toEqual([
      { label: "Desired", value: "2 Machines" },
      { label: "Current", value: "3 Machines" },
      { label: "Ready", value: "2 Machines" },
      { label: "Available", value: "2 Machines" },
      { label: "Up to date", value: "1 Machine" },
    ]);
    expect(replicas.setBy).toMatchObject({ answers: [{ text: SET, target: "cluster" }], bounds: undefined });
  });

  it("say N/A, not written yet, for a counter that is not written, and the bounds of an autoscaler", () => {
    expect(cellsOf("no-status").replicas.counters).toEqual([
      { label: "Desired", value: "2 Machines" },
      { label: "Current", value: "N/A, not written yet" },
      { label: "Ready", value: "N/A, not written yet" },
      { label: "Available", value: "N/A, not written yet" },
      { label: "Up to date", value: "N/A, not written yet" },
    ]);
    expect(cellsOf("rollout-states", {}, "-percentages").replicas.setBy.bounds?.text).toBe("Autoscaler bounds: 1 to 5");
  });

  it("say Not read. with why when the view did not read the Cluster, and wait for it while it loads", () => {
    const held = cellsOf("healthy", { held: ["Cluster"] });

    expect(held.replicas.setBy).toMatchObject({ text: "Not read.", pending: false });
    expect(held.cluster).toMatchObject({ text: "freelens-capi-healthy", link: false });
    expect(held.cluster.tooltip).toBe(held.replicas.setBy.tooltip[0]);
    expect(cellsOf("healthy", { pending: ["Cluster"] }).replicas.setBy).toMatchObject({
      text: undefined,
      pending: true,
    });
  });
});

describe("the tooltip of the column Up to date (P2)", () => {
  const CURRENT = "freelens-capi-rolling-out-md-0-t96dp-k525t";
  const HELD = [
    "Scaling up from 1 to 2 replicas is blocked because:",
    '* KubeadmControlPlane freelens-capi-rolling-out/freelens-capi-rolling-out-kcp is upgrading ("ControlPlaneIsStable" preflight check failed)',
  ];
  const ROLLING = {
    head: "Rolling out",
    lines: [
      { indentation: 0, text: "Rolling out 2 not up-to-date replicas" },
      { indentation: 0, text: "* MachineDeployment spec.rolloutAfter expired" },
    ],
  };
  // `rolling-out` with a Scaling up on its current MachineSet, in the form of the message of `scaling-up-held`: no set
  // of the fixtures holds a rollout together with a Scaling up of the current MachineSet.
  const scalingUp = (message: string, name = CURRENT) =>
    changing(
      "MachineSet",
      (set) => withCondition(set, "ScalingUp", { status: "True", reason: "ScalingUp", message }),
      name,
    );

  it("shows the activity Rolling out with its whole message, and nothing of a current MachineSet at rest", () => {
    expect(cellsOf("rolling-out").upToDate).toEqual({ text: "1/2", sort: [1, 2], tooltip: [ROLLING] });
    expect(cellsOf("machine-states").upToDate.tooltip).toEqual([
      {
        head: "Rolling out",
        lines: [
          { indentation: 0, text: "Rolling out 1 not up-to-date replicas" },
          { indentation: 0, text: "* Node.status.nodeInfo.kubeletVersion v1.36.4, v1.37.0 required" },
        ],
      },
    ]);
  });

  it("shows under Rolling out the message of the Scaling up of the current MachineSet, under Current MachineSet", () => {
    const { tooltip } = cellsOf("rolling-out", { change: scalingUp(HELD.join("\n")) }).upToDate;

    expect(tooltip).toEqual([
      ROLLING,
      { head: "Current MachineSet", lines: HELD.map((text) => ({ indentation: 0, text })) },
    ]);
  });

  it("shows no Current MachineSet for a Scaling up of an old one, for one with no message, and with no MachineSet read", () => {
    const old = scalingUp(HELD.join("\n"), "freelens-capi-rolling-out-md-0-t96dp-xkg62");

    for (const options of [{ change: old }, { change: scalingUp("") }, { held: ["MachineSet"] }]) {
      expect(cellsOf("rolling-out", options).upToDate.tooltip).toEqual([ROLLING]);
    }
  });

  it("shows the word Rolling out alone when its condition carries no message", () => {
    const silent = changing("MachineDeployment", (deployment) =>
      withCondition(deployment, "RollingOut", { message: "" }),
    );

    expect(cellsOf("rolling-out", { change: silent }).upToDate.tooltip).toEqual([{ head: "Rolling out", lines: [] }]);
  });

  it("shows Rollout paused with the lines of its message after the first, and never the line that a rollout runs", () => {
    const { tooltip } = cellsOf("rollout-states", {}, "-paused").upToDate;

    expect(tooltip).toEqual([
      { head: "Rollout paused", lines: [{ indentation: 0, text: "* MachineDeployment spec.rolloutAfter expired" }] },
    ]);
    expect(JSON.stringify(tooltip)).not.toContain("Rolling out");
  });

  it("shows under OnDelete the note of the model alone, and never the message of RollingOut read from the object", () => {
    const row = rowOf("rollout-states", {}, "-on-delete");
    const { tooltip } = rowCells(row).upToDate;
    const { conditions = [] } = row.deployment.status as { conditions?: { type: string; status: string }[] };

    expect(conditions.find((condition) => condition.type === "RollingOut")?.status).toBe("True");
    expect(tooltip).toEqual([
      {
        head: undefined,
        lines: [{ indentation: 0, text: "Its Machines differ from its spec while nothing rolls them out." }],
      },
    ]);
  });

  it("is empty when the model returns none of the three, with every Machine up to date or not", () => {
    expect(cellsOf("healthy").upToDate).toEqual({ text: "2/2", sort: [2, 2], tooltip: [] });
    expect(cellsOf("scaling-up-held").upToDate).toEqual({ text: "1/2", sort: [1, 2], tooltip: [] });
  });

  it("says which counter is not written yet, with N/A in its place in the cell", () => {
    const last = Number.POSITIVE_INFINITY;
    const unset = changing("MachineDeployment", (deployment) => withSpec(deployment, { replicas: undefined }));
    const line = (text: string) => ({ indentation: 0, text });

    expect(cellsOf("no-status").upToDate).toEqual({
      text: "N/A/2",
      sort: [last, 2],
      tooltip: [{ head: undefined, lines: [line("Up to date: N/A, not written yet")] }],
    });
    expect(cellsOf("no-status", { change: unset }).upToDate).toEqual({
      text: "N/A",
      sort: [last, last],
      tooltip: [
        {
          head: undefined,
          lines: [line("Up to date: N/A, not written yet"), line("Desired: N/A, not written yet")],
        },
      ],
    });
    // The counter that is not written comes before what the model says.
    expect(
      cellsOf("rolling-out", {
        change: changing("MachineDeployment", (deployment) => withStatus(deployment, { upToDateReplicas: undefined })),
      }).upToDate,
    ).toMatchObject({
      text: "N/A/2",
      tooltip: [{ lines: [line("Up to date: N/A, not written yet")] }, { head: "Rolling out" }],
    });
  });

  it("says nothing of the model while an input of the row loads, and keeps the counters", () => {
    for (const kind of ["Cluster", "Machine", "MachineSet", "MachineHealthCheck"]) {
      const cells = cellsOf("rolling-out", { pending: [kind] });

      expect(cells.pending).toBe(true);
      expect(cells.upToDate).toEqual({ text: "1/2", sort: [1, 2], tooltip: [] });
    }
    expect(cellsOf("no-status", { pending: ["Machine"] }).upToDate.tooltip).toHaveLength(1);
  });
});

describe("the Condition (The lists, Condition)", () => {
  it("is N/A for a deleting object, with the first line of the message of its Deleting", () => {
    const longer = changing("MachineDeployment", (deployment) =>
      withCondition(deployment, "Deleting", { message: "Deleting 2 Machines\n* Machine a: draining" }),
    );

    expect(cellsOf("deleting").health).toMatchObject({
      mark: undefined,
      none: "deleting",
      lines: ["Deleting 1 Machine"],
    });
    expect(cellsOf("deleting", { change: longer }).health.lines).toEqual(["Deleting 2 Machines"]);
  });

  it("says that the MachineDeployment is deleting when its Deleting has no message yet, or is not written", () => {
    const silent = changing("MachineDeployment", (deployment) =>
      withCondition(deployment, "Deleting", { message: "" }),
    );
    const bare = changing("MachineDeployment", (deployment) => withStatus(deployment, { conditions: undefined }));

    for (const change of [silent, bare]) {
      expect(cellsOf("deleting", { change }).health).toMatchObject({
        mark: undefined,
        none: "deleting",
        lines: ["No health: the MachineDeployment is deleting"],
      });
    }
  });

  it("has no line for an object with a health, and the marks of freshness beside it", () => {
    const providers = providersOf(
      source("deployments", [providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False")], {
        notFollowed: true,
        readAt: CAPTURE,
      }),
    );

    expect(cellsOf("healthy").health).toMatchObject({ mark: { word: "Healthy", tone: "ok" }, lines: [], stale: [] });
    expect(cellsOf("paused").health).toMatchObject({ lines: [], stale: [{ cause: "Paused" }] });
    expect(cellsOf("healthy", { providers }).health.stale).toMatchObject([
      // With the provider that the link beside the cause opens (SPEC-0016, P14).
      { cause: "Controller not available", readOnce: CAPTURE, provider: "cluster-api" },
    ]);
  });
});

describe("the Status (The lists, Status)", () => {
  it("is the summary of Available with its whole message in the tooltip, and N/A while it is not written", () => {
    expect(cellsOf("provisioning").status).toEqual({
      text: short(0, 1),
      lines: [{ indentation: 0, text: short(0, 1) }],
      reported: true,
    });
    expect(cellsOf("no-status").status).toEqual({ text: "N/A", lines: [], reported: false });
  });
});

describe("the sort orders (P6; SPEC-0004, P28)", () => {
  const compare = (one: string | number, other: string | number) => (one === other ? 0 : one < other ? -1 : 1);
  const pairs = (one: readonly (string | number)[], other: readonly (string | number)[]) =>
    one.map((value, index) => compare(value, other[index])).find((order) => order !== 0) ?? 0;
  // The states of these rows, sorted by a key of their cells.
  const sorted = (states: readonly string[], key: (cells: MachineDeploymentRowCells) => readonly (string | number)[]) =>
    [...states].sort((one, other) => pairs(key(cellsOf(one)), key(cellsOf(other))));

  it("sorts by the Cluster, then by the name, which is the default", () => {
    const rows = rowsOf(["rollout-states", "healthy"]).map((row) => ({ name: nameOf(row), cells: rowCells(row) }));

    expect(
      [...rows]
        .reverse()
        .sort((one, other) => pairs(one.cells.cluster.sort, other.cells.cluster.sort))
        .map(({ name }) => name),
    ).toEqual([
      "freelens-capi-healthy-md-0-m9x7h",
      "freelens-capi-rollout-states-on-delete",
      "freelens-capi-rollout-states-paused",
      "freelens-capi-rollout-states-percentages",
    ]);
  });

  it("sorts the Replicas by the available and Up to date by the up-to-date, then by the desired, the unwritten last", () => {
    // 2/2, 1/2, 0/2, 1/1, N/A/2 available, and 2/2, 1/2, 1/2, 2/1, N/A/2 up to date.
    const states = ["no-status", "healthy", "scaling-up-held", "deleting", "scaling-down"];

    expect(sorted(states, (cells) => cells.replicas.sort)).toEqual([
      "deleting",
      "scaling-down",
      "scaling-up-held",
      "healthy",
      "no-status",
    ]);
    expect(sorted(states, (cells) => cells.upToDate.sort)).toEqual([
      "scaling-up-held",
      "deleting",
      "scaling-down",
      "healthy",
      "no-status",
    ]);
  });

  it("sorts the Version by the version wanted, as versions sort, one that the parser does not know last", () => {
    const wanted = ["v1.37.0", "not-a-version", "v1.9.0", "v1.36.4"].map(
      (version) =>
        cellsOf("healthy", {
          change: changing("MachineDeployment", (deployment) =>
            withSpec(deployment, { template: { spec: { version } } }),
          ),
        }).version.wanted ?? "",
    );
    const ranks = versionRanks(wanted);

    expect([...wanted].sort((one, other) => (ranks.get(one) ?? 0) - (ranks.get(other) ?? 0))).toEqual([
      "v1.9.0",
      "v1.36.4",
      "v1.37.0",
      "not-a-version",
    ]);
  });

  it("sorts the Activity, the Condition and the Status by the orders of the lists of the Clusters and of the Machines", () => {
    expect(
      sorted(["healthy", "no-status", "scaling-up-held", "rolling-out", "paused", "deleting"], (cells) => [
        cells.activity.sort,
      ]),
    ).toEqual(["deleting", "paused", "rolling-out", "scaling-up-held", "no-status", "healthy"]);
    expect(
      sorted(["deleting", "healthy", "no-status", "rolling-out", "provisioning"], (cells) => [cells.health.sort]),
    ).toEqual(["provisioning", "rolling-out", "no-status", "healthy", "deleting"]);
    expect(sorted(["no-status", "healthy", "scaling-up"], (cells) => [cells.status.text])).toEqual([
      "scaling-up",
      "healthy",
      "no-status",
    ]);
  });
});

describe("the search (P6)", () => {
  it("holds the Cluster, the versions, the health, each activity and the Status, and not who sets the replicas", () => {
    expect(cellsOf("rolling-out").search).toEqual([
      "freelens-capi-rolling-out",
      "v1.37.0",
      "v1.37.0",
      "Degraded",
      "Provisioning",
      "Rolling out",
      "Scaling down",
      "Available",
    ]);
    // The word stale of the marks of freshness, and no word for what the row has none of.
    expect(cellsOf("paused").search).toEqual([
      "freelens-capi-paused",
      "v1.37.0",
      "v1.37.0",
      "Healthy",
      "stale",
      "Paused",
      "Available",
    ]);
    expect(cellsOf("no-status").search).toEqual(["freelens-capi-no-status", "v1.37.0", "Unknown", "Unknown"]);
  });

  it("holds each version reported, and the state of an activity that is blocked", () => {
    const upgraded = changing("MachineDeployment", (deployment) =>
      withStatus(deployment, {
        versions: [
          { version: "v1.36.4", replicas: 1 },
          { version: "v1.37.0", replicas: 1 },
        ],
      }),
    );
    // An activity is blocked while the object is paused (SPEC-0003, P33), here by the pause of its Cluster.
    const paused = changing("Cluster", (cluster) => withSpec(cluster, { paused: true }));

    expect(cellsOf("healthy", { change: upgraded }).search).toEqual([
      "freelens-capi-healthy",
      "v1.37.0",
      "v1.36.4",
      "v1.37.0",
      "Healthy",
      "Idle",
      "Available",
    ]);

    const cells = cellsOf("rolling-out", { change: paused });

    expect(wordsOf(cells.activity.marks)).toContain("Rolling out Blocked");
    expect(cells.search).toContain("Blocked");
    expect(cellsOf("rolling-out").search).not.toContain("Blocked");
  });

  it("holds paused by spec.paused while spec.paused is true, whatever the model says, and never while it is not", () => {
    const paused = (value: boolean | undefined) => ({
      change: changing("MachineDeployment", (deployment) => withSpec(deployment, { paused: value })),
    });
    // Its rollouts are paused with no change pending: the model reads it Idle and Healthy, and only the words say it.
    const idle = cellsOf("healthy", paused(true));

    expect(wordsOf(idle.activity.marks)).toBe("Idle");
    expect(idle.health.mark?.word).toBe("Healthy");
    expect(idle.search).toContain("paused by spec.paused");
    expect(cellsOf("rollout-states", {}, "-paused").search).toContain("paused by spec.paused");
    for (const value of [false, undefined]) {
      expect(cellsOf("healthy", paused(value)).search).not.toContain("paused by spec.paused");
    }
    // The pause of the reconcile is another one (SPEC-0009, "The states that are not the happy one").
    expect(cellsOf("paused").search).not.toContain("paused by spec.paused");
  });

  it("holds no word of state while an input of the row loads, and still the facts of the object", () => {
    const cells = cellsOf("rollout-states", { pending: ["Machine"] }, "-paused");

    expect(cells.pending).toBe(true);
    expect(cells.search).toEqual([
      "freelens-capi-rollout-states",
      "v1.37.0",
      "v1.37.0",
      MACHINE_DEPLOYMENT_WORDS.rolloutPaused,
    ]);
  });

  it("holds nothing for an object that names no Cluster and wants no version", () => {
    const unset = changing("MachineDeployment", (deployment) =>
      withSpec(deployment, { clusterName: undefined, template: { spec: {} } }),
    );

    expect(cellsOf("no-status", { change: unset }).search).toEqual(["Unknown", "Unknown"]);
  });
});

describe("the words of the view (Words)", () => {
  it("are those that SPEC-0009 writes", () => {
    expect(MACHINE_DEPLOYMENT_WORDS).toEqual({
      upToDate: "Up to date",
      currentMachineSet: "Current MachineSet",
      rolloutPaused: "paused by spec.paused",
    });
  });
});

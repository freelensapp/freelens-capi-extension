// The expectations that the session of the Machines reads in Freelens (SPEC-0008, "Tests", "In Freelens, on the
// definitions and the fixtures"; P3, P4, P9), written by hand in `machine-expectations.ts`, checked here against what
// the model and the cells of the list give the files of the sets with no app, so that a session that does not find
// them in the page finds a fault of the page, not of its expectations: the names of the set of P9, the rows of the sets
// that the session opens at the capture and at any time of its window, and the default order of every Machine of the
// fixtures.

import { describe, expect, it } from "vitest";
import { DEFAULT_ORDER, EXPECTED_MACHINES, MACHINE_STATES } from "../integration/__tests__/machine-expectations";
import { indexContext, machineRowOf, StatusMemo } from "../src/common/views/context";
import { rowCells } from "../src/common/views/machine-cells";
import { NO_READS, reduceReads } from "../src/common/views/read-state";
import { CAPTURE, fixtureSet, ofKind, STATES } from "./fixture-sets";
import { READ_NO_DEPLOYMENT } from "./provider-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ExpectedMachine } from "../integration/__tests__/machine-expectations";
import type { MachineRow } from "../src/common/views/context";
import type { ReadEvent } from "../src/common/views/read-state";

const MINUTE = 60 * 1000;

// The times of a session within the window of 25 minutes after the apply of the fixtures, whose times move to it.
const WINDOW = [1, 12, 24].map((minutes) => CAPTURE + minutes * MINUTE);

// The kinds that the page of the Machines reads for its rows (SPEC-0008, "What the view reads").
const KINDS = [
  "Cluster",
  "Machine",
  "MachineSet",
  "MachineDeployment",
  "MachinePool",
  "MachineHealthCheck",
  "ClusterClass",
];

// The objects of a set as a session reads them on the cluster of the definitions: created, and deleted for those that
// are, at the apply, whose moment the API server writes in their times of creation and of deletion, the capture here
// (SPEC-0002, "Notes and deviations").
function applied(objects: readonly KubeObject[]): KubeObject[] {
  const at = new Date(CAPTURE).toISOString().replace(".000Z", "Z");

  return objects.map((object) => ({
    ...object,
    metadata: {
      ...object.metadata,
      creationTimestamp: at,
      ...(object.metadata.deletionTimestamp === undefined ? {} : { deletionTimestamp: at }),
    },
  }));
}

// The rows of the Machines of objects, every kind of the page read in their namespaces, evaluated at a time.
function rowsOf(objects: readonly KubeObject[], now: number): MachineRow[] {
  const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces, selectedAll: false },
    ...KINDS.flatMap((kind, id): ReadEvent[] => [
      { type: "load-started", kind, id, namespaces },
      { type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE },
    ]),
  ];
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  const index = indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: { key: "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    machineSets: { key: "MachineSet", items: items("MachineSet") },
    machineDeployments: { key: "MachineDeployment", items: items("MachineDeployment") },
    machinePools: { key: "MachinePool", items: items("MachinePool") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    clusterClasses: { key: "ClusterClass", items: items("ClusterClass") },
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
  const memo = new StatusMemo();

  return [...index.objects.machines.items].map((machine) => machineRowOf(index, machine, now, memo));
}

// A row as the expectations write it, from the cells of the list.
function written(row: MachineRow): ExpectedMachine {
  const cells = rowCells(row);
  const mark = cells.version.mark?.word;

  expect(cells.pending, row.machine.metadata.name).toBe(false);
  return {
    name: row.machine.metadata.name,
    role: cells.role.text,
    node: { text: cells.node.text, gone: cells.node.gone },
    version: {
      text: cells.version.text,
      ...(mark === undefined ? {} : { mark: mark as "Updating" | "Not up to date" }),
    },
    condition: cells.health.mark?.word ?? "N/A",
    activities: cells.activity.marks.map((activity) => activity.word),
  };
}

// The order that the host gives the list from the Cluster column, a triple that it compares part by part (P3).
function byClusterColumn(one: MachineRow, other: MachineRow): number {
  const [x, y] = [one, other].map((row) => rowCells(row).cluster.sort);

  for (let index = 0; index < 3; index++) if (x[index] !== y[index]) return x[index] < y[index] ? -1 : 1;
  return 0;
}

const addressOf = (row: MachineRow) => `${row.machine.metadata.namespace}/${row.machine.metadata.name}`;

describe("the names of the set of SPEC-0008, P9", () => {
  const objects = fixtureSet(MACHINE_STATES.state);
  const named = (kind: string, name: string) =>
    objects.filter((object) => object.kind === kind && object.metadata.name === name);

  it("are the objects of the set, each of its kind, in the namespace of its Cluster", () => {
    expect(STATES).toContain(MACHINE_STATES.state);
    expect(new Set(objects.map((object) => object.metadata.namespace))).toEqual(new Set([MACHINE_STATES.namespace]));
    expect(named("Cluster", MACHINE_STATES.cluster)).toHaveLength(1);
    expect(named("KubeadmControlPlane", MACHINE_STATES.controlPlane)).toHaveLength(1);
    expect(named("MachineDeployment", MACHINE_STATES.machineDeployment)).toHaveLength(1);
    expect(named("MachineSet", MACHINE_STATES.machineSet)).toHaveLength(1);
    expect(
      ofKind(objects, "Machine")
        .map((machine) => machine.metadata.name)
        .sort(),
    ).toEqual(Object.values(MACHINE_STATES.machines).sort());
    // Each DevMachine and KubeadmConfig bears the name of its Machine.
    for (const name of Object.values(MACHINE_STATES.machines)) {
      expect(named("DevMachine", name), name).toHaveLength(1);
      expect(named("KubeadmConfig", name), name).toHaveLength(1);
    }
  });

  it("name each Machine by the state that it holds, the one that the fields of its file say", () => {
    const machine = (name: string) => named("Machine", name)[0] as unknown as Record<string, any>;
    const condition = (name: string, type: string) =>
      machine(name).status.conditions.find((each: { type: string }) => each.type === type);
    const { certificatesSoon, certificatesExpired, outdated, nodeGone, draining } = MACHINE_STATES.machines;
    const daysFromTheCapture = (name: string) =>
      (Date.parse(machine(name).status.certificatesExpiryDate) - CAPTURE) / (24 * 60 * MINUTE);

    expect(daysFromTheCapture(certificatesSoon)).toBe(20);
    expect(daysFromTheCapture(certificatesExpired)).toBe(-2);
    expect(machine(outdated).status.nodeInfo.kubeletVersion).toBe("v1.36.4");
    expect(condition(outdated, "UpToDate")).toMatchObject({ status: "False", reason: "Updating" });
    expect(condition(nodeGone, "NodeHealthy")).toMatchObject({ status: "False", reason: "NodeDeleted" });
    expect(machine(nodeGone).status.phase).toBe("Running");
    expect(condition(draining, "Deleting")).toMatchObject({ status: "True", reason: "DrainingNode" });
    expect(machine(draining).status.deletion.nodeDrainStartTime).toBe(machine(draining).metadata.deletionTimestamp);
  });
});

describe("the rows that the session of the Machines expects", () => {
  it.each(Object.keys(EXPECTED_MACHINES))(
    "are those that the model and the cells give every Machine of %s at the capture, in the default order",
    (state) => {
      const rows = rowsOf(fixtureSet(state), CAPTURE).sort(byClusterColumn);

      expect(rows.map(written)).toEqual(EXPECTED_MACHINES[state]);
    },
  );

  it.each(Object.keys(EXPECTED_MACHINES))(
    "hold on %s at any time of the window of a session, from the apply that creates its objects",
    (state) => {
      for (const now of WINDOW) {
        const rows = rowsOf(applied(fixtureSet(state)), now).sort(byClusterColumn);

        expect(rows.map(written), `${(now - CAPTURE) / MINUTE} minutes after the apply`).toEqual(
          EXPECTED_MACHINES[state],
        );
      }
    },
  );

  it("give the Machine whose Node is gone its Provisioning only while its threshold lasts, which the window of a session never passes", () => {
    const gone = (now: number) =>
      rowsOf(applied(fixtureSet(MACHINE_STATES.state)), now)
        .map(written)
        .find((row) => row.name === MACHINE_STATES.machines.nodeGone);

    expect(gone(CAPTURE + 25 * MINUTE)).toMatchObject({ condition: "Unhealthy", activities: ["Provisioning"] });
    // Past the 30 minutes of its Cluster, the floor of its threshold (SPEC-0003, D2): Unhealthy, and no longer
    // Provisioning, its Node still marked Gone.
    expect(gone(CAPTURE + 31 * MINUTE)).toMatchObject({
      node: { gone: true },
      condition: "Unhealthy",
      activities: ["Idle"],
    });
  });
});

describe("the default order that the session of the Machines expects (P3)", () => {
  const withMachines = STATES.filter((state) => ofKind(fixtureSet(state), "Machine").length > 0);
  const rows = rowsOf(
    withMachines.flatMap((state) => fixtureSet(state)),
    CAPTURE,
  );

  it("is the order of the Cluster column over the Machines of every set that holds some, 51 of 23 sets", () => {
    expect(withMachines).toHaveLength(23);
    expect(rows).toHaveLength(51);
    expect([...rows].sort(byClusterColumn).map(addressOf)).toEqual(DEFAULT_ORDER);
    expect(new Set(DEFAULT_ORDER).size).toBe(51);
  });

  it("holds the rows of each set of the expectations together, in the order in which the expectations write them", () => {
    for (const [state, expected] of Object.entries(EXPECTED_MACHINES)) {
      const names = expected.map((machine) => machine.name);
      const first = DEFAULT_ORDER.findIndex((address) => address.endsWith(`/${names[0]}`));

      expect(first, state).toBeGreaterThanOrEqual(0);
      expect(
        DEFAULT_ORDER.slice(first, first + names.length).map((address) => address.split("/")[1]),
        state,
      ).toEqual(names);
    }
  });
});

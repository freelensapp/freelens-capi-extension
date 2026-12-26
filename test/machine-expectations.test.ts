// The expectations that the session of the Machines reads in Freelens (SPEC-0008, "Tests", "In Freelens, on the
// definitions and the fixtures"; P3, P4, P9), written by hand in `machine-expectations.ts`, checked here against what
// the model and the cells of the list give the files of the sets with no app, so that a session that does not find
// them in the page finds a fault of the page, not of its expectations: the names of the set of P9, the rows of the sets
// that the session opens at the capture and at any time of its window, and the default order of every Machine of the
// fixtures.

import { describe, expect, it } from "vitest";
import {
  DEFAULT_ORDER,
  EXPECTED_MACHINES,
  EXPECTED_STATUSES,
  MACHINE_STATES,
} from "../integration/__tests__/machine-expectations";
import { indexContext, machineRowOf, StatusMemo } from "../src/common/views/context";
import { rowCells } from "../src/common/views/machine-cells";
import { machineDetailsOf } from "../src/common/views/machine-details";
import { NO_READS, reduceReads } from "../src/common/views/read-state";
import { MACHINE_DETAIL_WORDS, STAGE_STATE_WORDS } from "../src/common/views/words";
import { CAPTURE, fixtureSet, ofKind, STATES } from "./fixture-sets";
import { READ_NO_DEPLOYMENT } from "./provider-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ExpectedMachine } from "../integration/__tests__/machine-expectations";
import type { MessageLineView } from "../src/common/views/cluster-details";
import type { ContextIndex, MachineRow, ProviderKindObjects } from "../src/common/views/context";
import type { MachineDetails } from "../src/common/views/machine-details";
import type { ReadEvent } from "../src/common/views/read-state";
import type { ResolvedReference } from "../src/common/views/references";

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

// The kinds of a provider that the page reads for the details of a Machine (SPEC-0008, "What the view reads"; P5, P8),
// by `group/kind`, with the plural of each definition: the KubeadmControlPlane, whose threshold the certificates read,
// and the DevMachine, the infrastructure machine of the sets. The page reads no KubeadmConfig, which the details open at
// its node in the tree (SPEC-0008, "Notes and deviations").
const PROVIDER_KINDS = {
  KubeadmControlPlane: { group: "controlplane.cluster.x-k8s.io", plural: "kubeadmcontrolplanes" },
  DevMachine: { group: "infrastructure.cluster.x-k8s.io", plural: "devmachines" },
} as const;

function providerKind(objects: readonly KubeObject[], kind: keyof typeof PROVIDER_KINDS): ProviderKindObjects {
  const { group, plural } = PROVIDER_KINDS[kind];
  const resolution: ResolvedReference = {
    state: "resolved",
    reference: { apiGroup: group, kind, name: "" },
    apiVersion: `${group}/v1beta2`,
    plural,
    contract: "v1beta2",
    provider: kind === "DevMachine" ? "infrastructure-docker" : "control-plane-kubeadm",
  };

  return { key: kind, items: objects.filter((object) => object.kind === kind) as never[], resolution };
}

// The index of the context of the page over objects, every kind of the page read in their namespaces, with the
// control planes that the Clusters name when the details read them.
function contextOf(objects: readonly KubeObject[], withControlPlanes: boolean): ContextIndex {
  const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
  const kinds = withControlPlanes ? [...KINDS, ...Object.keys(PROVIDER_KINDS)] : KINDS;
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces, selectedAll: false },
    ...kinds.flatMap((kind, id): ReadEvent[] => [
      { type: "load-started", kind, id, namespaces },
      { type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE },
    ]),
  ];
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  const controlPlane = providerKind(objects, "KubeadmControlPlane");

  return indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: { key: "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    machineSets: { key: "MachineSet", items: items("MachineSet") },
    machineDeployments: { key: "MachineDeployment", items: items("MachineDeployment") },
    machinePools: { key: "MachinePool", items: items("MachinePool") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    clusterClasses: { key: "ClusterClass", items: items("ClusterClass") },
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: withControlPlanes
      ? new Map([[`${PROVIDER_KINDS.KubeadmControlPlane.group}/KubeadmControlPlane`, controlPlane]])
      : new Map(),
  });
}

// The rows of the Machines of objects, every kind of the page read in their namespaces, evaluated at a time.
function rowsOf(objects: readonly KubeObject[], now: number): MachineRow[] {
  const index = contextOf(objects, false);
  const memo = new StatusMemo();

  return [...index.objects.machines.items].map((machine) => machineRowOf(index, machine, now, memo));
}

// A row as the expectations write it, from the cells of the list, with the words of its activities that are Blocked.
function written(row: MachineRow): ExpectedMachine {
  const cells = rowCells(row);
  const mark = cells.version.mark?.word;
  const blocked = cells.activity.marks.filter((activity) => activity.state === "Blocked").map((each) => each.word);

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
    ...(blocked.length === 0 ? {} : { blocked }),
  };
}

// What the list shows of an expected Machine after an apply, the fields of the details left out.
function listed(machine: ExpectedMachine): ExpectedMachine {
  const {
    certificates: _certificates,
    stages: _stages,
    drainLines: _drainLines,
    atCapture: _atCapture,
    ...row
  } = machine;

  return row;
}

// What the list shows of it at the capture, where its times of creation are those of the file.
function listedAtCapture(machine: ExpectedMachine): ExpectedMachine {
  return { ...listed(machine), activities: machine.atCapture ?? machine.activities };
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

      expect(rows.map(written)).toEqual(EXPECTED_MACHINES[state].map(listedAtCapture));
    },
  );

  it.each(Object.keys(EXPECTED_MACHINES))(
    "hold on %s at any time of the window of a session, from the apply that creates its objects",
    (state) => {
      for (const now of WINDOW) {
        const rows = rowsOf(applied(fixtureSet(state)), now).sort(byClusterColumn);

        expect(rows.map(written), `${(now - CAPTURE) / MINUTE} minutes after the apply`).toEqual(
          EXPECTED_MACHINES[state].map(listed),
        );
      }
    },
  );

  it("have a Status written by hand for every Machine of every row, and for no other", () => {
    expect(Object.keys(EXPECTED_STATUSES)).toEqual(Object.keys(EXPECTED_MACHINES));
    for (const [state, machines] of Object.entries(EXPECTED_MACHINES)) {
      expect(Object.keys(EXPECTED_STATUSES[state]), state).toEqual(machines.map((machine) => machine.name));
    }
  });

  it.each(Object.keys(EXPECTED_MACHINES))(
    "carry on %s the Status that the cells give each Machine, the headline of its Ready, at the capture and at any time of the window of a session",
    (state) => {
      const statuses = (objects: readonly KubeObject[], now: number) =>
        Object.fromEntries(
          rowsOf(objects, now)
            .sort(byClusterColumn)
            .map((row) => [row.machine.metadata.name, rowCells(row).status.text]),
        );

      expect(statuses(fixtureSet(state), CAPTURE)).toEqual(EXPECTED_STATUSES[state]);
      for (const now of WINDOW) {
        expect(
          statuses(applied(fixtureSet(state)), now),
          `${(now - CAPTURE) / MINUTE} minutes after the apply`,
        ).toEqual(EXPECTED_STATUSES[state]);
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

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// The duration of the host, in the compact form in which `Common.Util.formatDuration` writes it at Freelens 2.1.0, for
// the two ranges that a time left of the fixtures takes: from 2 to 8 days the days and the hours, the hours left out
// at 0, with no space; from 8 days to 2 years the days alone.
function hostDays(milliseconds: number): string {
  const days = Math.floor(milliseconds / DAY);
  const hours = Math.floor(milliseconds / HOUR) % 24;

  if (days < 2 || days >= 700) throw new Error(`no time left of the fixtures lasts ${milliseconds} ms`);
  return days < 8 && hours > 0 ? `${days}d${hours}h` : `${days}d`;
}

// The time left of the certificates as the page writes it at a time: "in <duration>", or "expired <duration> ago".
function leftWords(details: MachineDetails, now: number): string {
  const text = details.certificates?.expiresAt?.state === "written" ? details.certificates.expiresAt.text : "";
  const left = Date.parse(text) - now;

  return left > 0 ? `in ${hostDays(left)}` : `expired ${hostDays(-left)} ago`;
}

function linesIn(lines: readonly MessageLineView[]): MessageLineView[] {
  return lines.flatMap((line) => [line, ...linesIn(line.children)]);
}

type DetailFields = Pick<ExpectedMachine, "certificates" | "stages" | "drainLines">;

// What the details give a Machine, as the expectations write it: the certificates whose time left takes a tone, with
// the time left at a time; the word of the state of each stage of a deletion; and the bullets of the message of a
// drain in progress, the Pods that hold it.
function detailFields(details: MachineDetails, now: number): DetailFields {
  const { certificates, deletion } = details;
  const threshold = certificates?.threshold.state === "days" ? certificates.threshold.days : undefined;
  const drain = deletion?.stages.find((stage) => stage.id === "drain" && stage.state === "in-progress");
  const drainLines = drain === undefined ? 0 : linesIn(drain.lines).filter((line) => line.bullet).length;

  return {
    ...(certificates?.tone === undefined
      ? {}
      : {
          certificates: {
            tone: certificates.tone as "warning" | "error",
            left: leftWords(details, now),
            threshold: threshold === undefined ? "" : MACHINE_DETAIL_WORDS.rolledBefore(threshold),
          },
        }),
    ...(deletion === undefined
      ? {}
      : { stages: Object.fromEntries(deletion.stages.map((stage) => [stage.id, STAGE_STATE_WORDS[stage.state]])) }),
    ...(drainLines === 0 ? {} : { drainLines }),
  };
}

function expectedFields(machine: ExpectedMachine): DetailFields {
  const { certificates, stages, drainLines } = machine;

  return {
    ...(certificates === undefined ? {} : { certificates }),
    ...(stages === undefined ? {} : { stages }),
    ...(drainLines === undefined ? {} : { drainLines }),
  };
}

// The details of every Machine of a set that the expectations write, by its name, as the page gives them at a time:
// every kind of the page read, its control planes and its infrastructure machines among them (P8).
function detailsOf(objects: readonly KubeObject[], now: number): Map<string, MachineDetails> {
  const index = contextOf(objects, true);
  const memo = new StatusMemo();
  const machines = new Map([[`${PROVIDER_KINDS.DevMachine.group}/DevMachine`, providerKind(objects, "DevMachine")]]);

  return new Map(
    [...index.objects.machines.items].map((machine) => [
      machine.metadata.name,
      machineDetailsOf(index, machineRowOf(index, machine, now, memo), now, machines),
    ]),
  );
}

describe("the details that the session of the Machines expects (P5, P6, P9)", () => {
  it.each(Object.keys(EXPECTED_MACHINES))(
    "are what the sections give every Machine of %s at the capture, the time left aside",
    (state) => {
      const details = detailsOf(fixtureSet(state), CAPTURE);

      for (const machine of EXPECTED_MACHINES[state]) {
        const read = details.get(machine.name);
        const { certificates, ...expected } = expectedFields(machine);

        expect(read, machine.name).toBeDefined();
        if (read === undefined) continue;

        const { certificates: readCertificates, ...fields } = detailFields(read, CAPTURE);
        // The tone and the threshold, which the capture and the window share.
        const toned = (written: DetailFields["certificates"]) =>
          written === undefined ? undefined : { tone: written.tone, threshold: written.threshold };

        expect(fields, machine.name).toEqual(expected);
        expect(toned(readCertificates), machine.name).toEqual(toned(certificates));
      }
    },
  );

  it.each(Object.keys(EXPECTED_MACHINES))(
    "hold on %s at any time of the window of a session, the time left as the page writes it",
    (state) => {
      for (const now of WINDOW) {
        const details = detailsOf(applied(fixtureSet(state)), now);

        for (const machine of EXPECTED_MACHINES[state]) {
          const read = details.get(machine.name);

          expect(
            read && detailFields(read, now),
            `${machine.name}, ${(now - CAPTURE) / MINUTE} minutes after the apply`,
          ).toEqual(expectedFields(machine));
        }
      }
    },
  );

  it("read the certificates of the set 20 days before their date and 2 days past it, against a threshold of 30 days", () => {
    const { certificatesSoon, certificatesExpired } = MACHINE_STATES.machines;
    const atCapture = detailsOf(fixtureSet(MACHINE_STATES.state), CAPTURE);
    const inWindow = detailsOf(applied(fixtureSet(MACHINE_STATES.state)), CAPTURE + 25 * MINUTE);

    for (const details of [atCapture, inWindow]) {
      expect(details.get(certificatesSoon)?.certificates).toMatchObject({
        tone: "warning",
        threshold: { state: "days", days: 30 },
        why: undefined,
      });
      expect(details.get(certificatesExpired)?.certificates).toMatchObject({
        tone: "error",
        threshold: { state: "days", days: 30 },
        why: undefined,
      });
    }
    // The page says the days at the capture as it does in the window, the date of the first a day nearer once a moment
    // has passed.
    expect(leftWords(atCapture.get(certificatesSoon) as MachineDetails, CAPTURE)).toBe("in 20d");
    expect(leftWords(atCapture.get(certificatesExpired) as MachineDetails, CAPTURE)).toBe("expired 2d ago");
    expect(leftWords(inWindow.get(certificatesSoon) as MachineDetails, CAPTURE + 25 * MINUTE)).toBe("in 19d");
    expect(leftWords(inWindow.get(certificatesExpired) as MachineDetails, CAPTURE + 25 * MINUTE)).toBe(
      "expired 2d ago",
    );
  });
});

describe("the default order that the session of the Machines expects (P3)", () => {
  const withMachines = STATES.filter((state) => ofKind(fixtureSet(state), "Machine").length > 0);
  const rows = rowsOf(
    withMachines.flatMap((state) => fixtureSet(state)),
    CAPTURE,
  );

  it("is the order of the Cluster column over the Machines of every set that holds some, 103 of 37 sets", () => {
    expect(withMachines).toHaveLength(37);
    expect(rows).toHaveLength(103);
    expect([...rows].sort(byClusterColumn).map(addressOf)).toEqual(DEFAULT_ORDER);
    expect(new Set(DEFAULT_ORDER).size).toBe(103);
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

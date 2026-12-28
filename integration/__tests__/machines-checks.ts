/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the Machines decides from what it reads in the frame of a cluster (SPEC-0008, "Tests", "In
// Freelens, on the definitions and the fixtures"), as pure functions, which their unit test checks with no app: a row
// of the list against what `machine-expectations.ts` writes by hand for it (P3, P4), or against what the model and the
// cells give its Machine on the objects that the session read back from the cluster (`modelRows`), the order of the
// rows against the default order of the list, the shared sections of the same Machine in two places (P1), the stages
// of a deletion (P6), and the certificates of a control plane Machine (P5). Each returns what differs, each difference
// with the words that it read and those that it expected, empty when nothing does, so that a session reports every
// difference of a step at once. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { indexContext, machineRowOf, StatusMemo } from "../../src/common/views/context";
import { rowCells } from "../../src/common/views/machine-cells";
import { NO_READS, reduceReads } from "../../src/common/views/read-state";
import { READ_NO_DEPLOYMENT } from "../../test/provider-sources";
import { activityTones } from "./tree-expectations";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ReadEvent, ReadsState } from "../../src/common/views/read-state";
import type { ExpectedMachine } from "./machine-expectations";
import type { ReadMachineRow, ReadStage } from "./machines-page";

// What differs between the activities of a row and their expectation, of a Machine or of a MachinePool: their words in
// their order, each Progressing in a tone that its word allows within the window of the session (`activityTones`), or
// Blocked in the tone of a warning when the expectation names it so (SPEC-0003, P31).
export function activityProblems(
  name: string,
  read: ReadMachineRow["activities"],
  expected: readonly string[],
  expectedBlocked: readonly string[] = [],
): string[] {
  const problems: string[] = [];
  const shown = read.map((activity) => activity.word).join(", ");
  const wanted = expected.join(", ");

  if (shown !== wanted) {
    problems.push(`${name}: the activities reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`);
  }
  for (const activity of read) {
    const blocked = expectedBlocked.includes(activity.word);
    const state = blocked ? "Blocked" : "";
    const tones = blocked ? ["warning"] : activityTones(activity.word);

    if (activity.state !== state) {
      problems.push(
        `${name}: the activity ${activity.word} is ${activity.state || "Progressing"}, expected ${state || "Progressing"}`,
      );
    }
    if (!tones.includes(activity.tone)) {
      problems.push(
        `${name}: the activity ${activity.word} is in the tone ${JSON.stringify(activity.tone)}, expected one of ${tones.join(", ")}`,
      );
    }
  }
  return problems;
}

// What differs between a row of the list and its expectation: the Role, the Node and its mark Gone, the versions and
// their mark, the word of the Condition, the Status where the expectation gives one, and the activities
// (`activityProblems`), as `marksProblems` of the tree decides.
export function rowProblems(read: ReadMachineRow, expected: ExpectedMachine): string[] {
  const problems: string[] = [];
  const differs = (what: string, shown: unknown, wanted: unknown) => {
    if (shown !== wanted) {
      problems.push(`${expected.name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`);
    }
  };

  differs("the name", read.name, expected.name);
  differs("the Role", read.role, expected.role);
  differs("the Node", read.node, expected.node.text);
  differs("the mark Gone of the Node", read.nodeGone, expected.node.gone);
  differs("the Version", read.version, expected.version.text);
  differs("the mark of the Version", read.versionMark, expected.version.mark);
  differs("the Condition", read.health, expected.condition);
  if (expected.status !== undefined) differs("the Status", read.status, expected.status);

  problems.push(...activityProblems(expected.name, read.activities, expected.activities, expected.blocked));
  return problems;
}

// The kinds that the page of the Machines reads for its rows (SPEC-0008, "What the view reads"), by the kind of an
// object and the resource that kubectl lists it by, at `v1beta2`.
export const ROW_KINDS: Readonly<Record<string, string>> = {
  Cluster: "clusters.v1beta2.cluster.x-k8s.io",
  Machine: "machines.v1beta2.cluster.x-k8s.io",
  MachineSet: "machinesets.v1beta2.cluster.x-k8s.io",
  MachineDeployment: "machinedeployments.v1beta2.cluster.x-k8s.io",
  MachinePool: "machinepools.v1beta2.cluster.x-k8s.io",
  MachineHealthCheck: "machinehealthchecks.v1beta2.cluster.x-k8s.io",
  ClusterClass: "clusterclasses.v1beta2.cluster.x-k8s.io",
};

/** A row as the model and the cells give it to a Machine of objects, with the namespace of the Machine. */
export interface ModelRow {
  readonly namespace: string;
  readonly expected: ExpectedMachine;
}

// The reads of a page that read kinds in the namespaces of objects, each kind its own key, and follows them.
export function readsOf(kinds: readonly string[], objects: readonly KubeObject[], now: number): ReadsState {
  const namespaces = [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces, selectedAll: false },
    ...kinds.flatMap((kind, id): ReadEvent[] => [
      { type: "load-started", kind, id, namespaces },
      { type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: now },
    ]),
  ];

  return events.reduce(reduceReads, NO_READS);
}

// The row that the model and the cells of the list give each Machine of objects at a time (SPEC-0008, "Tests": the rows
// "as the model and the cells say"), every kind of `ROW_KINDS` read in the namespaces of the objects and followed, and
// no Deployment of a provider not available: the objects are those that a session read back from the cluster through
// the scripts, or the files of a set. It is the expectation of the rows that `machine-expectations.ts` does not write by
// hand, and it proves that the page shows what the model and the cells give the objects of the cluster, by its own
// reads and its own cells, never that the cells are right, which their unit cases prove on the fixtures of every state
// and the rows written by hand prove in the page. A row whose inputs the context holds back gives a problem instead.
export function modelRows(objects: readonly KubeObject[], now: number): ModelRow[] {
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  const index = indexContext({
    reads: readsOf(Object.keys(ROW_KINDS), objects, now),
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

  return [...index.objects.machines.items].map((machine) => {
    const row = machineRowOf(index, machine, now, memo);
    const cells = rowCells(row);
    const mark = cells.version.mark?.word;
    const blocked = cells.activity.marks.filter((activity) => activity.state === "Blocked").map((each) => each.word);

    if (row.pending) throw new Error(`The context holds back an input of the Machine ${machine.metadata.name}`);
    return {
      namespace: machine.metadata.namespace ?? "",
      expected: {
        name: machine.metadata.name,
        role: cells.role.text,
        node: { text: cells.node.text, gone: cells.node.gone },
        version: {
          text: cells.version.text,
          ...(mark === undefined ? {} : { mark: mark as "Updating" | "Not up to date" }),
        },
        condition: cells.health.mark?.word ?? "N/A",
        activities: cells.activity.marks.map((activity) => activity.word),
        ...(blocked.length === 0 ? {} : { blocked }),
        status: cells.status.text,
      },
    };
  });
}

// What differs between a row of the list and what the model and the cells give its Machine at one of the times around
// the moment at which the session read the row: the differences from the first of those rows that the row read
// disagrees with all of, none when it agrees with one, since a word that a threshold moves may move between the read of
// the objects and the read of the page.
export function modelRowProblems(read: ReadMachineRow, atTimes: readonly ExpectedMachine[]): string[] {
  const each = atTimes.map((expected) => rowProblems(read, expected));

  return each.some((problems) => problems.length === 0) ? [] : (each[0] ?? [`${read.name}: no row of the model`]);
}

// What differs between the order of the rows read, each `<namespace>/<name>`, and the order expected: a row that is
// not listed, one listed that is not expected, and, among the rows of both, each that is not at its place.
export function orderProblems(read: readonly string[], expected: readonly string[]): string[] {
  const problems: string[] = [];
  const inRead = new Set(read);
  const inExpected = new Set(expected);

  for (const row of expected) {
    if (!inRead.has(row)) problems.push(`${row} is not listed`);
  }
  for (const row of read) {
    if (!inExpected.has(row)) problems.push(`${row} is listed and not expected`);
  }

  const shown = read.filter((row) => inExpected.has(row));
  const wanted = expected.filter((row) => inRead.has(row));

  shown.forEach((row, index) => {
    if (wanted[index] !== row) {
      problems.push(`${row} is at the place ${index + 1}, expected at ${wanted.indexOf(row) + 1}`);
    }
  });
  return problems;
}

// The text of a section as two places compare it (P1): every control that opens something read as its words alone,
// since its target is the place's own, a button to a node in the tree and the details of the host or of the Cluster
// elsewhere, and every duration of the host as one word, since the two places are read seconds apart and a duration
// follows the clock. A duration ends where no small letter and no digit follows it, as before the title of the next row,
// which follows it with no space, "6m2sNotes", and not inside the name of a Machine.
export function comparableText(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\b\d+[ydhms](?:\d+[ydhms])*(?![\da-z])/g, "<duration>")
    .replace(/\s+/g, " ")
    .trim();
}

// What differs between the shared sections of the same object, a Machine or a MachinePool, in two places, each section by
// its name: a section that one place alone shows, and a section whose text differs, the targets of its controls and the
// durations left out (`comparableText`). The section Place is left out: the tree leaves it to the place of the node (P1;
// SPEC-0005, P17).
export function sharedSectionDifferences(
  page: Readonly<Record<string, string>>,
  tree: Readonly<Record<string, string>>,
): string[] {
  const sections = [...new Set([...Object.keys(page), ...Object.keys(tree)])].filter((section) => section !== "place");
  const problems: string[] = [];

  for (const section of sections) {
    const one = page[section];
    const other = tree[section];

    if (one === undefined) {
      problems.push(`${section}: shown in the tree alone`);
    } else if (other === undefined) {
      problems.push(`${section}: shown on the page alone`);
    } else if (comparableText(one) !== comparableText(other)) {
      problems.push(
        `${section}: the page shows ${JSON.stringify(comparableText(one))}, the tree ${JSON.stringify(comparableText(other))}`,
      );
    }
  }
  return problems;
}

// The words of the state of a stage, from its id as the view writes it in `data-state` or from the words themselves.
function stateWords(state: string): string {
  return state.replaceAll("-", " ");
}

// What differs between the stages of a Deletion section and the words of the state of each stage that the
// expectation gives, by the id of the stage: a stage not shown, one in another state, and one shown that the
// expectation does not have.
export function stageProblems(read: readonly ReadStage[], expected: Readonly<Record<string, string>>): string[] {
  const problems: string[] = [];

  for (const [id, state] of Object.entries(expected)) {
    const found = read.filter((stage) => stage.id === id);

    if (found.length !== 1) {
      problems.push(`the stage ${id}: shown ${found.length} times, expected once, ${state}`);
    } else if (stateWords(found[0].state) !== stateWords(state)) {
      problems.push(`the stage ${id}: ${stateWords(found[0].state)}, expected ${stateWords(state)} (${found[0].text})`);
    }
  }
  for (const stage of read) {
    if (!(stage.id in expected)) {
      problems.push(`the stage ${stage.id}: shown, ${stateWords(stage.state)}, and not expected`);
    }
  }
  return problems;
}

/** The certificates of a control plane Machine as the session reads them from its section. */
export interface ReadCertificates {
  readonly tone: string;
  readonly left: string;
  readonly threshold: string;
}

// What differs between the certificates of a Machine and their expectation (P5): the tone of the time left, its words
// and the threshold of its control plane.
export function certificatesProblems(
  name: string,
  read: ReadCertificates | undefined,
  expected: NonNullable<ExpectedMachine["certificates"]>,
): string[] {
  if (read === undefined) return [`${name}: no section Certificates, expected one`];

  const problems: string[] = [];

  for (const key of ["tone", "left", "threshold"] as const) {
    if (read[key] !== expected[key]) {
      problems.push(
        `${name}: the ${key} of the certificates reads ${JSON.stringify(read[key])}, expected ${JSON.stringify(expected[key])}`,
      );
    }
  }
  return problems;
}

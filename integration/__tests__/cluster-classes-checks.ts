/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the ClusterClasses decides from what it reads in the frame of a cluster (SPEC-0012, "Tests", "In
// Freelens, on the definitions and the fixtures"), as pure functions, which their unit test checks with no app. Each returns
// what differs, empty when nothing does. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { rowCells } from "../../src/common/views/cluster-class-cells";
import { clusterClassRowOf, indexContext, StatusMemo } from "../../src/common/views/context";
import { READ_NO_DEPLOYMENT } from "../../test/provider-sources";
import { TABLE_FLOORS } from "./cluster-class-expectations";
import { activityProblems, orderProblems, readsOf } from "./machines-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ExpectedClassDetails, ExpectedClusterClass } from "./cluster-class-expectations";
import type { ReadClassTables, ReadClusterClassRow, ReadTableBoxes, ReadTableRow } from "./cluster-classes-page";
import type { ReadTopology, ReadTopologyPart } from "./cluster-topology-page";
import type { RecordedRequest } from "./request-checks";

/**
 * The kinds whose objects give the rows of the page, by kind and by the resource that kubectl lists: the ClusterClasses
 * and the Clusters that they count.
 */
export const CLASS_ROW_KINDS: Readonly<Record<string, string>> = {
  ClusterClass: "clusterclasses.v1beta2.cluster.x-k8s.io",
  Cluster: "clusters.v1beta2.cluster.x-k8s.io",
};

/** A row as the model and the cells give it to a ClusterClass of objects, with its namespace. */
export interface ModelClassRow {
  readonly namespace: string;
  readonly expected: ExpectedClusterClass;
}

/** What differs between a row of the list and its expectation, each tone one that its word allows in the window. */
export function classRowProblems(read: ReadClusterClassRow, expected: ExpectedClusterClass): string[] {
  const problems: string[] = [];
  const differs = (what: string, shown: string, wanted: string) => {
    if (shown !== wanted) {
      problems.push(`${expected.name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`);
    }
  };

  differs("the name", read.name, expected.name);
  differs("the Clusters", read.clusters, expected.clusters);
  // The number is a button, which opens the page of the Clusters, unless it is 0 or was not counted (SPEC-0012, P4).
  if (read.clustersIsButton !== /[1-9]/.test(expected.clusters)) {
    problems.push(
      `${expected.name}: the Clusters ${JSON.stringify(read.clusters)} ${read.clustersIsButton ? "is" : "is not"} a button`,
    );
  }
  differs("the Infrastructure", read.infrastructure, expected.infrastructure);
  differs("the Control plane", read.controlPlane, expected.controlPlane);
  differs("the Workers", read.workers, expected.workers);
  differs("the Condition", read.health, expected.condition);
  if (read.stale !== (expected.stale ?? false)) {
    problems.push(
      `${expected.name}: the Condition is ${read.stale ? "marked" : "not marked"} stale, expected ${expected.stale ? "the mark" : "no mark"}`,
    );
  }
  differs("the Status", read.status, expected.status);
  problems.push(...activityProblems(expected.name, read.activities, expected.activities));
  return problems;
}

const NONE = { key: undefined, items: [] };

/**
 * The row that the model and the cells of the list give each ClusterClass of objects read back, at a time, every kind of
 * `CLASS_ROW_KINDS` read in their namespaces and followed, and no Deployment of a provider not available. As `modelRows` of
 * `machines-checks.ts`, it proves that the page shows what the cells give the objects of the cluster, never that the
 * cells are right.
 */
export function modelClassRows(objects: readonly KubeObject[], now: number): ModelClassRow[] {
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  const index = indexContext({
    reads: readsOf(Object.keys(CLASS_ROW_KINDS), objects, now),
    clusters: { key: "Cluster", items: items("Cluster") },
    clusterClasses: { key: "ClusterClass", items: items("ClusterClass") },
    machines: NONE,
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: NONE,
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
  const memo = new StatusMemo();

  return index.objects.clusterClasses.items.map((clusterClass) => {
    const cells = rowCells(clusterClassRowOf(index, clusterClass, now, memo));
    const name = clusterClass.metadata?.name ?? "";

    if (cells.pending || cells.clusters.state === "pending") {
      throw new Error(`The context holds back an input of the ClusterClass ${name}`);
    }
    return {
      namespace: clusterClass.metadata?.namespace ?? "",
      expected: {
        name,
        clusters: cells.clusters.text,
        infrastructure: cells.infrastructure.text,
        controlPlane: cells.controlPlane.text,
        workers: cells.workers.text,
        activities: cells.activity.marks.map((activity) => activity.word),
        condition: cells.health.mark?.word ?? "N/A",
        ...(cells.health.stale.length === 0 ? {} : { stale: true }),
        status: cells.status.text,
      },
    };
  });
}

/** What differs between the sections of the details of a class and what they must say: a section more or less, and words. */
export function classDetailsProblems(
  read: Readonly<Record<string, string>>,
  { namespace, name, sections, says }: ExpectedClassDetails,
): string[] {
  const problems: string[] = [];
  const shown = Object.keys(read);

  if (shown.join(", ") !== sections.join(", ")) {
    problems.push(`${namespace}/${name}: the sections ${shown.join(", ")}, expected ${sections.join(", ")}`);
  }
  for (const [section, words] of Object.entries(says)) {
    for (const word of words) {
      if (!(read[section] ?? "").includes(word)) {
        problems.push(
          `${namespace}/${name}: ${section} says ${written(read[section])}, expected ${JSON.stringify(word)} in it`,
        );
      }
    }
  }
  return problems;
}

// What differs between the rows of a table and those expected, by the first cell of each and in their order.
function tableProblems(table: string, read: readonly ReadTableRow[], expected: readonly ReadTableRow[]): string[] {
  const nameOf = (row: ReadTableRow) => row.Name ?? "";
  const problems = orderProblems(read.map(nameOf), expected.map(nameOf)).map((problem) => `${table}: ${problem}`);

  for (const wanted of expected) {
    const shown = read.find((row) => nameOf(row) === nameOf(wanted));

    if (shown === undefined) continue;
    for (const column of new Set([...Object.keys(wanted), ...Object.keys(shown)])) {
      if (shown[column] !== wanted[column]) {
        problems.push(
          `${table}: ${column} of ${nameOf(wanted)} reads ${JSON.stringify(shown[column])}, expected ${JSON.stringify(wanted[column])}`,
        );
      }
    }
  }
  return problems;
}

/** What differs between the two tables of a class and their expectation, cell by cell (P16). */
export function classTablesProblems(read: ReadClassTables, expected: ReadClassTables): string[] {
  const headings = Object.keys(read.variables);
  const wanted = Object.keys(expected.variables);

  return [
    ...(JSON.stringify(headings) === JSON.stringify(wanted)
      ? []
      : [`Variables: the headings read ${JSON.stringify(headings)}, expected ${JSON.stringify(wanted)}`]),
    ...wanted
      .filter((heading) => headings.includes(heading))
      .flatMap((heading) =>
        tableProblems(
          heading === "" ? "Variables" : `Variables, ${heading}`,
          read.variables[heading] ?? [],
          expected.variables[heading] ?? [],
        ),
      ),
    ...tableProblems("Patches", read.patches, expected.patches),
  ];
}

// The columns whose words are never cut, and the one that gives way before the Name does (P16): Applies to gives its room
// too, and its lines wrap in what is left, the names of the classes with them.
const NEVER_CUT = { variables: ["Required", "Type", "Conflict"], patches: ["Form", "Enabled", "Applies to"] } as const;
const GIVES_WAY = { variables: "Defined by", patches: "Applies to" } as const;

// Two widths of a layout, which are no whole numbers, differ when a pixel or more is between them.
const PIXEL = 1;

/**
 * What breaks P16 in the boxes of the tables at the widths at which they were read, widest first: a drawer that scrolls
 * sideways, a floor that is not the measured one, a table that scrolls down to its floor or does not under it, a step that
 * comes before the one that gives way first, and a word that is never cut found cut, as those of a line of Applies to
 * that does not wrap. The last width is one under the floor, where the columns have the widths that they have at it: a
 * column that gives way is at its least there, and what comes after it in the order of P16 may give way only once it is.
 */
export function tableBoxesProblems(
  reads: readonly { readonly width: number; readonly boxes: readonly ReadTableBoxes[] }[],
): string[] {
  const problems: string[] = [];
  const labels = [...new Set(reads.flatMap(({ boxes }) => boxes.map(({ label }) => label)))];

  if (labels.length === 0) return ["No table was read"];
  for (const label of labels) {
    const kind = label === "Patches" ? "patches" : "variables";
    const first = GIVES_WAY[kind];
    const least = Math.min(
      ...reads.flatMap(({ boxes }) => boxes.filter((box) => box.label === label).map((box) => box.widths[first] ?? 0)),
    );

    for (const [place, { width, boxes }] of reads.entries()) {
      const box = boxes.find((each) => each.label === label);
      const at = `${label} at ${width} px`;

      if (box === undefined) {
        problems.push(`${at}: not shown`);
        continue;
      }

      const { boxWidth, scrollWidth, floor, widths, cut, versionShown } = box;
      const scrolls = scrollWidth > boxWidth + PIXEL;
      const sizes = `a box of ${boxWidth} px, a floor of ${floor} px`;

      if (box.drawerScrolls) {
        const past = box.pastDrawer ?? [];

        problems.push(`${at}: the drawer scrolls sideways${past.length === 0 ? "" : ` for ${past.join("; ")}`}`);
      }
      if (floor === 0) problems.push(`${at}: the table has no floor`);
      else if (Math.abs(floor - TABLE_FLOORS[kind]) > PIXEL) {
        problems.push(`${at}: a floor of ${floor} px, and ${TABLE_FLOORS[kind]} px was measured`);
      }
      // The drawer opens at the widest of the widths, where a table that scrolled would have too wide a floor.
      if (place === 0 && floor > boxWidth) problems.push(`${at}: the floor is wider than the box: ${sizes}`);
      if (boxWidth >= floor && scrolls) problems.push(`${at}: the table scrolls sideways above its floor: ${sizes}`);
      if (boxWidth < floor - PIXEL && !scrolls) {
        problems.push(`${at}: the table does not scroll sideways under its floor: ${sizes}`);
      }
      for (const column of NEVER_CUT[kind]) {
        if (cut.includes(column)) problems.push(`${at}: a word of ${column} is cut`);
      }
      if (cut.includes("Name")) {
        if (versionShown) problems.push(`${at}: a Name is cut while an apiVersion is shown`);
        if ((widths[first] ?? 0) > least + PIXEL) {
          problems.push(`${at}: a Name is cut while ${first} has ${widths[first]} px, and ${least} px at its least`);
        }
      }
    }

    const widest = reads[0]?.boxes.find((each) => each.label === label);

    if (
      widest !== undefined &&
      widest.boxWidth > widest.floor + PIXEL &&
      (widest.widths[first] ?? 0) <= least + PIXEL
    ) {
      problems.push(`${label}: ${first} does not give way: it has ${least} px at every width`);
    }
  }
  return problems;
}

const written = (value: unknown) => (value === undefined ? "nothing" : JSON.stringify(value));

/** What differs between the section Topology of a Cluster and its expectation, row by row and part by part (P11, P12). */
export function topologyProblems(state: string, read: ReadTopology | undefined, expected: ReadTopology): string[] {
  if (read === undefined) return [`${state}: the details show no section Topology`];

  const { parts, ...rows } = expected;
  const { parts: shownParts, ...shownRows } = read;
  const differs = (what: string, shown: object, wanted: object) =>
    [...new Set([...Object.keys(wanted), ...Object.keys(shown)])].flatMap((row) => {
      const [one, other] = [shown, wanted].map((each) => written((each as Record<string, unknown>)[row]));

      return one === other ? [] : [`${state}: ${row} of ${what} reads ${one}, expected ${other}`];
    });
  const partOf = ({ kind, name }: ReadTopologyPart) => `${kind} ${name}`;

  return [
    ...differs("the section Topology", shownRows, rows),
    ...orderProblems(shownParts.map(partOf), parts.map(partOf)).map((problem) => `${state}: the part ${problem}`),
    ...parts.flatMap((part) => {
      const shown = shownParts.find((each) => partOf(each) === partOf(part));

      return shown === undefined ? [] : differs(`the part ${partOf(part)}`, shown, part);
    }),
  ];
}

// The path of a request, or its whole address when it is none that parses.
function pathOf({ url }: RecordedRequest): string {
  return URL.canParse(url) ? new URL(url).pathname : url;
}

const KUBEADM_TEMPLATES =
  /\/(?:controlplane\.cluster\.x-k8s\.io\/[^/]+\/(?:namespaces\/[^/]+\/)?kubeadmcontrolplanetemplates|bootstrap\.cluster\.x-k8s\.io\/[^/]+\/(?:namespaces\/[^/]+\/)?kubeadmconfigtemplates)(?:\/|$)/;
const KUBEADM_DEFINITIONS =
  /\/customresourcedefinitions\/(?:kubeadmcontrolplanetemplates\.controlplane|kubeadmconfigtemplates\.bootstrap)\.cluster\.x-k8s\.io(?:\/|$)/;

/**
 * The requests that the page of the ClusterClasses must never send, of any verb: those for the
 * KubeadmControlPlaneTemplates and for the KubeadmConfigTemplates, at any version, and those for a definition of the two
 * by its name (SPEC-0012, "Safety").
 */
export function kubeadmTemplateRequests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return requests.filter((request) => {
    const path = pathOf(request);

    return KUBEADM_TEMPLATES.test(path) || KUBEADM_DEFINITIONS.test(path);
  });
}

/**
 * The requests for the definition of a template, of an infrastructure, a bootstrap or a control plane provider, by its
 * name, which no part of the page asks for (P13, "Safety").
 */
export function templateDefinitionRequests<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return requests.filter((request) =>
    /\/customresourcedefinitions\/[^/]*templates\.(?:infrastructure|bootstrap|controlplane)\.cluster\.x-k8s\.io(?:\/|$)/.test(
      pathOf(request),
    ),
  );
}

/**
 * The requests for a definition by its name, of any kind: none may come from the page of the ClusterClasses, whose links
 * need no definition, for a user who may not list them (P13).
 */
export function definitionRequestsByName<T extends RecordedRequest>(requests: readonly T[]): T[] {
  return requests.filter((request) => /\/customresourcedefinitions\/[^/]+/.test(pathOf(request)));
}

/**
 * The marked texts that the sets of P15 carry in the schemas, in the patches and in the values of the variables
 * ("Safety"), read from the files: every text of the objects that begins as a marked text does.
 */
export function markedTextsOf(objects: readonly KubeObject[]): string[] {
  return [...new Set(JSON.stringify(objects).match(/never-shown-[a-z0-9-]+/g) ?? [])].sort();
}

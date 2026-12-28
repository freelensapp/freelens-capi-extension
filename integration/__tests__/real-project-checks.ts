/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions of the real tier compare (SPEC-0004, "With the real project", `clusters-real.tests.ts` and
// `clusters-sveltos.tests.ts`; SPEC-0005, "With the real project", `cluster-tree-real.tests.ts`), as pure functions,
// which their unit test checks with no cluster: the row of a Cluster that `clusterctl describe cluster` prints, the
// counters that the details of the extension show, the row that those counters give, summed as the project sums them
// (SPEC-0001, R4.21, R4.22), the lists of the Clusters that the page of the Sveltos extension sends without a watch,
// the tree that the tool prints of a Cluster with every row of an object shown, against the tree of the extension,
// the ClusterClass that `kubectl get clusterclasses` prints, with its Clusters, the names of its variables and of its
// patches and the parts of the topologies, against the page of the ClusterClasses and the details of a class and of a
// Cluster (SPEC-0012, "With the real project", `cluster-classes-real.tests.ts`), and
// the Machines that `kubectl get machines --output wide` prints, against the list and the details of the Machines, with
// the time of the certificates of a control plane Machine (SPEC-0008, "With the real project",
// `machines-real.tests.ts`), a MachinePool as kubectl reads it with a jsonpath, against its row, its Machines, its
// health and the end of a scale of it (SPEC-0010, "With the real project", `machine-pools-real.tests.ts`), the
// MachineDeployment and its MachineSets that kubectl and the tool print, against their rows, the details and the
// section Rollout, with each step of a rollout and its end (SPEC-0009, "With the real project",
// `machine-deployments-real.tests.ts`), and a KubeadmControlPlane as kubectl reads it and its Machines with jsonpaths,
// and as clusterctl prints it, against its row, its details, its Members and their certificates (SPEC-0011, "With the
// real project", `control-planes-real.tests.ts`), and a MachineHealthCheck as kubectl reads it with a jsonpath, against
// its row, with what is left of a remediation of one of its targets (SPEC-0013, "With the real project",
// `machine-health-checks-real.tests.ts`). Its name does not match `*.tests.ts`, so Vitest does not collect it as a
// session.

// The cells of the row of a Cluster in the table of `clusterctl describe cluster`: REPLICAS, the current of the
// desired Machines, AVAILABLE, READY and UP TO DATE, and the STATUS and REASON of its `Available` (R4.21, R4.22).
export interface DescribedCluster {
  readonly replicas: string;
  readonly available: string;
  readonly ready: string;
  readonly upToDate: string;
  readonly status: string;
  readonly reason: string;
}

// The escape sequences of the colors of a terminal, which clusterctl writes only to one.
const COLORS = /\u001b\[[0-9;]*m/g;

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// The row of a Cluster in what `clusterctl describe cluster` prints: the line whose name is `Cluster <namespace>/<name>`,
// then the version of its topology when it has one, then its cells, at least two spaces apart, the table having no
// border (R4.21, R4.24, R4.25); undefined when no line is the row of that Cluster, or when one of its cells is not
// written yet. clusterctl leaves a cell empty, with no mark in its place, when no part writes its counter (R4.22),
// and the status when it shows the conditions of the Cluster in rows of their own (R4.28), which the scripts do not
// ask for: the cells after an empty one then move to the left, and the cell of the status holds no longer True,
// False or Unknown.
export function describedCluster(output: string, namespace: string, name: string): DescribedCluster | undefined {
  const row = new RegExp(`^Cluster ${escaped(`${namespace}/${name}`)}(?:, \\S+)?(?= {2,})(.*)$`);

  for (const line of output.replaceAll(COLORS, "").split("\n")) {
    const found = row.exec(line.trim());

    if (found === null) continue;

    const [replicas, available, ready, upToDate, status, reason] = found[1].trim().split(/ {2,}/);

    return /^(True|False|Unknown)$/.test(status ?? "") && reason
      ? { replicas, available, ready, upToDate, status, reason }
      : undefined;
  }
  return undefined;
}

// The counters of the control plane or of the workers, from the value of their item in the details of the extension:
// each count with its label, such as `3 desired`, or `N/A up to date` for one not written, separated by commas. A
// part that is not a count with its label is refused: the text of the whole item of the drawer is its name and its
// value with nothing between them, `Machines1 desired, ...`, as the host renders it (drawer-item.tsx:47-48, at
// `v2.2.0`), and its first count would otherwise be lost.
export function countersOf(text: string): Map<string, number | undefined> {
  const counters = new Map<string, number | undefined>();

  for (const part of text.split(",")) {
    if (part.trim() === "") continue;

    const counter = /^\s*(\d+|N\/A) (.+?)\s*$/.exec(part);

    if (!counter) {
      throw new Error(`"${part.trim()}" of "${text}" is not a count with its label: read the value of the item alone`);
    }
    counters.set(counter[2], counter[1] === "N/A" ? undefined : Number(counter[1]));
  }
  return counters;
}

// The sum of a counter of the control plane and of the workers, as clusterctl sums it: a counter not written counts as
// zero, and the cell is empty when neither part writes it (R4.22).
function sum(controlPlane: Map<string, number | undefined>, workers: Map<string, number | undefined>, label: string) {
  const one = controlPlane.get(label);
  const other = workers.get(label);

  return one === undefined && other === undefined ? "" : String((one ?? 0) + (other ?? 0));
}

// The counters of the row of a Cluster that the counters of its control plane and of its workers give, as the
// project sums them: REPLICAS the current of the desired, and AVAILABLE, READY and UP TO DATE (R4.22).
export function summedCounters(
  controlPlane: Map<string, number | undefined>,
  workers: Map<string, number | undefined>,
): Pick<DescribedCluster, "replicas" | "available" | "ready" | "upToDate"> {
  const current = sum(controlPlane, workers, "current");
  const desired = sum(controlPlane, workers, "desired");

  return {
    replicas: current === "" && desired === "" ? "" : `${current || "0"}/${desired || "0"}`,
    available: sum(controlPlane, workers, "available"),
    ready: sum(controlPlane, workers, "ready"),
    upToDate: sum(controlPlane, workers, "up to date"),
  };
}

// The status and the reason of `Available`, from the line of the summary of the details: `Available: <status>, <reason>`.
export function summaryOf(text: string): { status: string; reason: string } | undefined {
  const summary = /^Available: (\S+), (\S+)/.exec(text.trim());

  return summary === null ? undefined : { status: summary[1], reason: summary[2] };
}

// A request of the renderer, as the sessions record it: its method, its address, and when the session saw it go.
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly at: number;
}

// The lists of the Clusters at `v1beta1`, the version that the Sveltos extension reads, in a namespace or over the
// whole cluster, without a watch, that the renderer sent from `from` to `to`, both included: such as the reloads that
// the page of the Sveltos extension makes every 30 seconds, whatever changed (freelens-sveltos-extension:
// src/renderer/api/subscribe-stores.ts:4, 54-62). An update that the page shows with none of them between the write
// and the moment it shows came through a watch.
export function clusterListsBetween(requests: readonly RecordedRequest[], from: number, to: number): RecordedRequest[] {
  return requests.filter((request) => {
    if (request.method !== "GET" || request.at < from || request.at > to || !URL.canParse(request.url)) return false;

    const address = new URL(request.url);

    return (
      !address.searchParams.has("watch") &&
      /^(?:\/api-kube)?\/apis\/cluster\.x-k8s\.io\/v1beta1\/(?:namespaces\/[^/]+\/)?clusters$/.test(address.pathname)
    );
  });
}

// The tree of a Cluster (SPEC-0005, "With the real project")

// The flags with which the session of the tree runs `clusterctl describe cluster`: every MachineSet, the templates that
// the tool shows, under a node of their own, the ClusterResourceSets, every infrastructure machine and bootstrap config,
// and every Machine on a row of its own (SPEC-0001, R4.2, R4.10, R4.14, R4.18, R4.20).
export const TREE_FLAGS: readonly string[] = [
  "--show-machinesets",
  "--show-templates",
  "--show-resourcesets",
  "--echo",
  "--grouping=false",
];

// The columns of the table of the tool, in their order (R4.21).
const COLUMNS = ["NAME", "REPLICAS", "AVAILABLE", "READY", "UP TO DATE", "STATUS", "REASON", "SINCE", "MESSAGE"];

// The characters of the prefix of the tree that the tool draws before a name, two for each level
// (internal/util/tree/tree.go:48-51).
const PREFIX = /^[\u2502\u251c\u2514\u2500 ]*/;

// An object that a row of the tool names: `Kind namespace/name`, then `, <version>` for a Cluster with a topology, a
// control plane, a MachineDeployment, a MachineSet, a MachinePool and a Machine, after `!! DELETED !!` for an object
// with a deletion timestamp (R4.24, R4.25).
export interface DescribedObject {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly version: string | undefined;
  readonly deleted: boolean;
}

// A row of the tree that the tool prints: its depth from its prefix, the object that it names or the name of a virtual
// node, `Workers`, `ClusterResourceSets`, `Templates` or `Other`, the index of the row of the node above it, and its
// cells (R4.22).
export interface DescribedRow {
  readonly depth: number;
  readonly object: DescribedObject | undefined;
  readonly virtual: string | undefined;
  readonly parent: number | undefined;
  readonly replicas: string;
  readonly available: string;
  readonly ready: string;
  readonly upToDate: string;
  readonly status: string;
  readonly reason: string;
}

const DELETED = "!! DELETED !! ";
const OBJECT_NAME = /^(\S+) ([^/\s]+)\/([^,\s]+)(?:, (\S+))?$/;

function objectOfName(name: string): DescribedObject | undefined {
  const deleted = name.startsWith(DELETED);
  const found = OBJECT_NAME.exec(deleted ? name.slice(DELETED.length) : name);

  return found === null
    ? undefined
    : { kind: found[1], namespace: found[2], name: found[3], version: found[4], deleted };
}

// The rows of the tree that the tool prints, from its table: the cells of a row are read at the places of the titles
// of its header, since a cell that the tool leaves empty has no mark in its place (R4.22); a row that the tool adds for
// a message that it wraps holds only the prefix of the tree in its cell NAME, and is no row of an object (R4.26).
export function describedTree(output: string): DescribedRow[] {
  const lines = output.replaceAll(COLORS, "").split("\n");
  const header = lines.findIndex((line) => line.startsWith("NAME") && line.includes("REPLICAS"));

  if (header === -1) return [];

  const starts: number[] = [];

  for (const title of COLUMNS) {
    const at = lines[header].indexOf(title, starts.length === 0 ? 0 : starts[starts.length - 1] + 1);

    if (at === -1) throw new Error(`The header of the table of the tool has no column ${title}: ${lines[header]}`);
    starts.push(at);
  }

  const cell = (line: string, column: number) => line.slice(starts[column], starts[column + 1]).trim();
  const rows: DescribedRow[] = [];
  // The index of the last row at each depth, for the node above a row.
  const last: number[] = [];

  for (const line of lines.slice(header + 1)) {
    const named = line.slice(0, starts[1]);
    const prefix = PREFIX.exec(named)?.[0] ?? "";
    const name = named.slice(prefix.length).trim();

    if (name === "") continue;

    const depth = prefix.length / 2;
    const object = objectOfName(name);

    last[depth] = rows.length;
    last.length = depth + 1;
    rows.push({
      depth,
      object,
      virtual: object === undefined ? name : undefined,
      parent: depth === 0 ? undefined : last[depth - 1],
      replicas: cell(line, 1),
      available: cell(line, 2),
      ready: cell(line, 3),
      upToDate: cell(line, 4),
      status: cell(line, 5),
      reason: cell(line, 6),
    });
  }
  return rows;
}

// A node of the tree of the extension as the session reads it, every node expanded: its identity, which names the
// group, the kind and the name of an object, its depth under the Cluster, and the identity of the node above it.
export interface ReadNode {
  readonly id: string;
  readonly depth: number;
  readonly parent: string | undefined;
}

// The group, the kind and the name of the object of a node, from its identity, `<group>/<Kind>/<name>`, or
// `<group>/<Kind>/<namespace>/<name>` for the class in another namespace; nothing for a virtual node, the node of a kind
// or an entry of a binding (SPEC-0005, P2).
export function objectOfNode(id: string): { group: string; kind: string; name: string } | undefined {
  if (/^(?:virtual|kind|entry):/.test(id)) return undefined;

  const parts = id.split("/");

  return parts.length < 3 ? undefined : { group: parts[0], kind: parts[1], name: parts[parts.length - 1] };
}

// The virtual nodes of the tool that the tree reads as its own (SPEC-0005, "With the real project", 1).
const VIRTUAL_NODES: Readonly<Record<string, string>> = {
  Workers: "virtual:workers",
  ClusterResourceSets: "virtual:add-ons",
};

// Whether a node that the tool does not print is of a kind that the tool leaves out (step 3): the ClusterClass
// (R4.31); the node Health checks and its MachineHealthChecks, which the tool never reads (R4.4, R4.5); the binding,
// which it reads to name the ClusterResourceSets and prints as no row (R4.4, R4.10); the resources under each
// ClusterResourceSet, which it never reads (R4.10); and a template that only a MachineSet names, which it shows under no
// MachineSet, with the node Templates that holds it (R4.20).
function leftOutByTheTool(node: ReadNode): boolean {
  const object = objectOfNode(node.id);

  if (node.id === "virtual:health-checks" || node.id.startsWith("entry:")) return true;
  if (node.id.startsWith("virtual:templates:cluster.x-k8s.io/MachineSet/")) return true;
  if (node.parent?.startsWith("virtual:templates:cluster.x-k8s.io/MachineSet/")) return true;
  return (
    object !== undefined &&
    ((object.group === "cluster.x-k8s.io" && ["ClusterClass", "MachineHealthCheck"].includes(object.kind)) ||
      (object.group === "addons.cluster.x-k8s.io" && object.kind === "ClusterResourceSetBinding"))
  );
}

// What differs between the tree that the tool prints and the tree of the extension (SPEC-0005, "With the real
// project", 1 and 3): a row of an object that is no node of the tree, with its kind and its name, or that sits under
// another node or at another depth; a virtual node of the tool that the tree does not have; and a node of the tree that
// the tool does not print and does not leave out. A row under the virtual node Other of the tool sits where P7 places
// it, under Workers, the virtual node Control plane or Other objects, so its node above it and its depth are not
// compared, nor the depth of the rows under it. Empty when they agree.
export function treeDifferences(described: readonly DescribedRow[], nodes: readonly ReadNode[]): string[] {
  const differences: string[] = [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const mapped: (string | undefined)[] = [];
  const underOther = (index: number): boolean => {
    for (let at = described[index].parent; at !== undefined; at = described[at].parent) {
      if (described[at].virtual === "Other") return true;
    }
    return false;
  };
  const said = (row: DescribedRow) =>
    row.object === undefined ? `the virtual node ${row.virtual}` : `${row.object.kind} ${row.object.name}`;

  described.forEach((row, index) => {
    const parent = row.parent === undefined ? undefined : mapped[row.parent];

    if (row.object !== undefined) {
      const { kind, name } = row.object;
      const found = nodes.filter((node) => {
        const object = objectOfNode(node.id);

        return object?.kind === kind && object.name === name;
      });

      if (found.length !== 1) {
        mapped.push(undefined);
        differences.push(`clusterctl prints ${kind} ${name}, of which the tree has ${found.length} nodes`);
        return;
      }
      mapped.push(found[0].id);
    } else if (row.virtual === "Templates") {
      mapped.push(parent === undefined ? undefined : `virtual:templates:${parent}`);
    } else if (row.virtual === "Other") {
      mapped.push(undefined);
      return;
    } else {
      mapped.push(VIRTUAL_NODES[row.virtual ?? ""]);
      if (mapped[index] === undefined) {
        differences.push(`clusterctl prints ${said(row)}, which the tree does not read as a node of its own`);
        return;
      }
    }

    const id = mapped[index];
    const node = id === undefined ? undefined : byId.get(id);

    if (node === undefined) {
      differences.push(`clusterctl prints ${said(row)}, which the tree has no node of`);
      return;
    }
    if (underOther(index)) {
      if (row.parent !== undefined && described[row.parent].virtual !== "Other" && node.parent !== parent) {
        differences.push(`${said(row)} sits under ${node.parent}, and under ${parent} in clusterctl`);
      }
      return;
    }
    if (node.parent !== parent)
      differences.push(`${said(row)} sits under ${node.parent}, and under ${parent} in clusterctl`);
    if (node.depth !== row.depth)
      differences.push(`${said(row)} is at depth ${node.depth}, and ${row.depth} in clusterctl`);
  });

  const printed = new Set(mapped.filter((id): id is string => id !== undefined));

  for (const node of nodes) {
    if (!printed.has(node.id) && !leftOutByTheTool(node)) {
      differences.push(`the tree has ${node.id} under ${node.parent}, which clusterctl does not print`);
    }
  }
  return differences;
}

// The type of the condition that the tool shows on the row of an object: `Available` on a Cluster, a
// MachineDeployment and a control plane, a row under the Cluster with a version, else `Ready`; none on a MachineSet
// and a MachinePool, whose rows show no status (R4.22, R4.23, R4.33).
export function describedConditionType(row: DescribedRow, rows: readonly DescribedRow[]): string | undefined {
  const object = row.object;

  if (object === undefined || ["MachineSet", "MachinePool"].includes(object.kind)) return undefined;
  if (object.kind === "Cluster" && row.depth === 0) return "Available";
  if (object.kind === "MachineDeployment") return "Available";

  const parent = row.parent === undefined ? undefined : rows[row.parent];

  return parent?.depth === 0 && object.version !== undefined ? "Available" : "Ready";
}

// The condition that the summary of the details of a node gives: `<type>: <status>, <reason>`.
export function summaryConditionOf(text: string): { type: string; status: string; reason: string } | undefined {
  const summary = /^(\S+): (\S+), (\S+)/.exec(text.trim());

  return summary === null ? undefined : { type: summary[1], status: summary[2], reason: summary[3] };
}

// The counters of the tooltip of the cell Replicas of a node, each line `<Label>: <n> Machines`, or `N/A, not written
// yet`, by their labels in lower case: desired, current, ready, available and up to date.
export function replicaCountersOf(lines: readonly string[]): Map<string, number | undefined> {
  const counters = new Map<string, number | undefined>();

  for (const line of lines) {
    const counter = /^(Desired|Current|Ready|Available|Up to date): (?:(\d+) Machines?|N\/A)/.exec(line.trim());

    if (counter !== null)
      counters.set(counter[1].toLowerCase(), counter[2] === undefined ? undefined : Number(counter[2]));
  }
  return counters;
}

// What differs between the counters of a row of the tool, REPLICAS the current of the desired, AVAILABLE, READY and UP
// TO DATE, and those of the tooltip of the cell Replicas of its node (SPEC-0005, "With the real project", 2).
export function countersDifferences(row: DescribedRow, counters: ReadonlyMap<string, number | undefined>): string[] {
  const written = (label: string) => {
    const value = counters.get(label);

    return value === undefined ? "" : String(value);
  };
  const view = {
    replicas: `${written("current")}/${written("desired")}`,
    available: written("available"),
    ready: written("ready"),
    upToDate: written("up to date"),
  };
  const name = row.object === undefined ? String(row.virtual) : `${row.object.kind} ${row.object.name}`;

  return (["replicas", "available", "ready", "upToDate"] as const)
    .filter((cell) => view[cell] !== row[cell])
    .map((cell) => `${name}: ${cell} ${view[cell] || "nothing"} in the tree, ${row[cell] || "nothing"} in clusterctl`);
}

// A row of the table that `clusterctl upgrade plan` prints of the providers of a management group: its name, its
// namespace, its type and its current version, the first four columns (SPEC-0006, "With the real project", 1; C3).
export interface PlannedProvider {
  readonly name: string;
  readonly namespace: string;
  readonly type: string;
  readonly version: string;
}

// The rows of the tables of the standard output of `clusterctl upgrade plan`: the lines before the header of a table
// skipped, each row up to the blank line that ends its table; no cell of the first four holds a space.
export function upgradePlanRows(output: string): PlannedProvider[] {
  const rows: PlannedProvider[] = [];
  let inTable = false;

  for (const line of output.replaceAll(COLORS, "").split("\n")) {
    if (/^NAME\s+NAMESPACE\s+TYPE\s+CURRENT VERSION\b/.test(line)) {
      inTable = true;
      continue;
    }
    if (line.trim() === "") {
      inTable = false;
      continue;
    }
    if (!inTable) continue;

    const [name, namespace, type, version] = line.trim().split(/\s+/);

    if (name !== undefined && namespace !== undefined && type !== undefined && version !== undefined) {
      rows.push({ name, namespace, type, version });
    }
  }
  return rows;
}

// The ClusterClasses and the topologies (SPEC-0012, "With the real project")

// The table that kubectl prints, each cell read by the column that the header names. kubectl aligns its columns, at
// least three spaces apart, and a title or a cell may hold a single space, such as `NODE NAME` or the OS image, so a
// column starts where its title starts in the header and ends where the next one starts, whatever the widths; a cell
// that kubectl leaves empty has no mark in its place. A header that lacks a column of the definition at `v1beta2`, as
// that of another version would, is refused with the header; no header, as for a namespace with no object, whose words
// kubectl writes on its standard error, gives no row. Every field but the name may be empty. A definition may give two
// columns one title, as that of MachineDeployment gives AVAILABLE to a condition and then to a count: a field takes the
// first column of its title, or the one that its place says, from 1, `["AVAILABLE", 2]`.
function kubectlTable<Field extends string>(
  output: string,
  titled: Readonly<Record<Field, string | readonly [title: string, place: number]>>,
): ({ readonly name: string } & Readonly<Record<Field, string | undefined>>)[] {
  const lines = output.replaceAll(COLORS, "").split("\n");
  const header = lines.findIndex((line) => /^NAME\s/.test(line));

  if (header === -1) return [];

  const titles = [...lines[header].matchAll(/\S+(?: \S+)*/g)].map((found) => ({
    title: found[0],
    start: found.index,
  }));
  const startOf = (column: string | readonly [title: string, place: number]): number => {
    const [title, place] = typeof column === "string" ? [column, 1] : column;
    const found = titles.flatMap((each, index) => (each.title === title ? [index] : []))[place - 1];

    if (found === undefined) {
      throw new Error(
        `The table of kubectl has no column ${title}${place === 1 ? "" : ` number ${place}`}: ${lines[header]}`,
      );
    }
    return found;
  };
  const columns = (Object.entries(titled) as [Field, string | readonly [string, number]][]).map(
    ([field, title]) => [field, startOf(title)] as const,
  );
  const name = startOf("NAME");
  const cell = (line: string, column: number): string | undefined => {
    const text = line.slice(titles[column].start, titles[column + 1]?.start).trim();

    return text === "" || text === "<none>" || text === "<nil>" ? undefined : text;
  };

  return lines.slice(header + 1).flatMap((line) => {
    const named = cell(line, name);

    return named === undefined
      ? []
      : [
          {
            name: named,
            ...(Object.fromEntries(columns.map(([field, column]) => [field, cell(line, column)])) as Record<
              Field,
              string | undefined
            >),
          },
        ];
  });
}

// A row of the table that `kubectl get clusterclasses.v1beta2.cluster.x-k8s.io` prints in a namespace: the status of
// `VariablesReady` and the age (api/core/v1beta2/clusterclass_types.go:72-74). A cell whose path finds nothing in the
// object is undefined.
export interface PrintedClusterClass {
  readonly name: string;
  readonly variablesReady: string | undefined;
  readonly age: string | undefined;
}

// The ClusterClasses of the table that kubectl prints.
export function printedClusterClasses(output: string): PrintedClusterClass[] {
  return kubectlTable(output, { variablesReady: "VARIABLES READY", age: "AGE" });
}

const AGE_UNITS: Readonly<Record<string, number>> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
  y: 365.2425 * 24 * 60 * 60,
};

// The ages, in seconds, that a text such as `45s`, `9m12s`, `3h` or `2d5h` may stand for, from the first up to the
// second, which it no longer holds: kubectl and the list both cut an age at a unit that grows with it, so that the text
// says an interval and no instant. An age between two hours and eight has its minutes, but for a whole hour, where they
// are not written; the interval of `3h` is an hour long all the same, the longest that the text may stand for. Undefined
// for a text that is no age.
export function ageBounds(text: string): readonly [number, number] | undefined {
  const written = text.trim();

  if (!/^(?:\d+[smhdy])+$/.test(written)) return undefined;

  const parts = [...written.matchAll(/(\d+)([smhdy])/g)].map(([, count, unit]) => ({
    seconds: Number(count) * AGE_UNITS[unit],
    unit: AGE_UNITS[unit],
  }));
  const from = parts.reduce((sum, { seconds }) => sum + seconds, 0);

  return [from, from + parts[parts.length - 1].unit];
}

// What the row of a ClusterClass shows of what kubectl prints of it.
export interface ListedClusterClass {
  readonly name: string;
  readonly health: string;
  readonly age: string;
}

// The words of the Condition that the status of `VariablesReady` may give: another condition of a class that is an issue
// leaves True as Degraded, and no status is Unknown (SPEC-0003, "The rule of each kind", ClusterClass).
function wordsOfVariablesReady(status: string | undefined): readonly string[] {
  if (status === "True") return ["Healthy", "Degraded"];
  return status === "False" ? ["Unhealthy"] : ["Unknown"];
}

// What differs between a ClusterClass that kubectl prints and its row, empty when they agree: the Condition against its
// Variables Ready, and the two ages, which agree when one age may stand behind both texts.
export function clusterClassDifferences(printed: PrintedClusterClass, listed: ListedClusterClass): string[] {
  const differences: string[] = [];
  const words = wordsOfVariablesReady(printed.variablesReady);
  const [kubectl, view] = [ageBounds(printed.age ?? ""), ageBounds(listed.age)];

  if (printed.name !== listed.name) {
    differences.push(`the row is of ${listed.name}, and kubectl prints ${printed.name}`);
  }
  if (!words.includes(listed.health)) {
    differences.push(
      `the Condition of ${printed.name} is ${listed.health}, and kubectl prints Variables Ready ${printed.variablesReady ?? "with no value"}`,
    );
  }
  if (kubectl === undefined || view === undefined || kubectl[0] >= view[1] || view[0] >= kubectl[1]) {
    differences.push(`the Age of ${printed.name} is "${listed.age}", and kubectl prints "${printed.age ?? ""}"`);
  }
  return differences;
}

// The jsonpath of the class references of every Cluster, `spec.topology.classRef` alone with the address of the Cluster:
// a line of four fields for each, the last two empty for a Cluster with no topology and the namespace empty for one that
// names a class of its own (api/core/v1beta2/cluster_types.go, `ClusterClassRef`).
export const CLASS_REFERENCES_PATH =
  '{range .items[*]}{.metadata.namespace}{"|"}{.metadata.name}{"|"}{.spec.topology.classRef.namespace}{"|"}{.spec.topology.classRef.name}{"\\n"}{end}';

// The Clusters that use a class, each as `<namespace>/<name>`, from the lines of `CLASS_REFERENCES_PATH`: the class of a
// reference with no namespace is one of the namespace of its Cluster (SPEC-0012, P4). A line of another shape is
// refused.
export function clustersOfClass(output: string, namespace: string, name: string): string[] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .flatMap((line) => {
      const fields = line.trim().split("|");

      if (fields.length !== 4 || fields[0] === "" || fields[1] === "") {
        throw new Error(`"${line}" is not the class reference of a Cluster`);
      }

      const [clusterNamespace, cluster, classNamespace, className] = fields;

      return className === name && (classNamespace || clusterNamespace) === namespace
        ? [`${clusterNamespace}/${cluster}`]
        : [];
    });
}

// The names of a jsonpath that writes one on each line, in their order.
export function printedNames(output: string): string[] {
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

// What differs between the names that kubectl prints and those of a table of the details, empty when they agree: a name
// that is on one side alone, then the order. No name at all on the side of kubectl is a difference too, since the class
// of the real project has variables and patches, and a jsonpath that finds nothing prints nothing.
export function namesDifferences(what: string, printed: readonly string[], shown: readonly string[]): string[] {
  if (printed.length === 0) return [`kubectl prints no name of the ${what}`];

  const missing = printed.filter((name) => !shown.includes(name));
  const more = shown.filter((name) => !printed.includes(name));

  if (missing.length > 0 || more.length > 0) {
    return [
      ...missing.map((name) => `the table of the ${what} lacks ${name}`),
      ...more.map((name) => `the table of the ${what} shows ${name}, which kubectl does not print`),
    ];
  }
  return printed.join("\n") === shown.join("\n")
    ? []
    : [`the table of the ${what} reads ${shown.join(", ")}, and kubectl prints ${printed.join(", ")}`];
}

// The version on the row of a Cluster in what `clusterctl describe cluster` prints, that of its topology (R4.25);
// undefined when the table has no row of that Cluster or its row has no version.
export function describedVersion(output: string, namespace: string, name: string): string | undefined {
  return describedTree(output).find(
    ({ object }) => object?.kind === "Cluster" && object.namespace === namespace && object.name === name,
  )?.object?.version;
}

// An object behind a part of a topology, as kubectl reads it: its kind, the name under which the section shows it, that
// of the object for the control plane and that of its entry for the workers, `spec.version` or that of its template, and
// the versions of `status.versions`, empty before the project writes them.
export interface PrintedPart {
  readonly kind: string;
  readonly name: string;
  readonly version: string;
  readonly reported: readonly string[];
}

// The jsonpath of one or more objects of a part, a line for each: the path of its name, the path of its version, and the
// versions of its status.
export function partPath(name: string, version: string): string {
  return `{range .items[*]}{${name}}{"|"}{${version}}{"|"}{range .status.versions[*]}{.version}{" "}{end}{"\\n"}{end}`;
}

// The parts of the lines of `partPath`, of a kind. A line with no name or no version is refused: each object of a
// topology has both.
export function printedParts(kind: string, output: string): PrintedPart[] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const fields = line.trim().split("|");
      const [name, version, reported] = fields;

      if (fields.length !== 3 || !name || !version) throw new Error(`"${line}" is not a part of the kind ${kind}`);
      return { kind, name, version, reported: reported.split(" ").filter((each) => each !== "") };
    });
}

// A part as the table Parts shows it: its cell Versions, the version asked alone or "wanted <a>, reported <b>: <n>, <c>:
// <n>", and its stage, undefined while no upgrade is on (SPEC-0012, P11, P12).
export interface ShownPart {
  readonly kind: string;
  readonly name: string;
  readonly versions: string;
  readonly stage?: string | undefined;
}

// The versions of a cell of the table Parts, those reported without the count of each; undefined when the cell shows
// only the version asked, which says that no other one is reported.
export function shownVersions(text: string): { wanted: string; reported: readonly string[] | undefined } {
  const both = /^wanted (\S+), reported (.+)$/.exec(text.trim());

  return both === null
    ? { wanted: text.trim(), reported: undefined }
    : { wanted: both[1], reported: both[2].split(", ").map((each) => each.replace(/: \d+$/, "")) };
}

// The words of the stages that a part may be at (SPEC-0012, P12), by the version that it asks, that of the Cluster, and
// whether it reports another one than it asks. An entry of the workers is in progress when, and only when, it does; the
// control plane by its own activity, whatever it reports, which this comparison does not read.
function stagesOf(part: PrintedPart, asked: string, differs: boolean): readonly string[] {
  const workers = part.kind === "MachineDeployment" || part.kind === "MachinePool";

  if (workers && differs) return ["in progress"];
  return [
    ...(part.version === asked ? ["done"] : ["not yet", `at the step ${part.version}`]),
    ...(workers ? [] : ["in progress"]),
  ];
}

// What differs between the parts that kubectl reads of a topology and those of the section, empty when they agree, each
// by its kind and its name: the version asked, those reported, and the stage while an upgrade is on.
export function partsDifferences(
  asked: string,
  printed: readonly PrintedPart[],
  shown: readonly ShownPart[],
): string[] {
  const keyOf = ({ kind, name }: { kind: string; name: string }) => `${kind} ${name}`;
  const parts = new Map(shown.map((part) => [keyOf(part), part]));
  const known = new Set(printed.map(keyOf));
  const differences = shown
    .filter((part) => !known.has(keyOf(part)))
    .map((part) => `the section shows the part ${keyOf(part)}, which kubectl does not read`);

  for (const part of printed) {
    const found = parts.get(keyOf(part));

    if (found === undefined) {
      differences.push(`the section lacks the part ${keyOf(part)}`);
      continue;
    }

    const { wanted, reported } = shownVersions(found.versions);
    const differs = part.reported.some((version) => version !== part.version);

    if (wanted !== part.version) {
      differences.push(`the part ${keyOf(part)} asks ${wanted}, and its object ${part.version}`);
    }
    if (differs ? reported?.join(", ") !== part.reported.join(", ") : reported !== undefined) {
      differences.push(
        `the part ${keyOf(part)} shows "${found.versions}", and its object reports ${part.reported.join(", ") || "none"}`,
      );
    }
    if (found.stage !== undefined && !stagesOf(part, asked, differs).includes(found.stage)) {
      differences.push(
        `the stage of the part ${keyOf(part)} is "${found.stage}", and its object asks ${part.version} of ${asked} and reports ${part.reported.join(", ") || "none"}`,
      );
    }
  }
  return differences;
}

// The Machines (SPEC-0008, "With the real project")

// A row of the table that `kubectl get machines.v1beta2.cluster.x-k8s.io --output wide` prints in a namespace: a cell
// for each printer column of the definition of Machine at `v1beta2`, those of a priority above 0 among them, which
// `--output wide` adds (api/core/v1beta2/machine_types.go:801-814). A cell whose path finds nothing in the object is
// undefined: kubectl prints it empty, or as `<none>` or `<nil>`, the words of its printer for a cell with no value.
export interface WideMachine {
  readonly name: string;
  readonly cluster: string | undefined;
  readonly nodeName: string | undefined;
  readonly providerID: string | undefined;
  readonly failureDomain: string | undefined;
  readonly ready: string | undefined;
  readonly available: string | undefined;
  readonly upToDate: string | undefined;
  readonly internalIP: string | undefined;
  readonly externalIP: string | undefined;
  readonly osImage: string | undefined;
  readonly paused: string | undefined;
  readonly phase: string | undefined;
  readonly age: string | undefined;
  readonly version: string | undefined;
}

// The title of each column of the table, as kubectl writes the name of a printer column, in capitals, by the field of
// the row that holds its cell.
const WIDE_COLUMNS: Readonly<Record<Exclude<keyof WideMachine, "name">, string>> = {
  cluster: "CLUSTER",
  nodeName: "NODE NAME",
  providerID: "PROVIDER ID",
  failureDomain: "FAILURE DOMAIN",
  ready: "READY",
  available: "AVAILABLE",
  upToDate: "UP-TO-DATE",
  internalIP: "INTERNAL-IP",
  externalIP: "EXTERNAL-IP",
  osImage: "OS-IMAGE",
  paused: "PAUSED",
  phase: "PHASE",
  age: "AGE",
  version: "VERSION",
};

// The Machines of the table that kubectl prints, each cell by its column (`kubectlTable`); no Machine for a namespace with
// none.
export function wideMachines(output: string): WideMachine[] {
  return kubectlTable(output, WIDE_COLUMNS);
}

// A row of the list of the Machines, as the session reads it: the name, the Cluster, the Node, N/A with none, and the
// Version, the version wanted, or "wanted <a>, reported <b>" when the kubelet reports another (SPEC-0008, P4).
export interface ListedMachine {
  readonly name: string;
  readonly cluster: string;
  readonly node: string;
  readonly version: string;
}

// What the details of a Machine show of what kubectl prints of it: the addresses of the Node section, each
// `<type> <address>`, in their order; its provider ID and its failure domain; the OS image of its line of "Reports";
// and the phase of the Status section, each undefined where the details show none.
export interface DetailedMachine {
  readonly addresses: readonly string[];
  readonly providerID: string | undefined;
  readonly failureDomain: string | undefined;
  readonly osImage: string | undefined;
  readonly phase: string | undefined;
}

// The version wanted of a cell Version: the cell itself, or the first version of "wanted <a>, reported <b>".
function wantedOf(version: string): string {
  return /^wanted (\S+), reported /.exec(version)?.[1] ?? version;
}

// The first address of a type in the lines of the details, as the definition prints the first match of its path
// (`.status.addresses[?(@.type=="InternalIP")].address`).
function addressOf(addresses: readonly string[], type: string): string | undefined {
  const line = addresses.find((each) => each.startsWith(`${type} `));

  return line === undefined ? undefined : line.slice(type.length + 1).trim();
}

// What differs between the Machines that kubectl prints and those that the list shows, and, for each Machine whose
// details the session read, those details (SPEC-0008, "With the real project"): a Machine on one side alone; its
// Cluster, its Node, N/A in the list where kubectl prints none, and its version wanted, in the row; its InternalIP and
// ExternalIP, the first address of each type in the Node section, its provider ID, its failure domain, its OS image and
// its phase, in the details. Empty when they agree.
export function machineDifferences(
  wide: readonly WideMachine[],
  rows: readonly ListedMachine[],
  details: ReadonlyMap<string, DetailedMachine>,
): string[] {
  const differences: string[] = [];
  const listed = new Map(rows.map((row) => [row.name, row]));
  const printed = new Set(wide.map((machine) => machine.name));
  const said = (value: string | undefined) => (value === undefined ? "nothing" : `"${value}"`);

  for (const machine of wide) {
    const row = listed.get(machine.name);

    if (row === undefined) {
      differences.push(
        `kubectl prints the Machine ${machine.name} of ${machine.cluster ?? "no Cluster"}, which the list does not show`,
      );
      continue;
    }

    // Each value as the view and as kubectl give it, and where the view gives it.
    const cells: [string, string | undefined, string | undefined, "list" | "details"][] = [
      ["Cluster", row.cluster, machine.cluster, "list"],
      ["Node", row.node, machine.nodeName ?? "N/A", "list"],
      ["version", wantedOf(row.version), machine.version ?? "N/A", "list"],
    ];
    const shown = details.get(machine.name);

    if (shown !== undefined) {
      cells.push(
        ["InternalIP", addressOf(shown.addresses, "InternalIP"), machine.internalIP, "details"],
        ["ExternalIP", addressOf(shown.addresses, "ExternalIP"), machine.externalIP, "details"],
        ["provider ID", shown.providerID, machine.providerID, "details"],
        ["failure domain", shown.failureDomain, machine.failureDomain, "details"],
        ["OS image", shown.osImage, machine.osImage, "details"],
        ["phase", shown.phase, machine.phase, "details"],
      );
    }
    for (const [cell, view, tool, where] of cells) {
      if (view !== tool)
        differences.push(`${machine.name}: ${cell} ${said(view)} in the ${where}, ${said(tool)} in kubectl`);
    }
  }
  for (const row of rows) {
    if (!printed.has(row.name))
      differences.push(`the list shows the Machine ${row.name}, which kubectl does not print`);
  }
  return differences;
}

// The annotation that holds the time at which the certificates of a control plane Machine expire, which the
// KubeadmControlPlane writes on the KubeadmConfig of each of its Machines that has a Node, and which the Machine
// controller copies into `status.certificatesExpiryDate` (SPEC-0008, fact 8).
export const CERTIFICATES_EXPIRY = "machine.cluster.x-k8s.io/certificates-expiry";

// An instant of the date component of the host, an ISO 8601 time to the second with the offset of its time zone, or Z
// (freelens: packages/utility-features/utilities/src/date.ts:97-114, at `v2.2.0`).
const SHOWN_INSTANT = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})/;

// What differs between the time of the annotation of the certificates and the value of the row Expiry of the
// Certificates section, read from its text, the instant beside the time left: the same instant, in another time zone
// or not, agrees, and so does N/A, the value with no date, when the KubeadmConfig has no annotation, which the control
// plane writes only once the control plane is initialized and the Machine has a Node (fact 8). Undefined when they
// agree.
export function certificatesDifference(annotation: string | undefined, shown: string): string | undefined {
  const instant = SHOWN_INSTANT.exec(shown)?.[0];

  if (annotation === undefined || annotation.trim() === "") {
    return shown.trim() === "N/A"
      ? undefined
      : `The row Expiry shows "${shown.trim()}", while the KubeadmConfig has no annotation ${CERTIFICATES_EXPIRY}`;
  }

  const written = Date.parse(annotation.trim());

  if (Number.isNaN(written)) return `The annotation ${CERTIFICATES_EXPIRY} holds "${annotation}", which is not a time`;
  if (instant === undefined) return `The row Expiry shows no instant: "${shown.trim()}"`;
  return Date.parse(instant) === written
    ? undefined
    : `The row Expiry shows ${instant}, and the annotation ${CERTIFICATES_EXPIRY} ${annotation.trim()}`;
}

// The MachinePools (SPEC-0010, "With the real project")

// A MachinePool as the scripts read it with `kubectl get machinepools` and `MACHINE_POOL_PATH`: the replicas asked, the
// four counters of its status, the version wanted, the names of its node references, and what names its infrastructure
// pool and its entry in the topology of its Cluster. A field that the object does not hold is undefined, never 0.
export interface PrintedMachinePool {
  readonly name: string;
  readonly desired: number | undefined;
  readonly current: number | undefined;
  readonly ready: number | undefined;
  readonly available: number | undefined;
  readonly upToDate: number | undefined;
  readonly version: string | undefined;
  readonly nodes: readonly string[];
  readonly infrastructure: string | undefined;
  readonly topologyName: string | undefined;
}

// The jsonpath that gives a line for each MachinePool, its fields between bars, which no name of an object holds; the
// names of the node references come joined by spaces.
export const MACHINE_POOL_PATH = `{range .items[*]}${[
  "{.metadata.name}",
  "{.spec.replicas}",
  "{.status.replicas}",
  "{.status.readyReplicas}",
  "{.status.availableReplicas}",
  "{.status.upToDateReplicas}",
  "{.spec.template.spec.version}",
  "{.status.nodeRefs[*].name}",
  "{.spec.template.spec.infrastructureRef.name}",
  "{.metadata.labels.topology\\.cluster\\.x-k8s\\.io/pool-name}",
].join('{"|"}')}{"\\n"}{end}`;

// The MachinePools that kubectl prints with `MACHINE_POOL_PATH`. A line with another number of fields is refused.
export function printedMachinePools(output: string): PrintedMachinePool[] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const fields = line.split("|").map((field) => field.trim());

      if (fields.length !== 10) throw new Error(`Not a MachinePool of the jsonpath: "${line}"`);

      const count = (field: string) => (field === "" ? undefined : Number(field));
      const [name, desired, current, ready, available, upToDate, version, nodes, infrastructure, topologyName] = fields;

      return {
        name,
        desired: count(desired),
        current: count(current),
        ready: count(ready),
        available: count(available),
        upToDate: count(upToDate),
        version: version || undefined,
        nodes: nodes.split(/\s+/).filter((node) => node !== ""),
        infrastructure: infrastructure || undefined,
        topologyName: topologyName || undefined,
      };
    });
}

// The row of a MachinePool as the session reads it from the list: the text of its cells Replicas, Nodes and Version, the
// words of its activities, the lines of the tooltip of its Replicas cell, read with them in one call, and the names in
// the tooltip of its Nodes cell (SPEC-0010, P4), the first five.
export interface ShownMachinePool {
  readonly name: string;
  readonly replicas: string;
  readonly nodes: string;
  readonly version: string;
  readonly activities: readonly string[];
  readonly replicasLines: readonly string[];
  readonly nodeNames: readonly string[];
}

const REPLICA_COUNTERS = [
  ["Desired", "desired"],
  ["Current", "current"],
  ["Ready", "ready"],
  ["Available", "available"],
  ["Up to date", "upToDate"],
] as const;

const saidCount = (count: number | undefined) => (count === undefined ? "N/A" : String(count));
const sameNames = (one: readonly string[], other: readonly string[]) =>
  [...one].sort().join(" ") === [...other].sort().join(" ");

// The counters of an object with replicas as kubectl reads them; one that the object does not hold is undefined, never
// 0.
export interface PrintedCounters {
  readonly name: string;
  readonly desired: number | undefined;
  readonly current: number | undefined;
  readonly ready: number | undefined;
  readonly available: number | undefined;
  readonly upToDate: number | undefined;
}

// What differs between the counters that kubectl reads of an object and those of a view of it, by their labels in lower
// case: `source` is where the view has a line for each, and `where` the view.
function counterDifferences(
  printed: PrintedCounters,
  counters: ReadonlyMap<string, number | undefined>,
  source: string,
  where: string,
): string[] {
  return REPLICA_COUNTERS.flatMap(([label, field]) => {
    const line = label.toLowerCase();

    if (!counters.has(line)) return [`${printed.name}: ${source} has no line ${label}`];
    return counters.get(line) === printed[field]
      ? []
      : [
          `${printed.name}: ${label} ${saidCount(counters.get(line))} in the ${where}, ${saidCount(printed[field])} in kubectl`,
        ];
  });
}

// What differs between a MachinePool that kubectl reads and its row (SPEC-0010, "With the real project"): each counter
// of the tooltip of the Replicas cell, which must have its line, the cell itself, the available of the desired, the
// number of its Nodes with their names, and the version wanted. Empty when they agree.
export function machinePoolDifferences(printed: PrintedMachinePool, shown: ShownMachinePool): string[] {
  const counters = replicaCountersOf(shown.replicasLines);
  const differences = counterDifferences(printed, counters, "the tooltip of its Replicas", "list");
  const replicas = `${saidCount(printed.available)}/${saidCount(printed.desired)}`;

  if (shown.replicas !== replicas) {
    differences.push(`${printed.name}: Replicas "${shown.replicas}" in the list, "${replicas}" in kubectl`);
  }
  if (shown.nodes !== String(printed.nodes.length)) {
    differences.push(`${printed.name}: ${shown.nodes} Nodes in the list, ${printed.nodes.length} in kubectl`);
  }
  // The tooltip holds the first five names, and those of a pool with more are not compared: that of the real project
  // has two at most.
  if (printed.nodes.length > 0 && printed.nodes.length <= 5 && !sameNames(shown.nodeNames, printed.nodes)) {
    differences.push(
      `${printed.name}: the Nodes ${shown.nodeNames.join(", ") || "none"} in the list, ${printed.nodes.join(", ")} in kubectl`,
    );
  }
  if (wantedOf(shown.version) !== (printed.version ?? "N/A")) {
    differences.push(
      `${printed.name}: the version "${shown.version}" in the list, "${printed.version ?? "N/A"}" in kubectl`,
    );
  }
  return differences;
}

// The Machines that `clusterctl describe cluster` prints right under the row of a MachinePool, with `TREE_FLAGS`, which
// give each Machine a row of its own (SPEC-0001, R4.11); undefined when the tool prints no row of that MachinePool.
export function describedMachinesOf(rows: readonly DescribedRow[], pool: string): string[] | undefined {
  const index = rows.findIndex((row) => row.object?.kind === "MachinePool" && row.object.name === pool);

  if (index === -1) return undefined;
  return rows.flatMap((row) => (row.parent === index && row.object?.kind === "Machine" ? [row.object.name] : []));
}

// What differs between the Machines that the tool prints under a MachinePool and those of the view (SPEC-0010, "With
// the real project"): the number that the count of the section Machines says, "1 Machine: 1 Unhealthy", the names that
// the page of the Machines lists under the chip of the pool, and the kind after the count against that of the status of
// the infrastructure pool, "kept by its provider as DevMachine" (P6). Empty when they agree.
export function poolMachinesDifferences(
  described: readonly string[] | undefined,
  kind: string,
  shown: { readonly count: string; readonly keptAs: string; readonly listed: readonly string[] },
): string[] {
  if (described === undefined) return ["clusterctl prints no row of the MachinePool"];

  const counted = /^(\d+) Machines?\b/.exec(shown.count.trim())?.[1];
  const keptAs = /^kept by its provider as (\S+)$/.exec(shown.keptAs.trim())?.[1];

  return [
    ...(described.length > 0 ? [] : ["clusterctl prints no Machine under the MachinePool"]),
    ...(counted === String(described.length)
      ? []
      : [`the section Machines says "${shown.count}", and clusterctl prints ${described.length}`]),
    ...(sameNames(shown.listed, described)
      ? []
      : [
          `the page of the Machines lists ${shown.listed.join(", ") || "none"} under the chip, and clusterctl prints ${described.join(", ") || "none"}`,
        ]),
    ...(kind !== "" && keptAs === kind
      ? []
      : [`the section Machines says "${shown.keptAs}", and the infrastructure pool "${kind}"`]),
  ];
}

// What is wrong with the health of a MachinePool one of whose Machines is not healthy (SPEC-0010, "With the real
// project"; SPEC-0003, P14): Unhealthy, with an issue at least, each naming a Machine of the pool and a condition of it
// that is not True, `Machine <name>: <type> <status>`, with the status that the scripts read of that condition of that
// Machine, given by the name of the Machine and the type of the condition.
export function poolHealthProblems(
  health: string,
  issues: readonly string[],
  conditions: ReadonlyMap<string, ReadonlyMap<string, string>>,
): string[] {
  return [
    ...(health === "Unhealthy" ? [] : [`the health of the MachinePool reads "${health}", not Unhealthy`]),
    ...(issues.length > 0 ? [] : ["the details of the MachinePool show no issue"]),
    ...issues.flatMap((issue) => {
      const read = /^Machine (\S+): (\S+) (\S+)$/.exec(issue.trim());

      if (read === null) return [`the issue "${issue}" names no Machine with a condition`];

      const [, name, type, status] = read;
      const machine = conditions.get(name);

      if (machine === undefined) return [`the issue "${issue}" names a Machine that is not of the MachinePool`];
      if (machine.get(type) !== status)
        return [`the issue "${issue}": ${type} is ${machine.get(type) ?? "not written"}`];
      return status === "True" ? [`the issue "${issue}" is of a condition that is True`] : [];
    }),
  ];
}

// Desired and Current as a read of the row of a MachinePool holds them in the tooltip of its Replicas cell, and what is
// wrong with its Activity: Scaling up when, and only when, Current is below Desired (SPEC-0010, "With the real
// project"; SPEC-0003, P20; `src/common/status/activity.ts`, `readPoolScale`). Both are of one object, since the session
// reads them in one call. A tooltip with no line or no count of either says nothing, and is refused.
export function scaleOfRow({ name, activities, replicasLines }: ShownMachinePool): {
  readonly desired: number;
  readonly current: number;
  readonly problem: string | undefined;
} {
  const counters = replicaCountersOf(replicasLines);
  const desired = counters.get("desired");
  const current = counters.get("current");

  if (desired === undefined || current === undefined) {
    throw new Error(`${name}: the tooltip of its Replicas gives no Desired and Current: ${replicasLines.join("; ")}`);
  }

  const below = current < desired;

  return {
    desired,
    current,
    problem:
      activities.includes("Scaling up") === below
        ? undefined
        : `${name}: ${below ? "no Scaling up" : "Scaling up"} with Current ${current} and Desired ${desired}: ${activities.join(", ") || "no activity"}`,
  };
}

// What a side holds of a MachinePool at the end of a scale: the replicas asked, the current ones, the names of its node
// references, and those of its Machines, undefined where the reading does not cover them, as the row of the list.
export interface PoolEnd {
  readonly desired: number | undefined;
  readonly current: number | undefined;
  readonly nodes: readonly string[];
  readonly machines: readonly string[] | undefined;
}

// What is not yet as a scale to a number of replicas leaves it, on the side of the scripts and on that of the view
// (SPEC-0010, "With the real project"): on both that number asked, current, of node references and of Machines, and the
// same names. Empty once both agree on the end.
export function scaleEndProblems(wanted: number, scripts: PoolEnd, view: PoolEnd): string[] {
  const of = (side: string, end: PoolEnd) =>
    (
      [
        ["Desired", end.desired],
        ["Current", end.current],
        ["node references", end.nodes.length],
        ["Machines", end.machines === undefined ? wanted : end.machines.length],
      ] as const
    ).flatMap(([what, count]) => (count === wanted ? [] : [`${side}: ${what} ${saidCount(count)}, not ${wanted}`]));

  return [
    ...of("kubectl", scripts),
    ...of("the view", view),
    ...(sameNames(scripts.nodes, view.nodes)
      ? []
      : [`the Nodes ${view.nodes.join(", ") || "none"} in the view, ${scripts.nodes.join(", ") || "none"} in kubectl`]),
    ...(scripts.machines === undefined || view.machines === undefined || sameNames(scripts.machines, view.machines)
      ? []
      : [
          `the Machines ${view.machines.join(", ") || "none"} in the view, ${scripts.machines.join(", ") || "none"} in kubectl`,
        ]),
  ];
}

// The KubeadmControlPlanes (SPEC-0011, "With the real project")

// A KubeadmControlPlane as the scripts read it with `CONTROL_PLANE_PATH`: the Cluster of its label, the replicas asked,
// the four counters of its status, the version wanted and those of `status.versions`, whether its control plane is
// initialized, as written, and the status and the reason of its `Available`. A field that the object does not hold is
// undefined, never 0.
export interface PrintedControlPlane {
  readonly name: string;
  readonly cluster: string | undefined;
  readonly desired: number | undefined;
  readonly current: number | undefined;
  readonly ready: number | undefined;
  readonly available: number | undefined;
  readonly upToDate: number | undefined;
  readonly version: string | undefined;
  readonly versions: readonly string[];
  readonly initialized: string | undefined;
  readonly status: string | undefined;
  readonly reason: string | undefined;
}

// The jsonpath that gives a line for each KubeadmControlPlane, its fields between bars: these fields alone, never the
// object whole, whose spec holds the kubeadm configuration (SPEC-0011, P4, "Safety"). The versions come joined by spaces.
export const CONTROL_PLANE_PATH = `{range .items[*]}${[
  "{.metadata.name}",
  "{.metadata.labels.cluster\\.x-k8s\\.io/cluster-name}",
  "{.spec.replicas}",
  "{.status.replicas}",
  "{.status.readyReplicas}",
  "{.status.availableReplicas}",
  "{.status.upToDateReplicas}",
  "{.spec.version}",
  "{.status.versions[*].version}",
  "{.status.initialization.controlPlaneInitialized}",
  '{.status.conditions[?(@.type=="Available")].status}',
  '{.status.conditions[?(@.type=="Available")].reason}',
].join('{"|"}')}{"\\n"}{end}`;

// The KubeadmControlPlanes that kubectl prints with `CONTROL_PLANE_PATH`. A line with another number of fields is
// refused.
export function printedControlPlanes(output: string): PrintedControlPlane[] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const fields = line.split("|").map((field) => field.trim());

      if (fields.length !== 12) throw new Error(`Not a KubeadmControlPlane of the jsonpath: "${line}"`);

      const count = (field: string) => (field === "" ? undefined : Number(field));
      const [name, cluster, desired, current, ready, available, upToDate, version, versions, ...rest] = fields;
      const [initialized, status, reason] = rest;

      return {
        name,
        cluster: cluster || undefined,
        desired: count(desired),
        current: count(current),
        ready: count(ready),
        available: count(available),
        upToDate: count(upToDate),
        version: version || undefined,
        versions: versions.split(/\s+/).filter((each) => each !== ""),
        initialized: initialized || undefined,
        status: status || undefined,
        reason: reason || undefined,
      };
    });
}

// The row of a KubeadmControlPlane as the session reads it from the list: the text of its cells, and the lines of the
// tooltip of its Replicas.
export interface ShownControlPlane {
  readonly name: string;
  readonly cluster: string;
  readonly replicas: string;
  readonly version: string;
  readonly initialized: string;
  readonly status: string;
  readonly replicasLines: readonly string[];
}

// What differs between a KubeadmControlPlane that kubectl reads and its row (SPEC-0011, "With the real project", 1): its
// Cluster, each counter of the tooltip of its Replicas, which must have its line, the cell itself, the available of the
// desired, the version wanted with those reported, which the cell gives when one is another, the word of Initialized,
// and the Status, the reason of an `Available` that is True, which has no message, and some word for any other. Empty when
// they agree.
export function controlPlaneDifferences(printed: PrintedControlPlane, shown: ShownControlPlane): string[] {
  const said = (what: string, view: string, tool: string) =>
    view === tool ? [] : [`${printed.name}: ${what} "${view}" in the list, "${tool}" in kubectl`];
  const counters = replicaCountersOf(shown.replicasLines);
  const counted = REPLICA_COUNTERS.flatMap(([label, field]) =>
    counters.has(label.toLowerCase())
      ? said(label, saidCount(counters.get(label.toLowerCase())), saidCount(printed[field]))
      : [`${printed.name}: the tooltip of its Replicas has no line ${label}`],
  );
  const versions = shownVersions(shown.version);
  const others = printed.versions.some((version) => version !== printed.version);

  return [
    ...said("Cluster", shown.cluster, printed.cluster ?? "N/A"),
    ...counted,
    ...said("Replicas", shown.replicas, `${saidCount(printed.available)}/${saidCount(printed.desired)}`),
    ...said("the version wanted", versions.wanted, printed.version ?? "N/A"),
    ...said(
      "the versions reported",
      [...(versions.reported ?? [])].sort().join(", "),
      others ? [...printed.versions].sort().join(", ") : "",
    ),
    ...said("Initialized", shown.initialized, printed.initialized === "true" ? "Yes" : "No"),
    ...(printed.status === "True"
      ? said("Status", shown.status, printed.reason ?? "N/A")
      : ["", "N/A"].includes(shown.status) && printed.status !== undefined
        ? [`${printed.name}: Status "${shown.status}" in the list, while its Available is ${printed.status} in kubectl`]
        : []),
  ];
}

// The details of a KubeadmControlPlane as the session reads them: the word of its health, the line of its summary, and
// its counters by their labels in lower case.
export interface ShownControlPlaneDetails {
  readonly health: string;
  readonly summary: string;
  readonly counters: ReadonlyMap<string, number | undefined>;
}

// The health that the summary of a control plane allows (SPEC-0003, "Health"): one with other issues beside an
// `Available` that is True is Degraded, which the row of the tool does not say.
const HEALTH_BY_STATUS: Readonly<Record<string, readonly string[]>> = {
  True: ["Healthy", "Degraded"],
  False: ["Unhealthy"],
};

// What differs between the row that clusterctl prints of the KubeadmControlPlane of a name and its details (SPEC-0011,
// "With the real project", 2): the counters, the status and the reason of `Available`, which the tool shows on that row
// (SPEC-0001, R4.22), and a health that this status does not allow. Empty when they agree; a tool that prints no such row,
// and details with no summary, are said too.
export function describedControlPlaneDifferences(
  rows: readonly DescribedRow[],
  name: string,
  details: ShownControlPlaneDetails,
): string[] {
  const row = rows.find(({ object }) => object?.kind === "KubeadmControlPlane" && object.name === name);

  if (row === undefined) return [`clusterctl prints no row of the KubeadmControlPlane ${name}`];

  const summary = summaryConditionOf(details.summary);
  const allowed = HEALTH_BY_STATUS[row.status] ?? ["Unknown"];

  return [
    ...countersDifferences(row, details.counters),
    ...(summary === undefined
      ? [`${name}: the details give no summary: "${details.summary}"`]
      : (["type", "status", "reason"] as const)
          .map((field) => [field, summary[field], field === "type" ? "Available" : row[field]] as const)
          .filter(([, view, tool]) => view !== tool)
          .map(
            ([field, view, tool]) => `${name}: ${field} ${view} in the summary, ${tool || "nothing"} in clusterctl`,
          )),
    ...(allowed.includes(details.health)
      ? []
      : [`${name}: the health ${details.health || "nothing"}, while clusterctl prints ${row.status || "nothing"}`]),
  ];
}

// A Machine of a control plane as the scripts read it with `CONTROL_PLANE_MACHINE_PATH`: the status and the reason of
// each of its conditions, by their type, and the time at which its certificates expire, as written.
export interface PrintedMember {
  readonly name: string;
  readonly conditions: ReadonlyMap<string, { readonly status: string; readonly reason: string }>;
  readonly expiry: string | undefined;
}

// The jsonpath that gives a line for each Machine: its name, its conditions, each `<type>=<status>=<reason>` and joined
// by spaces, which neither a type nor a reason holds, and `status.certificatesExpiryDate`.
export const CONTROL_PLANE_MACHINE_PATH =
  '{range .items[*]}{.metadata.name}{"|"}{range .status.conditions[*]}{.type}{"="}{.status}{"="}{.reason}{" "}{end}{"|"}{.status.certificatesExpiryDate}{"\\n"}{end}';

// The Machines that kubectl prints with `CONTROL_PLANE_MACHINE_PATH`. A line with another number of fields, and a
// condition with another number of parts, are refused.
export function printedMembers(output: string): PrintedMember[] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const fields = line.split("|").map((field) => field.trim());

      if (fields.length !== 3) throw new Error(`Not a Machine of the jsonpath: "${line}"`);

      const [name, conditions, expiry] = fields;

      return {
        name,
        conditions: new Map(
          conditions
            .split(/\s+/)
            .filter((condition) => condition !== "")
            .map((condition) => {
              const parts = condition.split("=");

              if (parts.length !== 3) throw new Error(`Not a condition of the jsonpath: "${condition}"`);
              return [parts[0], { status: parts[1], reason: parts[2] }] as const;
            }),
        ),
        expiry: expiry || undefined,
      };
    });
}

// The conditions of a control plane Machine that have a column in the table of the Members, with the title of each
// (SPEC-0011, P10).
const MEMBER_COLUMNS = [
  ["APIServerPodHealthy", "API server"],
  ["ControllerManagerPodHealthy", "Controller manager"],
  ["SchedulerPodHealthy", "Scheduler"],
  ["EtcdPodHealthy", "etcd Pod"],
  ["EtcdMemberHealthy", "etcd member"],
] as const;

// A row of the table of the Members, by the name of its Machine, and, by the title of each column, the weight and the
// reason that its cell shows, undefined for N/A.
export interface ShownMember {
  readonly name: string;
  readonly conditions: Readonly<
    Record<string, { readonly weight: string | undefined; readonly reason: string | undefined }>
  >;
}

// The weight of a condition of the Members, all of positive polarity, by its status as written (SPEC-0003, "The weight of
// a condition").
const weightOfStatus = (status: string) => (status === "True" ? "Ok" : status === "False" ? "Issue" : "Unknown");

// What differs between the control plane Machines that kubectl reads and the table of the Members, type by type
// (SPEC-0011, "With the real project", 3): the names of the Machines, and, of each, the status, by its weight, and the
// reason of each condition that has a column, or N/A for one that it does not report. Empty when they agree.
export function memberDifferences(printed: readonly PrintedMember[], shown: readonly ShownMember[]): string[] {
  const names = (members: readonly { readonly name: string }[]) => members.map(({ name }) => name);

  if (!sameNames(names(printed), names(shown))) {
    return [
      `the Members ${names(shown).join(", ") || "none"} in the details, ${names(printed).join(", ") || "none"} in kubectl`,
    ];
  }
  return printed.flatMap(({ name, conditions }) => {
    const row = shown.find((member) => member.name === name);

    return MEMBER_COLUMNS.flatMap(([type, title]) => {
      const cell = row?.conditions[title];
      const condition = conditions.get(type);

      if (cell === undefined) return [`${name}: the table has no column ${title}`];

      const view = cell.weight === undefined ? "N/A" : [cell.weight, cell.reason ?? ""].join(" ").trim();
      const tool =
        condition === undefined ? "N/A" : [weightOfStatus(condition.status), condition.reason].join(" ").trim();

      return view === tool ? [] : [`${name}: ${type} "${view}" in the details, "${tool}" in kubectl`];
    });
  });
}

// What differs between the times at which the certificates of the control plane Machines expire,
// `status.certificatesExpiryDate` as kubectl reads it, and the rows of the section Certificates (SPEC-0011, "With the
// real project", 4): the names of the Machines, and, of each, the same instant, in another time zone or not, or N/A for
// a Machine with no date. Empty when they agree.
export function memberExpiryDifferences(
  printed: readonly PrintedMember[],
  shown: readonly { readonly name: string; readonly expiry: string }[],
): string[] {
  const names = (members: readonly { readonly name: string }[]) => members.map(({ name }) => name);

  if (!sameNames(names(printed), names(shown))) {
    return [
      `the certificates of ${names(shown).join(", ") || "none"} in the details, ${names(printed).join(", ") || "none"} in kubectl`,
    ];
  }
  return printed.flatMap(({ name, expiry }) => {
    const text = (shown.find((member) => member.name === name)?.expiry ?? "").trim();
    const instant = SHOWN_INSTANT.exec(text)?.[0];

    if (expiry === undefined) {
      return text === "N/A" ? [] : [`${name}: the certificates read "${text}", and kubectl prints no date`];
    }

    const written = Date.parse(expiry);

    if (Number.isNaN(written)) return [`${name}: status.certificatesExpiryDate holds "${expiry}", which is not a time`];
    if (instant === undefined) return [`${name}: the certificates show no instant: "${text}"`];
    return Date.parse(instant) === written ? [] : [`${name}: the certificates show ${instant}, and kubectl ${expiry}`];
  });
}

// The words after the count asked of a pool whose replicas the topology of its Cluster sets (P7), in the first line of
// the tooltip of its Replicas cell and in the row Desired of its details, with the number: what is wrong with a text
// that should say them.
export function desiredProblem(text: string, wanted: number): string | undefined {
  const read = /(\d+) Machines?\b.*set by the topology of its Cluster/.exec(text.replace(/\s+/g, " "));

  return Number(read?.[1]) === wanted
    ? undefined
    : `Desired reads "${text.trim()}", not ${wanted} set by the topology of its Cluster`;
}

// The MachineDeployments and the MachineSets (SPEC-0009, "With the real project")

// A row of the table that `kubectl get machinesets.v1beta2.cluster.x-k8s.io --output wide` prints in a namespace, by
// the printer columns of the definition (api/core/v1beta2/machineset_types.go, at `v1.15.1`): the counters, as numbers.
export interface WideMachineSet extends PrintedCounters {
  readonly cluster: string | undefined;
  readonly paused: string | undefined;
  readonly age: string | undefined;
  readonly version: string | undefined;
}

// A row of the table that `kubectl get machinedeployments.v1beta2.cluster.x-k8s.io --output wide` prints
// (api/core/v1beta2/machinedeployment_types.go, at `v1.15.1`): the same, with the phase and the status of `Available`.
export interface WideMachineDeployment extends WideMachineSet {
  readonly availableCondition: string | undefined;
  readonly phase: string | undefined;
}

const WIDE_REPLICA_COLUMNS = {
  cluster: "CLUSTER",
  desired: "DESIRED",
  current: "CURRENT",
  ready: "READY",
  upToDate: "UP-TO-DATE",
  paused: "PAUSED",
  age: "AGE",
  version: "VERSION",
} as const;

// A row with its counters as numbers. A cell that is no whole number is refused, since it is the cell of another
// column.
function counted<Row extends { readonly name: string } & Record<CounterField, string | undefined>>(
  row: Row,
): Omit<Row, CounterField> & Record<CounterField, number | undefined> {
  const count = (field: CounterField): number | undefined => {
    const cell = row[field];

    if (cell !== undefined && !/^\d+$/.test(cell)) {
      throw new Error(`${row.name}: the cell ${field} of the table of kubectl is "${cell}", not a count`);
    }
    return cell === undefined ? undefined : Number(cell);
  };

  return {
    ...row,
    desired: count("desired"),
    current: count("current"),
    ready: count("ready"),
    available: count("available"),
    upToDate: count("upToDate"),
  };
}

type CounterField = (typeof REPLICA_COUNTERS)[number][1];

// The MachineDeployments of the table that kubectl prints. It has two columns AVAILABLE, the condition and then the
// count.
export function wideMachineDeployments(output: string): WideMachineDeployment[] {
  return kubectlTable(output, {
    ...WIDE_REPLICA_COLUMNS,
    availableCondition: "AVAILABLE",
    available: ["AVAILABLE", 2],
    phase: "PHASE",
  }).map(counted);
}

// The MachineSets of the table that kubectl prints.
export function wideMachineSets(output: string): WideMachineSet[] {
  return kubectlTable(output, { ...WIDE_REPLICA_COLUMNS, available: "AVAILABLE" }).map(counted);
}

// The row of a MachineDeployment or of a MachineSet as the session reads it from its list: the text of its cells, that
// of Up to date for a MachineDeployment alone, and the lines of the tooltip of its Replicas.
export interface ShownReplicaRow {
  readonly name: string;
  readonly cluster: string;
  readonly replicas: string;
  readonly upToDate?: string;
  readonly version: string;
  readonly replicasLines: readonly string[];
}

const fraction = (part: number | undefined, desired: number | undefined) =>
  part === undefined && desired === undefined ? "N/A" : `${saidCount(part)}/${saidCount(desired)}`;

// What differs between the fractions and the version of a row and what kubectl reads of its object.
function replicaCellDifferences(
  printed: PrintedCounters & { readonly version: string | undefined },
  shown: { readonly replicas: string; readonly upToDate?: string; readonly version: string },
  where: string,
): string[] {
  const cells: [cell: string, view: string, tool: string][] = [
    ["Replicas", shown.replicas, fraction(printed.available, printed.desired)],
    ...(shown.upToDate === undefined
      ? []
      : [["Up to date", shown.upToDate, fraction(printed.upToDate, printed.desired)] as [string, string, string]]),
    ["the version", wantedOf(shown.version), printed.version ?? "N/A"],
  ];

  return cells.flatMap(([cell, view, tool]) =>
    view === tool ? [] : [`${printed.name}: ${cell} "${view}" in the ${where}, "${tool}" in kubectl`],
  );
}

// What differs between a MachineDeployment or a MachineSet that kubectl prints and its row: each counter of the tooltip
// of its Replicas, which must have its line, the cells Replicas and Up to date, the Cluster and the version. Empty when
// they agree.
export function replicaRowDifferences(printed: WideMachineSet, shown: ShownReplicaRow): string[] {
  return [
    ...counterDifferences(printed, replicaCountersOf(shown.replicasLines), "the tooltip of its Replicas", "list"),
    ...replicaCellDifferences(printed, shown, "list"),
    ...(shown.cluster === (printed.cluster ?? "N/A")
      ? []
      : [`${printed.name}: the Cluster "${shown.cluster}" in the list, "${printed.cluster ?? "N/A"}" in kubectl`]),
  ];
}

// The counters of the section Replicas of the details, each the value of its row by its label, `2 Machines` or `N/A,
// not written yet`, as lines of the tooltip of a list hold them.
export function replicaDetailDifferences(printed: PrintedCounters, values: ReadonlyMap<string, string>): string[] {
  const lines = [...values].map(([label, value]) => `${label}: ${value}`);

  return counterDifferences(printed, replicaCountersOf(lines), "the section Replicas of its details", "details");
}

// A row of the table of the MachineSets of the section Rollout as the comparisons read it (P9).
export interface ShownRolloutSet {
  readonly revision: string;
  readonly name: string;
  readonly replicas: string;
  readonly version: string;
}

// What differs between the rows of the section Rollout and the MachineSets that `clusterctl describe cluster` prints
// right under the MachineDeployment with `TREE_FLAGS` (SPEC-0001, R4.20, R4.22): their names, in any order, since the
// tool sorts them by their text, and of each the available of the desired, the version, and the number that the cell
// Machines says, `2 Machines: 2 Healthy`, against the Machines under the row. The tool draws `!! DELETED !!` before one
// that is deleting, which is compared as any other. Empty when they agree.
export function describedSetsDifferences(
  rows: readonly DescribedRow[],
  machineDeployment: string,
  shown: readonly (ShownRolloutSet & { readonly machines: string })[],
): string[] {
  const deployment = rows.findIndex(
    (row) => row.object?.kind === "MachineDeployment" && row.object.name === machineDeployment,
  );

  if (deployment === -1) return [`clusterctl prints no row of the MachineDeployment ${machineDeployment}`];

  const described = rows.flatMap((row, index) =>
    row.parent === deployment && row.object?.kind === "MachineSet"
      ? [
          {
            row,
            object: row.object,
            machines: rows.filter((each) => each.parent === index && each.object?.kind === "Machine"),
          },
        ]
      : [],
  );

  if (described.length === 0) return [`clusterctl prints no MachineSet under ${machineDeployment}`];

  const views = new Map(shown.map((set) => [set.name, set]));

  return [
    ...described.flatMap(({ row, object, machines }) => {
      const view = views.get(object.name);

      if (view === undefined) return [`the Rollout has no row of ${object.name}, which clusterctl prints`];

      const desired = row.replicas.split("/")[1] ?? "";
      const cells: [cell: string, view: string, tool: string][] = [
        ["Replicas", view.replicas, `${row.available || "N/A"}/${desired || "N/A"}`],
        ["the version", view.version, object.version ?? "N/A"],
        ["Machines", /^(\d+) Machines?\b/.exec(view.machines)?.[1] ?? "0", String(machines.length)],
      ];

      return cells.flatMap(([cell, one, other]) =>
        one === other ? [] : [`${object.name}: ${cell} "${one}" in the Rollout, "${other}" in clusterctl`],
      );
    }),
    ...shown
      .filter(({ name }) => !described.some(({ object }) => object.name === name))
      .map(({ name }) => `the Rollout has a row of ${name}, which clusterctl does not print`),
  ];
}

// A MachineDeployment or a MachineSet as the scripts read it during a rollout, in one request for both kinds: its
// counters, the version, the revision of its annotation, the status of `RollingOut`, which a MachineSet does not have,
// and the name of the object that controls it.
export interface PrintedReplicas extends PrintedCounters {
  readonly kind: string;
  readonly version: string | undefined;
  readonly revision: string;
  readonly rollingOut: string | undefined;
  readonly controller: string | undefined;
}

const CONTROLLER_PATH = "{.metadata.ownerReferences[?(@.controller==true)].name}";

// The jsonpath that gives a line for each object, its fields between bars, as `MACHINE_POOL_PATH` does. The annotation
// of the revision is the one that the controller writes on the MachineDeployment and on its MachineSets
// (cluster-api:api/core/v1beta2/machinedeployment_types.go, `RevisionAnnotation`).
export const ROLLOUT_PATH = `{range .items[*]}${[
  "{.kind}",
  "{.metadata.name}",
  "{.spec.replicas}",
  "{.status.replicas}",
  "{.status.readyReplicas}",
  "{.status.availableReplicas}",
  "{.status.upToDateReplicas}",
  "{.spec.template.spec.version}",
  "{.metadata.annotations.machinedeployment\\.clusters\\.x-k8s\\.io/revision}",
  '{.status.conditions[?(@.type=="RollingOut")].status}',
  CONTROLLER_PATH,
].join('{"|"}')}{"\\n"}{end}`;

// The lines of a jsonpath whose fields stand between bars, each with its fields. A line with another number is refused.
function barLines(output: string, count: number, what: string): string[][] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const fields = line.split("|").map((field) => field.trim());

      if (fields.length !== count) throw new Error(`Not ${what} of the jsonpath: "${line}"`);
      return fields;
    });
}

// The one MachineDeployment that kubectl reads with `ROLLOUT_PATH`, and the MachineSets that it controls, the highest
// revision first, as the section Rollout sorts them (P9).
export interface PrintedRollout {
  readonly deployment: PrintedReplicas;
  readonly sets: readonly PrintedReplicas[];
}

export function printedRollout(output: string): PrintedRollout {
  const objects = barLines(output, 11, "an object").map((fields): PrintedReplicas => {
    const [kind, name, desired, current, ready, available, upToDate, version, revision, rollingOut, controller] =
      fields;
    const count = (field: string) => (field === "" ? undefined : Number(field));

    return {
      kind,
      name,
      desired: count(desired),
      current: count(current),
      ready: count(ready),
      available: count(available),
      upToDate: count(upToDate),
      version: version || undefined,
      revision,
      rollingOut: rollingOut || undefined,
      controller: controller || undefined,
    };
  });
  const deployments = objects.filter(({ kind }) => kind === "MachineDeployment");

  if (deployments.length !== 1) throw new Error(`kubectl prints ${deployments.length} MachineDeployments, not one`);

  const [deployment] = deployments;

  return {
    deployment,
    sets: objects
      .filter(({ kind, controller }) => kind === "MachineSet" && controller === deployment.name)
      .sort((one, other) => Number(other.revision) - Number(one.revision)),
  };
}

// A Machine as the scripts read it during a rollout: the object that controls it, whether it is deleting, and the
// statuses of its conditions `UpToDate` and `Available`.
export interface PrintedOwnedMachine {
  readonly name: string;
  readonly controller: string | undefined;
  readonly deleting: boolean;
  readonly upToDate: string | undefined;
  readonly available: string | undefined;
}

export const OWNED_MACHINE_PATH = `{range .items[*]}${[
  "{.metadata.name}",
  CONTROLLER_PATH,
  "{.metadata.deletionTimestamp}",
  '{.status.conditions[?(@.type=="UpToDate")].status}',
  '{.status.conditions[?(@.type=="Available")].status}',
].join('{"|"}')}{"\\n"}{end}`;

export function printedOwnedMachines(output: string): PrintedOwnedMachine[] {
  return barLines(output, 5, "a Machine").map(([name, controller, deletion, upToDate, available]) => ({
    name,
    controller: controller || undefined,
    deleting: deletion !== "",
    upToDate: upToDate || undefined,
    available: available || undefined,
  }));
}

// What the page of the MachineDeployments shows of one of them with its details open, read in one call in the page: the
// cells of its row, the activities of the row and of the details, each its word and its whole text, `Rolling out 45s`,
// the counters of the section Replicas by their labels, and the section Rollout.
export interface ShownRollout {
  readonly replicas: string;
  readonly upToDate: string;
  readonly version: string;
  readonly activities: readonly { readonly word: string; readonly text: string }[];
  readonly detailActivities: readonly { readonly word: string; readonly text: string }[];
  readonly counters: ReadonlyMap<string, string>;
  readonly revision: string;
  readonly sets: readonly ShownRolloutSet[];
}

const ROLLING_OUT = "Rolling out";

// What differs between what the scripts read of a rollout and what the page shows of it with the details open: the
// cells of the row, the counters of the details, the activity Rolling out, in both, when and only when `RollingOut` is
// `True`, the revision, and the MachineSets of the table, in the order of their revisions, that of the
// MachineDeployment with the word Current and every other one with Old. Empty when they agree.
export function rolloutDifferences({ deployment, sets }: PrintedRollout, shown: ShownRollout): string[] {
  const rolling = deployment.rollingOut === "True";
  const activities: [where: string, words: readonly { readonly word: string }[]][] = [
    ["list", shown.activities],
    ["details", shown.detailActivities],
  ];
  const wanted = sets.map(
    (set) => `${set.revision} ${set.revision === deployment.revision ? "Current" : "Old"}, ${set.name}`,
  );
  const drawn = shown.sets.map((set) => `${set.revision}, ${set.name}`);

  return [
    ...replicaCellDifferences(deployment, shown, "list"),
    ...replicaDetailDifferences(deployment, shown.counters),
    ...activities.flatMap(([where, words]) =>
      words.some(({ word }) => word === ROLLING_OUT) === rolling
        ? []
        : [
            `${deployment.name}: ${words.map(({ word }) => word).join(", ") || "no activity"} in the ${where}, RollingOut ${deployment.rollingOut ?? "not written"} in kubectl`,
          ],
    ),
    ...(shown.revision === deployment.revision
      ? []
      : [`${deployment.name}: Revision "${shown.revision}" in the details, "${deployment.revision}" in kubectl`]),
    ...(drawn.join("; ") === wanted.join("; ")
      ? sets.flatMap((set, index) => replicaCellDifferences(set, shown.sets[index], "Rollout"))
      : [`the MachineSets ${drawn.join("; ") || "none"} in the Rollout, ${wanted.join("; ") || "none"} in kubectl`]),
  ];
}

// The time that a mark says after its word, in the units of the host: `45s`, `1m5s`.
const MARK_DURATION = /^(?:\d+[smhdy])+$/;

// What is wrong with a read of a rollout whatever the cluster holds at that moment: a mark Rolling out with no duration
// after its word, or two MachineSets that read Current.
export function rolloutReadProblems(shown: ShownRollout): string[] {
  const current = shown.sets.filter(({ revision }) => revision.endsWith(" Current"));

  return [
    ...[...shown.activities, ...shown.detailActivities]
      .filter(({ word, text }) => word === ROLLING_OUT && !MARK_DURATION.test(text.slice(ROLLING_OUT.length).trim()))
      .map(({ text }) => `the activity "${text}" says no duration`),
    ...(current.length > 1 ? [`${current.map(({ name }) => name).join(" and ")} both read Current`] : []),
  ];
}

// What of a rollout is not over yet on the side of the scripts (SPEC-0009, "With the real project"): `RollingOut` True,
// more than one MachineSet, one of `gone`, those that the rollout replaces, still there, a counter that is not the
// desired one, and a Machine of the MachineDeployment that is deleting, not up to date or not available. Empty once
// nothing of it is left running.
export function unsettledRollout(
  { deployment, sets }: PrintedRollout,
  machines: readonly PrintedOwnedMachine[],
  gone: readonly string[] = [],
): string[] {
  const names = new Set(sets.map(({ name }) => name));
  const owned = machines.filter(({ controller }) => controller !== undefined && names.has(controller));

  return [
    ...(deployment.rollingOut === "True" ? [`${deployment.name}: RollingOut is True`] : []),
    ...(sets.length === 1 ? [] : [`${deployment.name} controls ${sets.length} MachineSets, not one`]),
    ...sets.filter(({ name }) => gone.includes(name)).map(({ name }) => `the MachineSet ${name} is still there`),
    ...REPLICA_COUNTERS.flatMap(([label, field]) =>
      deployment[field] !== undefined && deployment[field] === deployment.desired
        ? []
        : [`${deployment.name}: ${label} ${saidCount(deployment[field])} of ${saidCount(deployment.desired)} desired`],
    ),
    ...(owned.length === deployment.desired
      ? []
      : [`${deployment.name} has ${owned.length} Machines, of ${saidCount(deployment.desired)} desired`]),
    ...owned.flatMap(({ name, deleting, upToDate, available }) => [
      ...(deleting ? [`the Machine ${name} is deleting`] : []),
      ...(upToDate === "True" ? [] : [`the Machine ${name}: UpToDate ${upToDate ?? "not written"}`]),
      ...(available === "True" ? [] : [`the Machine ${name}: Available ${available ?? "not written"}`]),
    ]),
  ];
}

// What is not yet as a rollout leaves it, on both sides: nothing of it left running, one MachineSet with the revision
// after that of before, which reads Current, and a page that agrees with the scripts and reads Idle in the row and in
// the details.
export function rolloutEndProblems(
  before: PrintedRollout,
  printed: PrintedRollout,
  machines: readonly PrintedOwnedMachine[],
  shown: ShownRollout,
): string[] {
  const next = String(Number(before.deployment.revision) + 1);
  const idle = (words: readonly { readonly word: string }[]) => words.map(({ word }) => word).join(", ");

  return [
    ...unsettledRollout(
      printed,
      machines,
      before.sets.map(({ name }) => name),
    ),
    ...(printed.deployment.revision === next
      ? []
      : [`${printed.deployment.name} is at the revision ${printed.deployment.revision}, not ${next}`]),
    ...rolloutDifferences(printed, shown),
    ...(
      [
        ["list", idle(shown.activities)],
        ["details", idle(shown.detailActivities)],
      ] as const
    ).flatMap(([where, words]) =>
      words === "Idle" ? [] : [`${printed.deployment.name}: ${words || "no activity"} in the ${where}, not Idle`],
    ),
  ];
}

// The health checks (SPEC-0013, "With the real project")

// A MachineHealthCheck as the scripts read it with `HEALTH_CHECK_PATH`: the Cluster that it names, the two counters of its
// status, the status of its `RemediationAllowed` and the names of its targets. A field that the object does not hold is
// undefined, never 0.
export interface PrintedHealthCheck {
  readonly name: string;
  readonly cluster: string;
  readonly expected: number | undefined;
  readonly healthy: number | undefined;
  readonly allowed: string | undefined;
  readonly targets: readonly string[];
}

// The jsonpath that gives a line for each MachineHealthCheck, its fields between bars, which no name of an object holds;
// the names of the targets come joined by spaces.
export const HEALTH_CHECK_PATH = `{range .items[*]}${[
  "{.metadata.name}",
  "{.spec.clusterName}",
  "{.status.expectedMachines}",
  "{.status.currentHealthy}",
  '{.status.conditions[?(@.type=="RemediationAllowed")].status}',
  "{.status.targets[*]}",
].join('{"|"}')}{"\\n"}{end}`;

// The MachineHealthChecks that kubectl prints with `HEALTH_CHECK_PATH`. A line with another number of fields is refused.
export function printedHealthChecks(output: string): PrintedHealthCheck[] {
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const fields = line.split("|").map((field) => field.trim());

      if (fields.length !== 6) throw new Error(`Not a MachineHealthCheck of the jsonpath: "${line}"`);

      const count = (field: string) => (field === "" ? undefined : Number(field));
      const [name, cluster, expected, healthy, allowed, targets] = fields;

      return {
        name,
        cluster,
        expected: count(expected),
        healthy: count(healthy),
        allowed: allowed || undefined,
        targets: targets.split(/\s+/).filter((target) => target !== ""),
      };
    });
}

// The row of a MachineHealthCheck as the session reads it from the list: the texts of its cells Cluster, Targets and
// Remediation, whose word a number may follow.
export interface ShownHealthCheck {
  readonly name: string;
  readonly cluster: string;
  readonly targets: string;
  readonly remediation: string;
}

// What differs between the MachineHealthChecks that kubectl reads and the rows of the list: a check that is on one side
// alone, its Cluster, the healthy of the expected targets, which the cell says as "No targets" at 0 and as N/A when the
// status holds no count, and whether remediation is allowed. No check at all on the side of kubectl is a difference too,
// since the class of the real project gives its Clusters some.
export function healthCheckDifferences(
  printed: readonly PrintedHealthCheck[],
  shown: readonly ShownHealthCheck[],
): string[] {
  if (printed.length === 0) return ["kubectl prints no MachineHealthCheck"];
  return [
    ...shown
      .filter(({ name }) => !printed.some((each) => each.name === name))
      .map(({ name }) => `the list shows the check ${name}, which kubectl does not print`),
    ...printed.flatMap(({ name, cluster, expected, healthy, allowed }) => {
      const row = shown.find((each) => each.name === name);

      if (row === undefined) return [`the list does not show the check ${name}`];

      const targets =
        expected === undefined || healthy === undefined
          ? "N/A"
          : expected === 0
            ? "No targets"
            : `${healthy} of ${expected} healthy`;
      const word = allowed === "True" ? "Allowed" : allowed === "False" ? "Not allowed" : "N/A";

      return [
        ...(row.cluster === cluster ? [] : [`${name}: the Cluster ${row.cluster} in the list, ${cluster} in kubectl`]),
        ...(row.targets === targets ? [] : [`${name}: Targets "${row.targets}" in the list, "${targets}" by kubectl`]),
        ...(row.remediation === word || (word === "Allowed" && /^Allowed \d+ more$/.test(row.remediation))
          ? []
          : [`${name}: Remediation "${row.remediation}" in the list, "${word}" by kubectl`]),
      ];
    }),
  ];
}

// The one check that watches every one of the workers given, or why there is not one: with none, no case of the
// remediation can run, which the session says as a failure and never as a skip.
export function checkOfWorkers(
  printed: readonly PrintedHealthCheck[],
  cluster: string,
  workers: readonly string[],
): PrintedHealthCheck {
  const found = printed.filter(
    (each) =>
      each.cluster === cluster && workers.length > 0 && workers.every((worker) => each.targets.includes(worker)),
  );

  if (found.length !== 1) {
    throw new Error(
      `The real project has ${found.length === 0 ? "no MachineHealthCheck" : `${found.length} MachineHealthChecks, not one,`} for the workers of ${cluster}: ${workers.join(", ") || "it has no worker"}`,
    );
  }
  return found[0];
}

// The Machines that are not at rest, each with why: one that is being deleted, or that is not Running.
export function unsettledWorkers(
  workers: readonly { readonly name: string; readonly phase: string; readonly deleting: boolean }[],
): string[] {
  return workers
    .filter(({ phase, deleting }) => deleting || phase !== "Running")
    .map(({ name, phase, deleting }) => `${name} is ${deleting ? "deleting" : phase || "of no phase"}`);
}

// The checks of a Cluster that do not count every target healthy, each with its counts.
export function unhealthyChecks(printed: readonly PrintedHealthCheck[], cluster: string): string[] {
  return printed
    .filter((each) => each.cluster === cluster && (each.healthy === undefined || each.healthy !== each.expected))
    .map(
      ({ name, healthy, expected }) => `${name} has ${saidCount(healthy)} healthy of ${saidCount(expected)} targets`,
    );
}

// What is not yet as a remediation leaves it, on the side of kubectl: the target that was remediated still there, a
// check that watches it, another number of targets than before, or a target that is not healthy.
export function unsettledCheck(
  before: PrintedHealthCheck,
  now: PrintedHealthCheck | undefined,
  remediated: string,
): string[] {
  if (now === undefined) return [`the check ${before.name} is not there`];
  return [
    ...(now.targets.includes(remediated) ? [`${now.name} still watches ${remediated}`] : []),
    ...(now.expected === before.expected
      ? []
      : [`${now.name} has ${saidCount(now.expected)} targets, and ${saidCount(before.expected)} before`]),
    ...(now.healthy !== undefined && now.healthy === now.expected
      ? []
      : [`${now.name} has ${saidCount(now.healthy)} healthy of ${saidCount(now.expected)} targets`]),
  ];
}

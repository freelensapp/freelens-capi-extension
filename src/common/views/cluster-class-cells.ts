/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the ClusterClasses (SPEC-0012, "The list", P4 to P6), as pure functions of a row of the
// page, a ClusterClass with what the status model returns for it and for the Clusters that use it, as the cells of the
// other kinds are (`machine-deployment-cells.ts`). A mark of state comes from `statusOf` and `conditionsOf` alone
// (SPEC-0003, "How a view uses it"); the templates and the classes of workers are facts of the spec. No cell and no
// word of the search reads the variables or the patches of a class (P1, P5).

import { activityCell, headlineOf, healthCell, statusCell } from "./cluster-cells";
import { classTemplateOf } from "./cluster-class-details";
import { fieldsOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { refusalLine } from "./read-state";
import { countsOfObjects } from "./tree-rows";
import { CLUSTER_CLASS_WORDS } from "./words";

import type { ActivityCell, HealthCell, StatusCell } from "./cluster-cells";
import type { ClassTemplate } from "./cluster-class-details";
import type { ClusterClassRow } from "./context";
import type { CountRead } from "./read-state";

// The Clusters of a class (P4): the spinner while they load; Not counted, with why, when they were not read; 0, as
// text; or their number, which opens the page of the Clusters with the filter by the class. A number from a read that
// is not whole says "at least".
export interface ClassClustersCell {
  readonly state: "pending" | "not-counted" | "none" | "counted";
  readonly text: string;
  // Undefined for a class not counted, which sorts last.
  readonly count: number | undefined;
  // What the button of the number says that it does.
  readonly label: string | undefined;
  readonly tooltip: readonly string[];
}

// The template that a part of a class names, by its kind.
export interface TemplateCell {
  readonly text: string;
  // Undefined for a part that names no template, which sorts last.
  readonly kind: string | undefined;
  readonly tooltip: readonly string[];
}

// The classes of workers, by kind.
export interface WorkersCell {
  readonly text: string;
  readonly count: number;
  readonly tooltip: readonly string[];
}

export interface ClusterClassRowCells {
  readonly clusters: ClassClustersCell;
  readonly infrastructure: TemplateCell;
  readonly controlPlane: TemplateCell;
  readonly workers: WorkersCell;
  readonly activity: ActivityCell;
  readonly health: HealthCell;
  readonly status: StatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

// The permission that a read of the Clusters takes.
const CLUSTERS = { resource: "clusters", group: "cluster.x-k8s.io" };

// How many names a tooltip says before it counts the rest (P4).
const NAMED = 3;

function pluralOf(count: number, one: string, more: string): string {
  return `${count} ${count === 1 ? one : more}`;
}

// The first names of a list, then how many more: "a", "a and b", "a, b and c", "a, b, c and 2 more".
function namesOf(names: readonly string[]): string {
  const parts = names.length > NAMED ? [...names.slice(0, NAMED), `${names.length - NAMED} more`] : [...names];
  const last = parts.pop() ?? "";

  return parts.length === 0 ? last : `${parts.join(", ")} and ${last}`;
}

// Where the Clusters were counted (P4): in every namespace only when the load read the whole cluster, else by the names
// of the namespaces that the page read, which are those of the filter.
function countedWhere(read: CountRead): string[] {
  const { namespaces } = read;

  if (read.everyNamespace) return ["counted in every namespace"];
  if (namespaces.length === 0) return [];
  return [
    namespaces.length === 1
      ? `counted in the namespace ${namespaces[0]} alone`
      : `counted in the namespaces ${namesOf(namespaces)}`,
  ];
}

// The namespaces whose Clusters are held back after a read that failed, in the words of SPEC-0004, P25, then the
// message of each answer and the permission that a refused read takes.
function notReadLines(read: CountRead): string[] {
  const { held, failures } = read;

  return [
    ...(held.length === 0
      ? []
      : [
          `The Clusters of the ${held.length === 1 ? "namespace" : "namespaces"} ${namesOf(held)} could not be read, and are held back until a load of them ends well.`,
        ]),
    ...failures.map((failure) => failure.message),
    ...refusalLine(CLUSTERS, failures),
  ];
}

// The Clusters by their health, worst first, the stale ones beside: "1 Degraded, 2 Healthy (1 stale)". Nothing while an
// input of their marks still loads.
function healthLines(row: ClusterClassRow): string[] {
  const counts = countsOfObjects(row.clusters.map(({ status }) => ({ status, pending: row.pending })));

  if (counts.pending) return [];
  return [
    counts.groups
      .map(({ word, count, stale }) => `${count} ${word}${stale === 0 ? "" : ` (${stale} stale)`}`)
      .join(", "),
  ];
}

function clustersCell(row: ClusterClassRow): ClassClustersCell {
  const { clusters, clustersRead: read, clusterClass } = row;
  const count = clusters.length;
  const notCounted = (tooltip: readonly string[]): ClassClustersCell => ({
    state: "not-counted",
    text: CLUSTER_CLASS_WORDS.notCounted,
    count: undefined,
    label: undefined,
    tooltip,
  });

  if (read.state === "not-served") return notCounted([CLUSTER_CLASS_WORDS.clustersNotServed]);
  if (read.state === "loading" || read.waiting.length > 0) {
    return { state: "pending", text: "", count: undefined, label: undefined, tooltip: [] };
  }
  if (read.state === "not-counted") return notCounted(notReadLines(read));

  const where = countedWhere(read);

  if (count === 0) {
    const none = [CLUSTER_CLASS_WORDS.noCluster, ...where];

    // Never 0 from a read that is not whole (P4; kit, `docs/design.md`, "Status").
    return read.state === "in-part"
      ? notCounted([...none, ...notReadLines(read)])
      : { state: "none", text: "0", count: 0, label: undefined, tooltip: none };
  }

  const own = namespaceOf(clusterClass);
  const names = clusters.map(({ cluster }) => {
    const namespace = namespaceOf(cluster);

    return namespace === own ? (nameOf(cluster) ?? "") : `${namespace}/${nameOf(cluster)}`;
  });
  // The model notes on the health of a Cluster that it was not given its MachinePools, which this page does not read
  // ("What the view reads").
  const withoutPools = clusters.some(({ status }) =>
    status.notes.some((note) => note.code === "input-not-given" && note.input === "machinePools"),
  );

  const text = read.state === "in-part" ? `at least ${count}` : String(count);

  return {
    state: "counted",
    text,
    count,
    // The label takes the place of the number for a reader of the screen, so it never says as whole a count that is not
    // (SPEC-0012, "The states that are not the happy one", Partial).
    label:
      read.state === "in-part"
        ? `Open the Clusters of the ClusterClass ${nameOf(clusterClass)}, ${text}`
        : `Open the ${pluralOf(count, "Cluster", "Clusters")} of the ClusterClass ${nameOf(clusterClass)}`,
    tooltip: [
      ...healthLines(row),
      namesOf(names),
      ...where,
      ...(read.state === "in-part" ? notReadLines(read) : []),
      ...(withoutPools ? [CLUSTER_CLASS_WORDS.healthWithoutPools] : []),
    ],
  };
}

function templateLines(template: ClassTemplate): string[] {
  return template.form === "reference"
    ? [`${template.kind} ${template.name}`, template.apiVersion]
    : [
        `${template.kind}, ${CLUSTER_CLASS_WORDS.inline}`,
        ...(template.apiVersion === undefined ? [] : [template.apiVersion]),
      ];
}

function templateCell(template: ClassTemplate | undefined, none: string, machines?: ClassTemplate): TemplateCell {
  const ofMachines =
    machines === undefined
      ? []
      : [
          `Machines: ${machines.kind}${machines.form === "reference" ? ` ${machines.name}` : `, ${CLUSTER_CLASS_WORDS.inline}`}`,
        ];

  return template === undefined
    ? { text: "N/A", kind: undefined, tooltip: [none, ...ofMachines] }
    : { text: template.kind, kind: template.kind, tooltip: [...templateLines(template), ...ofMachines] };
}

// The names of the classes of workers of a kind, in the order of the class.
function workerClassesOf(classes: unknown): string[] {
  return listOf(classes).map((each) => textOf(fieldsOf(each)?.class) ?? "N/A");
}

function workersCell(workers: unknown): { readonly cell: WorkersCell; readonly names: readonly string[] } {
  const fields = fieldsOf(workers);
  const kinds = [
    { kind: "MachineDeployment", names: workerClassesOf(fields?.machineDeployments) },
    { kind: "MachinePool", names: workerClassesOf(fields?.machinePools) },
  ].filter(({ names }) => names.length > 0);
  const names = kinds.flatMap((each) => each.names);

  return {
    names,
    cell: {
      text:
        kinds.length === 0
          ? "0"
          : kinds.map(({ kind, names: { length } }) => pluralOf(length, `${kind} class`, `${kind} classes`)).join(", "),
      count: names.length,
      tooltip:
        kinds.length === 0
          ? [CLUSTER_CLASS_WORDS.noWorkers]
          : kinds.map(
              ({ kind, names: each }) =>
                `${pluralOf(each.length, `${kind} class`, `${kind} classes`)}: ${each.join(", ")}`,
            ),
    },
  };
}

// The Status of a class (P6): the condition whose message the cell shows, `VariablesReady` while its message has a line,
// then the first issue of the health whose condition has one, then `VariablesReady` again, which gives its reason, or
// nothing while it is not written.
function statusOfClass(row: ClusterClassRow): StatusCell {
  const { conditions, status } = row;
  const { health } = status;
  const says = (type: string): boolean => {
    const found =
      conditions.state === "read" ? conditions.conditions.find((condition) => condition.type === type) : undefined;

    return found?.parsedMessage.state === "read" && (headlineOf(found.parsedMessage) ?? "") !== "";
  };
  const issues = health.health === "none" ? [] : health.issues;
  const type = ["VariablesReady", ...issues.flatMap((issue) => (issue.form === "condition" ? [issue.type] : []))].find(
    says,
  );

  return statusCell(conditions, type ?? "VariablesReady");
}

// The words of a row that the search matches next to the fields that `getSearchFields()` of the host gives (P5): the
// kinds and the names of the templates that the class names, the names of its classes of workers, the names of the
// Clusters that were counted, and the words of the columns of state, none while they show the spinner.
function searchWords(cells: {
  readonly templates: readonly (ClassTemplate | undefined)[];
  readonly workers: readonly string[];
  readonly clusters: readonly string[];
  readonly state:
    | { readonly health: HealthCell; readonly activity: ActivityCell; readonly status: StatusCell }
    | undefined;
}): string[] {
  const { state } = cells;

  return [
    ...cells.templates.flatMap((template) =>
      template === undefined ? [] : [template.kind, ...(template.form === "reference" ? [template.name] : [])],
    ),
    ...cells.workers,
    ...cells.clusters,
    ...(state?.health.mark === undefined ? [] : [state.health.mark.word]),
    ...(state !== undefined && state.health.stale.length > 0 ? ["stale"] : []),
    ...(state?.activity.marks ?? []).flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
    ...(state?.status.reported === true && state.status.text !== "N/A" ? [state.status.text] : []),
  ];
}

// The templates that a class names (P5): those of its infrastructure, of its control plane and of the Machines of it,
// and those of its classes of workers.
function templatesOf(spec: ReturnType<typeof fieldsOf>): (ClassTemplate | undefined)[] {
  const workers = fieldsOf(spec?.workers);
  const classes = [...listOf(workers?.machineDeployments), ...listOf(workers?.machinePools)].map(fieldsOf);

  return [
    classTemplateOf(spec?.infrastructure),
    classTemplateOf(spec?.controlPlane),
    classTemplateOf(fieldsOf(spec?.controlPlane)?.machineInfrastructure),
    ...classes.flatMap((each) => [classTemplateOf(each?.bootstrap), classTemplateOf(each?.infrastructure)]),
  ];
}

export function rowCells(row: ClusterClassRow): ClusterClassRowCells {
  const { clusterClass, pending } = row;
  const spec = fieldsOf(clusterClass.spec);
  const templates = templatesOf(spec);
  const [infrastructure, controlPlane, machines] = templates;
  const workers = workersCell(spec?.workers);
  const clusters = clustersCell(row);
  const activity = activityCell(row.status);
  const health = healthCell(row.status, row.controllersReadOnce);
  const status = statusOfClass(row);

  return {
    clusters,
    infrastructure: templateCell(infrastructure, CLUSTER_CLASS_WORDS.noInfrastructure),
    controlPlane: templateCell(controlPlane, CLUSTER_CLASS_WORDS.noControlPlane, machines),
    workers: workers.cell,
    activity,
    health,
    status,
    search: searchWords({
      templates,
      workers: workers.names,
      clusters: clusters.state === "counted" ? row.clusters.map(({ cluster }) => nameOf(cluster) ?? "") : [],
      state: pending ? undefined : { health, activity, status },
    }),
    pending,
  };
}

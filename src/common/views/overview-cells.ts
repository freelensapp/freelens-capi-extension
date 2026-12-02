/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The objects of each Cluster of the overview and the cell Where of its list (SPEC-0006, P4 to P6), as pure functions
// of the results of the model, to which they add no rule of status (SPEC-0003, "How a view uses it"):
//
// - The objects: every object of a Cluster that the overview reads, as `clusterObjectsOf` of the context gives them,
//   each an object of the numbers, of what needs a look and of "Why", by its role: the Cluster, its control plane, its
//   MachineDeployments, MachinePools, MachineSets and Machines, its MachineHealthChecks, its infrastructure cluster
//   and its ClusterClass. An object whose result waits for an input waits; one that a reference names and that the
//   overview cannot read, or does not find, says why in the words of SPEC-0004, P18.
// - The cell Where: for each kind in that order, the objects of the Cluster that need a look (P5), for a kind of which
//   a Cluster has one its word of the counts of the tree, as `Control plane: Degraded`, for the others their counts in
//   the words and the order of the counts of the tree (SPEC-0005, P11), as `Machines: 2 Unhealthy (1 stale), 1
//   Unknown`, the kinds joined by a semicolon; "None" with its tooltip when no object needs a look. Its tooltip names
//   each of those objects with the whole words of its group of P4 and what its health rests on, twenty at most, then
//   how many more; the column sorts by how many objects need a look, the worst health first.

import { UNREAD_WORDS } from "./cluster-details";
import { pausedByAnnotation } from "./cluster-tree";
import { nameOf, namespaceOf, textOf } from "./objects";
import { groupOfObject, needsLook } from "./overview-counts";
import { reasonsOf, TOOLTIP_OBJECTS } from "./overview-reasons";
import { COUNT_ORDER } from "./tree-rows";

import type { ClusterObjects, InputState, Part, Unread } from "./context";
import type { OverviewObject } from "./overview-counts";
import type { CountWord } from "./tree-rows";

// The roles of the objects of a Cluster, in the order of the cell Where (P6), with the words of each: those of a kind
// of which a Cluster has one, and those of a kind of which it has several.
export const WHERE_ROLES = [
  { role: "controlPlane", words: "Control plane", single: true },
  { role: "machineDeployments", words: "MachineDeployments", single: false },
  { role: "machinePools", words: "MachinePools", single: false },
  { role: "machineSets", words: "MachineSets", single: false },
  { role: "machines", words: "Machines", single: false },
  { role: "healthChecks", words: "MachineHealthChecks", single: false },
  { role: "infrastructure", words: "Infrastructure cluster", single: true },
  { role: "clusterClass", words: "ClusterClass", single: true },
] as const;

export type WhereRole = (typeof WHERE_ROLES)[number]["role"];

// The objects of a Cluster as the parts of the overview read them: the Cluster, and the objects of each role.
export interface OverviewCluster {
  // `<namespace>/<name>`.
  readonly id: string;
  readonly cluster: OverviewObject;
  readonly roles: Readonly<Record<WhereRole, readonly OverviewObject[]>>;
}

function objectOf(id: string, part: Part, fallbackKind: string): OverviewObject {
  return {
    kind: textOf(part.object.kind) ?? fallbackKind,
    name: nameOf(part.object) ?? "",
    namespace: namespaceOf(part.object) ?? "",
    cluster: id,
    read: part.pending
      ? { state: "pending" }
      : { state: "read", status: part.status, pausedByAnnotation: pausedByAnnotation(part.object) },
  };
}

// The words of a reference that the overview does not read because its namespace is not read, as the class reference
// of a Cluster that names a namespace that the filter leaves out (P4).
const OUTSIDE_WORDS = "Its namespace is not among the namespaces that the overview reads.";

// An object of a role of which a Cluster has one: the object, or the reference that waits, that the overview cannot
// read, or whose object it does not find; nothing for a Cluster that names none, or whose kind is held back, which the
// notice of the kind says.
function singleOf(
  id: string,
  found: Part | InputState | Unread | undefined,
  kind: string,
  name: string,
  namespace: string,
): OverviewObject[] {
  if (found === undefined || found === "given") return [];

  const base = { kind, name, namespace, cluster: id };

  if (found === "pending") return [{ ...base, read: { state: "pending" } }];
  if (found === "held") return [];
  if (found === "not-read") return [{ ...base, read: { state: "not read", reason: OUTSIDE_WORDS } }];
  if ("unread" in found) {
    return [
      {
        ...base,
        read: { state: found.unread === "not-found" ? "not found" : "not read", reason: UNREAD_WORDS[found.unread] },
      },
    ];
  }
  return [objectOf(id, found, kind)];
}

// The objects of a role of which a Cluster has several: those read, each with its result; one that waits while their
// kind loads in the namespace of the Cluster, so that what counts them waits; none while their kind is held back there
// or not read, which the notice of the kind says.
function manyOf(id: string, found: readonly Part[] | InputState, kind: string, namespace: string): OverviewObject[] {
  if (found === "pending") return [{ kind, name: "", namespace, cluster: id, read: { state: "pending" } }];
  if (typeof found === "string") return [];
  return found.map((part) => objectOf(id, part, kind));
}

function referenceOf(value: unknown): { readonly kind: string; readonly name: string } {
  const fields = value as { readonly kind?: unknown; readonly name?: unknown } | undefined;

  return { kind: textOf(fields?.kind) ?? "", name: textOf(fields?.name) ?? "" };
}

// The objects of a Cluster, from what `clusterObjectsOf` of the context gives.
export function overviewClusterOf(objects: ClusterObjects): OverviewCluster {
  const cluster = objects.row.cluster;
  const namespace = namespaceOf(cluster) ?? "";
  const id = `${namespace}/${nameOf(cluster) ?? ""}`;
  const spec = cluster.spec as Readonly<Record<string, unknown>> | undefined;
  const controlPlane = referenceOf(spec?.controlPlaneRef);
  const infrastructure = referenceOf(spec?.infrastructureRef);
  const classRef = referenceOf((spec?.topology as Readonly<Record<string, unknown>> | undefined)?.classRef);
  const classNamespace =
    textOf(
      (
        (spec?.topology as Readonly<Record<string, unknown>> | undefined)?.classRef as
          | Readonly<Record<string, unknown>>
          | undefined
      )?.namespace,
    ) || namespace;

  return {
    id,
    cluster: {
      kind: "Cluster",
      name: nameOf(cluster) ?? "",
      namespace,
      cluster: id,
      read: objects.row.pending
        ? { state: "pending" }
        : { state: "read", status: objects.row.status, pausedByAnnotation: pausedByAnnotation(cluster) },
    },
    roles: {
      controlPlane: singleOf(id, objects.controlPlane, controlPlane.kind, controlPlane.name, namespace),
      machineDeployments: manyOf(id, objects.machineDeployments, "MachineDeployment", namespace),
      machinePools: manyOf(id, objects.machinePools, "MachinePool", namespace),
      machineSets: manyOf(id, objects.machineSets, "MachineSet", namespace),
      machines: manyOf(id, objects.machines, "Machine", namespace),
      healthChecks: manyOf(id, objects.healthChecks, "MachineHealthCheck", namespace),
      infrastructure: singleOf(id, objects.infrastructure, infrastructure.kind, infrastructure.name, namespace),
      clusterClass: singleOf(id, objects.clusterClass, "ClusterClass", classRef.name, classNamespace),
    },
  };
}

// Every object of a Cluster, the Cluster first, then its roles in the order of the cell Where.
export function objectsOfCluster(cluster: OverviewCluster): OverviewObject[] {
  return [cluster.cluster, ...WHERE_ROLES.flatMap(({ role }) => cluster.roles[role])];
}

// The word of the counts of the tree for an object (SPEC-0005, P11): the word of its health, "with no health", "not
// read" or "not found".
export function countWordOf(object: OverviewObject): CountWord | undefined {
  switch (object.read.state) {
    case "pending":
      return undefined;
    case "not read":
      return "not read";
    case "not found":
      return "not found";
    case "read": {
      const { health } = object.read.status.health;

      return health === "none" ? "with no health" : health;
    }
  }
}

function isStale(object: OverviewObject): boolean {
  return object.read.state === "read" && object.read.status.freshness.length > 0;
}

// The words of the objects of one role that need a look: the word of the one of a role of which a Cluster has one,
// with its stale mark; the counts of the others, in the order of `COUNT_ORDER`, each with its stale ones.
function roleWords(words: string, single: boolean, objects: readonly OverviewObject[]): string {
  const counts = new Map<CountWord, { count: number; stale: number }>();

  for (const object of objects) {
    const word = countWordOf(object);

    if (word === undefined) continue;

    const known = counts.get(word) ?? { count: 0, stale: 0 };

    counts.set(word, { count: known.count + 1, stale: known.stale + (isStale(object) ? 1 : 0) });
  }

  const groups = COUNT_ORDER.flatMap((word) => {
    const group = counts.get(word);

    if (group === undefined) return [];

    const stale = group.stale > 0 ? ` (${group.stale} stale)` : "";

    return [
      single && group.count === 1 ? `${word}${group.stale > 0 ? " (stale)" : ""}` : `${group.count} ${word}${stale}`,
    ];
  });

  return `${words}: ${groups.join(", ")}`;
}

// A line of the tooltip of the cell: an object, the whole words of its group of P4, and what its health rests on.
export interface WhereLine {
  readonly object: string;
  readonly group: string;
  readonly restsOn: string;
}

export interface WhereCell {
  // An object of the Cluster waits for an input: the cell shows the spinner of the host.
  readonly pending: boolean;
  readonly text: string;
  readonly tooltip: readonly WhereLine[];
  // The objects that the tooltip does not name, past the first twenty.
  readonly more: number;
  // The value by which the column sorts: the objects that need a look, the most first, then the worst health first.
  readonly sort: readonly [number, number];
}

// The words of "None", and its tooltip.
export const NONE_WORDS = "None";
export const NONE_TOOLTIP = "No object of the Cluster that the overview reads needs a look.";

export function whereCell(cluster: OverviewCluster): WhereCell {
  const all = objectsOfCluster(cluster);

  if (all.some((object) => object.read.state === "pending")) {
    return { pending: true, text: "", tooltip: [], more: 0, sort: [0, COUNT_ORDER.length] };
  }

  const parts: string[] = [];
  const looked: OverviewObject[] = [];

  for (const { role, words, single } of WHERE_ROLES) {
    const objects = cluster.roles[role].filter(needsLook);

    if (objects.length === 0) continue;
    looked.push(...objects);
    parts.push(roleWords(words, single, objects));
  }

  if (looked.length === 0) {
    return { pending: false, text: NONE_WORDS, tooltip: [], more: 0, sort: [0, COUNT_ORDER.length] };
  }

  const worst = Math.min(
    ...looked.map((object) => {
      const word = countWordOf(object);

      return word === undefined ? COUNT_ORDER.length : COUNT_ORDER.indexOf(word);
    }),
  );
  const lines = looked.slice(0, TOOLTIP_OBJECTS).map((object): WhereLine => {
    const [group] = reasonsOf([object]).groups;

    return {
      object: `${object.kind} ${object.namespace}/${object.name}`,
      group: groupOfObject(object) ?? "",
      restsOn: group?.restsOn ?? "",
    };
  });

  return {
    pending: false,
    text: parts.join("; "),
    tooltip: lines,
    more: Math.max(0, looked.length - TOOLTIP_OBJECTS),
    sort: [-looked.length, worst],
  };
}

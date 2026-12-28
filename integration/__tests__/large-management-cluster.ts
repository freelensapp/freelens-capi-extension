/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The large management cluster of the session of the overview (SPEC-0006, P17), as a pure function of the objects of
// `healthy`, which its unit test checks with no cluster. It is no state of the fixtures: the session makes it at run
// time, in a namespace of its own, which is the namespace of no state, applies it through the scripts of the test
// environment as they apply a state, and deletes it at its end. The repository holds none of it.
//
// It is 200 copies of the Cluster of `healthy`, each with its DevCluster, its KubeadmControlPlane with its one Machine,
// its MachineDeployment and its MachineSet with ten worker Machines, each a copy of the first worker of the set as the
// large Cluster of the tree copies it (`large-cluster.ts`), and its two MachineHealthChecks: each object named apart,
// by the name of its Cluster in the place of that of `healthy`, owned by its own objects, and labelled with its own
// Cluster, the counters of each at its Machines; and the ClusterClass of `healthy` with its templates, once. The
// Machines come without their infrastructure machines and their bootstrap configs, and a Cluster without the templates
// that its topology cloned, which neither the overview nor the details of a Cluster read, so that each Cluster has 18
// objects (P3). A copy carries only what the controllers write in that state, which the set of `healthy` captured (kit,
// `docs/testing.md`, "The test environment has two tiers"). Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { largeCluster } from "./large-cluster";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

// The namespace of the large management cluster, which is the namespace of no state of the fixtures.
export const OVERVIEW_LARGE_NAMESPACE = "freelens-capi-overview-large";

// The Clusters of the large management cluster, and the worker Machines of each.
export const LARGE_CLUSTERS = 200;
export const CLUSTER_WORKERS = 10;

// The kinds of each Cluster that the set copies (P17).
const CLUSTER_KINDS = new Set([
  "Cluster",
  "DevCluster",
  "KubeadmControlPlane",
  "MachineDeployment",
  "MachineSet",
  "Machine",
  "MachineHealthCheck",
]);

// A copy of a value with every string in which `from` appears written with `to` in its place.
function renamed<Value>(value: Value, from: string, to: string): Value {
  if (typeof value === "string") return value.split(from).join(to) as Value;
  if (Array.isArray(value)) return value.map((item) => renamed(item, from, to)) as Value;
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, renamed(item, from, to)])) as Value;
  }
  return value;
}

// The name of the Cluster of a number, from 1, written with as many digits as the last one, so that the names sort in
// the order of their numbers.
export function clusterName(number: number, clusters = LARGE_CLUSTERS): string {
  return `freelens-capi-overview-${String(number).padStart(String(clusters).length, "0")}`;
}

export interface LargeManagementCluster {
  // Every object of the set, in the namespace of the large management cluster.
  readonly objects: readonly KubeObject[];
  readonly namespace: string;
  // The names of the Clusters, in the order of their numbers.
  readonly clusters: readonly string[];
  // The name of the ClusterClass that every Cluster names.
  readonly clusterClass: string;
}

// The large management cluster, from the objects of `healthy`, with this many Clusters of this many workers each, in
// that namespace.
export function largeManagementCluster(
  healthy: readonly KubeObject[],
  clusters = LARGE_CLUSTERS,
  workers = CLUSTER_WORKERS,
  namespace = OVERVIEW_LARGE_NAMESPACE,
): LargeManagementCluster {
  const one = largeCluster(healthy, workers, namespace);
  const original = one.cluster;
  const ofCluster = one.objects.filter(
    (object) => CLUSTER_KINDS.has(object.kind) && object.metadata.name.includes(original),
  );
  const outside = ofCluster.filter((object) => !object.metadata.name.startsWith(original));

  if (outside.length > 0) {
    throw new Error(`Objects of the Cluster whose name does not start with it: ${outside.map((o) => o.metadata.name)}`);
  }

  // The ClusterClass and its templates, the objects that no Cluster names in its own name, once.
  const once = one.objects.filter(
    (object) =>
      !object.metadata.name.includes(original) && (object.kind === "ClusterClass" || object.kind.endsWith("Template")),
  );
  const classes = once.filter((object) => object.kind === "ClusterClass");

  if (classes.length !== 1) throw new Error(`The set holds ${classes.length} ClusterClasses, and not one`);

  const names = Array.from({ length: clusters }, (_, index) => clusterName(index + 1, clusters));
  const copies = names.flatMap((name) => ofCluster.map((object) => renamed(structuredClone(object), original, name)));

  return { objects: [...once, ...copies], namespace, clusters: names, clusterClass: classes[0].metadata.name };
}

// The names of the Machines of the set, or of those of one of its Clusters, by the Cluster that each names.
export function machineNamesOf(large: LargeManagementCluster, cluster?: string): string[] {
  return large.objects
    .filter((object) => object.kind === "Machine")
    .filter((object) => cluster === undefined || (object.spec as { clusterName?: string }).clusterName === cluster)
    .map((object) => object.metadata.name);
}

// The number of rows that the header of a list says that it holds, "2200 items", and undefined while it says none: before
// the list is ready, for a read that failed, or with a search, whose words count the rows that it keeps
// (freelens:packages/core/src/renderer/components/item-object-list/header.tsx:56-70, at v2.2.0).
export function countedItems(header: string): number | undefined {
  const match = /^(\d+) items?$/.exec(header.trim());

  return match === null ? undefined : Number(match[1]);
}

// What the names that a list shows lack of those expected, and what they have beyond them: a comparison of two arrays of
// 2,200 names would print them all.
export function nameDifferences(
  shown: readonly string[],
  expected: readonly string[],
): { missing: string[]; unexpected: string[] } {
  const names = new Set(shown);
  const wanted = new Set(expected);

  return {
    missing: expected.filter((name) => !names.has(name)),
    unexpected: shown.filter((name) => !wanted.has(name)),
  };
}

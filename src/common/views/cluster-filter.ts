/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The filter by Cluster of the lists of the kinds of a Cluster, which the parameter `cluster` of their pages holds
// (SPEC-0008, P2; SPEC-0009, P5), and the rule that tells whether an object is of a Cluster, in one place for the rows
// that a list shows under the chip of that filter and for the number of a door of the details of a Cluster that opens
// it (`cluster-details.ts`), so that the two never differ. Beside it, the same for the filter by ClusterClass of the page
// of the Clusters, its parameter `class` (SPEC-0012, P4): the rule that tells whether a Cluster is of a class, for the
// rows under the chip and for whoever counts the Clusters of a class, and what the page says of that filter.

import { fieldsOf, nameOf, namespaceOf, textOf } from "./objects";
import { namespaceRead } from "./read-state";
import { classReferenceOf, contractReferenceOf } from "./references";

import type { KubeObjectData } from "../status/index";
import type { ContextIndex, ListedControlPlane } from "./context";
import type { DetailsAddress, ObjectAddress } from "./details-address";
import type { NamespaceRead } from "./read-state";
import type { ResolvedReference } from "./references";

// Whether an object is of a Cluster (SPEC-0009, P5 and fact 2): its `spec.clusterName` is the name of the Cluster, and
// its namespace is that of the Cluster. The label `cluster.x-k8s.io/cluster-name`, by which `context.ts` finds the
// parts of a Cluster, does not say it here.
export function isOfCluster(object: KubeObjectData, namespace: string, name: string): boolean {
  return (namespaceOf(object) ?? "") === namespace && textOf(fieldsOf(object.spec)?.clusterName) === name;
}

// The objects that a list shows, of those that its page read: every one with no filter, those of the Cluster of the
// filter, and none for a value that names no Cluster, which the page says in the place of the rows (SPEC-0009, P5).
// The host types its objects by its own classes, and the rule reads two fields of each, whatever its class.
export function listedOf<Listed>(items: readonly Listed[], filter: DetailsAddress): Listed[] {
  if (filter.state === "closed") return [...items];
  if (filter.state === "invalid") return [];
  return items.filter((item) => isOfCluster(item as unknown as KubeObjectData, filter.namespace, filter.name));
}

// The control planes that their list shows under the filter by Cluster, of those that the page read (SPEC-0011, P2, "The
// page and its sidebar entry"): every one with no filter, the one whose Cluster is that of the filter, and none for a
// value that names no Cluster. A control plane has no field that names its Cluster, so its Cluster is the first by name
// of those that name it, as in its row.
export function listedControlPlanesOfCluster(
  index: ContextIndex,
  listed: readonly ListedControlPlane[],
  filter: DetailsAddress,
): readonly ListedControlPlane[] {
  if (filter.state === "closed") return listed;
  if (filter.state === "invalid") return [];
  return listed.filter(({ id, object }) => {
    if ((namespaceOf(object) ?? "") !== filter.namespace) return false;

    const [cluster] = index.clustersByControlPlane.get(id)?.get(`${filter.namespace}/${nameOf(object) ?? ""}`) ?? [];

    return cluster !== undefined && nameOf(cluster) === filter.name;
  });
}

// How the page read what tells the control plane of the Cluster of the filter, for the words in the place of the rows:
// the Clusters of its namespace, then the kind that the Cluster names, with the noun of the kind that is held back; or
// that this kind has no store, since the cluster does not serve it or its definition could not be read, with the control
// plane that the Cluster names and the resolution of its kind, from which the page says why, as its details do. No load
// of such a kind is held back, and none may end well.
export type ControlPlaneFilterRead =
  | { readonly read: NamespaceRead["state"]; readonly noun: "control planes" | "Clusters" }
  | {
      readonly read: "unread";
      readonly address: Extract<ObjectAddress, { state: "object" }>;
      readonly resolution: ResolvedReference;
    };

export function controlPlaneFilterRead(index: ContextIndex, filter: DetailsAddress): ControlPlaneFilterRead {
  const read = (state: NamespaceRead["state"]): ControlPlaneFilterRead => ({ read: state, noun: "control planes" });

  if (filter.state !== "cluster") return read("read");

  const { reads, clusters, controlPlanes } = index.objects;
  const { namespace, name } = filter;

  // A view of a cluster that serves no Clusters has none to name a control plane.
  if (clusters?.key === undefined) return read("read");

  const { state } = namespaceRead(reads, clusters.key, namespace);

  if (state === "held") return { read: "held", noun: "Clusters" };
  if (state !== "read") return read(state);

  const cluster = clusters.items.find((item) => namespaceOf(item) === namespace && nameOf(item) === name);
  const reference = contractReferenceOf(fieldsOf(cluster?.spec)?.controlPlaneRef);
  const kind = reference === undefined ? undefined : controlPlanes.get(`${reference.apiGroup}/${reference.kind}`);

  if (reference === undefined || kind === undefined) return read("read");
  if (kind.key === undefined) {
    const { resolution } = kind;
    const { apiGroup: group, name: plane } = reference;

    if (resolution.state === "pending") return read("pending");
    return {
      read: "unread",
      address: { state: "object", group, kind: reference.kind, namespace, name: plane },
      resolution,
    };
  }
  return read(namespaceRead(reads, kind.key, namespace).state);
}

// Whether a Cluster is of a ClusterClass (SPEC-0012, P4): `spec.topology.classRef.name` is the name of the class, and the
// namespace that the reference names, that of the Cluster when it names none, is the namespace of the class.
export function isOfClass(cluster: KubeObjectData, namespace: string, name: string): boolean {
  const reference = classReferenceOf(cluster);

  return reference !== undefined && reference.name === name && (reference.namespace ?? "") === namespace;
}

// The Clusters that the page of the Clusters shows, of those that it read, under the filter by ClusterClass: every one
// with no filter, those of the class of the filter, whether or not the page read the class itself, and none for a value
// that names no class (SPEC-0012, P4). The address of a class has the form of that of the details, `<namespace>/<name>`.
export function listedOfClass<Listed>(clusters: readonly Listed[], filter: DetailsAddress): Listed[] {
  if (filter.state === "closed") return [...clusters];
  if (filter.state === "invalid") return [];
  return clusters.filter((cluster) => isOfClass(cluster as unknown as KubeObjectData, filter.namespace, filter.name));
}

// What the page of the Clusters says of its filter by ClusterClass, or that the Clusters of the namespace of the class
// are still to load, which it shows with the spinner.
export type ClassFilterSays =
  { readonly state: "pending" } | { readonly state: "invalid" | "empty" | "outside" | "held"; readonly words: string };

// What the page says of its filter by ClusterClass, from how it read the Clusters of the namespace of the class and from
// how many rows the filter leaves (SPEC-0012, P4), or undefined for nothing to say. With no row the words stand in the
// place of the rows: that the value names no class, that no Cluster read is of the class, that the namespace filter does
// not select the namespace of the class, or that its Clusters are held back after a read that failed (SPEC-0004, P25),
// which is never said as not selected. A Cluster of another namespace may name the class too, so the last two hold with
// rows as well, over which the page shows them as a notice.
export function classFilterSays(
  filter: DetailsAddress,
  read: NamespaceRead["state"],
  rows: number,
): ClassFilterSays | undefined {
  if (filter.state === "closed") return undefined;
  if (filter.state === "invalid") {
    return {
      state: "invalid",
      words: `The address names no ClusterClass: the value of class is "${filter.value}", which is not <namespace>/<name>.`,
    };
  }
  switch (read) {
    case "outside":
      return {
        state: "outside",
        words: `The namespace ${filter.namespace} of the ClusterClass ${filter.name} is not selected in the namespace filter, so the page has not read the Clusters of that namespace.`,
      };
    case "held":
      return {
        state: "held",
        words: `The Clusters of the namespace ${filter.namespace} could not be read, and are held back until a load of them ends well.`,
      };
    case "pending":
      return rows === 0 ? { state: "pending" } : undefined;
    case "read":
      return rows === 0
        ? { state: "empty", words: `No Clusters of the ClusterClass ${filter.name} in the selected namespaces` }
        : undefined;
  }
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The proof that a Machine, or a MachinePool, and a Node are a pair (SPEC-0023, "The proof"), one function for both
// ways (P5), and what it compares, taken from the objects as they were read. Plain data in, plain data out.

import { annotationOf, fieldsOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";

import type { KubeObjectData } from "../status/index";

/** The Cluster of a Machine or of a MachinePool; its uid is absent while the view has not read it. */
export interface ClusterKey {
  readonly namespace: string;
  readonly name: string;
  readonly uid?: string;
}

/** What a Machine or a MachinePool says of its Node: the fields that the proof compares, and no other (P10). */
export type NodeIdentity =
  | {
      readonly kind: "Machine";
      readonly namespace: string;
      readonly name: string;
      readonly cluster: ClusterKey;
      /** `status.nodeRef.name`. */
      readonly node: string;
      readonly providerID?: string;
      readonly machineID?: string;
      readonly systemUUID?: string;
    }
  | {
      readonly kind: "MachinePool";
      readonly namespace: string;
      readonly name: string;
      readonly cluster: ClusterKey;
      /** The name and the uid of one item of `status.nodeRefs`. */
      readonly node: string;
      readonly nodeUid?: string;
    };

/** What a Node says of itself, and what its annotations claim of its Machine (F4). */
export interface NodeFacts {
  readonly name: string;
  readonly uid?: string;
  readonly providerID?: string;
  readonly machineID?: string;
  readonly systemUUID?: string;
  readonly clusterName?: string;
  readonly clusterNamespace?: string;
  readonly machine?: string;
  readonly ownerKind?: string;
  readonly ownerName?: string;
}

/** What differs, in the order of the table of "The proof"; the words are those of `node-words.ts`. */
export type ProofField =
  "node" | "providerID" | "machineID" | "systemUUID" | "clusterName" | "clusterNamespace" | "machine" | "uid";

/** `differs` names the first field that does; without it only the provider ID matches, which is not enough. */
export type Proof = { readonly proved: true } | { readonly proved: false; readonly differs?: ProofField };

// The annotations that the controllers put on a Node (F4; cluster-api:api/core/v1beta2/common_types.go).
const CLUSTER_NAME_ANNOTATION = "cluster.x-k8s.io/cluster-name";
const CLUSTER_NAMESPACE_ANNOTATION = "cluster.x-k8s.io/cluster-namespace";
const MACHINE_ANNOTATION = "cluster.x-k8s.io/machine";
const OWNER_KIND_ANNOTATION = "cluster.x-k8s.io/owner-kind";
const OWNER_NAME_ANNOTATION = "cluster.x-k8s.io/owner-name";

const DNS_NAME = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;
const DNS_NAME_LENGTH = 253;

/** Whether a text is a DNS name that may enter a path: RFC 1123, 253 characters (P9). */
export function isDnsName(text: unknown): text is string {
  return typeof text === "string" && text.length <= DNS_NAME_LENGTH && DNS_NAME.test(text);
}

// The keys of an object that have a value: an identity goes through a message, whose keys are checked whole (P10).
function held<T extends object>(fields: T): { [K in keyof T]: Exclude<T[K], undefined> } {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as {
    [K in keyof T]: Exclude<T[K], undefined>;
  };
}

// A text that holds something: an empty provider ID, or an empty id of a machine, proves nothing.
function filled(value: unknown): string | undefined {
  return textOf(value) || undefined;
}

// The ids of `status.nodeInfo`, on a Machine as on a Node; never `bootID`, which is stale after a reboot (F3).
function machineIdsOf(object: KubeObjectData): Pick<NodeFacts, "machineID" | "systemUUID"> {
  const info = fieldsOf(fieldsOf(object.status)?.nodeInfo);

  return { machineID: filled(info?.machineID), systemUUID: filled(info?.systemUUID) };
}

// What a Machine and a MachinePool have alike: their address and that of their Cluster, all required by the schema.
function ownerOf(object: KubeObjectData, uid: string | undefined) {
  const namespace = filled(namespaceOf(object));
  const name = filled(nameOf(object));
  const cluster = filled(fieldsOf(object.spec)?.clusterName);

  return namespace === undefined || name === undefined || cluster === undefined
    ? undefined
    : { namespace, name, cluster: held({ namespace, name: cluster, uid: filled(uid) }) as ClusterKey };
}

/**
 * The identity of a Machine as it was read; undefined with no Node, and with no Cluster, which the schema requires.
 * `clusterUid` is that of its Cluster, when known.
 */
export function machineIdentityOf(machine: KubeObjectData, clusterUid?: string): NodeIdentity | undefined {
  const owner = ownerOf(machine, clusterUid);
  const node = filled(fieldsOf(fieldsOf(machine.status)?.nodeRef)?.name);

  if (owner === undefined || node === undefined) return undefined;
  return held({
    kind: "Machine" as const,
    ...owner,
    node,
    providerID: filled(fieldsOf(machine.spec)?.providerID),
    ...machineIdsOf(machine),
  });
}

/** The identity of a MachinePool for one of its Nodes, by its name; undefined when no item has it. */
export function poolIdentityOf(pool: KubeObjectData, node: string, clusterUid?: string): NodeIdentity | undefined {
  const owner = ownerOf(pool, clusterUid);
  const item = listOf(fieldsOf(pool.status)?.nodeRefs)
    .map(fieldsOf)
    .find((reference) => reference?.name === node);

  if (owner === undefined || item === undefined) return undefined;
  return held({ kind: "MachinePool" as const, ...owner, node, nodeUid: filled(item.uid) });
}

/** The facts of a Node as it was read. An annotation that is there and empty is a claim too, and a wrong one. */
export function nodeFactsOf(node: KubeObjectData): NodeFacts {
  return held({
    name: nameOf(node) ?? "",
    uid: filled(metadataOf(node)?.uid),
    providerID: filled(fieldsOf(node.spec)?.providerID),
    ...machineIdsOf(node),
    clusterName: annotationOf(node, CLUSTER_NAME_ANNOTATION),
    clusterNamespace: annotationOf(node, CLUSTER_NAMESPACE_ANNOTATION),
    machine: annotationOf(node, MACHINE_ANNOTATION),
    ownerKind: annotationOf(node, OWNER_KIND_ANNOTATION),
    ownerName: annotationOf(node, OWNER_NAME_ANNOTATION),
  });
}

/** The proof, every row of it, for both ways (P5). */
export function proofOf(identity: NodeIdentity, node: NodeFacts): Proof {
  if (identity.node !== node.name) return { proved: false, differs: "node" };
  if (identity.kind === "MachinePool") {
    return identity.nodeUid !== undefined && identity.nodeUid === node.uid
      ? { proved: true }
      : { proved: false, differs: "uid" };
  }
  if (identity.providerID === undefined || identity.providerID !== node.providerID) {
    return { proved: false, differs: "providerID" };
  }

  // Each of these is compared when the side that may not have it has it, and `held` is that side.
  const rows: readonly { field: ProofField; held: string | undefined; other: string | undefined; more: boolean }[] = [
    { field: "machineID", held: identity.machineID, other: node.machineID, more: true },
    { field: "systemUUID", held: identity.systemUUID, other: node.systemUUID, more: true },
    { field: "clusterName", held: node.clusterName, other: identity.cluster.name, more: false },
    { field: "clusterNamespace", held: node.clusterNamespace, other: identity.cluster.namespace, more: false },
    { field: "machine", held: node.machine, other: identity.name, more: true },
  ];
  const compared = rows.filter((row) => row.held !== undefined);
  const differs = compared.find((row) => row.held !== row.other)?.field;

  if (differs !== undefined) return { proved: false, differs };
  // At least one more than the provider ID, which proves little across clusters (F2).
  return { proved: compared.some((row) => row.more) };
}

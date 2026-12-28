/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Whether a Cluster is the one that the user is in, the management cluster itself (SPEC-0026, P5, "The management cluster
// itself"): what is kept of each Node of the management cluster, and the two proofs that compare them with the Cluster.
// `src/renderer/reads/management-nodes-read.ts` alone lists the Nodes.

import { annotationOf, fieldsOf, listOf, nameOf, namespaceOf, textOf } from "./objects";

import type { ClusterObject, KubeObjectData } from "../status/index";
import type { InputState } from "./context";

/** What is kept of a Node, and nothing else of it (SPEC-0026, P11). */
export interface ManagementNode {
  readonly name: string;
  /** The two annotations that the project writes on each Node of a workload cluster (F10). */
  readonly clusterName?: string;
  readonly clusterNamespace?: string;
  readonly providerID?: string;
}

/** The answer of the one list of the Nodes: `late` after 5 seconds with none, which a later answer still replaces. */
export type ManagementNodes =
  | { readonly state: "reading" }
  | { readonly state: "late" }
  | { readonly state: "read"; readonly nodes: readonly ManagementNode[] }
  | { readonly state: "failed"; readonly message: string };

/** What the two proofs say of a Cluster, in the rows of the table of the spec. */
export type SelfManaged =
  | { readonly state: "no" }
  /** Both proofs: `node` is the Node that they name. */
  | { readonly state: "yes"; readonly node: string }
  /** The annotations alone, the machines compared or not. */
  | { readonly state: "by-name"; readonly node: string }
  /** The provider ID alone, with the kind and the name of the Machine or of the MachinePool that has it. */
  | { readonly state: "by-machine"; readonly node: string; readonly kind: string; readonly name: string }
  /** No annotations of this Cluster, and its Machines or its MachinePools were not read. */
  | { readonly state: "machines-not-read" };

const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
const CLUSTER_NAMESPACE = "cluster.x-k8s.io/cluster-namespace";

/** What is kept of an item of the list of the Nodes; undefined for one with no name. */
export function managementNodeOf(node: unknown): ManagementNode | undefined {
  const fields = fieldsOf(node);

  if (fields === undefined) return undefined;

  const object = fields as unknown as KubeObjectData;
  const name = nameOf(object);

  if (!name) return undefined;

  const clusterName = annotationOf(object, CLUSTER_NAME);
  const clusterNamespace = annotationOf(object, CLUSTER_NAMESPACE);
  const providerID = textOf(fieldsOf(fields.spec)?.providerID);

  return {
    name,
    ...(clusterName ? { clusterName } : {}),
    ...(clusterNamespace ? { clusterNamespace } : {}),
    ...(providerID ? { providerID } : {}),
  };
}

/** Compares the Nodes of the management cluster with a Cluster, its Machines and its MachinePools. */
export function selfManagedOf(
  cluster: ClusterObject,
  machines: readonly KubeObjectData[] | InputState,
  machinePools: readonly KubeObjectData[] | InputState,
  nodes: readonly ManagementNode[],
): SelfManaged {
  const name = nameOf(cluster);
  const namespace = namespaceOf(cluster);
  // By name: both annotations on one Node.
  const marked = nodes.filter(
    (node) =>
      node.clusterName !== undefined &&
      node.clusterNamespace !== undefined &&
      node.clusterName === name &&
      node.clusterNamespace === namespace,
  );
  // By machine: the same provider ID, letter by letter, of a Machine first, then of a MachinePool.
  const owners = ownersOfProviderIDs(machines, machinePools);
  const same = nodes.flatMap(({ name: node, providerID }) => {
    const owner = providerID === undefined ? undefined : owners.get(providerID);

    return owner === undefined ? [] : [{ node, ...owner }];
  });
  const machine = same.find(({ kind }) => kind === "Machine") ?? same[0];
  const [first] = marked;

  if (first !== undefined && machine !== undefined) {
    // The Node that has both proofs, when there is one: the two may come from two Nodes, and refuse all the same.
    const both = marked.find(({ providerID }) => providerID !== undefined && owners.has(providerID));

    return { state: "yes", node: (both ?? first).name };
  }
  if (first !== undefined) return { state: "by-name", node: first.name };
  if (machine !== undefined) return { state: "by-machine", ...machine };
  // Not known, and never "no", while one of the two kinds is not read.
  return typeof machines === "string" || typeof machinePools === "string"
    ? { state: "machines-not-read" }
    : { state: "no" };
}

// The Machine or the MachinePool of each provider ID that the Cluster has; an empty one is no proof.
function ownersOfProviderIDs(
  machines: readonly KubeObjectData[] | InputState,
  machinePools: readonly KubeObjectData[] | InputState,
): ReadonlyMap<string, { readonly kind: string; readonly name: string }> {
  const owners = new Map<string, { readonly kind: string; readonly name: string }>();
  const add = (kind: string, object: KubeObjectData, value: unknown) => {
    const providerID = textOf(value);

    if (providerID && !owners.has(providerID)) owners.set(providerID, { kind, name: nameOf(object) ?? "" });
  };

  if (typeof machines !== "string") {
    for (const machine of machines) add("Machine", machine, fieldsOf(machine.spec)?.providerID);
  }
  if (typeof machinePools !== "string") {
    for (const pool of machinePools) {
      for (const providerID of listOf(fieldsOf(pool.spec)?.providerIDList)) add("MachinePool", pool, providerID);
    }
  }
  return owners;
}

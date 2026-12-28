/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the status model takes to say what a control plane loses with one of its Machines, from the reads of a view, and the
// names of its answer in a sentence (SPEC-0021, "What the control plane loses"): for the actions on the Machine and for the
// stages of its deletion alike.

import { inputStateOf } from "./context";
import { roleOf } from "./machine-cells";
import { fieldsOf, metadataOf, namespaceOf, ownersOf, textOf } from "./objects";
import { lookup } from "./reference-sections";
import { contractReferenceOf, isKubeadmControlPlane } from "./references";
import { MACHINE_WORDS } from "./words";

import type { ClusterObject, MachineObject, MemberInput } from "../status/index";
import type { ContextIndex } from "./context";

/** The Cluster of a Machine, its control plane and its control plane Machines, or that one of them is still loading. */
export function memberInputOf(index: ContextIndex, machine: MachineObject): MemberInput | "pending" {
  const { reads } = index.objects;
  const namespace = namespaceOf(machine) ?? "";
  const named = `${namespace}/${textOf(fieldsOf(machine.spec)?.clusterName) ?? ""}`;
  const clusters = inputStateOf(reads, index.objects.clusters?.key, namespace);

  if (clusters === "pending") return "pending";

  // Held back or not read, no Cluster is in the index.
  const cluster = index.clusters.get(named);

  // A deletion of the Cluster is the answer by itself: it does not wait for the rest.
  if (cluster !== undefined && textOf(metadataOf(cluster)?.deletionTimestamp)) {
    return { cluster, controlPlane: undefined, machines: undefined };
  }

  const controlPlane = cluster === undefined ? undefined : controlPlaneOf(index, machine, cluster, namespace);
  const machines = inputStateOf(reads, index.objects.machines.key, namespace);

  if (controlPlane === "pending" || machines === "pending") return "pending";
  return {
    cluster,
    controlPlane,
    machines:
      machines === "given"
        ? (index.machinesByCluster.get(named) ?? []).filter((each) => roleOf(each) === MACHINE_WORDS.controlPlane)
        : undefined,
  };
}

// The control plane that a Cluster names, as the views of a Machine read it.
function controlPlaneOf(
  index: ContextIndex,
  machine: MachineObject,
  cluster: ClusterObject,
  namespace: string,
): MemberInput["controlPlane"] | "pending" {
  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);
  const owner = ownersOf(machine).find(({ controller }) => controller);

  // A KubeadmControlPlane that its Cluster does not name is not read by it: of the members that it counts, nothing is
  // known.
  if (
    owner !== undefined &&
    isKubeadmControlPlane(owner.group, owner.kind) &&
    (reference?.apiGroup !== owner.group || reference.kind !== owner.kind || reference.name !== owner.name)
  ) {
    return undefined;
  }
  if (reference === undefined) return "none";

  const found = lookup(index.objects.reads, index.objects.controlPlanes, reference, namespace);

  if (found.state === "found") return found.object;
  if (found.read.state === "pending") return "pending";
  return found.read.reason === "not-found" ? "none" : undefined;
}

/** Names in a sentence: `a`, `a and b`, `a, b and c`. */
export function namesInWords(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the actions on an object with Machines share (SPEC-0018, SPEC-0020): the object of a request, what the status
// model says of it, of its Cluster and of its control plane, and the words of the drain. Pure.

import { clusterRowOf } from "./context";
import { groupOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { addressOf } from "./tree-address";
import { SCALE_WORDS } from "./words";

import type { ActivityName, KubeObjectData, ObjectStatus } from "../status/index";
import type { ContextIndex, MachineClusterInput, StatusMemo } from "./context";
import type { WriteTarget } from "./write-requests";

/** The object of a request, by its own `apiVersion`; `resource` is its plural. */
export function writeTargetOf(object: KubeObjectData, kind: string, resource: string): WriteTarget {
  const apiVersion = textOf(object.apiVersion) ?? "";

  return {
    group: groupOf(apiVersion),
    version: apiVersion.slice(apiVersion.indexOf("/") + 1),
    resource,
    kind,
    namespace: namespaceOf(object) ?? "",
    name: nameOf(object) ?? "",
    uid: textOf(metadataOf(object)?.uid) ?? "",
  };
}

/** Whether an object has a deletion timestamp. */
export function isDeleting(object: KubeObjectData): boolean {
  return textOf(metadataOf(object)?.deletionTimestamp) !== undefined;
}

/** Whether the status model gives an object that activity, whatever its state. */
export function isDoing(status: ObjectStatus | undefined, name: ActivityName): boolean {
  return status?.activities.state === "read" && status.activities.activities.some((each) => each.name === name);
}

/** For how long the Node of a Machine that goes is drained: unset and 0 are no limit (SPEC-0018, F14). */
export function drainWords(seconds: number | undefined): string {
  if (seconds === undefined || seconds === 0) return SCALE_WORDS.drainedWithNoLimit;

  const [count, unit] = seconds % 60 === 0 ? [seconds / 60, "minute"] : [seconds, "second"];

  return SCALE_WORDS.drained(`${count} ${unit}${count === 1 ? "" : "s"}`);
}

/** What the model computes for the Cluster of an object and for its control plane, each undefined while not read. */
export interface ClusterStatuses {
  readonly cluster: ObjectStatus | undefined;
  readonly controlPlane: ObjectStatus | undefined;
}

/** From the reads that the view of the object has already: in the tree the Cluster is its node, so that both agree. */
export function clusterStatusesOf(
  {
    index,
    now,
    memo,
    statusOf,
  }: {
    readonly index: ContextIndex;
    readonly now: number;
    readonly memo: StatusMemo;
    readonly statusOf?: (node: string) => { readonly status: ObjectStatus } | undefined;
  },
  cluster: MachineClusterInput,
): ClusterStatuses {
  if (typeof cluster === "string") return { cluster: undefined, controlPlane: undefined };

  const row = clusterRowOf(index, cluster.object, now, memo);
  const node = statusOf?.(addressOf("cluster.x-k8s.io", "Cluster", nameOf(cluster.object) ?? ""));

  return {
    cluster: (node ?? row).status,
    controlPlane: typeof row.controlPlane === "object" ? row.controlPlane.status : undefined,
  };
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the actions on an object with Machines share (SPEC-0018, SPEC-0020): the object of a request, the place of a field
// in the topology of its Cluster, what the status model says of it, of its Cluster and of its control plane, and the
// words of the drain. Pure.

import { DEFERRED_REASONS } from "../status/activity";
import { conditionsOf } from "../status/index";
import { clusterRowOf } from "./context";
import { groupOf, labelOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { addressOf } from "./tree-address";
import { SCALE_WORDS } from "./words";
import { indexOfItem, placeOfItem, valueAt } from "./write-requests";

import type { ActivityName, KubeObjectData, ObjectStatus } from "../status/index";
import type { ContextIndex, MachineClusterInput, StatusMemo } from "./context";
import type { TopologyWorkers } from "./replica-cells";
import type { FieldPatch, WriteTarget } from "./write-requests";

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

/** Where a field is, when it is not of the object itself: in the topology of its Cluster (SPEC-0018, G2, P3). */
export type TopologyPlace = Pick<FieldPatch, "guards" | "path" | "label">;

/** A field of the topology of a Cluster: the Cluster as the target of its write, its place and its value as read. */
export interface FieldOfTopology {
  readonly target: WriteTarget;
  readonly place: TopologyPlace;
  /** Null for one that is not set. */
  readonly value: unknown;
}

const TOPOLOGY = "/spec/topology";

/**
 * The field that the entry of an object of the workers has in the topology of its Cluster, the entry being found by its
 * name at every call, so that one whose index changed stays the same, with the same label (G2); undefined when the
 * topology has none. `rest` is the pointer from the entry, as `/rollout/after`.
 */
export function fieldOfEntry(
  object: KubeObjectData,
  workers: TopologyWorkers,
  cluster: KubeObjectData,
  rest: string,
): FieldOfTopology | undefined {
  const list = `${TOPOLOGY}/workers/${workers.list}`;
  const name = labelOf(object, workers.nameLabel);
  const index = name === undefined ? undefined : indexOfItem(cluster, list, name);

  if (name === undefined || index === undefined) return undefined;
  return fieldAt(
    cluster,
    placeOfItem({ list, index, name, rest }),
    `spec.topology.workers.${workers.list}[${name}]${dotted(rest)}`,
  );
}

/** The same of the control plane of a topology, which is no entry of a list and has no guard. */
export function fieldOfControlPlane(cluster: KubeObjectData, rest: string): FieldOfTopology {
  const path = `${TOPOLOGY}/controlPlane${rest}`;

  return fieldAt(cluster, { guards: [], path }, `spec.topology.controlPlane${dotted(rest)}`);
}

function fieldAt(cluster: KubeObjectData, place: Pick<FieldPatch, "guards" | "path">, label: string): FieldOfTopology {
  return {
    target: writeTargetOf(cluster, "Cluster", "clusters"),
    place: { ...place, label },
    value: valueAt(cluster, place.path),
  };
}

/** The rest of a pointer as a label has it: `/rollout/after` is `.rollout.after`. */
function dotted(rest: string): string {
  return rest.replaceAll("/", ".");
}

/** Whether an object has a deletion timestamp. */
export function isDeleting(object: KubeObjectData): boolean {
  return textOf(metadataOf(object)?.deletionTimestamp) !== undefined;
}

/** Whether the status model gives an object that activity, whatever its state. */
export function isDoing(status: ObjectStatus | undefined, name: ActivityName): boolean {
  return status?.activities.state === "read" && status.activities.activities.some((each) => each.name === name);
}

/** What holds back a number that the topology gives to its objects (SPEC-0018, "What the confirmation says"). */
export interface TopologyFacts {
  /** The Cluster is paused, by its field or its annotation. */
  readonly paused: boolean;
  readonly upgrading: boolean;
  /** That Upgrading is Blocked by a reason of an upgrade that was deferred (F8). */
  readonly deferred: boolean;
  /** `TopologyReconciled` is False with `ReconcileFailed`. */
  readonly failing: boolean;
}

/** From the status model alone; every fact is false for a Cluster whose status is not there. */
export function topologyFactsOf(cluster: KubeObjectData, status: ObjectStatus | undefined): TopologyFacts {
  const activities = status?.activities.state === "read" ? status.activities.activities : [];
  // No condition reads the time of the evaluation.
  const read = status === undefined ? undefined : conditionsOf(cluster, { now: Number.NaN });
  const conditions = read?.state === "read" ? read.conditions : [];

  return {
    paused: isDoing(status, "Paused"),
    upgrading: isDoing(status, "Upgrading"),
    // By the reason that the activity gives, and never by a message (F8).
    deferred: activities.some(
      ({ name, state, condition }) =>
        name === "Upgrading" &&
        state === "Blocked" &&
        condition?.reason !== undefined &&
        DEFERRED_REASONS.includes(condition.reason),
    ),
    failing: conditions.some(
      ({ type, status, reason }) => type === "TopologyReconciled" && status === "False" && reason === "ReconcileFailed",
    ),
  };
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

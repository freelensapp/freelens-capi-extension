/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of a restart whose date the topology of the Cluster sets compare (SPEC-0020, D2 to D4, R2), as pure
// functions, which `test/restart-topology-checks.test.ts` holds. Its name does not match `*.tests.ts`, so Vitest does
// not collect it as a session.

import { isDeepStrictEqual } from "node:util";
import { pathOf } from "./actions-objects";
import { otherChanges, writtenDateProblems } from "./actions-restart-checks";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { writtenOf } from "./topology-scaling-objects";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { Operation } from "./actions-restart-checks";
import type { TopologyPlace } from "./topology-scaling-objects";

type Fields = Record<string, any>;

/** The namespace of the steps, beside that of the session. */
export function restartTopologyNamespaceOf(namespace: string): string {
  return `${namespace}-restart`;
}

/** The field of a date of a topology as the confirmation names it, an entry by its name. */
export function labelOfDate(place: TopologyPlace): string {
  return place === "controlPlane"
    ? "spec.topology.controlPlane.rollout.after"
    : `spec.topology.workers.${place.list}[${place.name}].rollout.after`;
}

// The holder of a date in a Cluster, by its pointer.
const pointerOf = (place: TopologyPlace): string =>
  place === "controlPlane" ? "/spec/topology/controlPlane" : `/spec/topology/workers/${place.list}/${place.index}`;

// The entry at that index, or the control plane; one that is not there, or has another name, is an error.
function holderIn(cluster: KubeObject, place: TopologyPlace): Fields {
  const topology = (cluster.spec as Fields).topology as Fields | undefined;
  const holder: Fields | undefined =
    place === "controlPlane" ? topology?.controlPlane : topology?.workers?.[place.list]?.[place.index];

  if (holder === undefined) throw new Error(`${cluster.metadata.name} has nothing at ${pointerOf(place)}`);
  if (place !== "controlPlane" && holder.name !== place.name) {
    throw new Error(`${cluster.metadata.name} has the entry ${holder.name} at ${pointerOf(place)}, not ${place.name}`);
  }
  return holder;
}

/** The date that the topology of a Cluster has at a place, null for none; an entry of another name is an error. */
export function topologyDateOf(cluster: KubeObject, place: TopologyPlace): string | null {
  return holderIn(cluster, place).rollout?.after ?? null;
}

const nameTests = (place: TopologyPlace): Operation[] =>
  place === "controlPlane" ? [] : [{ op: "test", path: `${pointerOf(place)}/name`, value: place.name }];

/**
 * What `kubectl` writes to give a place of a topology a date, or, with null, to take its whole `rollout` away, which is
 * an error for one that holds more than a date: no operation where there is none.
 */
export function topologyDateOperations(
  cluster: KubeObject,
  place: TopologyPlace,
  date: string | null,
): readonly Operation[] {
  const rollout = holderIn(cluster, place).rollout as Fields | undefined;
  const path = `${pointerOf(place)}/rollout`;

  if (date !== null) {
    return [
      ...nameTests(place),
      rollout === undefined
        ? { op: "add", path, value: { after: date } }
        : { op: "add", path: `${path}/after`, value: date },
    ];
  }
  if (rollout === undefined) return [];

  const others = Object.keys(rollout).filter((key) => key !== "after");

  if (others.length > 0) throw new Error(`${path} of ${cluster.metadata.name} holds ${others.join(", ")} too`);
  return [...nameTests(place), { op: "remove", path }];
}

/**
 * The strategy that R2 gives the class of its MachineDeployment: with none in the class the webhook would write its own
 * default, a surge of 1, again after any loss, and nothing would show it (S10). A percentage is no such default, and of 2
 * or 3 Machines this one is a surge of 1 too, so the rollouts of R2 go as they would without it.
 */
export const CLASS_STRATEGY = { type: "RollingUpdate", rollingUpdate: { maxSurge: "30%" } } as const;

/**
 * What `kubectl` writes to give a class of the MachineDeployments of a ClusterClass that strategy, or to take it away
 * again: no operation where it is so already, and an error for a class that is not there or has a rollout of its own.
 */
export function classStrategyOperations(clusterClass: KubeObject, name: string, isGiven: boolean): Operation[] {
  const { name: owner } = clusterClass.metadata;
  const classes = ((clusterClass.spec as Fields).workers?.machineDeployments ?? []) as Fields[];
  const index = classes.findIndex((candidate) => candidate.class === name);

  if (index === -1) throw new Error(`${owner} has no class ${name}`);

  const { rollout } = classes[index];
  const base = `/spec/workers/machineDeployments/${index}`;

  if (rollout !== undefined && !isDeepStrictEqual(rollout, { strategy: CLASS_STRATEGY })) {
    throw new Error(`The class ${name} of ${owner} has a rollout of its own: ${JSON.stringify(rollout)}`);
  }
  if ((rollout !== undefined) === isGiven) return [];
  return [
    { op: "test", path: `${base}/class`, value: name },
    isGiven
      ? { op: "add", path: `${base}/rollout`, value: { strategy: CLASS_STRATEGY } }
      : { op: "remove", path: `${base}/rollout` },
  ];
}

/** The PATCH of a restart in the topology of a Cluster, whole: the uid, the name of an entry, the date shown, the new one. */
export function topologyRestartOf(
  cluster: KubeObject,
  place: TopologyPlace,
  from: string | null,
  to: string,
): NamedWrite {
  // With none there the restart is of the object, and never of the Cluster ("What is written").
  if (from === null) throw new Error(`The topology of ${cluster.metadata.name} sets no ${labelOfDate(place)}`);

  const path = `${pointerOf(place)}/rollout/after`;

  return {
    method: "PATCH",
    path: `${API_KUBE_PREFIX}${pathOf(writtenOf(cluster))}`,
    query: "",
    body: [
      { op: "test", path: "/metadata/uid", value: cluster.metadata.uid },
      ...nameTests(place),
      { op: "test", path, value: from },
      { op: "replace", path, value: to },
    ],
  };
}

// Whether the fields of an entry of `managedFields` hold the date of a place, by the exact keys: that of an item of a
// list is the JSON of its name alone.
function holdsDate(fieldsV1: unknown, place: TopologyPlace): boolean {
  const topology = (fieldsV1 as Fields | undefined)?.["f:spec"]?.["f:topology"] as Fields | undefined;

  if (place === "controlPlane") return topology?.["f:controlPlane"]?.["f:rollout"]?.["f:after"] !== undefined;

  const entries = (topology?.["f:workers"]?.[`f:${place.list}`] ?? {}) as Record<string, Fields>;

  return Object.entries(entries).some(
    ([key, fields]) =>
      key.startsWith("k:") &&
      isDeepStrictEqual(JSON.parse(key.slice(2)), { name: place.name }) &&
      fields["f:rollout"]?.["f:after"] !== undefined,
  );
}

function withoutDate(cluster: KubeObject, place: TopologyPlace): KubeObject {
  const copy = structuredClone(cluster);

  delete holderIn(copy, place).rollout?.after;
  return copy;
}

/**
 * What a restart left of a Cluster that is not its date alone: a date that is not of whole seconds in UTC, or that is
 * not within five seconds of the time that the API server gives the write of Freelens; another manager of it, since a
 * new value takes the field from whoever had it; another field that changed. None when right. Both are read with their
 * managed fields.
 */
export function topologyDateProblems(before: KubeObject, after: KubeObject, place: TopologyPlace): string[] {
  const others = otherChanges(withoutDate(before, place), withoutDate(after, place)).map((path) => `${path} changed`);
  const date = topologyDateOf(after, place);

  if (date === null) return [`${labelOfDate(place)} is not set`, ...others];

  const writers = ((after.metadata.managedFields ?? []) as Fields[])
    .filter(({ fieldsV1 }) => holdsDate(fieldsV1, place))
    .map(({ manager, time }) => ({ manager: String(manager), time: String(time) }));

  return [...writtenDateProblems(date, writers), ...others];
}

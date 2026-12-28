/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the views read of a Cluster for its pause (SPEC-0019, "After the write"): from the context that the list and the
// panel in the details of the host share, or from the tree. Nothing is read for it that the view did not read already.

import { clusterAddOnsOf } from "./cluster-add-ons";
import { clusterViewOf } from "./cluster-view";
import { clusterObjectsOf, inputStateOf } from "./context";
import { fieldsOf, groupOf, namespaceOf, textOf } from "./objects";
import { contractReferenceOf, isTemplateKind } from "./references";

import type { ClusterObject } from "../status/index";
import type { NodeStatus, TreeOutcome } from "./cluster-tree";
import type { ContextIndex, ContextObjects, KindObjects, Part, Referenced, StatusMemo } from "./context";
import type { PauseInput, PausePlace } from "./pause";
import type { ReadsState } from "./read-state";

/** What the reads of a view of one Cluster give, as `ClusterSource` has it. */
export interface PauseViewReads {
  readonly reads: ReadsState;
  clusters(): KindObjects<ClusterObject>;
  index(): ContextIndex;
}

/**
 * The input of the pause in the details of the list and in the panel of the host, from `clusterObjectsOf`, so that the
 * row and the confirmation speak of the same objects.
 */
export function pauseInputOf(
  source: PauseViewReads,
  namespace: string,
  name: string,
  place: Exclude<PausePlace, "tree">,
  now: number,
  memo: StatusMemo,
): PauseInput {
  const view = clusterViewOf(source.reads, source.clusters(), namespace, name);

  if (view.state === "not-found") return { state: "gone" };
  if (view.state !== "found") return { state: "not-read" };

  const { cluster } = view;
  const index = source.index();
  const objects = clusterObjectsOf(index, cluster, now, memo);
  const kinds = [
    [kindNamedBy(cluster, "controlPlaneRef"), objects.controlPlane],
    ["MachineDeployments", objects.machineDeployments],
    ["MachineSets", objects.machineSets],
    ["MachinePools", objects.machinePools],
    ["Machines", objects.machines],
    ["MachineHealthChecks", objects.healthChecks],
    [kindNamedBy(cluster, "infrastructureRef"), objects.infrastructure],
  ] as const;
  const { status, pending } = objects.row;
  const addOns = clusterAddOnsOf(index, cluster);

  return {
    state: "read",
    place,
    cluster: { object: cluster, status, pending },
    parts: kinds.flatMap(([, given]) => partsOf(given)),
    loading: kinds.filter(([, given]) => given === "pending").map(([noun]) => noun),
    notRead: kinds.filter(([, given]) => isNotRead(given)).map(([noun]) => noun),
    machines: typeof objects.machines === "string" ? undefined : objects.machines.length,
    addOns: addOns?.form === "door" && (addOns.count ?? 0) > 0,
  };
}

type Given = Referenced | readonly Part[] | string | undefined;

function isList(given: Given): given is readonly Part[] {
  return Array.isArray(given);
}

function partsOf(given: Given): readonly Part[] {
  if (given === undefined || typeof given === "string") return [];
  if (isList(given)) return given;
  return "unread" in given ? [] : [given];
}

// An object that is not there, in a namespace that was read, waits for nothing and is not counted: it is no kind that
// could not be read.
function isNotRead(given: Given): boolean {
  if (given === undefined || given === "pending") return false;
  if (typeof given === "string") return true;
  return !isList(given) && "unread" in given && given.unread !== "not-found";
}

// The kind that a reference of the Cluster names.
function kindNamedBy(cluster: ClusterObject, field: "controlPlaneRef" | "infrastructureRef"): string {
  return contractReferenceOf(fieldsOf(cluster.spec)?.[field])?.kind ?? "";
}

/** The input of the pause at the root of the tree, from its nodes and their statuses. */
export function treePauseInputOf(
  outcome: TreeOutcome,
  statuses: ReadonlyMap<string, NodeStatus>,
  index: ContextIndex,
): PauseInput {
  if (outcome.state === "not-found") return { state: "gone" };
  if (outcome.state !== "found") return { state: "not-read" };

  const { root, nodes } = outcome.tree;
  const cluster = root.object as ClusterObject;
  const evaluated = statuses.get(root.id);

  if (evaluated === undefined) return { state: "not-read" };

  const parts: Part[] = [];
  // The kinds by `<group>/<kind>`, each once: one that loads or was not read as a whole, before an object of it that a
  // reference names.
  const loading = loadingKindsOf(index, namespaceOf(cluster) ?? "");
  const notRead = new Map<string, string>();
  let addOns = false;

  for (const node of nodes.values()) {
    if (node.form === "kind" && isStopped(node.group, node.kind)) notRead.set(`${node.group}/${node.kind}`, node.noun);
  }
  for (const node of nodes.values()) {
    if (node.form === "object" && node !== root) {
      if (node.kind === "ClusterResourceSet") addOns = true;

      const status = statuses.get(node.id);

      if (status !== undefined && isStopped(node.group, node.kind)) {
        parts.push({ object: node.object, status: status.status, pending: status.pending });
      }
    } else if (node.form === "reference" && isStopped(node.group, node.kind)) {
      const id = `${node.group}/${node.kind}`;

      if (loading.has(id) || notRead.has(id)) continue;
      if (node.read.state === "pending") loading.set(id, node.kind);
      if (node.read.state === "not-read") notRead.set(id, node.kind);
    }
  }

  return {
    state: "read",
    place: "tree",
    cluster: { object: cluster, status: evaluated.status, pending: evaluated.pending },
    parts,
    loading: [...loading.values()],
    notRead: [...notRead.values()],
    machines: isGiven(index, index.objects.machines, namespaceOf(cluster) ?? "")
      ? parts.filter(({ object }) => isMachine(object.apiVersion, object.kind)).length
      : undefined,
    addOns,
  };
}

// The kinds of the tree that no pause of a Cluster stops: its class and the kinds of the add-ons, which other Clusters
// share or which follow their own annotation, and those with no controller that waits, an IPAddress and a template.
const NOT_STOPPED: ReadonlySet<string> = new Set([
  "cluster.x-k8s.io/ClusterClass",
  "addons.cluster.x-k8s.io/ClusterResourceSet",
  "addons.cluster.x-k8s.io/ClusterResourceSetBinding",
  "ipam.cluster.x-k8s.io/IPAddress",
]);

function isStopped(group: string, kind: string): boolean {
  return !NOT_STOPPED.has(`${group}/${kind}`) && !isTemplateKind(kind);
}

function isMachine(apiVersion: unknown, kind: unknown): boolean {
  return groupOf(textOf(apiVersion) ?? "") === "cluster.x-k8s.io" && kind === "Machine";
}

function isGiven(index: ContextIndex, kind: KindObjects, namespace: string): boolean {
  const state = inputStateOf(index.objects.reads, kind.key, namespace);

  return state === "given" || state === "not-served";
}

// The kinds of Cluster API that the tree gives no node while they load, with their nouns.
const LOADED_KINDS: readonly (readonly [string, string, (objects: ContextObjects) => KindObjects | undefined])[] = [
  ["cluster.x-k8s.io/MachineDeployment", "MachineDeployments", (objects) => objects.machineDeployments],
  ["cluster.x-k8s.io/MachineSet", "MachineSets", (objects) => objects.machineSets],
  ["cluster.x-k8s.io/MachinePool", "MachinePools", (objects) => objects.machinePools],
  ["cluster.x-k8s.io/Machine", "Machines", (objects) => objects.machines],
  ["cluster.x-k8s.io/MachineHealthCheck", "MachineHealthChecks", (objects) => objects.healthChecks],
  ["ipam.cluster.x-k8s.io/IPAddressClaim", "IPAddressClaims", (objects) => objects.tree?.ipAddressClaims],
];

function loadingKindsOf(index: ContextIndex, namespace: string): Map<string, string> {
  return new Map(
    LOADED_KINDS.flatMap(([id, noun, of]) => {
      const kind = of(index.objects);

      return kind !== undefined && inputStateOf(index.objects.reads, kind.key, namespace) === "pending"
        ? [[id, noun] as const]
        : [];
    }),
  );
}

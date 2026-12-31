/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The deletion of a Cluster (SPEC-0026): whether it is offered, off with why, or not there, and what its confirmation
// says of what goes, of what stays and of what can hold it; pure functions of what the details of the Cluster read. The
// words are `DELETION_WORDS`; `src/renderer/details/delete-cluster-button.tsx` draws the button and opens the action.

import { CONTROL_PLANE_LABEL, KCP_CLEANUP_HOOK, PRE_TERMINATE_HOOK } from "../status/index";
import { firstNames, NAMED } from "./class-clusters";
import { controlPlaneUnitOf } from "./cluster-cells";
import { clusterViewOf } from "./cluster-view";
import { clusterObjectsOf, clusterPartsOf, clusterRowOf } from "./context";
import { managersOfSpec } from "./managed-fields";
import {
  compareText,
  countOf,
  fieldsOf,
  groupOf,
  inSentence,
  labelOf,
  listOf,
  metadataOf,
  nameOf,
  namespaceOf,
  textOf,
} from "./objects";
import { holdsOf } from "./read-state";
import { classReferenceOf, contractReferenceOf, isKubeadmControlPlane } from "./references";
import { selfManagedOf } from "./self-managed";
import { DELETION_WORDS } from "./words";

import type { ActivityName, ClusterObject, KubeObjectData, ObjectStatus } from "../status/index";
import type {
  ClusterObjects,
  ClusterParts,
  ClusterRow,
  ContextIndex,
  InputState,
  KindObjects,
  Part,
  Referenced,
  StatusMemo,
} from "./context";
import type { ReadsState } from "./read-state";
import type { ManagementNodes, SelfManaged } from "./self-managed";
import type { DeleteRequest, WriteTarget } from "./write-requests";

/** What a view of one Cluster reads, as `ClusterSource` gives it. */
export interface DeletionReader {
  readonly reads: ReadsState;
  clusters(): KindObjects<ClusterObject>;
  index(): ContextIndex;
}

/** What the deletion takes of the reads at one moment. */
export type DeletionReads =
  /** Loading, or never read. */
  | { readonly state: "not-read" }
  /** Its namespace was read, and no such Cluster is in it. */
  | { readonly state: "gone" }
  | {
      readonly state: "read";
      readonly cluster: ClusterObject;
      /** What the model says of the Cluster: its activities, Deleting and Paused among them. */
      readonly row: ClusterRow;
      /** The last refresh of the Clusters failed (P2). */
      readonly stale: boolean;
      /** Computed when it is called: the confirmation needs it, and the button does not. */
      readonly parts: () => DeletionParts;
    };

export interface DeletionParts {
  /** The parts that the details show, with their numbers. */
  readonly shown: ClusterParts;
  /** Every Machine of the Cluster, and why the object of a reference was not read. */
  readonly objects: ClusterObjects;
}

/** Reads again each time that it is called: an open confirmation follows the stores by it. */
export type DeletionSource = () => DeletionReads;

/** Whether the deletion is offered (P1, P2). `target` has the uid of the Cluster of now. */
export type Deletion =
  | { readonly state: "none" }
  | { readonly state: "off"; readonly target: WriteTarget; readonly why: string }
  | { readonly state: "offered"; readonly target: WriteTarget };

/**
 * What the confirmation shows. `src/common` imports nothing of `src/renderer`, so the type check compares it with the
 * `ActionPlan` where the button gives it to the action.
 */
export interface DeletionPlan {
  readonly gone?: string;
  readonly problem?: string;
  readonly waiting?: string;
  readonly deleting?: boolean;
  readonly writes: readonly DeleteRequest[];
  readonly lists: readonly { readonly title: string; readonly tone?: "warning"; readonly lines: readonly string[] }[];
  readonly then: readonly string[];
  readonly others: readonly string[];
  readonly othersTitle: string;
  readonly notUndone: readonly string[];
  readonly typedName: string;
  readonly confirm: string;
  readonly accepted: string;
  readonly acceptedLate: string;
}

/** The finalizer of the controller of the Cluster, which deletes what goes before it takes it away (F1, F4). */
const CLUSTER_FINALIZER = "cluster.cluster.x-k8s.io";

/** The reads of the details of a Cluster, on its page or at the root of its tree. */
export function deletionReadsOf(
  source: DeletionReader,
  namespace: string,
  name: string,
  now: number,
  memo: StatusMemo,
): DeletionReads {
  const clusters = source.clusters();
  const view = clusterViewOf(source.reads, clusters, namespace, name);

  if (view.state === "not-found") return { state: "gone" };
  if (view.state !== "found") return { state: "not-read" };

  const { cluster } = view;
  const index = source.index();
  let parts: DeletionParts | undefined;

  return {
    state: "read",
    cluster,
    row: clusterRowOf(index, cluster, now, memo),
    // A load that failed in another namespace holds this one back too, and says nothing of this Cluster: it is in the
    // store, so its namespace was read (`cluster-view.ts`).
    stale: clusters.key !== undefined && holdsOf(source.reads, clusters.key, namespace).refresh !== undefined,
    parts: () => {
      parts ??= {
        shown: clusterPartsOf(index, cluster, now, memo),
        objects: clusterObjectsOf(index, cluster, now, memo),
      };
      return parts;
    },
  };
}

/** Offered, off with why, or not there (P1, P2). */
export function deletionOf(reads: DeletionReads): Deletion {
  if (reads.state !== "read") return { state: "none" };

  const target = targetOf(reads.cluster);
  const why = refusalOf(reads);

  return why === undefined ? { state: "offered", target } : { state: "off", target, why };
}

/**
 * The confirmation, computed again at each render (P4 to P8). `opened` is the Cluster as the confirmation opened: its uid
 * is the only one that a request ever has (P3).
 */
export function deletionPlanOf(opened: WriteTarget, reads: DeletionReads, nodes: ManagementNodes): DeletionPlan {
  const always = {
    // Beside a problem too: the dialog asks for the permission with it, and sends nothing then.
    writes: [{ verb: "delete", target: opened }] as const,
    othersTitle: DELETION_WORDS.holds,
    typedName: opened.name,
    confirm: DELETION_WORDS.confirm,
    accepted: DELETION_WORDS.accepted(opened.name),
    acceptedLate: DELETION_WORDS.acceptedLate(opened.name),
  };
  const nothing = { lists: [], then: [], others: [], notUndone: [] };

  if (reads.state === "not-read") return { ...always, ...nothing, problem: DELETION_WORDS.stale };
  // Another uid is another Cluster of that name, made after this one went.
  if (reads.state === "gone" || uidOf(reads.cluster) !== opened.uid) {
    return { ...always, ...nothing, gone: DELETION_WORDS.gone };
  }

  const { cluster } = reads;
  const parts = reads.parts();
  const selfManaged = nodes.state === "read" ? selfManagedIn(cluster, parts.objects, nodes.nodes) : undefined;
  const problem =
    refusalOf(reads) ?? (selfManaged?.state === "yes" ? DELETION_WORDS.selfManaged(selfManaged.node) : undefined);
  const waiting = isReading(cluster, parts)
    ? DELETION_WORDS.readingParts
    : nodes.state === "reading"
      ? DELETION_WORDS.readingNodes
      : undefined;
  const look = [
    ...managementLines(nodes, selfManaged, parts.objects),
    ...unreadLines(cluster, parts),
    ...managersOfSpec(cluster).map(DELETION_WORDS.createsAgain),
  ];
  const finalizers = listOf(metadataOf(cluster)?.finalizers).flatMap((finalizer) => textOf(finalizer) ?? []);
  const held = finalizers.includes(CLUSTER_FINALIZER);

  return {
    ...always,
    ...(problem === undefined ? {} : { problem }),
    ...(waiting === undefined ? {} : { waiting }),
    ...(isDeleting(reads) ? { deleting: true } : {}),
    lists: [
      ...(look.length === 0 ? [] : [{ title: DELETION_WORDS.look, tone: "warning" as const, lines: look }]),
      { title: DELETION_WORDS.goes, lines: goesLines(cluster, parts) },
      { title: DELETION_WORDS.stays, lines: staysLines(cluster, parts.objects) },
    ],
    then: held
      ? [
          // The parts have them for a Cluster that names no control plane alone, which deletes them with its workers
          // (core/reconcilers/cluster/cluster_controller.go:374, 673-675).
          listed(parts.shown.controlPlaneMachines).length > 0 ? DELETION_WORDS.orderTogether : DELETION_WORDS.order,
          DELETION_WORDS.notMoved,
        ]
      : // Any finalizer keeps the object, also one that is not of the project.
        [
          finalizers.length === 0
            ? DELETION_WORDS.nothingHolds
            : DELETION_WORDS.heldByOthers(firstNames(finalizers), finalizers.length > 1),
        ],
    others: held ? holdLines(reads.row, cluster, parts.objects) : [],
    notUndone: [DELETION_WORDS.notUndone],
  };
}

type Read = Extract<DeletionReads, { readonly state: "read" }>;

/** Objects that were read; none for a kind that was not. */
type Counted = readonly Part[] | InputState;

function uidOf(cluster: ClusterObject): string | undefined {
  return textOf(metadataOf(cluster)?.uid);
}

function targetOf(cluster: ClusterObject): WriteTarget {
  const apiVersion = textOf(cluster.apiVersion) ?? "";

  return {
    group: groupOf(apiVersion),
    version: apiVersion.slice(apiVersion.indexOf("/") + 1),
    resource: "clusters",
    kind: "Cluster",
    namespace: namespaceOf(cluster) ?? "",
    name: nameOf(cluster) ?? "",
    uid: uidOf(cluster) ?? "",
  };
}

function isDoing(status: ObjectStatus, name: ActivityName): boolean {
  return status.activities.state === "read" && status.activities.activities.some((each) => each.name === name);
}

function isDeleting({ row }: Read): boolean {
  return isDoing(row.status, "Deleting");
}

// Why the deletion is off, the first that holds (P2, P8), from the status model alone: its Deleting is a deletion time, and
// its Paused is `spec.paused`, the annotation, or the condition that the controller writes (SPEC-0003, P19).
function refusalOf(reads: Read): string | undefined {
  if (isDeleting(reads)) return DELETION_WORDS.deleting;
  if (isDoing(reads.row.status, "Paused")) return DELETION_WORDS.paused;
  return reads.stale ? DELETION_WORDS.stale : undefined;
}

function listed(state: Counted | undefined): readonly Part[] {
  return state === undefined || typeof state === "string" ? [] : state;
}

function objectsOf(state: Counted): readonly KubeObjectData[] | InputState {
  return typeof state === "string" ? state : state.map(({ object }) => object);
}

function selfManagedIn(cluster: ClusterObject, objects: ClusterObjects, nodes: Parameters<typeof selfManagedOf>[3]) {
  return selfManagedOf(cluster, objectsOf(objects.machines), objectsOf(objects.machinePools), nodes);
}

// The kinds that the confirmation counts, each with how it was read, in the order in which they go (P4).
function countedOf(
  cluster: ClusterObject,
  { shown, objects }: DeletionParts,
): readonly { readonly noun: string; readonly state: Counted | Referenced | undefined }[] {
  const spec = fieldsOf(cluster.spec);

  return [
    { noun: "MachineDeployments", state: shown.machineDeployments },
    { noun: "MachineSets", state: shown.machineSets },
    { noun: "Machines", state: shown.workerMachines },
    { noun: "MachinePools", state: shown.machinePools },
    { noun: "Machines", state: shown.controlPlaneMachines },
    { noun: contractReferenceOf(spec?.controlPlaneRef)?.kind ?? "", state: objects.controlPlane },
    { noun: contractReferenceOf(spec?.infrastructureRef)?.kind ?? "", state: objects.infrastructure },
    // What "What can hold it" and the proof by machine read.
    { noun: "MachineSets", state: objects.machineSets },
    { noun: "Machines", state: objects.machines },
  ];
}

function isReading(cluster: ClusterObject, parts: DeletionParts): boolean {
  return countedOf(cluster, parts).some(({ state }) => state === "pending");
}

// A kind that is not read is said, and never counted as none (P4). One that a reference names and that is not there has
// no line: it was read.
function unreadLines(cluster: ClusterObject, parts: DeletionParts): readonly string[] {
  const nouns = countedOf(cluster, parts).flatMap(({ noun, state }) => {
    if (state === "held" || state === "not-read") return [noun];
    return typeof state === "object" && "unread" in state && state.unread !== "not-found" ? [noun] : [];
  });
  const kinds = [...new Set(nouns)];

  return kinds.length === 0 ? [] : [DELETION_WORDS.notRead(inSentence(kinds))];
}

// The line of the table of the two proofs, but for both, which is the problem of the action (P5).
function managementLines(
  nodes: ManagementNodes,
  selfManaged: SelfManaged | undefined,
  { machines, machinePools }: ClusterObjects,
): readonly string[] {
  if (nodes.state === "late") return [DELETION_WORDS.nodesNotRead("")];
  if (nodes.state === "failed") return [DELETION_WORDS.nodesNotRead(nodes.message)];

  switch (selfManaged?.state) {
    case "by-name":
      return [DELETION_WORDS.markedNode(selfManaged.node)];
    case "by-machine":
      return [DELETION_WORDS.sameMachine(selfManaged.node, `${selfManaged.kind} ${selfManaged.name}`)];
    case "machines-not-read":
      // Not while they are only being read, which the state Reading says.
      return [machines, machinePools].some((state) => typeof state === "string" && state !== "pending")
        ? [DELETION_WORDS.machinesNotCompared]
        : [];
    default:
      return [];
  }
}

// The current replicas of some objects, or undefined when one of them has not written them.
function replicasOf(parts: readonly Part[]): number | undefined {
  let sum = 0;

  for (const { object } of parts) {
    const replicas = countOf(fieldsOf(object.status)?.replicas);

    if (replicas === undefined) return undefined;
    sum += replicas;
  }
  return sum;
}

// "What goes", in the order in which it goes, a line only for what is there (P4).
function goesLines(cluster: ClusterObject, { shown, objects }: DeletionParts): readonly string[] {
  const machineDeployments = listed(shown.machineDeployments);
  const machineSets = listed(shown.machineSets);
  const machinePools = listed(shown.machinePools);
  const workers = listed(shown.workerMachines).length;
  // The parts of the details have them only for a Cluster that names no control plane: when the one that it names is not
  // there, they are those of the label.
  const controlPlanes = isNotFound(objects.controlPlane)
    ? listed(objects.machines).filter(({ object }) => labelOf(object, CONTROL_PLANE_LABEL) !== undefined).length
    : listed(shown.controlPlaneMachines).length;
  const reference = contractReferenceOf(fieldsOf(cluster.spec)?.controlPlaneRef);
  const kubeadm = reference !== undefined && isKubeadmControlPlane(reference.apiGroup, reference.kind);
  const machinesIn = (parts: readonly Part[]) => {
    const count = replicasOf(parts);

    return count === undefined ? DELETION_WORDS.notCounted : DELETION_WORDS.withMachines(count);
  };
  const lines: string[] = [];

  if (machineDeployments.length > 0) {
    lines.push(DELETION_WORDS.machineDeployments(machineDeployments.length, machinesIn(machineDeployments)));
  }
  if (machineSets.length > 0) lines.push(DELETION_WORDS.machineSets(machineSets.length, machinesIn(machineSets)));
  if (workers > 0) lines.push(DELETION_WORDS.workerMachines(workers));
  if (machinePools.length > 0) {
    const count = replicasOf(machinePools);

    lines.push(
      DELETION_WORDS.machinePools(
        machinePools.length,
        count === undefined ? DELETION_WORDS.poolNotCounted : DELETION_WORDS.withPoolMachines(count),
      ),
    );
  }
  if (isPart(objects.controlPlane)) lines.push(controlPlaneLine(cluster, objects.controlPlane));
  if (controlPlanes > 0) lines.push(DELETION_WORDS.controlPlaneMachines(controlPlanes));
  if (isPart(objects.infrastructure)) {
    const { object } = objects.infrastructure;

    lines.push(DELETION_WORDS.infrastructure(textOf(object.kind) ?? "", nameOf(object) ?? ""));
  }
  lines.push(kubeadm ? DELETION_WORDS.madeForIt : DELETION_WORDS.madeForItElsewhere);
  return lines;
}

function isPart(state: Referenced | undefined): state is Part {
  return typeof state === "object" && "object" in state;
}

function titleOf({ object }: Pick<Part, "object">): string {
  return `${textOf(object.kind) ?? ""} ${nameOf(object) ?? ""}`;
}

// In the word of what it counts (SPEC-0028, P10), with no count when it writes none.
function controlPlaneLine(cluster: ClusterObject, part: Part): string {
  const count = replicasOf([part]);

  if (count === undefined) return titleOf(part);
  return `${titleOf(part)}, ${
    controlPlaneUnitOf(cluster, part) === "Machines"
      ? DELETION_WORDS.withMachines(count)
      : DELETION_WORDS.withReplicas(count)
  }`;
}

function classNameOf(cluster: ClusterObject): string | undefined {
  const reference = classReferenceOf(cluster);

  if (reference === undefined) return undefined;
  return reference.elsewhere ? `${reference.namespace}/${reference.name}` : reference.name;
}

// Named by the Cluster and not there, which was read.
function isNotFound(state: Referenced | undefined): boolean {
  return typeof state === "object" && "unread" in state && state.unread === "not-found";
}

function isClassGone({ clusterClass }: ClusterObjects): boolean {
  return isNotFound(clusterClass);
}

function staysLines(cluster: ClusterObject, objects: ClusterObjects): readonly string[] {
  const namespace = namespaceOf(cluster) ?? "";
  const className = classNameOf(cluster);

  return [
    DELETION_WORDS.atProvider,
    // A class that is not there does not stay: "What can hold it" says that it is missing.
    className === undefined || isClassGone(objects)
      ? DELETION_WORDS.everythingElse(namespace)
      : DELETION_WORDS.classAndElse(className, namespace),
    DELETION_WORDS.entry,
  ];
}

function byName(one: Part, other: Part): number {
  return compareText(nameOf(one.object) ?? "", nameOf(other.object) ?? "");
}

// Three names at most, then how many more.
function namesOf(parts: readonly Pick<Part, "object">[]): string {
  return firstNames(parts.map(titleOf));
}

// "What can hold it", for a Cluster with its finalizer: each line only while it is true (P6).
function holdLines(row: ClusterRow, cluster: ClusterObject, objects: ClusterObjects): readonly string[] {
  const machines = [...listed(objects.machines)].sort(byName);
  // Every MachineSet and every Machine of it, those of its MachineDeployments and of its control plane among them:
  // each holds the deletion of what owns it.
  const parts = [
    ...[...listed(objects.machineDeployments)].sort(byName),
    ...[...listed(objects.machineSets)].sort(byName),
    ...machines,
    ...[...listed(objects.machinePools)].sort(byName),
    ...(isPart(objects.controlPlane) ? [objects.controlPlane] : []),
    ...(isPart(objects.infrastructure) ? [objects.infrastructure] : []),
  ];
  const paused = parts.filter(({ status }) => isDoing(status, "Paused"));
  const withoutController = [{ object: cluster, status: row.status }, ...parts].filter(({ status }) =>
    status.freshness.some(({ cause }) => cause === "Controller not available"),
  );
  const hooks = machines.flatMap(({ object }) =>
    hooksOf(object).map((hook) => DELETION_WORDS.hook(nameOf(object) ?? "", hook)),
  );
  const className = classNameOf(cluster);

  return [
    ...(className !== undefined && isClassGone(objects) ? [DELETION_WORDS.classGone(className)] : []),
    ...(paused.length > 0 ? [DELETION_WORDS.partPaused(namesOf(paused), paused.length > 1)] : []),
    ...hooks.slice(0, NAMED),
    ...(hooks.length > NAMED ? [DELETION_WORDS.more(hooks.length - NAMED)] : []),
    ...(withoutController.length > 0
      ? [DELETION_WORDS.controllerGone(namesOf(withoutController), withoutController.length > 1)]
      : []),
  ];
}

// What follows the slash of each key, or the whole key when nothing does.
function hooksOf(machine: KubeObjectData): readonly string[] {
  // The project asks for no slash after it, so a key that is this alone holds the Machine too (F4).
  const named = `${PRE_TERMINATE_HOOK}/`;

  return Object.keys(fieldsOf(metadataOf(machine)?.annotations) ?? {})
    .filter((key) => key.startsWith(PRE_TERMINATE_HOOK) && key !== KCP_CLEANUP_HOOK)
    .map((key) => (key.startsWith(named) && key !== named ? key.slice(named.length) : key))
    .sort(compareText);
}

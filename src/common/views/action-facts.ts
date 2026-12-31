/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the actions on an object with Machines share (SPEC-0018, SPEC-0020, SPEC-0021): the object of a request, the
// place of a field in the topology of its Cluster, what the status model says of it, of its Cluster and of its control
// plane, what holds a new Machine back, and the words of the drain. Pure.

import { parseKubernetesVersion } from "../parsers/kubernetes-version";
import { parseListAnnotation, SKIP_PREFLIGHT_CHECKS_ANNOTATION } from "../parsers/list-annotation";
import { DEFERRED_REASONS } from "../status/activity";
import { conditionsOf } from "../status/index";
import { reportedVersionsOf } from "./cluster-cells";
import { UPGRADE_STEP } from "./cluster-topology";
import { clusterRowOf } from "./context";
import { annotationOf, fieldsOf, groupOf, labelOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { contractReferenceOf, isKubeadmConfigTemplate, isKubeadmControlPlane } from "./references";
import { addressOf } from "./tree-address";
import { MOST_BEHIND } from "./upgrade-plan";
import { SCALE_WORDS } from "./words";
import { indexOfItem, placeOfItem, valueAt } from "./write-requests";

import type { PREFLIGHT_CHECKS } from "../parsers/list-annotation";
import type { ActivityName, KubeObjectData, ObjectStatus } from "../status/index";
import type { ContextIndex, MachineClusterInput, Part, StatusMemo } from "./context";
import type { Fields } from "./objects";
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

/** A control plane as a view read it, with what the model computes for it. */
export type ReadControlPlane = Pick<Part, "object" | "status">;

/** What holds back a new Machine of a MachineSet or of a KubeadmControlPlane, and every remediation by it. */
export type NewMachineHold =
  /** The topology asks for the version `to`, which its control plane has not got yet. */
  | { readonly state: "upgrade-waits"; readonly to: string }
  | "provisioning"
  | "upgrading"
  | { readonly state: "versions"; readonly own: string; readonly plane: string };

/**
 * The first that fails of the checks that `maker` makes before a new Machine and before a remediation: a MachineSet, or
 * the MachineDeployment whose template one takes (core/reconcilers/machineset/machineset_preflight.go:48-279), or a
 * KubeadmControlPlane (preflight.go:61-97 and remediation.go:179-212 of
 * controlplane/kubeadm/reconcilers/kubeadmcontrolplane). Undefined of what was not read. The annotation of a bootstrap
 * template can skip a check too, and is not read: hence the "can wait" of its words.
 */
export function newMachineHoldOf(
  cluster: KubeObjectData | undefined,
  controlPlane: ReadControlPlane | undefined,
  maker: KubeObjectData | undefined,
): NewMachineHold | undefined {
  const plane = textOf(fieldsOf(controlPlane?.object.spec)?.version);

  if (cluster === undefined || controlPlane === undefined || maker === undefined || !plane) return undefined;

  const to = pendingUpgradeOf(cluster, plane);
  // By the versions that it reports, as the check has it (internal/contract/controlplane.go:277-293): the activity of
  // the model goes with any of its Machines that comes up.
  const isProvisioning = reportedVersionsOf(controlPlane.object) === undefined;

  if (isKubeadmControlPlane(groupOf(textOf(maker.apiVersion) ?? ""), maker.kind)) {
    // Its first Machine is made with no check, and it reports a version from that one on.
    return to === undefined || isProvisioning ? undefined : { state: "upgrade-waits", to };
  }

  const runs = checksRunBy(maker);

  if (runs("ControlPlaneIsStable")) {
    if (to !== undefined) return { state: "upgrade-waits", to };
    if (isProvisioning) return "provisioning";
    if (isDoing(controlPlane.status, "Upgrading")) return "upgrading";
  }

  return versionHoldOf(cluster, controlPlane, maker);
}

/** The version of a new Machine beside that of the control plane, when a check refuses the two. */
export type VersionHold = Extract<NewMachineHold, { readonly state: "versions" }>;

/**
 * The last of those checks alone, which compares the version of the template of `maker`. `version` takes its place where
 * a new Machine has another one.
 */
export function versionHoldOf(
  cluster: KubeObjectData | undefined,
  controlPlane: ReadControlPlane | undefined,
  maker: KubeObjectData | undefined,
  version?: string,
): VersionHold | undefined {
  const plane = textOf(fieldsOf(controlPlane?.object.spec)?.version);
  const template = fieldsOf(fieldsOf(fieldsOf(maker?.spec)?.template)?.spec);
  const own = version ?? textOf(template?.version);

  if (cluster === undefined || maker === undefined || !plane || !own) return undefined;
  return isVersionRefused(own, plane, template, topologyVersionOf(cluster) !== undefined, checksRunBy(maker))
    ? { state: "versions", own, plane }
    : undefined;
}

type PreflightCheck = (typeof PREFLIGHT_CHECKS)[number];

/** Which checks its own annotation leaves on: `All` skips every one, and each name its own. */
function checksRunBy(maker: KubeObjectData): (check: PreflightCheck) => boolean {
  const list = parseListAnnotation(
    SKIP_PREFLIGHT_CHECKS_ANNOTATION,
    annotationOf(maker, SKIP_PREFLIGHT_CHECKS_ANNOTATION),
  );
  const skipped = list.state === "read" ? list.items.map(({ name }) => name) : [];

  return (check) => !skipped.includes("All") && !skipped.includes(check);
}

function topologyVersionOf(cluster: KubeObjectData): string | undefined {
  return textOf(fieldsOf(fieldsOf(cluster.spec)?.topology)?.version);
}

/** The version that the topology asks of its control plane next: that of the step of its upgrade, when it has one. */
function pendingUpgradeOf(cluster: KubeObjectData, plane: string): string | undefined {
  const asked = topologyVersionOf(cluster);
  const step = annotationOf(cluster, UPGRADE_STEP) || undefined;

  return !asked || asked === plane || step === plane ? undefined : (step ?? asked);
}

/** The checks of the two versions: any difference in a topology, else what kubeadm and then a kubelet can take. */
function isVersionRefused(
  own: string,
  plane: string,
  template: Fields | undefined,
  hasTopology: boolean,
  runs: (check: PreflightCheck) => boolean,
): boolean {
  if (hasTopology && own !== plane && runs("ControlPlaneVersionSkew")) return true;

  const [one, other] = [parseKubernetesVersion(own), parseKubernetesVersion(plane)];

  if (one.state !== "known" || other.state !== "known") return false;

  const behind = other.minor - one.minor;
  const bootstrap = contractReferenceOf(fieldsOf(template?.bootstrap)?.configRef);
  const isKubeadm = bootstrap !== undefined && isKubeadmConfigTemplate(bootstrap.apiGroup, bootstrap.kind);

  return (
    (behind !== 0 && isKubeadm && runs("KubeadmVersionSkew")) ||
    ((behind < 0 || behind > MOST_BEHIND) && runs("KubernetesVersionSkew"))
  );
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

/** The words of an action on what holds a new Machine back; `kind` is that of what makes it. */
export interface HoldWords {
  readonly controlPlaneHolds: (activity: string) => string;
  readonly upgradeHolds: (version: string) => string;
  readonly versionsHold: (own: string, plane: string, kind: string) => string;
  readonly kubeadmWaits: (version: string) => string;
}

/** The line of an action on what holds a new Machine back, in its own words. */
export function holdLineOf(words: HoldWords, hold: NewMachineHold, kind: string): string {
  if (typeof hold === "string") return words.controlPlaneHolds(hold);
  if (hold.state === "versions") return words.versionsHold(hold.own, hold.plane, kind);
  return kind === "KubeadmControlPlane" ? words.kubeadmWaits(hold.to) : words.upgradeHolds(hold.to);
}

/** For how long the Node of a Machine that goes is drained: unset and 0 are no limit (SPEC-0018, F14). */
export function drainWords(seconds: number | undefined): string {
  if (seconds === undefined || seconds === 0) return SCALE_WORDS.drainedWithNoLimit;

  const [count, unit] = seconds % 60 === 0 ? [seconds / 60, "minute"] : [seconds, "second"];

  return SCALE_WORDS.drained(`${count} ${unit}${count === 1 ? "" : "s"}`);
}

/** What the model computes for the Cluster of an object, and its control plane, each undefined while not read. */
export interface ClusterStatuses {
  readonly cluster: ObjectStatus | undefined;
  readonly controlPlane: ReadControlPlane | undefined;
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
    controlPlane: typeof row.controlPlane === "object" ? row.controlPlane : undefined,
  };
}

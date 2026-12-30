/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The states of the fixtures, each one a folder of integration/fixtures and a namespace of the same name as
// its workload cluster, and how the real project is brought into each one to capture it. A capture makes a
// workload cluster of its own in its namespace, from a template of the release or from objects of the scripts,
// brings it into its state by what a user or the project does, and takes the objects of the namespace once
// they hold the state and stop changing; the command that runs it then deletes the cluster. Some states are
// written by hand: one from SPEC-0001 R2.66 to R2.69, since the development provider cannot show it, and the
// others from the lines of the controllers of the release: the states of a Machine of SPEC-0008, P9, and those of a
// MachinePool of SPEC-0010, P12, which no moment of the real project holds together, the states of a control plane of
// SPEC-0011, P16, and those of a health check and of a drain rule of SPEC-0013, P14, which hold what happens in a
// workload cluster that the scripts do not reach, the states of a ClusterClass and of a managed topology of SPEC-0012,
// P15, some of which take a runtime extension, an old version of a template or an upgrade of two steps, the bootstrap
// configurations of SPEC-0014, with a marked text in each place that no view may show, and, from the contract and the
// types alone, the claims and the addresses of SPEC-0015, P15, whose conditions the IPAM provider of the real project
// never writes.

import { setTimeout as delay } from "node:timers/promises";
import { ensure } from "./checks.mts";
import {
  CAPTURE_TIME,
  FIXTURE_RESOURCES,
  HOST_BOOT_ID,
  HOST_CAPACITY,
  HOST_KERNEL,
  holdsHostCapacity,
  inNameOrder,
  objectKey,
  printedObjects,
} from "./fixtures.mts";
import {
  AUTOSCALER_MAX_SIZE,
  AUTOSCALER_MIN_SIZE,
  clusterWithoutTopology,
  clusterWithRolloutStates,
  FOREIGN_PROVIDER_ID,
  kindnetLabelArgument,
  machineSetWithoutNode,
  objectsWithoutStatus,
  rolloutStatesDeployments,
} from "./manifests.mts";

import type { KubeObject } from "./fixtures.mts";

// What a capture reads a namespace with: kubectl on its cluster, and its output; the kinds that the scripts read there
// (`fixtureResourcesOn` of fixtures.mts); and its log.
export interface NamespaceReader {
  kubectl(args: string[], options?: { input?: string; timeout?: number }): string;
  resources: readonly string[];
  log(line: string): void;
  // The pause between two readings, `setTimeout` of the timers of Node unless a test gives its own.
  pause?(milliseconds: number): Promise<void>;
}

// What a capture needs of the cluster of the real project.
export interface RealProject extends NamespaceReader {
  // A server-side apply of the objects of a manifest, by the field manager of the scripts when it names no other.
  apply(manifest: string, manager?: string): void;
  // The pinned clusterctl, on the cluster of the real project.
  clusterctl(args: string[]): string;
  // The manifest of a workload cluster, from a template of the release.
  generate(cluster: WorkloadCluster): string;
  // The ConfigMap with kindnet and the ClusterResourceSet that applies it, for a namespace.
  kindnet(namespace: string): string;
  // The versions of Kubernetes of the workload clusters, and the one that a workload cluster upgrades from.
  kubernetesVersion: string;
  upgradeFromKubernetesVersion: string;
  clusterApiVersion: string;
}

export interface WorkloadCluster {
  name: string;
  namespace: string;
  flavor: string;
  kubernetesVersion: string;
  controlPlane: number;
  workers: number;
}

// The objects of a namespace, and the moment when they held the state, in seconds, as Kubernetes writes a time; and,
// for a capture that asks for it, what `clusterctl describe cluster` printed between the two readings that agreed and
// a third one that agreed with them.
export interface Captured {
  objects: KubeObject[];
  capturedAt: string;
  described?: string;
}

export interface FixtureState {
  name: string;
  // The namespace of its objects, and the name of its workload cluster.
  namespace: string;
  title: string;
  // How the state is reached, in Markdown, for the README of the set.
  how: string;
  // Undefined for a set written by hand.
  capture?: (project: RealProject, namespace: string) => Promise<Captured>;
  // How its objects come from the real project: stored and reconciled, by default; from a workload cluster
  // made at `workloadKubernetesUpgradeFrom` of the pins and upgraded; or answered to a server-side dry run of
  // their creation, which stores nothing.
  source?: "upgrade" | "dry run";
}

export interface Condition {
  type: string;
  status: string;
  reason?: string;
  message?: string;
}

// The types of the conditions of negative polarity, False when normal (SPEC-0001 H3).
const NEGATIVE_CONDITIONS = new Set([
  "Paused",
  "Deleting",
  "RollingOut",
  "ScalingUp",
  "ScalingDown",
  "Remediating",
  "Updating",
]);

const CLUSTER = "clusters.v1beta2.cluster.x-k8s.io";
const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
const MACHINE_DEPLOYMENT = "machinedeployments.v1beta2.cluster.x-k8s.io";
const CORE_LABEL = "cluster.x-k8s.io";

// The hooks of the scripts that hold the deletion of a Machine, before its drain and before its infrastructure
// goes, and the annotations of the project that choose a Machine to delete and ask for its remediation.
export const PRE_DRAIN_HOOK = "pre-drain.delete.hook.machine.cluster.x-k8s.io/test-environment";
export const PRE_TERMINATE_HOOK = "pre-terminate.delete.hook.machine.cluster.x-k8s.io/test-environment";
const DELETE_MACHINE = "cluster.x-k8s.io/delete-machine";
const REMEDIATE_MACHINE = "cluster.x-k8s.io/remediate-machine";

function conditionsOf(object: KubeObject | undefined): Condition[] {
  const conditions = object?.status?.conditions;

  return Array.isArray(conditions) ? (conditions as Condition[]) : [];
}

export function condition(object: KubeObject | undefined, type: string): Condition | undefined {
  return conditionsOf(object).find((item) => item.type === type);
}

export function is(object: KubeObject | undefined, type: string, status: string, reason?: string): boolean {
  const found = condition(object, type);

  return found?.status === status && (reason === undefined || found.reason === reason);
}

function name(object: KubeObject): string {
  return `${object.kind} ${object.metadata.name}`;
}

export function ofKind(objects: readonly KubeObject[], kind: string): KubeObject[] {
  return inNameOrder(objects.filter((object) => object.kind === kind));
}

export function only(objects: readonly KubeObject[], kind: string): KubeObject | undefined {
  const found = ofKind(objects, kind);

  return found.length === 1 ? found[0] : undefined;
}

export function deleting(object: KubeObject): boolean {
  return object.metadata.deletionTimestamp !== undefined;
}

function ready(object: KubeObject): boolean {
  return is(object, "Ready", "True");
}

// The Machines of a MachineDeployment, by its label, and those of the control plane.
function machinesOf(objects: readonly KubeObject[], deployment: KubeObject | undefined): KubeObject[] {
  return ofKind(objects, "Machine").filter(
    (machine) => deployment && machine.metadata.labels?.[`${CORE_LABEL}/deployment-name`] === deployment.metadata.name,
  );
}

function controlPlaneMachines(objects: readonly KubeObject[]): KubeObject[] {
  return ofKind(objects, "Machine").filter(
    (machine) => machine.metadata.labels?.[`${CORE_LABEL}/control-plane`] !== undefined,
  );
}

function ownedBy(objects: readonly KubeObject[], owner: KubeObject | undefined, kind: string): KubeObject[] {
  return ofKind(objects, kind).filter((object) =>
    object.metadata.ownerReferences?.some(
      (reference) => owner && reference.kind === owner.kind && reference.name === owner.metadata.name,
    ),
  );
}

export interface LabelSelector {
  matchLabels?: Record<string, string>;
  matchExpressions?: { key: string; operator: string; values?: string[] }[];
}

// Whether labels match a label selector, as Kubernetes matches them: every label of `matchLabels` and every
// expression of `matchExpressions`, so that an empty selector matches every object.
export function selects(selector: LabelSelector | undefined, labels: Record<string, string> = {}): boolean {
  const has = (key: string) => Object.hasOwn(labels, key);

  return (
    Object.entries(selector?.matchLabels ?? {}).every(([key, value]) => has(key) && labels[key] === value) &&
    (selector?.matchExpressions ?? []).every(({ key, operator, values = [] }) => {
      if (operator === "In") return has(key) && values.includes(labels[key]);
      if (operator === "NotIn") return !has(key) || !values.includes(labels[key]);
      if (operator === "Exists") return has(key);
      return operator === "DoesNotExist" && !has(key);
    })
  );
}

// The annotations that keep a Machine out of the checks of a MachineHealthCheck: a pause of the Machine, and
// the opt-out of remediation.
const HEALTH_CHECK_SKIPS = ["cluster.x-k8s.io/paused", "cluster.x-k8s.io/skip-remediation"];

// The Machines that a MachineHealthCheck checks, found as its controller finds them, from its selector and not
// from its status: those of its namespace that its selector and the label of its Cluster match, but a Machine
// with an annotation of HEALTH_CHECK_SKIPS
// (core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:297-362 and 457-467).
export function healthCheckTargets(objects: readonly KubeObject[], check: KubeObject): KubeObject[] {
  const spec = check.spec as { clusterName?: string; selector?: LabelSelector } | undefined;

  return ofKind(objects, "Machine").filter(
    (machine) =>
      machine.metadata.namespace === check.metadata.namespace &&
      spec?.clusterName !== undefined &&
      machine.metadata.labels?.[`${CORE_LABEL}/cluster-name`] === spec.clusterName &&
      selects(spec.selector, machine.metadata.labels) &&
      HEALTH_CHECK_SKIPS.every((annotation) => machine.metadata.annotations?.[annotation] === undefined),
  );
}

// What keeps the MachineHealthChecks of a workload cluster from reporting every Machine they target healthy:
// a MachineHealthCheck whose `expectedMachines` and `currentHealthy` are not the number of the Machines it
// targets, found from its selector, so that one that has not counted them yet does not pass; or one of
// those Machines without `HealthCheckSucceeded` `True`, which its controller sets on a healthy Machine.
export function healthChecksPending(objects: readonly KubeObject[]): string | undefined {
  for (const check of ofKind(objects, "MachineHealthCheck")) {
    const targets = healthCheckTargets(objects, check);
    const status = check.status as { expectedMachines?: number; currentHealthy?: number } | undefined;

    if (status?.expectedMachines !== targets.length) {
      return `${name(check)} counts ${status?.expectedMachines ?? "no"} Machines, and targets ${targets.length}`;
    }
    if (status.currentHealthy !== targets.length) {
      return `${name(check)} reports ${status.currentHealthy ?? "none"} of the ${targets.length} Machines it targets healthy`;
    }

    const unchecked = targets.find((machine) => !is(machine, "HealthCheckSucceeded", "True"));

    if (unchecked) {
      return `${name(unchecked)}, which ${name(check)} targets, does not report HealthCheckSucceeded True`;
    }
  }
  return undefined;
}

// What keeps an object from being healthy: a Machine without a Node, or a condition away from its normal value, True
// for a positive one, False for a negative one.
function notNormal(object: KubeObject): string | undefined {
  if (object.kind === "Machine" && !object.status?.nodeRef) return `${name(object)} has no Node`;
  for (const item of conditionsOf(object)) {
    if (item.status !== (NEGATIVE_CONDITIONS.has(item.type) ? "False" : "True")) {
      return `${name(object)} reports ${item.type} ${item.status}${item.reason ? ` ${item.reason}` : ""}`;
    }
  }
  return undefined;
}

// What keeps a workload cluster from being healthy: its Cluster not Available, a Machine without a Node, a
// condition of any object away from its normal value, True for a positive one, False for a negative one, or
// a MachineHealthCheck that does not report every Machine it targets healthy.
export function notHealthy(objects: readonly KubeObject[]): string | undefined {
  const cluster = only(objects, "Cluster");

  if (!is(cluster, "Available", "True")) return "the Cluster does not report Available True";
  for (const object of objects) {
    const problem = notNormal(object);

    if (problem) return problem;
  }
  return healthChecksPending(objects);
}

// The annotation of an old MachineSet of a MachineDeployment under `OnDelete`, by which it creates no Machine
// (api/core/v1beta2/common_types.go:115-118;
// core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:207-211).
export const DISABLE_MACHINE_CREATE = "cluster.x-k8s.io/disable-machine-create";
// The revision of a MachineSet, and of its MachineDeployment, which carries that of its new MachineSet
// (api/core/v1beta2/machinedeployment_types.go:47;
// core/reconcilers/machinedeployment/machinedeployment_controller.go:455-461).
export const REVISION = "machinedeployment.clusters.x-k8s.io/revision";
// The one line that the Machine controller writes in `UpToDate` `False` of a Machine whose MachineSet was created before
// the passed `spec.rollout.after` of its MachineDeployment, and that `RollingOut` of the MachineDeployment lists after
// the line that counts its Machines (core/reconcilers/machine/machine_controller_status.go:699-713;
// core/reconcilers/machinedeployment/machinedeployment_status.go:190-242).
export const ROLLOUT_AFTER_EXPIRED = "* MachineDeployment spec.rolloutAfter expired";

// The time of a field of an object, as Kubernetes writes it, in milliseconds, or NaN.
function timeOf(value: unknown): number {
  return typeof value === "string" ? Date.parse(value) : Number.NaN;
}

function deploymentNamed(objects: readonly KubeObject[], deployment: string): KubeObject | undefined {
  return ofKind(objects, "MachineDeployment").find((object) => object.metadata.name === deployment);
}

function rolloutAfterOf(deployment: KubeObject): string | undefined {
  return (deployment.spec?.rollout as { after?: string } | undefined)?.after;
}

// Whether an object was created before an instant, as the controllers compare a creation with `spec.rollout.after`:
// strictly, a MachineSet created at the instant being one created after it
// (core/reconcilers/machinedeployment/mdutil/util.go:478-484, 518-522).
function createdBefore(object: KubeObject, instant: string | undefined): boolean {
  return timeOf(object.metadata.creationTimestamp) < timeOf(instant);
}

// Whether a condition of an object has a status and, among the lines of its message, a line.
function saysLine(object: KubeObject | undefined, type: string, status: string, line: string): boolean {
  return is(object, type, status) && (condition(object, type)?.message?.split("\n") ?? []).includes(line);
}

// Why `spec.rollout.after` of a MachineDeployment cannot be set to an instant yet, or undefined when it can. The
// instant makes old every MachineSet created before it, and asks for one created after it
// (core/reconcilers/machinedeployment/mdutil/util.go:472-476, 518-535), so a MachineSet that the MachineDeployment
// controls and that was created at the instant or later would be taken for the new one, with no rollout. `paused`
// says whether the MachineDeployment is to hold `spec.paused` true when the instant is set, which the scripts write
// themselves, or not, when `clusterctl alpha rollout restart` writes it, which refuses a paused one
// (cmd/clusterctl/client/alpha/rollout_restarter.go:39-41).
export function rolloutAfterRefusal(
  objects: readonly KubeObject[],
  deployment: string,
  instant: string,
  paused: boolean,
): string | undefined {
  const found = deploymentNamed(objects, deployment);

  if (!found) return `there is no MachineDeployment ${deployment}`;

  const sets = ownedBy(objects, found, "MachineSet");
  const late = sets.find((set) => !createdBefore(set, instant));

  if (!sets.length) return `${name(found)} has no MachineSet`;
  if (late) return `${name(late)} was not created before ${instant}`;
  if ((found.spec?.paused === true) !== paused) {
    return `${name(found)} ${paused ? "does not hold" : "holds"} spec.paused true`;
  }
  return undefined;
}

// What keeps the MachineDeployment under `OnDelete` of `rollout-states` from its state (SPEC-0009, P14): a passed
// `spec.rollout.after`, one old MachineSet, created before it, which carries DISABLE_MACHINE_CREATE `true` and holds
// every Machine, one new MachineSet, created after it, which asks for none and whose revision the MachineDeployment
// carries, each Machine `UpToDate` `False` with ROLLOUT_AFTER_EXPIRED, and the MachineDeployment `RollingOut` `True`
// with that line (fact 5; core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:141-158, 207-211;
// core/reconcilers/machinedeployment/mdutil/util.go:665-695).
export function onDeleteRolloutPending(objects: readonly KubeObject[], deployment: string): string | undefined {
  const found = deploymentNamed(objects, deployment);

  if (!found) return `there is no MachineDeployment ${deployment}`;

  const after = rolloutAfterOf(found);
  const sets = ownedBy(objects, found, "MachineSet");
  const old = sets.filter((set) => createdBefore(set, after));
  const current = sets.filter((set) => !createdBefore(set, after));
  const machines = machinesOf(objects, found);

  if (!after) return `${name(found)} has no spec.rollout.after`;
  if (old.length !== 1 || current.length !== 1) {
    return `${name(found)} has ${old.length} MachineSets created before spec.rollout.after and ${current.length} after it, not one of each`;
  }
  if (old[0].metadata.annotations?.[DISABLE_MACHINE_CREATE] !== "true") {
    return `${name(old[0])} does not carry ${DISABLE_MACHINE_CREATE} true`;
  }
  if (current[0].spec?.replicas !== 0) return `${name(current[0])} does not ask for 0 Machines`;

  const revision = current[0].metadata.annotations?.[REVISION];

  if (!revision || found.metadata.annotations?.[REVISION] !== revision) {
    return `${name(found)} does not carry the revision of ${name(current[0])}`;
  }
  if (machines.length !== found.spec?.replicas || ownedBy(machines, old[0], "Machine").length !== machines.length) {
    return `the Machines of ${name(found)} are not its ${found.spec?.replicas} replicas, all of ${name(old[0])}`;
  }
  return rolloutAfterExpired(found, machines);
}

// What keeps a MachineDeployment and its Machines from saying that its passed `spec.rollout.after` makes them old:
// each Machine `UpToDate` `False` with ROLLOUT_AFTER_EXPIRED, and the MachineDeployment `RollingOut` `True` with it.
function rolloutAfterExpired(deployment: KubeObject, machines: readonly KubeObject[]): string | undefined {
  const stale = machines.find((machine) => !saysLine(machine, "UpToDate", "False", ROLLOUT_AFTER_EXPIRED));

  if (stale) return `${name(stale)} does not report UpToDate False with the line ${ROLLOUT_AFTER_EXPIRED}`;
  return saysLine(deployment, "RollingOut", "True", ROLLOUT_AFTER_EXPIRED)
    ? undefined
    : `${name(deployment)} does not report RollingOut True with the line ${ROLLOUT_AFTER_EXPIRED}`;
}

// What keeps the MachineDeployment of `rollout-states` whose rollouts are paused from its state (SPEC-0009, P14):
// `spec.paused` true, a passed `spec.rollout.after`, its one MachineSet, created before it, and no new one, which a
// paused MachineDeployment does not create, its Machine `UpToDate` `False` with ROLLOUT_AFTER_EXPIRED, which the
// Machine controller writes with no read of the pause, and `RollingOut` `True` with that line, which the
// MachineDeployment still writes (facts 5 and 9;
// core/reconcilers/machinedeployment/machinedeployment_controller.go:331-333;
// core/reconcilers/machinedeployment/machinedeployment_sync.go:40-50;
// core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:141-144;
// core/reconcilers/machine/machine_controller_status.go:658-713). An inference of P14, which the capture shows.
export function pausedRolloutPending(objects: readonly KubeObject[], deployment: string): string | undefined {
  const found = deploymentNamed(objects, deployment);

  if (!found) return `there is no MachineDeployment ${deployment}`;

  const after = rolloutAfterOf(found);
  const sets = ownedBy(objects, found, "MachineSet");
  const machines = machinesOf(objects, found);

  if (found.spec?.paused !== true) return `${name(found)} does not hold spec.paused true`;
  if (!after) return `${name(found)} has no spec.rollout.after`;
  if (sets.length !== 1 || !createdBefore(sets[0], after)) {
    return `${name(found)} does not have one MachineSet, created before spec.rollout.after`;
  }
  if (machines.length !== found.spec?.replicas || ownedBy(machines, sets[0], "Machine").length !== machines.length) {
    return `the Machines of ${name(found)} are not its ${found.spec?.replicas} replicas, all of ${name(sets[0])}`;
  }
  return rolloutAfterExpired(found, machines);
}

// What keeps the MachineDeployment of `rollout-states` whose numbers are percentages from resting (SPEC-0009, P14): one
// MachineSet, as many Machines as its replicas, each with a Node, and every condition of the three kinds at its normal
// value.
export function restingPending(objects: readonly KubeObject[], deployment: string): string | undefined {
  const found = deploymentNamed(objects, deployment);

  if (!found) return `there is no MachineDeployment ${deployment}`;

  const sets = ownedBy(objects, found, "MachineSet");
  const machines = machinesOf(objects, found);

  if (sets.length !== 1) return `${name(found)} does not have one MachineSet`;
  if (machines.length !== found.spec?.replicas)
    return `${name(found)} does not have its ${found.spec?.replicas} Machines`;
  for (const object of [found, ...sets, ...machines]) {
    const problem = notNormal(object);

    if (problem) return problem;
  }
  return undefined;
}

// What keeps the Cluster of `rollout-states` from its state: each of its three MachineDeployments in its own.
export function rolloutStatesPending(objects: readonly KubeObject[], cluster: string): string | undefined {
  const deployments = rolloutStatesDeployments(cluster);

  return (
    onDeleteRolloutPending(objects, deployments.onDelete) ??
    pausedRolloutPending(objects, deployments.paused) ??
    restingPending(objects, deployments.percentages)
  );
}

// Why the Cluster of `rollout-states` can no longer reach its state: a worker deleting, which no step of the capture
// asks for; a new MachineSet of the MachineDeployment under `OnDelete` that asks for a Machine, which that strategy
// creates only for one that is deleted; or a second MachineSet of either other MachineDeployment, a rollout that the
// pause did not hold, or one that nothing asked for.
export function rolloutStatesMissed(objects: readonly KubeObject[], cluster: string): string | undefined {
  const deployments = rolloutStatesDeployments(cluster);

  for (const deployment of Object.values(deployments)) {
    const found = deploymentNamed(objects, deployment);
    const machine = machinesOf(objects, found).find(deleting);

    if (machine) return `${name(machine)} is deleting`;
    if (!found) continue;

    const sets = ownedBy(objects, found, "MachineSet");

    if (deployment === deployments.onDelete) {
      const asking = sets.find(
        (set) => !createdBefore(set, rolloutAfterOf(found)) && Number(set.spec?.replicas ?? 0) > 0,
      );

      if (rolloutAfterOf(found) && asking)
        return `${name(asking)}, the new MachineSet under OnDelete, asks for Machines`;
    } else if (sets.length > 1) {
      return deployment === deployments.paused
        ? `the pause did not hold the rollout: ${name(found)} has ${sets.length} MachineSets`
        : `${name(found)} rolls out, with ${sets.length} MachineSets`;
    }
  }
  return undefined;
}

// What the capture of `rollout-states` says of the revision of its paused MachineDeployment, which SPEC-0009, P14 asks
// it to record: empty, the inference of fact 5 holds; anything else refutes it.
export function pausedRevisionRecord(objects: readonly KubeObject[], deployment: string): string {
  const found = deploymentNamed(objects, deployment);
  const revision = found?.metadata.annotations?.[REVISION];

  if (!found) return `there is no MachineDeployment ${deployment}`;
  if (revision === undefined) return `${name(found)} carries no annotation ${REVISION}`;
  return `${name(found)} carries ${REVISION} ${JSON.stringify(revision)}: ${revision === "" ? "empty, the inference of fact 5 of SPEC-0009 holds" : "not empty, the inference of fact 5 of SPEC-0009 is refuted"}`;
}

// A condition of an object as the log says it: its status, its reason and its message, whose lines JSON keeps on one.
function conditionRecord(object: KubeObject, type: string): string {
  const found = condition(object, type);

  if (!found) return `${name(object)} has no condition ${type}`;
  return `${name(object)} reports ${type} ${found.status}${found.reason ? ` ${found.reason}` : ""}${found.message ? ` ${JSON.stringify(found.message)}` : ""}`;
}

// What a reading says of the conditions that the inferences of P14 rest on, which the capture of `rollout-states` writes
// in its log when it fails, with the revision of pausedRevisionRecord: `RollingOut` of its paused MachineDeployment and
// `UpToDate` of each of its Machines.
export function pausedConditionsRecord(objects: readonly KubeObject[], deployment: string): string {
  const found = deploymentNamed(objects, deployment);

  if (!found) return `there is no MachineDeployment ${deployment}`;

  const machines = machinesOf(objects, found);

  return [
    conditionRecord(found, "RollingOut"),
    ...(machines.length
      ? machines.map((machine) => conditionRecord(machine, "UpToDate"))
      : [`${name(found)} has no Machine`]),
  ].join("; ");
}

// A time as Kubernetes writes it, in whole seconds.
export function now(): string {
  return `${new Date().toISOString().slice(0, 19)}Z`;
}

export function list(items: readonly unknown[]): string {
  return JSON.stringify({ apiVersion: "v1", kind: "List", items });
}

// The objects of the kinds of the fixtures in a namespace, or of the kinds given, which those of the cluster that it
// reads are (`fixtureResourcesOn` of fixtures.mts).
export function readNamespace(
  kubectl: NamespaceReader["kubectl"],
  namespace: string,
  resources: readonly string[] = FIXTURE_RESOURCES,
): KubeObject[] {
  return (
    JSON.parse(kubectl(["get", resources.join(","), "--namespace", namespace, "--output", "json"])) as {
      items: KubeObject[];
    }
  ).items;
}

// The objects of a namespace, read again after a reading that failed, 2 seconds apart, `readings` times at most, for a
// step that reads outside the wait of `waitFor`: one error of the API server does not end a capture that has waited for
// its workload cluster.
async function readNamespaceAgain(project: NamespaceReader, namespace: string, readings = 3): Promise<KubeObject[]> {
  for (let reading = 1; ; reading++) {
    try {
      return readNamespace(project.kubectl, namespace, project.resources);
    } catch (error) {
      if (reading >= readings) throw error;
      project.log(
        `${namespace}: the objects could not be read, and are read again: ${error instanceof Error ? error.message : error}`,
      );
      await (project.pause ?? delay)(2_000);
    }
  }
}

// The version of each object of a reading, by its key.
function versionsOf(objects: readonly KubeObject[]): Map<string, string> {
  return new Map(objects.map((object) => [objectKey(object), String(object.metadata.resourceVersion)]));
}

// The objects whose version differs between two readings, or that only one of them has.
function changedKeys(before: Map<string, string>, after: Map<string, string>): string[] {
  return [...new Set([...before.keys(), ...after.keys()])].filter((key) => before.get(key) !== after.get(key)).sort();
}

function sameVersions(before: Map<string, string>, after: Map<string, string>): boolean {
  return !changedKeys(before, after).length;
}

export interface Wait {
  what: string;
  // What the objects still miss, or undefined when they hold the state.
  check: (objects: KubeObject[]) => string | undefined;
  // Why the state can no longer be reached, when it cannot: the capture stops at once.
  missed?: (objects: KubeObject[]) => string | undefined;
  minutes: number;
}

// What `describe` printed, and the versions of the objects of the namespace read right after it; or why either failed.
function describedThenRead(
  project: NamespaceReader,
  namespace: string,
  describe: () => string,
): { described: string; versions: Map<string, string> } | { failure: string } {
  try {
    const described = describe();

    return { described, versions: versionsOf(readNamespace(project.kubectl, namespace, project.resources)) };
  } catch (error) {
    return {
      failure: `clusterctl did not describe the Cluster, or the objects could not be read after it: ${error instanceof Error ? error.message : error}`,
    };
  }
}

// Reads the namespace until its objects hold the state of `wait`, and, when `stable`, until two readings of them agree.
// With `describe`, which runs once two readings agree, the namespace is read a third time, and the readings start again
// when an object changed meanwhile, so that what `describe` printed is of the moment of the readings that it returns; a
// failure of `describe` or of that third reading is tried again as a reading that failed, within the deadline.
async function waitFor(
  project: NamespaceReader,
  namespace: string,
  wait: Wait,
  stable: boolean,
  describe?: () => string,
): Promise<Captured> {
  const deadline = Date.now() + wait.minutes * 60_000;
  let previous: Map<string, string> | undefined;
  let said = "";
  let saidAt = 0;
  let changedSaidAt = 0;

  for (;;) {
    const at = now();
    let objects: KubeObject[] = [];
    let missing: string | undefined;

    try {
      objects = readNamespace(project.kubectl, namespace, project.resources);
      missing = wait.check(objects);
    } catch (error) {
      missing = `the objects could not be read: ${error instanceof Error ? error.message : error}`;
    }

    const missed = objects.length ? wait.missed?.(objects) : undefined;

    ensure(!missed, `${namespace}: the state can no longer be reached: ${missed}`);
    if (missing === undefined) {
      // Two readings with the same version of every object: the objects held the state, all together, between
      // them.
      const versions = versionsOf(objects);

      if (!stable) return { objects, capturedAt: at };
      if (previous && sameVersions(previous, versions)) {
        if (!describe) return { objects, capturedAt: at };

        const after = describedThenRead(project, namespace, describe);

        if ("versions" in after && sameVersions(versions, after.versions)) {
          return { objects, capturedAt: at, described: after.described };
        }
        if ("versions" in after) {
          project.log(
            `${namespace}: these objects changed while clusterctl described the Cluster, and the readings start again: ${changedKeys(versions, after.versions).join(", ")}`,
          );
          previous = after.versions;
          await (project.pause ?? delay)(2_000);
          continue;
        }
        // The readings start again, as after a reading that failed.
        missing = after.failure;
      } else {
        if (previous && Date.now() - changedSaidAt >= 30_000) {
          project.log(
            `${namespace}: the state holds, and these objects changed between two readings: ${changedKeys(previous, versions).join(", ")}`,
          );
          changedSaidAt = Date.now();
        }
        previous = versions;
        await (project.pause ?? delay)(2_000);
        continue;
      }
    }
    previous = undefined;
    if (missing !== said || Date.now() - saidAt >= 60_000) {
      project.log(`${namespace}: waiting for ${wait.what}: ${missing}`);
      said = missing;
      saidAt = Date.now();
    }
    ensure(
      Date.now() < deadline,
      `${namespace}: ${wait.what} did not happen within ${wait.minutes} minutes: ${missing}`,
    );
    await (project.pause ?? delay)(3_000);
  }
}

// Takes the objects of a namespace once they hold a state and stop changing, with what `describe` printed of them
// when it is given.
export function snapshot(
  project: NamespaceReader,
  namespace: string,
  wait: Wait,
  describe?: () => string,
): Promise<Captured> {
  return waitFor(project, namespace, wait, true, describe);
}

// The objects of a namespace once they hold a state.
export async function until(project: NamespaceReader, namespace: string, wait: Wait): Promise<KubeObject[]> {
  return (await waitFor(project, namespace, wait, false)).objects;
}

interface WorkloadOptions {
  flavor: "development" | "development-mp";
  controlPlane: number;
  workers: number;
  kindnet: boolean;
  kubernetesVersion?: string;
  // A change to the objects of the template before they are applied, which a state needs to be reached.
  change?: (objects: KubeObject[]) => void;
}

// The command that holds the initialization of a control plane: the development provider runs the commands of
// a bootstrap within five minutes.
const HOLD_INITIALIZATION = "sleep 150";

// Gives the KubeadmControlPlaneTemplate of the objects of a template the command that holds kubeadm, on every
// control plane Machine it makes.
function holdKubeadm(objects: KubeObject[]): void {
  const template = objects.find((object) => object.kind === "KubeadmControlPlaneTemplate");
  const configuration = (template?.spec?.template as { spec?: { kubeadmConfigSpec?: Record<string, unknown> } })?.spec
    ?.kubeadmConfigSpec;

  ensure(configuration, "The template of the release has no KubeadmControlPlaneTemplate");
  configuration.preKubeadmCommands = [HOLD_INITIALIZATION];
}

// A workload cluster of a template of the release in its own namespace, with kindnet when it asks for it.
function startWorkload(project: RealProject, namespace: string, options: WorkloadOptions): void {
  project.kubectl(["create", "namespace", namespace]);
  if (options.kindnet) project.apply(project.kindnet(namespace));
  const manifest = project.generate({
    name: namespace,
    namespace,
    flavor: options.flavor,
    kubernetesVersion: options.kubernetesVersion ?? project.kubernetesVersion,
    controlPlane: options.controlPlane,
    workers: options.workers,
  });

  if (options.change) {
    // The objects of the manifest, as kubectl reads them, without asking the server to create anything.
    const objects = printedObjects(
      project.kubectl(["create", "--dry-run=client", "--output", "json", "--filename", "-"], { input: manifest }),
    );

    options.change(objects);
    project.apply(list(objects));
  } else {
    project.apply(manifest);
  }
  if (options.kindnet) {
    project.kubectl(["label", CLUSTER, namespace, "--namespace", namespace, kindnetLabelArgument(), "--overwrite"]);
  }
}

export const MINUTES_TO_HEALTHY = 20;

export async function healthyWorkload(
  project: RealProject,
  namespace: string,
  options: WorkloadOptions,
): Promise<KubeObject[]> {
  startWorkload(project, namespace, options);
  return until(project, namespace, {
    what: "the workload cluster to be healthy",
    check: notHealthy,
    minutes: MINUTES_TO_HEALTHY,
  });
}

export function patchCluster(project: RealProject, namespace: string, type: "merge" | "json", patch: unknown): void {
  project.kubectl([
    "patch",
    CLUSTER,
    namespace,
    "--namespace",
    namespace,
    "--type",
    type,
    "--patch",
    JSON.stringify(patch),
  ]);
}

function annotate(project: RealProject, namespace: string, machine: KubeObject, ...annotations: string[]): void {
  project.kubectl([
    "annotate",
    MACHINE,
    machine.metadata.name,
    "--namespace",
    namespace,
    ...annotations.map((annotation) => `${annotation}=`),
    "--overwrite",
  ]);
}

function patchDeployment(project: RealProject, namespace: string, deployment: string, patch: unknown): void {
  project.kubectl([
    ...["patch", MACHINE_DEPLOYMENT, deployment, "--namespace", namespace],
    ...["--type", "merge", "--patch", JSON.stringify(patch)],
  ]);
}

// The MachineDeployments of `rollout-states`, in its namespace, whose name is that of its Cluster.
const ROLLOUT_STATES = rolloutStatesDeployments("freelens-capi-rollout-states");

// Writes in the log what P14 asks the capture of `rollout-states` to record of its paused MachineDeployment, from a
// reading made after the capture failed and before `capture` removes the workload cluster: its revision, and the
// conditions of pausedConditionsRecord. A reading that fails is said, and leaves the failure of the capture as it was.
async function recordPausedAfterFailure(
  project: NamespaceReader,
  namespace: string,
  deployment: string,
): Promise<void> {
  try {
    const objects = await readNamespaceAgain(project, namespace);

    project.log(`${namespace}: after the failure, ${pausedRevisionRecord(objects, deployment)}`);
    project.log(`${namespace}: after the failure, ${pausedConditionsRecord(objects, deployment)}`);
  } catch (error) {
    project.log(
      `${namespace}: after the failure, the objects could not be read for the record of ${deployment}: ${error instanceof Error ? error.message : error}`,
    );
  }
}

// Every condition of the objects that follow the pause of their Cluster: all of them but a ClusterClass and a
// ClusterResourceSet, which follow only their own annotation (SPEC-0001 R4.58).
export function notPaused(objects: readonly KubeObject[]): string | undefined {
  for (const object of objects) {
    if (object.kind === "ClusterClass" || object.kind === "ClusterResourceSet") continue;

    const paused = condition(object, "Paused");

    if (paused && paused.status !== "True") return `${name(object)} reports Paused ${paused.status}`;
  }
  return is(only(objects, "Cluster"), "Paused", "True") ? undefined : "the Cluster does not report Paused True";
}

export const FIXTURE_STATES: readonly FixtureState[] = [
  {
    name: "provisioning",
    namespace: "freelens-capi-provisioning",
    title: "A Cluster provisioning",
    how: `A Cluster with a managed topology, from the template \`development\` of the release, with one control plane Machine and one worker, captured while the bootstrap of its first control plane Machine runs, before its control plane is initialized: the development provider has provisioned the container of the Machine, and runs the commands of its bootstrap inside it, which it counts in the readiness of the infrastructure of the Machine. The scripts give the KubeadmControlPlaneTemplate of its ClusterClass the command \`${HOLD_INITIALIZATION}\`, which runs before kubeadm, so that this lasts: kubeadm takes a few seconds on a machine with the images at hand, too few for two readings of the objects to agree.`,
    capture: async (project, namespace) => {
      startWorkload(project, namespace, {
        flavor: "development",
        controlPlane: 1,
        workers: 1,
        kindnet: true,
        change: holdKubeadm,
      });
      return snapshot(project, namespace, {
        what: "the bootstrap of the first control plane Machine to run, before the control plane is initialized",
        check: (objects) => {
          const [machine] = controlPlaneMachines(objects);

          if (!machine?.spec?.providerID) return "no control plane Machine is provisioned";
          if (!is(machine, "InfrastructureReady", "False"))
            return "the bootstrap of the control plane Machine does not run";
          if (!is(only(objects, "Cluster"), "Available", "False")) return "the Cluster does not report Available False";
          return undefined;
        },
        missed: (objects) => {
          const [machine] = controlPlaneMachines(objects);

          if (is(only(objects, "Cluster"), "ControlPlaneInitialized", "True"))
            return "the control plane is initialized";
          return is(machine, "InfrastructureReady", "True")
            ? "the bootstrap of the control plane Machine is done"
            : undefined;
        },
        minutes: 10,
      });
    },
  },
  {
    name: "healthy",
    namespace: "freelens-capi-healthy",
    title: "Provisioned and healthy, with a managed topology",
    how: `A Cluster with a managed topology, from the template \`development\` of the release, with one control plane Machine, two workers of a MachineDeployment, and kindnet applied by a ClusterResourceSet, captured once every condition of every object is at its normal value, \`True\` for a positive one and \`False\` for a negative one, every Machine has a Node, and every MachineHealthCheck reports every Machine that its selector targets healthy.`,
    capture: async (project, namespace) => {
      startWorkload(project, namespace, { flavor: "development", controlPlane: 1, workers: 2, kindnet: true });
      return snapshot(project, namespace, {
        what: "every condition to be at its normal value",
        check: notHealthy,
        minutes: MINUTES_TO_HEALTHY,
      });
    },
  },
  {
    name: "machine-without-node",
    namespace: "freelens-capi-without-node",
    title: "A Machine that never got a Node",
    how: `The Cluster of \`healthy\`, with one worker, and a MachineSet of one Machine that the scripts add to it, apart from its topology, whose bootstrap template gives kubelet the provider ID \`${FOREIGN_PROVIDER_ID}\`. The development provider gives a Node a provider ID only when it has none, so the Node of that Machine registers with that one, and the Machine, provisioned, never finds a Node with its own. Captured once its bootstrap is done. The Cluster reconciles on a change of its control plane Machines, its MachineDeployments and its MachinePools, and not of a MachineSet or a worker Machine, so in the capture it still counts the one worker of its topology and reports \`WorkerMachinesReady\` \`True\`.`,
    capture: async (project, namespace) => {
      await healthyWorkload(project, namespace, { flavor: "development", controlPlane: 1, workers: 1, kindnet: true });
      project.apply(list(machineSetWithoutNode(namespace, namespace, project.kubernetesVersion)));
      return snapshot(project, namespace, {
        what: "the Machine of the MachineSet to be provisioned, with no Node",
        check: (objects) => {
          const set = ofKind(objects, "MachineSet").find((item) => item.metadata.name === `${namespace}-without-node`);
          const [machine] = ownedBy(objects, set, "Machine");

          if (!machine) return "the MachineSet has no Machine";
          if (!is(machine, "BootstrapConfigReady", "True") || !is(machine, "InfrastructureReady", "True")) {
            return "its Machine is not provisioned";
          }
          return machine.status?.nodeRef ? "its Machine has a Node" : undefined;
        },
        minutes: 10,
      });
    },
  },
  {
    name: "rolling-out",
    namespace: "freelens-capi-rolling-out",
    title: "Rolling out",
    how: `The Cluster of \`healthy\`, captured during the rollout that \`clusterctl alpha rollout restart\` of its MachineDeployment starts, while a new Machine starts and no old one is deleted yet.`,
    capture: async (project, namespace) => {
      const objects = await healthyWorkload(project, namespace, {
        flavor: "development",
        controlPlane: 1,
        workers: 2,
        kindnet: true,
      });
      const deployment = only(objects, "MachineDeployment");

      ensure(deployment, `${namespace} does not have one MachineDeployment`);
      project.clusterctl([
        ...["alpha", "rollout", "restart", `machinedeployment/${deployment.metadata.name}`],
        ...["--namespace", namespace],
      ]);
      return snapshot(project, namespace, {
        what: "a new Machine to start, with no old one deleting",
        check: (current) => {
          const machineDeployment = only(current, "MachineDeployment");
          const machines = machinesOf(current, machineDeployment);

          if (!is(machineDeployment, "RollingOut", "True"))
            return "the MachineDeployment does not report RollingOut True";
          if (!is(machineDeployment, "Available", "True"))
            return "the MachineDeployment does not report Available True";
          if (machines.some(deleting)) return "a Machine is deleting";
          return machines.some((machine) => !ready(machine)) ? undefined : "every Machine is ready";
        },
        minutes: 10,
      });
    },
  },
  {
    name: "scaling-up",
    namespace: "freelens-capi-scaling-up",
    title: "Scaling up",
    how: `The Cluster of \`healthy\`, with one worker, whose topology asks for three control plane Machines and two workers, captured while the second control plane Machine and the new worker start. A MachineSet creates every Machine it misses at once, so its MachineDeployment reports \`ScalingUp\` \`False\` as soon as the new Machine exists; the KubeadmControlPlane adds one Machine at a time, and reports \`ScalingUp\` \`True\` while it starts the second one.`,
    capture: async (project, namespace) => {
      await healthyWorkload(project, namespace, { flavor: "development", controlPlane: 1, workers: 1, kindnet: true });
      patchCluster(project, namespace, "json", [
        { op: "replace", path: "/spec/topology/controlPlane/replicas", value: 3 },
        { op: "replace", path: "/spec/topology/workers/machineDeployments/0/replicas", value: 2 },
      ]);
      return snapshot(project, namespace, {
        what: "a control plane Machine and a worker to start",
        check: (objects) => {
          const controlPlane = only(objects, "KubeadmControlPlane");
          const workers = machinesOf(objects, only(objects, "MachineDeployment"));

          if (!is(controlPlane, "ScalingUp", "True")) return "the KubeadmControlPlane does not report ScalingUp True";
          if (ofKind(objects, "Machine").some(deleting)) return "a Machine is deleting";
          if (!controlPlaneMachines(objects).some((machine) => !ready(machine)))
            return "no control plane Machine starts";
          return workers.length === 2 && workers.some((machine) => !ready(machine)) ? undefined : "no worker starts";
        },
        minutes: 8,
      });
    },
  },
  {
    name: "scaling-up-held",
    namespace: "freelens-capi-scaling-up-held",
    title: "Scaling up, held by the preflight checks",
    source: "upgrade",
    how: `A Cluster with a managed topology, from the template \`development\` of the release, with one control plane Machine and one worker, made at the version of Kubernetes \`workloadKubernetesUpgradeFrom\` of the pins. Its topology leaves the replicas of its MachineDeployment to the MachineDeployment, as with an autoscaler, and its KubeadmControlPlaneTemplate runs \`${HOLD_INITIALIZATION}\` before kubeadm, as in \`provisioning\`, so that an upgrade of its control plane lasts. Its \`spec.topology.version\` is changed to \`workloadKubernetesVersion\`, and its MachineDeployment scaled to two workers: while the control plane upgrades, the preflight checks of the MachineSet hold the new worker, \`ControlPlaneIsStable\` and those of the skew between its version and that of the control plane, and the MachineSet and the MachineDeployment report \`ScalingUp\` \`True\` with fewer Machines than their replicas. Captured while the checks hold it.`,
    capture: async (project, namespace) => {
      const objects = await healthyWorkload(project, namespace, {
        flavor: "development",
        controlPlane: 1,
        workers: 1,
        kindnet: true,
        kubernetesVersion: project.upgradeFromKubernetesVersion,
        change: (objects) => {
          holdKubeadm(objects);

          const topology = only(objects, "Cluster")?.spec?.topology as
            | { workers?: { machineDeployments?: Record<string, unknown>[] } }
            | undefined;
          const [deployment] = topology?.workers?.machineDeployments ?? [];

          ensure(deployment, "The template of the release has no MachineDeployment in its topology");
          delete deployment.replicas;
        },
      });
      const deployment = only(objects, "MachineDeployment");

      ensure(deployment, `${namespace} has no MachineDeployment`);
      // The topology changes no MachineDeployment while its control plane upgrades: the MachineDeployment is
      // scaled by its own replicas, as an autoscaler scales it.
      patchCluster(project, namespace, "merge", { spec: { topology: { version: project.kubernetesVersion } } });
      project.kubectl([
        "patch",
        MACHINE_DEPLOYMENT,
        deployment.metadata.name,
        "--namespace",
        namespace,
        "--type",
        "merge",
        "--patch",
        JSON.stringify({ spec: { replicas: 2 } }),
      ]);
      return snapshot(project, namespace, {
        what: "the preflight check of the MachineSet to hold the new worker",
        check: (objects) => {
          const deployment = only(objects, "MachineDeployment");
          const machineSet = only(objects, "MachineSet");

          if (
            !is(machineSet, "ScalingUp", "True") ||
            !condition(machineSet, "ScalingUp")?.message?.includes("ControlPlaneIsStable")
          ) {
            return "the MachineSet does not report its scale up held by ControlPlaneIsStable";
          }
          if (!is(deployment, "ScalingUp", "True")) return "the MachineDeployment does not report ScalingUp True";
          if (!controlPlaneMachines(objects).some((machine) => !ready(machine))) {
            return "no control plane Machine of the new version starts";
          }
          return machinesOf(objects, deployment).length === 1 ? undefined : "the new worker exists";
        },
        missed: (objects) =>
          machinesOf(objects, only(objects, "MachineDeployment")).length > 1 ? "the new worker exists" : undefined,
        minutes: 10,
      });
    },
  },
  {
    name: "scaling-down",
    namespace: "freelens-capi-scaling-down",
    title: "Scaling down",
    how: `The Cluster of \`healthy\`, with two workers, scaled down to one through its topology after one worker got the annotation \`${DELETE_MACHINE}\`, which a MachineSet deletes first, and the pre-drain hook of the scripts, \`${PRE_DRAIN_HOOK}\`, which holds its deletion before the drain. Captured while the hook holds it.`,
    capture: async (project, namespace) => {
      const objects = await healthyWorkload(project, namespace, {
        flavor: "development",
        controlPlane: 1,
        workers: 2,
        kindnet: true,
      });
      const [machine] = machinesOf(objects, only(objects, "MachineDeployment"));

      ensure(machine, `${namespace} has no worker`);
      annotate(project, namespace, machine, DELETE_MACHINE, PRE_DRAIN_HOOK);
      patchCluster(project, namespace, "json", [
        { op: "replace", path: "/spec/topology/workers/machineDeployments/0/replicas", value: 1 },
      ]);
      return snapshot(project, namespace, {
        what: "the worker to wait for the hook",
        check: (current) => {
          const held = ofKind(current, "Machine").find((item) => item.metadata.name === machine.metadata.name);

          if (!is(only(current, "MachineDeployment"), "ScalingDown", "True")) {
            return "the MachineDeployment does not report ScalingDown True";
          }
          return held && deleting(held) && is(held, "Deleting", "True", "WaitingForPreDrainHook")
            ? undefined
            : `${machine.metadata.name} does not wait for the hook`;
        },
        minutes: 5,
      });
    },
  },
  {
    name: "paused",
    namespace: "freelens-capi-paused",
    title: "Paused",
    how: `The Cluster of \`healthy\`, with one worker, paused through \`spec.paused\`, as \`clusterctl move\` pauses one, captured once every object that follows the pause of its Cluster reports \`Paused\` \`True\`. The ClusterClass and the ClusterResourceSet follow only their own annotation, and report \`Paused\` \`False\`.`,
    capture: async (project, namespace) => {
      await healthyWorkload(project, namespace, { flavor: "development", controlPlane: 1, workers: 1, kindnet: true });
      patchCluster(project, namespace, "merge", { spec: { paused: true } });
      return snapshot(project, namespace, { what: "every object to report Paused True", check: notPaused, minutes: 5 });
    },
  },
  {
    name: "deleting",
    namespace: "freelens-capi-deleting",
    title: "Deleting",
    how: `The Cluster of \`healthy\`, with two workers, deleted after one worker got the pre-terminate hook of the scripts, \`${PRE_TERMINATE_HOOK}\`, which a deleting Cluster does not skip. Captured while the hook holds that Machine, and with it the deletion of the Cluster, at \`WaitingForWorkersDeletion\`. On the first tier, the finalizers of the project and the one of the scripts hold the deleting objects.`,
    capture: async (project, namespace) => {
      const objects = await healthyWorkload(project, namespace, {
        flavor: "development",
        controlPlane: 1,
        workers: 2,
        kindnet: true,
      });
      const [machine] = machinesOf(objects, only(objects, "MachineDeployment"));

      ensure(machine, `${namespace} has no worker`);
      annotate(project, namespace, machine, PRE_TERMINATE_HOOK);
      project.kubectl(["delete", CLUSTER, namespace, "--namespace", namespace, "--wait=false"]);
      return snapshot(project, namespace, {
        what: "the deletion of the Cluster to wait for the worker that the hook holds",
        check: (current) => {
          const cluster = only(current, "Cluster");
          const workers = ofKind(current, "Machine").filter((item) => !controlPlaneMachines(current).includes(item));

          if (!cluster || !is(cluster, "Deleting", "True", "WaitingForWorkersDeletion")) {
            return "the Cluster does not report Deleting True WaitingForWorkersDeletion";
          }
          if (workers.length !== 1 || workers[0].metadata.name !== machine.metadata.name) {
            return "the other workers are not gone";
          }
          return is(workers[0], "Deleting", "True", "WaitingForPreTerminateHook")
            ? undefined
            : `${machine.metadata.name} does not wait for the hook`;
        },
        minutes: 10,
      });
    },
  },
  {
    name: "upgrading",
    namespace: "freelens-capi-upgrading",
    title: "With a managed topology, upgrading",
    source: "upgrade",
    how: `A Cluster with a managed topology, from the template \`development\` of the release, with one control plane Machine and one worker, made at the version of Kubernetes \`workloadKubernetesUpgradeFrom\` of the pins, whose \`spec.topology.version\` is then changed to \`workloadKubernetesVersion\`. Captured while its control plane rolls out to the new version.`,
    capture: async (project, namespace) => {
      await healthyWorkload(project, namespace, {
        flavor: "development",
        controlPlane: 1,
        workers: 1,
        kindnet: true,
        kubernetesVersion: project.upgradeFromKubernetesVersion,
      });
      patchCluster(project, namespace, "merge", { spec: { topology: { version: project.kubernetesVersion } } });
      return snapshot(project, namespace, {
        what: "the control plane to roll out to the new version",
        check: (objects) => {
          const cluster = only(objects, "Cluster");

          if (!is(cluster, "TopologyReconciled", "False", "ClusterUpgrading")) {
            return "the Cluster does not report TopologyReconciled False ClusterUpgrading";
          }
          if (!is(cluster, "RollingOut", "True")) return "the Cluster does not report RollingOut True";
          return controlPlaneMachines(objects).some((machine) => !deleting(machine) && !ready(machine))
            ? undefined
            : "no new control plane Machine starts";
        },
        minutes: 10,
      });
    },
  },
  {
    name: "without-topology",
    namespace: "freelens-capi-without-topology",
    title: "Without a managed topology",
    how: `A Cluster without a managed topology, which no template of the release makes, written by the scripts from the schemas of the release: it names a DevCluster and a KubeadmControlPlane of one Machine, and has a MachineDeployment of two workers and kindnet applied by a ClusterResourceSet. Captured once every condition of every object is at its normal value.`,
    capture: async (project, namespace) => {
      project.kubectl(["create", "namespace", namespace]);
      project.apply(project.kindnet(namespace));
      project.apply(list(clusterWithoutTopology(namespace, namespace, project.kubernetesVersion)));
      return snapshot(project, namespace, {
        what: "every condition to be at its normal value",
        check: notHealthy,
        minutes: MINUTES_TO_HEALTHY,
      });
    },
  },
  {
    name: "machine-pools",
    namespace: "freelens-capi-machine-pools",
    title: "A Cluster whose only workers are MachinePools",
    how: `A Cluster with a managed topology, from the template \`development-mp\` of the release, whose only workers are a MachinePool of one worker, with no network add-on, so that no Node becomes ready. Captured once the Cluster reports \`Available\` \`True\` and the Machines of the pool exist, each with its Node, which does not become ready: the development provider keeps Machines for its pools.`,
    capture: async (project, namespace) => {
      startWorkload(project, namespace, { flavor: "development-mp", controlPlane: 1, workers: 1, kindnet: false });
      return snapshot(project, namespace, {
        what: "the Cluster to report Available True, with the Machines of its pool",
        check: (objects) => {
          const pool = only(objects, "MachinePool");
          const machines = ownedBy(objects, pool, "Machine");

          if (!is(only(objects, "Cluster"), "Available", "True")) return "the Cluster does not report Available True";
          if (!machines.length) return "the MachinePool has no Machine";
          return machines.every((machine) => machine.status?.nodeRef) ? undefined : "a Machine of the pool has no Node";
        },
        minutes: 15,
      });
    },
  },
  {
    name: "machine-pool-without-machines",
    namespace: "freelens-capi-pool-without-machines",
    title: "A MachinePool whose provider keeps no Machines, written by hand",
    how: "",
  },
  {
    name: "machine-pool-states",
    namespace: "freelens-capi-pool-states",
    title: "The states of a MachinePool that no other set holds, written by hand",
    how: "",
  },
  {
    name: "machine-states",
    namespace: "freelens-capi-machine-states",
    title: "The states of a Machine that no other set holds, written by hand",
    how: "",
  },
  {
    name: "control-plane-remediating",
    namespace: "freelens-capi-control-plane-remediating",
    title: "A control plane of three Machines that defers a remediation within its retry period, written by hand",
    how: "",
  },
  {
    name: "control-plane-single",
    namespace: "freelens-capi-control-plane-single",
    title: "An initialized control plane of one Machine that a health check marked, written by hand",
    how: "",
  },
  {
    name: "control-plane-external-etcd",
    namespace: "freelens-capi-control-plane-external-etcd",
    title: "An initialized control plane that names an external etcd, written by hand",
    how: "",
  },
  {
    name: "remediation",
    namespace: "freelens-capi-remediation",
    title: "A remediation in progress",
    how: `The Cluster of \`healthy\`, with two workers, whose topology gives its MachineDeployment \`maxInFlight\` 1 for remediations. Both workers get the pre-drain hook of the scripts, \`${PRE_DRAIN_HOOK}\`, then the annotation \`${REMEDIATE_MACHINE}\`, which makes the MachineHealthCheck mark them. The MachineSet remediates one, whose deletion the hook holds, and defers the other while that one is in flight. Captured while both are so.`,
    capture: async (project, namespace) => {
      await healthyWorkload(project, namespace, { flavor: "development", controlPlane: 1, workers: 2, kindnet: true });
      patchCluster(project, namespace, "json", [
        {
          op: "add",
          path: "/spec/topology/workers/machineDeployments/0/healthCheck",
          value: { remediation: { maxInFlight: 1 } },
        },
      ]);

      const objects = await until(project, namespace, {
        what: "the MachineDeployment to take maxInFlight 1",
        check: (current) =>
          (only(current, "MachineDeployment")?.spec?.remediation as { maxInFlight?: unknown } | undefined)
            ?.maxInFlight === 1
            ? undefined
            : "the MachineDeployment does not have it",
        minutes: 2,
      });
      const workers = machinesOf(objects, only(objects, "MachineDeployment"));

      ensure(workers.length === 2, `${namespace} does not have two workers`);
      for (const machine of workers) annotate(project, namespace, machine, PRE_DRAIN_HOOK);
      for (const machine of workers) annotate(project, namespace, machine, REMEDIATE_MACHINE);
      return snapshot(project, namespace, {
        what: "one worker to be remediated and the other deferred",
        check: (current) => {
          const machines = machinesOf(current, only(current, "MachineDeployment"));
          const remediated = machines.filter((machine) => deleting(machine) && is(machine, "OwnerRemediated", "False"));
          const waiting = machines.filter(
            (machine) =>
              !deleting(machine) &&
              is(machine, "HealthCheckSucceeded", "False") &&
              is(machine, "OwnerRemediated", "False"),
          );

          if (!is(only(current, "MachineDeployment"), "Remediating", "True")) {
            return "the MachineDeployment does not report Remediating True";
          }
          if (remediated.length !== 1 || !is(remediated[0], "Deleting", "True", "WaitingForPreDrainHook")) {
            return "no worker is remediated and held by the hook";
          }
          return waiting.length === 1 ? undefined : "no worker waits for its remediation";
        },
        minutes: 5,
      });
    },
  },
  {
    name: "rollout-states",
    namespace: "freelens-capi-rollout-states",
    title: "The states of a MachineDeployment that no other set holds",
    how: `A Cluster without a managed topology, written by the scripts from the schemas of the release as that of \`without-topology\` is, with a DevCluster, a KubeadmControlPlane of one Machine and kindnet applied by a ClusterResourceSet, and three MachineDeployments in the place of its one, each with templates of its own: \`${ROLLOUT_STATES.onDelete}\`, of 2 replicas under the strategy \`OnDelete\`; \`${ROLLOUT_STATES.paused}\`, of 1 replica; and \`${ROLLOUT_STATES.percentages}\`, of 2 replicas, whose \`maxSurge\` and \`maxUnavailable\` are \`25%\`, which carries the annotations of the autoscaler \`${AUTOSCALER_MIN_SIZE}\` \`1\` and \`${AUTOSCALER_MAX_SIZE}\` \`5\`, and whose \`spec.remediation.maxInFlight\` is \`20%\`. Once every condition of every object is at its normal value, \`clusterctl alpha rollout restart\` of the first sets its \`spec.rollout.after\` to the present, and the scripts set \`spec.paused\` of the second to \`true\` with a patch, then its \`spec.rollout.after\` to the present with another, the field that the restart writes, since the tool refuses to restart a paused MachineDeployment. No template changes. Captured once the first has an old MachineSet, created before that instant, which carries \`${DISABLE_MACHINE_CREATE}\` \`true\` and holds both Machines, and a new one, which holds none, the second has no new MachineSet, each reports \`RollingOut\` \`True\` and each of their Machines \`UpToDate\` \`False\` with the line \`${ROLLOUT_AFTER_EXPIRED}\`, and the third is at rest.`,
    capture: async (project, namespace) => {
      const deployments = rolloutStatesDeployments(namespace);

      project.kubectl(["create", "namespace", namespace]);
      project.apply(project.kindnet(namespace));
      project.apply(list(clusterWithRolloutStates(namespace, namespace, project.kubernetesVersion)));

      const objects = await until(project, namespace, {
        what: "the workload cluster to be healthy",
        check: notHealthy,
        minutes: MINUTES_TO_HEALTHY,
      });
      const restart = rolloutAfterRefusal(objects, deployments.onDelete, now(), false);

      ensure(!restart, `${namespace}: the rollout of ${deployments.onDelete} cannot be asked yet: ${restart}`);
      project.clusterctl([
        ...["alpha", "rollout", "restart", `machinedeployment/${deployments.onDelete}`],
        ...["--namespace", namespace],
      ]);
      // The pause first, so that no version of the object holds the instant without it; then the instant, a moment
      // that every MachineSet of the MachineDeployment precedes, read back after the pause.
      patchDeployment(project, namespace, deployments.paused, { spec: { paused: true } });

      const instant = now();
      const paused = rolloutAfterRefusal(
        await readNamespaceAgain(project, namespace),
        deployments.paused,
        instant,
        true,
      );

      ensure(!paused, `${namespace}: the rollout of ${deployments.paused} cannot be asked yet: ${paused}`);
      patchDeployment(project, namespace, deployments.paused, { spec: { rollout: { after: instant } } });

      // The record of P14 is written also when the state is not reached, as in a run where the paused
      // MachineDeployment does not report `RollingOut` `True`, which P14 plans for.
      const captured = await snapshot(project, namespace, {
        what: "the rollouts of the two MachineDeployments to wait, and the third to rest",
        check: (current) => rolloutStatesPending(current, namespace),
        missed: (current) => rolloutStatesMissed(current, namespace),
        minutes: 5,
      }).catch(async (error: unknown) => {
        await recordPausedAfterFailure(project, namespace, deployments.paused);
        throw error;
      });

      project.log(`${namespace}: ${pausedRevisionRecord(captured.objects, deployments.paused)}`);
      return captured;
    },
  },
  {
    name: "health-check-states",
    namespace: "freelens-capi-health-check-states",
    title: "The states of a health check and of a drain rule, written by hand",
    how: "",
  },
  {
    name: "topology-states",
    namespace: "freelens-capi-topology-states",
    title: "The states of a ClusterClass, and a managed topology in an upgrade of two steps, written by hand",
    how: "",
  },
  {
    name: "topology-failed",
    namespace: "freelens-capi-topology-failed",
    title: "A managed topology whose reconcile fails for its ClusterClass, written by hand",
    how: "",
  },
  {
    name: "topology-hook-blocked",
    namespace: "freelens-capi-topology-hook-blocked",
    title: "A managed topology whose upgrade a hook blocks, written by hand",
    how: "",
  },
  {
    name: "topology-deferred",
    namespace: "freelens-capi-topology-deferred",
    title: "A managed topology whose MachineDeployments defer their upgrade, written by hand",
    how: "",
  },
  {
    name: "topology-pending",
    namespace: "freelens-capi-topology-pending",
    title: "A managed topology of five MachineDeployments pending an upgrade, written by hand",
    how: "",
  },
  {
    name: "topology-shared-class",
    namespace: "freelens-capi-topology-shared-class",
    title: "A managed topology whose ClusterClass is in another namespace, written by hand",
    how: "",
  },
  {
    name: "ip-addresses",
    namespace: "freelens-capi-ip-addresses",
    title: "The claims and the addresses of an IPAM provider, written by hand",
    how: "",
  },
  {
    name: "bootstrap-content",
    namespace: "freelens-capi-bootstrap-content",
    title: "The states of a KubeadmConfig, with a marked text in each place that no view may show, written by hand",
    how: "",
  },
  {
    name: "no-status",
    namespace: "freelens-capi-no-status",
    title: "Objects with no status",
    source: "dry run",
    how: `One object of each kind of the fixtures, two of DevMachineTemplate and of KubeadmConfig, as a user writes it, before any controller reconciles it, so with no status: the scripts send them to the real project in a server-side dry run of their creation, which its webhooks default and validate and which stores nothing, and keep what the API server answers. They make one Cluster without a topology, whose parts name each other, and a ClusterClass, and their IPAddressClaim names that Cluster in \`spec.clusterName\`, as a user writes a claim of a Cluster. No ExtensionConfig is among them: its kind has no namespace, and those of the fixtures are in \`integration/fixtures/extension-configs.yaml\`.`,
    capture: async (project, namespace) => {
      project.kubectl(["create", "namespace", namespace]);

      const capturedAt = now();
      const objects = printedObjects(
        project.kubectl(["create", "--dry-run=server", "--output", "json", "--filename", "-"], {
          input: list(
            objectsWithoutStatus(namespace, namespace, {
              kubernetes: project.kubernetesVersion,
              clusterApi: project.clusterApiVersion,
            }),
          ),
        }),
      );

      return { objects, capturedAt };
    },
  },
];

// The states whose sets are written by hand, which have no capture: the MachinePool whose provider keeps no Machines
// (SPEC-0001, R2.66 to R2.69), the states of a MachinePool that a capture would have to catch in flight or that the
// development provider never shows (SPEC-0010, P12), the states of a Machine that no capture of the real project can
// hold together (SPEC-0008, P9), three states of a control plane, one of three Machines that defers the remediation of
// one within its retry period while a part of the replacement is down, an initialized one of one Machine that a health
// check marked and that cannot be remediated, and one that names an external etcd, which no capture reaches, since the
// scripts reach no workload cluster (SPEC-0011, P16), the states of a MachineHealthCheck and of a MachineDrainRule,
// with the Machines that they need, whose Nodes the scripts do not reach either (SPEC-0013, P14), the states of a
// ClusterClass and of a managed topology (SPEC-0012, P15), some of which take a runtime extension, an old version of a
// template or an upgrade of two steps, and the claims, the addresses and the pools of an IPAM provider, with conditions
// that the one of the real project never writes, with the two ClusterClasses whose upgrade plan names a handler of an
// ExtensionConfig, the objects without a namespace that go with that state (SPEC-0015, P15; `EXTENSION_CONFIGS_FILE`).
// The Cluster of `topology-shared-class` names a class of `topology-states`, and its own set holds none. The last one is
// of the KubeadmConfigs (SPEC-0014, "The fixtures"), two that failed, one that waits and one that is ready: no capture
// leaves a file that cannot be prepared beside certificates that cannot be read, nor writes the marked texts of its
// canary.
export const HAND_WRITTEN_STATES: readonly string[] = [
  "machine-pool-without-machines",
  "machine-pool-states",
  "machine-states",
  "control-plane-remediating",
  "control-plane-single",
  "control-plane-external-etcd",
  "health-check-states",
  "topology-states",
  "topology-failed",
  "topology-hook-blocked",
  "topology-deferred",
  "topology-pending",
  "topology-shared-class",
  "ip-addresses",
  "bootstrap-content",
];

// A paragraph of Markdown in lines of at most 80 columns.
export function paragraph(text: string): string {
  const lines: string[] = [];
  let line = "";

  // A code span is one word, which a line break does not cut.
  for (const word of text.match(/`[^`]*`\S*|\S+/g) ?? []) {
    if (line && line.length + 1 + word.length > 80) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  return [...lines, line].join("\n");
}

// The versions that the README of a set names: of Cluster API, of the Kubernetes of the workload clusters,
// and of the one that a workload cluster is made at before an upgrade.
export interface ReadmeVersions {
  clusterApi: string;
  kubernetes: string;
  upgradeFrom: string;
}

// The text of a README with the breaks of its lines, which come where the width ends, read as spaces.
export function unwrapped(readme: string): string {
  return readme.replace(/\s+/g, " ");
}

// The versions that the README of a captured set names, read back from its text: the set keeps those that wrote it when
// the pins move (SPEC-0002, "Notes and deviations", the decision of 2026-12-25). `upgradeFrom` is there only for the
// set of an upgrade, which alone names it. It throws when the text names no release or no Kubernetes.
export function readmeVersions(
  readme: string,
): Pick<ReadmeVersions, "clusterApi" | "kubernetes"> & Partial<ReadmeVersions> {
  const clusterApi = fixtureRelease(readme);
  // From the release on, since what is before it says how the state is reached, which may name a Kubernetes too.
  const origin = unwrapped(readme).split(`Cluster API \`${clusterApi}\``)[1];
  const upgrade = /made at Kubernetes `(v[\d.]+)`, upgrading to `(v[\d.]+)`/.exec(origin);

  if (upgrade) return { clusterApi, kubernetes: upgrade[2], upgradeFrom: upgrade[1] };

  const at = /, at Kubernetes `(v[\d.]+)`|, which name Kubernetes `(v[\d.]+)`/.exec(origin);

  ensure(at, "The README names no Kubernetes of its objects");
  return { clusterApi, kubernetes: at[1] ?? at[2] };
}

// The release of Cluster API that the README of any set names, captured or written by hand: the one that wrote it, or
// the one that it was written from (SPEC-0002, "Notes and deviations"). It throws when the text names none, or two.
export function fixtureRelease(readme: string): string {
  const releases = new Set([...unwrapped(readme).matchAll(/Cluster API `(v\d+\.\d+\.\d+)`/g)].map((match) => match[1]));

  ensure(releases.size > 0, "The README names no release of Cluster API");
  ensure(releases.size === 1, `The README names more than one release of Cluster API: ${[...releases].join(", ")}`);
  return [...releases][0];
}

// What the machine of the capture told of itself in a set, and what the set says in its place: the kernel,
// the boot and the swap of its Nodes, and the capacity of its machine templates. Empty for a set with
// neither.
export function hostFacts(objects: readonly KubeObject[]): string[] {
  const nodes = objects.some((object) => typeof object.status?.nodeInfo === "object");
  const templates = objects.some((object) => holdsHostCapacity(object) && typeof object.status?.capacity === "object");
  const capacity = Object.entries(HOST_CAPACITY)
    .map(([resource, value]) => `\`${resource}: ${/^\d+$/.test(value) ? `"${value}"` : value}\``)
    .join(" and ");

  return [
    ...(nodes
      ? [
          `the kernel and the boot of each Node are \`${HOST_KERNEL}\` and \`${HOST_BOOT_ID}\`, its swap is left out, and its architecture is kept`,
        ]
      : []),
    ...(templates
      ? [
          `the processors and the memory of the machine, which the development provider writes into the capacity of each machine template, are written as ${capacity}`,
        ]
      : []),
  ];
}

// The README of a captured fixture set: how its state is reached, where its objects come from, and what the
// capture changes and leaves out, of the objects that it holds.
export function fixtureReadme(
  state: FixtureState,
  objects: readonly KubeObject[],
  leftOut: readonly string[],
  versions: ReadmeVersions,
): string {
  const project = `the real project of the test environment, Cluster API \`${versions.clusterApi}\` with its development provider`;
  const commands = `\`pnpm e2e:fixtures:capture ${state.name}\` captures them again, and \`pnpm e2e:fixtures:up ${state.name}\` applies them to the cluster of the definitions (\`docs/development/TESTING.md\`).`;
  const facts = hostFacts(objects);
  const origin =
    state.source === "dry run"
      ? `What ${project}, answered to a server-side dry run of the creation of the objects in the namespace \`${state.namespace}\`, which name Kubernetes \`${versions.kubernetes}\`: defaulted and validated by its webhooks, and stored and reconciled by nothing. Each one is at \`v1beta2\`, the Provider of clusterctl at \`v1alpha3\`, its only version.`
      : `The objects of the namespace \`${state.namespace}\` of ${project}, ${state.source === "upgrade" ? `made at Kubernetes \`${versions.upgradeFrom}\`, upgrading to \`${versions.kubernetes}\`` : `at Kubernetes \`${versions.kubernetes}\``}, as its controllers and its webhooks wrote them, read at \`v1beta2\`.`;

  return `${[
    `# ${state.title}`,
    paragraph(state.how),
    paragraph(`${origin} ${commands}`),
    paragraph(
      [
        `Every time is written as its offset from the moment of the capture, from \`${CAPTURE_TIME}\`, and every generation as its distance from the generations that the status of its object observed. What the API server adds is left out: the identifiers, the versions and the managed fields.`,
        ...(state.source === "dry run" ? [] : ["So are the Secrets and the ConfigMaps of the namespace."]),
        ...(facts.length
          ? [`What the machine that ran the capture tells of itself is not kept: ${facts.join("; ")}.`]
          : []),
      ].join(" "),
    ),
    paragraph(
      leftOut.length
        ? `What SPEC-0001 A3 forbids showing is left out: ${leftOut.map((path) => `\`${path}\``).join(", ")}.`
        : "No field that SPEC-0001 A3 forbids showing is in these objects.",
    ),
  ].join("\n\n")}\n`;
}

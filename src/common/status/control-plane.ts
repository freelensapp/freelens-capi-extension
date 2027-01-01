/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rules of a KubeadmControlPlane and of a KubeadmConfig, with their templates, which have no status (SPEC-0003,
// "The rule of each kind", KubeadmControlPlane and KubeadmConfig; SPEC-0001, R2.74 to R2.83 and H1).
//
// - KubeadmControlPlane: it has no `Ready` (R2.79). `Available` sums it up, and it is Degraded from
//   `EtcdClusterHealthy`, `ControlPlaneComponentsHealthy`, `MachinesReady`, `Initialized` and `CertificatesAvailable`,
//   and from a condition of a third party (H1); `MachinesUpToDate` is no issue (P4). With external etcd,
//   `EtcdClusterHealthy` can stay `Unknown`, which changes nothing (R2.80). Before it is initialized its `Available` is
//   `False`, so it reads Unhealthy, as the project says (R2.78). Its checks of etcd and of the components go `False`
//   while a Machine joins or leaves, also for an etcd member that has no Machine yet, which the project calls an error
//   since it cannot tell a member that starts from one that does not: it then reads Degraded, as the project reports it
//   (D1).
// - KubeadmConfig: `Ready` sums it up, and only a condition of a third party makes it Degraded: its other two
//   conditions are the inputs of `Ready` (R2.83, H1). Its `DataSecretAvailable` is `False` `NotAvailable` both while it
//   waits for the infrastructure or the control plane and when its data cannot be built, which only the message tells
//   apart, so it reads Unhealthy while it waits, as the project says.
//
// No field of their specs but the replicas and the version is read (SPEC-0001, A3 and R3.36).

import { conditionOf, weighConditions } from "./conditions";
import { fieldOf, isFields, readFields, readList, readText, UNREADABLE } from "./fields";
import { allButInputs, deletionOf, everyOtherCondition, noStatusRule, summaryHealth } from "./health";

import type { WeightedCondition } from "./conditions";
import type { HealthInput, HealthOutcome, KindRule } from "./health";
import type { ClusterObject, KubeObjectData, MachineObject } from "./types";

// Of the conditions of a KubeadmControlPlane, a closed set (SPEC-0001, R2.78), `Available` merges none: each other
// condition of positive polarity is one that its table names, `MachinesUpToDate` of P4, or one of a third party.
function kubeadmControlPlaneHealth(input: HealthInput): HealthOutcome {
  return { health: summaryHealth(input.conditions, "Available", everyOtherCondition), notes: [] };
}

// The `Ready` of a KubeadmConfig merges its two other conditions (SPEC-0001, R2.83), which count only through it.
const READY_INPUTS: readonly string[] = ["DataSecretAvailable", "CertificatesAvailable"];

function kubeadmConfigHealth(input: HealthInput): HealthOutcome {
  return { health: summaryHealth(input.conditions, "Ready", allButInputs(READY_INPUTS)), notes: [] };
}

// A KubeadmControlPlane has no phase (controlplane.cluster.x-k8s.io_kubeadmcontrolplanes.yaml).
export const KUBEADM_CONTROL_PLANE_RULE: KindRule = {
  kind: "KubeadmControlPlane",
  apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
  hasStatus: true,
  summary: ["Available"],
  provider: "control-plane-kubeadm",
  pause: "object-or-cluster",
  observedGeneration: "status",
  followsWorkloadCluster: true,
  deprecatedFailure: true,
  health: kubeadmControlPlaneHealth,
};

export const KUBEADM_CONFIG_RULE: KindRule = {
  kind: "KubeadmConfig",
  apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
  hasStatus: true,
  summary: ["Ready"],
  provider: "bootstrap-kubeadm",
  pause: "object-or-cluster",
  observedGeneration: "status",
  followsWorkloadCluster: false,
  deprecatedFailure: true,
  health: kubeadmConfigHealth,
};

export const KUBEADM_CONTROL_PLANE_TEMPLATE_RULE: KindRule = noStatusRule(
  "KubeadmControlPlaneTemplate",
  "controlplane.cluster.x-k8s.io/v1beta2",
);

export const KUBEADM_CONFIG_TEMPLATE_RULE: KindRule = noStatusRule(
  "KubeadmConfigTemplate",
  "bootstrap.cluster.x-k8s.io/v1beta2",
);

// What the removal of a member of a control plane does (SPEC-0021, "What the control plane loses"; SPEC-0003).

/** The hook that a KubeadmControlPlane puts on each of its Machines, and takes off itself (SPEC-0021, F8). */
export const KCP_CLEANUP_HOOK = "pre-terminate.delete.hook.machine.cluster.x-k8s.io/kcp-cleanup";

/** The start of the annotations that hold the deletion of a Machine before its drain (SPEC-0008, fact 9). */
export const PRE_DRAIN_HOOK = "pre-drain.delete.hook.machine.cluster.x-k8s.io";

/** The start of the annotations that hold the deletion of a Machine before its end. */
export const PRE_TERMINATE_HOOK = "pre-terminate.delete.hook.machine.cluster.x-k8s.io";

/** What the view read around a control plane Machine, each `undefined` when it was not read or is held back. */
export interface MemberInput {
  readonly cluster: ClusterObject | undefined;
  /** The control plane that the Cluster names; "none" when it names none, or one that is not there. */
  readonly controlPlane: KubeObjectData | "none" | undefined;
  /** Every control plane Machine of the Cluster, the one asked about and those being deleted included. */
  readonly machines: readonly MachineObject[] | undefined;
}

/** What the members that stay lack, by name and in the order of the names. */
export type MemberShortage =
  /** No other Machine of the control plane has its Pods healthy (F8). */
  | {
      readonly answer: "components";
      /** The answer is no even with all that is not known taken as healthy. */
      readonly proven: boolean;
      /** The others that are not healthy, those not known included. */
      readonly notHealthy: readonly string[];
      /**
       * Those of them of which it is not known: a condition Unknown or missing, or a member still joining. The answer of
       * `memberRemovalOf` has those of etcd too, when neither is proven.
       */
      readonly notKnown: readonly string[];
    }
  /** etcd would lose its quorum (F9). */
  | {
      readonly answer: "etcd";
      readonly proven: boolean;
      readonly healthy: number;
      readonly members: number;
      readonly needed: number;
      readonly notHealthy: readonly string[];
      readonly notKnown: readonly string[];
    };

export type MemberRemoval =
  | { readonly answer: "free" }
  /** `not-read`: an object of the input; `not-told`: whether the control plane was ever initialized. */
  | { readonly answer: "not-known"; readonly why: "not-read" | "not-told" }
  | { readonly answer: "last" }
  | { readonly answer: "another-going"; readonly name: string }
  | MemberShortage;

// The conditions that a KubeadmControlPlane writes on each of its Machines (SPEC-0011, fact 7): of the Pods of its
// components, of the Pod of etcd, and of the member of etcd.
const COMPONENT_PODS = ["APIServerPodHealthy", "ControllerManagerPodHealthy", "SchedulerPodHealthy"];
const ETCD_POD = "EtcdPodHealthy";
const ETCD_MEMBER = "EtcdMemberHealthy";

const KUBEADM_GROUP = "controlplane.cluster.x-k8s.io";

function gatesEtcd(spec: unknown): boolean {
  const gates = readList(fieldOf(readFields(spec), "readinessGates"));

  if (gates === undefined || gates === UNREADABLE) return false;
  return gates.some((gate) => isFields(gate) && [ETCD_POD, ETCD_MEMBER].some((type) => gate.conditionType === type));
}

/**
 * Whether a KubeadmControlPlane manages its etcd, as its Machines and its template tell (SPEC-0011, P10, fact 7). It
 * does not when it has one Machine at least and none carries a readiness gate of etcd. A template that names such a gate
 * itself puts it on every Machine whoever manages etcd, so nothing is concluded then, nor from Machines that are not
 * read, of which there is none here. `machines` are all that it controls, one that leaves included.
 */
export function managesEtcd(controlPlane: KubeObjectData, machines: readonly MachineObject[]): boolean {
  const template = readFields(fieldOf(readFields(controlPlane.spec), "machineTemplate"));

  return gatesEtcd(fieldOf(template, "spec")) || membersTellEtcd(machines);
}

function membersTellEtcd(machines: readonly MachineObject[]): boolean {
  return machines.length === 0 || machines.some((machine) => gatesEtcd(machine.spec));
}

interface Controller {
  readonly group: string;
  readonly kind: string;
  readonly name: string;
}

// The owner that controls a Machine, by its reference with `controller` set, never by a label (SPEC-0001, R3.6).
function controllerOf(machine: MachineObject): Controller | undefined {
  const owners = readList(fieldOf(readFields(machine.metadata), "ownerReferences"));

  if (owners === undefined || owners === UNREADABLE) return undefined;
  for (const owner of owners) {
    if (!isFields(owner) || owner.controller !== true) continue;

    const [apiVersion, kind, name] = [readText(owner.apiVersion), readText(owner.kind), readText(owner.name)];

    if (typeof apiVersion === "string" && typeof kind === "string" && typeof name === "string") {
      return { group: apiVersion.split("/")[0], kind, name };
    }
  }
  return undefined;
}

function isKubeadm(owner: Controller | undefined): owner is Controller {
  return owner?.group === KUBEADM_GROUP && owner.kind === KUBEADM_CONTROL_PLANE_RULE.kind;
}

// The Machines that an owner controls, by name.
function controlledBy(owner: Controller, machines: readonly MachineObject[]): MachineObject[] {
  return machines
    .filter((machine) => {
      const other = controllerOf(machine);

      return other?.group === owner.group && other.kind === owner.kind && other.name === owner.name;
    })
    .sort((one, other) => (one.metadata.name < other.metadata.name ? -1 : 1));
}

// A condition of an object, undefined for one that is not there, or whose list cannot be read.
function writtenCondition(object: KubeObjectData, type: string): WeightedCondition | undefined {
  const conditions = weighConditions(fieldOf(readFields(object.status), "conditions"), undefined, {
    kind: object.kind,
    gates: new Map(),
    upgradeSettled: false,
  });

  return conditions === undefined || conditions === UNREADABLE ? undefined : conditionOf(conditions, type);
}

function hasNode(machine: MachineObject): boolean {
  const name = readText(fieldOf(readFields(fieldOf(readFields(machine.status), "nodeRef")), "name"));

  return typeof name === "string" && name !== "";
}

function isGoing(object: KubeObjectData): boolean {
  return deletionOf(object) === true;
}

type Judged = "healthy" | "not-known" | "not-healthy";

// What some of its conditions say of a member that stays. One still joining, with no Node, is not known: its conditions
// are of a member that is not there yet (SPEC-0021, "Proven").
function judged(machine: MachineObject, types: readonly string[], needsNode: boolean): Judged {
  const statuses = types.map((type) => writtenCondition(machine, type)?.status);

  if (statuses.every((status) => status === "True") && (hasNode(machine) || !needsNode)) return "healthy";
  return hasNode(machine) && statuses.includes("False") ? "not-healthy" : "not-known";
}

function namesOf(
  machines: readonly MachineObject[],
  states: readonly Judged[],
  ...wanted: readonly Judged[]
): string[] {
  return machines.filter((_, at) => wanted.includes(states[at])).map((machine) => machine.metadata.name);
}

// F8: one Machine that stays has all of its Pods healthy, that of etcd too when the control plane manages it.
function componentsLacking(others: readonly MachineObject[], etcdManaged: boolean): MemberShortage | undefined {
  const types = etcdManaged ? [...COMPONENT_PODS, ETCD_POD] : COMPONENT_PODS;
  const states = others.map((machine) => judged(machine, types, false));

  if (states.includes("healthy")) return undefined;

  const notKnown = namesOf(others, states, "not-known");

  return {
    answer: "components",
    proven: notKnown.length === 0,
    notHealthy: namesOf(others, states, "not-known", "not-healthy"),
    notKnown,
  };
}

// F9: the members that stay keep the quorum of etcd, and none of them is still joining.
function etcdLacking(others: readonly MachineObject[]): MemberShortage | undefined {
  const states = others.map((machine) => judged(machine, [ETCD_MEMBER], true));
  const healthy = states.filter((state) => state === "healthy").length;
  const needed = Math.floor(others.length / 2) + 1;

  if (healthy >= needed && others.every(hasNode)) return undefined;

  const notKnown = namesOf(others, states, "not-known");

  return {
    answer: "etcd",
    proven: healthy + notKnown.length < needed,
    healthy,
    members: others.length,
    needed,
    notHealthy: namesOf(others, states, "not-known", "not-healthy"),
    notKnown,
  };
}

// What the members that stay lack without a Machine, in the order in which the control plane asks.
function shortagesOf(
  machine: MachineObject,
  controlPlane: KubeObjectData | "none",
  owned: readonly MachineObject[],
  others: readonly MachineObject[],
): MemberShortage[] {
  const managed = controlPlane === "none" ? membersTellEtcd(owned) : managesEtcd(controlPlane, owned);

  return [
    componentsLacking(others, managed),
    // Not asked of a Machine that has no member that can be told (F9).
    managed && hasNode(machine) ? etcdLacking(others) : undefined,
  ].filter((shortage) => shortage !== undefined);
}

type ReadInput = { readonly [K in keyof MemberInput]: Exclude<MemberInput[K], undefined> };

// The first two rows of "What the control plane loses": nothing is lost, or it cannot be told; else the input, whole.
function readInputOf(
  input: MemberInput,
): Extract<MemberRemoval, { readonly answer: "free" | "not-known" }> | (ReadInput & { readonly answer?: never }) {
  const { cluster, controlPlane, machines } = input;
  const initialized = cluster && writtenCondition(cluster, "ControlPlaneInitialized");

  // Of a control plane that is going, or that was never initialized, nothing is kept (F2, F11). Neither needs the rest.
  if (
    (cluster !== undefined && isGoing(cluster)) ||
    (controlPlane !== undefined && controlPlane !== "none" && isGoing(controlPlane)) ||
    initialized?.status === "False" ||
    (initialized?.status === "Unknown" && initialized.reason === "ControlPlaneDoesNotExist")
  ) {
    return { answer: "free" };
  }
  if (cluster === undefined || controlPlane === undefined || machines === undefined) {
    return { answer: "not-known", why: "not-read" };
  }
  if (initialized?.status !== "True") return { answer: "not-known", why: "not-told" };
  return { cluster, controlPlane, machines };
}

// The Machines but one, which its name tells: they are of one namespace.
function without(machine: MachineObject, machines: readonly MachineObject[]): MachineObject[] {
  return machines.filter((each) => each.metadata.name !== machine.metadata.name);
}

// Of the Machines that are going, the one that began first, then the first by name, in whose order they come.
function firstGoing(machines: readonly MachineObject[]): MachineObject | undefined {
  const began = (machine: MachineObject) => machine.metadata.deletionTimestamp ?? "";

  return machines.filter(isGoing).reduce<MachineObject | undefined>(
    // The times of Kubernetes have one form, in UTC, so their text has their order.
    (first, each) => (first === undefined || began(each) < began(first) ? each : first),
    undefined,
  );
}

/** What the control plane loses with one of its Machines: the first answer that holds (SPEC-0021, P5). */
export function memberRemovalOf(machine: MachineObject, input: MemberInput): MemberRemoval {
  const read = readInputOf(input);

  if (read.answer !== undefined) return read;
  // Whoever owns them: the last one takes the workload cluster with it (F11).
  if (without(machine, read.machines).every(isGoing)) return { answer: "last" };

  const owner = controllerOf(machine);

  if (!isKubeadm(owner)) return { answer: "free" };

  const owned = controlledBy(owner, read.machines);
  const others = without(machine, owned);
  const going = firstGoing(others);

  if (going !== undefined) return { answer: "another-going", name: going.metadata.name };
  // The control plane lets the last one of its own go with no check, whatever Machine of another owner stays (F11).
  if (others.length === 0) return { answer: "last" };

  const shortages = shortagesOf(machine, read.controlPlane, owned, others);
  // What the conditions prove is refused (P5), so it comes before what they leave open.
  const proven = shortages.find((shortage) => shortage.proven);

  if (proven !== undefined) return proven;
  if (shortages.length === 0) return { answer: "free" };

  // Either answer can hold the deletion, so the warning names every member that one of them rests on.
  const notKnown = new Set(shortages.flatMap((shortage) => shortage.notKnown));

  return {
    ...shortages[0],
    notKnown: others.map(({ metadata }) => metadata.name).filter((name) => notKnown.has(name)),
  };
}

/**
 * The other Machines of a KubeadmControlPlane that keep it from making a new one in the place of a Machine that somebody
 * deleted, by name: each that has no Node, or with a Pod, or a member of etcd where it manages that, which is not
 * healthy or not known to be (SPEC-0021, F12). `owned` are all that it controls. For one that it remediated it asks for
 * less, so none of this holds there.
 */
export function notReadyForAnother(
  machine: MachineObject,
  controlPlane: KubeObjectData,
  owned: readonly MachineObject[],
): readonly string[] {
  const types = managesEtcd(controlPlane, owned) ? [...COMPONENT_PODS, ETCD_POD, ETCD_MEMBER] : COMPONENT_PODS;

  return without(machine, owned)
    .filter((other) => judged(other, types, true) !== "healthy")
    .map((other) => other.metadata.name)
    .sort();
}

function preTerminateHooksOf(machine: MachineObject): string[] {
  const annotations = readFields(fieldOf(readFields(machine.metadata), "annotations"));

  if (annotations === undefined || annotations === UNREADABLE) return [];
  return Object.keys(annotations).filter((key) => key.startsWith(PRE_TERMINATE_HOOK));
}

// Whether a deletion waits at the hook of its control plane alone: that of another is for whoever put it to take off.
function waitsForControlPlane(machine: MachineObject): boolean {
  const deleting = writtenCondition(machine, "Deleting");

  if (deleting?.status !== "True" || deleting.reason !== "WaitingForPreTerminateHook") return false;

  const hooks = preTerminateHooksOf(machine);

  return hooks.length === 1 && hooks[0] === KCP_CLEANUP_HOOK;
}

// Whether the control plane is at another of its Machines that are going: it waits for one whose hook is off to leave,
// then takes the one that began first (F8).
function isAtAnother(machine: MachineObject, owned: readonly MachineObject[]): boolean {
  return (
    without(machine, owned).some((each) => isGoing(each) && !preTerminateHooksOf(each).includes(KCP_CLEANUP_HOOK)) ||
    firstGoing(owned)?.metadata.name !== machine.metadata.name
  );
}

/**
 * Why the control plane holds the deletion of one of its Machines at its own hook, when it does (SPEC-0021, P7). It
 * counts every other Machine of its own, those that are going too, and one of which it does not know holds as well. Of
 * a Machine that waits for its turn behind another that is going, nothing is said.
 */
export function heldByControlPlane(machine: MachineObject, input: MemberInput): MemberShortage | undefined {
  const owner = controllerOf(machine);

  if (!isKubeadm(owner) || !waitsForControlPlane(machine)) return undefined;

  const read = readInputOf(input);

  if (read.answer !== undefined) return undefined;

  const owned = controlledBy(owner, read.machines);
  const others = without(machine, owned);

  if (others.length === 0 || isAtAnother(machine, owned)) return undefined;
  return shortagesOf(machine, read.controlPlane, owned, others)[0];
}

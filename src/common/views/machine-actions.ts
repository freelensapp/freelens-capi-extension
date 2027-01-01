/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The actions on a Machine as a whole (SPEC-0021): whether each is offered or why it is off, what it writes and what its
// confirmation says, as pure functions of the reads of the view, computed again at each render of an open confirmation
// (P4). `machine-toolbar.tsx` draws what they give. Of the status, only what the status model returns is read.

import {
  KCP_CLEANUP_HOOK,
  managesEtcd,
  memberRemovalOf,
  notReadyForAnother,
  PRE_DRAIN_HOOK,
  PRE_TERMINATE_HOOK,
} from "../status/index";
import { holdLineOf, isDoing, newMachineHoldOf, versionHoldOf } from "./action-facts";
import { conditionOf } from "./cluster-cells";
import {
  controlledMachinesOf,
  controlledSetsOf,
  controlPlaneRowOf,
  inputStateOf,
  machineDeploymentRowOf,
  machineRowOf,
  machineSetOwnerOf,
  machineSetRowOf,
} from "./context";
import { roleOf } from "./machine-cells";
import { nodeCauseOf, nodeWaitOf } from "./machine-details";
import { memberInputOf, namesInWords } from "./member-removal";
import {
  annotationOf,
  compareText,
  countOf,
  fieldsOf,
  metadataOf,
  nameOf,
  namespaceOf,
  ownersOf,
  textOf,
} from "./objects";
import { lookup } from "./reference-sections";
import { contractReferenceOf, isKubeadmControlPlane } from "./references";
import { strategyOf } from "./restarting";
import { isCurrent } from "./revisions";
import { MACHINE_ACTION_WORDS, MACHINE_WORDS } from "./words";

import type {
  KubeObjectData,
  MachineDeploymentObject,
  MachineObject,
  MachineSetObject,
  MemberRemoval,
} from "../status/index";
import type { NewMachineHold, ReadControlPlane } from "./action-facts";
import type { ContextIndex, KindObjects, MachineRow, StatusMemo } from "./context";
import type { DurationText } from "./health-check-forms";
import type { NodeCause } from "./machine-details";
import type { Owner } from "./objects";
import type { ContractReference } from "./references";
import type { DeleteRequest, WriteTarget } from "./write-requests";

/** The Machine of an action: the `ActionObject` of its confirmation, which the type check compares. */
export interface ActedMachine {
  readonly kind: "Machine";
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
  readonly uid: string;
}

/**
 * An action that is offered, or off with why. `gone` and `deleting` are what the open confirmation says of itself;
 * `unread` is of a Machine that could not be read again, whatever is asked of it.
 */
export type MachineOffer =
  | { readonly state: "offered" }
  | {
      readonly state: "off";
      readonly why: string;
      readonly gone?: true;
      readonly deleting?: true;
      readonly unread?: true;
    };

/** What becomes of its Node: the first of the six cases of "Delete, what happens then" that holds. */
export type NodeFate =
  | { readonly state: "no-node" }
  | { readonly state: "owner-going"; readonly kind: string }
  | { readonly state: "no-other-member" }
  | { readonly state: "not-known"; readonly what: string; readonly pending: boolean }
  | { readonly state: "excluded" }
  /** `limitSeconds` undefined: no limit of time. */
  | { readonly state: "drained"; readonly limitSeconds: number | undefined };

/** Whether a new Machine takes its place, and who makes it (F5 to F7). */
export type Successor =
  /** `rolling`: an older one, which makes none where the rollout takes one off its number first. */
  | { readonly state: "machine-set"; readonly rolling?: true }
  /** Its MachineSet makes none, and the current one of the MachineDeployment does. */
  | { readonly state: "machine-deployment" }
  /** `first`: with this one it loses its only Machine, and it makes the first of a control plane with no check. */
  | { readonly state: "kubeadm-control-plane"; readonly first?: boolean }
  /** Of its owner, or of the MachineDeployment that would make it. */
  | { readonly state: "surplus"; readonly kind: string }
  /** Its older MachineSet makes none, since the rollout takes one off the number that it asks for. */
  | { readonly state: "rollout" }
  /** A KubeadmControlPlane past its number while it replaces its Machines. */
  | { readonly state: "replacing" }
  | { readonly state: "other-control-plane"; readonly kind: string }
  | { readonly state: "machine-pool"; readonly replicas: number | undefined }
  | { readonly state: "none"; readonly because: "owner-going" | "no-owner" }
  | { readonly state: "not-known"; readonly kind: string };

/** What the words of every action that ends in a deletion rest on: that of Delete, and of a forced remediation. */
export interface MachineFacts {
  readonly node: NodeFate;
  /** The wait for the volumes of its Node, after the drain or in its place; undefined where there is none. */
  readonly volumes: { readonly limitSeconds: number | undefined } | undefined;
  readonly successor: Successor;
  /** The KubeadmControlPlane that owns it removes its member of etcd. */
  readonly etcdMember: boolean;
  /** The mark of the model "Workload cluster unreachable". */
  readonly unreachable: boolean;
  /** Its deletion needs an answer of that cluster for as long as it takes, whatever limits its waits have. */
  readonly needsCluster: boolean;
  /** The hooks that its deletion waits for but that of its control plane, each key as written. */
  readonly hooks: readonly string[];
  /**
   * The Machine, or its Cluster, is paused; else its KubeadmControlPlane alone, or its MachineSet alone; else, where the
   * new one comes from its MachineDeployment, that one, or the rollouts of it alone, or its current MachineSet alone.
   */
  readonly paused:
    | "machine"
    | "control-plane"
    | "machine-set"
    | "machine-deployment"
    | "rollouts"
    | "current-machine-set"
    | undefined;
  /**
   * Whose Machines that are going hold the new one back, as what makes it counts them: those of its MachineSet, or those
   * of the current one of its MachineDeployment.
   */
  readonly othersGoing: "MachineSet" | "MachineDeployment" | undefined;
  /** The new one comes from its MachineDeployment, whose rollout waits until the new Machines are available. */
  readonly rolloutWaits: boolean;
  /** What holds back a new Machine of its MachineSet or of its KubeadmControlPlane, and a remediation by either. */
  readonly controlPlane: NewMachineHold | undefined;
  /** The others of its KubeadmControlPlane for which a new one waits: not healthy, or not known to be. */
  readonly othersNotHealthy: readonly string[];
  /** Of a control plane Machine alone. */
  readonly removal: MemberRemoval | "pending" | undefined;
}

export interface MachineActions {
  readonly object: ActedMachine;
  /** The version is that of the object as it was read. */
  readonly target: WriteTarget;
  readonly facts: MachineFacts;
  readonly deletion: MachineOffer;
}

/** What a deletion gives the confirmation: the members of `ActionPlan` that it fills, which the type check compares. */
export interface DeletionPlan {
  readonly problem?: string;
  readonly gone?: string;
  readonly deleting?: boolean;
  readonly writes: readonly DeleteRequest[];
  readonly then: readonly string[];
  readonly othersTitle: string;
  readonly others: readonly string[];
  readonly notUndone: readonly string[];
  readonly typedName: string;
  readonly confirm: string;
  readonly accepted: string;
  readonly acceptedLate: string;
}

/** What the view holds of the Machine of a drawer now. */
export type FoundMachine =
  | { readonly state: "found"; readonly machine: MachineObject }
  /** Its namespace, which was read, does not hold it. */
  | { readonly state: "gone" }
  /** Its namespace is still loading, not read or held back. */
  | { readonly state: "not-read" };

/** The Machine of a name in the reads of a view. */
export function machineIn(index: ContextIndex, namespace: string, name: string): FoundMachine {
  const { reads, machines } = index.objects;
  const state = inputStateOf(reads, machines.key, namespace);
  // A refresh that failed leaves in the store what it held: a Machine there is as it was last read (SPEC-0004, P25).
  const machine =
    state === "given" || state === "held"
      ? machines.items.find((item) => namespaceOf(item) === namespace && nameOf(item) === name)
      : undefined;

  if (machine !== undefined) return { state: "found", machine };
  return { state: state === "given" ? "gone" : "not-read" };
}

// On an old MachineSet under OnDelete, which makes no Machine (SPEC-0021, F5).
const MAKES_NONE = "cluster.x-k8s.io/disable-machine-create";

function makesNone(set: MachineSetObject): boolean {
  return annotationOf(set, MAKES_NONE) === "true";
}

const CORE = "cluster.x-k8s.io";

/** The actions on a Machine, from the reads of the view as they are now (P4, P5). */
export function machineActionsOf(
  index: ContextIndex,
  machine: MachineObject,
  now: number,
  memo: StatusMemo,
): MachineActions {
  const metadata = metadataOf(machine);
  const object: ActedMachine = {
    kind: "Machine",
    namespace: namespaceOf(machine) ?? "",
    name: nameOf(machine) ?? "",
    cluster: textOf(fieldsOf(machine.spec)?.clusterName),
    uid: textOf(metadata?.uid) ?? "",
  };
  const facts = factsOf(index, machine, now, memo);

  return {
    object,
    target: {
      group: CORE,
      version: machine.apiVersion.slice(machine.apiVersion.indexOf("/") + 1),
      resource: "machines",
      kind: "Machine",
      namespace: object.namespace,
      name: object.name,
      uid: object.uid,
    },
    facts,
    deletion: isDeleting(machine)
      ? { state: "off", why: MACHINE_ACTION_WORDS.deleting, deleting: true }
      : deletionOfferOf(facts),
  };
}

function isDeleting(object: KubeObjectData): boolean {
  return Boolean(textOf(metadataOf(object)?.deletionTimestamp));
}

// "When an action is off", Delete, but for its first line. A worker has no `removal`, and waits for nothing.
function deletionOfferOf(facts: MachineFacts): MachineOffer {
  const words = MACHINE_ACTION_WORDS;
  const { removal } = facts;
  const off = (why: string): MachineOffer => ({ state: "off", why });
  const halfway = (why: string) => off(words.halfway(why, isDrained(facts)));

  if (removal === undefined) return { state: "offered" };
  if (removal === "pending") return off(words.loading);
  switch (removal.answer) {
    case "free":
      return { state: "offered" };
    case "not-known":
      return off(removal.why === "not-read" ? words.leftNotRead : words.leftNotTold);
    case "last":
      return off(words.last);
    case "another-going":
      return off(words.anotherGoing(removal.name));
    case "components":
      return removal.proven ? halfway(words.noOtherHealthy(namesInWords(removal.notHealthy))) : { state: "offered" };
    case "etcd":
      return removal.proven
        ? halfway(
            words.etcdWouldLack(removal.healthy, removal.members, removal.needed, namesInWords(removal.notHealthy)),
          )
        : { state: "offered" };
  }
}

function factsOf(index: ContextIndex, machine: MachineObject, now: number, memo: StatusMemo): MachineFacts {
  const row = machineRowOf(index, machine, now, memo);
  const owner = ownersOf(machine).find(({ controller }) => controller);
  const kubeadm = owner !== undefined && isKubeadmControlPlane(owner.group, owner.kind);
  // The one that owns the Machine, or that its Cluster names.
  const reference = kubeadm ? { apiGroup: owner.group, kind: owner.kind, name: owner.name } : namedControlPlaneOf(row);
  const plane = reference && readControlPlaneOf(index, reference, namespaceOf(machine) ?? "", now, memo);
  const replacing = kubeadm && (isDoing(plane?.status, "Rolling out") || isDoing(plane?.status, "Upgrading"));
  const makers = makersOf(index, row, owner, plane, now, memo);
  const input = roleOf(machine) === MACHINE_WORDS.controlPlane ? memberInputOf(index, machine) : undefined;
  const nodeCause = nodeCauseOf(index, row, true);
  const node = nodeFateOf(row, nodeCause);

  return {
    node,
    volumes: volumesOf(machine, node),
    ...successorOf(index, machine, owner, replacing, makers),
    unreachable: row.status.freshness.some(({ cause }) => cause === "Workload cluster unreachable"),
    needsCluster: needsClusterOf(machine, node, kubeadm),
    hooks: Object.keys(fieldsOf(metadataOf(machine)?.annotations) ?? {})
      .filter(
        (key) =>
          (key.startsWith(PRE_DRAIN_HOOK) && isDrainTried(machine, nodeCause)) || key.startsWith(PRE_TERMINATE_HOOK),
      )
      // The control plane takes off its own by itself (F8).
      .filter((key) => !(kubeadm && key === KCP_CLEANUP_HOOK))
      .sort(compareText),
    ...heldBackOf(index, row, owner, plane, makers, now, memo),
    removal: input === undefined || input === "pending" ? input : memberRemovalOf(machine, input),
  };
}

const UNREAD_INPUT = {
  cluster: "its Cluster",
  "control-plane": "its control plane",
  machines: "the list of its Machines",
} as const;

function hasNode(machine: MachineObject): boolean {
  return Boolean(textOf(fieldsOf(fieldsOf(machine.status)?.nodeRef)?.name));
}

// "Delete, what happens then", its first six lines, in their order.
function nodeFateOf(row: MachineRow, cause: NodeCause): NodeFate {
  const { machine } = row;

  if (!hasNode(machine)) return { state: "no-node" };
  if (cause.state === "unknown") {
    return { state: "not-known", what: UNREAD_INPUT[cause.what], pending: cause.pending };
  }
  if (cause.state === "denied") {
    switch (cause.cause) {
      case "no-node":
        return { state: "no-node" };
      case "cluster-deleting":
        return { state: "owner-going", kind: "Cluster" };
      case "control-plane-deleting":
        return { state: "owner-going", kind: namedControlPlaneOf(row)?.kind ?? "control plane" };
      case "no-control-plane-machine":
        return { state: "no-other-member" };
    }
  }

  const { excludedBy, limitSeconds } = nodeWaitOf(machine, "drain");

  return excludedBy === undefined ? { state: "drained", limitSeconds } : { state: "excluded" };
}

// Whether its deletion comes to its end only with an answer of the workload cluster, however long that takes. Its
// KubeadmControlPlane takes off its own hook after it has reached that cluster
// (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:486, 497, 1068, 1089), unless
// it is being deleted itself; and the Node is deleted with no limit of time where that is 0
// (core/reconcilers/machine/machine_controller.go:672). The webhook writes 10 seconds in one that is not set.
function needsClusterOf(machine: MachineObject, { state }: NodeFate, kubeadm: boolean): boolean {
  const limits = fieldsOf(fieldsOf(machine.spec)?.deletion);

  if (kubeadm && state !== "owner-going" && annotationOf(machine, KCP_CLEANUP_HOOK) !== undefined) return true;
  return (state === "drained" || state === "excluded") && countOf(limits?.nodeDeletionTimeoutSeconds) === 0;
}

// The wait for the volumes follows the drain, or takes its place where the Machine is excluded from it (F3).
function volumesOf(machine: MachineObject, { state }: NodeFate): MachineFacts["volumes"] {
  const { excludedBy, limitSeconds } = nodeWaitOf(machine, "volumes");

  return (state === "drained" || state === "excluded") && excludedBy === undefined ? { limitSeconds } : undefined;
}

// Whether the controller can come to the drain, and to the hooks before it: never where it leaves the Node as it is.
// By a providerID it looks once more for the Node of a Machine that names none (machine_controller.go:774-804).
function isDrainTried(machine: MachineObject, cause: NodeCause): boolean {
  if (cause.state !== "denied") return true;
  return cause.cause === "no-node" && Boolean(textOf(fieldsOf(machine.spec)?.providerID));
}

function namedControlPlaneOf({ cluster }: Pick<MachineRow, "cluster">): ContractReference | undefined {
  return typeof cluster === "object" ? contractReferenceOf(fieldsOf(cluster.object.spec)?.controlPlaneRef) : undefined;
}

// The object of a kind of the core that a Machine names, once its namespace is read.
export function coreObject<T extends KubeObjectData>(
  index: ContextIndex,
  { key, items }: KindObjects<T>,
  namespace: string,
  name: string,
): T | undefined {
  return inputStateOf(index.objects.reads, key, namespace) === "given"
    ? items.find((item) => namespaceOf(item) === namespace && nameOf(item) === name)
    : undefined;
}

// Who makes a new Machine, from the reference with `controller` alone (F5 to F7), and whether etcd loses a member.
// `replacing`: its KubeadmControlPlane is Rolling out or Upgrading.
function successorOf(
  index: ContextIndex,
  machine: MachineObject,
  owner: Owner | undefined,
  replacing: boolean,
  makers: Makers,
): Pick<MachineFacts, "successor" | "etcdMember"> {
  const none = (successor: Successor) => ({ successor, etcdMember: false });

  if (owner === undefined) return none({ state: "none", because: "no-owner" });

  const { group, kind, name } = owner;
  const namespace = namespaceOf(machine) ?? "";
  const { reads, controlPlanes, machinePools } = index.objects;

  if (group === CORE && kind === "MachineSet") {
    const state = makers.leavesIt ? "machine-deployment" : "machine-set";
    const successor = replacedBy(index, makers.set, owner, namespace, state);

    if (successor.state === "machine-deployment" && hasAll(index, makers, namespace)) {
      return none({ state: "surplus", kind: "MachineDeployment" });
    }
    if (successor.state !== "machine-set" || !makers.rolls) return none(successor);
    return none(makers.losesIt ? { state: "rollout" } : { ...successor, rolling: true });
  }
  if (group === CORE && kind === "MachinePool") {
    const pool = coreObject(index, machinePools, namespace, name);

    if (pool !== undefined && isDeleting(pool)) return none({ state: "none", because: "owner-going" });
    return none({ state: "machine-pool", replicas: countOf(fieldsOf(pool?.spec)?.replicas) });
  }

  const found = lookup(reads, controlPlanes, { apiGroup: group, kind, name }, namespace);
  const object = found.state === "found" ? found.object : undefined;

  if (!isKubeadmControlPlane(group, kind)) {
    return none(
      object !== undefined && isDeleting(object)
        ? { state: "none", because: "owner-going" }
        : { state: "other-control-plane", kind },
    );
  }

  const machines = object === undefined ? [] : controlledMachinesOf(index, object, group, namespace);
  const hasOthers = typeof machines !== "string" && machines.some((each) => nameOf(each) !== nameOf(machine));
  const successor = replacedBy(index, object, owner, namespace, "kubeadm-control-plane");

  return {
    // Past its number it still makes one, once the deletion leaves it with no more than that number and one of them is
    // not up to date (kcp/update.go:131-179).
    successor:
      replacing && successor.state === "surplus"
        ? { state: "replacing" }
        : successor.state === "kubeadm-control-plane"
          ? { ...successor, first: !hasOthers }
          : successor,
    // One that is deleting removes no member (F2), nor is one removed for a Machine with no Node or for the only one.
    etcdMember:
      object !== undefined &&
      !isDeleting(object) &&
      hasNode(machine) &&
      typeof machines !== "string" &&
      hasOthers &&
      managesEtcd(object, machines),
  };
}

// How many Machines stay. For one too many a MachineSet takes those that are going already before any other
// (core/reconcilers/machineset/machineset_deletion_order.go:48-57).
function standing(machines: readonly MachineObject[]): number {
  return machines.filter((machine) => !isDeleting(machine)).length;
}

// What an owner that keeps a number of Machines does: a new one, where those that stay are no more than it wants (F5).
function replacedBy(
  index: ContextIndex,
  object: KubeObjectData | undefined,
  { group, kind }: Owner,
  namespace: string,
  state: "machine-set" | "machine-deployment" | "kubeadm-control-plane",
): Successor {
  if (object === undefined) return { state: "not-known", kind };
  if (isDeleting(object)) return { state: "none", because: "owner-going" };

  const machines = controlledMachinesOf(index, object, group, namespace);
  const wanted = countOf(fieldsOf(object.spec)?.replicas);

  if (typeof machines === "string" || wanted === undefined) return { state: "not-known", kind };
  return standing(machines) > wanted ? { state: "surplus", kind } : { state };
}

function machinesOf(index: ContextIndex, set: MachineSetObject, namespace: string): readonly MachineObject[] {
  const machines = controlledMachinesOf(index, set, CORE, namespace);

  return typeof machines === "string" ? [] : machines;
}

// How many Machines a MachineSet has past the number that it wants, those that are going counted, as it counts them
// itself: it makes a new one only once it has fewer (core/reconcilers/machineset/machineset_controller.go:622, 778).
// Undefined while it is not known.
function excessOf(index: ContextIndex, set: MachineSetObject | undefined, namespace: string): number | undefined {
  const machines = set === undefined ? "not-served" : controlledMachinesOf(index, set, CORE, namespace);
  const wanted = countOf(fieldsOf(set?.spec)?.replicas);

  return typeof machines === "string" || wanted === undefined ? undefined : machines.length - wanted;
}

// The control plane that a reference names, with its status, while it is read; undefined otherwise.
export function readControlPlaneOf(
  index: ContextIndex,
  reference: ContractReference,
  namespace: string,
  now: number,
  memo: StatusMemo,
): ReadControlPlane | undefined {
  const { apiGroup: group, kind } = reference;
  const found = lookup(index.objects.reads, index.objects.controlPlanes, reference, namespace);

  return found.state === "found"
    ? controlPlaneRowOf(index, { id: `${group}/${kind}`, group, kind, object: found.object }, now, memo)
    : undefined;
}

/** Who makes the new one of a Machine of a MachineSet (F5); each is undefined while it is not known. */
interface Makers {
  /** The MachineSet that controls it. */
  readonly set: MachineSetObject | undefined;
  /** That it makes none, and leaves it to the current one of its MachineDeployment. */
  readonly leavesIt: boolean;
  /** That it makes it, as an older one whose number the rollout of its MachineDeployment goes on taking away. */
  readonly rolls?: boolean;
  /** That the rollout takes one off its number before that, as far as what was read tells. */
  readonly losesIt?: boolean;
  /** The one of the two that makes it, whose version the checks compare. */
  readonly maker: MachineSetObject | undefined;
  /** Of one that leaves it, alone. */
  readonly deployment?: MachineDeploymentObject;
}

// A MachineSet leaves it where it makes none, by its annotation, and where it is an older one whose version the checks
// refuse beside that of the control plane: its version never changes, and its MachineDeployment takes the number off it
// (core/reconcilers/machineset/machineset_preflight.go:48-279;
// core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:263).
function makersOf(
  index: ContextIndex,
  row: MachineRow,
  owner: Owner | undefined,
  plane: ReadControlPlane | undefined,
  now: number,
  memo: StatusMemo,
): Makers {
  const namespace = namespaceOf(row.machine) ?? "";
  const cluster = typeof row.cluster === "object" ? row.cluster.object : undefined;
  const set =
    owner?.group === CORE && owner.kind === "MachineSet"
      ? coreObject(index, index.objects.machineSets, namespace, owner.name)
      : undefined;

  if (set === undefined) return { set, leavesIt: false, maker: undefined };

  const found = machineSetOwnerOf(index, set, namespace);
  const deployment = found.state === "given" ? found.object : undefined;
  const isOlder = deployment !== undefined && !isCurrent(set, deployment);
  const isRefused = isOlder && versionHoldOf(cluster, plane, set) !== undefined;
  const sets = deployment === undefined ? "not-served" : controlledSetsOf(index, deployment, namespace).machineSets;
  const machineSets = typeof sets === "string" ? undefined : sets;

  const current = deployment && machineSets?.find((each) => isCurrent(each, deployment));

  if (!makesNone(set) && !isRefused) {
    const pause = deploymentPauseOf(index, deployment, now, memo);
    const losesIt =
      isOlder &&
      machineSets !== undefined &&
      pause === undefined &&
      losesItsNumber(row, set, deployment, machineSets, {
        staying: standing(machinesOf(index, set, namespace)),
        isHeld: newMachineHoldOf(cluster, plane, set) !== undefined,
        isPaused: (each) => isDoing(machineSetRowOf(index, each, now, memo).status, "Paused"),
      });
    // With its rollouts paused the MachineDeployment still takes the last step, once the new ones are all available
    // (core/reconcilers/machinedeployment/machinedeployment_sync.go:137-146).
    const rolls =
      isOlder &&
      strategyOf(deployment, "MachineDeployment").type !== "on-delete" &&
      (pause === undefined || (pause === "rollouts" && asksForAll({ maker: current, deployment })));

    return { set, leavesIt: false, rolls, losesIt, maker: set };
  }
  return { set, leavesIt: true, maker: current, deployment };
}

// Whether the rollout takes one off the number of an older MachineSet once this Machine is gone, before that makes a new
// one in its place: it can, where the MachineSets ask for more than it keeps and waits for
// (core/reconcilers/machinedeployment/machinedeployment_rollout_rollingupdate.go:216-397, 574-625).
function losesItsNumber(
  row: MachineRow,
  set: MachineSetObject,
  deployment: MachineDeploymentObject,
  machineSets: readonly MachineSetObject[],
  { staying, isHeld, isPaused }: { staying: number; isHeld: boolean; isPaused: (set: MachineSetObject) => boolean },
): boolean {
  const strategy = strategyOf(deployment, "MachineDeployment");
  const wanted = countOf(fieldsOf(deployment.spec)?.replicas);

  if (strategy.type === "on-delete" || wanted === undefined) return false;

  const isAvailable = conditionOf(row.conditions, "Available")?.status === "True";
  const askedOf = (each: MachineSetObject) => countOf(fieldsOf(each.spec)?.replicas) ?? 0;
  const hasOf = (each: MachineSetObject) => countOf(fieldsOf(each.status)?.replicas) ?? 0;
  // Without this one.
  const availableOf = (each: MachineSetObject) =>
    (countOf(fieldsOf(each.status)?.availableReplicas) ?? 0) - (each === set && isAvailable ? 1 : 0);
  const sumOf = (numberOf: (each: MachineSetObject) => number) =>
    machineSets.reduce((sum, each) => sum + numberOf(each), 0);

  const kept = wanted - strategy.unavailable;
  // The new ones that are not available yet.
  const notYet = sumOf((each) => (isCurrent(each, deployment) ? Math.max(askedOf(each) - availableOf(each), 0) : 0));
  // Those past the number of another one that is paused, which counts them until its pause ends.
  const counted = sumOf((each) => (each !== set && isPaused(each) ? Math.max(hasOf(each) - askedOf(each), 0) : 0));
  // Those that its MachineSet is to make already, in the place of others.
  const due = askedOf(set) - staying;

  if (sumOf(askedOf) - kept - notYet - counted - due <= 0) return false;
  // Its number has no Machine behind it then. One that is paused makes the new one before it tells that this is gone.
  if (isHeld) return true;
  if (isPaused(set)) return false;
  // It takes none off that could cost an available Machine that it keeps, but where no other step is left to it.
  return (
    availableOf(set) <= 0 || sumOf(availableOf) > kept || (notYet === 0 && sumOf(askedOf) >= wanted + strategy.surge)
  );
}

// Whether the current MachineSet asks for the whole number of the MachineDeployment already, as while the last of the
// older Machines are still there. It never asks for more (core/reconcilers/machinedeployment/mdutil/util.go:682-683).
function asksForAll({ maker, deployment }: Pick<Makers, "maker" | "deployment">): boolean {
  const asked = countOf(fieldsOf(maker?.spec)?.replicas);
  const wanted = countOf(fieldsOf(deployment?.spec)?.replicas);

  return asked !== undefined && wanted !== undefined && asked >= wanted;
}

// Whether it has them too, so that nothing takes the place of an older one. Until then it still makes its own, as while
// its checks wait for the upgrade of the control plane, or in the place of one that is going.
function hasAll(index: ContextIndex, makers: Makers, namespace: string): boolean {
  const { maker } = makers;
  const machines = maker === undefined ? [] : controlledMachinesOf(index, maker, CORE, namespace);

  return (
    asksForAll(makers) &&
    typeof machines !== "string" &&
    standing(machines) >= (countOf(fieldsOf(maker?.spec)?.replicas) ?? 0)
  );
}

// Whether the rollout of the MachineDeployment that is to make the new one waits until its new Machines are available:
// it counts each that is not before it takes a number off an older MachineSet, and the current one gets no more
// meanwhile (core/reconcilers/machinedeployment/machinedeployment_rollout_rollingupdate.go:254-264). One that has the
// whole number waits for no step of it, but for its own checks. Under OnDelete the number goes over at once
// (core/reconcilers/machinedeployment/machinedeployment_rollout_ondelete.go:105-120).
function isRolloutWaiting(makers: Makers): boolean {
  const { maker, deployment } = makers;

  if (maker === undefined || deployment === undefined || asksForAll(makers)) return false;
  if (strategyOf(deployment, "MachineDeployment").type === "on-delete") return false;

  const asked = countOf(fieldsOf(maker.spec)?.replicas) ?? 0;
  const available = countOf(fieldsOf(maker.status)?.availableReplicas) ?? 0;

  return asked > available;
}

// The pauses that hold a deletion, and what holds its successor back; `plane` is the control plane that owns the
// Machine, or that of its Cluster.
function heldBackOf(
  index: ContextIndex,
  row: MachineRow,
  owner: Owner | undefined,
  plane: ReadControlPlane | undefined,
  makers: Makers,
  now: number,
  memo: StatusMemo,
): Pick<MachineFacts, "paused" | "othersGoing" | "rolloutWaits" | "controlPlane" | "othersNotHealthy"> {
  const { machine } = row;
  const namespace = namespaceOf(machine) ?? "";
  const cluster = typeof row.cluster === "object" ? row.cluster.object : undefined;
  // The rule of a Machine takes the pause of its Cluster too, and so do those of its owners.
  const paused = isDoing(row.status, "Paused");
  const nothing = {
    othersGoing: undefined,
    rolloutWaits: false,
    controlPlane: undefined,
    othersNotHealthy: [],
  } as const;

  if (owner !== undefined && isKubeadmControlPlane(owner.group, owner.kind)) {
    const owned = plane === undefined ? [] : controlledMachinesOf(index, plane.object, owner.group, namespace);

    return {
      ...nothing,
      paused: paused ? "machine" : isDoing(plane?.status, "Paused") ? "control-plane" : undefined,
      controlPlane: newMachineHoldOf(cluster, plane, plane?.object),
      othersNotHealthy:
        plane === undefined || typeof owned === "string" ? [] : notReadyForAnother(machine, plane.object, owned),
    };
  }
  if (owner?.group !== CORE || owner.kind !== "MachineSet") {
    return { ...nothing, paused: paused ? "machine" : undefined };
  }

  const { set, maker, deployment } = makers;
  const isPaused = (each: MachineSetObject | undefined) =>
    each !== undefined && isDoing(machineSetRowOf(index, each, now, memo).status, "Paused");
  // The current one has the whole number already: no step of the rollout is left between it and what it lacks, and only
  // what holds itself does, its pause, its checks and its own Machines that are going.
  const isAlone = asksForAll(makers);
  const madeBy = () =>
    (isAlone ? undefined : deploymentPauseOf(index, deployment, now, memo)) ??
    (isPaused(maker) ? "current-machine-set" : undefined);

  return {
    ...nothing,
    // Its own comes first: while it is paused its number does not leave it, whoever makes the new one.
    paused: paused ? "machine" : !isAlone && isPaused(set) ? "machine-set" : madeBy(),
    othersGoing: isAlone
      ? (excessOf(index, maker, namespace) ?? -1) >= 0
        ? "MachineDeployment"
        : undefined
      : (excessOf(index, set, namespace) ?? 0) > 0
        ? "MachineSet"
        : undefined,
    rolloutWaits: isRolloutWaiting(makers),
    controlPlane: newMachineHoldOf(cluster, plane, maker),
  };
}

// The pause of the MachineDeployment that is to give the new one to its current MachineSet. Paused as a whole it does
// nothing; with its rollouts paused it leaves the number of an older MachineSet as it is, and the new one waits for the
// resume, but where the current one has the whole number already
// (core/reconcilers/machinedeployment/machinedeployment_controller.go:178, 331-341).
function deploymentPauseOf(
  index: ContextIndex,
  deployment: MachineDeploymentObject | undefined,
  now: number,
  memo: StatusMemo,
): "machine-deployment" | "rollouts" | undefined {
  if (deployment === undefined) return undefined;
  if (isDoing(machineDeploymentRowOf(index, deployment, now, memo).status, "Paused")) return "machine-deployment";
  return fieldsOf(deployment.spec)?.paused === true ? "rollouts" : undefined;
}

/** The actions on a Machine that the toolbar showed and that its view no longer holds, each off. */
export function actionsWithout(shown: MachineActions, state: "gone" | "not-read"): MachineActions {
  return {
    ...shown,
    deletion:
      state === "gone"
        ? { state: "off", why: MACHINE_ACTION_WORDS.gone, gone: true }
        : { state: "off", why: MACHINE_ACTION_WORDS.notReadAgain },
  };
}

function nodeLine(node: NodeFate): string {
  const words = MACHINE_ACTION_WORDS;

  switch (node.state) {
    case "no-node":
      return words.noNode;
    case "owner-going":
      return words.ownerGoing(node.kind);
    case "no-other-member":
      return words.noOtherMember;
    case "not-known":
      return node.pending ? words.nodeLoading(node.what) : words.nodeNotRead(node.what);
    case "excluded":
      return words.excluded;
    case "drained":
      return words.drained;
  }
}

function successorLine(successor: Successor): string {
  const words = MACHINE_ACTION_WORDS;

  switch (successor.state) {
    case "machine-set":
      return successor.rolling ? words.setMakesOneOrRolls : words.setMakesOne;
    case "machine-deployment":
      return words.deploymentMakesOne;
    case "kubeadm-control-plane":
      return words.controlPlaneMakesOne;
    case "surplus":
      return words.surplus(successor.kind);
    case "rollout":
      return words.rolloutTakesIt;
    case "replacing":
      return words.controlPlaneReplacing;
    case "other-control-plane":
      return words.ownerDecides(successor.kind);
    case "machine-pool":
      return successor.replicas === undefined
        ? words.poolDecides
        : `${words.poolDecides} ${words.poolStillAsks(successor.replicas)}`;
    case "none":
      return successor.because === "no-owner" ? words.noOwner : words.noNewOne;
    case "not-known":
      return words.ownerNotRead(successor.kind);
  }
}

/** "What happens then" of a deletion: what becomes of its Node, then what takes its place. */
export function deletionThenOf(facts: MachineFacts): readonly string[] {
  return [
    nodeLine(facts.node),
    ...(facts.etcdMember ? [MACHINE_ACTION_WORDS.etcdMemberRemoved] : []),
    successorLine(facts.successor),
  ];
}

// Whether its Pods are moved first: where they are not, no line says that they have been.
function isDrained({ node }: MachineFacts): boolean {
  return node.state === "drained";
}

function pausedLine(paused: NonNullable<MachineFacts["paused"]>, facts: MachineFacts): string {
  const words = MACHINE_ACTION_WORDS;

  switch (paused) {
    case "machine":
      return words.paused;
    case "control-plane":
      return words.controlPlanePaused(isDrained(facts));
    case "machine-set":
      return words.machineSetPaused;
    case "machine-deployment":
      return words.deploymentPaused;
    case "rollouts":
      return words.rolloutsPaused;
    case "current-machine-set":
      return words.currentSetPaused;
  }
}

// The kind of what makes the new one, where a check of it can hold that back.
function makerKindOf(successor: Successor): string | undefined {
  switch (successor.state) {
    case "machine-set":
      return "MachineSet";
    case "machine-deployment":
      return "MachineDeployment";
    case "kubeadm-control-plane":
      return successor.first ? undefined : "KubeadmControlPlane";
    // Each step of a rollout makes the same check.
    case "replacing":
      return "KubeadmControlPlane";
    default:
      return undefined;
  }
}

// The waits for its Node: for the Pods, for the volumes, and with either, or where the deletion needs its answer at the
// end, for a workload cluster that does not give one.
function nodeWaitLines(
  { node, volumes, unreachable, needsCluster }: MachineFacts,
  duration: DurationText,
): readonly string[] {
  const words = MACHINE_ACTION_WORDS;
  const drain = node.state === "drained" ? node : undefined;
  const waits = [drain, volumes].filter((wait) => wait !== undefined);
  const limitOf = (seconds: number) => duration(seconds * 1000);
  const lines: string[] = [];

  if (drain?.limitSeconds !== undefined) {
    const limit = limitOf(drain.limitSeconds);

    lines.push(volumes === undefined ? words.drainLimitAlone(limit) : words.drainLimit(limit));
  } else if (drain !== undefined) {
    lines.push(words.drainNoLimit);
  }
  // A drain with no limit leaves no Pod behind, and so no volume of one.
  if (volumes !== undefined && (drain === undefined || drain.limitSeconds !== undefined)) {
    lines.push(
      volumes.limitSeconds === undefined ? words.volumesNoLimit : words.volumesLimit(limitOf(volumes.limitSeconds)),
    );
  }
  if (unreachable && (needsCluster || waits.length > 0)) {
    const hasNoLimit = needsCluster || waits.some(({ limitSeconds }) => limitSeconds === undefined);

    lines.push(hasNoLimit ? words.unreachable : words.unreachableLimited);
  }
  return lines;
}

/** "What can hold it" of a deletion, each line only while its case holds. */
export function deletionHoldsOf(facts: MachineFacts, duration: DurationText): readonly string[] {
  const { successor, hooks, paused, othersGoing, rolloutWaits, controlPlane, othersNotHealthy, removal } = facts;
  // What holds a new one back is said only where one is made.
  const maker = makerKindOf(successor);
  const words = MACHINE_ACTION_WORDS;
  const lines = [...nodeWaitLines(facts, duration)];

  if (hooks.length > 0) lines.push(words.hooks(namesInWords(hooks)));
  if (paused === "machine" || paused === "control-plane" || (paused !== undefined && maker !== undefined)) {
    lines.push(pausedLine(paused, facts));
  }
  if (maker !== undefined) {
    if (othersGoing !== undefined) lines.push(words.othersGoing(othersGoing));
    if (rolloutWaits) lines.push(words.newNotAvailable);
    if (controlPlane !== undefined) lines.push(holdLineOf(words, controlPlane, maker));
    if (othersNotHealthy.length > 0) lines.push(words.othersNotHealthy(namesInWords(othersNotHealthy)));
  }
  if (typeof removal === "object" && (removal.answer === "etcd" || removal.answer === "components")) {
    // One that is proven turns the action off, and has its words there.
    if (!removal.proven) {
      lines.push(words.mayRefuse(namesInWords(removal.notKnown), removal.notKnown.length, isDrained(facts)));
    }
  }
  return lines;
}

/** What a deletion of the Machine of `opened`, whose uid the DELETE carries, writes and says (P3, P6). */
export function deletionPlanOf(actions: MachineActions, opened: WriteTarget, duration: DurationText): DeletionPlan {
  const words = MACHINE_ACTION_WORDS;
  const { facts, deletion, target } = actions;
  const plan = {
    // Always that of the click, so that a Machine made again under the name is never the one that goes (P3).
    writes: [{ verb: "delete", target: opened }],
    othersTitle: words.holdsTitle,
    typedName: opened.name,
    confirm: words.deleteLabel,
    accepted: words.accepted(opened.name),
    acceptedLate: words.acceptedLate(opened.name),
  } as const;
  const nothing = { then: [], others: [], notUndone: [] } as const;

  if (target.uid !== opened.uid) return { ...plan, ...nothing, gone: words.gone };
  if (deletion.state === "off") {
    if (deletion.gone) return { ...plan, ...nothing, gone: deletion.why };
    return { ...plan, ...nothing, problem: deletion.why, ...(deletion.deleting ? { deleting: true } : {}) };
  }
  return {
    ...plan,
    then: deletionThenOf(facts),
    others: deletionHoldsOf(facts, duration),
    notUndone: [words.notUndone],
  };
}

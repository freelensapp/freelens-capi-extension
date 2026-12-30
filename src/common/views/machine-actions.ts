/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The actions on a Machine as a whole (SPEC-0021): whether each is offered or why it is off, what it writes and what its
// confirmation says, as pure functions of the reads of the view, computed again at each render of an open confirmation
// (P4). `machine-toolbar.tsx` draws what they give. Of the status, only what the status model returns is read.

import { KCP_CLEANUP_HOOK, managesEtcd, memberRemovalOf, PRE_DRAIN_HOOK, PRE_TERMINATE_HOOK } from "../status/index";
import { controlledMachinesOf, controlPlaneRowOf, inputStateOf, machineRowOf, machineSetRowOf } from "./context";
import { roleOf } from "./machine-cells";
import { nodeCauseOf } from "./machine-details";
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
import { MACHINE_ACTION_WORDS, MACHINE_WORDS } from "./words";

import type { ActivityName, KubeObjectData, MachineObject, MemberRemoval, ObjectStatus } from "../status/index";
import type { ContextIndex, KindObjects, MachineRow, StatusMemo } from "./context";
import type { DurationText } from "./health-check-forms";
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
  | { readonly state: "machine-set" }
  /** Its MachineSet makes none, and the current one of the MachineDeployment does. */
  | { readonly state: "machine-deployment" }
  | { readonly state: "kubeadm-control-plane" }
  | { readonly state: "surplus"; readonly kind: string }
  /** A KubeadmControlPlane past its number while it replaces its Machines. */
  | { readonly state: "replacing" }
  | { readonly state: "other-control-plane"; readonly kind: string }
  | { readonly state: "machine-pool"; readonly replicas: number | undefined }
  | { readonly state: "none"; readonly because: "owner-going" | "no-owner" }
  | { readonly state: "not-known"; readonly kind: string };

/** What the words of every action that ends in a deletion rest on: that of Delete, and of a forced remediation. */
export interface MachineFacts {
  readonly node: NodeFate;
  readonly successor: Successor;
  /** The KubeadmControlPlane that owns it removes its member of etcd. */
  readonly etcdMember: boolean;
  /** The mark of the model "Workload cluster unreachable". */
  readonly unreachable: boolean;
  /** The hooks of a deletion on it but that of its control plane, each key as written. */
  readonly hooks: readonly string[];
  /** The Machine, or its Cluster, is paused; else its KubeadmControlPlane alone, or its MachineSet alone. */
  readonly paused: "machine" | "control-plane" | "machine-set" | undefined;
  /** The word of the control plane that holds a new worker of a MachineSet back. */
  readonly controlPlane: "provisioning" | "upgrading" | undefined;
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

// The annotation that excludes the drain, by its presence (SPEC-0008, fact 9).
const EXCLUDE_DRAIN = "machine.cluster.x-k8s.io/exclude-node-draining";

// On an old MachineSet under OnDelete, which makes no Machine (SPEC-0021, F5).
const MAKES_NONE = "cluster.x-k8s.io/disable-machine-create";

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
      : deletionOfferOf(facts.removal),
  };
}

function isDeleting(object: KubeObjectData): boolean {
  return Boolean(textOf(metadataOf(object)?.deletionTimestamp));
}

// "When an action is off", Delete, but for its first line. A worker has no `removal`, and waits for nothing.
function deletionOfferOf(removal: MachineFacts["removal"]): MachineOffer {
  const words = MACHINE_ACTION_WORDS;
  const off = (why: string): MachineOffer => ({ state: "off", why });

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
      return removal.proven
        ? off(words.halfway(words.noOtherHealthy(namesInWords(removal.notHealthy))))
        : { state: "offered" };
    case "etcd":
      return removal.proven
        ? off(
            words.halfway(
              words.etcdWouldLack(removal.healthy, removal.members, removal.needed, namesInWords(removal.notHealthy)),
            ),
          )
        : { state: "offered" };
  }
}

function factsOf(index: ContextIndex, machine: MachineObject, now: number, memo: StatusMemo): MachineFacts {
  const row = machineRowOf(index, machine, now, memo);
  const owner = ownersOf(machine).find(({ controller }) => controller);
  const kubeadm = owner !== undefined && isKubeadmControlPlane(owner.group, owner.kind);
  const plane = kubeadm
    ? controlPlaneStatusOf(
        index,
        { apiGroup: owner.group, kind: owner.kind, name: owner.name },
        namespaceOf(machine) ?? "",
        now,
        memo,
      )
    : undefined;
  const replacing = plane !== undefined && (isDoing(plane, "Rolling out") || isDoing(plane, "Upgrading"));
  const input = roleOf(machine) === MACHINE_WORDS.controlPlane ? memberInputOf(index, machine) : undefined;

  return {
    node: nodeFateOf(index, row),
    ...successorOf(index, machine, owner, replacing),
    unreachable: row.status.freshness.some(({ cause }) => cause === "Workload cluster unreachable"),
    hooks: Object.keys(fieldsOf(metadataOf(machine)?.annotations) ?? {})
      .filter((key) => key.startsWith(PRE_DRAIN_HOOK) || key.startsWith(PRE_TERMINATE_HOOK))
      // The control plane takes off its own by itself (F8).
      .filter((key) => !(kubeadm && key === KCP_CLEANUP_HOOK))
      .sort(compareText),
    ...heldBackOf(index, row, owner, now, memo),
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
function nodeFateOf(index: ContextIndex, row: MachineRow): NodeFate {
  const { machine } = row;

  if (!hasNode(machine)) return { state: "no-node" };

  const cause = nodeCauseOf(index, row, true);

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
  if (annotationOf(machine, EXCLUDE_DRAIN) !== undefined) return { state: "excluded" };

  const seconds = countOf(fieldsOf(fieldsOf(machine.spec)?.deletion)?.nodeDrainTimeoutSeconds);

  // Unset and 0 are no limit (F3).
  return { state: "drained", limitSeconds: seconds === 0 ? undefined : seconds };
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
): Pick<MachineFacts, "successor" | "etcdMember"> {
  const none = (successor: Successor) => ({ successor, etcdMember: false });

  if (owner === undefined) return none({ state: "none", because: "no-owner" });

  const { group, kind, name } = owner;
  const namespace = namespaceOf(machine) ?? "";
  const { reads, controlPlanes, machineSets, machinePools } = index.objects;

  if (group === CORE && kind === "MachineSet") {
    const set = coreObject(index, machineSets, namespace, name);

    return none(
      replacedBy(
        index,
        set,
        owner,
        namespace,
        set !== undefined && annotationOf(set, MAKES_NONE) === "true" ? "machine-deployment" : "machine-set",
      ),
    );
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
  const successor = replacedBy(index, object, owner, namespace, "kubeadm-control-plane");

  return {
    // Past its number it still makes one, once the deletion leaves it with no more than that number and one of them is
    // not up to date (kcp/update.go:131-179).
    successor: replacing && successor.state === "surplus" ? { state: "replacing" } : successor,
    // One that is deleting removes no member (F2), nor is one removed for a Machine with no Node or for the only one.
    etcdMember:
      object !== undefined &&
      !isDeleting(object) &&
      hasNode(machine) &&
      typeof machines !== "string" &&
      machines.some((each) => nameOf(each) !== nameOf(machine)) &&
      managesEtcd(object, machines),
  };
}

// What an owner that keeps a number of Machines does: a new one, once it has fewer than it wants, those that are going
// counted too (F5).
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
  return machines.length > wanted ? { state: "surplus", kind } : { state };
}

function isDoing({ activities }: ObjectStatus, name: ActivityName): boolean {
  return activities.state === "read" && activities.activities.some((each) => each.name === name);
}

// The status of the control plane that a reference names, while it is read; undefined otherwise.
export function controlPlaneStatusOf(
  index: ContextIndex,
  reference: ContractReference,
  namespace: string,
  now: number,
  memo: StatusMemo,
): ObjectStatus | undefined {
  const { apiGroup: group, kind } = reference;
  const found = lookup(index.objects.reads, index.objects.controlPlanes, reference, namespace);

  return found.state === "found"
    ? controlPlaneRowOf(index, { id: `${group}/${kind}`, group, kind, object: found.object }, now, memo).status
    : undefined;
}

// The pauses and the activities that hold a deletion or its successor back, each of the status model alone.
function heldBackOf(
  index: ContextIndex,
  row: MachineRow,
  owner: Owner | undefined,
  now: number,
  memo: StatusMemo,
): Pick<MachineFacts, "paused" | "controlPlane"> {
  const namespace = namespaceOf(row.machine) ?? "";
  const statusOfPlane = (reference: ContractReference | undefined) =>
    reference && controlPlaneStatusOf(index, reference, namespace, now, memo);
  // The rule of a Machine takes the pause of its Cluster too, and so do those of its owners.
  const paused = isDoing(row.status, "Paused");

  if (owner !== undefined && isKubeadmControlPlane(owner.group, owner.kind)) {
    const status = statusOfPlane({ apiGroup: owner.group, kind: owner.kind, name: owner.name });

    return {
      paused: paused ? "machine" : status && isDoing(status, "Paused") ? "control-plane" : undefined,
      controlPlane: undefined,
    };
  }
  if (owner?.group !== CORE || owner.kind !== "MachineSet") {
    return { paused: paused ? "machine" : undefined, controlPlane: undefined };
  }

  const set = coreObject(index, index.objects.machineSets, namespace, owner.name);
  const setPaused = set !== undefined && isDoing(machineSetRowOf(index, set, now, memo).status, "Paused");
  const plane = statusOfPlane(namedControlPlaneOf(row));

  return {
    paused: paused ? "machine" : setPaused ? "machine-set" : undefined,
    controlPlane:
      plane === undefined
        ? undefined
        : isDoing(plane, "Provisioning")
          ? "provisioning"
          : isDoing(plane, "Upgrading")
            ? "upgrading"
            : undefined,
  };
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
      return words.setMakesOne;
    case "machine-deployment":
      return words.deploymentMakesOne;
    case "kubeadm-control-plane":
      return words.controlPlaneMakesOne;
    case "surplus":
      return words.surplus(successor.kind);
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

const PAUSED_LINES = {
  machine: MACHINE_ACTION_WORDS.paused,
  "control-plane": MACHINE_ACTION_WORDS.controlPlanePaused,
  "machine-set": MACHINE_ACTION_WORDS.machineSetPaused,
} as const;

/** "What can hold it" of a deletion, each line only while its case holds. */
export function deletionHoldsOf(facts: MachineFacts, duration: DurationText): readonly string[] {
  const { node, successor, unreachable, hooks, paused, controlPlane, removal } = facts;
  // What holds a new one back is said only where one is made.
  const madeAgain = successor.state === "machine-set" || successor.state === "machine-deployment";
  const words = MACHINE_ACTION_WORDS;
  const lines: string[] = [];

  if (node.state === "drained") {
    lines.push(
      node.limitSeconds === undefined ? words.drainNoLimit : words.drainLimit(duration(node.limitSeconds * 1000)),
    );
    if (unreachable) lines.push(words.unreachable);
  }
  if (hooks.length > 0) lines.push(words.hooks(namesInWords(hooks)));
  if (paused !== undefined && (paused !== "machine-set" || madeAgain)) lines.push(PAUSED_LINES[paused]);
  if (controlPlane !== undefined && madeAgain) lines.push(words.controlPlaneBusy(controlPlane));
  if (typeof removal === "object" && (removal.answer === "etcd" || removal.answer === "components")) {
    // One that is proven turns the action off, and has its words there.
    if (!removal.proven) lines.push(words.mayRefuse(namesInWords(removal.notKnown), removal.notKnown.length));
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

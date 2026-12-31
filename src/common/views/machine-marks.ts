/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The three marks of a Machine (SPEC-0021): whether each is set, whether its item is offered or why it is off, the
// annotation that it writes and what its confirmation says, as pure functions of the reads of the view, computed again at
// each render of an open confirmation (P2 to P4, P6). `machine-marks-menu.tsx` draws what they give. What a deletion says
// and rests on comes from `machine-actions.ts`; of the status, only what the status model returns is read.

import { MACHINE_MARKS, managesEtcd } from "../status/index";
import { holdLineOf, isDoing } from "./action-facts";
import { controlledMachinesOf, healthCheckRowOf, inputStateOf, machineRowOf, machineSetOwnerOf } from "./context";
import { remediationCell } from "./health-check-cells";
import { heldBackOf, templateOf } from "./health-check-details";
import { watchOf } from "./health-check-targets";
import { coreObject, deletionHoldsOf, deletionThenOf, readControlPlaneOf } from "./machine-actions";
import { DEPLOYMENT_NAME_LABEL } from "./machine-set-cells";
import { writerOfMark } from "./managed-fields";
import { namesInWords } from "./member-removal";
import { annotationOf, compareText, fieldsOf, labelOf, metadataOf, nameOf, namespaceOf, ownersOf } from "./objects";
import { lookup } from "./reference-sections";
import { isKubeadmControlPlane } from "./references";
import { strategyOf } from "./restarting";
import { isCurrent } from "./revisions";
import { HEALTH_CHECK_WORDS, MACHINE_ACTION_WORDS, MACHINE_MARK_WORDS } from "./words";

import type { KubeObjectData, MachineMark, MachineObject, MachineSetObject, ObjectStatus } from "../status/index";
import type { ContextIndex, MachineRow, StatusMemo } from "./context";
import type { DurationText } from "./health-check-forms";
import type { ActedMachine, DeletionPlan, MachineActions, MachineFacts, MachineOffer } from "./machine-actions";
import type { MarkWriter } from "./managed-fields";
import type { Owner } from "./objects";
import type { AnnotationPatch, WriteTarget } from "./write-requests";

/** The controller of a Machine, as what the marks rest on (F14, F16). `kind` is as written on the object. */
export type MarkOwner =
  | { readonly state: "none" }
  /** `current` undefined: its MachineSet or its MachineDeployment was not read. One with no MachineDeployment is current. */
  | {
      readonly state: "machine-set";
      readonly kind: string;
      readonly inDeployment: boolean;
      readonly current: boolean | undefined;
      /** It is not the current one, and its MachineDeployment replaces none of its Machines by itself. */
      readonly onDelete?: true;
    }
  /**
   * `removing`: Upgrading, Rolling out or Scaling down; undefined: not known. `only`: its one Machine, once it is
   * initialized. `checks`: what it looks at before it remediates one, nothing while it is not initialized; undefined: it
   * was not read.
   */
  | {
      readonly state: "kubeadm-control-plane";
      readonly kind: string;
      readonly removing: boolean | undefined;
      readonly only: boolean;
      readonly checks: "nothing" | "components" | "etcd" | undefined;
    }
  | { readonly state: "other-control-plane"; readonly kind: string }
  | { readonly state: "machine-pool"; readonly kind: string };

/** A health check that has the Machine in one of its three groups (SPEC-0013, P4). */
export interface WatchingCheck {
  readonly name: string;
  /** It has a `templateRef`: an external controller is asked, and not the owner. */
  readonly external: boolean;
  /** The causes of its row Held back, in the words of its details. */
  readonly held: readonly string[];
  /** It allows no more unhealthy target, and this Machine is a healthy one: with it none is remediated (F15). */
  readonly oneTooMany: boolean;
}

export type ChecksOfMachine =
  | { readonly state: "pending" }
  | { readonly state: "not-read" }
  | { readonly state: "read"; readonly watching: readonly WatchingCheck[] };

/** What the words of the marks rest on, beside what those of a deletion do. */
export interface MarkFacts {
  readonly deletion: MachineFacts;
  readonly owner: MarkOwner;
  /** Its Cluster, the Machines of its Cluster or its owner are still loading. */
  readonly pending: boolean;
  readonly checks: ChecksOfMachine;
  /** The activity Remediating of the Machine. */
  readonly remediating: boolean;
}

/** One mark, with the item of the menu that sets it or takes it off. */
export interface MarkItem {
  readonly mark: MachineMark;
  /** The annotation as it is now, null when it is not there. */
  readonly value: string | null;
  readonly label: string;
  readonly offer: MachineOffer;
  /** Who set a mark that is there, when the confirmation says so. */
  readonly writer: MarkWriter | undefined;
}

export interface MachineMarkActions {
  readonly object: ActedMachine;
  readonly target: WriteTarget;
  /** The Machine has no annotations at all (K2). */
  readonly bare: boolean;
  readonly facts: MarkFacts;
  /** In the order of the menu: to go first, to be remediated, to be skipped. */
  readonly items: readonly MarkItem[];
}

/** What a mark gives the confirmation: the members of `ActionPlan` that it fills, which the type check compares. */
export interface MarkPlan {
  readonly problem?: string;
  readonly gone?: string;
  readonly writes: readonly AnnotationPatch[];
  readonly then: readonly string[];
  readonly othersTitle: string;
  readonly others: readonly string[];
  readonly notUndone: readonly string[];
  readonly typedName?: string;
  readonly confirm: string;
  readonly accepted: string;
  readonly acceptedLate: string;
}

/** What the user asked by an item: the mark, and whether to set it, both as the item was when it was pressed. */
export interface MarkAsk {
  readonly mark: MachineMark;
  readonly set: boolean;
}

const CORE = "cluster.x-k8s.io";

/** The marks of a Machine, from the reads of the view as they are now and from what its deletion rests on (P2, P4). */
export function markActionsOf(
  actions: MachineActions,
  index: ContextIndex,
  machine: MachineObject,
  now: number,
  memo: StatusMemo,
): MachineMarkActions {
  const annotations = metadataOf(machine)?.annotations;
  const controller = ownersOf(machine).find((owner) => owner.controller);
  const owner = markOwnerOf(index, machine, controller, now, memo);
  const row = machineRowOf(index, machine, now, memo);
  const facts: MarkFacts = {
    deletion: actions.facts,
    owner,
    pending: actions.facts.removal === "pending" || isLoading(index, machine, controller, owner),
    checks: checksOf(index, row, now, memo),
    remediating: isDoing(row.status, "Remediating"),
  };

  return {
    object: actions.object,
    target: actions.target,
    bare: annotations === undefined || annotations === null,
    facts,
    items: (["first", "remediate", "skip"] as const).map((mark) => {
      const value = annotationOf(machine, MACHINE_MARKS[mark]) ?? null;

      return {
        mark,
        value,
        label: markLabelOf({ mark, set: value === null }),
        offer: offerOf(mark, value !== null, actions, facts, annotationOf(machine, MACHINE_MARKS.skip) !== undefined),
        writer: value === null ? undefined : writerOfMark(machine, mark),
      };
    }),
  };
}

// The controller of a Machine, as `controlledMachinesOf` and `machineSetOwnerOf` find one (F14, F16).
function markOwnerOf(
  index: ContextIndex,
  machine: MachineObject,
  controller: Owner | undefined,
  now: number,
  memo: StatusMemo,
): MarkOwner {
  if (controller === undefined) return { state: "none" };

  const { group, kind, name } = controller;
  const namespace = namespaceOf(machine) ?? "";

  if (group === CORE && kind === "MachineSet") {
    const set = coreObject(index, index.objects.machineSets, namespace, name);

    return { state: "machine-set", kind, ...placeInDeployment(index, machine, set, namespace) };
  }
  if (group === CORE && kind === "MachinePool") return { state: "machine-pool", kind };
  if (!isKubeadmControlPlane(group, kind)) return { state: "other-control-plane", kind };

  const reference = { apiGroup: group, kind, name };
  const found = lookup(index.objects.reads, index.objects.controlPlanes, reference, namespace);

  return {
    state: "kubeadm-control-plane",
    kind,
    removing: isRemovingMachines(readControlPlaneOf(index, reference, namespace, now, memo)?.status),
    ...(found.state === "found"
      ? remediationOf(index, found.object, group, namespace)
      : { only: false, checks: undefined }),
  };
}

// What was not read is never "no": the mark would then delete the Machine at the next step with no name typed (P6).
function isRemovingMachines(status: ObjectStatus | undefined): boolean | undefined {
  if ((["Upgrading", "Rolling out", "Scaling down"] as const).some((name) => isDoing(status, name))) return true;
  return status?.activities.state === "read" && !status.activities.unknown ? false : undefined;
}

function placeInDeployment(
  index: ContextIndex,
  machine: MachineObject,
  set: MachineSetObject | undefined,
  namespace: string,
): Omit<Extract<MarkOwner, { state: "machine-set" }>, "state" | "kind"> {
  // Of a MachineSet that was not read, the label that its MachineDeployment gives its Machines tells whether it has one.
  if (set === undefined) {
    return labelOf(machine, DEPLOYMENT_NAME_LABEL)
      ? { inDeployment: true, current: undefined }
      : { inDeployment: false, current: true };
  }

  const deployment = machineSetOwnerOf(index, set, namespace);

  if (deployment.state === "stand-alone") return { inDeployment: false, current: true };
  if (deployment.state !== "given") return { inDeployment: true, current: undefined };
  if (isCurrent(set, deployment.object)) return { inDeployment: true, current: true };
  return {
    inDeployment: true,
    current: false,
    ...(strategyOf(deployment.object, "MachineDeployment").type === "on-delete" ? { onDelete: true } : {}),
  };
}

// A KubeadmControlPlane that is initialized remediates none of one Machine, those being deleted counted too, and looks at
// the others before it deletes one, at etcd only when it manages it
// (cluster-api-v1.15.1:controlplane/kubeadm/reconcilers/kubeadmcontrolplane/remediation.go:216-307).
function remediationOf(
  index: ContextIndex,
  plane: KubeObjectData,
  group: string,
  namespace: string,
): Pick<Extract<MarkOwner, { state: "kubeadm-control-plane" }>, "only" | "checks"> {
  if (fieldsOf(fieldsOf(plane.status)?.initialization)?.controlPlaneInitialized !== true) {
    return { only: false, checks: "nothing" };
  }

  const machines = controlledMachinesOf(index, plane, group, namespace);

  if (typeof machines === "string") return { only: false, checks: undefined };
  return { only: machines.length <= 1, checks: managesEtcd(plane, machines) ? "etcd" : "components" };
}

// Whether the Cluster of a Machine, the Machines of its Cluster or its owner is still loading. The MachineDeployment
// counts with its MachineSet, since it tells whether that is the current one.
function isLoading(
  index: ContextIndex,
  machine: MachineObject,
  controller: Owner | undefined,
  owner: MarkOwner,
): boolean {
  const { reads, clusters, machines, machineSets, machineDeployments, machinePools, controlPlanes } = index.objects;
  const namespace = namespaceOf(machine) ?? "";
  const loads = (key: string | undefined) => inputStateOf(reads, key, namespace) === "pending";

  if (loads(clusters?.key) || loads(machines.key)) return true;
  if (controller === undefined) return false;
  switch (owner.state) {
    case "machine-set":
      return loads(machineSets.key) || (owner.inDeployment && loads(machineDeployments.key));
    case "machine-pool":
      return loads(machinePools.key);
    case "kubeadm-control-plane": {
      const { group, kind, name } = controller;
      const found = lookup(reads, controlPlanes, { apiGroup: group, kind, name }, namespace);

      // A kind that no Cluster of the view names is never read, and does not load.
      return controlPlanes.has(`${group}/${kind}`) && found.state === "missing" && found.read.state === "pending";
    }
    // Nothing rests on the object of another.
    default:
      return false;
  }
}

// The health checks that watch a Machine, by name. A cluster that serves none has none.
function checksOf(index: ContextIndex, row: MachineRow, now: number, memo: StatusMemo): ChecksOfMachine {
  const { machine } = row;
  const namespace = namespaceOf(machine) ?? "";
  const state = inputStateOf(index.objects.reads, index.objects.healthChecks.key, namespace);

  if (state === "pending") return { state };
  if (state === "held" || state === "not-read") return { state: "not-read" };
  return {
    state: "read",
    watching: (state === "not-served" ? [] : (index.checksByNamespace.get(namespace) ?? []))
      .flatMap((check) => {
        const watch = watchOf(check, machine);

        if (watch === undefined) return [];

        const checkRow = healthCheckRowOf(index, check, now, memo);

        return [
          {
            name: nameOf(check) ?? "",
            external: templateOf(check) !== undefined,
            held: heldBackOf(checkRow),
            oneTooMany:
              watch === "target" &&
              !isUnhealthy(row) &&
              // What is left under a bound that can stop a remediation, while it is allowed (SPEC-0013, P2, F6).
              remediationCell(checkRow).more === HEALTH_CHECK_WORDS.moreAllowed(0),
          },
        ];
      })
      .sort((one, other) => compareText(one.name, other.name)),
  };
}

function isUnhealthy({ conditions }: MachineRow): boolean {
  return (
    conditions.state === "read" &&
    conditions.conditions.some(({ type, status }) => type === "HealthCheckSucceeded" && status === "False")
  );
}

// "When an action is off", of the marks: the first line that holds.
function offerOf(
  mark: MachineMark,
  isSet: boolean,
  { deletion }: MachineActions,
  facts: MarkFacts,
  skipped: boolean,
): MachineOffer {
  const why = isSet ? undefined : whyOff(mark, facts, skipped);

  if (deletion.state === "off" && (deletion.deleting || deletion.gone)) return deletion;
  return why === undefined ? { state: "offered" } : { state: "off", why };
}

function whyOff(mark: MachineMark, facts: MarkFacts, skipped: boolean): string | undefined {
  const words = MACHINE_MARK_WORDS;
  const { owner, pending, checks } = facts;

  switch (mark) {
    case "first":
      if (owner.state === "none") return words.nothingScales;
      // Whether a control plane is removing Machines decides what the mark does and whether the name is typed (P6).
      if (owner.state === "kubeadm-control-plane" && pending) return MACHINE_ACTION_WORDS.loading;
      return ownerGoingOf(facts);
    case "remediate":
      if (pending || checks.state === "pending") return MACHINE_ACTION_WORDS.loading;
      if (skipped) return words.skipped;
      if (checks.state === "not-read") return words.checksNotRead;
      if (checks.watching.length === 0) return words.noCheck;
      // An external controller is asked whoever the owner is (F16).
      return checks.watching.some(({ external }) => external) ? undefined : ownerRefusalOf(facts);
    case "skip":
      return undefined;
  }
}

// An owner that is being deleted scales nothing down and remediates nothing: its controller only deletes its Machines
// (cluster-api-v1.15.1:controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:320).
function ownerGoingOf({ owner, deletion: { successor } }: MarkFacts): string | undefined {
  return owner.state !== "none" && successor.state === "none" && successor.because === "owner-going"
    ? MACHINE_MARK_WORDS.ownerGoing(owner.kind)
    : undefined;
}

// Why the owner of a Machine would not remediate it, when what was read proves it (F16).
function ownerRefusalOf(facts: MarkFacts): string | undefined {
  const words = MACHINE_MARK_WORDS;
  const { owner, deletion } = facts;
  const { removal } = deletion;
  const going = ownerGoingOf(facts);

  if (going !== undefined) return going;
  switch (owner.state) {
    case "none":
      return words.noOwnerRemediates;
    case "machine-pool":
    case "other-control-plane":
      return words.ownerRemediatesNone(owner.kind);
    case "machine-set":
      if (owner.current !== false) return undefined;
      return owner.onDelete ? words.replacedOnDelete : words.replacedAlready;
    case "kubeadm-control-plane":
      if (owner.only) return words.onlyMember;
      if (typeof removal !== "object") return undefined;
      if (removal.answer === "etcd" && removal.proven) {
        const { healthy, members, needed, notHealthy } = removal;

        return words.wouldRefuse(
          MACHINE_ACTION_WORDS.etcdWouldLack(healthy, members, needed, namesInWords(notHealthy)),
        );
      }
      if (removal.answer === "components" && removal.proven) {
        return words.wouldRefuse(MACHINE_ACTION_WORDS.noOtherHealthy(namesInWords(removal.notHealthy)));
      }
      return undefined;
  }
}

/** The marks that the menu showed of a Machine that its view no longer holds, each off. */
export function marksWithout(shown: MachineMarkActions, state: "gone" | "not-read"): MachineMarkActions {
  const offer: MachineOffer =
    state === "gone"
      ? { state: "off", why: MACHINE_ACTION_WORDS.gone, gone: true }
      : { state: "off", why: MACHINE_ACTION_WORDS.notReadAgain, unread: true };

  return { ...shown, items: shown.items.map((item) => ({ ...item, offer })) };
}

/** The title and the button of the confirmation of an ask: the words of its item. */
export function markLabelOf({ mark, set }: MarkAsk): string {
  return (set ? MACHINE_MARK_WORDS.set : MACHINE_MARK_WORDS.unset)[mark];
}

/** What a mark on the Machine of `opened`, whose uid the PATCH tests, writes and says (P3, P6). */
export function markPlanOf(
  actions: MachineMarkActions,
  ask: MarkAsk,
  opened: WriteTarget,
  duration: DurationText,
): MarkPlan {
  const words = MACHINE_MARK_WORDS;
  const { mark, set } = ask;
  const { items, target, bare, facts } = actions;
  const item = items.find((each) => each.mark === mark);
  const value = item?.value ?? null;
  const { name } = opened;
  const { [mark]: acceptedOf } = words.accepted;
  const accepted = set ? acceptedOf(name) : words.takenOff(name);
  const plan = {
    // The verb is that of the ask and the uid that of the click, whatever the mark is by now: the confirmation tells that
    // somebody set it or took it off meanwhile from `from` (G2).
    writes: [{ verb: "annotate", target: opened, key: MACHINE_MARKS[mark], from: value, to: set ? "" : null, bare }],
    othersTitle: MACHINE_ACTION_WORDS.holdsTitle,
    ...(isNameTyped(ask, facts) ? { typedName: name } : {}),
    confirm: markLabelOf(ask),
    accepted,
    acceptedLate: set && mark === "remediate" ? words.remediateLate(name) : accepted,
  } as const;
  const nothing = { then: [], others: [], notUndone: [] } as const;

  if (target.uid !== opened.uid) return { ...plan, ...nothing, gone: MACHINE_ACTION_WORDS.gone };
  if (item?.offer.state === "off") {
    if (item.offer.gone) return { ...plan, ...nothing, gone: item.offer.why };
    // Of an item that turned into the reverse of the ask, only a deletion, or a Machine that was not read, counts for the
    // ask too.
    if (item.offer.deleting || item.offer.unread || set === (value === null)) {
      return { ...plan, ...nothing, problem: item.offer.why };
    }
  }
  return { ...plan, ...(set ? setLinesOf(mark, facts, duration) : takenOffLinesOf(mark, facts, item?.writer)) };
}

// G4: a forced remediation ends in a deletion, and a control plane that is removing Machines can delete one that is
// marked at once, as can one of which that is not known (P6).
function isNameTyped({ mark, set }: MarkAsk, { owner }: MarkFacts): boolean {
  return set && (mark === "remediate" || (mark === "first" && mayBeRemoving(owner)));
}

function mayBeRemoving(owner: MarkOwner): boolean {
  return owner.state === "kubeadm-control-plane" && owner.removing !== false;
}

type MarkLines = Pick<MarkPlan, "then" | "others" | "notUndone">;

// "What the confirmations say", of a mark to set.
function setLinesOf(mark: MachineMark, facts: MarkFacts, duration: DurationText): MarkLines {
  const words = MACHINE_MARK_WORDS;
  const { checks, remediating } = facts;

  switch (mark) {
    case "first":
      return { ...firstLinesOf(facts.owner), notUndone: [] };
    case "remediate":
      return { ...forceLinesOf(facts, duration), notUndone: [words.forceNotUndone] };
    case "skip":
      return {
        then: [checks.state === "read" && checks.watching.length === 0 ? words.leftOutLater : words.leftOut],
        others: remediating ? [words.alreadyBegun] : [],
        notUndone: [],
      };
  }
}

function firstLinesOf(owner: MarkOwner): Pick<MarkPlan, "then" | "others"> {
  const words = MACHINE_MARK_WORDS;

  switch (owner.state) {
    case "none":
      return { then: [words.nothingScales], others: [] };
    case "machine-pool":
    case "other-control-plane":
      return { then: [words.mayFollow(owner.kind)], others: [] };
    case "machine-set":
      return { then: [words.goesFirst(owner.kind)], others: owner.inDeployment ? [words.olderFirst] : [] };
    case "kubeadm-control-plane":
      return mayBeRemoving(owner)
        ? { then: [owner.removing ? words.removingNow : words.mayBeRemoving], others: [] }
        : { then: [words.goesFirst(owner.kind)], others: [words.rolloutToo] };
  }
}

function forceLinesOf(facts: MarkFacts, duration: DurationText): Pick<MarkPlan, "then" | "others"> {
  const words = MACHINE_MARK_WORDS;
  const { owner, checks } = facts;
  const watching = checks.state === "read" ? checks.watching : [];
  const asking = askingOwnerOf(facts);

  return {
    then: [
      ...(asking === undefined || owner.state === "none" ? [] : ownerLinesOf(facts, asking.name, owner)),
      ...watching.filter(({ external }) => external).map(({ name }) => words.forcedExternal(name)),
      words.notReadyMeanwhile,
    ],
    others: [
      ...(ownerActs(facts) ? [words.behindOthers] : []),
      ...watching.flatMap(({ name, held, oneTooMany }) => [
        ...held.map((why) => words.heldBack(name, why)),
        ...(oneTooMany ? [words.oneTooMany(name)] : []),
      ]),
      ...(ownerActs(facts)
        ? holdsOfForced(facts, duration)
        : // A pause of the Machine or of its Cluster stops the health check too, whoever it asks.
          facts.deletion.paused === "machine"
          ? [MACHINE_ACTION_WORDS.paused]
          : []),
    ],
  };
}

// The check that asks the owner: the first by name with no `templateRef`.
function askingOwnerOf({ checks }: MarkFacts): WatchingCheck | undefined {
  return checks.state === "read" ? checks.watching.find(({ external }) => !external) : undefined;
}

// Whether a forced remediation asks the owner, and nothing that was read proves that it would refuse.
function ownerActs(facts: MarkFacts): boolean {
  return askingOwnerOf(facts) !== undefined && ownerRefusalOf(facts) === undefined;
}

// What the owner does. Beside an external check it can be one that remediates none, which its reason says.
function ownerLinesOf(
  facts: MarkFacts,
  check: string,
  owner: Exclude<MarkOwner, { readonly state: "none" }>,
): readonly string[] {
  const words = MACHINE_MARK_WORDS;
  const { node, successor } = facts.deletion;
  const refusal = ownerRefusalOf(facts);

  if (refusal !== undefined) return [refusal];

  // The one line of the spec says that the Pods are moved and that a new one is made: only where both are known.
  const isWhole =
    node.state === "drained" &&
    (successor.state === "machine-set" ||
      successor.state === "machine-deployment" ||
      successor.state === "kubeadm-control-plane");

  return [
    ...(owner.state === "kubeadm-control-plane" && owner.checks !== "nothing" ? [words.memberChecked] : []),
    ...(isWhole
      ? [words.forced(check, owner.kind)]
      : [words.forcedAsDelete(check, owner.kind), ...deletionThenOf(facts.deletion)]),
  ];
}

// What can hold the deletion of a forced remediation: as for Delete, but for the pause of the owner, for the checks
// that come before a new Machine and for a member that is not known. The owner asks all three before it deletes, and
// Delete says what they hold once it has begun. Nor does it begin before the workload cluster answers, whatever limits
// its waits have: the health check needs its client before it judges any target, this one included
// (core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:248-260). And for one that it remediated a
// KubeadmControlPlane makes the new one though another member is not healthy
// (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/preflight.go:135-141).
function holdsOfForced({ deletion, owner }: MarkFacts, duration: DurationText): readonly string[] {
  const words = MACHINE_MARK_WORDS;
  const { paused, controlPlane, removal } = deletion;
  const lines = [
    ...deletionHoldsOf(
      {
        ...deletion,
        needsCluster: true,
        paused: paused === "machine" ? paused : undefined,
        controlPlane: undefined,
        othersNotHealthy: [],
        removal: undefined,
      },
      duration,
    ),
  ];

  if (paused === "control-plane") lines.push(words.controlPlanePaused);
  if (paused === "machine-set") lines.push(words.machineSetPaused);
  if (controlPlane !== undefined && owner.state !== "none") lines.push(holdLineOf(words, controlPlane, owner.kind));
  if (
    owner.state === "kubeadm-control-plane" &&
    typeof removal === "object" &&
    (removal.answer === "etcd" || removal.answer === "components")
  ) {
    lines.push(words.memberNotKnown(namesInWords(removal.notKnown), removal.notKnown.length));
  }
  return lines;
}

// "What the confirmations say", of a mark to take off, with who can set it again.
function takenOffLinesOf(mark: MachineMark, { owner, checks }: MarkFacts, writer: MarkWriter | undefined): MarkLines {
  const words = MACHINE_MARK_WORDS;
  const isWatched = checks.state !== "read" || checks.watching.length > 0;
  const kind = owner.state === "none" ? undefined : owner.kind;
  const then = {
    first: kind === undefined ? words.nothingScales : words.usualOrder(kind),
    remediate: isWatched ? words.judgedAgain : words.nothingWatches,
    skip: isWatched ? words.lookedAtAgain : words.nothingWatches,
  };
  const others: string[] = [];

  if (writer?.by === "another") others.push(words.setBy(writer.manager));
  if (writer?.by === "project" && kind !== undefined) others.push(words.setByTemplate(kind));
  return { then: [then[mark]], others, notUndone: [] };
}

/**
 * The plan of Delete with one line more at the end of its `others`, "Force remediation is safer here", for a member of a
 * KubeadmControlPlane whose remediation can be forced; a plan with a `problem` or a `gone` is given back as it is. One
 * that only an external controller would repair has no such line, since its control plane checks nothing then, nor has
 * one whose control plane does not manage etcd, is not initialized, was not read or is being deleted.
 */
export function withSaferWay(plan: DeletionPlan, { facts, items }: MachineMarkActions): DeletionPlan {
  const force = items.find(({ mark }) => mark === "remediate");

  if (plan.problem !== undefined || plan.gone !== undefined) return plan;
  if (facts.owner.state !== "kubeadm-control-plane" || facts.owner.checks !== "etcd" || !ownerActs(facts)) return plan;
  if (force?.offer.state !== "offered" || force.value !== null) return plan;
  return { ...plan, others: [...plan.others, MACHINE_MARK_WORDS.safer] };
}

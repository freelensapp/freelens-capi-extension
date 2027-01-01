/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Whether a Cluster may be upgraded from its row Version asked, and what the confirmation of an upgrade writes and says
// (SPEC-0025): pure functions of the answers of the section Topology and of the parts of the Cluster as its view read
// them. `upgrade-button.tsx` draws what they give.

import { compareKubernetesVersions, parseKubernetesVersion } from "../parsers/kubernetes-version";
import { controlledMachinesOf, controlledSetsOf } from "./context";
import { lastManagerOf } from "./managed-fields";
import {
  annotationOf,
  compareText,
  countOf,
  fieldsOf,
  groupOf,
  labelOf,
  listOf,
  metadataOf,
  nameOf,
  namespaceOf,
  textOf,
} from "./objects";
import { isKubeadmControlPlane } from "./references";
import { MACHINE_DEPLOYMENT_WORKERS, MACHINE_POOL_WORKERS } from "./replica-cells";
import { amountOf } from "./replica-details";
import { orderWithoutBuild, upgradePlanOf, upgradeTargetsOf } from "./upgrade-plan";
import { MACHINE_DEPLOYMENT_DETAIL_WORDS, REPLICA_WORDS, TOPOLOGY_WORDS, UPGRADE_WORDS } from "./words";

import type { ActivityName, KubeObjectData, ObjectStatus } from "../status/index";
import type { ClusterDetails } from "./cluster-details";
import type { TopologyPart, TopologySection } from "./cluster-topology";
import type { ClusterParts, ContextIndex, InputState, Part } from "./context";
import type { PlanSource, PlanStep, UpgradePlan } from "./upgrade-plan";
import type { FieldPatch, ObjectRead, WriteTarget } from "./write-requests";

export interface UpgradedCluster {
  readonly namespace: string;
  readonly name: string;
}

/** What the class says of the versions, from the reads of the view or from the one GET of the dialog ("The class"). */
export type UpgradeClass =
  /** The dialog waits for its GET. */
  | { readonly state: "reading" }
  | {
      readonly state: "found";
      /** `spec.kubernetesVersions`, empty when it lists none. */
      readonly versions: readonly string[];
      /** Whether the class names an extension that makes the plan (F6). */
      readonly extension: boolean;
    }
  | { readonly state: "not-there" }
  | { readonly state: "not-read" };

/** How a part takes a version ("What happens"). */
export type PartWay =
  | { readonly by: "kubeadm"; readonly newFirst: boolean }
  /** Another control plane. */
  | { readonly by: "provider" }
  /** The limits in the words of its section Rollout. */
  | { readonly by: "rolling"; readonly limits: string }
  | { readonly by: "on-delete" }
  | { readonly by: "pool" };

/** A part of the topology, in the order of the table Parts, with what the preview and the warnings say of it. */
export interface UpgradePart {
  readonly role: "control-plane" | "workers";
  /** `KubeadmControlPlane`, `MachineDeployment`, `MachinePool`; undefined for a control plane that is not named yet. */
  readonly kind: string | undefined;
  /** The name of the object of the control plane, or of the entry of the workers. */
  readonly name: string;
  /** The words of the table for one with no object, or not read; undefined for one that was found. */
  readonly absent: string | undefined;
  readonly now: string | undefined;
  /** The Machines that the view read, else the replicas asked, with no names. */
  readonly count: number | undefined;
  readonly machines: readonly string[] | undefined;
  readonly way: PartWay;
  /** The annotation of its entry, or of the entry before it, that keeps it at its version (F9). */
  readonly keptBack: { readonly by: "defer" } | { readonly by: "hold"; readonly entry: string } | undefined;
  /** The word of its health when it is not Healthy, and those of its activities, all of the status model. */
  readonly unwell: string | undefined;
  readonly busy: string | undefined;
  readonly paused: boolean;
}

/** What the confirmation says beside the plan, each as the model or an object gives it. */
export interface UpgradeFacts {
  readonly parts: readonly UpgradePart[];
  /** How many of each kind of the workers go at once, 1 when the annotation does not say it. */
  readonly concurrency: number;
  /** The control plane that the dry run of P7 goes to, with its version of now; undefined when it was not read. */
  readonly controlPlane: { readonly target: WriteTarget; readonly version: string | null } | undefined;
  /** `TopologyReconciled` is False and weighs as a failure. */
  readonly failing: boolean;
  /** The model marks the workload cluster unreachable. */
  readonly unreachable: boolean;
  /** The annotations of F11, then those of G9, by their keys. */
  readonly holdingKeys: readonly string[];
  readonly unsafeKeys: readonly string[];
  /** The last manager of the field that G3 names. */
  readonly writer: string | undefined;
}

export type Upgrading =
  /** No button: a Cluster that is being deleted, or one that is not there any more (P1). */
  | { readonly state: "none"; readonly object: UpgradedCluster; readonly because: "deleting" | "gone" }
  /** The button is off, and says why (P2). The target and the version stay, for a confirmation that is open. */
  | {
      readonly state: "off";
      readonly object: UpgradedCluster;
      readonly why: string;
      readonly target: WriteTarget;
      readonly from: string | null;
    }
  | {
      readonly state: "offered";
      readonly object: UpgradedCluster;
      readonly target: WriteTarget;
      readonly from: string;
      /** `spec.paused` as it is, null when it is not set: a guard of the request. */
      readonly paused: boolean | null;
      /** `reading` when the view did not read it: the dialog asks for it. */
      readonly clusterClass: UpgradeClass;
      readonly classTarget: { readonly namespace: string; readonly name: string };
      readonly facts: UpgradeFacts;
    };

/** The form: one choice among the versions of the class, or a text field (P3). */
export type UpgradeForm =
  | { readonly state: "reading" }
  | {
      readonly state: "choice";
      /** `off` says why the plan refuses it. */
      readonly choices: readonly { readonly version: string; readonly off: string | undefined }[];
    }
  | { readonly state: "text"; readonly hint: string };

/** A row of the preview. */
export interface PreviewRow {
  readonly key: string;
  readonly part: string;
  readonly now: string;
  readonly count: string;
  /** The names behind the fold; undefined for none to show. */
  readonly names: readonly string[] | undefined;
  readonly happens: string;
}

/** The part of the confirmation that the extension computes (P5, P6). */
export interface UpgradePreview {
  readonly steps: readonly { readonly part: string; readonly version: string }[];
  /** Why there is no step. */
  readonly noSteps: string | undefined;
  readonly rows: readonly PreviewRow[];
  readonly notKnown: string;
}

/** What an upgrade gives the confirmation: the members of `ActionPlan` that it fills, which the type check compares. */
export interface UpgradeAction {
  readonly problem?: string;
  readonly gone?: string;
  readonly waiting?: string;
  readonly writes: readonly FieldPatch[];
  readonly check?: FieldPatch;
  readonly checkWords?: {
    readonly checking: string;
    readonly refused: string;
    readonly notChecked: { readonly before: string; readonly after: string };
  };
  readonly lists?: readonly { readonly title: string; readonly tone?: "warning"; readonly lines: readonly string[] }[];
  readonly then: readonly string[];
  readonly others: readonly string[];
  readonly othersTitle: string;
  readonly notUndone: readonly string[];
  readonly acknowledge?: { readonly label: string; readonly of: string };
  readonly confirm: string;
  readonly accepted: string;
  readonly acceptedLate: string;
}

type Offered = Extract<Upgrading, { readonly state: "offered" }>;

/** What an input comes to: the class is still read, the form refuses it, or it is a version with its plan. */
type Asked =
  | { readonly state: "reading" }
  | { readonly state: "refused"; readonly why: string }
  | { readonly state: "accepted"; readonly version: string; readonly plan: UpgradePlan };

/** The annotations of F11 start so (cluster-api-v1.15.1:api/core/v1beta2/common_types.go), and that of G9. */
const HOLDS_THE_START = "before-upgrade.hook.cluster.cluster.x-k8s.io";
const CHECKS_OFF = "unsafe.topology.cluster.x-k8s.io/disable-update-version-check";
/** How many of each kind of the workers go at once (SPEC-0012, fact 12). */
const CONCURRENCY = "topology.cluster.x-k8s.io/upgrade-concurrency";

/** The activities of a control plane to which an upgrade adds ("Look at this first"). */
const BUSY: readonly ActivityName[] = ["Rolling out", "Scaling up", "Scaling down", "Remediating"];

/** The hook that holds another version once every part has the one asked (F2). */
const AFTER_UPGRADE = "AfterClusterUpgrade";

const NOT_AVAILABLE = "N/A";

/** The names that a line shows before "and 4 more". */
const NAMES_SHOWN = 3;

/**
 * Whether a Cluster with a topology may be upgraded, and what the confirmation rests on (P1, P2). `gone`: its store has
 * it no more. The project lets nobody take the topology of a Cluster away (cluster-api-v1.15.1:core/webhooks/admission/
 * cluster.go:228-232), so that an open confirmation never meets one that lost it.
 */
export function upgradingOf(
  section: TopologySection,
  details: ClusterDetails,
  parts: ClusterParts,
  index: ContextIndex,
  gone: boolean,
): Upgrading {
  const { cluster } = parts.row;
  const object: UpgradedCluster = { namespace: namespaceOf(cluster) ?? "", name: nameOf(cluster) ?? "" };
  const none = (because: "deleting" | "gone"): Upgrading => ({ state: "none", object, because });

  if (gone) return none("gone");
  if (textOf(metadataOf(cluster)?.deletionTimestamp) !== undefined) return none("deleting");

  const from = section.version.version;
  const target = targetOf(cluster, object.namespace, "clusters");
  const kept = section.parts.map((_, at) => keptBackOf(section.parts, at));
  const why = whyOff(section, details, parts, kept);

  if (why !== undefined || from === undefined) {
    return { state: "off", object, why: why ?? UPGRADE_WORDS.notComparable, target, from: from ?? null };
  }

  const paused = fieldsOf(cluster.spec)?.paused;

  return {
    state: "offered",
    object,
    target,
    from,
    paused: typeof paused === "boolean" ? paused : null,
    clusterClass: classReadOf(parts),
    classTarget: { namespace: section.topologyClass.namespace ?? object.namespace, name: section.topologyClass.name },
    facts: factsOf(section, details, parts, index, kept),
  };
}

/** Why the button is off, the first case of the table that holds (P2). */
function whyOff(
  section: TopologySection,
  details: ClusterDetails,
  parts: ClusterParts,
  kept: readonly UpgradePart["keptBack"][],
): string | undefined {
  const { status } = parts.row;
  const { topologyClass, upgrade, version } = section;
  const now = version.version ?? NOT_AVAILABLE;
  const isComparable = parseKubernetesVersion(version.version).state === "known";

  // By its field or by its annotation: the model reads both.
  if (isDoing(status, "Paused")) return UPGRADE_WORDS.paused(now);
  if (isBeingCreated(details, status)) return UPGRADE_WORDS.provisioning;
  if (upgrade !== undefined) {
    const isDone = section.parts.every(({ stage }) => stage?.state === "done");

    if (isDone && section.hooks?.some(({ name }) => name === AFTER_UPGRADE)) return UPGRADE_WORDS.hookPending(now);
    return notFinishedOf(
      now,
      section.parts.map(({ name, stage }, at) => ({
        name: name ?? "",
        keptBack: stage?.state === "done" ? undefined : kept[at],
      })),
    );
  }

  const pinned = section.parts.filter((part) => part.pinned !== undefined);

  if (pinned.length > 0) return pinned.map(({ name }) => UPGRADE_WORDS.pinned(name ?? "")).join(" ");
  if (topologyClass.read.state === "not-found") return UPGRADE_WORDS.classNotThere;
  if (isComparable && version.allowed !== undefined) {
    const listed = version.allowed.map((entry) => entry.version);

    if (upgradeTargetsOf(now, listed).length === 0) return UPGRADE_WORDS.noLaterVersion(now);
  }
  if (!isComparable) return UPGRADE_WORDS.notComparable;

  // The row waits for each part and for its Machines too; a class of another namespace is read apart from it.
  return parts.row.pending || topologyClass.read.state === "pending" ? UPGRADE_WORDS.loading : undefined;
}

/**
 * Whether the control plane is being created, which the project refuses (F2). The model says Provisioning also of a
 * Cluster whose parts have a new Machine, as while they scale, so that it counts only until the Cluster is initialized.
 */
function isBeingCreated({ controlPlane }: ClusterDetails, status: ObjectStatus): boolean {
  return isDoing(status, "Provisioning") && controlPlane?.initialized.answer !== "Yes";
}

function isDoing(status: ObjectStatus, name: ActivityName): boolean {
  return status.activities.state === "read" && status.activities.activities.some((each) => each.name === name);
}

/**
 * What keeps an entry at its version (F9): its own deferral, else the nearest entry of its kind, itself included, that
 * holds the sequence, in which an entry with a version of its own is not. The section says neither of an entry that has
 * the version asked, as every one has before an upgrade.
 */
function keptBackOf(parts: readonly TopologyPart[], at: number): UpgradePart["keptBack"] {
  const { role, kind, marks, pinned } = parts[at];

  if (role !== "workers") return undefined;
  if (marks.some(({ word }) => word === TOPOLOGY_WORDS.deferUpgrade)) return { by: "defer" };
  if (pinned !== undefined) return undefined;

  const holder = parts
    .slice(0, at + 1)
    .filter((part) => part.kind === kind && part.marks.some(({ word }) => word === TOPOLOGY_WORDS.holdSequence))
    .pop();

  return holder === undefined ? undefined : { by: "hold", entry: holder.name ?? "" };
}

/** That the upgrade to a version is not finished, and which entries wait in it. */
function notFinishedOf(version: string, parts: readonly Pick<UpgradePart, "name" | "keptBack">[]): string {
  const waits = parts.flatMap(({ name, keptBack }) =>
    keptBack === undefined ? [] : [UPGRADE_WORDS.waits(name, whyKept(keptBack))],
  );

  return [UPGRADE_WORDS.notFinished(version), ...waits].join(" ");
}

function whyKept(back: NonNullable<UpgradePart["keptBack"]>): string {
  return back.by === "defer" ? UPGRADE_WORDS.deferred : UPGRADE_WORDS.held(back.entry);
}

/**
 * The same upgrade from the version that an answer of the API server gave, before the view has it (SPEC-0018, "The live
 * value"); `given` is undefined for none. The upgrade to it is on while a part that was read is not there (P2), and
 * who wrote it is not known.
 */
export function upgradingFrom(upgrading: Upgrading, given: FieldPatch["from"] | undefined): Upgrading {
  if (given === undefined || upgrading.state !== "offered") return upgrading;

  const { object, target, facts } = upgrading;

  if (typeof given !== "string") {
    return { state: "off", object, why: UPGRADE_WORDS.notComparable, target, from: null };
  }
  return facts.parts.some(({ now }) => now !== undefined && now !== given)
    ? { state: "off", object, why: notFinishedOf(given, facts.parts), target, from: given }
    : { ...upgrading, from: given, facts: { ...facts, writer: undefined } };
}

/** The object of a request, at its own version. */
export function targetOf(
  object: KubeObjectData,
  namespace: string,
  resource: string,
  apiVersion?: string,
): WriteTarget {
  const version = apiVersion ?? textOf(object.apiVersion) ?? "";

  return {
    group: groupOf(version),
    version: version.slice(version.indexOf("/") + 1),
    resource,
    kind: textOf(object.kind) ?? "",
    namespace,
    name: nameOf(object) ?? "",
    uid: textOf(metadataOf(object)?.uid) ?? "",
  };
}

/** The class that the view read, or `reading`: the dialog asks for one that it did not read, whatever the reason. */
function classReadOf({ clusterClass }: ClusterParts): UpgradeClass {
  return clusterClass === undefined || typeof clusterClass === "string" || "unread" in clusterClass
    ? { state: "reading" }
    : versionsOfClass(clusterClass.object);
}

function versionsOfClass(object: unknown): Extract<UpgradeClass, { readonly state: "found" }> {
  const spec = fieldsOf(fieldsOf(object)?.spec);
  const external = fieldsOf(fieldsOf(spec?.upgrade)?.external);

  return {
    state: "found",
    versions: listOf(spec?.kubernetesVersions).flatMap((entry) => textOf(entry) || []),
    extension: Boolean(textOf(external?.generateUpgradePlanExtension)),
  };
}

function factsOf(
  section: TopologySection,
  details: ClusterDetails,
  parts: ClusterParts,
  index: ContextIndex,
  kept: readonly UpgradePart["keptBack"][],
): UpgradeFacts {
  const { cluster } = parts.row;
  const objects = section.parts.map((part) => objectOfPart(part, details, parts));
  const concurrency = annotationOf(cluster, CONCURRENCY) ?? "";
  const keys = Object.keys(fieldsOf(metadataOf(cluster)?.annotations) ?? {}).sort(compareText);

  return {
    parts: section.parts.map((part, at) => partOf(part, objects[at], kept[at], index, namespaceOf(cluster) ?? "")),
    concurrency: /^\d+$/.test(concurrency) ? Math.max(1, Number(concurrency)) : 1,
    controlPlane: checkedControlPlaneOf(details, index, namespaceOf(cluster) ?? ""),
    failing: section.reconciled.answer.answer === "No" && section.reconciled.tone === "error",
    unreachable: [parts.row.status, ...objects.flatMap((object) => object?.status ?? [])].some(({ freshness }) =>
      freshness.some(({ cause }) => cause === "Workload cluster unreachable"),
    ),
    holdingKeys: keys.filter((key) => key.startsWith(HOLDS_THE_START)),
    unsafeKeys: keys.filter((key) => key === CHECKS_OFF),
    writer: lastManagerOf(cluster, "topologyVersion"),
  };
}

/** The object of a part, as the section found it: the one that the Cluster names, or by the label of its entry. */
export function objectOfPart(part: TopologyPart, details: ClusterDetails, parts: ClusterParts): Part | undefined {
  if (part.role === "control-plane") {
    const read = details.controlPlane?.reference?.read;

    return read?.state === "found" ? read.part : undefined;
  }

  const workers = part.kind === MACHINE_POOL_WORKERS.kind ? MACHINE_POOL_WORKERS : MACHINE_DEPLOYMENT_WORKERS;
  const found = parts[workers.list];

  return typeof found === "string"
    ? undefined
    : found.find(({ object }) => labelOf(object, workers.nameLabel) === part.name);
}

/** The control plane that the dry run of P7 goes to, at the version that the view read it. */
function checkedControlPlaneOf(
  details: ClusterDetails,
  index: ContextIndex,
  namespace: string,
): UpgradeFacts["controlPlane"] {
  const reference = details.controlPlane?.reference;

  if (reference?.read.state !== "found") return undefined;

  const { object } = reference.read.part;
  const resolution = index.objects.controlPlanes.get(`${reference.group}/${reference.kind}`)?.resolution;

  if (resolution?.state !== "resolved") return undefined;
  return {
    target: targetOf(object, namespace, resolution.plural, resolution.apiVersion),
    version: textOf(fieldsOf(object.spec)?.version) || null,
  };
}

function partOf(
  part: TopologyPart,
  found: Part | undefined,
  keptBack: UpgradePart["keptBack"],
  index: ContextIndex,
  namespace: string,
): UpgradePart {
  const machines = found === undefined ? undefined : machinesOf(part, found.object, index, namespace);
  const health = found?.status.health.health;
  const busy = found === undefined ? [] : BUSY.filter((name) => isDoing(found.status, name));

  return {
    role: part.role,
    kind: part.kind,
    name: part.name ?? "",
    absent: absentWordsOf(part),
    now: part.versions?.text,
    count: machines?.length ?? countOf(fieldsOf(found?.object.spec)?.replicas),
    machines,
    way: wayOf(part, found?.object),
    keptBack,
    unwell: health === undefined || health === "none" || health === "Healthy" ? undefined : health,
    busy: busy.length === 0 ? undefined : listed(busy.map((name) => name.toLowerCase())),
    paused: found !== undefined && (isDoing(found.status, "Paused") || areRolloutsPaused(part, found.object)),
  };
}

/**
 * Whether the rollouts of a MachineDeployment are paused. By the field, since the model has an activity for it only while
 * some of its Machines are not up to date, and it is the upgrade that makes them so.
 */
function areRolloutsPaused({ kind }: TopologyPart, object: KubeObjectData): boolean {
  return kind === MACHINE_DEPLOYMENT_WORKERS.kind && fieldsOf(object.spec)?.paused === true;
}

function absentWordsOf({ object }: TopologyPart): string | undefined {
  switch (object.state) {
    case "no-object":
      return TOPOLOGY_WORDS.noObject;
    case "not-read":
      return `${REPLICA_WORDS.notRead} ${object.why}`;
    default:
      return undefined;
  }
}

/** The names of the Machines that a part controls, by their owners; undefined for a MachinePool that has none. */
function machinesOf(
  { role, kind }: TopologyPart,
  object: KubeObjectData,
  index: ContextIndex,
  namespace: string,
): readonly string[] | undefined {
  const machines: readonly KubeObjectData[] | InputState =
    role === "workers" && kind === MACHINE_DEPLOYMENT_WORKERS.kind
      ? controlledSetsOf(index, object, namespace).machines
      : controlledMachinesOf(index, object, groupOf(textOf(object.apiVersion) ?? ""), namespace);

  if (typeof machines === "string" || (machines.length === 0 && kind === MACHINE_POOL_WORKERS.kind)) return undefined;
  return machines.map((machine) => nameOf(machine) ?? "").sort(compareText);
}

function wayOf({ role, kind }: TopologyPart, object: KubeObjectData | undefined): PartWay {
  const strategy = fieldsOf(fieldsOf(fieldsOf(object?.spec)?.rollout)?.strategy);
  const limits = fieldsOf(strategy?.rollingUpdate);

  if (role === "control-plane") {
    return isKubeadmControlPlane(groupOf(textOf(object?.apiVersion) ?? ""), kind ?? "")
      ? { by: "kubeadm", newFirst: !/^0+%?$/.test(amountOf(limits?.maxSurge) ?? "") }
      : { by: "provider" };
  }
  if (kind === MACHINE_POOL_WORKERS.kind) return { by: "pool" };
  if (strategy?.type === "OnDelete") return { by: "on-delete" };

  // As the section Rollout of its details writes them (SPEC-0009, P9).
  const words = MACHINE_DEPLOYMENT_DETAIL_WORDS;
  const surge = amountOf(limits?.maxSurge) ?? NOT_AVAILABLE;
  const unavailable = amountOf(limits?.maxUnavailable) ?? NOT_AVAILABLE;

  return { by: "rolling", limits: `${words.maxSurge} ${surge}, ${words.maxUnavailable} ${unavailable}` };
}

/** The class from the one GET of the dialog: the versions that it lists and whether it names an extension, no more. */
export function upgradeClassOf(read: ObjectRead): UpgradeClass {
  switch (read.state) {
    case "found":
      return fieldsOf(read.object) === undefined ? { state: "not-read" } : versionsOfClass(read.object);
    case "not-found":
      return { state: "not-there" };
    case "not-read":
      return { state: "not-read" };
  }
}

/** The form for a class, the one of the view or the one that the dialog read. */
export function upgradeFormOf(upgrading: Upgrading, clusterClass: UpgradeClass): UpgradeForm {
  const from = upgrading.state === "none" ? undefined : (upgrading.from ?? undefined);

  // What an open confirmation has left of a Cluster with no version of now: a field, and why nothing can be asked.
  if (from === undefined) return { state: "text", hint: "" };
  if (clusterClass.state === "reading") return { state: "reading" };
  if (clusterClass.state !== "found") return { state: "text", hint: UPGRADE_WORDS.hintOfNotRead(from) };
  if (clusterClass.versions.length > 0) {
    return {
      state: "choice",
      choices: upgradeTargetsOf(from, clusterClass.versions).map((version) => ({
        version,
        off: whyChoiceOff(upgradePlanOf({ now: from, to: version, source: sourceOf(clusterClass), workers: false })),
      })),
    };
  }
  return {
    state: "text",
    hint: clusterClass.extension ? UPGRADE_WORDS.hintOfExtension(from) : UPGRADE_WORDS.hint(from, nextMinorOf(from)),
  };
}

function whyChoiceOff(plan: UpgradePlan): string | undefined {
  if (plan.state !== "refused") return undefined;
  return plan.because === "minor-missing" ? UPGRADE_WORDS.minorMissing(plan.missing) : UPGRADE_WORDS.noStep;
}

/** Who makes the plan (F6): the extension before the list, which still gives the choices (F5). */
function sourceOf(clusterClass: Exclude<UpgradeClass, { readonly state: "reading" }>): PlanSource {
  if (clusterClass.state !== "found") return { state: "not-read" };
  if (clusterClass.extension) return { state: "extension" };
  return clusterClass.versions.length > 0 ? { state: "list", versions: clusterClass.versions } : { state: "one-step" };
}

function nextMinorOf(from: string): string {
  const version = parseKubernetesVersion(from);

  return version.state === "known" ? `v${version.major}.${version.minor + 1}` : NOT_AVAILABLE;
}

/** The version that the form asks: what is typed with its "v", or the choice, which is chosen when it is one alone. */
export function versionAskedIn(form: UpgradeForm, input: string): string {
  const typed = input.trim();

  switch (form.state) {
    case "reading":
      return "";
    case "choice": {
      const [only, ...others] = form.choices;

      return typed === "" && only !== undefined && others.length === 0 && only.off === undefined ? only.version : typed;
    }
    case "text":
      return typed === "" || typed.startsWith("v") ? typed : `v${typed}`;
  }
}

/** What an input comes to: the first case of "What the form refuses" that holds, else its plan. */
function askedOf(upgrading: Offered, clusterClass: UpgradeClass, input: string): Asked {
  const { from, facts } = upgrading;
  const refused = (why: string): Asked => ({ state: "refused", why });

  if (clusterClass.state === "reading") return { state: "reading" };
  // As the button says them, for a class that the dialog read (P2).
  if (clusterClass.state === "not-there") return refused(UPGRADE_WORDS.classNotThere);

  const form = upgradeFormOf(upgrading, clusterClass);
  const version = versionAskedIn(form, input);

  if (form.state === "choice") {
    if (form.choices.length === 0) return refused(UPGRADE_WORDS.noLaterVersion(from));

    const choice = form.choices.find((each) => each.version === version);

    if (choice === undefined) return refused(UPGRADE_WORDS.chooseOne);
    if (choice.off !== undefined) return refused(choice.off);
  } else {
    const order = compareKubernetesVersions(parseKubernetesVersion(version), parseKubernetesVersion(from));

    if (order === "unknown") return refused(UPGRADE_WORDS.notWhole);
    if (order === "equal") return refused(UPGRADE_WORDS.unchanged);
    if (order === "before") return refused(UPGRADE_WORDS.before(from));
    // It differs by its build metadata alone, which a list would not take (F8).
    if (clusterClass.state === "not-read" && orderWithoutBuild(version, from) === "equal") {
      return refused(UPGRADE_WORDS.buildNotKnown);
    }
  }

  const plan = upgradePlanOf({
    now: from,
    to: version,
    source: sourceOf(clusterClass),
    workers: facts.parts.some(({ role }) => role === "workers"),
  });

  // Of the text field alone: a choice says it by itself.
  if (plan.state === "refused") return refused(UPGRADE_WORDS.tooFar(nextMinorOf(from)));
  return { state: "accepted", version, plan };
}

/** The plan of the version that the form asks; undefined while the form refuses it. */
export function planAskedOf(upgrading: Upgrading, clusterClass: UpgradeClass, input: string): UpgradePlan | undefined {
  if (upgrading.state !== "offered") return undefined;

  const asked = askedOf(upgrading, clusterClass, input);

  return asked.state === "accepted" ? asked.plan : undefined;
}

/** What the upgrade writes, checks and says for an input (P4, P7 to P9), and why it is refused (P2, P3). */
export function upgradeActionOf(upgrading: Upgrading, clusterClass: UpgradeClass, input: string): UpgradeAction {
  const nothing: UpgradeAction = {
    writes: [],
    then: [],
    others: [],
    othersTitle: UPGRADE_WORDS.others,
    notUndone: [],
    confirm: UPGRADE_WORDS.button,
    accepted: "",
    acceptedLate: "",
  };

  if (upgrading.state === "none") {
    switch (upgrading.because) {
      case "gone":
        return { ...nothing, gone: UPGRADE_WORDS.gone };
      case "deleting":
        return { ...nothing, problem: UPGRADE_WORDS.deleting };
    }
  }

  const { object, target, from } = upgrading;
  const { name } = object;
  // Beside a problem any version will do: the confirmation lists no write then, and follows the value of now with it.
  const typed = versionAskedIn(upgradeFormOf(upgrading, clusterClass), input) || (from ?? "");
  const written = (paused: boolean | null): UpgradeAction => ({
    ...nothing,
    writes: [
      {
        verb: "patch",
        target,
        // A pause would lock the version in, and start nothing (F4). One that comes after it takes nothing back.
        guards: [{ path: "/spec/paused", value: paused, toEnter: true }],
        path: "/spec/topology/version",
        label: "spec.topology.version",
        from,
        to: typed,
        noun: "version",
      },
    ],
    accepted: UPGRADE_WORDS.accepted(typed, name),
    acceptedLate: UPGRADE_WORDS.acceptedLate(typed, name),
  });

  if (upgrading.state === "off") return { ...written(null), problem: upgrading.why };

  const { facts, paused } = upgrading;
  const offered: UpgradeAction = {
    ...written(paused),
    others: facts.writer === undefined ? [] : [UPGRADE_WORDS.lastManager(facts.writer, upgrading.from)],
  };
  const asked = askedOf(upgrading, clusterClass, input);

  if (asked.state === "reading") return { ...offered, waiting: UPGRADE_WORDS.readingClass };
  if (asked.state === "refused") return { ...offered, problem: asked.why };

  const { version, plan } = asked;
  const steps = plan.state === "steps" ? plan.steps : [];
  const lines = lookFirstOf(upgrading, version, plan);

  return {
    ...offered,
    ...checkOf(facts, steps),
    ...(lines.length === 0 ? {} : { lists: [{ title: UPGRADE_WORDS.lookFirst, tone: "warning", lines }] }),
    then: thenOf(facts, steps),
    notUndone: [UPGRADE_WORDS.notBack(upgrading.from), UPGRADE_WORDS.stopsThere(version), UPGRADE_WORDS.pauseStops],
    // What P9 names: another version, another step or another line clears the box.
    acknowledge: {
      label: UPGRADE_WORDS.acknowledge,
      of: JSON.stringify([upgrading.from, version, steps.map((step) => `${step.of} ${step.version}`), lines]),
    },
    confirm: UPGRADE_WORDS.confirm(version),
  };
}

/** The dry run of the first step on the control plane, with its words (P7); nothing with no step or no control plane. */
function checkOf(
  { controlPlane }: UpgradeFacts,
  [first]: readonly PlanStep[],
): Pick<UpgradeAction, "check" | "checkWords"> {
  if (controlPlane === undefined || first === undefined) return {};
  return {
    check: {
      verb: "patch",
      target: controlPlane.target,
      guards: [],
      path: "/spec/version",
      label: "spec.version",
      from: controlPlane.version,
      to: first.version,
      noun: "version",
    },
    checkWords: {
      checking: UPGRADE_WORDS.checking,
      refused: UPGRADE_WORDS.checkRefused,
      notChecked: { before: UPGRADE_WORDS.notCheckedBefore, after: UPGRADE_WORDS.notCheckedAfter(first.version) },
    },
  };
}

/** "Look at this first" (P8), in the order of its table. */
function lookFirstOf({ from, facts }: Offered, version: string, plan: UpgradePlan): string[] {
  const { parts, controlPlane } = facts;
  const lines: string[] = [];
  const owner = parts.find(({ role }) => role === "control-plane");
  const workers = parts.filter(({ role }) => role === "workers");
  // An entry that is kept back is not replaced: nothing of its replacement is said of it.
  const going = workers.filter(({ keptBack }) => keptBack === undefined);

  if (owner?.unwell !== undefined) {
    // How it replaces a Machine is known of a KubeadmControlPlane alone (F10).
    lines.push(
      owner.way.by === "kubeadm"
        ? UPGRADE_WORDS.controlPlaneUnwell(owner.unwell)
        : UPGRADE_WORDS.otherControlPlaneUnwell(owner.unwell),
    );
  }
  if (owner?.busy !== undefined) lines.push(UPGRADE_WORDS.controlPlaneBusy(owner.busy));
  for (const [health, group] of groupedBy(going, ({ unwell }) => unwell)) {
    lines.push(UPGRADE_WORDS.partUnwell(namesOf(group), group.length > 1, health));
  }
  // The control plane by its kind too: its name can be that of an entry.
  if (owner?.paused) lines.push(UPGRADE_WORDS.partPaused(`${owner.kind} ${owner.name}`, false));

  // One that is kept back never takes its turn, and one with no Machine is done with it at once: nothing waits for them.
  const isWaitedFor = ({ keptBack, count }: UpgradePart) => keptBack === undefined && count !== 0;
  const paused = workers.filter((part) => part.paused);
  const holding = paused.filter(isWaitedFor);
  const alone = paused.filter((part) => !isWaitedFor(part));

  if (holding.length > 0) lines.push(UPGRADE_WORDS.partPaused(namesOf(holding), holding.length > 1));
  if (alone.length > 0) lines.push(UPGRADE_WORDS.partPausedAlone(namesOf(alone), alone.length > 1));
  if (facts.failing) lines.push(UPGRADE_WORDS.topologyFailing);
  if (facts.unreachable && workers.some(({ kind }) => kind === MACHINE_POOL_WORKERS.kind)) {
    lines.push(UPGRADE_WORDS.unreachable);
  }
  if (plan.state === "not-known") {
    lines.push(
      plan.because === "extension"
        ? UPGRADE_WORDS.extensionChecksNothing(version)
        : UPGRADE_WORDS.notCheckedFirst("the ClusterClass", version),
    );
  }

  const steps = plan.state === "steps" ? plan.steps : [];

  if (controlPlane === undefined && steps.length > 0) {
    lines.push(UPGRADE_WORDS.notCheckedFirst("the control plane", steps[0].version));
  }
  lines.push(...keptBackLinesOf(from, workers, steps));

  const onDelete = going.filter(({ way }) => way.by === "on-delete");

  if (onDelete.length > 0) lines.push(UPGRADE_WORDS.replacedOnDelete(namesOf(onDelete), onDelete.length > 1));
  lines.push(...facts.holdingKeys.map(UPGRADE_WORDS.startHeld), ...facts.unsafeKeys.map(UPGRADE_WORDS.checksOff));
  return lines;
}

/** The entries that stay at their version: one line for each kind, version and reason (F2, F9). */
function keptBackLinesOf(from: string, workers: readonly UpgradePart[], steps: readonly PlanStep[]): string[] {
  const stops = steps.filter((step) => step.of === "workers");
  const groups = groupedBy(workers, ({ keptBack, kind, now }) =>
    keptBack === undefined ? undefined : JSON.stringify([kind, now ?? from, whyKept(keptBack)]),
  );

  return groups.map(([, group]) => {
    const [{ keptBack, kind, now }] = group;
    const several = group.length > 1;
    const stays = UPGRADE_WORDS.keptBack(
      namesOf(group),
      several,
      now ?? from,
      keptBack === undefined ? "" : whyKept(keptBack),
      kind === MACHINE_DEPLOYMENT_WORKERS.kind,
    );

    // Before the last step the control plane waits for all of them, these included.
    return stops.length > 1 ? `${stays} ${UPGRADE_WORDS.controlPlaneWaits(several, stops[0].version)}` : stays;
  });
}

/** The parts by what `keyOf` says of each, in their order; one of which it says nothing is left out. */
function groupedBy(
  parts: readonly UpgradePart[],
  keyOf: (part: UpgradePart) => string | undefined,
): (readonly [string, UpgradePart[]])[] {
  const groups = new Map<string, UpgradePart[]>();

  for (const part of parts) {
    const key = keyOf(part);

    if (key !== undefined) groups.set(key, [...(groups.get(key) ?? []), part]);
  }
  return [...groups];
}

function namesOf(parts: readonly UpgradePart[]): string {
  const names = parts.map(({ name }) => name);

  return names.length > NAMES_SHOWN
    ? UPGRADE_WORDS.more(names.slice(0, NAMES_SHOWN).join(", "), names.length - NAMES_SHOWN)
    : listed(names);
}

function listed(words: readonly string[]): string {
  return words.length < 2 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** What happens then, each line only while its case holds. */
function thenOf({ parts, concurrency }: UpgradeFacts, steps: readonly PlanStep[]): string[] {
  const owner = parts.find(({ role }) => role === "control-plane");
  const workers = parts.filter(({ role }) => role === "workers");
  const going = workers.filter(({ keptBack }) => keptBack === undefined);
  const kinds = [MACHINE_DEPLOYMENT_WORKERS.kind, MACHINE_POOL_WORKERS.kind].filter((kind) =>
    workers.some((part) => part.kind === kind),
  );
  const lines: string[] = [];

  if (steps.length > 1) lines.push(UPGRADE_WORDS.eachStepWaits);
  if (going.length > 0) {
    lines.push(
      UPGRADE_WORDS.workersGo(
        listed(kinds.map((kind) => (concurrency === 1 ? `one ${kind}` : `${concurrency} ${kind}s`))),
      ),
    );
  }
  if (owner?.way.by === "kubeadm" || going.some(({ way }) => way.by === "rolling")) lines.push(UPGRADE_WORDS.drained);
  lines.push(
    kinds.includes(MACHINE_DEPLOYMENT_WORKERS.kind)
      ? UPGRADE_WORDS.noOtherChangeNorMachine
      : UPGRADE_WORDS.noOtherChange,
  );
  if (owner?.way.by === "kubeadm" && owner.count === 1) lines.push(UPGRADE_WORDS.oneMachine);
  return lines;
}

/** The plan and the rows of the parts for an input; undefined when there is nothing to show. */
export function upgradePreviewOf(
  upgrading: Upgrading,
  clusterClass: UpgradeClass,
  input: string,
): UpgradePreview | undefined {
  if (upgrading.state !== "offered") return undefined;

  const asked = askedOf(upgrading, clusterClass, input);

  if (asked.state !== "accepted") return undefined;

  const { plan, version } = asked;
  const steps = plan.state === "steps" ? plan.steps : [];
  const isExtension = plan.state === "not-known" && plan.because === "extension";

  return {
    steps: steps.map((step) => ({
      part: step.of === "control-plane" ? UPGRADE_WORDS.controlPlane : UPGRADE_WORDS.workers,
      version: step.version,
    })),
    noSteps: steps.length > 0 ? undefined : isExtension ? UPGRADE_WORDS.stepsOfExtension : UPGRADE_WORDS.stepsNotRead,
    rows: upgrading.facts.parts.map((part) => ({
      key: `${part.kind ?? part.role}/${part.name}`,
      part: part.kind === undefined ? UPGRADE_WORDS.controlPlane : `${part.kind} ${part.name}`,
      now: part.absent ?? part.now ?? NOT_AVAILABLE,
      count: part.count === undefined ? NOT_AVAILABLE : String(part.count),
      names: part.machines === undefined || part.machines.length === 0 ? undefined : part.machines,
      happens: happensTo(part, steps),
    })),
    notKnown: UPGRADE_WORDS.notKnown(version),
  };
}

/** What happens to a part, at the steps of its side ("What happens"). */
function happensTo({ role, way, keptBack, absent }: UpgradePart, steps: readonly PlanStep[]): string {
  if (keptBack !== undefined) return UPGRADE_WORDS.stays(whyKept(keptBack));
  // Its limits, and how its control plane replaces a Machine, are in the object that the view does not have.
  if (absent !== undefined) return NOT_AVAILABLE;

  const numbers = steps.flatMap((step, at) => (step.of === role ? [at + 1] : []));
  const named = numbers.length === 0 ? undefined : UPGRADE_WORDS.steps(numbers);
  const replaced = named === undefined ? UPGRADE_WORDS.replaced : UPGRADE_WORDS.replacedAt(named);

  switch (way.by) {
    case "kubeadm":
      return `${replaced}, ${way.newFirst ? UPGRADE_WORDS.newFirst : UPGRADE_WORDS.oldFirst}`;
    case "rolling":
      return `${replaced}, ${way.limits}`;
    case "provider":
      return named === undefined ? UPGRADE_WORDS.ofProvider : `${UPGRADE_WORDS.at(named)} ${UPGRADE_WORDS.ofProvider}`;
    case "on-delete":
      return UPGRADE_WORDS.onDelete;
    case "pool":
      return UPGRADE_WORDS.ofPool;
  }
}

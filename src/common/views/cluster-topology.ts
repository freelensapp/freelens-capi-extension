/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Topology of the details of a Cluster (SPEC-0004, "The details", 5; SPEC-0012, P11, P12), as pure functions
// of the details of the Cluster, of its parts and of the reads of the view: its class with the health of it, whether the
// topology is reconciled, the version asked, the upgrade as its stages while one is on, the parts, the control plane
// first, the names of the variables and the pending hooks. Every health, activity and tone comes from the status model;
// the state of a stage is a word with no tone, and the view computes no plan and gives no reason why a part waits but
// what a user wrote in the topology (P12).

import { PENDING_HOOKS_ANNOTATION, parseListAnnotation } from "../parsers/list-annotation";
import { activityCell, controlPlaneUnitOf, healthCell } from "./cluster-cells";
import { messageLines, parsedTimeOf, UNREAD_WORDS, weightTone } from "./cluster-details";
import { inputStateOf } from "./context";
import { annotationOf, countOf, fieldsOf, labelOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { holdsOf } from "./read-state";
import { classReferenceOf } from "./references";
import {
  MACHINE_DEPLOYMENT_WORKERS,
  MACHINE_POOL_WORKERS,
  reportedVersions,
  versionsDiffer,
  versionsOf,
  versionText,
} from "./replica-cells";
import { addressOf } from "./tree-address";
import { definedVariableNamesOf, overrideNamesOf, variableNamesOf } from "./variable-names";
import { CLUSTER_CLASS_WORDS, MACHINE_WORDS, REPLICA_WORDS, TOPOLOGY_WORDS } from "./words";

import type { ClusterObject, ConditionsResult, KubeObjectData } from "../status/index";
import type { ActivityCell, HealthCell, Mark, Time, Tone } from "./cluster-cells";
import type { Answer, ClusterDetails, MessageLineView } from "./cluster-details";
import type { ClusterParts, ContextIndex, InputState, Part } from "./context";
import type { Fields } from "./objects";
import type { ReadsState } from "./read-state";
import type { ClassReference } from "./references";
import type { CountersWord } from "./replica-cells";

// Why something shows no value: the words after "Not read.", and the message of each answer that refused the read.
export interface NotRead {
  readonly why: string;
  readonly messages: readonly string[];
}

// The class of the topology (P11): its name, its namespace when it is not that of the Cluster, its node in the tree of
// the Cluster (SPEC-0005, P5), and how the view read it.
export interface TopologyClass {
  readonly name: string;
  readonly namespace: string | undefined;
  readonly node: string;
  readonly read:
    | { readonly state: "found"; readonly health: HealthCell }
    | { readonly state: "pending" }
    // The words that say in which namespace, which was read, the class is not.
    | { readonly state: "not-found"; readonly words: string }
    | ({ readonly state: "not-read" } & NotRead);
}

// Whether the topology is reconciled (P11), with the tone of the weight of the condition, undefined when the Cluster has
// not written it. The instant of its transition and the lines of its message are those of a condition that is not
// `True`: a Yes holds its own instant, and shows no message.
export interface TopologyReconciled {
  readonly answer: Answer;
  readonly tone: Tone | undefined;
  readonly since: Time | undefined;
  readonly lines: readonly MessageLineView[];
}

// The version asked, and the versions that the class lists, as written, undefined when the view did not read the class
// or the class lists none; `asked` marks the version asked, which the view says by a word (P11).
export interface VersionAsked {
  readonly version: string | undefined;
  readonly allowed: readonly { readonly version: string; readonly asked: boolean }[] | undefined;
}

// The versions of a part (P11): what its cell says, the version wanted alone or "wanted <a>, reported <b>" with the
// number of each, and the lines of its tooltip, each number in the word of what it counts.
export interface PartVersions {
  readonly text: string;
  readonly tooltip: readonly string[];
}

// The state of the stage of a part (P12), with its words and its tooltip; a part whose kind was not read has none.
export type StageState = "no-object" | "in-progress" | "done" | "at-step" | "not-yet";

export interface PartStage {
  readonly state: StageState;
  readonly words: string;
  readonly tooltip: string | undefined;
}

// The object of a part, as the view found it: the node of the tree that its name opens, or, for a control plane of a
// provider, the address of its details of the host, as the reference of the details of the Cluster gives them; with the
// marks that the model gives it, which wait while `pending`.
export interface PartObject {
  readonly state: "found";
  readonly node: string | undefined;
  readonly selfLink: string | undefined;
  readonly pending: boolean;
  readonly health: HealthCell;
  readonly activity: ActivityCell;
}

// A part of the topology (P11): the control plane, then the entries of the MachineDeployments and of the MachinePools.
export interface TopologyPart {
  readonly role: "control-plane" | "workers";
  // The kind of its object; undefined for a control plane whose Cluster names none yet.
  readonly kind: string | undefined;
  // The name of the object of the control plane, or of the entry of the workers; undefined as the kind.
  readonly name: string | undefined;
  // The class of an entry of the workers; undefined for the control plane, whose N/A has a tooltip.
  readonly className: string | undefined;
  // The replicas that the topology sets; undefined when it sets none.
  readonly replicas: number | undefined;
  // "no-object" is said of a kind that was read, and of a control plane that the Cluster does not name yet.
  readonly object:
    | PartObject
    | { readonly state: "pending" }
    | { readonly state: "no-object" }
    | ({ readonly state: "not-read" } & NotRead);
  // Undefined with no object found.
  readonly versions: PartVersions | undefined;
  // The `version` of the entry, at Cluster API v1.15 (P11; fact 16).
  readonly pinned: string | undefined;
  // The marks of the annotations of the entry, with what each asks of the controller.
  readonly marks: readonly { readonly word: string; readonly tooltip: string }[];
  // The nearest entry before it, of its kind, that holds the sequence.
  readonly heldBy: string | undefined;
  readonly overrideNames: readonly string[];
  // Undefined while no upgrade is on, while its object is pending and for a part whose kind was not read.
  readonly stage: PartStage | undefined;
}

// The headline of an upgrade (P12): the activity Upgrading of the model, its Unknown when it leaves the upgrade unread,
// or none, "Not reported as upgrading"; pending while an input of the model of the Cluster loads.
export type UpgradeHeadline =
  | { readonly state: "upgrading"; readonly mark: Mark; readonly since: Time | undefined }
  | { readonly state: "unknown"; readonly mark: Mark }
  | { readonly state: "not-reported" }
  | { readonly state: "pending" };

// An upgrade that is on (P12): its headline, the versions still to apply, the step and the concurrency, each undefined
// when the Cluster carries no annotation of it.
export interface TopologyUpgrade {
  readonly headline: UpgradeHeadline;
  readonly controlPlanePlan: readonly string[];
  readonly workersPlan: readonly string[];
  readonly step: string | undefined;
  readonly concurrency: string | undefined;
}

// The hooks that the Cluster waits to call, undefined when the annotation holds no list (SPEC-0001, R3.22).
export type PendingHooks = readonly { readonly name: string; readonly known: boolean }[] | undefined;

export interface TopologySection {
  readonly topologyClass: TopologyClass;
  readonly reconciled: TopologyReconciled;
  readonly version: VersionAsked;
  // Undefined while no upgrade is on.
  readonly upgrade: TopologyUpgrade | undefined;
  readonly parts: readonly TopologyPart[];
  // The names that the Cluster sets, and those of its class that it does not, undefined when the view did not read the
  // class (P1).
  readonly variableNames: readonly string[];
  readonly unsetNames: readonly string[] | undefined;
  readonly hooks: PendingHooks;
}

// The annotations of a Cluster that say the step of its upgrade and how many of its workers upgrade at once
// (api/core/v1beta2/common_types.go:39-41, 63-65), and the two of an entry of the workers that keep it, or it and those
// after it, at their version (SPEC-0012, facts 12 and 13).
export const UPGRADE_STEP = "topology.internal.cluster.x-k8s.io/upgrade-step";
const UPGRADE_CONCURRENCY = "topology.cluster.x-k8s.io/upgrade-concurrency";
const DEFER_UPGRADE = "topology.cluster.x-k8s.io/defer-upgrade";
const HOLD_SEQUENCE = "topology.cluster.x-k8s.io/hold-upgrade-sequence";

// The two kinds of workers of a topology, in the order of the rows (P12), with the word of what the numbers of their
// versions count: the Machines of a MachineDeployment, and the replicas of a MachinePool, whose infrastructure pool,
// which says whether it has Machines, the details of a Cluster do not read (SPEC-0010, P4).
const WORKERS = [
  { ...MACHINE_DEPLOYMENT_WORKERS, kind: "MachineDeployment", unit: "Machines" },
  { ...MACHINE_POOL_WORKERS, kind: "MachinePool", unit: "replicas" },
] as const;

type Workers = (typeof WORKERS)[number];

// A text that is not empty: a version or a name that is empty is one that is not written.
function writtenOf(value: unknown): string | undefined {
  return textOf(value) || undefined;
}

// Why a kind was not read in a namespace, with the message of each answer that refused it there.
function notRead(reads: ReadsState, key: string | undefined, namespace: string, why: string): NotRead {
  const holds = key === undefined ? undefined : holdsOf(reads, key, namespace);
  const failures = [...(holds?.load?.failures ?? []), ...(holds?.refresh?.failures ?? [])];

  return { why, messages: failures.map(({ message }) => message) };
}

// The class (P11), by its reference, in the namespace that the reference names: the words of UNREAD_WORDS that name the
// namespace of the Cluster are not said of it. Its marks wait for the controllers of the providers, from which the model
// takes Controller not available.
function classReadOf(reference: ClassReference, parts: ClusterParts, index: ContextIndex): TopologyClass["read"] {
  const { clusterClass } = parts;
  const { reads, clusterClasses } = index.objects;
  const namespace = reference.namespace ?? "";

  if (clusterClass === undefined || clusterClass === "pending") return { state: "pending" };
  if (clusterClass === "not-read") {
    return { state: "not-read", why: TOPOLOGY_WORDS.classOutside(namespace), messages: [] };
  }
  if (!("unread" in clusterClass)) {
    return clusterClass.pending || index.controllers.state === "pending"
      ? { state: "pending" }
      : { state: "found", health: healthCell(clusterClass.status, parts.row.controllersReadOnce) };
  }
  switch (clusterClass.unread) {
    case "not-found":
      return { state: "not-found", words: CLUSTER_CLASS_WORDS.notFoundIn(namespace) };
    case "kind-not-read":
      return {
        state: "not-read",
        ...notRead(reads, clusterClasses.key, namespace, TOPOLOGY_WORDS.classNotRead(namespace)),
      };
    default:
      return { state: "not-read", why: UNREAD_WORDS[clusterClass.unread], messages: [] };
  }
}

// Reconciled (P11), from `TopologyReconciled`: Yes when `True`; No when `False`, but for a reason that the release does
// not define, which weighs Unknown (SPEC-0003, P22) and reads Unknown as any other status does. The tone is that of the
// weight, which tells a failure from an upgrade in flight.
function reconciledOf(conditions: ConditionsResult): TopologyReconciled {
  const condition =
    conditions.state === "read" ? conditions.conditions.find(({ type }) => type === "TopologyReconciled") : undefined;

  if (condition === undefined) {
    return {
      answer: { answer: "Unknown", reason: undefined, written: false },
      tone: undefined,
      since: undefined,
      lines: [],
    };
  }

  const tone = weightTone(condition.weight);
  const since = parsedTimeOf(condition.lastTransitionTime);

  if (condition.status === "True") return { answer: { answer: "Yes", since }, tone, since: undefined, lines: [] };
  return {
    answer:
      condition.status === "False" && condition.weight !== "Unknown"
        ? { answer: "No", reason: condition.reason }
        : { answer: "Unknown", reason: condition.reason, written: true },
    tone,
    since,
    lines: messageLines(condition.parsedMessage),
  };
}

// The class of the Cluster, when the view read it.
function foundClassOf({ clusterClass }: ClusterParts): KubeObjectData | undefined {
  return clusterClass === undefined || typeof clusterClass === "string" || "unread" in clusterClass
    ? undefined
    : clusterClass.object;
}

function versionAskedOf(version: string | undefined, clusterClass: KubeObjectData | undefined): VersionAsked {
  const allowed = listOf(fieldsOf(clusterClass?.spec)?.kubernetesVersions).flatMap((entry) => {
    const text = writtenOf(entry);

    return text === undefined ? [] : [{ version: text, asked: text === version }];
  });

  return { version, allowed: allowed.length === 0 ? undefined : allowed };
}

// A part as the section reads it, before its stage: its row; the version asked of it, that of the topology or the one
// that its entry sets (P11); the version that its object asks, undefined with no object found or when it asks none; and
// whether its object is on its way to that version (P12).
interface PartRead {
  readonly row: Omit<TopologyPart, "stage">;
  readonly asked: string | undefined;
  readonly asks: string | undefined;
  readonly advancing: boolean;
}

function partObject(part: Part, node: string | undefined, selfLink: string | undefined): PartObject {
  return {
    state: "found",
    node,
    selfLink,
    pending: part.pending,
    health: healthCell(part.status),
    activity: activityCell(part.status),
  };
}

// The versions of a part (P11): the version that its object asks, and those that it reports when one of them is another
// (SPEC-0010, P5), in the order of the status, each with its number; a version with no number shows alone. For a control
// plane with no `status.versions`, its `status.version`, which has none (SPEC-0028, P11).
function versionsRead(
  object: KubeObjectData,
  asks: string | undefined,
  word: CountersWord,
  single: string | undefined,
): { readonly versions: PartVersions; readonly differ: boolean } {
  const { versions, noneWhy } = versionsOf(object, word);
  const list = reportedVersions(versions);
  const reported = list.length === 0 && single !== undefined ? [{ version: single, count: undefined }] : list;
  const differ = asks !== undefined && versionsDiffer(asks, reported);
  const textWith = (counted: CountersWord) => reported.map((entry) => versionText(entry, counted)).join(", ");

  return {
    differ,
    versions: {
      text:
        asks === undefined
          ? "N/A"
          : differ
            ? `${MACHINE_WORDS.wanted} ${asks}, ${MACHINE_WORDS.reported} ${textWith("pending")}`
            : asks,
      tooltip: [
        `Wanted: ${asks ?? REPLICA_WORDS.notSet}`,
        `Reported: ${reported.length === 0 ? `N/A, ${noneWhy}` : textWith(word)}`,
      ],
    },
  };
}

// The control plane of the topology (P11), which `spec.controlPlaneRef` names, as the details of the Cluster read it, by
// no label. It names no class, and the project reads no annotation on it.
function controlPlaneRead(
  cluster: ClusterObject,
  topology: Fields,
  details: ClusterDetails,
  parts: ClusterParts,
  version: string | undefined,
  overrideNames: readonly string[],
): PartRead {
  const reference = details.controlPlane?.reference;
  const row = {
    role: "control-plane",
    kind: reference?.kind,
    name: reference?.name,
    className: undefined,
    replicas: countOf(fieldsOf(topology.controlPlane)?.replicas),
    versions: undefined,
    pinned: undefined,
    marks: [],
    heldBy: undefined,
    overrideNames,
  } as const;
  const without = (object: TopologyPart["object"]): PartRead => ({
    row: { ...row, object },
    asked: version,
    asks: undefined,
    advancing: false,
  });

  if (reference === undefined) return without({ state: "no-object" });

  const { read } = reference;

  if (read.state === "pending") return without({ state: "pending" });
  if (read.state === "unread") {
    return without(
      read.reason === "not-found"
        ? { state: "no-object" }
        : { state: "not-read", why: UNREAD_WORDS[read.reason], messages: read.failures.map(({ message }) => message) },
    );
  }

  const { object, status } = read.part;
  const asks = writtenOf(fieldsOf(object.spec)?.version);
  const { versions } = versionsRead(
    object,
    asks,
    controlPlaneUnitOf(cluster, parts.controlPlane),
    writtenOf(fieldsOf(object.status)?.version),
  );

  return {
    row: { ...row, object: partObject(read.part, reference.node, reference.selfLink), versions },
    asked: version,
    asks,
    // The activity of the model alone, and no comparison of versions (P12).
    advancing:
      status.activities.state === "read" && status.activities.activities.some(({ name }) => name === "Upgrading"),
  };
}

// The objects of a kind of the workers, or why the view has none: a kind that the cluster does not serve, whose parts
// come as none (`poolsOf` of `context.ts`), is no kind that was read.
function workersFound(
  workers: Workers,
  parts: ClusterParts,
  index: ContextIndex,
  namespace: string,
): readonly Part[] | Exclude<TopologyPart["object"], PartObject> {
  const { reads, [workers.list]: kind } = index.objects;
  const found: readonly Part[] | InputState = parts[workers.list];

  if (inputStateOf(reads, kind.key, namespace) === "not-served") {
    return { state: "not-read", why: UNREAD_WORDS["not-served"], messages: [] };
  }
  if (typeof found !== "string") return found;
  if (found === "pending") return { state: "pending" };
  return { state: "not-read", ...notRead(reads, kind.key, namespace, UNREAD_WORDS["kind-not-read"]) };
}

// The entries of a kind of the workers (P11), in the order of the topology, each with its object by the label that names
// the entry (fact 9).
function workersRead(
  workers: Workers,
  topology: Fields,
  parts: ClusterParts,
  index: ContextIndex,
  version: string | undefined,
  overridden: ReadonlyMap<string, readonly string[]>,
): PartRead[] {
  const found = workersFound(workers, parts, index, namespaceOf(parts.row.cluster) ?? "");
  // The nearest entry of the kind that holds the sequence, among those before the one that is read (fact 12).
  let holder: string | undefined;

  return listOf(fieldsOf(topology.workers)?.[workers.list]).flatMap((entry): PartRead[] => {
    const fields = fieldsOf(entry);
    const name = writtenOf(fields?.name);

    if (fields === undefined || name === undefined) return [];

    const annotations = fieldsOf(fieldsOf(fields.metadata)?.annotations) ?? {};
    const holds = Object.hasOwn(annotations, HOLD_SEQUENCE);
    const before = holder;

    if (holds) holder = name;

    const pinned = writtenOf(fields.version);
    const asked = pinned ?? version;
    const part = "state" in found ? undefined : found.find(({ object }) => labelOf(object, workers.nameLabel) === name);
    const asks = part === undefined ? undefined : writtenOf(versionsOf(part.object, workers.unit).wanted);
    const read = part === undefined ? undefined : versionsRead(part.object, asks, workers.unit, undefined);

    return [
      {
        row: {
          role: "workers",
          kind: workers.kind,
          name,
          className: writtenOf(fields.class),
          replicas: countOf(fields.replicas),
          object:
            "state" in found
              ? found
              : part === undefined
                ? { state: "no-object" }
                : partObject(part, addressOf("cluster.x-k8s.io", workers.kind, nameOf(part.object) ?? ""), undefined),
          versions: read?.versions,
          pinned,
          marks: [
            ...(Object.hasOwn(annotations, DEFER_UPGRADE)
              ? [{ word: TOPOLOGY_WORDS.deferUpgrade, tooltip: TOPOLOGY_WORDS.deferUpgradeNote }]
              : []),
            ...(holds
              ? [{ word: TOPOLOGY_WORDS.holdSequence, tooltip: TOPOLOGY_WORDS.holdSequenceNote(workers.kind) }]
              : []),
          ],
          // Not of an entry whose object asks the version asked of it, which the project does not hold (P11), nor of one
          // that pins its version, which the project puts outside the sequence (SPEC-0012, "Notes and deviations").
          heldBy: part !== undefined && pinned === undefined && asks !== asked ? before : undefined,
          overrideNames: overridden.get(name) ?? [],
        },
        asked,
        asks,
        advancing: read?.differ ?? false,
      },
    ];
  });
}

// The versions of a plan of the status, as written (fact 13).
function planOf(status: unknown, part: "controlPlane" | "workers"): string[] {
  return listOf(fieldsOf(fieldsOf(status)?.[part])?.upgradePlan).flatMap(
    (entry) => writtenOf(fieldsOf(entry)?.version) ?? [],
  );
}

// The headline of an upgrade (P12), from the activities of the Cluster as its details show them. The model leaves the
// upgrade unread when `TopologyReconciled` is what it cannot read: its Unknown for another cause is no headline, and
// the words of that cause, which the mark can hold, are not said of the upgrade. A Cluster that is being deleted has no
// Unknown, whatever the condition holds, since the model reads no upgrade of it.
function headlineOf(details: ClusterDetails, parts: ClusterParts, reconciled: TopologyReconciled): UpgradeHeadline {
  if (parts.row.pending) return { state: "pending" };

  const upgrading = details.status.activities.find(({ activity }) => activity.name === "Upgrading");

  if (upgrading !== undefined) return { state: "upgrading", mark: upgrading.mark, since: upgrading.since };

  const unread = details.status.otherActivities.find(({ word }) => word === "Unknown");

  return reconciled.answer.answer !== "Unknown" || unread === undefined
    ? { state: "not-reported" }
    : { state: "unknown", mark: { ...unread, why: TOPOLOGY_WORDS.upgradeUnreadNote } };
}

// Whether an upgrade is on (P12): the model gives the Cluster the activity Upgrading, a plan of the status holds a
// version, or an object asks a version other than the one asked of its part. The version that an entry pins turns none on
// by itself: at Cluster API v1.15.1 the API has the field and the topology controller does not read it yet, so that an
// object there stays at the version of the topology (SPEC-0012, "Notes and deviations").
function upgradeOf(
  details: ClusterDetails,
  parts: ClusterParts,
  reconciled: TopologyReconciled,
  reads: readonly PartRead[],
): TopologyUpgrade | undefined {
  const { cluster } = parts.row;
  const { activities } = parts.row.status;
  const controlPlanePlan = planOf(cluster.status, "controlPlane");
  const workersPlan = planOf(cluster.status, "workers");
  const on =
    (activities.state === "read" && activities.activities.some(({ name }) => name === "Upgrading")) ||
    controlPlanePlan.length > 0 ||
    workersPlan.length > 0 ||
    reads.some(
      ({ row, asks, asked }) => row.pinned === undefined && asks !== undefined && asked !== undefined && asks !== asked,
    );

  return on
    ? {
        headline: headlineOf(details, parts, reconciled),
        controlPlanePlan,
        workersPlan,
        step: annotationOf(cluster, UPGRADE_STEP),
        concurrency: annotationOf(cluster, UPGRADE_CONCURRENCY),
      }
    : undefined;
}

// The stage of a part (P12), its five states tested in the order of the spec; none for a part whose kind is loading or
// was not read.
function stageOf({ row, asks, asked, advancing }: PartRead, step: string | undefined): PartStage | undefined {
  const workers = row.role === "workers";

  if (row.object.state === "no-object") {
    return { state: "no-object", words: TOPOLOGY_WORDS.noObject, tooltip: undefined };
  }
  if (row.object.state !== "found") return undefined;
  if (advancing) {
    return {
      state: "in-progress",
      words: TOPOLOGY_WORDS.inProgress,
      tooltip: workers
        ? TOPOLOGY_WORDS.inProgressNote[row.kind === "MachinePool" ? "MachinePool" : "MachineDeployment"]
        : undefined,
    };
  }
  if (asks !== undefined && asks === asked) return { state: "done", words: TOPOLOGY_WORDS.done, tooltip: undefined };
  if (asks !== undefined && asks === step) {
    return { state: "at-step", words: TOPOLOGY_WORDS.atStep(asks), tooltip: undefined };
  }
  return {
    state: "not-yet",
    words: TOPOLOGY_WORDS.notYet,
    // The count of the parts that upgrade at once is not said of an entry that pins its version, outside the sequence.
    tooltip: workers && row.pinned === undefined ? TOPOLOGY_WORDS.notYetNote : undefined,
  };
}

function pendingHooksOf(cluster: ClusterObject): PendingHooks {
  const annotations = fieldsOf(metadataOf(cluster)?.annotations);
  const hooks = parseListAnnotation(
    PENDING_HOOKS_ANNOTATION,
    annotations !== undefined && Object.hasOwn(annotations, PENDING_HOOKS_ANNOTATION)
      ? annotations[PENDING_HOOKS_ANNOTATION]
      : undefined,
  );

  return hooks.state === "read" ? hooks.items : undefined;
}

// The section Topology of a Cluster, from its details, its parts and the reads of the view; undefined for a Cluster with
// no topology, or whose topology names no class.
export function topologySectionOf(
  details: ClusterDetails,
  parts: ClusterParts,
  index: ContextIndex,
): TopologySection | undefined {
  const { cluster, conditions } = parts.row;
  const topology = fieldsOf(fieldsOf(cluster.spec)?.topology);
  const reference = classReferenceOf(cluster);

  if (topology === undefined || reference === undefined) return undefined;

  const classNamespace = reference.elsewhere ? reference.namespace : undefined;
  const clusterClass = foundClassOf(parts);
  const version = writtenOf(topology.version);
  const reconciled = reconciledOf(conditions);
  const overridden = overrideNamesOf(cluster);
  const reads = [
    controlPlaneRead(cluster, topology, details, parts, version, overridden.controlPlane),
    ...WORKERS.flatMap((workers) => workersRead(workers, topology, parts, index, version, overridden[workers.list])),
  ];
  const upgrade = upgradeOf(details, parts, reconciled, reads);
  const { variableNames } = variableNamesOf(cluster);

  return {
    topologyClass: {
      name: reference.name,
      namespace: classNamespace,
      node: addressOf("cluster.x-k8s.io", "ClusterClass", reference.name, classNamespace),
      read: classReadOf(reference, parts, index),
    },
    reconciled,
    version: versionAskedOf(version, clusterClass),
    upgrade,
    parts: reads.map((read) => ({
      ...read.row,
      stage: upgrade === undefined ? undefined : stageOf(read, upgrade.step),
    })),
    variableNames,
    unsetNames:
      clusterClass === undefined
        ? undefined
        : definedVariableNamesOf(clusterClass).filter((name) => !variableNames.includes(name)),
    hooks: pendingHooksOf(cluster),
  };
}

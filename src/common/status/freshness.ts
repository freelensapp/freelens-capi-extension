/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The marks of freshness (SPEC-0003, "Freshness"; SPEC-0001, H1): the causes for which a health is stale. A stale
// health keeps its value, and each mark stands next to it, with the time it began when the project wrote one.
//
// - Paused: the `Paused` condition is `True`, or the pause is requested, as the controllers of the kind honour the
//   request (P19). The pause is also the cause of the generation that its controllers do not observe meanwhile
//   (SPEC-0001, R2.2 and R2.5), so a paused object carries no mark of an older generation: the pause is its own cause.
//   A paused ClusterClass whose generation is not observed still holds the topology of its Clusters, which its mark
//   Paused says (P8; core/reconcilers/topology/cluster/cluster_controller.go:343-353).
// - Older generation: the generation that the status describes is below `metadata.generation`; for a ClusterClass,
//   the mark says that the topology of its Clusters is not reconciled until the class is, and a class with a status
//   that holds no generation, whose first reconcile never succeeded, reads as observed at 0 (P8).
// - Controller not available: the view says so in `controllers`, from the Deployments of the provider, else from the
//   object of the operator for the provider, with the reason (P24, as amended by SPEC-0006); with no evidence the
//   result notes it and marks nothing.
// - Workload cluster unreachable: the `RemoteConnectionProbe` of the Cluster is `False` while its
//   `ControlPlaneInitialized` is `True`, for the kinds whose conditions follow the workload cluster (P25).
// - CA not injected: an ExtensionConfig that is not paused asks its controller to copy its CA from a Secret, by its
//   annotation, and holds no bundle, so the controller runs no discovery and its status is not written (SPEC-0015,
//   P12). A later copy that fails leaves no trace in the object, and nothing marks it.

import { bundleSet, ENDPOINT_FIELD } from "../parsers/extension-config";
import { parseTime } from "../parsers/time";
import { EXTENSION_CONFIG_RULE } from "./cluster-class";
import { conditionOf, weighConditions } from "./conditions";
import { fieldOf, isFields, readCount, readEntry, readFields, readFlag, UNREADABLE } from "./fields";
import { summaryTypeOf } from "./health";
import { claimClusterName } from "./ip-address-claim";
import { IP_ADDRESS_CLAIM_RULE } from "./providers";

import type { ParsedTime } from "../parsers/time";
import type { ConditionsResult, WeightedCondition } from "./conditions";
import type { KindRule, Note } from "./health";
import type { KubeObjectData, StatusContext } from "./types";

export type FreshnessCause =
  "Paused" | "Older generation" | "Controller not available" | "Workload cluster unreachable" | "CA not injected";

export type FreshnessMark =
  // Since the transition of `Paused` to `True`; undefined when the pause is only requested, which has no time. For a
  // ClusterClass, whether its generation is not observed, which holds the topology of its Clusters (P8).
  | { readonly cause: "Paused"; readonly since: ParsedTime | undefined; readonly topologiesHeld: boolean }
  // No time is written for it.
  | {
      readonly cause: "Older generation";
      readonly generation: number;
      readonly observedGeneration: number;
      readonly topologiesHeld: boolean;
    }
  // Since the time that `controllers` gives for the last change, with the reason that it gives, which is evidence of
  // the mark, as its provider is, and no rule (SPEC-0006, P10).
  | {
      readonly cause: "Controller not available";
      readonly provider: string;
      readonly since: ParsedTime | undefined;
      readonly reason?: string;
    }
  // Since the transition of `RemoteConnectionProbe` to `False`.
  | { readonly cause: "Workload cluster unreachable"; readonly since: ParsedTime | undefined }
  // The Secret that the annotation names, `<namespace>/<name>` as written; no time is written for it (SPEC-0015, P12).
  | { readonly cause: "CA not injected"; readonly secret: string };

export const PAUSED_ANNOTATION = "cluster.x-k8s.io/paused";

// The annotation that asks the controller to copy the CA of an ExtensionConfig from a Secret (SPEC-0015, fact 8;
// cluster-api-v1.15.1:api/runtime/v1beta2/extensionconfig_types.go:309-312).
export const INJECT_CA_ANNOTATION = "runtime.cluster.x-k8s.io/inject-ca-from-secret";

// Whether an object is paused, and since when (P19). The activity Paused reads the same.
export interface Pause {
  readonly paused: boolean;
  // The transition of `Paused` to `True`; undefined while the pause is only requested.
  readonly since: ParsedTime | undefined;
}

// What an object says of its pause, beside the pause itself (SPEC-0019, P6 and "Changes to the approved specs"): no mark,
// health or tone reads it.
export interface PauseWord {
  // What asks the pause of its controllers, as they honour it (P19): `spec.paused` of its Cluster, which for a Cluster is
  // its own, or the annotation of its Cluster for the kind that reads that; its own annotation; both, or neither.
  readonly asked: "cluster" | "object" | "both" | "none";
  // Its condition `Paused`; `nothing` when it has none.
  readonly said: "paused" | "not-paused" | "nothing";
  // Whether its spec changed since its controllers observed it (SPEC-0019, F7); always `no` for a Cluster.
  readonly changed: "yes" | "no" | "not-known";
}

// The word of an object that the model says nothing of: a kind that it does not know, or that has no status.
export const NO_PAUSE_WORD: PauseWord = { asked: "none", said: "nothing", changed: "not-known" };

// What an object says of its pause (SPEC-0019, P6), of a kind that the model knows. What cannot be read is noted by the
// marks of freshness, which read the same fields, so that the notes of these reads are dropped.
export function pauseWordOf(
  rule: KindRule,
  object: KubeObjectData,
  conditions: ConditionsResult,
  context: StatusContext,
): PauseWord {
  if (!rule.hasStatus) return NO_PAUSE_WORD;

  const read = conditions.state === "read" ? conditions.conditions : [];
  const status = conditionOf(read, "Paused")?.status;

  return {
    asked: askedOf(rule, object, context),
    said: status === "True" ? "paused" : status === "False" ? "not-paused" : "nothing",
    changed: changedOf(rule, object, read),
  };
}

// Each form that asks the pause, where `pauseRequested` stops at the first (P19).
function askedOf(rule: KindRule, object: KubeObjectData, context: StatusContext): PauseWord["asked"] {
  if (rule.pause === "none") return "none";

  const own = rule.pause !== "cluster" && annotationPauses(object, "", []);
  const cluster = isCluster(rule) ? object : namesNoCluster(rule, object) ? undefined : context.cluster;
  const byCluster =
    rule.pause !== "object" && cluster !== undefined && clusterPauses(cluster, rule.pause === "cluster", "", []);

  if (own && byCluster) return "both";
  if (byCluster) return "cluster";
  return own ? "object" : "none";
}

// Whether the spec changed since the controllers of the object observed it (SPEC-0019, F7). The generation of a Cluster
// tells nothing, since the write of `spec.paused` raises it. The `observedGeneration` of the condition `Paused` is not
// read: it follows the generation while the object is paused. A kind of Cluster API that honours the pause of its
// Cluster writes the generation that it observed, so that one with none was never observed; a kind of a provider with
// none, a DevMachine, does not say.
function changedOf(
  rule: KindRule,
  object: KubeObjectData,
  conditions: readonly WeightedCondition[],
): PauseWord["changed"] {
  if (isCluster(rule)) return "no";

  const notes: Note[] = [];
  const observed = observedGenerationOf(rule, object, conditions, notes);
  const generation = readCount(fieldOf(readFields(object.metadata), "generation"));

  if (notes.length > 0 || generation === UNREADABLE) return "not-known";
  if (observed === undefined) {
    return rule.pause === "object-or-cluster" && rule.apiVersion !== undefined ? "yes" : "not-known";
  }
  return generation !== undefined && observed < generation ? "yes" : "no";
}

// Whether a rule is that of a Cluster, which is its own Cluster.
function isCluster(rule: KindRule): boolean {
  return rule.kind === "Cluster" && rule.role === undefined;
}

// Whether a Cluster requests the pause of its objects: by `spec.paused`, and, for the kinds that read its
// annotation too, an IPAddressClaim, by the annotation (P19).
function clusterPauses(cluster: KubeObjectData, withAnnotation: boolean, prefix: string, notes: Note[]): boolean {
  const paused = readFlag(fieldOf(readFields(cluster.spec), "paused"));
  const annotation = withAnnotation ? annotationPauses(cluster, prefix, notes) : false;

  if (paused === UNREADABLE) notes.push({ code: "field-unreadable", field: `${prefix}spec.paused` });
  return paused === true || annotation === true;
}

// The annotation `cluster.x-k8s.io/paused`, by its presence, whatever its value (SPEC-0001, R4.57).
export function annotationPauses(object: KubeObjectData, prefix: string, notes: Note[]): boolean {
  const value = readEntry(fieldOf(readFields(object.metadata), "annotations"), PAUSED_ANNOTATION);

  if (value === UNREADABLE) {
    notes.push({ code: "field-unreadable", field: `${prefix}metadata.annotations` });
    return false;
  }
  return value !== undefined;
}

// Whether an object names no Cluster: an IPAddressClaim may leave `spec.clusterName` unset
// (cluster-api-v1.15.1:api/ipam/v1beta2/ipaddressclaim_types.go:45-49) and carry no label of its Cluster, which the
// contract still takes (SPEC-0015, P5 and fact 1), and it then belongs to no Cluster, whose pause, floor or first
// provisioning it would read, so the Cluster is not needed.
export function namesNoCluster(rule: KindRule, object: KubeObjectData): boolean {
  return rule === IP_ADDRESS_CLAIM_RULE && claimClusterName(object) === undefined;
}

// The context of an object with no Cluster but its own: a view can give an IPAddressClaim another one, since the tree
// holds a claim in the tree of the Cluster of its field and in that of its label, and the field wins when the two
// differ (SPEC-0015, P5; SPEC-0005, P7). A Cluster with another name than the one that the claim names is not given, so
// the pause, the floor and the first provisioning that need it say that it is missing. A name that is not text cannot
// be compared, and takes the Cluster that the view gives.
export function withOwnCluster(rule: KindRule, object: KubeObjectData, context: StatusContext): StatusContext {
  if (rule !== IP_ADDRESS_CLAIM_RULE || context.cluster === undefined) return context;

  const named = claimClusterName(object);

  if (named === undefined || named === UNREADABLE) return context;
  return fieldOf(readFields(context.cluster.metadata), "name") === named ? context : { ...context, cluster: undefined };
}

// Whether the pause of an object is requested, as its controllers honour the request: the annotation on the object
// or `spec.paused` of its Cluster, the annotation alone, or the field or the annotation of its Cluster (P19). The
// annotation on a Cluster pauses only the Cluster (SPEC-0001, R4.57).
function pauseRequested(rule: KindRule, object: KubeObjectData, context: StatusContext, notes: Note[]): boolean {
  if (rule.pause === "none") return false;
  if (rule.pause !== "cluster" && annotationPauses(object, "", notes)) return true;
  if (rule.pause === "object") return false;
  if (isCluster(rule)) return clusterPauses(object, false, "", notes);
  if (namesNoCluster(rule, object)) return false;
  if (context.cluster === undefined) {
    notes.push({ code: "input-not-given", input: "cluster" });
    return false;
  }
  return clusterPauses(context.cluster, rule.pause === "cluster", "cluster.", notes);
}

export function pauseOf(
  rule: KindRule,
  object: KubeObjectData,
  conditions: readonly WeightedCondition[],
  context: StatusContext,
  notes: Note[],
): Pause {
  const condition = conditionOf(conditions, "Paused");

  if (condition?.status === "True") return { paused: true, since: condition.lastTransitionTime };
  return { paused: pauseRequested(rule, object, context, notes), since: undefined };
}

// The generation that the status describes, where the kind keeps it (SPEC-0003, "Freshness"; SPEC-0001, R2.5, R2.6).
function observedGenerationOf(
  rule: KindRule,
  object: KubeObjectData,
  conditions: readonly WeightedCondition[],
  notes: Note[],
): number | undefined {
  const status = readFields(object.status);
  const observed = readCount(fieldOf(status, "observedGeneration"));

  if (observed === UNREADABLE) {
    notes.push({ code: "field-unreadable", field: "status.observedGeneration" });
    return undefined;
  }
  // The controller of a ClusterClass writes its conditions whatever happens, and the generation only after a reconcile
  // with no error (cluster-api-v1.15.1:core/reconcilers/clusterclass/clusterclass_controller.go:150-153): none is the 0
  // of the project, which holds its Clusters as an older one does (P8).
  if (observed === undefined && rule.holdsTopologies === true) return isFields(status) ? 0 : undefined;
  if (
    rule.observedGeneration === "status" ||
    (rule.observedGeneration === "status-else-summary" && observed !== undefined)
  ) {
    return observed;
  }

  const summary = summaryTypeOf(rule, conditions);

  return summary === undefined ? undefined : conditionOf(conditions, summary)?.observedGeneration;
}

type OlderGeneration = Extract<FreshnessMark, { readonly cause: "Older generation" }>;

function olderGenerationOf(
  rule: KindRule,
  object: KubeObjectData,
  conditions: readonly WeightedCondition[],
  notes: Note[],
): OlderGeneration | undefined {
  const generation = readCount(fieldOf(readFields(object.metadata), "generation"));
  const observedGeneration = observedGenerationOf(rule, object, conditions, notes);

  if (generation === UNREADABLE) {
    notes.push({ code: "field-unreadable", field: "metadata.generation" });
    return undefined;
  }
  if (generation === undefined || observedGeneration === undefined || observedGeneration >= generation) {
    return undefined;
  }
  return { cause: "Older generation", generation, observedGeneration, topologiesHeld: rule.holdsTopologies === true };
}

// The provider that serves the kind, and whether its controller is not available (P24).
function controllerOf(rule: KindRule, context: StatusContext, notes: Note[]): FreshnessMark | undefined {
  const provider = rule.provider === "from-context" ? context.provider : rule.provider;

  if (rule.provider === undefined) return undefined;
  if (provider === undefined) {
    notes.push({ code: "input-not-given", input: "provider" });
    return undefined;
  }
  if (context.controllers === undefined) {
    notes.push({ code: "input-not-given", input: "controllers" });
    return undefined;
  }

  const controller = Object.hasOwn(context.controllers, provider) ? context.controllers[provider] : undefined;

  if (controller?.available === true) return undefined;
  if (controller?.available !== false) {
    notes.push({ code: "controller-unknown", provider });
    return undefined;
  }
  return {
    cause: "Controller not available",
    provider,
    since: parseTime(controller.since),
    ...(typeof controller.reason === "string" ? { reason: controller.reason } : {}),
  };
}

// Whether the workload cluster of the object cannot be reached since its control plane was initialized (P25).
function unreachableOf(rule: KindRule, context: StatusContext, notes: Note[]): FreshnessMark | undefined {
  if (!rule.followsWorkloadCluster) return undefined;
  if (context.cluster === undefined) {
    notes.push({ code: "input-not-given", input: "cluster" });
    return undefined;
  }

  const conditions = weighConditions(fieldOf(readFields(context.cluster.status), "conditions"), undefined, {
    kind: "Cluster",
    gates: new Map(),
    upgradeSettled: false,
  });

  if (conditions === UNREADABLE) {
    notes.push({ code: "field-unreadable", field: "cluster.status.conditions" });
    return undefined;
  }

  const probe = conditionOf(conditions ?? [], "RemoteConnectionProbe");
  const initialized = conditionOf(conditions ?? [], "ControlPlaneInitialized");

  return probe?.status === "False" && initialized?.status === "True"
    ? { cause: "Workload cluster unreachable", since: probe.lastTransitionTime }
    : undefined;
}

export interface Freshness {
  readonly marks: readonly FreshnessMark[];
  readonly pause: Pause;
  readonly notes: readonly Note[];
}

// CA not injected (SPEC-0015, P12): an ExtensionConfig with the annotation and no bundle, unless it is paused, since
// its controller then stops before the copy. The controller copies by the presence of the annotation, and stops for a
// value that names no Secret as for a Secret that it cannot read
// (cluster-api-v1.15.1:core/reconcilers/extensionconfig/extensionconfig_controller.go:302-325), so every value marks.
function caNotInjectedOf(
  rule: KindRule,
  object: KubeObjectData,
  pause: Pause,
  notes: Note[],
): FreshnessMark | undefined {
  if (rule !== EXTENSION_CONFIG_RULE || pause.paused) return undefined;

  const secret = readEntry(fieldOf(readFields(object.metadata), "annotations"), INJECT_CA_ANNOTATION);

  if (secret === UNREADABLE) {
    notes.push({ code: "field-unreadable", field: "metadata.annotations" });
    return undefined;
  }
  if (secret === undefined) return undefined;

  const bundle = bundleSet(object);

  if (bundle === UNREADABLE) {
    notes.push({ code: "field-unreadable", field: ENDPOINT_FIELD });
    return undefined;
  }
  return bundle ? undefined : { cause: "CA not injected", secret };
}

// The marks of an object, with its pause, which the activity Paused reads, and the notes of what was not read. A kind
// with no status gets none, whatever its fields say (P16): its rule requests no pause, names no provider and follows no
// workload cluster, and its generation is not read, though a template of a provider may keep a status.
export function freshnessOf(
  rule: KindRule,
  object: KubeObjectData,
  conditions: ConditionsResult,
  context: StatusContext,
): Freshness {
  const notes: Note[] = [];
  const read = conditions.state === "read" ? conditions.conditions : [];
  const pause = pauseOf(rule, object, read, context, notes);
  // A ClusterClass reads its generation while paused too, for its mark Paused (P8).
  const older =
    !rule.hasStatus || (pause.paused && rule.holdsTopologies !== true)
      ? undefined
      : olderGenerationOf(rule, object, read, notes);
  const marks = [
    pause.paused
      ? ({ cause: "Paused", since: pause.since, topologiesHeld: older?.topologiesHeld === true } as const)
      : undefined,
    pause.paused ? undefined : older,
    caNotInjectedOf(rule, object, pause, notes),
    controllerOf(rule, context, notes),
    unreachableOf(rule, context, notes),
  ];

  return { marks: marks.filter((mark) => mark !== undefined), pause, notes };
}

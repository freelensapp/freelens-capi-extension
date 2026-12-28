/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rules of a ClusterClass and of an ExtensionConfig (SPEC-0003, "The rule of each kind", ClusterClass and
// ExtensionConfig; SPEC-0001, R2.33 to R2.37).
//
// - ClusterClass: `VariablesReady`, which the topology controller and the webhook of Cluster require, sums it up, and
//   it is Degraded from `RefVersionsUpToDate` and from a condition of a third party (R2.33, R2.34, H1). An older
//   generation is a mark, which says that the topology of its Clusters is not reconciled until the class is: the
//   project counts such a class as not reconciled, and its Clusters carry the failure in their own health (P8).
// - ExtensionConfig: `Discovered` sums it up, and only a condition of a third party makes it Degraded (R2.37, H1). Its
//   `Discovered` keeps its last value while `RuntimeSDK` is off, which nothing marks, since the feature gates are not
//   read (A10), and while its CA cannot be injected, which freshness.ts marks when the object holds no bundle
//   (SPEC-0015, P12). The generation of `Discovered` marks a change of its spec not yet observed.
//
// Both honour only their own annotation of pause (P19; SPEC-0001, R2.3).

import { conditionOf, generationOf, weighConditions } from "./conditions";
import { fieldOf, readCount, readFields, UNREADABLE } from "./fields";
import { everyOtherCondition, summaryHealth } from "./health";

import type { HealthInput, HealthOutcome, KindRule } from "./health";
import type { KubeObjectData } from "./types";

// Whether the webhook of Cluster would check a new Cluster against a class (SPEC-0003, P8; SPEC-0024, F9): it accepts
// one of any other class unchecked, with a warning.
export type ClassAcceptance =
  | { readonly accepts: true }
  // `message`: that of the condition, when it has one.
  | { readonly accepts: false; readonly cause: "not-ready"; readonly message?: string }
  | { readonly accepts: false; readonly cause: "older-status" };

export function acceptsClusters(clusterClass: KubeObjectData): ClassAcceptance {
  const status = readFields(clusterClass.status);
  const generation = generationOf(clusterClass, []);
  const conditions = weighConditions(fieldOf(status, "conditions"), generation, {
    kind: "ClusterClass",
    gates: new Map(),
    upgradeSettled: false,
  });
  const ready =
    conditions === undefined || conditions === UNREADABLE ? undefined : conditionOf(conditions, "VariablesReady");

  // In the order of the webhook (core/webhooks/admission/cluster.go:1587-1598): a message of an older status can be of
  // the class before its last change. A generation that is missing on either side is of no status written for this class.
  if (generation === undefined || readCount(fieldOf(status, "observedGeneration")) !== generation) {
    return { accepts: false, cause: "older-status" };
  }
  // One that is `Unknown` accepts, as there.
  if (ready === undefined || ready.status === "False") {
    const message = ready?.message ?? "";

    return { accepts: false, cause: "not-ready", ...(message === "" ? {} : { message }) };
  }
  return { accepts: true };
}

// Of the conditions of each kind, closed sets (SPEC-0001, R2.33, R2.37), the summary merges none: every other
// condition of positive polarity counts, `RefVersionsUpToDate` of a class and one of a third party (H1).
function clusterClassHealth(input: HealthInput): HealthOutcome {
  return { health: summaryHealth(input.conditions, "VariablesReady", everyOtherCondition), notes: [] };
}

function extensionConfigHealth(input: HealthInput): HealthOutcome {
  return { health: summaryHealth(input.conditions, "Discovered", everyOtherCondition), notes: [] };
}

export const CLUSTER_CLASS_RULE: KindRule = {
  kind: "ClusterClass",
  apiVersion: "cluster.x-k8s.io/v1beta2",
  hasStatus: true,
  summary: ["VariablesReady"],
  provider: "cluster-api",
  pause: "object",
  observedGeneration: "status",
  followsWorkloadCluster: false,
  holdsTopologies: true,
  deprecatedFailure: false,
  health: clusterClassHealth,
};

// The status of an ExtensionConfig keeps no generation: the condition that sums it up carries its own (SPEC-0001,
// R2.6).
export const EXTENSION_CONFIG_RULE: KindRule = {
  kind: "ExtensionConfig",
  apiVersion: "runtime.cluster.x-k8s.io/v1beta2",
  hasStatus: true,
  summary: ["Discovered"],
  provider: "cluster-api",
  pause: "object",
  observedGeneration: "summary",
  followsWorkloadCluster: false,
  deprecatedFailure: false,
  health: extensionConfigHealth,
};

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The reason that a deprecated condition of the v1beta1 contract gives, where the condition of v1beta2 says less
// (SPEC-0014, P6, facts 8 and 15): of a ClusterResourceSet whose `ResourcesApplied` is `False`, the deprecated
// condition of the same type; of a KubeadmConfig whose `Ready` is not `True`, `CertificatesAvailable`, else
// `DataSecretAvailable`. The reasons are a closed set for each type: another one gives no note. Once the project
// removes the deprecated conditions (SPEC-0001, R1), there is no note.

import { conditionOf } from "./conditions";
import { deprecatedConditionsOf } from "./health";

import type { WeightedCondition } from "./conditions";
import type { KindRule, Note } from "./health";
import type { KubeObjectData } from "./types";

export type DeprecatedReasonType = "ResourcesApplied" | "CertificatesAvailable" | "DataSecretAvailable";

export type DeprecatedReason =
  | "ClusterMatchFailed"
  | "RetrievingResourceFailed"
  | "WrongSecretType"
  | "RemoteClusterClientFailed"
  | "ApplyFailed"
  | "WaitingForClusterInfrastructure"
  | "WaitingForControlPlaneAvailable"
  | "DataSecretGenerationFailed"
  | "CertificatesGenerationFailed"
  | "CertificatesCorrupted";

// The reasons of each type, as the controllers write them: a closed set, so that no other text of the object is shown.
const REASONS: Readonly<Record<DeprecatedReasonType, readonly DeprecatedReason[]>> = {
  ResourcesApplied: [
    "ClusterMatchFailed",
    "RetrievingResourceFailed",
    "WrongSecretType",
    "RemoteClusterClientFailed",
    "ApplyFailed",
  ],
  CertificatesAvailable: ["CertificatesGenerationFailed", "CertificatesCorrupted"],
  DataSecretAvailable: [
    "WaitingForClusterInfrastructure",
    "WaitingForControlPlaneAvailable",
    "DataSecretGenerationFailed",
  ],
};

// The deprecated conditions that say more than those of v1beta2, in the order in which they are tried; none while the
// condition of v1beta2 that they explain does not call for one: `ResourcesApplied` `False` of a ClusterResourceSet, and
// a `Ready` that is not `True`, a missing one included, of a KubeadmConfig.
function typesOf(rule: KindRule, conditions: readonly WeightedCondition[]): readonly DeprecatedReasonType[] {
  // An object of a provider or of a kind that the model does not know, whatever its kind is called.
  if (rule.apiVersion === undefined) return [];
  if (rule.kind === "ClusterResourceSet") {
    return conditionOf(conditions, "ResourcesApplied")?.status === "False" ? ["ResourcesApplied"] : [];
  }
  if (rule.kind === "KubeadmConfig") {
    return conditionOf(conditions, "Ready")?.status === "True" ? [] : ["CertificatesAvailable", "DataSecretAvailable"];
  }
  return [];
}

// The note of the deprecated condition of an object, or none; `conditions` are those of v1beta2, as read. The first one
// that is `False` decides: a reason outside its set gives no note, and the next is not tried, since it would name
// another failure in the place of the one that is there. The message is left out: it is the text of an error, which can
// repeat a value of what was applied.
export function deprecatedReasonOf(
  rule: KindRule,
  object: KubeObjectData,
  conditions: readonly WeightedCondition[],
): Note[] {
  const types = typesOf(rule, conditions);

  if (types.length === 0) return [];

  const deprecated = deprecatedConditionsOf(object);

  for (const type of types) {
    const condition = conditionOf(deprecated, type);

    if (condition?.status !== "False") continue;

    const reason = REASONS[type].find((each) => each === condition.reason);

    return reason === undefined
      ? []
      : [{ code: "deprecated-reason", type, reason, time: condition.lastTransitionTime }];
  }
  return [];
}

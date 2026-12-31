/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rules of what providers serve (SPEC-0003, "The rule of each kind", ClusterResourceSet, IPAM and providers,
// and Objects of a provider; SPEC-0001, R2.86 to R2.88, R1.15 and H1): an IPAddressClaim, whose status the IPAM
// provider writes; the seven kinds of the Cluster API Operator; the objects of a provider, by the role that the
// reference naming them gives; and the kinds of this group with no status, IPAddress and the `Provider` of
// `clusterctl`.
//
// - IPAddressClaim: `Ready`, else `status.addressRef` (P13). The contract of the book asks a `Ready` of the pool
//   only, and asks the provider to set the address on the claim, so a claim with no `Ready` and an address is
//   Healthy, and one with neither is Unknown.
// - The kinds of the operator (P14): their `Ready` copies only the `Available` of the Deployment of the provider, so
//   with `Ready` the kind is Healthy only when `PreflightCheckPassed`, `ProviderInstalled` and `Ready` are all `True`,
//   Unhealthy when `Ready` is `False`, and Degraded when `Ready` is `True` and another of the three is not; a `Ready`
//   that is `Unknown` gives Unknown, as point 2 says. `Ready` is not written while `ProviderInstalled` is not `True`:
//   with no `Ready`, the kind is Unhealthy when `ProviderInstalled` is `False`, or `PreflightCheckPassed` is `False`
//   for another reason than the wait for the core provider, and Unknown otherwise, a reason that cannot be read
//   included, since only the reason tells the wait apart. `ProviderUpgraded` counts by point 3 while
//   `status.installedVersion` differs from `spec.version`; once they match it is stale, no issue, At rest, and noted.
// - The objects of a provider (P15): `Ready` sums them up, `Available` else `Ready` for a control plane, and every
//   other condition of positive polarity makes them Degraded. The contracts ask for no condition: with none that sums
//   the object up, the field of its contract that says that it is ready stands for one once it is `true`, as it does
//   for Cluster API, unless something else in its status says that it is not, and the object is Unknown otherwise. A
//   remediation request is Unknown, since no contract of the book names a condition of it, and a template of a
//   provider has no status (P16).

import { conditionOf, upgradeSettled, weighConditions } from "./conditions";
import { readContractReady, readyFieldsOf } from "./contract";
import { fieldOf, readCount, readFields, readFlag, readText, UNREADABLE } from "./fields";
import {
  conditionIssues,
  everyOtherCondition,
  noStatusRule,
  summaryHealth,
  summaryTypeOf,
  unknownHealth,
  wordOf,
} from "./health";
import { claimAddress } from "./ip-address-claim";

import type { WeighingRules, WeightedCondition } from "./conditions";
import type { Unreadable } from "./fields";
import type { Health, HealthInput, HealthOutcome, Issue, KindRule, Note, PauseRequest } from "./health";
import type { OperatorKind, ProviderRole } from "./types";

function ipAddressClaimHealth(input: HealthInput): HealthOutcome {
  if (conditionOf(input.conditions, "Ready") !== undefined) {
    return { health: summaryHealth(input.conditions, "Ready", () => false), notes: [] };
  }

  // An address that cannot be read is noted by the activity of the claim, which reads it with a `Ready` too.
  const address = claimAddress(input.object).name;
  const restsOn = { form: "address", address } as const;

  return {
    health: address === undefined ? unknownHealth(restsOn) : { health: "Healthy", restsOn, issues: [] },
    notes: [],
  };
}

export const IP_ADDRESS_CLAIM_RULE: KindRule = {
  kind: "IPAddressClaim",
  apiVersion: "ipam.cluster.x-k8s.io/v1beta2",
  hasStatus: true,
  summary: ["Ready"],
  provider: "from-context",
  pause: "cluster",
  observedGeneration: "summary",
  followsWorkloadCluster: false,
  deprecatedFailure: false,
  health: ipAddressClaimHealth,
};

export const IP_ADDRESS_RULE: KindRule = noStatusRule("IPAddress", "ipam.cluster.x-k8s.io/v1beta2");

export const CLUSTERCTL_PROVIDER_RULE: KindRule = noStatusRule("Provider", "clusterctl.cluster.x-k8s.io/v1alpha3");

// The kinds of the operator

// The wait for the core provider, which the operator treats as no error (P14;
// cluster-api-operator:internal/controller/preflight_checks.go:51, 147-158).
const WAITING_FOR_CORE_PROVIDER = "WaitingForCoreProviderReady";

// A condition that the rule of the operator wants `True`, and that is not.
function notTrue(conditions: readonly WeightedCondition[], type: string): Issue[] {
  const condition = conditionOf(conditions, type);

  return condition?.status === "True" ? [] : [{ form: "condition", type, condition }];
}

function operatorHealth(input: HealthInput): HealthOutcome {
  const { conditions } = input;
  const ready = conditionOf(conditions, "Ready");
  const installed = conditionOf(conditions, "ProviderInstalled");
  const preflight = conditionOf(conditions, "PreflightCheckPassed");
  const upgraded = conditionOf(conditions, "ProviderUpgraded");
  const settled = upgradeSettled(input.object);
  const notes: Note[] =
    upgraded?.status === "False" && settled ? [{ code: "stale-condition", type: "ProviderUpgraded" }] : [];
  const restsOn = (type: string, condition: WeightedCondition | undefined) =>
    ({ form: "condition", type, condition }) as const;

  if (ready !== undefined) {
    const issues = [
      ...notTrue(conditions, "PreflightCheckPassed"),
      ...notTrue(conditions, "ProviderInstalled"),
      ...(upgraded?.weight === "Issue"
        ? [{ form: "condition", type: "ProviderUpgraded", condition: upgraded } as const]
        : []),
    ];

    return { health: { health: wordOf(ready, issues), restsOn: restsOn("Ready", ready), issues }, notes };
  }

  let health: Health = unknownHealth(restsOn("Ready", undefined));

  if (installed?.status === "False") {
    health = { health: "Unhealthy", restsOn: restsOn("ProviderInstalled", installed), issues: [] };
  } else if (
    preflight?.status === "False" &&
    preflight.reason !== undefined &&
    preflight.reason !== WAITING_FOR_CORE_PROVIDER
  ) {
    health = { health: "Unhealthy", restsOn: restsOn("PreflightCheckPassed", preflight), issues: [] };
  }
  return { health, notes };
}

function operatorRule(kind: OperatorKind): KindRule {
  return {
    kind,
    apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
    hasStatus: true,
    summary: ["Ready"],
    provider: undefined,
    pause: "none",
    observedGeneration: "status",
    followsWorkloadCluster: false,
    deprecatedFailure: false,
    health: operatorHealth,
  };
}

export const OPERATOR_RULES: readonly KindRule[] = (
  [
    "CoreProvider",
    "BootstrapProvider",
    "ControlPlaneProvider",
    "InfrastructureProvider",
    "AddonProvider",
    "IPAMProvider",
    "RuntimeExtensionProvider",
  ] as const
).map(operatorRule);

// The objects of a provider

// The roles of an object of a provider, a closed set (SPEC-0003, P15): a role outside it reads as not given.
export const PROVIDER_ROLES: readonly ProviderRole[] = [
  "infrastructure-cluster",
  "control-plane",
  "infrastructure-machine",
  "bootstrap-config",
  "infrastructure-machine-pool",
  "ipam-pool",
  "remediation-request",
  "template",
];

// The roles of the objects that make a Cluster: an infrastructure cluster, machine and machine pool, a control plane
// and a bootstrap config. Their contracts ask their controllers to honour the request of a pause, as the kinds of
// Cluster API do (P19; docs/book/src/developer/providers/contracts/bootstrap-config.md:474-476), and have a field that
// says that the object is ready (P17; contract.ts), which Cluster API takes in the place of the condition that the
// object does not write (cluster-api-v1.15.1:core/reconcilers/cluster/cluster_controller_status.go:367-374, 468-475;
// cluster-api-v1.15.1:core/reconcilers/machine/machine_controller_status.go:89-96, 160-167).
const ROLES_OF_A_CLUSTER: readonly ProviderRole[] = [
  "infrastructure-cluster",
  "infrastructure-machine",
  "infrastructure-machine-pool",
  "control-plane",
  "bootstrap-config",
];

function providerHealth(rule: KindRule): (input: HealthInput) => HealthOutcome {
  return (input) => {
    if (rule.role === "remediation-request") {
      return { health: unknownHealth(), notes: [{ code: "no-contract-status" }] };
    }

    const summary = summaryTypeOf(rule, input.conditions) ?? "Ready";
    const written = conditionOf(input.conditions, summary) !== undefined;
    const { field, notes } = written ? NO_STAND_IN : standInOf(rule, input);

    if (field === undefined) {
      return { health: summaryHealth(input.conditions, summary, everyOtherCondition), notes };
    }

    const issues = conditionIssues(input.conditions, undefined, everyOtherCondition);

    return {
      health: { health: issues.length > 0 ? "Degraded" : "Healthy", restsOn: { form: "contract", field }, issues },
      notes,
    };
  };
}

// What stands for the condition that an object does not write: the field of its contract that says that it is ready,
// undefined when nothing does, with the notes of what could not be read.
interface StandIn {
  readonly field: string | undefined;
  readonly notes: readonly Note[];
}

const NO_STAND_IN: StandIn = { field: undefined, notes: [] };

// The weights of a list that is read for the status of one condition alone.
const UNGATED: WeighingRules = { kind: undefined, gates: new Map(), upgradeSettled: false };

// The field once it is `true`, for a role whose contract has one, while the object says nothing else. With no contract
// given, the fields are those of `v1beta2`, as for the fact "Ready by its contract" of the details, so that the two
// agree: a field that is `true` answers whatever the contract.
function standInOf(rule: KindRule, input: HealthInput): StandIn {
  const { role } = rule;

  if (role === undefined || !ROLES_OF_A_CLUSTER.includes(role)) return NO_STAND_IN;

  const { status, context } = input;
  const { answer, field } = readContractReady({ status }, readyFieldsOf(role, context.contract ?? "v1beta2"));

  if (answer !== "ready") return NO_STAND_IN;

  const { denied, notes } = denialOf(rule, input);

  return { field: denied ? undefined : field, notes };
}

// Whether the object says elsewhere that it is not ready. The field of its contract orchestrates its first provisioning
// (docs/book/src/developer/providers/contracts/control-plane.md:680-687): it says that the object was ready once, so
// what says that it is not ready now comes first. That is the condition that sums it up, other than `True`, in a list
// of conditions that `readConditions` left aside, since the one that it read has none; the terminal failure of the
// contract `v1beta1`; and, for a control plane, fewer replicas available than it asks for, as the project counts them
// at each contract (core/reconcilers/cluster/cluster_controller_status.go:150-164), or fewer ready, since one that is
// not ready is not available and its provider may not write that counter; and at `v1beta1` a `status.ready` that is
// `false`, since the field is another there. What cannot be read may say so too, and is noted.
function denialOf(rule: KindRule, { spec, status, context }: HealthInput): { denied: boolean; notes: Note[] } {
  const notes: Note[] = [];
  const says = <T>(field: string, value: T | undefined | Unreadable, denies: (value: T) => boolean): boolean => {
    if (value === UNREADABLE) notes.push({ code: "field-unreadable", field });
    return value === UNREADABLE || (value !== undefined && denies(value as T));
  };
  const summaryIn = (field: string, value: unknown) =>
    says(field, weighConditions(value, undefined, UNGATED), (conditions) => {
      const summary = rule.summary.map((type) => conditionOf(conditions, type)).find((found) => found !== undefined);

      return summary !== undefined && summary.status !== "True";
    });
  const failure = (field: "failureReason" | "failureMessage") =>
    says(`status.${field}`, readText(fieldOf(status, field)), (text) => text !== "");
  const deprecated = readFields(fieldOf(readFields(fieldOf(status, "deprecated")), "v1beta1"));
  const denials = [
    summaryIn("status.conditions", fieldOf(status, "conditions")),
    summaryIn("status.deprecated.v1beta1.conditions", fieldOf(deprecated, "conditions")),
    failure("failureReason"),
    failure("failureMessage"),
  ];

  if (rule.role === "control-plane") {
    const desired = readCount(fieldOf(spec, "replicas"));
    const wanted = typeof desired === "number" ? desired : 0;
    const counter = (field: string, denies: (count: number) => boolean) =>
      says(`status.${field}`, readCount(fieldOf(status, field)), denies);

    denials.push(
      says("spec.replicas", desired, () => false),
      counter("readyReplicas", (count) => count < wanted),
    );
    if (context.contract === "v1beta1") {
      denials.push(
        counter("unavailableReplicas", (count) => count > 0 && wanted > 0),
        says("status.ready", readFlag(fieldOf(status, "ready")), (ready) => !ready),
      );
    } else {
      denials.push(counter("availableReplicas", (count) => count < wanted));
    }
  }
  return { denied: denials.includes(true), notes };
}

// The rule of an object of a provider, from its role. Its conditions are read as those of an object of a provider
// (conditions.ts), its pause as its contract asks, and its generation from its status, else from its summary.
export function providerRule(kind: string, role: ProviderRole): KindRule {
  if (role === "template") return noStatusRule(kind, undefined, role);

  const pause: PauseRequest = ROLES_OF_A_CLUSTER.includes(role) ? "object-or-cluster" : "none";
  const rule: KindRule = {
    kind,
    role,
    hasStatus: true,
    summary: role === "control-plane" ? ["Available", "Ready"] : role === "remediation-request" ? [] : ["Ready"],
    provider: "from-context",
    pause,
    observedGeneration: "status-else-summary",
    followsWorkloadCluster: role === "control-plane",
    deprecatedFailure: false,
  };

  return { ...rule, health: providerHealth(rule) };
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The rule of a MachineHealthCheck, and the kind of the same group of R2 that has no status, MachineDrainRule
// (SPEC-0003, "The rule of each kind", MachineHealthCheck; SPEC-0001, R2.70 to R2.73 and H1).
//
// What stands for a summary is its targets (P11). It is Unknown while its status or `RemediationAllowed` is missing,
// and Healthy when `status.currentHealthy` equals `status.expectedMachines`. Otherwise, with the Machines of its
// targets from the view, it is Degraded when one of them has `HealthCheckSucceeded` `False`, and Healthy when none
// has: the others are starting, deleting or inside a timeout, which the check counts as not healthy for its limit
// only (R2.71). Without them it is Unknown, since the count alone does not tell a target that starts from one that
// failed. It is never Unhealthy: its targets carry their own health.
//
// Whether remediation is allowed is a mark of its own, next to the health, from `RemediationAllowed`, with the weight
// of that condition and the message of the project. The reason `TooManyUnhealthy` covers both a count above the
// limit and, with `unhealthyInRange`, a count below the range, none included, which only the message tells apart
// (R2.72).
//
// Beside the two, `healthCheckStatusOf` gives what the views say of a check and of its remediation (SPEC-0013, P5): how
// many targets are in each state, the trigger, what can turn unhealthy next, the remediation of each unhealthy target,
// and what holds a remediation back; and what the check looks for, which `checksOf` reads. It returns codes and data,
// and the views give them their words. Every count comes from the status or from the verdicts of the Machines, never
// from a second judgement of the targets, so the rules hold at v1.14 and at v1.15, where a target inside a timeout can
// be healthy already (SPEC-0013, F14). Lines of Cluster API are cited at v1.14.4, unless they say v1.15.1.

import { parseTime } from "../parsers/time";
import { MACHINE_SECONDS, machineRemediationOf, uniqueNotes } from "./activity";
import { isSet } from "./cluster";
import { conditionOf, readConditions } from "./conditions";
import { fieldOf, isFields, readCount, readEntry, readFields, readList, UNREADABLE } from "./fields";
import { annotationPauses, pauseOf } from "./freshness";
import { deletionOf, identityOf, noStatusRule, unknownHealth } from "./health";
import { CONTROL_PLANE_LABEL, MACHINE_RULE } from "./machines";

import type { Activity } from "./activity";
import type { ConditionsResult, WeightedCondition } from "./conditions";
import type { Fields, Unreadable } from "./fields";
import type { Freshness } from "./freshness";
import type { HealthBasis, HealthInput, HealthOutcome, Issue, KindRule, Note, ObjectIdentity } from "./health";
import type { ConditionStatus, KubeObjectData, StatusContext } from "./types";

// Whether remediation is allowed (P11): undefined when `RemediationAllowed` is missing or neither `True` nor `False`.
// The views give the mark the token of the weight of the condition (P31).
export interface RemediationMark {
  readonly allowed: boolean | undefined;
  readonly condition: WeightedCondition | undefined;
}

export function remediationOf(conditions: readonly WeightedCondition[]): RemediationMark {
  const condition = conditionOf(conditions, "RemediationAllowed");
  const allowed = condition?.status === "True" ? true : condition?.status === "False" ? false : undefined;

  return { allowed, condition };
}

// How many targets are in each state (SPEC-0013, P5): each undefined while what it is read from is not known.
export interface TargetCounts {
  // `status.currentHealthy`, never the Machines whose verdict is `True` (F5, F8).
  readonly healthy: number | undefined;
  // The targets whose `HealthCheckSucceeded` is `False`; undefined when the view gave no Machines.
  readonly unhealthy: number | undefined;
  // The rest of `status.expectedMachines`, never under 0.
  readonly waiting: number | undefined;
}

// When remediation is allowed, as `spec.remediation.triggerIf` says it (SPEC-0013, F6): a range, else a number or a
// percentage of the targets, 100% when unset, `bound` the count above which it is not allowed; or a trigger that fails
// each pass of the check.
export type RemediationTrigger =
  | { readonly form: "range"; readonly from: number; readonly bound: number }
  | { readonly form: "number"; readonly bound: number }
  // `bound` is undefined while `status.expectedMachines` is not known; `set` is false for the 100% of an unset limit.
  | { readonly form: "percentage"; readonly percent: number; readonly bound: number | undefined; readonly set: boolean }
  // `of` says which of the two members it is, and `range` holds the ends of one that is written as a range, reversed or
  // with an end above 32 bits: numbers alone, never the text of a user (SPEC-0013, P7).
  | {
      readonly form: "not-valid";
      readonly because: "range-reversed" | "limit-not-valid";
      readonly of: "range" | "limit";
      readonly range?: { readonly from: number; readonly to: number };
    };

// What makes a target unhealthy first (SPEC-0013, P5): no Node at the end of the startup timeout, or a condition of the
// Machine that the check names.
export type NextUnhealthyCause =
  | { readonly form: "no-node" }
  | { readonly form: "condition"; readonly type: string; readonly status: ConditionStatus };

// The earliest time at which a target can turn unhealthy, in milliseconds since the Unix epoch, passed or not.
export interface NextUnhealthy {
  readonly machine: ObjectIdentity;
  readonly at: number;
  readonly cause: NextUnhealthyCause;
}

// The remediation of an unhealthy target, the first of these that holds (SPEC-0013, P5). `activity` is the Remediating
// of the Machine (SPEC-0003, P21), read from the condition of the way of the check when the Machine has both.
export type TargetRemediation =
  | { readonly state: "no-owner" }
  | { readonly state: "marked"; readonly by: "owner" | "external"; readonly activity: Activity }
  | { readonly state: "deleting" }
  | { readonly state: "not-marked" };

// An unhealthy target with its verdict, `HealthCheckSucceeded` `False`, and its remediation.
export interface UnhealthyTarget {
  readonly machine: ObjectIdentity;
  readonly verdict: WeightedCondition;
  readonly remediation: TargetRemediation;
}

// What holds a remediation back (SPEC-0013, P5), in the order of the table of the spec.
export type RemediationHold =
  // `cluster` when `spec.paused` of its Cluster is true, or when the Cluster was not given and the check has no
  // annotation of its own, since a pause has no third source (F2); `check` otherwise.
  | { readonly cause: "paused"; readonly by: "check" | "cluster" }
  | { readonly cause: "workload-cluster-unreachable" }
  | { readonly cause: "trigger-not-valid"; readonly because: "range-reversed" | "limit-not-valid" }
  // `count` is the targets that are not healthy (F5); `side` is undefined when the count is neither above the bound nor
  // below the range, as with a status older than the spec, or is not known.
  | {
      readonly cause: "not-allowed";
      readonly count: number | undefined;
      readonly expectedMachines: number | undefined;
      readonly side: "above" | "below" | undefined;
    }
  | { readonly cause: "infrastructure-not-ready" }
  | { readonly cause: "control-plane-not-initialized" }
  // `targets` is how many are Waiting or Not marked under a `templateRef` (F8).
  | { readonly cause: "not-asked"; readonly targets: number }
  | { readonly cause: "cluster-not-read" };

// A condition that makes a target unhealthy once it held its status for longer than the timeout (SPEC-0013, F4). The
// type and the status of one of a Node are free text in the schema (F10).
export interface ConditionCheck<Status extends string = string> {
  readonly type: string;
  readonly status: Status;
  readonly seconds: number;
}

// What a check looks for in its targets (SPEC-0013, F4, F14).
export interface HealthCheckChecks {
  // As written, 0 for off; undefined when unset, which stands for 600 seconds.
  readonly startupSeconds: number | undefined;
  readonly machineConditions: readonly ConditionCheck<ConditionStatus>[];
  readonly nodeConditions: readonly ConditionCheck[];
  // How many expressions of v1.15 it has. The text of each is free, and is not read.
  readonly expressions: number;
}

// What a MachineHealthCheck says beside its health and its mark (P11; SPEC-0013, P5).
export interface HealthCheckStatus {
  readonly checks: HealthCheckChecks;
  readonly counts: TargetCounts;
  readonly trigger: RemediationTrigger;
  // By time, then by name; undefined when the view gave no Machines or no Cluster. It knows neither the Node conditions
  // nor the expressions of `checks`, which can make a target unhealthy before the time that it says.
  readonly next: readonly NextUnhealthy[] | undefined;
  // By name; undefined when the view gave no Machines.
  readonly unhealthy: readonly UnhealthyTarget[] | undefined;
  readonly held: readonly RemediationHold[];
  readonly notes: readonly Note[];
  // The earliest instant after `now` at which the result would change with the passing of time alone.
  readonly changesAt: number | undefined;
}

export interface HealthCheckInput {
  readonly object: KubeObjectData;
  readonly conditions: ConditionsResult;
  readonly freshness: Freshness;
  readonly context: StatusContext;
}

// A value that was read, a value of the wrong type as absent, with its note.
function known<T>(value: T | Unreadable, field: string, notes: Note[]): T | undefined {
  if (value !== UNREADABLE) return value as T;
  notes.push({ code: "field-unreadable", field });
  return undefined;
}

function countOf(status: Fields | undefined, field: string, notes: Note[]): number | undefined {
  return known(readCount(fieldOf(status, field)), `status.${field}`, notes);
}

// A Machine of the targets with its conditions, and its verdict while it is `False`, which makes it unhealthy.
interface Target {
  readonly machine: KubeObjectData;
  readonly identity: ObjectIdentity;
  readonly conditions: ConditionsResult;
  readonly failed: WeightedCondition | undefined;
}

function targetOf(machine: KubeObjectData, context: StatusContext, notes: Note[]): Target {
  const conditions = readConditions(machine, "Machine", context);
  const verdict = conditionOf(listed(conditions), "HealthCheckSucceeded");

  if (conditions.state === "unknown") notes.push({ code: "field-unreadable", field: "machines.status.conditions" });
  return {
    machine,
    identity: identityOf(machine),
    conditions,
    failed: verdict?.status === "False" ? verdict : undefined,
  };
}

function listed(conditions: ConditionsResult): readonly WeightedCondition[] {
  return conditions.state === "read" ? conditions.conditions : [];
}

// By name, in code units.
function byName(one: ObjectIdentity, other: ObjectIdentity): number {
  const [name, next] = [one.name ?? "", other.name ?? ""];

  return name < next ? -1 : name > next ? 1 : 0;
}

// The two forms of the trigger that the project reads, and the greatest end of a range, which it reads as a number of 32
// bits (core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:758-790). The text of a number with no `%`
// is no percentage, and fails as any other text.
const RANGE = /^\[(\d+)-(\d+)\]$/;
const PERCENTAGE = /^(\d+)%$/;
const GREATEST_END = 2 ** 32 - 1;
const LIMIT_NOT_VALID = { form: "not-valid", because: "limit-not-valid", of: "limit" } as const;

function percentageOf(percent: number, expected: number | undefined, set: boolean): RemediationTrigger {
  const bound = expected === undefined ? undefined : Math.floor((percent * expected) / 100);

  return { form: "percentage", percent, bound, set };
}

// The trigger (SPEC-0013, F6): the range first, when it is set and not empty, then the limit, then 100%.
export function triggerOf(triggerIf: Fields | undefined, expected: number | undefined): RemediationTrigger {
  const range = triggerIf?.unhealthyInRange ?? "";
  const limit = triggerIf?.unhealthyLessThanOrEqualTo ?? undefined;

  if (range !== "") {
    const ends = typeof range === "string" ? RANGE.exec(range) : null;

    if (ends === null) return { ...LIMIT_NOT_VALID, of: "range" };

    const [from, bound] = [Number(ends[1]), Number(ends[2])];

    const written = { of: "range", range: { from, to: bound } } as const;

    if (Math.max(from, bound) > GREATEST_END) return { ...LIMIT_NOT_VALID, ...written };
    return bound < from ? { form: "not-valid", because: "range-reversed", ...written } : { form: "range", from, bound };
  }
  if (limit === undefined) return percentageOf(100, expected, false);
  if (typeof limit === "number" && Number.isSafeInteger(limit)) return { form: "number", bound: limit };

  const percent = typeof limit === "string" ? Number(PERCENTAGE.exec(limit)?.[1]) : Number.NaN;

  return Number.isSafeInteger(percent) ? percentageOf(percent, expected, true) : LIMIT_NOT_VALID;
}

// The Cluster of the check, by the two conditions that F4 asks before it judges a target.
interface ClusterRead {
  readonly conditions: readonly WeightedCondition[];
  readonly infrastructureReady: boolean;
  readonly controlPlaneInitialized: boolean;
}

function clusterOf(context: StatusContext, notes: Note[]): ClusterRead | undefined {
  if (context.cluster === undefined) {
    notes.push({ code: "input-not-given", input: "cluster" });
    return undefined;
  }

  const read = readConditions(context.cluster, "Cluster", context);
  const conditions = listed(read);
  const isTrue = (type: string) => conditionOf(conditions, type)?.status === "True";

  if (read.state === "unknown") notes.push({ code: "field-unreadable", field: "cluster.status.conditions" });
  return {
    conditions,
    infrastructureReady: isTrue("InfrastructureReady"),
    controlPlaneInitialized: isTrue("ControlPlaneInitialized"),
  };
}

function isConditionStatus(value: unknown): value is ConditionStatus {
  return value === "True" || value === "False" || value === "Unknown";
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function checkListOf(checks: Fields | undefined, field: string, notes: Note[]): readonly unknown[] {
  return known(readList(checks?.[field]), `spec.checks.${field}`, notes) ?? [];
}

// The conditions of one of the two lists, each of 0 seconds when it has no timeout.
function conditionChecksOf<Status extends string>(
  checks: Fields | undefined,
  field: string,
  isStatus: (value: unknown) => value is Status,
  notes: Note[],
): ConditionCheck<Status>[] {
  const conditions: ConditionCheck<Status>[] = [];

  for (const entry of checkListOf(checks, field, notes)) {
    if (!isFields(entry) || typeof entry.type !== "string" || !isStatus(entry.status)) {
      notes.push({ code: "field-unreadable", field: `spec.checks.${field}` });
      continue;
    }

    const seconds = known(readCount(entry.timeoutSeconds), `spec.checks.${field}.timeoutSeconds`, notes) ?? 0;

    conditions.push({ type: entry.type, status: entry.status, seconds });
  }
  return conditions;
}

// The one reading of what a check looks for: from the spec of a MachineHealthCheck, or from the `healthCheck` of a part
// of a ClusterClass or of the topology of a Cluster, which holds `checks` in the same shape.
export function checksOf(spec: Fields | undefined, notes: Note[] = []): HealthCheckChecks {
  const checks = known(readFields(spec?.checks), "spec.checks", notes);
  const startup = readCount(checks?.nodeStartupTimeoutSeconds);

  return {
    machineConditions: conditionChecksOf(checks, "unhealthyMachineConditions", isConditionStatus, notes),
    nodeConditions: conditionChecksOf(checks, "unhealthyNodeConditions", isText, notes),
    expressions: checkListOf(checks, "unhealthyExpressions", notes).length,
    startupSeconds: known(startup, "spec.checks.nodeStartupTimeoutSeconds", notes),
  };
}

// The instant of the transition of a condition while it has a status; undefined without a time.
function heldSince(
  conditions: readonly WeightedCondition[],
  type: string,
  status: ConditionStatus,
): number | undefined {
  const condition = conditionOf(conditions, type);

  if (condition?.status !== status || condition.lastTransitionTime.state !== "accepted") return undefined;
  return condition.lastTransitionTime.instant;
}

function isControlPlaneMachine(machine: KubeObjectData): boolean {
  return typeof readEntry(fieldOf(readFields(machine.metadata), "labels"), CONTROL_PLANE_LABEL) === "string";
}

// The earliest time at which a target can turn unhealthy (F4), with what makes it so: the startup timeout first, then
// the conditions of the Machine in the order of the spec. None for a target that the check does not judge yet. The
// clocks that the model cannot read have no part in it: that of a condition of a Node, which is in the workload
// cluster, and that of an expression.
function nextOf(target: Target, checks: HealthCheckChecks, cluster: ClusterRead): NextUnhealthy | undefined {
  const { machine, identity } = target;
  const conditions = listed(target.conditions);

  if (!cluster.infrastructureReady) return undefined;
  if (!cluster.controlPlaneInitialized && !isControlPlaneMachine(machine)) return undefined;

  const startup = checks.startupSeconds ?? MACHINE_SECONDS;
  const found: NextUnhealthy[] = [];

  if (startup > 0 && !isSet(fieldOf(readFields(machine.status), "nodeRef"))) {
    const creation = parseTime(fieldOf(readFields(machine.metadata), "creationTimestamp"));
    const starts = [
      creation.state === "accepted" ? creation.instant : undefined,
      heldSince(conditions, "InfrastructureReady", "True"),
      heldSince(cluster.conditions, "InfrastructureReady", "True"),
      heldSince(cluster.conditions, "ControlPlaneInitialized", "True"),
    ].filter((start) => start !== undefined);

    if (starts.length > 0) {
      const at = Math.max(...starts) + startup * 1000;

      found.push({ machine: identity, at, cause: { form: "no-node" } });
    }
  }
  for (const { type, status, seconds } of checks.machineConditions) {
    const start = heldSince(conditions, type, status);

    if (start === undefined) continue;
    found.push({ machine: identity, at: start + seconds * 1000, cause: { form: "condition", type, status } });
  }
  // The sort keeps the order of two of the same time.
  return found.sort((one, other) => one.at - other.at)[0];
}

// Whether nothing answers the mark of a Machine (F8): it has no controller, or a MachinePool, which does not act on it.
function hasNoRemediator(machine: KubeObjectData): boolean {
  const owners = readList(fieldOf(readFields(machine.metadata), "ownerReferences"));
  const controller = (owners === UNREADABLE ? [] : (owners ?? []))
    .filter(isFields)
    .find((owner) => owner.controller === true);

  if (controller === undefined) return true;
  return controller.kind === "MachinePool" && String(controller.apiVersion).split("/")[0] === "cluster.x-k8s.io";
}

// The remediation of an unhealthy target, the first that holds. The Machine is read with its own pause, and its
// condition even while it is being deleted, since a remediation by the owner is a deletion.
function targetRemediationOf(
  target: Target,
  external: boolean,
  context: StatusContext,
  notes: Note[],
): TargetRemediation {
  const { machine } = target;
  const conditions = listed(target.conditions);
  const owned = conditionOf(conditions, "OwnerRemediated");

  if (!external && owned !== undefined && owned.status !== "True" && hasNoRemediator(machine)) {
    return { state: "no-owner" };
  }

  const pause = pauseOf(MACHINE_RULE, machine, conditions, context, []);
  const activity = { object: machine, rule: MACHINE_RULE, conditions: target.conditions, pause, context };

  // The way of the check first, then the other one (SPEC-0013, P5).
  for (const by of external ? (["external", "owner"] as const) : (["owner", "external"] as const)) {
    const found = machineRemediationOf(activity, by === "owner" ? "OwnerRemediated" : "ExternallyRemediated", notes);

    if (found !== undefined) return { state: "marked", by, activity: found };
  }
  return !external && deletionOf(machine) === true ? { state: "deleting" } : { state: "not-marked" };
}

// The side of the trigger on which a count is; undefined when it is on neither, or is not known.
function sideOf(trigger: RemediationTrigger, count: number | undefined): "above" | "below" | undefined {
  if (trigger.form === "not-valid" || trigger.bound === undefined || count === undefined) return undefined;
  if (count > trigger.bound) return "above";
  return trigger.form === "range" && count < trigger.from ? "below" : undefined;
}

// The four outputs of SPEC-0013, P5, from a check, the Machines of its targets and its Cluster.
export function healthCheckStatusOf(input: HealthCheckInput): HealthCheckStatus {
  const { object, freshness, context } = input;
  const notes: Note[] = [...input.conditions.notes];
  const status = known(readFields(object.status), "status", notes);
  const spec = known(readFields(object.spec), "spec", notes);
  const remediation = known(readFields(spec?.remediation), "spec.remediation", notes);
  const triggerIf = known(readFields(remediation?.triggerIf), "spec.remediation.triggerIf", notes);
  const external = isSet(remediation?.templateRef);
  const { allowed } = remediationOf(listed(input.conditions));

  if (context.machines === undefined) notes.push({ code: "input-not-given", input: "machines" });

  const targets = context.machines?.map((machine) => targetOf(machine, context, notes));
  const unhealthy = targets
    ?.flatMap(({ failed, ...target }) => (failed === undefined ? [] : [{ ...target, failed }]))
    .map((target) => ({
      machine: target.identity,
      verdict: target.failed,
      remediation: targetRemediationOf(target, external, context, notes),
    }))
    .sort((one, other) => byName(one.machine, other.machine));

  // How many targets are in each state.
  const expected = countOf(status, "expectedMachines", notes);
  const healthy = countOf(status, "currentHealthy", notes);
  const waiting =
    expected === undefined || healthy === undefined || unhealthy === undefined
      ? undefined
      : Math.max(0, expected - healthy - unhealthy.length);

  // What holds a remediation back, in the order of the table of P5.
  const cluster = clusterOf(context, notes);
  const trigger = triggerOf(triggerIf, expected);
  const held: RemediationHold[] = [];

  if (freshness.pause.paused) {
    const byCluster =
      context.cluster === undefined
        ? !annotationPauses(object, "", [])
        : fieldOf(readFields(context.cluster.spec), "paused") === true;

    held.push({ cause: "paused", by: byCluster ? "cluster" : "check" });
  }
  if (freshness.marks.some((mark) => mark.cause === "Workload cluster unreachable")) {
    held.push({ cause: "workload-cluster-unreachable" });
  }
  if (trigger.form === "not-valid") held.push({ cause: "trigger-not-valid", because: trigger.because });

  // While one of these three holds, no pass of the check judges a target, and nothing can be next.
  const judges = held.length === 0;

  if (allowed === false) {
    // The count that the limit reads (F5): the targets that are not healthy, those that wait included.
    const count = expected === undefined || healthy === undefined ? undefined : Math.max(0, expected - healthy);

    held.push({ cause: "not-allowed", count, expectedMachines: expected, side: sideOf(trigger, count) });
  }
  if (cluster?.infrastructureReady === false) held.push({ cause: "infrastructure-not-ready" });
  if (cluster?.controlPlaneInitialized === false) held.push({ cause: "control-plane-not-initialized" });
  if (external && allowed === true && waiting !== undefined && unhealthy !== undefined) {
    const asked = waiting + unhealthy.filter((target) => target.remediation.state === "not-marked").length;

    if (asked > 0) held.push({ cause: "not-asked", targets: asked });
  }
  if (cluster === undefined) held.push({ cause: "cluster-not-read" });

  // What can be next.
  const checks = checksOf(spec, notes);
  const next =
    targets === undefined || cluster === undefined
      ? undefined
      : (judges ? targets : [])
          .flatMap((target) => (target.failed === undefined ? (nextOf(target, checks, cluster) ?? []) : []))
          .sort((one, other) => one.at - other.at || byName(one.machine, other.machine));

  // The instants at which what is above changes: one that can be next is due, or a remediation outlasts its threshold.
  const instants = [
    ...(next ?? []).map((entry) => entry.at),
    ...(unhealthy ?? []).map(({ remediation: found }) =>
      found.state === "marked" ? found.activity.threshold?.passesAt : undefined,
    ),
  ].filter((instant) => instant !== undefined);

  if (instants.length > 0 && !Number.isFinite(context.now)) notes.push({ code: "field-unreadable", field: "now" });

  const ahead = instants.filter((instant) => instant > context.now);

  return {
    checks,
    counts: { healthy, unhealthy: unhealthy?.length, waiting },
    trigger,
    next,
    unhealthy,
    held,
    notes: uniqueNotes(notes),
    changesAt: ahead.length === 0 ? undefined : Math.min(...ahead),
  };
}

function machineHealthCheckHealth(input: HealthInput): HealthOutcome {
  const notes: Note[] = [];
  const basis: HealthBasis = {
    form: "targets",
    expectedMachines: countOf(input.status, "expectedMachines", notes),
    currentHealthy: countOf(input.status, "currentHealthy", notes),
  };

  if (notes.length > 0 || conditionOf(input.conditions, "RemediationAllowed") === undefined) {
    return { health: unknownHealth(basis), notes };
  }
  if (basis.expectedMachines !== undefined && basis.currentHealthy === basis.expectedMachines) {
    return { health: { health: "Healthy", restsOn: basis, issues: [] }, notes };
  }

  const machines = input.context.machines;

  if (machines === undefined) {
    return { health: unknownHealth(basis), notes: [{ code: "input-not-given", input: "machines" }] };
  }

  const issues: Issue[] = [];

  for (const machine of machines) {
    const { identity, failed } = targetOf(machine, input.context, notes);

    if (failed !== undefined) issues.push({ form: "machine", name: identity.name, condition: failed });
  }
  return { health: { health: issues.length > 0 ? "Degraded" : "Healthy", restsOn: basis, issues }, notes };
}

export const MACHINE_HEALTH_CHECK_RULE: KindRule = {
  kind: "MachineHealthCheck",
  apiVersion: "cluster.x-k8s.io/v1beta2",
  hasStatus: true,
  summary: [],
  provider: "cluster-api",
  pause: "object-or-cluster",
  observedGeneration: "status",
  followsWorkloadCluster: true,
  deprecatedFailure: false,
  health: machineHealthCheckHealth,
};

export const MACHINE_DRAIN_RULE_RULE: KindRule = noStatusRule("MachineDrainRule", "cluster.x-k8s.io/v1beta2");

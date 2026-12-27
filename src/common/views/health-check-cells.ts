/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the health checks (SPEC-0013, "The list of the health checks", P2), as pure functions of a row
// of the page, a MachineHealthCheck with what the status model returns for it, as the cells of the Machines are
// (`machine-cells.ts`). A mark of state comes from `statusOf`, `conditionsOf` and `healthCheckOf` alone (SPEC-0003, "How a
// view uses it"; SPEC-0013, P5).

import { activityCell, conditionLines } from "./cluster-cells";
import { weightTone } from "./cluster-details";
import { targetNamesOf } from "./health-check-targets";
import { countOf, fieldsOf } from "./objects";
import { clusterCell, replicaHealthCell, stateSearchWords } from "./replica-cells";
import { HEALTH_CHECK_WORDS, REPLICA_WORDS } from "./words";

import type { HealthBasis, RemediationHold } from "../status/index";
import type { ActivityCell, Mark } from "./cluster-cells";
import type { HealthCheckRow } from "./context";
import type { ReplicaClusterCell, ReplicaHealthCell } from "./replica-cells";

// A cell of one text with the lines of its tooltip. The number sorts it ascending: a missing value last.
export interface HealthCheckTextCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly sort: number;
}

// The place of a missing value in an ascending sort of numbers.
const MISSING = Number.POSITIVE_INFINITY;

// The names of a tooltip, before the count of the others.
const NAMES_SHOWN = 10;

// The targets of a check (P2): "<currentHealthy> of <expectedMachines> healthy", "No targets" at 0, or N/A while the
// status does not hold them; it sorts by how many are not healthy (F5), the most first, "No targets" before a count of 0.
export function targetsCell({ check, outputs }: HealthCheckRow): HealthCheckTextCell {
  const { healthy } = outputs.counts;
  // From the status, as the health has it: the basis of the health is not there for a check that is deleting.
  const expected = countOf(fieldsOf(check.status)?.expectedMachines);

  if (healthy === undefined || expected === undefined) {
    return { text: "N/A", tooltip: [REPLICA_WORDS.notWritten], sort: MISSING };
  }
  if (expected === 0) {
    return { text: HEALTH_CHECK_WORDS.noTargets, tooltip: [HEALTH_CHECK_WORDS.noTargetsNote], sort: -0.5 };
  }
  // Taken from 0, so that a count of 0 is not the -0 that a change of sign gives.
  return {
    text: HEALTH_CHECK_WORDS.healthyTargets(healthy, expected),
    tooltip: [],
    sort: 0 - Math.max(0, expected - healthy),
  };
}

// Whether a check that shows no unhealthy target may have one: a trigger that is not valid ends each pass after it wrote
// the targets and how many are healthy, and before it writes a verdict (SPEC-0013, F6). When every target is healthy none
// is unhealthy, and a verdict that is there, of an earlier pass or of another check, is still counted.
export function writesNoVerdict({ outputs: { trigger, unhealthy, counts } }: HealthCheckRow): boolean {
  return trigger.form === "not-valid" && unhealthy?.length === 0 && counts.waiting !== 0;
}

// How many targets are unhealthy (P2, P5), with the names of ten of them at most in the tooltip; N/A when the Machines
// were not read, while the status holds neither the targets nor their number, and while the check writes no verdict, none
// of which is a count of 0 (SPEC-0003, "States that are not the happy one"). It sorts by that number, the highest first.
export function unhealthyCell(row: HealthCheckRow): HealthCheckTextCell {
  const { check, outputs } = row;
  const { unhealthy } = outputs;

  if (unhealthy === undefined) {
    return { text: "N/A", tooltip: [HEALTH_CHECK_WORDS.machinesNotRead], sort: MISSING };
  }

  const written = fieldsOf(check.status);

  if (!Array.isArray(written?.targets) && countOf(written?.expectedMachines) === undefined) {
    return { text: "N/A", tooltip: [REPLICA_WORDS.notWritten], sort: MISSING };
  }
  if (writesNoVerdict(row)) return { text: "N/A", tooltip: [HEALTH_CHECK_WORDS.noVerdict], sort: MISSING };

  const names = unhealthy.map(({ machine }) => machine.name ?? "N/A");
  const more = names.length - NAMES_SHOWN;

  return {
    text: String(names.length),
    tooltip: [...names.slice(0, NAMES_SHOWN), ...(more > 0 ? [HEALTH_CHECK_WORDS.moreNames(more)] : [])],
    sort: 0 - names.length,
  };
}

// Whether remediation is allowed (P2; SPEC-0003, P11): the mark, in the tone of the weight of its condition (P31), and
// after Allowed how many more are, when the bound is under the targets (F6).
export interface HealthCheckRemediationCell {
  // Undefined while `RemediationAllowed` says neither: the cell reads N/A.
  readonly mark: Mark | undefined;
  readonly more: string | undefined;
  // The words of P5, then the lines of the message of the condition, or why the cell reads N/A.
  readonly tooltip: readonly string[];
  // The order of P2, then the number of an Allowed that has one, the lowest first.
  readonly sort: readonly [number, number];
}

// The words of a remediation that is not allowed (P5): how many targets are not healthy and on which side of the trigger
// that is; with no side, as with a status older than the spec, or with a count that is not written, that it is not. The
// row Held back of the details says it too (P6, 6).
export function notAllowedWords({
  count,
  expectedMachines,
  side,
}: Extract<RemediationHold, { cause: "not-allowed" }>): string {
  if (side === undefined || count === undefined || expectedMachines === undefined) {
    return HEALTH_CHECK_WORDS.remediationNotAllowed;
  }
  return (
    HEALTH_CHECK_WORDS.notHealthy(count, expectedMachines) +
    (side === "above" ? HEALTH_CHECK_WORDS.aboveLimit : HEALTH_CHECK_WORDS.belowRange)
  );
}

export function remediationCell({ check, status, outputs }: HealthCheckRow): HealthCheckRemediationCell {
  const { trigger, held } = outputs;
  const { allowed, condition } = status.remediation ?? {};
  const notValid =
    trigger.form !== "not-valid"
      ? []
      : [trigger.because === "range-reversed" ? HEALTH_CHECK_WORDS.rangeReversed : HEALTH_CHECK_WORDS.limitNotValid];

  if (allowed === undefined || condition === undefined) {
    // A condition that is written and says neither says so itself.
    const why = condition === undefined ? [] : conditionLines(condition).map((line) => line.text);
    const tooltip = [...notValid, ...why];

    return {
      mark: undefined,
      more: undefined,
      tooltip: tooltip.length === 0 ? [REPLICA_WORDS.notWritten] : tooltip,
      sort: [4, 0],
    };
  }

  const tone = weightTone(condition.weight);
  const message = condition.message === undefined || condition.message === "" ? [] : conditionLines(condition);
  const lines = message.map((line) => line.text);

  if (!allowed) {
    const hold = held.find((each) => each.cause === "not-allowed");

    return {
      mark: { word: HEALTH_CHECK_WORDS.notAllowed, tone },
      more: undefined,
      tooltip: [...notValid, ...(hold === undefined ? [] : [notAllowedWords(hold)]), ...lines],
      // One below the range holds nothing back that waits, and comes after every Allowed.
      sort: [hold?.side === "below" ? 3 : 0, 0],
    };
  }

  // Only a bound under the targets can stop a remediation (F6): with another, how many more are allowed says nothing.
  const written = fieldsOf(check.status);
  const bound = trigger.form === "not-valid" ? undefined : trigger.bound;
  const expected = countOf(written?.expectedMachines);
  const more =
    bound !== undefined && expected !== undefined && bound < expected
      ? countOf(written?.remediationsAllowed)
      : undefined;

  return {
    mark: { word: HEALTH_CHECK_WORDS.allowed, tone },
    more: more === undefined ? undefined : HEALTH_CHECK_WORDS.moreAllowed(more),
    tooltip: [...notValid, ...lines],
    sort: more === undefined ? [2, 0] : [1, more],
  };
}

// What the health of a check rests on, "<currentHealthy> of <expectedMachines> targets healthy" (P6, 2), for its Status
// section and for its row in the tree of its Cluster (`tree-cells.ts`).
export function targetsBasisText(basis: Extract<HealthBasis, { readonly form: "targets" }>): string {
  return HEALTH_CHECK_WORDS.targetsHealthy(basis.currentHealthy, basis.expectedMachines);
}

// The cells of one row of the list, from the row alone.
export interface HealthCheckRowCells {
  readonly cluster: ReplicaClusterCell;
  readonly targets: HealthCheckTextCell;
  readonly unhealthy: HealthCheckTextCell;
  readonly remediation: HealthCheckRemediationCell;
  readonly activity: ActivityCell;
  readonly condition: ReplicaHealthCell;
  // The words that the search matches, beside the fields of the host (P2).
  readonly search: readonly string[];
  // An input of the model is not loaded yet: Unhealthy, Activity and Condition show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

export function rowCells(row: HealthCheckRow): HealthCheckRowCells {
  const { check, pending } = row;
  const cluster = clusterCell(check, row.cluster);
  const targets = targetsCell(row);
  const remediation = remediationCell(row);
  const activity = activityCell(row.status);
  const condition = replicaHealthCell("MachineHealthCheck", row);

  return {
    cluster,
    targets,
    unhealthy: unhealthyCell(row),
    remediation,
    activity,
    condition,
    // The name of a Machine finds the checks that watch it (P2). Allowed is no word of the search, which would find Not
    // allowed too.
    search: [
      ...(cluster.text === "N/A" ? [] : [cluster.text]),
      ...targetNamesOf(check),
      ...(pending ? [] : stateSearchWords({ health: condition, activity })),
      ...(targets.text === HEALTH_CHECK_WORDS.noTargets ? [targets.text] : []),
      ...(remediation.mark?.word === HEALTH_CHECK_WORDS.notAllowed ? [remediation.mark.word] : []),
    ],
    pending,
  };
}

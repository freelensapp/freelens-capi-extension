/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the drain rules (SPEC-0013, P9), as text, tooltip lines and sort keys, from the row that
// `drainRuleRowOf` computes (`context.ts`). Pure: the page and the details draw them.

import { activityCell } from "./cluster-cells";
import { drainRuleIsValid, entriesOf } from "./drain-rule-machines";
import { fieldsOf } from "./objects";
import { DRAIN_RULE_WORDS } from "./words";

import type { ActivityCell } from "./cluster-cells";
import type { DrainRuleRow } from "./context";
import type { DrainRuleMachines } from "./drain-rule-machines";

// What a drain does with the Pods of a rule (F11).
export type DrainRuleBehavior = "Drain" | "Skip" | "WaitCompleted";

export interface DrainRuleTextCell {
  readonly text: string;
  readonly tooltip: readonly string[];
  readonly sort: number | string;
}

// The behavior, with the mark Deleting of the model after it, undefined for a rule that is not deleting.
export interface DrainRuleBehaviorCell extends DrainRuleTextCell {
  readonly deleting: ActivityCell | undefined;
}

// The Machines: the text, and whether it is a door to the page of the Machines under `drain-rule`.
export interface DrainRuleMachinesCell extends DrainRuleTextCell {
  readonly door: boolean;
}

export interface DrainRuleRowCells {
  readonly behavior: DrainRuleBehaviorCell;
  readonly order: DrainRuleTextCell;
  readonly machines: DrainRuleMachinesCell;
  readonly pods: DrainRuleTextCell;
  // The words that the search matches, beside the fields of the host (P9).
  readonly search: readonly string[];
}

// The place of a missing word and of a missing number in an ascending sort.
const LAST_WORD = "\uffff";
const LAST = Number.POSITIVE_INFINITY;

const BEHAVIORS: readonly DrainRuleBehavior[] = ["Drain", "Skip", "WaitCompleted"];

const drainOf = (row: DrainRuleRow) => fieldsOf(fieldsOf(row.rule.spec)?.drain);

// The behavior of a rule, when it is one of the three words of the project (F11).
export function behaviorOf(row: DrainRuleRow): DrainRuleBehavior | undefined {
  const written = drainOf(row)?.behavior;

  return BEHAVIORS.find((behavior) => behavior === written);
}

function behaviorCell(row: DrainRuleRow): DrainRuleBehaviorCell {
  const behavior = behaviorOf(row);
  const activity = activityCell(row.status);
  // The kind has no status, so Deleting is the one activity that the model gives it.
  const deleting = activity.marks.length === 0 ? undefined : activity;

  if (behavior !== undefined) return { text: behavior, tooltip: [], sort: behavior, deleting };

  const written = drainOf(row)?.behavior;
  const why =
    written === undefined || written === null || written === ""
      ? DRAIN_RULE_WORDS.behaviorNotSet
      : DRAIN_RULE_WORDS.behaviorNotKnown;

  return { text: "N/A", tooltip: [why], sort: LAST_WORD, deleting };
}

// The order (P9): that of a rule that drains, which may be below 0, 0 when unset, and the 0 that the project gives the
// Pods of WaitCompleted.
function orderCell(row: DrainRuleRow): DrainRuleTextCell {
  switch (behaviorOf(row)) {
    case "Drain": {
      const written = drainOf(row)?.order;

      if (written === undefined || written === null) {
        return { text: "0", tooltip: [DRAIN_RULE_WORDS.orderNotSet], sort: 0 };
      }
      return Number.isSafeInteger(written)
        ? { text: String(written), tooltip: [], sort: written as number }
        : { text: "N/A", tooltip: [DRAIN_RULE_WORDS.orderNotWhole], sort: LAST };
    }
    case "WaitCompleted":
      return { text: "0", tooltip: [DRAIN_RULE_WORDS.orderFixed], sort: 0 };
    case "Skip":
      return { text: "N/A", tooltip: [DRAIN_RULE_WORDS.orderOfSkip], sort: LAST };
    case undefined:
      return { text: "N/A", tooltip: [], sort: LAST };
  }
}

// The Machines (P9), in this order: a rule with a selector that is not valid, those of the whole namespace, then by the
// number, the highest first, and last with no number, which stays a door: the page of the Machines lists them when no label of a Cluster is asked, and says why it cannot
// when one is.
function machinesCell({ rule }: DrainRuleRow, machines: DrainRuleMachines): DrainRuleMachinesCell {
  if (!drainRuleIsValid(rule)) {
    return { text: DRAIN_RULE_WORDS.selectorNotValid, tooltip: [], sort: Number.NEGATIVE_INFINITY, door: false };
  }
  if (entriesOf(rule, "machines").length === 0) {
    return { text: DRAIN_RULE_WORDS.allOfNamespace, tooltip: [], sort: Number.MIN_SAFE_INTEGER, door: true };
  }
  if (machines.state === "read") {
    const count = machines.machines.length;

    return { text: DRAIN_RULE_WORDS.machines(count), tooltip: [], sort: 0 - count, door: true };
  }

  const why =
    machines.state === "pending"
      ? []
      : [machines.kind === "machines" ? DRAIN_RULE_WORDS.machinesNotRead : DRAIN_RULE_WORDS.clustersNotRead];

  return { text: DRAIN_RULE_WORDS.machinesNoNumber, tooltip: why, sort: LAST, door: true };
}

// The Pods (P9): all, then by how many selectors, the most first.
function podsCell({ rule }: DrainRuleRow): DrainRuleTextCell {
  const count = entriesOf(rule, "pods").length;

  return count === 0
    ? { text: DRAIN_RULE_WORDS.allPods, tooltip: [], sort: Number.MIN_SAFE_INTEGER }
    : { text: DRAIN_RULE_WORDS.selectors(count), tooltip: [], sort: 0 - count };
}

export function drainRuleCells(row: DrainRuleRow, machines: DrainRuleMachines): DrainRuleRowCells {
  const behavior = behaviorCell(row);
  const applied = machinesCell(row, machines);

  return {
    behavior,
    order: orderCell(row),
    machines: applied,
    pods: podsCell(row),
    search: [
      ...(behavior.text === "N/A" ? [] : [behavior.text]),
      ...(behavior.deleting?.marks.map((mark) => mark.word) ?? []),
      ...(applied.text === DRAIN_RULE_WORDS.selectorNotValid ? [applied.text] : []),
    ],
  };
}

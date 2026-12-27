/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of a MachineDrainRule (SPEC-0013, P10), as data: the sections Rule, Machines, Pods and Order among the
// rules, for the drawer of its page and the panel of the host. Pure.

import { inputStateOf } from "./context";
import { behaviorOf, drainRuleCells } from "./drain-rule-cells";
import { drainRuleIsValid, entriesOf, machinesOfDrainRule, rulesTriedBefore } from "./drain-rule-machines";
import { selectorText } from "./label-selector";
import { nameOf, namespaceOf } from "./objects";
import { failuresOf, permissionOf } from "./reference-sections";
import { DRAIN_RULE_DETAIL_WORDS, DRAIN_RULE_WORDS, HEALTH_CHECK_DETAIL_WORDS, JOINED_KIND_WORDS } from "./words";

import type { ContextIndex, DrainRuleRow } from "./context";
import type { DrainRuleBehaviorCell, DrainRuleTextCell } from "./drain-rule-cells";

const CORE = "cluster.x-k8s.io";

// Why the row Applies to and "Tried before this rule" are not read, with the messages and the permission of a refusal.
export interface DrainRuleUnread {
  readonly state: "unread";
  readonly why: string;
  readonly messages: readonly string[];
  readonly permission: string | undefined;
}

export type DrainRuleAppliesTo =
  | {
      readonly state: "read";
      readonly text: string;
      // Every Cluster of those Machines, by name, whether the view read it, so that its name is a link.
      readonly clusters: readonly { readonly name: string; readonly found: boolean }[];
    }
  | { readonly state: "pending" }
  | { readonly state: "not-valid" }
  | DrainRuleUnread;

export type DrainRulesBefore =
  | { readonly state: "read"; readonly names: readonly string[] }
  // The rule applies to no Machine, so no drain tries it, first or later.
  | { readonly state: "no-machine" }
  | { readonly state: "pending" }
  | { readonly state: "not-valid" }
  | DrainRuleUnread;

export interface MachineDrainRuleDetails {
  // Every selector of the rule is valid; false puts the notice of P10, 6 first.
  readonly valid: boolean;
  readonly rule: {
    readonly behavior: DrainRuleBehaviorCell;
    readonly behaviorNote: string | undefined;
    readonly order: DrainRuleTextCell;
    readonly orderNote: string | undefined;
  };
  // One line for each entry, none for the words of an empty list.
  readonly machines: { readonly lines: readonly string[]; readonly appliesTo: DrainRuleAppliesTo };
  readonly pods: { readonly lines: readonly string[] };
  readonly before: DrainRulesBefore;
}

// A selector in the form of P7, "all" when it is absent or empty.
function textOfSelector(selector: unknown): string {
  return selectorText(selector) ?? HEALTH_CHECK_DETAIL_WORDS.notShown(DRAIN_RULE_DETAIL_WORDS.validSelector);
}

// Why the Machines or the Clusters of the namespace of the rule, on which both rows rest, were not read.
function unreadOf(index: ContextIndex, namespace: string, kind: "machines" | "clusters"): DrainRuleUnread {
  const { reads } = index.objects;
  const key = index.objects[kind]?.key;
  const [one, noun] = kind === "machines" ? ["Machine", "Machines"] : ["Cluster", "Clusters"];
  const state = inputStateOf(reads, key, namespace);

  if (state === "not-served") {
    const why = JOINED_KIND_WORDS.notServed(one, `${CORE}/v1beta2`);

    return { state: "unread", why, messages: [], permission: undefined };
  }
  if (state !== "held") {
    return {
      state: "unread",
      why: JOINED_KIND_WORDS.notSelected(noun, namespace),
      messages: [],
      permission: undefined,
    };
  }

  const failures = failuresOf(reads, key, namespace);

  return {
    state: "unread",
    why: DRAIN_RULE_DETAIL_WORDS.heldBack(noun),
    messages: failures.map((failure) => failure.message),
    permission: permissionOf(kind, CORE, failures),
  };
}

export function machineDrainRuleDetailsOf(index: ContextIndex, row: DrainRuleRow): MachineDrainRuleDetails {
  const words = DRAIN_RULE_DETAIL_WORDS;
  const { rule } = row;
  const namespace = namespaceOf(rule) ?? "";
  const valid = drainRuleIsValid(rule);
  const applied = machinesOfDrainRule(index, rule);
  const { behavior, order } = drainRuleCells(row, applied);
  const word = behaviorOf(row);

  const appliesTo = (): DrainRuleAppliesTo => {
    if (!valid) return { state: "not-valid" };
    if (applied.state === "pending") return applied;
    if (applied.state === "unread") return unreadOf(index, namespace, applied.kind);
    return {
      state: "read",
      text: `${DRAIN_RULE_WORDS.machines(applied.machines.length)} of ${words.clustersCount(applied.clusters.length)}`,
      clusters: applied.clusters.map((name) => ({ name, found: index.clusters.has(`${namespace}/${name}`) })),
    };
  };
  const before = (): DrainRulesBefore => {
    if (!valid) return { state: "not-valid" };
    if (applied.state === "pending") return applied;
    if (applied.state === "unread") return unreadOf(index, namespace, applied.kind);
    if (applied.machines.length === 0) return { state: "no-machine" };
    return {
      state: "read",
      names: rulesTriedBefore(index, rule, index.objects.drainRules?.items ?? []).map((each) => nameOf(each) ?? "N/A"),
    };
  };

  return {
    valid,
    rule: {
      behavior,
      behaviorNote: word === undefined ? undefined : words.behaviors[word],
      order,
      orderNote: word === "Drain" ? words.orderOfDrain : word === "WaitCompleted" ? words.orderOfWait : undefined,
    },
    machines: {
      lines: entriesOf(rule, "machines").map(({ selector, clusterSelector }) =>
        words.machinesOf(textOfSelector(selector), textOfSelector(clusterSelector)),
      ),
      appliesTo: appliesTo(),
    },
    pods: {
      lines: entriesOf(rule, "pods").map(({ selector, namespaceSelector }) =>
        words.podsIn(textOfSelector(selector), textOfSelector(namespaceSelector)),
      ),
    },
    before: before(),
  };
}

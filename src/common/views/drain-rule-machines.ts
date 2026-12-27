/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Which Machines a MachineDrainRule applies to (SPEC-0013, F12, P10): the one place of that rule, for the page of the
// drain rules, their details, the filter `drain-rule` of the page of the Machines and the row Drain rules of a Machine.
// Every selector is read by `label-selector.ts`, empty as all (P11). It gives no health and no tone.

import { inputStateOf } from "./context";
import { selectorIsValid, selectorSelects } from "./label-selector";
import { compareText, fieldsOf, listOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";

import type { KubeObjectData } from "../status/index";
import type { ContextIndex } from "./context";
import type { DetailsAddress } from "./details-address";

// The entries of a list of selectors of a rule, `spec.machines` or `spec.pods`; none for a list that is absent or empty.
export function entriesOf(rule: KubeObjectData, list: "machines" | "pods") {
  return listOf(fieldsOf(rule.spec)?.[list]).map((entry) => fieldsOf(entry) ?? {});
}

const labelsOf = (object: KubeObjectData | undefined) =>
  object === undefined ? undefined : metadataOf(object)?.labels;

// Whether Kubernetes accepts every selector of a rule, those of its Machines and those of its Pods: one that it refuses,
// in any rule of a namespace, fails the drain of every Machine of that namespace (F12).
export function drainRuleIsValid(rule: KubeObjectData): boolean {
  return (
    entriesOf(rule, "machines").every(
      ({ selector, clusterSelector }) => selectorIsValid(selector) && selectorIsValid(clusterSelector),
    ) &&
    entriesOf(rule, "pods").every(
      ({ selector, namespaceSelector }) => selectorIsValid(selector) && selectorIsValid(namespaceSelector),
    )
  );
}

// Whether a rule applies to a Machine, with the Cluster that its `spec.clusterName` names, undefined for one that is not
// found, which only an entry with no `clusterSelector`, or an empty one, matches; never with a selector that is not valid.
export function drainRuleAppliesTo(
  rule: KubeObjectData,
  machine: KubeObjectData,
  cluster: KubeObjectData | undefined,
): boolean {
  if (namespaceOf(rule) !== namespaceOf(machine) || !drainRuleIsValid(rule)) return false;

  const entries = entriesOf(rule, "machines");

  return (
    entries.length === 0 ||
    entries.some(
      ({ selector, clusterSelector }) =>
        selectorSelects(selector, labelsOf(machine), "all") &&
        // With no Cluster, no label: a selector of labels that must not be there would match them.
        (cluster === undefined
          ? selectorIsEmpty(clusterSelector)
          : selectorSelects(clusterSelector, labelsOf(cluster), "all")),
    )
  );
}

// Whether a selector is absent or empty, and so matches every Cluster, one that is not found too. The two answers for an
// empty selector differ for that one alone.
function selectorIsEmpty(selector: unknown): boolean {
  return selectorSelects(selector, {}, "all") && !selectorSelects(selector, {}, "none");
}

// Whether the labels of its Cluster alone tell that a rule applies to a Machine: an entry selects the Machine and asks
// them, and none applies whatever its Cluster is.
export function asksClusterOf(rule: KubeObjectData, machine: KubeObjectData): boolean {
  return (
    namespaceOf(rule) === namespaceOf(machine) &&
    drainRuleIsValid(rule) &&
    !drainRuleAppliesTo(rule, machine, undefined) &&
    entriesOf(rule, "machines").some(({ selector }) => selectorSelects(selector, labelsOf(machine), "all"))
  );
}

const clusterNameOf = (machine: KubeObjectData) => textOf(fieldsOf(machine.spec)?.clusterName);

function clusterOf(index: ContextIndex, machine: KubeObjectData): KubeObjectData | undefined {
  return index.clusters.get(`${namespaceOf(machine) ?? ""}/${clusterNameOf(machine) ?? ""}`);
}

function byName(one: KubeObjectData, other: KubeObjectData): number {
  return compareText(nameOf(one) ?? "", nameOf(other) ?? "");
}

// What the view knows of the Machines of a rule: those that it applies to, by name, and the names of their Clusters, each
// once, by name; still loading; or that its Machines or its Clusters, the first in this order, were not read.
export type DrainRuleMachines =
  | { readonly state: "read"; readonly machines: readonly KubeObjectData[]; readonly clusters: readonly string[] }
  | { readonly state: "pending" }
  | { readonly state: "unread"; readonly kind: "machines" | "clusters" };

export function machinesOfDrainRule(index: ContextIndex, rule: KubeObjectData): DrainRuleMachines {
  const { reads, machines, clusters } = index.objects;
  const namespace = namespaceOf(rule) ?? "";
  const machinesRead = inputStateOf(reads, machines.key, namespace);
  const clustersRead = inputStateOf(reads, clusters?.key, namespace);

  // One that was not read stays so, whatever the other still brings.
  if (machinesRead !== "given" && machinesRead !== "pending") return { state: "unread", kind: "machines" };
  if (clustersRead !== "given" && clustersRead !== "pending") return { state: "unread", kind: "clusters" };
  if (machinesRead === "pending" || clustersRead === "pending") return { state: "pending" };

  const applied = machines.items
    .filter((machine) => drainRuleAppliesTo(rule, machine, clusterOf(index, machine)))
    .sort(byName);
  const names = new Set(applied.flatMap((machine) => clusterNameOf(machine) ?? []));

  return { state: "read", machines: applied, clusters: [...names].sort(compareText) };
}

// The Machines that the page of the Machines lists under a rule (P8): those above, and with the Clusters not read, or
// still loading, those of a rule that asks the labels of the Cluster of no Machine, which need no Cluster to be told.
export type ListedDrainRuleMachines =
  | Pick<Extract<DrainRuleMachines, { state: "read" }>, "state" | "machines">
  | Exclude<DrainRuleMachines, { state: "read" }>;

export function listedMachinesOfDrainRule(index: ContextIndex, rule: KubeObjectData): ListedDrainRuleMachines {
  const { reads, machines } = index.objects;
  const applied = machinesOfDrainRule(index, rule);

  if (applied.state === "read" || inputStateOf(reads, machines.key, namespaceOf(rule) ?? "") !== "given") {
    return applied;
  }
  // The Machines are read, so the Clusters are what is missing.
  if (machines.items.some((machine) => asksClusterOf(rule, machine))) return applied;
  return {
    state: "read",
    machines: machines.items.filter((machine) => drainRuleAppliesTo(rule, machine, undefined)).sort(byName),
  };
}

// The rules among these that apply to a Machine, by name in code units, the order in which its drain tries them (F12).
export function drainRulesOfMachine(
  index: ContextIndex,
  machine: KubeObjectData,
  rules: readonly KubeObjectData[],
): readonly KubeObjectData[] {
  const cluster = clusterOf(index, machine);

  return rules.filter((rule) => drainRuleAppliesTo(rule, machine, cluster)).sort(byName);
}

// The rules that the list shows under its filter by a Cluster (P3), of those that the page read: each of them with no
// filter, none for a value that names no Cluster, and whether the Clusters that tell it are read: `missing` for a Cluster
// that is not in its namespace, which the page read.
export interface ListedDrainRules {
  readonly items: readonly KubeObjectData[];
  readonly state: "read" | "missing" | "pending" | "not-read";
}

export function listedDrainRulesOf(
  rules: readonly KubeObjectData[],
  filter: DetailsAddress,
  index: ContextIndex,
): ListedDrainRules {
  if (filter.state === "closed") return { items: rules, state: "read" };
  if (filter.state === "invalid") return { items: [], state: "read" };

  const { namespace, name } = filter;
  const read = inputStateOf(index.objects.reads, index.objects.clusters?.key, namespace);

  if (read !== "given") return { items: [], state: read === "pending" ? "pending" : "not-read" };

  const cluster = index.clusters.get(`${namespace}/${name}`);

  if (cluster === undefined) return { items: [], state: "missing" };
  return { items: rules.filter((rule) => isOfCluster(rule, cluster)), state: "read" };
}

// Whether a rule can apply to a Machine of a Cluster (P3): the selectors of the Machines say nothing here. A rule with a
// selector that is not valid is of every Cluster of its namespace, since it fails the drain of each (F12).
function isOfCluster(rule: KubeObjectData, cluster: KubeObjectData): boolean {
  if (namespaceOf(rule) !== namespaceOf(cluster)) return false;

  const entries = entriesOf(rule, "machines");

  return (
    entries.length === 0 ||
    !drainRuleIsValid(rule) ||
    entries.some(({ clusterSelector }) => selectorSelects(clusterSelector, labelsOf(cluster), "all"))
  );
}

// The rules of the namespace that are tried before a rule (P10, 5): of a lower name, and that apply to a Machine that it
// applies to, by name; none while its Machines are not known (`machinesOfDrainRule`), which the caller says.
export function rulesTriedBefore(
  index: ContextIndex,
  rule: KubeObjectData,
  rules: readonly KubeObjectData[],
): readonly KubeObjectData[] {
  const applied = machinesOfDrainRule(index, rule);

  if (applied.state !== "read") return [];
  return rules
    .filter(
      (other) =>
        namespaceOf(other) === namespaceOf(rule) &&
        byName(other, rule) < 0 &&
        applied.machines.some((machine) => drainRuleAppliesTo(other, machine, clusterOf(index, machine))),
    )
    .sort(byName);
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Machines of a MachineHealthCheck in the three groups of SPEC-0013, P4, by the name and the namespace of each
// Machine that the view read: those that `status.targets` names, those that the controller skips for an annotation (F1),
// and those that the selector selects and that no pass counted yet (F2). It gives no health and no tone.

import { CLUSTER_NAME_LABEL } from "../status/index";
import { selectorSelects } from "./label-selector";
import { annotationOf, compareText, fieldsOf, labelOf, listOf, nameOf, namespaceOf, textOf } from "./objects";

import type { KubeObjectData, MachineHealthCheckObject, MachineObject } from "../status/index";

// The two annotations, by name, that keep a Machine out of every check, whatever their value
// (core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:306-313, 457-466).
const SKIPPING = ["cluster.x-k8s.io/paused", "cluster.x-k8s.io/skip-remediation"];

// A target of `status.targets`, with its Machine when the view read one of that name.
export interface CheckTarget {
  readonly name: string;
  readonly machine: MachineObject | undefined;
}

// A Machine that the check leaves out, with those of the two annotations of F1 that it carries, by name.
export interface SkippedMachine {
  readonly name: string;
  readonly annotations: readonly string[];
}

// The three groups of P4, each by name, in code units.
export interface CheckGroups {
  readonly targets: readonly CheckTarget[];
  readonly skipped: readonly SkippedMachine[];
  readonly notYetIn: readonly string[];
}

// The names of `status.targets`, each once, in the order of the status.
export function targetNamesOf(check: KubeObjectData): readonly string[] {
  const written = listOf(fieldsOf(check.status)?.targets).filter((target) => typeof target === "string");

  return [...new Set(written)];
}

// Whether a Machine is a target of a check: its name in `status.targets`, in the namespace of the check. The page of the
// Machines keeps its rows by it under the filter `health-check` (P8).
export function isTargetOf(check: KubeObjectData, machine: KubeObjectData): boolean {
  return namespaceOf(check) === namespaceOf(machine) && targetNamesOf(check).includes(nameOf(machine) ?? "");
}

// The groups of a check among the Machines that the view read, of any namespace. A target is found by its name alone, also
// once it lost the label of its Cluster, since the status names it until the next pass. A selector that Kubernetes refuses
// selects nothing, and ends the pass before it writes the targets (F1), so the two other groups are then empty.
export function checkGroupsOf(check: MachineHealthCheckObject, machines: readonly MachineObject[]): CheckGroups {
  const spec = fieldsOf(check.spec);
  const clusterName = textOf(spec?.clusterName);
  const names = [...targetNamesOf(check)].sort(compareText);
  const named = new Set(names);
  const beside = machines.filter((machine) => namespaceOf(machine) === namespaceOf(check));
  const byName = new Map(beside.map((machine) => [nameOf(machine) ?? "", machine]));
  const skipped: SkippedMachine[] = [];
  const notYetIn: string[] = [];

  for (const [name, machine] of byName) {
    if (named.has(name) || clusterName === undefined || labelOf(machine, CLUSTER_NAME_LABEL) !== clusterName) continue;
    if (!selectorSelects(spec?.selector, fieldsOf(machine.metadata)?.labels, "all")) continue;

    const annotations = SKIPPING.filter((annotation) => annotationOf(machine, annotation) !== undefined);

    if (annotations.length > 0) skipped.push({ name, annotations });
    else notYetIn.push(name);
  }
  return {
    targets: names.map((name) => ({ name, machine: byName.get(name) })),
    skipped: skipped.sort((one, other) => compareText(one.name, other.name)),
    notYetIn: notYetIn.sort(compareText),
  };
}

// How a check watches a Machine: in which of the three groups of P4 it is, undefined for none of them (SPEC-0021, "When an
// action is off").
export type CheckWatch = "target" | "skipped" | "not-yet-in";

export function watchOf(check: MachineHealthCheckObject, machine: MachineObject): CheckWatch | undefined {
  if (isTargetOf(check, machine)) return "target";

  const { skipped, notYetIn } = checkGroupsOf(check, [machine]);

  return skipped.length > 0 ? "skipped" : notYetIn.length > 0 ? "not-yet-in" : undefined;
}

// The checks whose `status.targets` names a Machine, by name: the row Health checks of a Machine (P12), and "also watched
// by" of an unhealthy target (P6, 5).
export function checksWatching(
  machine: { readonly namespace: string; readonly name: string },
  checks: readonly MachineHealthCheckObject[],
): readonly MachineHealthCheckObject[] {
  return checks
    .filter((check) => namespaceOf(check) === machine.namespace && targetNamesOf(check).includes(machine.name))
    .sort((one, other) => compareText(nameOf(one) ?? "", nameOf(other) ?? ""));
}

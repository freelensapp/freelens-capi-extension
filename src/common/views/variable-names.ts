/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The names of the variables of a Cluster, and of the variables and the patches of a ClusterClass, which their details
// show, and nothing else of them (SPEC-0005, P20): what a Cluster sets for a variable can carry the fields that
// SPEC-0001, A3 never shows and whatever a user writes there, and the patches of a class write fields into its
// templates. This module alone reads them in a view, for their names, which the check of Safety of
// `src/renderer/read-only.test.ts` asserts; the names come from `spec.topology` of a Cluster
// (api/core/v1beta2/cluster_types.go:586, 1332) and from `spec` of a ClusterClass
// (api/core/v1beta2/clusterclass_types.go:128, 137, 890, 1298).
//
// SPEC-0012, P1 adds the names of the overrides of the control plane and of the workers of a topology
// (api/core/v1beta2/cluster_types.go:1347-1378); and, of a class, the names of its status, which hold what an external
// patch discovers, and, beside a name, the members that are a boolean, a word of a closed set or a name alone:
// `required`, the `type` of a schema, `definitionsConflict` and `from` of a variable; whether a patch has a condition,
// whether it is inline or external, and what its selectors match (api/core/v1beta2/clusterclass_types.go:885-962,
// 1293-1438, 1658-1705). No value, default, example, description, text of a condition, JSON patch, handler or setting is
// read, of a class or of an override: the check of Safety holds the members that this module may name in a closed list.

import { fieldsOf, groupOf, listOf, textOf } from "./objects";

import type { KubeObjectData } from "../status/index";
import type { Fields } from "./objects";

// The names of the variables of a Cluster alone, under a name that the check of Safety does not take for a read of them.
export interface VariableNames {
  readonly variableNames: readonly string[];
}

// A name or a word as written, undefined when it is missing or empty.
function written(field: unknown): string | undefined {
  const text = textOf(field);

  return text === "" ? undefined : text;
}

// The entries of a list by their names, each name once, in their order; an entry with no name is left out.
function entriesOf(list: unknown): ReadonlyMap<string, Fields> {
  const entries = new Map<string, Fields>();

  for (const each of listOf(list)) {
    const entry = fieldsOf(each);
    const name = written(entry?.name);

    if (entry !== undefined && name !== undefined && !entries.has(name)) entries.set(name, entry);
  }
  return entries;
}

function isOfClusterApi(object: KubeObjectData, kind: string): boolean {
  return groupOf(textOf(object.apiVersion) ?? "") === "cluster.x-k8s.io" && textOf(object.kind) === kind;
}

export function variableNamesOf(cluster: KubeObjectData): VariableNames {
  if (!isOfClusterApi(cluster, "Cluster")) return { variableNames: [] };
  return { variableNames: [...entriesOf(fieldsOf(fieldsOf(cluster.spec)?.topology)?.variables).keys()] };
}

// The six words of the type of a schema that the view shows (SPEC-0012, P1).
export type SchemaType = "object" | "array" | "string" | "integer" | "number" | "boolean";
const SCHEMA_TYPES: readonly SchemaType[] = ["object", "array", "string", "integer", "number", "boolean"];

// A definition of a variable in the status of a class: from where it comes, "inline" or the name of a patch.
export interface DefinitionName {
  readonly from: string;
  readonly required: boolean | undefined;
  readonly type: SchemaType | undefined;
}

// A variable of a class, by the members that the decision lets a view show (SPEC-0012, P1).
export interface ClassVariableName {
  readonly name: string;
  readonly inSpec: boolean;
  readonly required: boolean | undefined;
  readonly type: SchemaType | undefined;
  // Undefined when the status has no entry of the name.
  readonly conflict: boolean | undefined;
  readonly from: readonly DefinitionName[];
}

// The selector of a definition of an inline patch: a kind, and the parts of a class that it matches.
export interface PatchSelector {
  readonly apiVersion: string | undefined;
  readonly kind: string | undefined;
  readonly controlPlane: boolean;
  readonly infrastructureCluster: boolean;
  readonly machineDeploymentClasses: readonly string[];
  readonly machinePoolClasses: readonly string[];
}

export interface ClassPatchName {
  readonly name: string;
  readonly conditional: boolean;
  readonly form: "inline" | "external" | undefined;
  readonly selectors: readonly PatchSelector[];
}

function flagOf(field: unknown): boolean | undefined {
  return typeof field === "boolean" ? field : undefined;
}

// The type of the schema of a variable or of a definition; a word that is none of the six reads as none.
function schemaTypeOf(entry: Fields | undefined): SchemaType | undefined {
  const type = textOf(fieldsOf(fieldsOf(entry?.schema)?.openAPIV3Schema)?.type);

  return SCHEMA_TYPES.find((word) => word === type);
}

// The definitions of an entry of the status, in its order; one that does not say from where it comes is left out.
function definitionNamesOf(entry: Fields | undefined): DefinitionName[] {
  return listOf(entry?.definitions).flatMap((each) => {
    const definition = fieldsOf(each);
    const from = written(definition?.from);

    return from === undefined ? [] : [{ from, required: flagOf(definition?.required), type: schemaTypeOf(definition) }];
  });
}

// The variables of a class: those of its spec in its order, then those that its status alone holds. The members of a
// name of the spec are those of its entry there; those of a name of the status alone are in its definitions.
export function classVariableNamesOf(clusterClass: KubeObjectData): ClassVariableName[] {
  if (!isOfClusterApi(clusterClass, "ClusterClass")) return [];

  const ofSpec = entriesOf(fieldsOf(clusterClass.spec)?.variables);
  const ofStatus = entriesOf(fieldsOf(clusterClass.status)?.variables);

  return [...new Set([...ofSpec.keys(), ...ofStatus.keys()])].map((name) => {
    const defined = ofSpec.get(name);
    const entry = ofStatus.get(name);

    return {
      name,
      inSpec: defined !== undefined,
      required: flagOf(defined?.required),
      type: schemaTypeOf(defined),
      conflict: entry === undefined ? undefined : entry.definitionsConflict === true,
      from: definitionNamesOf(entry),
    };
  });
}

// The names of a list of classes of workers that a selector writes, a pattern among them, each as written.
function classNamesOf(part: unknown): string[] {
  return listOf(fieldsOf(part)?.names).flatMap((each) => written(each) ?? []);
}

function patchSelectorOf(definition: unknown): PatchSelector {
  const selector = fieldsOf(fieldsOf(definition)?.selector);
  const matched = fieldsOf(selector?.matchResources);

  return {
    apiVersion: written(selector?.apiVersion),
    kind: written(selector?.kind),
    controlPlane: matched?.controlPlane === true,
    infrastructureCluster: matched?.infrastructureCluster === true,
    machineDeploymentClasses: classNamesOf(matched?.machineDeploymentClass),
    machinePoolClasses: classNamesOf(matched?.machinePoolClass),
  };
}

// The patches of a class, in the order in which they apply. Of its condition and of what is external to it, the
// presence alone is read, a boolean in the expression that reads it (P1).
export function classPatchNamesOf(clusterClass: KubeObjectData): ClassPatchName[] {
  if (!isOfClusterApi(clusterClass, "ClusterClass")) return [];
  return [...entriesOf(fieldsOf(clusterClass.spec)?.patches)].map(([name, patch]) => {
    const selectors = listOf(patch.definitions).map(patchSelectorOf);
    const isExternal = fieldsOf(patch.external) !== undefined;

    return {
      name,
      conditional: (patch.enabledIf ?? undefined) !== undefined,
      form: selectors.length > 0 ? "inline" : isExternal ? "external" : undefined,
      selectors,
    };
  });
}

// The names alone of the variables of a class, in the order of `classVariableNamesOf` (SPEC-0012, P1): those that a
// Cluster can set.
export function definedVariableNamesOf(clusterClass: KubeObjectData): readonly string[] {
  return classVariableNamesOf(clusterClass).map(({ name }) => name);
}

// The names of the overrides of the parts of a topology (SPEC-0012, P1): those of the control plane, and those of each
// entry of the workers, by the name of the entry, in the two lists of its topology.
export interface OverrideNames {
  readonly controlPlane: readonly string[];
  readonly machineDeployments: ReadonlyMap<string, readonly string[]>;
  readonly machinePools: ReadonlyMap<string, readonly string[]>;
}

function namesOverriddenBy(part: unknown): string[] {
  return [...entriesOf(fieldsOf(fieldsOf(part)?.variables)?.overrides).keys()];
}

function overridesByEntry(entries: unknown): ReadonlyMap<string, readonly string[]> {
  return new Map([...entriesOf(entries)].map(([name, entry]) => [name, namesOverriddenBy(entry)]));
}

export function overrideNamesOf(cluster: KubeObjectData): OverrideNames {
  const topology = isOfClusterApi(cluster, "Cluster") ? fieldsOf(fieldsOf(cluster.spec)?.topology) : undefined;
  const workers = fieldsOf(topology?.workers);

  return {
    controlPlane: namesOverriddenBy(topology?.controlPlane),
    machineDeployments: overridesByEntry(workers?.machineDeployments),
    machinePools: overridesByEntry(workers?.machinePools),
  };
}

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
// SPEC-0012, P1 adds the names of its status, which hold what an external patch discovers, and those of the overrides of
// the control plane and of the workers of a topology (api/core/v1beta2/cluster_types.go:1347-1378).

import { fieldsOf, groupOf, listOf, textOf } from "./objects";

import type { KubeObjectData } from "../status/index";

// The names alone, under names that the check of Safety does not take for a read of the variables or the patches.
export interface VariableNames {
  readonly variableNames: readonly string[];
  readonly patchNames: readonly string[];
}

const NONE: VariableNames = { variableNames: [], patchNames: [] };

// The names of the entries of a list, each once, in their order; an entry with no name is left out.
function namesOf(list: unknown): string[] {
  const names = listOf(list).flatMap((entry) => {
    const name = textOf(fieldsOf(entry)?.name);

    return name === undefined || name === "" ? [] : [name];
  });

  return [...new Set(names)];
}

export function variableNamesOf(object: KubeObjectData): VariableNames {
  const spec = fieldsOf(object.spec);

  if (groupOf(textOf(object.apiVersion) ?? "") !== "cluster.x-k8s.io") return NONE;
  switch (textOf(object.kind)) {
    case "Cluster":
      return { variableNames: namesOf(fieldsOf(spec?.topology)?.variables), patchNames: [] };
    case "ClusterClass":
      return { variableNames: namesOf(spec?.variables), patchNames: namesOf(spec?.patches) };
    default:
      return NONE;
  }
}

function isOfClusterApi(object: KubeObjectData, kind: string): boolean {
  return groupOf(textOf(object.apiVersion) ?? "") === "cluster.x-k8s.io" && textOf(object.kind) === kind;
}

// The names of the variables of a ClusterClass, those of its spec and then those that its status alone holds, each once
// (SPEC-0012, P1): the names that a Cluster can set.
export function definedVariableNamesOf(clusterClass: KubeObjectData): readonly string[] {
  if (!isOfClusterApi(clusterClass, "ClusterClass")) return [];
  return namesOf([
    ...listOf(fieldsOf(clusterClass.spec)?.variables),
    ...listOf(fieldsOf(clusterClass.status)?.variables),
  ]);
}

// The names of the overrides of the parts of a topology (SPEC-0012, P1): those of the control plane, and those of each
// entry of the workers, by the name of the entry, in the two lists of its topology.
export interface OverrideNames {
  readonly controlPlane: readonly string[];
  readonly machineDeployments: ReadonlyMap<string, readonly string[]>;
  readonly machinePools: ReadonlyMap<string, readonly string[]>;
}

function namesOverriddenBy(part: unknown): string[] {
  return namesOf(fieldsOf(fieldsOf(part)?.variables)?.overrides);
}

function overridesByEntry(entries: unknown): ReadonlyMap<string, readonly string[]> {
  return new Map(
    listOf(entries).flatMap((entry): [string, readonly string[]][] => {
      const name = textOf(fieldsOf(entry)?.name);

      return name === undefined || name === "" ? [] : [[name, namesOverriddenBy(entry)]];
    }),
  );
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

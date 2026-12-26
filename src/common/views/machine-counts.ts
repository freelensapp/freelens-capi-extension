/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Machines that an object controls, counted by their health, as the details of a kind with Machines show them in one
// row (SPEC-0009, P10; SPEC-0010, P9; SPEC-0011, P10): one function for the details of a MachinePool, of a
// KubeadmControlPlane and of a MachineDeployment, and for each MachineSet of its rollout (SPEC-0009, P9).

import { failuresOf, permissionOf, unreadWhy } from "./reference-sections";
import { countsOfObjects, countWords } from "./tree-rows";
import { REPLICA_DETAIL_WORDS } from "./words";

import type { KubeObjectData, MachineObject } from "../status/index";
import type { ContextIndex, InputState } from "./context";
import type { Refused } from "./reference-sections";
import type { CountedResult } from "./tree-rows";

const CORE = "cluster.x-k8s.io";

export type MachineCounts =
  // The Machines are still loading, or the MachineSets that control them: the spinner.
  | { readonly state: "pending" }
  // Those that the object controls, worst first, as `3 Machines: 1 Unhealthy, 2 Healthy`; `counts` is undefined while
  // one of them waits for an input of the model, when the spinner stands in the place of the counts.
  | { readonly state: "counted"; readonly total: number; readonly counts: string | undefined }
  // The object controls none, in a namespace whose Machines were read.
  | { readonly state: "none" }
  // The Machines of the namespace are not read (SPEC-0005, P12).
  | ({ readonly state: "not-read"; readonly why: string } & Refused);

// How the Machines that an object controls are not given, for every section that would show them: they still load, or
// the view did not read those of the namespace, with the answers of the cluster and, after a refusal, the permission.
export function unreadMachines(
  index: ContextIndex,
  namespace: string,
  state: InputState,
): Extract<MachineCounts, { readonly state: "pending" | "not-read" }> {
  if (state === "pending") return { state };
  if (state === "held") {
    const failures = failuresOf(index.objects.reads, index.objects.machines.key, namespace);

    return {
      state: "not-read",
      why: unreadWhy("kind-not-read"),
      messages: failures.map((failure) => failure.message),
      permission: permissionOf("machines", CORE, failures),
    };
  }
  return { state: "not-read", why: REPLICA_DETAIL_WORDS.machinesOutside, messages: [], permission: undefined };
}

// Some Machines, counted by the result of the model for each.
export function countedMachines(
  results: readonly CountedResult[],
): Extract<MachineCounts, { readonly state: "counted" | "none" }> {
  if (results.length === 0) return { state: "none" };

  const counts = countsOfObjects(results);

  return {
    state: "counted",
    total: results.length,
    counts: counts.pending ? undefined : countWords(counts, { one: "Machine", many: "Machines" }),
  };
}

// The counts of the Machines that `controlledMachinesOf` gave for an object, or how they are not given, with the result
// of the model for each.
export function machineCountsOf<M extends KubeObjectData = MachineObject>(
  index: ContextIndex,
  namespace: string,
  machines: readonly M[] | InputState,
  resultOf: (machine: M) => CountedResult,
): MachineCounts {
  return typeof machines === "string"
    ? unreadMachines(index, namespace, machines)
    : countedMachines(machines.map(resultOf));
}

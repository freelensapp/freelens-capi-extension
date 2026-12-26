/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The revisions of a rollout (SPEC-0009, P2, P4, P9, facts 5 and 8), as pure functions of the annotation that the
// controller of a MachineDeployment writes on it and on its MachineSets: which MachineSet is the current one, by the
// test of the MachineSet controller, and the order in which the views show them. Current is a word, never a state.

import { annotationOf, nameOf } from "./objects";

import type { KubeObjectData } from "../status/index";

// The annotation of the revision (api/core/v1beta2/machinedeployment_types.go:47).
export const REVISION_ANNOTATION = "machinedeployment.clusters.x-k8s.io/revision";

// The revision of an object as written, empty when it carries none.
export function revisionOf(object: KubeObjectData): string {
  return annotationOf(object, REVISION_ANNOTATION) ?? "";
}

// Whether a MachineSet is the current one of the MachineDeployment that controls it: the two annotations are equal, a
// missing one counting as an empty one, so that two missing ones are equal too, as the project tells it
// (core/reconcilers/machineset/machineset_controller.go:1452-1458).
export function isCurrent(set: KubeObjectData, deployment: KubeObjectData): boolean {
  return revisionOf(set) === revisionOf(deployment);
}

// The number that a revision writes, in base 10, or undefined for one that is missing, empty or no number, which the
// controller skips when it looks for the highest (core/reconcilers/machinedeployment/mdutil/util.go:105-131).
function numberOf(revision: string): bigint | undefined {
  return /^[+-]?\d+$/.test(revision) ? BigInt(revision.replace(/^\+/, "")) : undefined;
}

// What the column Revision sorts by (P4), the highest first in the ascending order of the host: the number of the
// revision, negated, by the parser of `byRevision`, so that the list and the MachineSets of a MachineDeployment come in
// one order; those with no number last. Two revisions past 2^53 may tie, and the name then tells them apart.
export function revisionSort(set: KubeObjectData): number {
  const number = numberOf(revisionOf(set));

  return number === undefined ? Number.POSITIVE_INFINITY : Number(-number);
}

// The MachineSets with the highest revision first (P9), by number and never by text, those with no number last (P4),
// then by the name, as "The lists" orders them. The creation time takes no part: MachineSets restored together have the
// same one.
export function byRevision<Set extends KubeObjectData>(sets: readonly Set[]): Set[] {
  return sets
    .map((set) => ({ set, number: numberOf(revisionOf(set)), name: nameOf(set) ?? "" }))
    .sort((one, other) => {
      if (one.number !== other.number) {
        if (one.number === undefined) return 1;
        if (other.number === undefined) return -1;
        return one.number > other.number ? -1 : 1;
      }
      return one.name < other.name ? -1 : one.name > other.name ? 1 : 0;
    })
    .map(({ set }) => set);
}

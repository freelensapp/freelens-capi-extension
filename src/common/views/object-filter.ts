/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The filters of the page of the Machines by an object that is not their owner (SPEC-0013, P8): the parameter
// `health-check`, whose value is `<namespace>/<name>` of a MachineHealthCheck. A spec that gives another such object
// its filter adds its row to `OBJECT_FILTERS`. The words are those of the filter by owner (`owner-address.ts`;
// SPEC-0009, P10, P15), with the kind and the noun of the object.

import type { DetailsAddress } from "./details-address";

// A filter by an object: the parameter of the page, the kind of the object and what the words call it.
export interface ObjectFilter {
  readonly param: string;
  readonly kind: string;
  readonly noun: string;
}

export const OBJECT_FILTERS = {
  healthCheck: { param: "health-check", kind: "MachineHealthCheck", noun: "health check" },
  drainRule: { param: "drain-rule", kind: "MachineDrainRule", noun: "drain rule" },
} as const satisfies Readonly<Record<string, ObjectFilter>>;

// A filter that is on, whatever its value names (`parseDetailsAddress`).
export type SetObjectFilter = Exclude<DetailsAddress, { state: "closed" }>;

// How the page stands with the object that its filter names, when it shows no row of it: it read the namespace, and
// holds no such object; it did not read the namespace; the objects of the kind are held back after a read that failed;
// a selector of the object is not valid, and so selects no Machine (SPEC-0013, P11); the Clusters, whose labels the
// object asks, are not read; or the page read them, and no Machine is of the object. The two before the last are those of
// a MachineDrainRule alone.
export type ObjectListRead = "missing" | "outside" | "held" | "not-valid" | "unread-clusters" | "read";

// The words of the chip and what a press does, as `ownerChipWords` gives them: the kind and the name of the object; for
// a value that names none, the value as written.
export function objectChipWords(
  { kind, noun }: ObjectFilter,
  filter: SetObjectFilter,
): { readonly text: string; readonly label: string } {
  if (filter.state !== "cluster") return { text: filter.value, label: `Remove the filter by ${noun} ${filter.value}` };

  const text = `${kind} ${filter.name}`;

  return { text, label: `Remove the filter by ${text}` };
}

// What the list says in the place of its rows, as `ownerEmptyWords` does: why the value names no object, that the page
// has not read the Machines of the object, or that it has none. `others` names what the other filters that hold beside
// it name, each as "<name> in <namespace>" of a Cluster or "<Kind> <name>" of an owner: the words then say that no
// Machine is of all of them, which claims nothing of any alone.
export function objectEmptyWords(
  { param, kind, noun }: ObjectFilter,
  filter: SetObjectFilter,
  read: ObjectListRead,
  others: readonly string[],
): string {
  if (filter.state !== "cluster") {
    return `The address names no ${noun}: the value of ${param} is "${filter.value}", which is not <namespace>/<name>.`;
  }

  const { namespace, name } = filter;

  switch (read) {
    case "missing":
      return `The address names no ${noun} that the page read: no ${kind} ${name} in the namespace ${namespace}, which it read.`;
    case "outside":
      return `The namespace ${namespace} of the ${kind} ${name} is not selected in the namespace filter, so the page has not read its Machines.`;
    case "held":
      return `The ${kind}s of the namespace ${namespace}, which tell the Machines of the ${kind} ${name}, could not be read, and are held back until a load of them ends well.`;
    case "not-valid":
      return `A selector of the ${kind} ${name} in ${namespace} is not valid, so it selects no Machine, and the drain of a Machine of the namespace fails.`;
    case "unread-clusters":
      return `The Clusters of the namespace ${namespace}, whose labels the ${kind} ${name} asks, could not be read.`;
    case "read":
      return others.length === 0
        ? `No Machines of ${kind} ${name} in ${namespace}`
        : `No Machines of ${others.join(" and of ")} are of ${kind} ${name} in ${namespace}`;
  }
}

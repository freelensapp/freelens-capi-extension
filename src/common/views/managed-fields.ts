/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The managed fields of an object whose spec holds a kubeadm configuration (SPEC-0011, P4): who wrote the object, and
// never what. The host opens each entry to the names of the fields that it holds, and there the names hold values: the
// API server writes the entry of a list that is keyed by its fields with those fields, and the extra arguments of
// kubeadm are keyed by their name and their value (cluster-api:api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:242-244,
// 411-413, 534-536). An extra argument is free text that can carry a credential, as P4 says.

import { parseTime } from "../parsers/time";
import { fieldsOf, groupOf, listOf, textOf } from "./objects";
import {
  isKubeadmConfig,
  isKubeadmConfigTemplate,
  isKubeadmControlPlane,
  isKubeadmControlPlaneTemplate,
} from "./references";

import type { KubeObjectData, MachineMark } from "../status/index";

export const MANAGED_FIELDS_NOT_SHOWN =
  "The fields that each wrote are not shown, since their names can hold values of the kubeadm configuration.";

// Whether the spec of an object of this kind holds a kubeadm configuration: the KubeadmConfig, the KubeadmControlPlane
// and the template of each.
export function holdsKubeadmConfiguration(group: string, kind: string): boolean {
  return (
    isKubeadmConfig(group, kind) ||
    isKubeadmConfigTemplate(group, kind) ||
    isKubeadmControlPlane(group, kind) ||
    isKubeadmControlPlaneTemplate(group, kind)
  );
}

// The managers of such an object, each in the words of the host, "<manager>: <operation> (<subresource>)", in the order
// of the object; undefined for an object of any other kind, whose managed fields the host shows.
export function managersOf(object: KubeObjectData): readonly string[] | undefined {
  if (!holdsKubeadmConfiguration(groupOf(textOf(object.apiVersion) ?? ""), textOf(object.kind) ?? "")) return undefined;
  return listOf(fieldsOf(object.metadata)?.managedFields).flatMap((entry) => {
    const { manager, operation, subresource } = fieldsOf(entry) ?? {};
    const [by, how, part] = [textOf(manager), textOf(operation), textOf(subresource)];

    return by && how ? [`${by}: ${how}${part ? ` (${part})` : ""}`] : [];
  });
}

// The fields whose writers are read, by their keys in `managedFields`: the closed list of the paths by which a name
// leaves this module (SPEC-0011, P4). The number is that of a scaling (SPEC-0018, G3), the two forms of a pause are those
// of SPEC-0019 ("The requests"), the date is that of a restart (SPEC-0020, "The code"),
// the version is that of an upgrade (SPEC-0025, "Who else writes this version"), and the last three are the marks of a
// Machine (SPEC-0021, "The marks"). `lastManagerOfEntry` follows one path more, which has the name of an entry in it.
export const MANAGED_FIELDS = {
  replicas: ["f:spec", "f:replicas"],
  paused: ["f:spec", "f:paused"],
  pausedAnnotation: ["f:metadata", "f:annotations", "f:cluster.x-k8s.io/paused"],
  rolloutAfter: ["f:spec", "f:rollout", "f:after"],
  topologyVersion: ["f:spec", "f:topology", "f:version"],
  topologyControlPlaneReplicas: ["f:spec", "f:topology", "f:controlPlane", "f:replicas"],
  topologyControlPlaneRolloutAfter: ["f:spec", "f:topology", "f:controlPlane", "f:rollout", "f:after"],
  markFirst: ["f:metadata", "f:annotations", "f:cluster.x-k8s.io/delete-machine"],
  markRemediate: ["f:metadata", "f:annotations", "f:cluster.x-k8s.io/remediate-machine"],
  markSkip: ["f:metadata", "f:annotations", "f:cluster.x-k8s.io/skip-remediation"],
} as const;

export type ManagedField = keyof typeof MANAGED_FIELDS;

// The manager that wrote a field last, when the confirmation of an action names it (SPEC-0018, G3). The time of an entry
// has no fraction, and the API server lists what was applied before what was updated, so nothing tells which of two in
// one second came last: the one that can write again is named then.
export function lastManagerOf(object: KubeObjectData, field: ManagedField): string | undefined {
  return lastOf(entriesOfField(object, MANAGED_FIELDS[field]));
}

function lastOf(entries: readonly EntryOfField[]): string | undefined {
  return entries.find(({ manager, instant }) => instant === entries[0]?.instant && canWriteAgain(manager))?.manager;
}

// The fields of an entry of the workers of a topology whose writers are read: the number of a scaling, the date of a
// restart (SPEC-0020, G3 of SPEC-0018).
const ENTRY_FIELDS = {
  replicas: ["f:replicas"],
  rolloutAfter: ["f:rollout", "f:after"],
} as const;

// The same, of a field that an entry of the workers of a topology holds, by the name that keys the entry in its list.
// The key is compared as the object `{"name":"<name>"}` and leaves this module in no form (SPEC-0011, P4).
export function lastManagerOfEntry(
  cluster: KubeObjectData,
  list: "machineDeployments" | "machinePools",
  name: string,
  field: keyof typeof ENTRY_FIELDS = "replicas",
): string | undefined {
  const entry = ["f:spec", "f:topology", "f:workers", `f:${list}`, { name }] as const;

  return lastOf(entriesOfField(cluster, [...entry, ...ENTRY_FIELDS[field]]));
}

// Whether a manager of that name holds a field, as `capi-topology` holds a date of the class (SPEC-0020, F7).
export function isManagedBy(object: KubeObjectData, field: ManagedField, manager: string): boolean {
  return managersOfField(object, field).includes(manager);
}

// The managers of every entry that holds a field, each once, the last that wrote it first. The keys are followed to the
// field alone, and no word elsewhere in an entry counts. The last is the last by its time, and among entries of one time,
// or of none, the last of the list comes first. An entry with no time, as that of a write of the scale subresource,
// counts as older than any with one, but for that of an apply, which is the last: the API server gives no time to an
// apply that changed nothing, and a change of the value takes the field from the entry of whoever applied another.
export function managersOfField(object: KubeObjectData, field: ManagedField): readonly string[] {
  return [...new Set(entriesOfField(object, MANAGED_FIELDS[field]).map(({ manager }) => manager))];
}

/** A key of the fields of an entry: as it is written, or that of the item of a list that is keyed by its name alone. */
type FieldKey = string | { readonly name: string };

interface EntryOfField {
  readonly manager: string;
  /** In milliseconds; for an entry with no time after every other when it is of an apply, else before. */
  readonly instant: number;
}

// The entries that hold a field, the last first, as `managersOfField` says.
function entriesOfField(object: KubeObjectData, keys: readonly FieldKey[]): readonly EntryOfField[] {
  const entries = listOf(fieldsOf(object.metadata)?.managedFields).flatMap((item) => {
    const entry = fieldsOf(item);
    const manager = textOf(entry?.manager);

    if (!manager || !holdsField(entry?.fieldsV1, keys)) return [];

    const time = parseTime(entry?.time);
    const isApplied = time.state === "absent" && entry?.operation === "Apply";
    const untimed = isApplied ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;

    return [{ manager, instant: time.state === "accepted" ? time.instant : untimed }];
  });

  // The sort keeps the order of what is equal, so the last of the list is made the first before it.
  return entries.reverse().sort((one, other) => compareInstants(other.instant, one.instant));
}

// The managers that wrote the spec of a Cluster, each once, in the order of the object, but for those that write no field
// again and `clusterctl`, which moves a Cluster and applies nothing again: the confirmation of its deletion says that
// they can create it again (SPEC-0026, "What can hold it"). It looks at no key under `f:spec`, and at no entry of a
// subresource.
export function managersOfSpec(object: KubeObjectData): readonly string[] {
  const managers = listOf(fieldsOf(object.metadata)?.managedFields).flatMap((item) => {
    const entry = fieldsOf(item);
    const fields = fieldsOf(entry?.fieldsV1);
    const manager = textOf(entry?.manager);

    // Go leaves an empty text out, and an entry of the object itself has none.
    if (!manager || textOf(entry?.subresource) || fields === undefined || !Object.hasOwn(fields, "f:spec")) return [];
    return canWriteAgain(manager) && manager !== "clusterctl" ? [manager] : [];
  });

  return [...new Set(managers)];
}

// Two instants, either of which can be infinite, whose difference is then no number.
function compareInstants(one: number, other: number): number {
  return one < other ? -1 : one > other ? 1 : 0;
}

// Whether the fields of an entry hold a field, by its keys from the root of the object.
function holdsField(fieldsV1: unknown, keys: readonly FieldKey[]): boolean {
  let at = fieldsV1;

  for (const key of keys) {
    const fields = fieldsOf(at) ?? {};
    const found = Object.keys(fields).find((each) => (typeof key === "string" ? each === key : isItem(each, key.name)));

    if (found === undefined) return false;
    at = fields[found];
  }
  return true;
}

// Whether a key is that of the item of a list with that name: `k:` and the fields that key the list, as JSON.
function isItem(key: string, name: string): boolean {
  if (!key.startsWith("k:")) return false;
  try {
    const fields = fieldsOf(JSON.parse(key.slice(2))) ?? {};

    return Object.keys(fields).length === 1 && fields.name === name;
  } catch {
    // Its error repeats a piece of the key.
    return false;
  }
}

// Whether the confirmation names a manager as one that can write the field again (SPEC-0018, G3): it is neither of the
// project, nor this host, nor kubectl.
export function canWriteAgain(manager: string): boolean {
  return !(isOfTheProject(manager) || manager === "Freelens" || manager.startsWith("kubectl"));
}

function isOfTheProject(manager: string): boolean {
  return manager === "manager" || manager.startsWith("capi-");
}

// Who set a mark of a Machine last, by the manager of `f:metadata.f:annotations.f:<key>` for its three keys alone
// (SPEC-0021, "The marks"; SPEC-0018, G3): the project, which writes one only from a template; or another manager, by the
// name that the confirmation gives. Undefined for this host and for kubectl, and when no entry holds the key.
export type MarkWriter = { readonly by: "project" } | { readonly by: "another"; readonly manager: string };

const MARK_FIELDS = {
  first: "markFirst",
  remediate: "markRemediate",
  skip: "markSkip",
} as const satisfies Record<MachineMark, ManagedField>;

export function writerOfMark(object: KubeObjectData, mark: MachineMark): MarkWriter | undefined {
  const field = MARK_FIELDS[mark];
  const manager = lastManagerOf(object, field);

  if (manager !== undefined) return { by: "another", manager };

  const [last] = managersOfField(object, field);

  return last !== undefined && isOfTheProject(last) ? { by: "project" } : undefined;
}

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The address of the owner of the Machines (SPEC-0009, P10, P15; SPEC-0010, P3): the parameter `owner` of the page of
// the Machines holds `<group>/<Kind>/<namespace>/<name>`, the form that SPEC-0005, P2 gives the address of a node named
// with its namespace, and the page then lists the Machines that this object controls, and no other. The count of the
// Machines in the details of an owner opens the page with it, and with no other parameter.
//
// The Machines of an owner are those whose controller is that owner, by their owner references. No Machine names its
// MachineDeployment: its Machines are those of the MachineSets that it controls, each found by the same reference among
// the MachineSets that the page read (SPEC-0009, P10, fact 3).
//
// The page takes the kinds of `OWNER_KINDS` and those of control plane that the Clusters that it read name, of any
// provider (SPEC-0011, P11), and no other. A value of another form, and one of the right form whose kind is not among
// them, name no owner: the page shows no row, and says why with the value as written. A value is only compared with what
// the page read, and never sent.
//
// The words of the chip of the filter, and those that stand in the place of its rows, are here too, each a sentence of
// the two specs, so that the page draws them and decides none.

import { parseDetailsAddress } from "./details-address";
import { nameOf, namespaceOf, ownersOf } from "./objects";
import { addressOf } from "./tree-address";

import type { KubeObjectData } from "../status/index";

export interface OwnerAddress {
  readonly group: string;
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
}

const CORE = "cluster.x-k8s.io";

// A kind of owner of the table. One with `through` controls no Machine itself: its Machines are those of the objects of
// that kind that it controls, as those of a MachineDeployment are those of its MachineSets (SPEC-0009, P10, fact 3).
export interface OwnerKind extends Pick<OwnerAddress, "group" | "kind"> {
  readonly through?: Pick<OwnerAddress, "group" | "kind">;
}

// The kinds of owner whose Machines the page lists whatever it read: the MachineDeployment, through its MachineSets, and
// the MachineSet (SPEC-0009, P10), the MachinePool (SPEC-0010, P3) and the KubeadmControlPlane (SPEC-0011, P11). A spec
// that gives another kind of owner its view adds its row here, and nothing else in this file (SPEC-0009, P10).
export const OWNER_KINDS: readonly OwnerKind[] = [
  { group: CORE, kind: "MachineDeployment", through: { group: CORE, kind: "MachineSet" } },
  { group: CORE, kind: "MachineSet" },
  { group: CORE, kind: "MachinePool" },
  { group: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane" },
];

// The kinds of control plane that the Clusters read name, which the page takes too (SPEC-0011, P11), by `group/kind`, and
// whether the page read the Clusters of a namespace: until it did, a kind that no Cluster names is not refused.
export interface NamedControlPlanes {
  readonly kinds: { has(id: string): boolean };
  readonly clustersRead: (namespace: string) => boolean;
}

// What the parameter `owner` names: nothing, when it is empty or not there; an owner; or none, as written, for a value
// of another form and for one whose kind the page does not take (decided while implementing under the delegation for
// M2, for the second).
export type OwnerFilter =
  | { readonly state: "closed" }
  | ({ readonly state: "owner" } & OwnerAddress)
  | { readonly state: "invalid"; readonly value: string }
  | { readonly state: "unknown-kind"; readonly value: string };

// The value of the parameter for an owner.
export function ownerAddressOf({ group, kind, namespace, name }: OwnerAddress): string {
  return addressOf(group, kind, name, namespace);
}

// Whether the page takes a kind that `OWNER_KINDS` does not hold, as that of a control plane of another provider
// (SPEC-0011, P11): one that a Cluster read names, and, until the page read the Clusters of the namespace of the owner,
// one that a Cluster may yet name. A kind of the core group is of no provider, so it is refused before any read
// (both decided while implementing under the delegation for M2).
function isProviderControlPlane(
  { group, kind, namespace }: Omit<OwnerAddress, "name">,
  controlPlanes: NamedControlPlanes | undefined,
): boolean {
  if (controlPlanes === undefined || group === CORE) return false;

  return controlPlanes.kinds.has(`${group}/${kind}`) || !controlPlanes.clustersRead(namespace);
}

export function parseOwnerAddress(value: string | undefined, controlPlanes?: NamedControlPlanes): OwnerFilter {
  if (value === undefined || value === "") return { state: "closed" };

  const [group, kind, ...object] = value.split("/");
  // The namespace and the name, as the parameter of the details of an object reads them (SPEC-0004, P6).
  const address = parseDetailsAddress(object.join("/"));

  if (group === "" || kind === undefined || kind === "" || address.state !== "cluster") {
    return { state: "invalid", value };
  }

  const { namespace, name } = address;
  const taken =
    OWNER_KINDS.some((owner) => owner.group === group && owner.kind === kind) ||
    isProviderControlPlane({ group, kind, namespace }, controlPlanes);

  return taken ? { state: "owner", group, kind, namespace, name } : { state: "unknown-kind", value };
}

// Whether an owner controls an object: the owner reference with `controller` set names its group, its kind and its
// name, in the namespace of the object, as the indexes of the context of the model find the Machines of an owner
// (`context.ts`; SPEC-0003, "What it takes and returns"; SPEC-0001, R4.11), so that the count of the details and the
// rows of the page name the same Machines; never a label, which holds a hash of a long name (SPEC-0001, R3.6).
export function controlledBy(object: KubeObjectData, { group, kind, namespace, name }: OwnerAddress): boolean {
  return (
    (namespaceOf(object) ?? "") === namespace &&
    ownersOf(object).some(
      (owner) => owner.controller && owner.group === group && owner.kind === kind && owner.name === name,
    )
  );
}

// The kind of the objects through which an owner controls its Machines, a row of `OWNER_KINDS`: undefined for an owner
// that controls them itself (SPEC-0009, P10).
export function throughOf({ group, kind }: Pick<OwnerAddress, "group" | "kind">): OwnerKind["through"] {
  return OWNER_KINDS.find((owner) => owner.group === group && owner.kind === kind)?.through;
}

// The objects whose controller references tell the Machines of an owner (SPEC-0009, P10; fact 3): the owner itself, or,
// for a MachineDeployment, each MachineSet that it controls among those that the page read, `machineSets`, by the
// reference of `controlledBy`, never by a label, so that the count of the details and the rows name the same Machines.
export function controllersOf(owner: OwnerAddress, machineSets: readonly KubeObjectData[]): readonly OwnerAddress[] {
  const through = throughOf(owner);

  if (through === undefined) return [owner];
  return machineSets
    .filter((set) => controlledBy(set, owner))
    .map((set) => ({ ...through, namespace: owner.namespace, name: nameOf(set) ?? "" }));
}

// A filter by owner that is on, whatever its value names.
export type SetOwnerFilter = Exclude<OwnerFilter, { state: "closed" }>;

// The words of the chip of the filter (SPEC-0009, P10; SPEC-0010, P3): the kind and the name of the owner, and what a
// press does, in the words of the chip of the Cluster; for a value that names no owner, the value as written.
export function ownerChipWords(filter: SetOwnerFilter): { readonly text: string; readonly label: string } {
  if (filter.state !== "owner") return { text: filter.value, label: `Remove the filter by owner ${filter.value}` };

  const text = `${filter.kind} ${filter.name}`;

  return { text, label: `Remove the filter by ${text}` };
}

// How the page stands with the owner that its filter names, when it shows no row of it: it read the namespace of the
// owner, and holds no such owner; it did not read the Machines of that namespace, which the namespace filter does not
// select; it read them, and not the MachineSets through which the owner controls its own, held back after a read that
// failed, so that it does not know which they are; or it read them, and none is of the owner.
export type OwnerListRead = "missing" | "outside" | "sets-held" | "read";

// What the list says in the place of its rows under the filter by owner (SPEC-0009, P10, P15; SPEC-0010, P3): why the
// value names no owner, that the page has not read the Machines of the owner, or that it has none. With the filter by
// Cluster beside it, both filters hold, and the words say that no Machine is of the two, which claims nothing of either
// alone (decided while implementing under the delegation for M2).
export function ownerEmptyWords(
  filter: SetOwnerFilter,
  read: OwnerListRead,
  cluster?: { readonly namespace: string; readonly name: string },
): string {
  if (filter.state === "invalid") {
    return `The address names no owner: the value of owner is "${filter.value}", which is not <group>/<Kind>/<namespace>/<name>.`;
  }
  if (filter.state === "unknown-kind") {
    const kinds = OWNER_KINDS.map(({ group, kind }) => `${kind} of ${group}`).join(", ");

    return `The address names no owner that this page takes: the value of owner is "${filter.value}", and it takes ${kinds} and the control planes that the Clusters read name.`;
  }

  const { kind, namespace, name } = filter;

  switch (read) {
    case "missing":
      return `The address names no owner that the page read: no ${kind} ${name} in the namespace ${namespace}, which it read.`;
    case "outside":
      return `The namespace ${namespace} of the ${kind} ${name} is not selected in the namespace filter, so the page has not read its Machines.`;
    // Decided while implementing under the delegation for M2: no Machine names its MachineDeployment (SPEC-0009, fact 3).
    case "sets-held":
      return `The MachineSets of the namespace ${namespace}, which tell the Machines of the ${kind} ${name}, could not be read, and are held back until a load of them ends well.`;
    case "read":
      return cluster === undefined
        ? `No Machines of ${kind} ${name} in ${namespace}`
        : `No Machines of ${cluster.name} in ${cluster.namespace} are of ${kind} ${name} in ${namespace}`;
  }
}

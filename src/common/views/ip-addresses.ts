/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// How an IPAddressClaim, its IPAddress, its owner and its Machine find each other (SPEC-0015, P5, P8, P9), as pure
// functions of the objects read, in one place for the rows of the page, its notice, the details and the section Address
// in the tree. The objects given are those of the namespaces whose read is done: how a kind was not read is for the
// caller to say (`ipAddressClaimRowOf` of `context.ts`).

import { parseIPAddress } from "../parsers/ip-address";
import { claimAddress, claimClusterName } from "../status/index";
import { fieldsOf, metadataOf, nameOf, namespaceOf, ownersOf, textOf } from "./objects";
import { contractReferenceOf } from "./references";
import { IP_ADDRESS_WORDS } from "./words";

import type { IPAddressClaimObject, KubeObjectData, MachineObject } from "../status/index";
import type { DetailsAddress } from "./details-address";
import type { Owner } from "./objects";

// The IPAddresses by `<namespace>/<name>`, and by the `<namespace>/<name>` of the claim that `spec.claimRef` names, those
// of one claim in the order of their names.
export interface AddressIndex {
  readonly byName: ReadonlyMap<string, KubeObjectData>;
  readonly byClaim: ReadonlyMap<string, readonly KubeObjectData[]>;
}

const IPAM_GROUP = "ipam.cluster.x-k8s.io";

// The key of an object among those of its kind, `<namespace>/<name>`.
function keyOf(object: KubeObjectData): string {
  return keyIn(object, nameOf(object) ?? "");
}

// The key of an object of the namespace of another, by its name.
function keyIn(object: KubeObjectData, name: string): string {
  return `${namespaceOf(object) ?? ""}/${name}`;
}

function byText(one: string, other: string): number {
  return one < other ? -1 : one > other ? 1 : 0;
}

// The name of the claim that an IPAddress was made for, `spec.claimRef.name` (fact 4).
export function claimNameOf(address: KubeObjectData): string | undefined {
  const name = textOf(fieldsOf(fieldsOf(address.spec)?.claimRef)?.name);

  return name === "" ? undefined : name;
}

export function addressIndexOf(addresses: readonly KubeObjectData[]): AddressIndex {
  const byName = new Map<string, KubeObjectData>();
  const byClaim = new Map<string, KubeObjectData[]>();

  for (const address of addresses.toSorted((one, other) => byText(nameOf(one) ?? "", nameOf(other) ?? ""))) {
    const claim = claimNameOf(address);

    byName.set(keyOf(address), address);
    if (claim === undefined) continue;

    const key = keyIn(address, claim);
    const ofClaim = byClaim.get(key);

    if (ofClaim === undefined) byClaim.set(key, [address]);
    else ofClaim.push(address);
  }
  return { byName, byClaim };
}

// Whether a claim controls an IPAddress, by its owner reference: the claim of that name, and, where both write a `uid`,
// that very claim and not an earlier one of the same name.
function controls(claim: KubeObjectData, address: KubeObjectData): boolean {
  const uid = textOf(metadataOf(claim)?.uid);

  return ownersOf(address).some(
    (owner) =>
      owner.controller &&
      owner.group === IPAM_GROUP &&
      owner.kind === "IPAddressClaim" &&
      owner.name === nameOf(claim) &&
      (owner.uid === undefined || uid === undefined || owner.uid === uid),
  );
}

// The IPAddress of a claim (P8): the one that `status.addressRef.name` names, in its namespace; with no `addressRef`,
// the one whose `spec.claimRef.name` is the claim and that the claim controls, the first by name when there are several.
export type AddressOfClaim =
  | { readonly state: "found"; readonly name: string; readonly object: KubeObjectData }
  // The claim names one that is not there.
  | { readonly state: "not-found"; readonly name: string }
  | { readonly state: "none" };

export function addressOfClaim(claim: KubeObjectData, index: AddressIndex): AddressOfClaim {
  const { name } = claimAddress(claim);

  if (name !== undefined) {
    const named = index.byName.get(keyIn(claim, name));

    return named === undefined ? { state: "not-found", name } : { state: "found", name, object: named };
  }

  const controlled = index.byClaim.get(keyOf(claim))?.find((address) => controls(claim, address));

  return controlled === undefined
    ? { state: "none" }
    : { state: "found", name: nameOf(controlled) ?? "", object: controlled };
}

// The controller owner of a claim, which its infrastructure provider made it for (P5, fact 3).
export function controllerOwnerOf(claim: KubeObjectData): Owner | undefined {
  return ownersOf(claim).find((owner) => owner.controller);
}

// The Machines by what `spec.infrastructureRef` of each names, `<namespace>/<group>/<kind>/<name>` (P5).
export function machinesByInfrastructure(machines: readonly MachineObject[]): ReadonlyMap<string, MachineObject> {
  const index = new Map<string, MachineObject>();

  for (const machine of machines) {
    const reference = contractReferenceOf(fieldsOf(machine.spec)?.infrastructureRef);

    if (reference === undefined) continue;
    index.set(
      infrastructureKey(namespaceOf(machine) ?? "", reference.apiGroup, reference.kind, reference.name),
      machine,
    );
  }
  return index;
}

function infrastructureKey(namespace: string, group: string, kind: string, name: string): string {
  return [namespace, group, kind, name].join("/");
}

// The Machine whose `spec.infrastructureRef` names the kind, the group and the name of the owner of a claim, in the
// namespace of the claim (P5); undefined for none, and nothing is guessed from a name.
export function machineOfOwner(
  owner: Owner,
  namespace: string,
  machines: ReadonlyMap<string, MachineObject>,
): MachineObject | undefined {
  return machines.get(infrastructureKey(namespace, owner.group, owner.kind, owner.name));
}

// Whether a claim is of a Cluster, by the field or the label of P5, in its namespace, for the parameter `cluster`.
export function isClaimOfCluster(claim: KubeObjectData, namespace: string, name: string): boolean {
  return (namespaceOf(claim) ?? "") === namespace && claimClusterName(claim) === name;
}

// The claims that the page shows under the filter by Cluster, as `listedOf` of `cluster-filter.ts` keeps the objects of
// the other lists, by the rule of `isClaimOfCluster`.
export function listedClaimsOf<Listed>(claims: readonly Listed[], filter: DetailsAddress): Listed[] {
  if (filter.state === "closed") return [...claims];
  if (filter.state === "invalid") return [];
  return claims.filter((claim) => isClaimOfCluster(claim as unknown as KubeObjectData, filter.namespace, filter.name));
}

// What an IPAddress sorts by (P2, Address): the number of its address, IPv4 first; a text that the parser does not read
// after those, by itself; and one with no address, or a claim with no IPAddress, last.
export function addressOrderOf(address: KubeObjectData | undefined): string {
  const written = textOf(fieldsOf(address?.spec)?.address);

  if (written === undefined || written === "") return "\uffff";

  const parsed = parseIPAddress(written);

  return parsed.state === "read" ? `${parsed.family}${parsed.digits}` : `7${written}`;
}

// An IPAddress that is the address of no claim (P9), with why, and the claim that it names when that one is there.
export interface UnclaimedAddress {
  readonly object: KubeObjectData;
  readonly why: string;
  readonly claim: IPAddressClaimObject | undefined;
}

// The IPAddresses that are the address of no claim by P8, in the order of their addresses, IPv4 first (P9).
export function unclaimedAddressesOf(
  claims: readonly IPAddressClaimObject[],
  addresses: readonly KubeObjectData[],
  index: AddressIndex,
): readonly UnclaimedAddress[] {
  const byName = new Map(claims.map((claim) => [keyOf(claim), claim]));
  const ofClaims = new Set<string>();

  for (const claim of claims) {
    const address = addressOfClaim(claim, index);

    if (address.state === "found") ofClaims.add(keyOf(address.object));
  }

  return addresses
    .filter((address) => !ofClaims.has(keyOf(address)))
    .map((object) => {
      const name = claimNameOf(object) ?? "N/A";
      const claim = byName.get(keyIn(object, name));

      return { object, why: whyUnclaimed(name, claim, index), claim };
    })
    .toSorted(
      (one, other) =>
        byText(addressOrderOf(one.object), addressOrderOf(other.object)) ||
        byText(keyOf(one.object), keyOf(other.object)),
    );
}

// Why an IPAddress is the address of no claim, told by the address of the claim that it names (P8): that claim has
// another one, by its `addressRef` or as the first by name of several that it controls; it names one that is not there,
// as its row says ("Notes and deviations"); or it names none and does not control this one.
export function whyUnclaimed(name: string, claim: IPAddressClaimObject | undefined, index: AddressIndex): string {
  if (claim === undefined) return IP_ADDRESS_WORDS.claimNotFound(name);

  const address = addressOfClaim(claim, index);

  if (address.state === "found") return IP_ADDRESS_WORDS.claimHasAnother(name);
  if (address.state === "not-found") return IP_ADDRESS_WORDS.claimNamesMissing(name, address.name);
  return IP_ADDRESS_WORDS.claimNotOwner(name);
}

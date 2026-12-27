/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The data of the sections of the details of an IPAddressClaim and of an IPAddress (SPEC-0015, P7), from their rows, for
// the drawer of their page, the panel in the details of the host and the tree, which shares the sections Pool and Address.

import { conditionViews } from "./cluster-details";
import { detailsAddressOf } from "./details-address";
import {
  ADDRESSES,
  addressTextOf,
  CLAIMS,
  clusterCell,
  MACHINES,
  machineCell,
  poolCellOf,
  unreadPoolWords,
} from "./ip-address-cells";
import { controllerOwnerOf, whyUnclaimed } from "./ip-addresses";
import { notReadWords } from "./joined-kinds";
import { ipAddressClaimStatusSection, ipAddressStatusSection } from "./node-details";
import { fieldsOf, nameOf, namespaceOf, textOf } from "./objects";
import { clusterRefusal, failuresOf, permissionOf } from "./reference-sections";
import { isClusterApiKind, poolReferenceOf } from "./references";
import { IP_ADDRESS_WORDS } from "./words";

import type { IPAddressClaimObject, KubeObjectData, ObjectStatus } from "../status/index";
import type { ConditionView } from "./cluster-details";
import type {
  ClaimAddressInput,
  ClaimOfAddress,
  ClaimPool,
  ContextIndex,
  IPAddressClaimRow,
  IPAddressRow,
} from "./context";
import type { ClaimClusterCell, ClaimMachineCell, ClaimPoolCell } from "./ip-address-cells";
import type { JoinedKind } from "./joined-kinds";
import type { NodeStatusSection } from "./node-details";
import type { ReadsState } from "./read-state";
import type { ClusterPlace, Refused } from "./reference-sections";
import type { ResolvedPool } from "./references";

// Pool (P7): the kind, the name and the group as written, with the link of P4.
export interface PoolSection {
  readonly kind: string;
  readonly name: string;
  readonly group: string;
  // The text of the pool, its link, whether it still loads, and why it is text, as the Pool cell of the list has them.
  readonly cell: ClaimPoolCell;
  // The health of a pool that was read, by the rule of its role (SPEC-0003, P15), and its `Ready` with its message;
  // undefined for one that was not read, and in the tree, which reads none.
  readonly read: { readonly status: ObjectStatus; readonly ready: ConditionView | undefined } | undefined;
  // Why it was not read, or that it is not there, with what the cluster answered; undefined for one that was, and in the
  // tree.
  readonly unread: ({ readonly words: readonly string[] } & Refused) | undefined;
}

// Address (P7): the IPAddress of a claim, or the address itself.
export interface AddressSection {
  // How the view knows the address: `none` for a claim that has none yet.
  readonly state: "found" | "pending" | "none" | "unread";
  // The name of an IPAddress that was found, for the button that opens it; undefined otherwise.
  readonly name: string | undefined;
  // `<address>/<prefix>` of one that was found, else the words that say why there is none; empty while it loads.
  readonly text: string;
  readonly gateway: string | undefined;
  // IPv6 when the address holds a colon, else IPv4 (P7); undefined with none.
  readonly family: "IPv4" | "IPv6" | undefined;
  // Under those words, what the cluster answered and the permission of the read.
  readonly refused: Refused | undefined;
}

// The controller owner of a claim (P5, P7): a link to the details of the host when it is of a provider and its
// definition was read, else text with why.
export interface OwnerView {
  readonly text: string;
  readonly pending: boolean;
  readonly selfLink: string | undefined;
  readonly tooltip: readonly string[];
}

// Place of a claim (P7).
export interface IPAddressClaimPlace {
  // Undefined for a claim that names no Cluster, whose cell says so.
  readonly cluster: ClusterPlace | undefined;
  readonly clusterCell: ClaimClusterCell;
  readonly machineCell: ClaimMachineCell;
  // What the cluster answered to a read of the Machines that failed.
  readonly machineRefused: Refused | undefined;
  readonly owner: OwnerView | undefined;
}

export interface IPAddressClaimDetails {
  readonly claim: IPAddressClaimObject;
  readonly status: NodeStatusSection;
  readonly place: IPAddressClaimPlace;
  readonly pool: PoolSection;
  readonly address: AddressSection;
  readonly conditions: readonly ConditionView[] | undefined;
}

// Place of an address (P7): the claim that it names, and through it its Cluster and its Machine.
export interface IPAddressPlace {
  readonly claim: {
    readonly name: string;
    // `<namespace>/<name>`, for the button; undefined for a claim that is not there or was not read.
    readonly address: string | undefined;
    // "Claim <name> not found", or why it was not read; undefined for one that was found, and while it loads.
    readonly why: string | undefined;
    readonly pending: boolean;
    readonly refused: Refused | undefined;
  };
  // Undefined while the claim is not there.
  readonly ofClaim: IPAddressClaimPlace | undefined;
  readonly pool: PoolSection;
  // The pool of the claim, when it names another one than the address (P7).
  readonly poolOfClaim: PoolSection | undefined;
  // Why it is the address of no claim, in the words of the notice (P9).
  readonly remark: string | undefined;
}

export interface IPAddressDetails {
  readonly address: KubeObjectData;
  // While it is deleting alone: an address has no health (SPEC-0003, P16).
  readonly status: NodeStatusSection | undefined;
  readonly place: IPAddressPlace;
  readonly section: AddressSection;
}

// The address of an object in the details of the host by the definition of its kind alone, whether or not it is there.
function hostLinkOf(
  resolution: Extract<ResolvedPool, { readonly state: "resolved" }>,
  namespace: string,
  name: string,
): string {
  const { apiVersion, plural, namespaced } = resolution;

  return `/apis/${apiVersion}/${namespaced ? `namespaces/${namespace}/` : ""}${plural}/${name}`;
}

// The controller owner of a claim, which the row Machine of the section Place names only where no Machine names it (P5):
// a link by the definition of its kind, which the view reads and not the owner, so that its tooltip says what the link
// rests on; for a kind of Cluster API, one of the core group, which no definition defines and the view asks for none, or
// one whose definition was not read, text with why.
function ownerViewOf(index: ContextIndex, claim: IPAddressClaimObject): OwnerView | undefined {
  const owner = controllerOwnerOf(claim);

  if (owner === undefined) return undefined;

  const { group, kind, name } = owner;
  const view = (why: string | undefined, more: Partial<OwnerView> = {}): OwnerView => ({
    text: `${kind} ${name}`,
    pending: false,
    selfLink: undefined,
    tooltip: [group, why].filter((words): words is string => words !== undefined && words !== ""),
    ...more,
  });

  if (group === "") return view(IP_ADDRESS_WORDS.ownerOfCore);
  if (isClusterApiKind(group, kind)) return view(IP_ADDRESS_WORDS.ownerOfClusterApi);

  const resolution = index.objects.ipam?.owners?.get(`${group}/${kind}`);

  if (resolution?.state === "pending") return view(undefined, { pending: true });
  if (resolution?.state !== "resolved") return view(IP_ADDRESS_WORDS.ownerNotRead);
  return view(IP_ADDRESS_WORDS.ownerByDefinition, {
    selfLink: hostLinkOf(resolution, namespaceOf(claim) ?? "", name),
  });
}

// What the cluster answered to the read of a kind that the page holds back in a namespace, with the permission that the
// read takes after a refusal (SPEC-0004, P25); undefined for a kind that it does not hold back.
function refusedOf(
  reads: ReadsState,
  key: string | undefined,
  state: string,
  joined: JoinedKind,
  namespace: string,
): Refused | undefined {
  if (state !== "held") return undefined;

  const failures = failuresOf(reads, key, namespace);

  return {
    messages: failures.map((failure) => failure.message),
    permission: permissionOf(joined.resource, joined.group, failures),
  };
}

// Why a kind was not read in a namespace: that the page holds it back, when what the cluster answered and the permission
// follow (`refusedOf`), else the words of the cells.
function notReadText(joined: JoinedKind, state: "held" | "not-read" | "not-served", namespace: string): string {
  return state === "held" ? IP_ADDRESS_WORDS.notRead : notReadWords(joined, state, namespace).join(" ");
}

// The section Place of a claim (P5, P7), for its own details and, through it, for those of its address. The Cluster has
// the name that the row gives it, by the field or by the label.
function claimPlaceOf(index: ContextIndex, row: IPAddressClaimRow): IPAddressClaimPlace {
  const { claim, cluster, clusterName, machine } = row;
  const namespace = namespaceOf(claim) ?? "";

  return {
    cluster:
      clusterName === undefined || cluster === "none"
        ? undefined
        : { namespace, name: clusterName, read: cluster, ...clusterRefusal(index, cluster, namespace) },
    clusterCell: clusterCell(row),
    machineCell: machineCell(row),
    machineRefused: refusedOf(index.objects.reads, index.objects.machines.key, machine.state, MACHINES, namespace),
    owner: ownerViewOf(index, claim),
  };
}

// The section Pool of a pool that the page looked for (P4, P7): one that is there with the health by the rule of its role
// and its `Ready`; one that was not read with why, and the answers of the cluster; and neither for a pool that still
// loads, or that is known by its definition alone, whose tooltip says it.
function poolSectionOf(index: ContextIndex, pool: ClaimPool): PoolSection {
  const { group, kind, name, read } = pool;
  const section = { kind, name, group, cell: poolCellOf(pool), read: undefined, unread: undefined };

  if (read.state === "found") {
    const ready = conditionViews(read.conditions)?.find(({ condition }) => condition.type === "Ready");

    return { ...section, read: { status: read.status, ready } };
  }
  if (read.state !== "unread") return section;

  const resolution = index.objects.ipam?.pools.get(`${group}/${kind}`)?.resolution;

  return {
    ...section,
    unread: {
      words: unreadPoolWords(name, { ...read, failures: [] }),
      messages: read.failures.map((failure) => failure.message),
      // A definition that was refused says the permission of its own in its words.
      permission: resolution?.state === "resolved" ? permissionOf(resolution.plural, group, read.failures) : undefined,
    },
  };
}

const NO_ADDRESS = { name: undefined, gateway: undefined, family: undefined, refused: undefined } as const;

// The section Address of a claim (P7, P8), for its details and for its node in the tree, from the IPAddress that P8 gives
// it, or how the IPAddresses of its namespace, by the key of their store, were not read. An IPAddress that the claim
// names and that is not there is none, with the words of the cell of the list.
export function addressSectionOfClaim(
  reads: ReadsState,
  key: string | undefined,
  namespace: string,
  address: ClaimAddressInput,
): AddressSection {
  switch (address.state) {
    case "found":
      return addressSectionOf(address.object);
    case "pending":
      return { ...NO_ADDRESS, state: "pending", text: "" };
    case "none":
      return { ...NO_ADDRESS, state: "none", text: IP_ADDRESS_WORDS.noAddress };
    case "not-found":
      return { ...NO_ADDRESS, state: "none", text: IP_ADDRESS_WORDS.addressNotFound(address.name) };
    default:
      return {
        ...NO_ADDRESS,
        state: "unread",
        text: notReadText(ADDRESSES, address.state, namespace),
        refused: refusedOf(reads, key, address.state, ADDRESSES, namespace),
      };
  }
}

// The details of a claim, from its row.
export function ipAddressClaimDetailsOf(index: ContextIndex, row: IPAddressClaimRow): IPAddressClaimDetails {
  const { reads, ipam } = index.objects;

  return {
    claim: row.claim,
    status: ipAddressClaimStatusSection(row),
    place: claimPlaceOf(index, row),
    pool: poolSectionOf(index, row.pool),
    address: addressSectionOfClaim(reads, ipam?.addresses.key, namespaceOf(row.claim) ?? "", row.address),
    conditions: conditionViews(row.conditions),
  };
}

// The claim that an address names (P7, fact 4): "not found" is said only of one whose namespace was read.
function claimOfAddress(index: ContextIndex, claim: ClaimOfAddress, namespace: string): IPAddressPlace["claim"] {
  const { name, state } = claim;
  const view = { name, address: undefined, why: undefined, pending: false, refused: undefined };

  switch (state) {
    case "found":
      return { ...view, address: detailsAddressOf(namespace, name) };
    case "pending":
      return { ...view, pending: true };
    case "not-found":
      return { ...view, why: IP_ADDRESS_WORDS.claimMissing(name) };
    default:
      return {
        ...view,
        why: notReadText(CLAIMS, state, namespace),
        refused: refusedOf(index.objects.reads, index.objects.ipam?.claims.key, state, CLAIMS, namespace),
      };
  }
}

// Why an address is the address of no claim, though the claim that it names is there (P8, P9): said only once the
// IPAddresses that tell it were read, and never of a claim that is not there, whose own row says so.
function remarkOf(index: ContextIndex, address: KubeObjectData, claim: ClaimOfAddress): string | undefined {
  if (claim.state !== "found" || index.ipam === undefined) return undefined;

  const held = claim.row.address;
  const known = held.state === "found" || held.state === "not-found" || held.state === "none";

  if (!known || (held.state === "found" && held.name === nameOf(address))) return undefined;
  return IP_ADDRESS_WORDS.addressOfNoClaim(whyUnclaimed(claim.name, claim.row.claim, index.ipam.addressIndex));
}

function isSamePool(one: ClaimPool, other: ClaimPool): boolean {
  return one.group === other.group && one.kind === other.kind && one.name === other.name;
}

// The details of an address, from its row.
export function ipAddressDetailsOf(index: ContextIndex, row: IPAddressRow): IPAddressDetails {
  const { address, claim, pool } = row;
  const claimPool = claim.state === "found" ? claim.row.pool : undefined;

  return {
    address,
    status: ipAddressStatusSection(row),
    place: {
      claim: claimOfAddress(index, claim, namespaceOf(address) ?? ""),
      ofClaim: claim.state === "found" ? claimPlaceOf(index, claim.row) : undefined,
      pool: poolSectionOf(index, pool),
      poolOfClaim: claimPool === undefined || isSamePool(claimPool, pool) ? undefined : poolSectionOf(index, claimPool),
      remark: remarkOf(index, address, claim),
    },
    section: addressSectionOf(address),
  };
}

// The pool that a claim or an address of the tree names, by its definition alone, with no health (P7): a link, whatever
// the scope of its kind, whose tooltip says that the tree reads no pool; text with why while the definition gives none.
export function poolSectionOfNode(object: KubeObjectData, resolution: ResolvedPool | undefined): PoolSection {
  const written = fieldsOf(fieldsOf(object.spec)?.poolRef);
  const [group, kind, name] = [written?.apiGroup, written?.kind, written?.name].map((value) => textOf(value) ?? "");
  const read = poolReadOfNode(object, { group, kind, name }, resolution);
  const cell = poolCellOf({ group, kind, name, read });

  return {
    kind,
    name,
    group,
    cell: read.state === "by-definition" ? { ...cell, tooltip: [group, IP_ADDRESS_WORDS.poolNotReadInTree] } : cell,
    read: undefined,
    unread: undefined,
  };
}

function poolReadOfNode(
  object: KubeObjectData,
  { group, kind, name }: { readonly group: string; readonly kind: string; readonly name: string },
  resolution: ResolvedPool | undefined,
): Exclude<ClaimPool["read"], { readonly state: "found" }> {
  if (poolReferenceOf(object) === undefined) return { state: "unread", reason: "no-group", failures: [] };
  if (isClusterApiKind(group, kind)) return { state: "unread", reason: "cluster-api-kind", failures: [] };
  if (resolution === undefined || resolution.state === "pending") return { state: "pending" };
  if (resolution.state === "resolved") {
    return { state: "by-definition", selfLink: hostLinkOf(resolution, namespaceOf(object) ?? "", name) };
  }
  return {
    state: "unread",
    reason: resolution.reason,
    failures: resolution.failure === undefined ? [] : [resolution.failure],
  };
}

// The section Address of an IPAddress that the view holds: its own details, and the address of a claim.
export function addressSectionOf(address: KubeObjectData): AddressSection {
  const spec = fieldsOf(address.spec);
  const written = textOf(spec?.address) ?? "";
  const gateway = textOf(spec?.gateway);

  return {
    state: "found",
    name: nameOf(address),
    text: addressTextOf(address),
    gateway: gateway === "" ? undefined : gateway,
    family: written === "" ? undefined : written.includes(":") ? "IPv6" : "IPv4",
    refused: undefined,
  };
}

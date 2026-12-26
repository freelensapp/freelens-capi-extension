/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The cells of the list of the IP addresses (SPEC-0015, "The page \"IP Addresses\"", P2 to P5, P8) and the entries of its
// notice (P9), as pure functions of a row of the page, an IPAddressClaim with what the status model returns for it and
// what the row joins to it, as the cells of the Machines are (`machine-cells.ts`). A mark of state comes from `statusOf`
// and `conditionsOf` alone (SPEC-0003, "How a view uses it"), and whether a claim waits (P6) from its activity
// Provisioning.

import { parseTime } from "../parsers/time";
import { activityCell, statusCell as conditionStatusCell, healthCell } from "./cluster-cells";
import { UNREAD_WORDS } from "./cluster-details";
import { inputStateOf } from "./context";
import { addressOrderOf, claimNameOf, isClaimOfCluster, unclaimedAddressesOf } from "./ip-addresses";
import { clusterLinkWords } from "./machine-cells";
import { countOf, fieldsOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";
import { permissionOf } from "./read-state";
import { IP_ADDRESS_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { ActivityCell, HealthCell, StatusCell } from "./cluster-cells";
import type { ClaimPool, ContextIndex, IPAddressClaimRow } from "./context";
import type { DetailsAddress } from "./details-address";

// After every text, in the ascending order of a column: a row with nothing to sort by comes last (P2).
const LAST = "\uffff";

// What the tooltip of a cell says of a kind that was not read in the namespace of the claim: the permission that reading
// it takes for one that the page holds back, that the filter does not select its namespace, or that the cluster does not
// serve it (SPEC-0004, P18, P25).
interface JoinedKind {
  readonly kind: string;
  readonly noun: string;
  readonly resource: string;
  readonly group: string;
}

const MACHINES: JoinedKind = { kind: "Machine", noun: "Machines", resource: "machines", group: "cluster.x-k8s.io" };
const ADDRESSES: JoinedKind = {
  kind: "IPAddress",
  noun: "IPAddresses",
  resource: "ipaddresses",
  group: "ipam.cluster.x-k8s.io",
};

function notReadWords(joined: JoinedKind, state: "held" | "not-read" | "not-served", namespace: string): string[] {
  switch (state) {
    case "held":
      return [IP_ADDRESS_WORDS.notRead, IP_ADDRESS_WORDS.readingTakes(permissionOf(joined))];
    case "not-read":
      return [IP_ADDRESS_WORDS.notSelected(joined.noun, namespace)];
    case "not-served":
      return [IP_ADDRESS_WORDS.notServed(joined.kind, `${joined.group}/v1beta2`)];
  }
}

function claimNamespace(row: IPAddressClaimRow): string {
  return namespaceOf(row.claim) ?? "";
}

// The Cluster of a claim (P2, P5): a link when the view read it, else text with why; it sorts by the Cluster, then the
// name, a claim with none last.
export interface ClaimClusterCell {
  readonly text: string;
  readonly link: boolean;
  readonly tooltip: string | undefined;
  readonly sort: readonly [string, string];
}

export function clusterCell(row: IPAddressClaimRow): ClaimClusterCell {
  const { cluster, clusterName } = row;
  const name = nameOf(row.claim) ?? "";

  if (clusterName === undefined || cluster === "none") {
    return { text: "N/A", link: false, tooltip: IP_ADDRESS_WORDS.noCluster, sort: [LAST, name] };
  }
  return {
    text: clusterName,
    link: typeof cluster === "object",
    tooltip: clusterLinkWords(cluster, clusterName, claimNamespace(row)),
    sort: [clusterName, name],
  };
}

// The Machine of a claim (P2, P5): the name of the Machine, a link to its details; else the kind and the name of the
// controller owner, as text, with why; it sorts by its text, a claim with no owner last.
export interface ClaimMachineCell {
  readonly text: string;
  // The Machines of the namespace still load: the cell shows the spinner of the host.
  readonly pending: boolean;
  readonly link: boolean;
  readonly tooltip: readonly string[];
  readonly sort: string;
}

export function machineCell(row: IPAddressClaimRow): ClaimMachineCell {
  const { machine } = row;

  if (machine.state === "none") {
    return { text: "N/A", pending: false, link: false, tooltip: [IP_ADDRESS_WORDS.noOwner], sort: LAST };
  }
  if (machine.state === "found") {
    const name = nameOf(machine.object) ?? "";

    return { text: name, pending: false, link: true, tooltip: [], sort: name };
  }

  const text = `${machine.owner.kind} ${machine.owner.name}`;
  const cell = { text, pending: machine.state === "pending", link: false, sort: text };

  switch (machine.state) {
    case "pending":
      return { ...cell, tooltip: [] };
    case "not-found":
      return { ...cell, tooltip: [IP_ADDRESS_WORDS.noMachine] };
    default:
      return { ...cell, tooltip: notReadWords(MACHINES, machine.state, claimNamespace(row)) };
  }
}

// The pool of a claim (P2, P4): its kind and its name, with its group first in the tooltip, then why it is no link; it
// sorts by the kind, then the name.
export interface ClaimPoolCell {
  readonly text: string;
  readonly pending: boolean;
  // The address of the details of the host, for a pool that is there, or whose kind has no namespace.
  readonly selfLink: string | undefined;
  readonly tooltip: readonly string[];
  readonly sort: readonly [string, string];
}

// Why a pool is text (P4): in words of its own where those of the other references speak of a contract label, which a
// pool may lack, or of the namespace of a Cluster, which a claim may not name.
function unreadPoolWords(name: string, read: Extract<ClaimPool["read"], { readonly state: "unread" }>): string[] {
  const { reason } = read;

  switch (reason) {
    case "not-found":
      return [IP_ADDRESS_WORDS.poolNotFound(name)];
    case "no-group":
      return [IP_ADDRESS_WORDS.poolNoGroup];
    case "cluster-api-kind":
      return [IP_ADDRESS_WORDS.poolOfClusterApi];
    case "version-not-served":
      return [`${IP_ADDRESS_WORDS.notRead} ${IP_ADDRESS_WORDS.poolNotServed}`];
    case "kind-not-read":
      return [
        `${IP_ADDRESS_WORDS.notRead} ${IP_ADDRESS_WORDS.poolKindNotRead}`,
        ...read.failures.map((failure) => failure.message),
      ];
    default:
      return [`${IP_ADDRESS_WORDS.notRead} ${UNREAD_WORDS[reason]}`, ...read.failures.map(({ message }) => message)];
  }
}

export function poolCell(row: IPAddressClaimRow): ClaimPoolCell {
  const { group, kind, name, read } = row.pool;
  const selfLink =
    read.state === "found"
      ? textOf(metadataOf(read.object)?.selfLink)
      : read.state === "by-definition"
        ? read.selfLink
        : undefined;
  const why =
    read.state === "unread"
      ? unreadPoolWords(name, read)
      : read.state === "by-definition"
        ? [IP_ADDRESS_WORDS.poolNoNamespace]
        : [];

  return {
    text: `${kind} ${name}`.trim(),
    pending: read.state === "pending",
    selfLink: selfLink === "" ? undefined : selfLink,
    tooltip: [...(group === "" ? [] : [group]), ...why],
    sort: [kind, name],
  };
}

// The address of a claim (P2, P8): `<address>/<prefix>`, or N/A with why; it sorts by the number of the address, IPv4
// first, a claim with none last.
export interface ClaimAddressCell {
  readonly text: string;
  readonly pending: boolean;
  readonly tooltip: readonly string[];
  readonly sort: string;
}

// `<address>/<prefix>` of an IPAddress, as written, for the Address column and for the notice (P2, P9); its schema
// requires both, so that N/A only guards an object stored before a definition that required them.
export function addressTextOf(address: KubeObjectData): string {
  const spec = fieldsOf(address.spec);
  const written = textOf(spec?.address);
  const prefix = countOf(spec?.prefix);

  if (written === undefined || written === "") return "N/A";
  return prefix === undefined ? written : `${written}/${prefix}`;
}

export function addressCell(row: IPAddressClaimRow): ClaimAddressCell {
  const { address } = row;

  if (address.state === "found") {
    return {
      text: addressTextOf(address.object),
      pending: false,
      tooltip: [],
      sort: addressOrderOf(address.object),
    };
  }

  const cell = { text: "N/A", pending: address.state === "pending", sort: LAST };

  switch (address.state) {
    case "pending":
      return { ...cell, tooltip: [] };
    case "none":
      return { ...cell, tooltip: [IP_ADDRESS_WORDS.noAddress] };
    case "not-found":
      return { ...cell, tooltip: [IP_ADDRESS_WORDS.addressNotFound(address.name)] };
    default:
      return { ...cell, tooltip: notReadWords(ADDRESSES, address.state, claimNamespace(row)) };
  }
}

// Whether a claim waits for an address (P6), as the model says it: it has the activity Provisioning.
export function isWaiting(row: IPAddressClaimRow): boolean {
  const { activities } = row.status;

  return activities.state === "read" && activities.activities.some((activity) => activity.name === "Provisioning");
}

// The key of the default sort, the Activity column (P2): the claims that wait first, by their creation, the oldest
// first; then the others by the order of the activities (SPEC-0004, P28); then the Cluster; then the name. A row that
// shows the spinner in that column, an input of the model still loading, comes after them all.
export type ActivitySort = readonly [number, number, string, string];

export function activitySort(row: IPAddressClaimRow): ActivitySort {
  const names = [row.clusterName ?? LAST, nameOf(row.claim) ?? ""] as const;

  if (row.pending) return [2, 0, ...names];
  if (!isWaiting(row)) return [1, activityCell(row.status).sort, ...names];

  const created = parseTime(metadataOf(row.claim)?.creationTimestamp);

  return [0, created.state === "accepted" ? created.instant : Number.POSITIVE_INFINITY, ...names];
}

// The Status of a claim (P2): the first line that holds, with the whole message for the tooltip, or N/A with why.
export interface ClaimStatusCell extends StatusCell {
  readonly none: string | undefined;
  // A text sorts by itself, N/A last.
  readonly sort: string;
}

// A line of the Status that the view writes, with the lines of the message that it quotes when it has more than one.
function statusLine(text: string, quoted: StatusCell["lines"] = []): ClaimStatusCell {
  const lines = [{ indentation: 0, text }, ...(quoted.length > 1 ? quoted : [])];

  return { text, lines, reported: true, none: undefined, sort: text };
}

// The four lines in the order of the spec, of which the first, the third and the fourth say why a claim waits, and only
// while it does; "not found" is said of a Cluster and of a pool whose kind was read in the namespace of the claim alone.
export function statusCell(row: IPAddressClaimRow): ClaimStatusCell {
  const { conditions, clusterName, pool } = row;
  const waits = isWaiting(row);

  if (waits && row.cluster === "not-found" && clusterName !== undefined) {
    return statusLine(IP_ADDRESS_WORDS.clusterNotFound(clusterName));
  }

  const ready = conditionStatusCell(conditions, "Ready");

  if (ready.reported) return { ...ready, none: undefined, sort: ready.text === "N/A" ? LAST : ready.text };

  if (waits && pool.read.state === "unread" && pool.read.reason === "not-found") {
    return statusLine(IP_ADDRESS_WORDS.poolNotFound(pool.name));
  }
  if (waits && pool.read.state === "found" && pool.read.conditions.state === "read") {
    const poolReady = pool.read.conditions.conditions.find((condition) => condition.type === "Ready");

    if (poolReady !== undefined && poolReady.status !== "True") {
      const { text, lines } = conditionStatusCell(pool.read.conditions, "Ready");

      // A `Ready` with no message and no reason, which the contract does not write, is told by its status.
      return statusLine(
        IP_ADDRESS_WORDS.poolNotReady(pool.name, text === "N/A" ? `Ready ${poolReady.status ?? "N/A"}` : text),
        lines,
      );
    }
  }
  return { text: "N/A", lines: [], reported: false, none: IP_ADDRESS_WORDS.noReady, sort: LAST };
}

// The cells of one row of the list, from the row alone.
export interface IPAddressClaimRowCells {
  readonly cluster: ClaimClusterCell;
  readonly machine: ClaimMachineCell;
  readonly pool: ClaimPoolCell;
  readonly address: ClaimAddressCell;
  readonly activity: ActivityCell;
  readonly activitySort: ActivitySort;
  readonly condition: HealthCell;
  readonly status: ClaimStatusCell;
  // The words that the search matches, beside the fields of the host (P3).
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

function written(text: string): string[] {
  return text === "N/A" ? [] : [text];
}

function gatewayOf(address: KubeObjectData): string[] {
  const gateway = textOf(fieldsOf(address.spec)?.gateway);

  return gateway === undefined || gateway === "" ? [] : [gateway];
}

// The words of a row that the search matches, beside the name and the namespace, which the fields of the host give (P3):
// the marks of state of a row whose inputs are still loading show the spinner, and give no word.
function searchWords(row: IPAddressClaimRow, cells: Omit<IPAddressClaimRowCells, "search">): string[] {
  const { address } = row;
  const state = [
    ...(cells.condition.mark === undefined ? [] : [cells.condition.mark.word]),
    ...(cells.condition.stale.length > 0 ? ["stale"] : []),
    ...cells.activity.marks.flatMap((mark) => [mark.word, ...(mark.state === undefined ? [] : [mark.state])]),
  ];

  return [
    ...written(cells.cluster.text),
    ...written(cells.machine.text),
    cells.pool.text,
    ...(address.state === "found"
      ? [...written(cells.address.text), ...gatewayOf(address.object), address.name]
      : address.state !== "none" && address.name !== undefined
        ? [address.name]
        : []),
    ...(row.pending ? [] : state),
    ...(cells.status.reported ? written(cells.status.text) : []),
  ];
}

export function rowCells(row: IPAddressClaimRow): IPAddressClaimRowCells {
  const cells = {
    cluster: clusterCell(row),
    machine: machineCell(row),
    pool: poolCell(row),
    address: addressCell(row),
    activity: activityCell(row.status),
    activitySort: activitySort(row),
    condition: healthCell(row.status, row.controllersReadOnce),
    status: statusCell(row),
    pending: row.pending,
  };

  return { ...cells, search: searchWords(row, cells) };
}

// An entry of the notice of the addresses with no claim (P9): the address, and why no row shows it.
export interface UnclaimedEntry {
  // `<namespace>/<name>` of the IPAddress, its key.
  readonly key: string;
  // `<address>/<prefix>`.
  readonly text: string;
  readonly why: string;
}

// The rule of the search of the lists of the host, which the notice follows with them (P9): a text holds the search,
// in any case, or does once its dashes and underscores are left out
// (freelens:packages/core/src/renderer/components/item-object-list/search-matcher.ts:17-37).
function holdsSearch(texts: readonly string[], search: string): boolean {
  const wanted = search.toLowerCase();

  return texts.some((text) => {
    const lower = text.toLowerCase();

    return lower.includes(wanted) || lower.replaceAll(/[-_]/g, "").includes(wanted);
  });
}

// The words of an IPAddress that the search matches in the notice: those that the row of its claim would give it.
function addressWords(address: KubeObjectData): string[] {
  const pool = fieldsOf(fieldsOf(address.spec)?.poolRef);

  return [
    addressTextOf(address),
    ...gatewayOf(address),
    nameOf(address) ?? "",
    `${textOf(pool?.kind) ?? ""} ${textOf(pool?.name) ?? ""}`,
    claimNameOf(address) ?? "",
    namespaceOf(address) ?? "",
  ];
}

// The entries of that notice, under the filter by Cluster and the search of the page, in the order of the addresses:
// none of a namespace whose claims or whose addresses are not read.
export function unclaimedEntriesOf(
  index: ContextIndex,
  filter: DetailsAddress,
  search: string,
): readonly UnclaimedEntry[] {
  const { ipam, objects } = index;

  if (ipam === undefined || filter.state === "invalid") return [];

  const claimsRead = (address: KubeObjectData) =>
    inputStateOf(objects.reads, objects.ipam?.claims.key, namespaceOf(address) ?? "") === "given";

  return unclaimedAddressesOf(ipam.claims, ipam.addresses.filter(claimsRead), ipam.addressIndex)
    .filter(
      ({ claim }) =>
        filter.state === "closed" || (claim !== undefined && isClaimOfCluster(claim, filter.namespace, filter.name)),
    )
    .filter(({ object }) => search === "" || holdsSearch(addressWords(object), search))
    .map(({ object, why }) => ({
      key: `${namespaceOf(object) ?? ""}/${nameOf(object) ?? ""}`,
      text: addressTextOf(object),
      why,
    }));
}

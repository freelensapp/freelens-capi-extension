/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the page of the IP addresses and the details of its objects must show of the fixtures of `ip-addresses` (SPEC-0015,
// P1 to P9 and P15), written by hand: `test/ip-address-expectations.test.ts` holds it against the fixtures and against the
// functions of the views.

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ReadIPAddressRow, ReadUnclaimedNotice } from "./ip-addresses-page";

/** The namespace of the fixtures of the IP addresses, which is the name of its Cluster too. */
export const IP_ADDRESSES_STATE = "freelens-capi-ip-addresses";

/** The seconds after the creation of a claim that names no Cluster, or one that is not there, while its tone holds. */
export const IP_ADDRESSES_WINDOW_SECONDS = 600;

/** What the list and the details must show of an IPAddressClaim. */
export interface ExpectedIPAddressClaim extends ReadIPAddressRow {
  // The lines of the tooltip of a cell, by its column, for the cells that have one.
  readonly tooltips: Readonly<Record<string, readonly string[]>>;
  // The words that a section of the details must hold, by its name; a section that is not named must not be there.
  readonly sections: Readonly<Record<string, readonly string[]>>;
}

/** What the details must show of an IPAddress, by its sections. */
export interface ExpectedIPAddress {
  readonly name: string;
  readonly sections: Readonly<Record<string, readonly string[]>>;
}

const POOL_GROUP = "ipam.test-environment.freelens.app";

/** The Machine of the claims that have one, and the DevMachine that owns them, of the same name. */
export const IP_ADDRESSES_MACHINE = "freelens-capi-ip-addresses-control-plane-q7m4t";

// The Cluster that the claim `cluster-gone` names, which is not there.
const MISSING_CLUSTER = "freelens-capi-gone";

// Why the claim `cluster-gone` waits, and why its Cluster is no link (P5, P6).
const CLUSTER_GONE = `Cluster ${MISSING_CLUSTER} not found: the provider does not serve this claim`;
const NO_CLUSTER_NAMED = `No Cluster named ${MISSING_CLUSTER} in the namespace ${IP_ADDRESSES_STATE}, which was read.`;

// The words of the cells with nothing to show, each in the tooltip of its cell (P2).
const NO_OWNER = ["No controller owner"];
const NO_ADDRESS = ["No address yet"];
const NO_CONDITION = ["No Ready condition on this claim"];

type Mark = ReadIPAddressRow["activities"][number];

const PROVISIONING: Mark = { word: "Provisioning", state: "", tone: "info" };
const IDLE: Mark = { word: "Idle", state: "", tone: "info" };

const READY_POOL = {
  pool: "AddressPool ready",
  lines: [...["Pool: AddressPool ready", POOL_GROUP], ...["Health: Healthy", "Ready: True, Ready since"]],
};

// What the model could not take into account, which the Status says of every claim whose pool has a definition.
const PROVIDER_NOTE =
  "Notes: The definition of its pool names no provider, so whether the controller of that provider is available is not known.";

// The Status of the details (P7): what this one says of its health and of its activity, and the note.
function status(health: string, restsOn: string, ...lines: readonly string[]): readonly string[] {
  return [`Health: ${health}`, `Rests on: ${restsOn}`, ...lines, PROVIDER_NOTE];
}

// The sections of the details of a claim in their order, the conditions of one that has any among them (P7).
function sections(parts: {
  readonly status: readonly string[];
  readonly place?: readonly string[];
  readonly pool?: readonly string[];
  readonly address?: readonly string[];
  readonly conditions?: readonly string[];
}): ExpectedIPAddressClaim["sections"] {
  return {
    metadata: [],
    status: parts.status,
    place: parts.place ?? [`Cluster: ${IP_ADDRESSES_STATE}`, "Machine: N/A"],
    pool: parts.pool ?? READY_POOL.lines,
    address: parts.address ?? ["Address: No address yet"],
    ...(parts.conditions === undefined ? {} : { conditions: parts.conditions }),
    events: [],
  };
}

// A claim with no address and no condition, which waits for its provider, but for what it says of itself.
function waiting(
  name: string,
  own: Partial<Omit<ExpectedIPAddressClaim, "name" | "namespace">> = {},
): ExpectedIPAddressClaim {
  return {
    name,
    namespace: IP_ADDRESSES_STATE,
    cluster: IP_ADDRESSES_STATE,
    machine: "N/A",
    pool: READY_POOL.pool,
    address: "N/A",
    activities: [PROVISIONING],
    health: "Unknown",
    stale: false,
    status: "N/A",
    sections: sections({
      status: status("Unknown", "No address yet", "Activities: Provisioning", "Waiting for an address"),
    }),
    ...own,
    tooltips: {
      machine: NO_OWNER,
      pool: [READY_POOL.pool, POOL_GROUP],
      address: NO_ADDRESS,
      status: NO_CONDITION,
      ...own.tooltips,
    },
  };
}

const FULFILLED = {
  machine: IP_ADDRESSES_MACHINE,
  activities: [IDLE],
  health: "Healthy",
  status: "Ready",
} as const;

const FULFILLED_STATUS = status("Healthy", "Ready: True", "Activities: Idle", "Summary: Ready: True, Ready since");
const FULFILLED_PLACE = [
  `Cluster: ${IP_ADDRESSES_STATE}`,
  `Machine: ${IP_ADDRESSES_MACHINE}`,
  `Owner: DevMachine ${IP_ADDRESSES_MACHINE}`,
];

/** The claims of `ip-addresses`, as the list and their details must show them. */
export const EXPECTED_IP_ADDRESS_CLAIMS: readonly ExpectedIPAddressClaim[] = [
  {
    ...waiting("fulfilled"),
    ...FULFILLED,
    address: "10.10.0.11/24",
    tooltips: { pool: [READY_POOL.pool, POOL_GROUP], status: ["Ready"] },
    sections: sections({
      status: FULFILLED_STATUS,
      place: FULFILLED_PLACE,
      address: ["IPAddress: fulfilled", "Address: 10.10.0.11/24", "Gateway: 10.10.0.1"],
      conditions: ["True, Ready since"],
    }),
  },
  {
    ...waiting("fulfilled-v6"),
    ...FULFILLED,
    pool: "PrefixPool unreported",
    address: "fd00:10:10::11/64",
    tooltips: { pool: ["PrefixPool unreported", POOL_GROUP], status: ["Ready"] },
    sections: sections({
      status: FULFILLED_STATUS,
      place: FULFILLED_PLACE,
      // A pool with no status has no health to tell and no Ready, and this address has no gateway.
      pool: ["Pool: PrefixPool unreported", POOL_GROUP, "Health: Unknown"],
      address: ["IPAddress: fulfilled-v6", "Address: fd00:10:10::11/64"],
      conditions: ["True, Ready since"],
    }),
  },
  {
    ...waiting("no-condition"),
    address: "10.10.0.12/24",
    activities: [IDLE],
    health: "Healthy",
    tooltips: { machine: NO_OWNER, pool: [READY_POOL.pool, POOL_GROUP], status: NO_CONDITION },
    sections: sections({
      status: status("Healthy", "", "Activities: Idle"),
      address: ["IPAddress: no-condition", "Address: 10.10.0.12/24", "Gateway: 10.10.0.1"],
    }),
  },
  waiting("waiting"),
  waiting("exhausted", {
    activities: [{ word: "Provisioning", state: "Blocked", tone: "warning" }],
    health: "Unhealthy",
    status: "No free address in AddressPool ready",
    tooltips: { status: ["No free address in AddressPool ready"] },
    sections: sections({
      status: status(
        "Unhealthy",
        "Ready: False",
        "Activities: Provisioning Blocked",
        "Waiting for an address",
        "Summary: Ready: False, PoolExhausted since",
        "No free address in AddressPool ready",
      ),
      conditions: ["False, PoolExhausted since", "No free address in AddressPool ready"],
    }),
  }),
  waiting("deprecated-ready"),
  // Its tone, as that of `cluster-gone`, is that of a claim created less than `IP_ADDRESSES_WINDOW_SECONDS` before: the
  // API server gives the claims the time of the apply as their creation, and not that of their files.
  waiting("no-cluster", {
    cluster: "N/A",
    tooltips: { cluster: ["This claim names no Cluster"] },
    sections: sections({
      status: status("Unknown", "No address yet", "Activities: Provisioning", "Waiting for an address"),
      place: ["Cluster: N/A", "Machine: N/A"],
    }),
  }),
  waiting("by-label"),
  waiting("no-pool", {
    pool: "AddressPool gone",
    status: "Pool gone not found",
    tooltips: { pool: ["AddressPool gone", POOL_GROUP, "Pool gone not found"], status: ["Pool gone not found"] },
    sections: sections({
      status: status("Unknown", "No address yet", "Activities: Provisioning", "Pool gone not found"),
      pool: ["Pool: AddressPool gone", POOL_GROUP, "Pool gone not found"],
    }),
  }),
  waiting("no-kind", {
    pool: "RetiredPool retired",
    tooltips: { pool: ["RetiredPool retired", POOL_GROUP, "Not read. This cluster serves no such kind."] },
    sections: sections({
      status: [
        ...["Health: Unknown", "Rests on: No address yet", "Activities: Provisioning", "Waiting for an address"],
        "Notes: Not read, so not given to the status model: the provider of its definition.",
      ],
      pool: ["Pool: RetiredPool retired", POOL_GROUP, "Not read. This cluster serves no such kind."],
    }),
  }),
  waiting("pool-not-ready", {
    pool: "AddressPool not-ready",
    status: "Pool not-ready not ready: The range of the pool has no prefix",
    tooltips: {
      pool: ["AddressPool not-ready", POOL_GROUP],
      status: ["Pool not-ready not ready: The range of the pool has no prefix"],
    },
    sections: sections({
      status: status(
        "Unknown",
        "No address yet",
        "Activities: Provisioning",
        "Waiting for an address",
        "Pool not-ready not ready: The range of the pool has no prefix",
      ),
      pool: [
        "Pool: AddressPool not-ready",
        POOL_GROUP,
        "Health: Unhealthy",
        "Ready: False, NoPrefix since",
        "The range of the pool has no prefix",
      ],
    }),
  }),
  waiting("cluster-gone", {
    cluster: MISSING_CLUSTER,
    status: CLUSTER_GONE,
    tooltips: { cluster: [NO_CLUSTER_NAMED], status: [CLUSTER_GONE] },
    sections: sections({
      status: status("Unknown", "No address yet", "Activities: Provisioning", "Waiting for an address", CLUSTER_GONE),
      place: [`Cluster: ${MISSING_CLUSTER}`, NO_CLUSTER_NAMED, "Machine: N/A"],
    }),
  }),
  waiting("deleting", {
    activities: [{ word: "Deleting", state: "", tone: "terminated" }],
    health: "N/A",
    sections: sections({ status: status("N/A", "N/A", "Activities: Deleting") }),
  }),
];

// The place of an address that names the claim `fulfilled` (P7): what the claim names and the pool of the address.
const PLACE = [
  "Claim: fulfilled",
  `Cluster: ${IP_ADDRESSES_STATE}`,
  `Machine: ${IP_ADDRESSES_MACHINE}`,
  "Pool: AddressPool ready",
  POOL_GROUP,
  "Pool health: Healthy",
  "Pool Ready: True, Ready since",
];

/** The addresses of `ip-addresses`, as their details must show them. */
export const EXPECTED_IP_ADDRESSES: readonly ExpectedIPAddress[] = [
  {
    name: "fulfilled",
    sections: {
      metadata: [],
      place: PLACE,
      address: ["Address: 10.10.0.11/24", "Gateway: 10.10.0.1", "Family: IPv4"],
      events: [],
    },
  },
  {
    name: "other",
    sections: {
      metadata: [],
      place: [...PLACE, "It is the address of no claim: claim fulfilled has another address."],
      address: ["Address: 10.10.0.14/24", "Gateway: 10.10.0.1", "Family: IPv4"],
      events: [],
    },
  },
];

/** The notice of the addresses with no claim of `ip-addresses` (P9). */
export const EXPECTED_UNCLAIMED: ReadUnclaimedNotice = {
  title: "2 addresses with no claim",
  lines: ["10.10.0.13/24: claim released not found", "10.10.0.14/24: claim fulfilled has another address"],
};

// The rank of a claim that does not wait, by what it does (P2): the word of its activity, as the list ranks it.
const RANKS = ["Provisioning", "Deleting", "Idle"];

/**
 * What the default order of the list compares of a claim, in the order in which it compares it (P2): the claims that wait
 * come first, the oldest first, then the others by their activity; a Cluster missing comes last, and the name is the last
 * word. The time of creation is that of the object as the cluster holds it, which gives the claims of one apply the same
 * second.
 */
function orderOf(claim: KubeObject): readonly (number | string)[] {
  const expected = EXPECTED_IP_ADDRESS_CLAIMS.find(({ name }) => name === claim.metadata.name);

  if (expected === undefined) throw new Error(`No expectation of the claim ${claim.metadata.name}`);

  const waits = expected.activities.some(({ word }) => word === PROVISIONING.word);

  return [
    RANKS.indexOf(expected.activities[0].word),
    waits ? Date.parse(String(claim.metadata.creationTimestamp)) : 0,
    expected.cluster === "N/A" ? 1 : 0,
    expected.cluster,
    expected.name,
  ];
}

/** The names of the claims in the default order of the list, by the time of creation that the cluster gives them. */
export function claimsInTheDefaultOrder(claims: readonly KubeObject[]): string[] {
  return claims
    .map((claim) => ({ name: claim.metadata.name, order: orderOf(claim) }))
    .sort((one, other) => {
      const index = one.order.findIndex((part, place) => part !== other.order[place]);

      if (index === -1) return 0;
      return one.order[index] < other.order[index] ? -1 : 1;
    })
    .map(({ name }) => name);
}

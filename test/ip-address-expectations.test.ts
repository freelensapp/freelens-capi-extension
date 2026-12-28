// @vitest-environment jsdom

// What the sessions expect of the IP addresses (SPEC-0015, P2 to P9), written by hand, against the fixtures and against
// the functions and the details of the views: a value that is wrong fails here, with no app. The cells and the tooltips of
// the page itself are in `ip-addresses-page.test.ts`.

import { act, cleanup, render } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  claimsInTheDefaultOrder,
  EXPECTED_IP_ADDRESS_CLAIMS,
  EXPECTED_IP_ADDRESSES,
  EXPECTED_UNCLAIMED,
  IP_ADDRESSES_STATE,
  IP_ADDRESSES_WINDOW_SECONDS,
} from "../integration/__tests__/ip-address-expectations";
import { sectionProblems } from "../integration/__tests__/ip-addresses-checks";
import { readIPAddressSections } from "../integration/__tests__/ip-addresses-page";
import { indexContext, ipAddressClaimRowOf, StatusMemo } from "../src/common/views/context";
import { rowCells, unclaimedEntriesOf } from "../src/common/views/ip-address-cells";
import { SourcedIPAddressClaimView, SourcedIPAddressView } from "../src/renderer/details/ip-address-details";
import { locatorOf } from "./dom-locator";
import { CAPTURE, fixtureSet, ofKind } from "./fixture-sets";
import { host } from "./freelens-extensions";
import { viewHostOfMocks } from "./view-host";
import { hostObjects, ipamObjectsOf } from "./view-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../src/common/status/index";

const FIXTURES = fixtureSet("ip-addresses");
// The same as one apply leaves them on the cluster, which gives every object the time of the apply as its creation.
const APPLIED = structuredClone(FIXTURES);

for (const { metadata } of APPLIED) metadata.creationTimestamp = "2025-12-31T23:59:00Z";

const NAMES = {
  claims: ofKind<KubeObject>(FIXTURES, "IPAddressClaim").map(({ metadata }) => metadata.name),
  addresses: ofKind<KubeObject>(FIXTURES, "IPAddress").map(({ metadata }) => metadata.name),
};

const objectsOfPage = (set = FIXTURES) => ipamObjectsOf(hostObjects(set) as unknown as KubeObjectData[]);

// The rows of the claims at a time, by their names, as the page makes them.
function rowsAt(now: number, set = FIXTURES) {
  const objects = objectsOfPage(set);
  const index = indexContext(objects);

  return new Map(
    (objects.ipam?.claims.items ?? []).map((claim) => {
      const row = ipAddressClaimRowOf(index, claim as never, now, new StatusMemo());

      return [claim.metadata?.name ?? "", { row, cells: rowCells(row) }] as const;
    }),
  );
}

// The sections of the details of an object, as the reader of the sessions reads them.
async function sectionsOf(View: typeof SourcedIPAddressClaimView, name: string) {
  const objects = objectsOfPage();
  const index = indexContext(objects);
  const page = {
    reads: objects.reads,
    clusters: () => objects.clusters,
    objects: () => objects,
    index: () => index,
    kinds: () => [],
    ipAddressClaims: () => objects.ipam?.claims,
    ipAddresses: () => objects.ipam?.addresses,
    providerObjects: () => new Map(),
  };
  const { container } = await act(async () =>
    render(
      React.createElement(View, {
        page,
        namespace: IP_ADDRESSES_STATE,
        name,
        host: viewHostOfMocks(),
        metadata: true,
      } as never),
    ),
  );

  return readIPAddressSections(locatorOf(container), name);
}

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("what the sessions expect of the IPAddressClaims", () => {
  it("is of every claim of the fixtures, each once", () => {
    expect(EXPECTED_IP_ADDRESS_CLAIMS.map(({ name }) => name).sort()).toEqual([...NAMES.claims].sort());
  });

  it("is in each cell what the row of the claim gives it in the first minutes after an apply", () => {
    const rows = rowsAt(CAPTURE, APPLIED);

    for (const expected of EXPECTED_IP_ADDRESS_CLAIMS) {
      const { cluster, machine, pool, address, activity, condition, status } = rows.get(expected.name)?.cells ?? {};

      expect({
        cluster: cluster?.text,
        machine: machine?.text,
        pool: pool?.text,
        address: address?.text,
        activities: activity?.marks.map(({ word, state = "", tone }) => ({ word, state, tone })),
        health: condition?.mark?.word ?? "N/A",
        stale: (condition?.stale.length ?? 0) > 0,
        status: status?.text,
      }).toEqual({
        cluster: expected.cluster,
        machine: expected.machine,
        pool: expected.pool,
        address: expected.address,
        activities: expected.activities,
        health: expected.health,
        stale: expected.stale,
        status: expected.status,
      });
    }
  });

  it("has a tone that holds for the seconds that the session gives it, and turns after them for a claim of no Cluster that is there", () => {
    const toneOf = (name: string, seconds: number) => {
      const created = Date.parse(
        String(
          ofKind<KubeObject>(FIXTURES, "IPAddressClaim").find(({ metadata }) => metadata.name === name)?.metadata
            .creationTimestamp,
        ),
      );

      return rowsAt(created + seconds * 1000).get(name)?.cells.activity.marks[0].tone;
    };

    for (const { name, cluster } of EXPECTED_IP_ADDRESS_CLAIMS) {
      if (cluster === IP_ADDRESSES_STATE) continue;
      expect([toneOf(name, IP_ADDRESSES_WINDOW_SECONDS - 1), toneOf(name, IP_ADDRESSES_WINDOW_SECONDS + 1)]).toEqual([
        "info",
        "warning",
      ]);
    }
  });

  it.each(EXPECTED_IP_ADDRESS_CLAIMS.map(({ name, sections }) => [name, sections] as const))(
    "is in the sections of the details what the view says of %s",
    async (name, sections) => {
      expect(sectionProblems(name, await sectionsOf(SourcedIPAddressClaimView, name), sections)).toEqual([]);
    },
  );

  it("orders those that wait first, the oldest before the others, then those that do something else, and refuses one that nothing expects", () => {
    const claims = ofKind<KubeObject>(FIXTURES, "IPAddressClaim");
    const names = claimsInTheDefaultOrder(claims);

    expect(names.slice(0, 2)).toEqual(["no-cluster", "exhausted"]);
    expect(names.slice(-4)).toEqual(["deleting", "fulfilled", "fulfilled-v6", "no-condition"]);
    expect(() => claimsInTheDefaultOrder([{ ...claims[0], metadata: { name: "no-such-claim" } }])).toThrow(
      "no-such-claim",
    );
  });
});

describe("what the sessions expect of the IPAddresses", () => {
  it("is of addresses of the fixtures", () => {
    for (const { name } of EXPECTED_IP_ADDRESSES) expect(NAMES.addresses).toContain(name);
  });

  it.each(EXPECTED_IP_ADDRESSES.map(({ name, sections }) => [name, sections] as const))(
    "is in the sections of the details what the view says of %s",
    async (name, sections) => {
      const View = SourcedIPAddressView as unknown as typeof SourcedIPAddressClaimView;

      expect(sectionProblems(name, await sectionsOf(View, name), sections)).toEqual([]);
    },
  );

  it("is in the notice the addresses of the fixtures that no claim has", () => {
    const entries = unclaimedEntriesOf(indexContext(objectsOfPage()), { state: "closed" }, "");

    expect(EXPECTED_UNCLAIMED.lines).toEqual(entries.map(({ text, why }) => `${text}: ${why}`));
    expect(EXPECTED_UNCLAIMED.title).toMatch(new RegExp(`^${entries.length} `));
  });
});

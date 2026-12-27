import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { hostObjects, ipamObjectsOf, POOL_GROUP } from "../../../test/view-sources";
import { indexContext, ipAddressClaimRowOf, StatusMemo } from "./context";
import { activitySort, addressTextOf, poolCellOf, rowCells, unclaimedEntriesOf, waitingLine } from "./ip-address-cells";

import type { IpamOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { ContextIndex, IPAddressClaimRow } from "./context";
import type { DetailsAddress } from "./details-address";
import type { IPAddressClaimRowCells } from "./ip-address-cells";

// The cases of SPEC-0015, "Tests", `ip-address-cells.test.ts`: every cell of P2 with its missing case, the lines of the
// Status and their order, the sort, the search of P3 and the notice of P9, from the set `ip-addresses` of P15 as each
// case changes it, and, last, the cells of every claim of every fixture set.

const NAMESPACE = "freelens-capi-ip-addresses";
const MACHINE = "freelens-capi-ip-addresses-control-plane-q7m4t";
const CLOSED: DetailsAddress = { state: "closed" };
const OF_CLUSTER: DetailsAddress = { state: "cluster", namespace: NAMESPACE, name: NAMESPACE };

type Writable = { kind: string; metadata: any; spec?: any; status?: any };

function setOf(state = "ip-addresses"): Writable[] {
  return structuredClone(fixtureSet(state)) as unknown as Writable[];
}

// The objects of the set with a change of one of them, by its kind and its name.
function changed(kind: string, name: string, change: (object: Writable) => void): Writable[] {
  const objects = setOf();
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`no ${kind} ${name}`);
  change(found);
  return objects;
}

function indexOf(objects: readonly Writable[], options: IpamOptions = {}): ContextIndex {
  return indexContext(ipamObjectsOf(hostObjects(objects as never) as unknown as readonly KubeObjectData[], options));
}

function rowsOf(objects: readonly Writable[], options: IpamOptions = {}): IPAddressClaimRow[] {
  const index = indexOf(objects, options);
  const memo = new StatusMemo();

  return (index.objects.ipam?.claims.items ?? []).map((claim) => ipAddressClaimRowOf(index, claim, CAPTURE, memo));
}

function rowOf(name: string, objects: readonly Writable[] = setOf(), options: IpamOptions = {}): IPAddressClaimRow {
  const row = rowsOf(objects, options).find((each) => each.claim.metadata.name === name);

  if (row === undefined) throw new Error(`no claim ${name}`);
  return row;
}

function cellsOf(name: string, objects?: readonly Writable[], options?: IpamOptions): IPAddressClaimRowCells {
  return rowCells(rowOf(name, objects, options));
}

const permission = (resource: string, group: string) =>
  `Reading them takes get, list and watch on ${resource} of ${group}.`;

describe("the Cluster of a claim (P2, P5)", () => {
  it("is a link when the view read it, by the field or by the label, and sorts by its name, then that of the claim", () => {
    for (const name of ["waiting", "by-label"]) {
      expect(cellsOf(name).cluster).toEqual({
        text: NAMESPACE,
        link: true,
        tooltip: undefined,
        sort: [NAMESPACE, name],
      });
    }
  });

  it("is N/A for a claim that names none, whatever the read of the Clusters is, and sorts last", () => {
    for (const options of [{}, { pending: ["clusters"] }, { held: ["clusters"] }] as IpamOptions[]) {
      expect(cellsOf("no-cluster", setOf(), options).cluster).toEqual({
        text: "N/A",
        link: false,
        tooltip: "This claim names no Cluster",
        sort: ["\uffff", "no-cluster"],
      });
    }
  });

  it.each([
    [
      "is not there",
      "cluster-gone",
      {},
      `No Cluster named freelens-capi-gone in the namespace ${NAMESPACE}, which was read.`,
    ],
    ["still loads", "waiting", { pending: ["clusters"] }, "The Clusters of this namespace are still loading."],
    [
      "is held back",
      "waiting",
      { held: ["clusters"] },
      "The Clusters of this namespace could not be read, and are held back until a load of them ends well.",
    ],
    [
      "is of a namespace that the filter does not select",
      "waiting",
      { filter: ["other"] },
      `The Clusters of the namespace ${NAMESPACE} are not read: it is not selected in the namespace filter.`,
    ],
  ] as [string, string, IpamOptions, string][])("is text with why when it %s", (_what, name, options, tooltip) => {
    expect(cellsOf(name, setOf(), options).cluster).toMatchObject({ link: false, tooltip });
  });
});

describe("the Machine of a claim (P2, P5)", () => {
  const owner = `DevMachine ${MACHINE}`;

  it("is a link to the Machine that names the owner", () => {
    expect(cellsOf("fulfilled").machine).toEqual({
      text: MACHINE,
      pending: false,
      link: true,
      tooltip: [],
      sort: MACHINE,
    });
  });

  it("is N/A for a claim with no controller owner, whatever the read of the Machines is, and sorts last", () => {
    for (const options of [{}, { pending: ["machines"] }, { held: ["machines"] }] as IpamOptions[]) {
      expect(cellsOf("waiting", setOf(), options).machine).toEqual({
        text: "N/A",
        pending: false,
        link: false,
        tooltip: ["No controller owner"],
        sort: "\uffff",
      });
    }
  });

  it("is the kind and the name of an owner that no Machine names, as text", () => {
    const objects = changed("Machine", MACHINE, (machine) => {
      machine.spec.infrastructureRef.kind = "DevMachinePool";
    });

    expect(cellsOf("fulfilled", objects).machine).toEqual({
      text: owner,
      pending: false,
      link: false,
      tooltip: ["No Machine names the owner of this claim"],
      sort: owner,
    });
  });

  it.each([
    ["still load", { pending: ["machines"] }, true, []],
    ["are held back", { held: ["machines"] }, false, ["Not read.", permission("machines", "cluster.x-k8s.io")]],
    [
      "are not served",
      { notServed: ["machines"] },
      false,
      ["This cluster serves no Machine at cluster.x-k8s.io/v1beta2."],
    ],
    [
      "are of a namespace that the filter does not select",
      { filter: ["other"] },
      false,
      [`The Machines of the namespace ${NAMESPACE} are not read: it is not selected in the namespace filter.`],
    ],
  ] as [string, IpamOptions, boolean, string[]][])(
    "is the owner as text while the Machines %s",
    (_what, options, pending, tooltip) => {
      expect(cellsOf("fulfilled", setOf(), options).machine).toEqual({
        text: owner,
        pending,
        link: false,
        tooltip,
        sort: owner,
      });
    },
  );
});

describe("the pool of a claim (P2, P4)", () => {
  it("is a link to the details of the host when it is there, its group in the tooltip, and sorts by its kind, then its name", () => {
    const cell = cellsOf("fulfilled-v6").pool;

    expect(cell).toEqual({
      text: "PrefixPool unreported",
      pending: false,
      selfLink: `/apis/test/PrefixPool/${NAMESPACE}/unreported`,
      tooltip: [POOL_GROUP],
      sort: ["PrefixPool", "unreported"],
    });
  });

  it("is text when the host gives it no address of its details", () => {
    const objects = hostObjects(setOf() as never) as unknown as KubeObjectData[];
    const pool = objects.find((object) => object.kind === "PrefixPool") as Writable | undefined;

    if (pool === undefined) throw new Error("no PrefixPool");
    pool.metadata.selfLink = "";

    const index = indexContext(ipamObjectsOf(objects));
    const claim = index.ipam?.claims.find((each) => each.metadata.name === "fulfilled-v6");

    if (claim === undefined) throw new Error("no claim fulfilled-v6");
    expect(rowCells(ipAddressClaimRowOf(index, claim, CAPTURE, new StatusMemo())).pool.selfLink).toBeUndefined();
  });

  it("shows the spinner while its definition or its kind loads", () => {
    const definitions = { AddressPool: { state: "pending" } } as const;

    expect(cellsOf("waiting", setOf(), { definitions }).pool).toMatchObject({ pending: true, selfLink: undefined });
    expect(cellsOf("waiting", setOf(), { pending: ["addressPools"] }).pool).toMatchObject({
      pending: true,
      selfLink: undefined,
      tooltip: [POOL_GROUP],
    });
  });

  it.each([
    ["it is not there", "no-pool", {}, ["Pool gone not found"]],
    ["the cluster serves no such kind", "no-kind", {}, ["Not read. This cluster serves no such kind."]],
    [
      "its kind could not be read",
      "waiting",
      { held: ["addressPools"] },
      ["Not read. Its kind could not be read in this namespace.", "addressPools is forbidden"],
    ],
    [
      "the host has no API for it at its version",
      "waiting",
      { notServed: ["addressPools"] },
      ["Not read. Its definition gives no version of this kind that this cluster serves."],
    ],
    [
      "its definition was refused",
      "waiting",
      { definitions: { AddressPool: { state: "refused", failure: { refused: true, message: "forbidden" } } } },
      [
        "Not read. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.",
        "forbidden",
      ],
    ],
  ] as [string, string, IpamOptions, string[]][])("is text with why when %s", (_what, name, options, why) => {
    expect(cellsOf(name, setOf(), options).pool).toMatchObject({
      pending: false,
      selfLink: undefined,
      tooltip: [POOL_GROUP, ...why],
    });
  });

  it("is text for an empty group, which names no kind (fact 6), and for a kind of Cluster API", () => {
    const pools = (apiGroup: string, kind: string) =>
      cellsOf(
        "waiting",
        changed("IPAddressClaim", "waiting", (claim) => {
          claim.spec.poolRef = { apiGroup, kind, name: "ready" };
        }),
      ).pool;

    expect(pools("", "AddressPool")).toMatchObject({
      text: "AddressPool ready",
      pending: false,
      selfLink: undefined,
      tooltip: ["Its reference names no API group, and so no kind."],
    });
    expect(pools("bootstrap.cluster.x-k8s.io", "KubeadmConfig")).toMatchObject({
      pending: false,
      selfLink: undefined,
      tooltip: [
        "bootstrap.cluster.x-k8s.io",
        "It names a kind of Cluster API, which is no pool: this view does not read it.",
      ],
    });
  });

  it("is a link by its definition alone for a kind with no namespace, never one that is not found", () => {
    const definition = {
      name: `addresspools.${POOL_GROUP}`,
      group: POOL_GROUP,
      kind: "AddressPool",
      plural: "addresspools",
      labels: undefined,
      versions: [{ name: "v1", served: true, storage: true }],
      namespaced: false,
    };
    const cells = cellsOf("no-pool", setOf(), { definitions: { AddressPool: { state: "read", definition } } });

    expect(cells.pool).toMatchObject({
      text: "AddressPool gone",
      pending: false,
      selfLink: `/apis/${POOL_GROUP}/v1/addresspools/gone`,
      tooltip: [
        POOL_GROUP,
        "Its kind has no namespace: the link rests on its definition, and this view does not read the pool.",
      ],
    });
    expect(cells.status.none).toBe("No Ready condition on this claim");
  });
});

describe("the pool alone, that of a claim or of an address (P7)", () => {
  it("has the cell of the row for every claim of the set, whatever its read", () => {
    const rows = [...rowsOf(setOf()), ...rowsOf(setOf(), { held: ["addressPools"] })];

    expect(new Set(rows.map((row) => row.pool.read.state))).toEqual(new Set(["found", "unread"]));
    for (const row of rows) expect(poolCellOf(row.pool), row.claim.metadata.name).toEqual(rowCells(row).pool);
  });
});

describe("the address of a claim (P2, P8)", () => {
  it("is the address with its prefix, and sorts by its number", () => {
    expect(cellsOf("fulfilled").address).toEqual({
      text: "10.10.0.11/24",
      pending: false,
      tooltip: [],
      sort: "40a0a000b",
    });
    expect(cellsOf("fulfilled-v6").address.text).toBe("fd00:10:10::11/64");
  });

  it("sorts 10.0.0.9 before 10.0.0.10, IPv4 before IPv6, and a claim with none last", () => {
    const objects = setOf();

    for (const object of objects) {
      if (object.kind !== "IPAddress") continue;
      if (object.metadata.name === "fulfilled") object.spec.address = "10.0.0.10";
      if (object.metadata.name === "no-condition") object.spec.address = "10.0.0.9";
    }

    const cells = ["waiting", "fulfilled-v6", "fulfilled", "no-condition"].map(
      (name) => cellsOf(name, objects).address,
    );

    expect(cells.toSorted((one, other) => (one.sort < other.sort ? -1 : 1)).map((cell) => cell.text)).toEqual([
      "10.0.0.9/24",
      "10.0.0.10/24",
      "fd00:10:10::11/64",
      "N/A",
    ]);
  });

  it("is N/A for a claim with none yet, and for one that names an IPAddress that is not there", () => {
    const gone = changed("IPAddressClaim", "fulfilled", (claim) => {
      claim.status.addressRef.name = "gone";
    });

    expect(cellsOf("waiting").address).toEqual({
      text: "N/A",
      pending: false,
      tooltip: ["No address yet"],
      sort: "\uffff",
    });
    expect(cellsOf("fulfilled", gone).address).toMatchObject({ text: "N/A", tooltip: ["IPAddress gone not found"] });
  });

  it.each(["fulfilled", "waiting"])("never says that %s has no address while the IPAddresses are not read", (name) => {
    const tooltipOf = (options: IpamOptions) => {
      const { text, pending, tooltip } = cellsOf(name, setOf(), options).address;

      return [text, pending, tooltip];
    };

    expect(tooltipOf({ pending: ["addresses"] })).toEqual(["N/A", true, []]);
    expect(tooltipOf({ held: ["addresses"] })).toEqual([
      "N/A",
      false,
      ["Not read.", permission("ipaddresses", "ipam.cluster.x-k8s.io")],
    ]);
    expect(tooltipOf({ notServed: ["addresses"] })).toEqual([
      "N/A",
      false,
      ["This cluster serves no IPAddress at ipam.cluster.x-k8s.io/v1beta2."],
    ]);
  });

  it("writes the address alone with no prefix, a prefix of 0, and N/A with no address", () => {
    const written = (spec: object) =>
      addressTextOf({ kind: "IPAddress", metadata: {}, spec } as unknown as KubeObjectData);

    expect([written({ address: "::1" }), written({ address: "::", prefix: 0 }), written({ prefix: 24 })]).toEqual([
      "::1",
      "::/0",
      "N/A",
    ]);
  });
});

describe("the Status of a claim (P2)", () => {
  // The claim `waiting` as each case makes it: a Cluster that is not there, a `Ready` of its own, a pool.
  function statusOf(
    parts: { clusterName?: string; ready?: object; pool?: string; addressRef?: string; poolReady?: object | null },
    options: IpamOptions = {},
  ) {
    const objects = changed("IPAddressClaim", "waiting", (claim) => {
      if (parts.clusterName !== undefined) claim.spec.clusterName = parts.clusterName;
      if (parts.pool !== undefined) claim.spec.poolRef.name = parts.pool;
      claim.status = {
        ...(parts.ready === undefined ? {} : { conditions: [{ type: "Ready", ...parts.ready }] }),
        ...(parts.addressRef === undefined ? {} : { addressRef: { name: parts.addressRef } }),
      };
    });

    if (parts.poolReady !== undefined) {
      const pool = objects.find((object) => object.metadata.name === "not-ready");

      if (pool !== undefined) {
        pool.status = parts.poolReady === null ? undefined : { conditions: [{ type: "Ready", ...parts.poolReady }] };
      }
    }
    return cellsOf("waiting", objects, options).status;
  }

  const GONE = "Cluster gone not found: the provider does not serve this claim";
  const READY = { status: "False", reason: "PoolNotReady", message: "The pool is not ready" };
  const NONE = { text: "N/A", lines: [], reported: false, none: "No Ready condition on this claim", sort: "\uffff" };

  it("is, first, that the Cluster that it names is not there, over its `Ready` and its pool", () => {
    expect(statusOf({ clusterName: "gone", ready: READY, pool: "gone" })).toEqual({
      text: GONE,
      lines: [{ indentation: 0, text: GONE }],
      reported: true,
      none: undefined,
      sort: GONE,
    });
  });

  it("is, second, its `Ready`: the headline of the message, with the whole of it for the tooltip, or the reason, over its pool", () => {
    expect(statusOf({ ready: { ...READY, message: "* First\n* Second" }, pool: "gone" })).toEqual({
      text: "First",
      lines: [
        { indentation: 0, text: "* First" },
        { indentation: 0, text: "* Second" },
      ],
      reported: true,
      none: undefined,
      sort: "First",
    });
    expect(statusOf({ ready: { ...READY, message: "" }, pool: "not-ready" }).text).toBe("PoolNotReady");
  });

  it("is N/A for a `Ready` with no message and no reason, and sorts last", () => {
    expect(statusOf({ ready: { status: "True" } })).toMatchObject({ text: "N/A", reported: true, sort: "\uffff" });
  });

  it("is, third, that its pool is not there", () => {
    expect(statusOf({ pool: "gone" })).toMatchObject({ text: "Pool gone not found", sort: "Pool gone not found" });
  });

  it("is, fourth, that its pool is not ready, with the headline of its message, or its reason, and the whole message for the tooltip", () => {
    const text = "Pool not-ready not ready: The range of the pool has no prefix";

    expect(statusOf({ pool: "not-ready" })).toMatchObject({ text, lines: [{ indentation: 0, text }] });
    expect(statusOf({ pool: "not-ready", poolReady: { status: "False", reason: "NoPrefix", message: "" } }).text).toBe(
      "Pool not-ready not ready: NoPrefix",
    );
    expect(statusOf({ pool: "not-ready", poolReady: { status: "Unknown" } }).text).toBe(
      "Pool not-ready not ready: Ready Unknown",
    );
    expect(
      statusOf({ pool: "not-ready", poolReady: { status: "False", reason: "R", message: "* One\n* Two" } }).lines.map(
        (line) => line.text,
      ),
    ).toEqual(["Pool not-ready not ready: One", "* One", "* Two"]);
  });

  it("is N/A with why with none of them: a pool that is ready, or that writes no `Ready`", () => {
    expect(statusOf({})).toEqual(NONE);
    expect(statusOf({ pool: "not-ready", poolReady: null })).toEqual(NONE);
  });

  it("says why it waits only while it does: with an address, or while it is deleted, its `Ready` alone", () => {
    expect(statusOf({ clusterName: "gone", addressRef: "ip" })).toEqual(NONE);
    expect(statusOf({ clusterName: "gone", addressRef: "ip", ready: READY }).text).toBe("The pool is not ready");
    expect(statusOf({ pool: "gone", addressRef: "ip" })).toEqual(NONE);
    expect(statusOf({ pool: "not-ready", addressRef: "ip" })).toEqual(NONE);

    const deleting = changed("IPAddressClaim", "deleting", (claim) => {
      claim.spec.clusterName = "gone";
      claim.spec.poolRef.name = "gone";
    });

    expect(cellsOf("deleting", deleting).status).toEqual(NONE);
  });

  it.each([
    ["pending", { pending: ["clusters", "addressPools"] }],
    ["held back", { held: ["clusters", "addressPools"] }],
  ] as [string, IpamOptions][])("says that nothing is not found while the read of it is %s", (_what, options) => {
    expect(statusOf({ clusterName: "gone", pool: "gone" }, options)).toEqual(NONE);
  });
});

describe("the line that says why a claim waits, for the details (P7)", () => {
  it("is that of its Cluster or of its pool, and none where its own Ready says it, or nothing does", () => {
    const lineOf = (name: string, objects?: readonly Writable[]) => waitingLine(rowOf(name, objects))?.text;

    expect(lineOf("cluster-gone")).toBe("Cluster freelens-capi-gone not found: the provider does not serve this claim");
    expect(lineOf("no-pool")).toBe("Pool gone not found");
    expect(lineOf("pool-not-ready")).toBe("Pool not-ready not ready: The range of the pool has no prefix");
    expect(["exhausted", "waiting", "fulfilled", "deleting"].map((name) => lineOf(name))).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("is that of the pool of no claim whose own Ready is written, and of none that does not wait", () => {
    const ready = { conditions: [{ type: "Ready", status: "False", reason: "PoolNotReady", message: "" }] };
    const lineWith = (change: (claim: Writable) => void) =>
      waitingLine(rowOf("pool-not-ready", changed("IPAddressClaim", "pool-not-ready", change)));

    expect(
      lineWith((claim) => {
        claim.status = ready;
      }),
    ).toBeUndefined();
    expect(
      lineWith((claim) => {
        claim.status = { addressRef: { name: "blue" } };
      }),
    ).toBeUndefined();
  });
});

describe("the Activity column, the default sort (P2)", () => {
  function sorted(objects: readonly Writable[], options: IpamOptions = {}): string[] {
    const compare = (one: IPAddressClaimRow, other: IPAddressClaimRow) => {
      const [first, second] = [activitySort(one), activitySort(other)];
      const at = first.findIndex((value, index) => value !== second[index]);

      return at === -1 ? 0 : first[at] < second[at] ? -1 : 1;
    };

    return rowsOf(objects, options)
      .toSorted(compare)
      .map((row) => row.claim.metadata.name ?? "");
  }

  it("puts the claims that wait first, the oldest first, then the others by the order of their activities", () => {
    expect(sorted(setOf())).toEqual([
      "no-cluster",
      "exhausted",
      "by-label",
      "cluster-gone",
      "deprecated-ready",
      "pool-not-ready",
      "waiting",
      "no-pool",
      "no-kind",
      "deleting",
      "fulfilled",
      "fulfilled-v6",
      "no-condition",
    ]);
  });

  it("puts two claims of the same second by their Cluster, one with none last, then by their name", () => {
    const objects = setOf();

    for (const { kind, metadata } of objects) {
      if (kind === "IPAddressClaim") metadata.creationTimestamp = "2025-12-31T23:50:00Z";
    }
    expect(sorted(objects).slice(0, 9)).toEqual([
      "cluster-gone",
      "by-label",
      "deprecated-ready",
      "exhausted",
      "no-kind",
      "no-pool",
      "pool-not-ready",
      "waiting",
      "no-cluster",
    ]);
  });

  it("puts a row that shows the spinner after the others", () => {
    const definitions = { AddressPool: { state: "pending" } } as const;

    expect(sorted(setOf(), { definitions }).slice(0, 2)).toEqual(["no-kind", "fulfilled-v6"]);
  });
});

describe("the search (P3)", () => {
  it("matches the Cluster, the Machine, the pool, the address, its gateway, the name of the IPAddress and the words of the state", () => {
    const objects = setOf();

    for (const object of objects) {
      if (object.kind === "IPAddress" && object.metadata.name === "fulfilled") object.metadata.name = "ip-1";
      if (object.kind === "IPAddressClaim" && object.metadata.name === "fulfilled") {
        object.status.addressRef.name = "ip-1";
      }
    }
    expect(cellsOf("fulfilled", objects).search).toEqual([
      NAMESPACE,
      MACHINE,
      "AddressPool ready",
      "10.10.0.11/24",
      "10.10.0.1",
      "ip-1",
      "Healthy",
      "Idle",
      "Ready",
    ]);
  });

  it("matches the owner shown in the place of a Machine, and the state of an activity with the Status", () => {
    expect(cellsOf("fulfilled", setOf(), { held: ["machines"] }).search).toContain(`DevMachine ${MACHINE}`);
    expect(cellsOf("exhausted").search).toEqual([
      NAMESPACE,
      "AddressPool ready",
      "Unhealthy",
      "Provisioning",
      "Blocked",
      "No free address in AddressPool ready",
    ]);
  });

  it("matches the name of an IPAddress that is not read, no N/A, and no word of a state that still loads", () => {
    expect(cellsOf("fulfilled-v6", setOf(), { held: ["addresses"] }).search).toContain("fulfilled-v6");
    expect(cellsOf("no-cluster").search).toEqual(["AddressPool ready", "Unknown", "Provisioning"]);
    expect(cellsOf("waiting", setOf(), { pending: ["clusters"] }).search).toEqual([NAMESPACE, "AddressPool ready"]);
  });

  it("matches stale, for a claim whose Cluster is paused", () => {
    const paused = changed("Cluster", NAMESPACE, (cluster) => {
      cluster.spec.paused = true;
    });

    expect(cellsOf("by-label", paused).search).toEqual(expect.arrayContaining(["stale", "Paused"]));
    expect(cellsOf("no-cluster", paused).search).not.toContain("stale");
  });
});

describe("the entries of the notice of the addresses with no claim (P9)", () => {
  const entries = (
    filter: DetailsAddress = CLOSED,
    search = "",
    options: IpamOptions = {},
    objects: readonly Writable[] = setOf(),
  ) => unclaimedEntriesOf(indexOf(objects, options), filter, search);
  const texts = (...given: Parameters<typeof entries>) => entries(...given).map((entry) => entry.text);

  // The set with that many addresses of a claim that is not there, and no other with no claim.
  function orphans(count: number): Writable[] {
    const objects = setOf();
    const orphan = objects.find((object) => object.kind === "IPAddress" && object.metadata.name === "orphan");
    const others = objects.filter((object) => !["orphan", "other"].includes(object.metadata.name));

    return [
      ...others,
      ...Array.from({ length: count }, (_, index) => {
        const copy = structuredClone(orphan) as Writable;

        copy.metadata.name = `orphan-${index}`;
        copy.spec.address = `10.10.1.${count - index}`;
        return copy;
      }),
    ];
  }

  it("are the address with its prefix and why, by the namespace and the name", () => {
    expect(entries()).toEqual([
      { key: `${NAMESPACE}/orphan`, text: "10.10.0.13/24", why: "claim released not found" },
      { key: `${NAMESPACE}/other`, text: "10.10.0.14/24", why: "claim fulfilled has another address" },
    ]);
  });

  it.each([0, 1, 5, 6])("are %i, in the order of the addresses", (count) => {
    expect(texts(CLOSED, "", {}, orphans(count))).toEqual(
      Array.from({ length: count }, (_, index) => `10.10.1.${index + 1}/24`),
    );
  });

  it("are, with a Cluster, those whose claim is there and names it, and none for a value that names no Cluster", () => {
    expect(texts(OF_CLUSTER)).toEqual(["10.10.0.14/24"]);
    expect(texts({ state: "cluster", namespace: NAMESPACE, name: "another" })).toEqual([]);
    expect(texts({ state: "invalid", value: "x" })).toEqual([]);
  });

  it.each([
    ["the address", "10.0.13", 1],
    ["the prefix", "13/24", 1],
    ["the name, in any case", "ORPHAN", 1],
    ["the kind and the name of the pool", "addresspool ready", 2],
    ["the claim", "released", 1],
    ["the namespace", NAMESPACE, 2],
    ["the namespace with its dashes left out", "capiipaddresses", 2],
    ["another word", "fd00", 0],
  ])("follow the search of the list over %s", (_what, search, count) => {
    expect(entries(CLOSED, search)).toHaveLength(count);
  });

  it("follow the search of the list over the gateway, which no other word of the address holds", () => {
    const objects = changed("IPAddress", "orphan", (address) => {
      address.spec.gateway = "192.0.2.1";
    });

    expect(entries(CLOSED, "192.0.2", {}, objects).map((entry) => entry.key)).toEqual([`${NAMESPACE}/orphan`]);
  });

  it("say of a claim whose IPAddress is not there what its row says, never that it has another", () => {
    const objects = setOf().filter((object) => object.kind !== "IPAddress" || object.metadata.name !== "fulfilled");

    expect(cellsOf("fulfilled", objects).address.tooltip).toEqual(["IPAddress fulfilled not found"]);
    expect(entries(CLOSED, "", {}, objects).map((entry) => entry.why)).toEqual([
      "claim released not found",
      "claim fulfilled names IPAddress fulfilled, not found",
    ]);
  });

  it.each([
    ["the claims load", { pending: ["claims"] }],
    ["the claims were refused", { held: ["claims"] }],
    ["the IPAddresses load", { pending: ["addresses"] }],
    ["the IPAddresses were refused", { held: ["addresses"] }],
    ["the filter does not select the namespace", { filter: ["other"] }],
  ] as [string, IpamOptions][])("are none of a namespace where %s", (_what, options) => {
    expect(entries(CLOSED, "", options)).toEqual([]);
  });

  it("are none for a view that gives no IPAddresses", () => {
    const { ipam: _, ...objects } = ipamObjectsOf([]);

    expect(unclaimedEntriesOf(indexContext(objects), CLOSED, "")).toEqual([]);
  });
});

// What each claim of each fixture set shows: its Cluster, its Machine, its pool, whether the pool is a link, its address,
// its activities, its Condition and its Status.
type Expected = readonly [string, string, string, boolean, string, string, string, string];

const NO_READY = "N/A: No Ready condition on this claim";
const EXPECTED: Readonly<Record<string, Readonly<Record<string, Expected>>>> = {
  "ip-addresses": {
    "by-label": [NAMESPACE, "N/A", "AddressPool ready", true, "N/A", "Provisioning", "Unknown", NO_READY],
    "cluster-gone": [
      "freelens-capi-gone",
      "N/A",
      "AddressPool ready",
      true,
      "N/A",
      "Provisioning",
      "Unknown",
      "Cluster freelens-capi-gone not found: the provider does not serve this claim",
    ],
    deleting: [NAMESPACE, "N/A", "AddressPool ready", true, "N/A", "Deleting", "N/A", NO_READY],
    "deprecated-ready": [NAMESPACE, "N/A", "AddressPool ready", true, "N/A", "Provisioning", "Unknown", NO_READY],
    exhausted: [
      NAMESPACE,
      "N/A",
      "AddressPool ready",
      true,
      "N/A",
      "Provisioning Blocked",
      "Unhealthy",
      "No free address in AddressPool ready",
    ],
    fulfilled: [NAMESPACE, MACHINE, "AddressPool ready", true, "10.10.0.11/24", "Idle", "Healthy", "Ready"],
    "fulfilled-v6": [
      NAMESPACE,
      MACHINE,
      "PrefixPool unreported",
      true,
      "fd00:10:10::11/64",
      "Idle",
      "Healthy",
      "Ready",
    ],
    "no-cluster": ["N/A", "N/A", "AddressPool ready", true, "N/A", "Provisioning", "Unknown", NO_READY],
    "no-condition": [NAMESPACE, "N/A", "AddressPool ready", true, "10.10.0.12/24", "Idle", "Healthy", NO_READY],
    "no-kind": [NAMESPACE, "N/A", "RetiredPool retired", false, "N/A", "Provisioning", "Unknown", NO_READY],
    "no-pool": [NAMESPACE, "N/A", "AddressPool gone", false, "N/A", "Provisioning", "Unknown", "Pool gone not found"],
    "pool-not-ready": [
      NAMESPACE,
      "N/A",
      "AddressPool not-ready",
      true,
      "N/A",
      "Provisioning",
      "Unknown",
      "Pool not-ready not ready: The range of the pool has no prefix",
    ],
    waiting: [NAMESPACE, "N/A", "AddressPool ready", true, "N/A", "Provisioning", "Unknown", NO_READY],
  },
  "no-status": {
    "freelens-capi-no-status": [
      "freelens-capi-no-status",
      "N/A",
      "AddressPool freelens-capi-no-status",
      false,
      "N/A",
      "Provisioning",
      "Unknown",
      "Pool freelens-capi-no-status not found",
    ],
  },
};

describe("the claims of the fixtures", () => {
  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "IPAddressClaim").length > 0))(
    "show in %s what this table says of each",
    (state) => {
      const shown = Object.fromEntries(
        rowsOf(setOf(state)).map((row): [string, Expected] => {
          const { cluster, machine, pool, address, activity, condition, status, pending } = rowCells(row);

          expect(pending).toBe(false);
          return [
            row.claim.metadata.name ?? "",
            [
              cluster.text,
              machine.text,
              pool.text,
              pool.selfLink !== undefined,
              address.text,
              activity.marks.map((mark) => [mark.word, mark.state].filter(Boolean).join(" ")).join(", "),
              condition.mark?.word ?? "N/A",
              status.none === undefined ? status.text : `${status.text}: ${status.none}`,
            ],
          ];
        }),
      );

      expect(shown).toEqual(EXPECTED[state]);
    },
  );

  it("are of the sets of the table, so that a set with a claim and no row fails", () => {
    expect(STATES.filter((state) => ofKind(fixtureSet(state), "IPAddressClaim").length > 0)).toEqual(
      Object.keys(EXPECTED),
    );
  });
});

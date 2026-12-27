import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { at } from "../../../test/status-objects";
import {
  hostObjects,
  ipamObjectsOf,
  OWNER_DEFINITIONS,
  POOL_DEFINITIONS,
  POOL_GROUP,
} from "../../../test/view-sources";
import { indexContext, ipAddressClaimRowOf, ipAddressRowOf, StatusMemo } from "./context";
import { addressSectionOf, ipAddressClaimDetailsOf, ipAddressDetailsOf, poolSectionOfNode } from "./ip-address-details";
import { definitionOf, resolvePool } from "./references";

import type { IpamOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { IPAddressClaimDetails, IPAddressDetails } from "./ip-address-details";
import type { DefinitionData, DefinitionRead, ResolvedPool } from "./references";

// The cases of SPEC-0015, "Tests", for the details of a claim and of an address (P7): each section from the set
// `ip-addresses` of P15, as its case changes it, with what it says of a kind that was not read, and the pool of a node of
// the tree by its definition alone.

const NAMESPACE = "freelens-capi-ip-addresses";
const MACHINE = "freelens-capi-ip-addresses-control-plane-q7m4t";
const IPAM = "ipam.cluster.x-k8s.io";
const REFUSED = { refused: true, message: "forbidden" } as const;

type Writable = { kind: string; metadata: any; spec?: any; status?: any };
type Change = (objects: Writable[]) => void;

function named(objects: readonly Writable[], kind: string, name: string): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`no ${kind} ${name}`);
  return found;
}

function indexOf(change: Change, options: IpamOptions) {
  const objects = structuredClone(fixtureSet("ip-addresses")) as unknown as Writable[];

  change(objects);

  const given = hostObjects(objects as never) as unknown as KubeObjectData[];

  return { index: indexContext(ipamObjectsOf(given, options)), given: given as unknown as Writable[] };
}

function claimDetails(name: string, change: Change = () => {}, options: IpamOptions = {}): IPAddressClaimDetails {
  const { index, given } = indexOf(change, options);
  const claim = named(given, "IPAddressClaim", name) as never;

  return ipAddressClaimDetailsOf(index, ipAddressClaimRowOf(index, claim, CAPTURE, new StatusMemo()));
}

function addressDetails(name: string, change: Change = () => {}, options: IpamOptions = {}): IPAddressDetails {
  const { index, given } = indexOf(change, options);
  const address = named(given, "IPAddress", name) as unknown as KubeObjectData;

  return ipAddressDetailsOf(index, ipAddressRowOf(index, address, CAPTURE, new StatusMemo()));
}

const permission = (resource: string, group: string) => `get, list and watch on ${resource} of ${group}`;

function definitionRead(object: KubeObjectData): DefinitionRead {
  return { state: "read", definition: definitionOf(object) as DefinitionData };
}

// The definition of a kind of the set, with no namespace.
function clusterScoped(object: KubeObjectData): DefinitionRead {
  return definitionRead({ ...object, spec: { ...(object.spec as object), scope: "Cluster" } } as KubeObjectData);
}

describe("the details of a claim (SPEC-0015, P7)", () => {
  it("are its own object, its Status and its conditions, none for a claim that has none", () => {
    const details = claimDetails("exhausted");

    expect(details.claim.metadata.name).toBe("exhausted");
    expect(details.status.summary).toMatchObject({ type: "Ready", reason: "PoolExhausted" });
    expect(details.conditions?.map(({ condition }) => [condition.type, condition.weight])).toEqual([
      ["Ready", "Issue"],
    ]);
    expect(claimDetails("waiting").conditions).toBeUndefined();
  });

  // Every claim of the set: a claim that it gains has no row here, and fails.
  it("say of each state of the fixtures its health, what this rests on, its activity, its address and its conditions", () => {
    const names = (fixtureSet("ip-addresses") as unknown as Writable[])
      .filter(({ kind }) => kind === "IPAddressClaim")
      .map(({ metadata }) => metadata.name as string);
    const waits = "Waiting for an address";
    const none = "No address yet";
    const shown = Object.fromEntries(
      names.map((name) => {
        const { status, address, conditions } = claimDetails(name);

        return [
          name,
          [
            status.health.mark?.word ?? status.health.none,
            status.restsOn.text,
            status.activities.map(({ name: activity, remark }) => remark ?? activity).join(),
            address.text,
            (conditions ?? []).map(({ condition }) => condition.type).join(),
          ],
        ];
      }),
    );

    expect(shown).toEqual({
      "by-label": ["Unknown", none, waits, none, ""],
      "cluster-gone": ["Unknown", none, waits, none, ""],
      deleting: ["deleting", "N/A", "Deleting", none, ""],
      // Its Ready of v1beta1 is not one that the details show.
      "deprecated-ready": ["Unknown", none, waits, none, ""],
      exhausted: ["Unhealthy", "Ready: False", waits, none, "Ready"],
      fulfilled: ["Healthy", "Ready: True", "", "10.10.0.11/24", "Ready"],
      "fulfilled-v6": ["Healthy", "Ready: True", "", "fd00:10:10::11/64", "Ready"],
      "no-cluster": ["Unknown", none, waits, none, ""],
      "no-condition": ["Healthy", "IPAddress no-condition", "", "10.10.0.12/24", ""],
      "no-kind": ["Unknown", none, waits, none, ""],
      "no-pool": ["Unknown", none, waits, none, ""],
      "pool-not-ready": ["Unknown", none, waits, none, ""],
      waiting: ["Unknown", none, waits, none, ""],
    });
  });

  it("show nothing of a Ready of v1beta1", () => {
    const { status, conditions } = claimDetails("deprecated-ready");

    expect([status.summary, conditions]).toEqual([undefined, undefined]);
  });

  describe("the section Place (P5)", () => {
    it("has the Cluster of its field, and that of its label under the name that the label gives", () => {
      for (const name of ["fulfilled", "by-label"]) {
        const { cluster, clusterCell } = claimDetails(name).place;

        expect(cluster, name).toMatchObject({
          namespace: NAMESPACE,
          name: NAMESPACE,
          messages: [],
          permission: undefined,
        });
        expect(cluster?.read, name).toMatchObject({ object: { kind: "Cluster" } });
        expect(clusterCell, name).toMatchObject({ text: NAMESPACE, link: true });
      }
    });

    it("has no Cluster for a claim that names none, and says so, and one that is not there as text", () => {
      expect(claimDetails("no-cluster").place).toMatchObject({
        cluster: undefined,
        clusterCell: { text: "N/A", tooltip: "This claim names no Cluster" },
      });
      expect(claimDetails("cluster-gone").place).toMatchObject({
        cluster: { name: "freelens-capi-gone", read: "not-found" },
        clusterCell: { text: "freelens-capi-gone", link: false },
      });
    });

    it("says what the cluster answered to a read of the Clusters and of the Machines that was refused", () => {
      const { cluster, machineRefused } = claimDetails("fulfilled", undefined, {
        held: ["clusters", "machines"],
      }).place;

      expect(cluster).toMatchObject({
        read: "held",
        messages: ["clusters is forbidden"],
        permission: permission("clusters", "cluster.x-k8s.io"),
      });
      expect(machineRefused).toEqual({
        messages: ["machines is forbidden"],
        permission: permission("machines", "cluster.x-k8s.io"),
      });
      expect(claimDetails("fulfilled").place.machineRefused).toBeUndefined();
    });

    it("has the Machine that names the owner, and the owner beside it, a link by its definition alone", () => {
      const { machineCell, owner } = claimDetails("fulfilled").place;

      expect(machineCell).toMatchObject({ text: MACHINE, link: true });
      expect(owner).toEqual({
        text: `DevMachine ${MACHINE}`,
        pending: false,
        selfLink: `/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/${NAMESPACE}/devmachines/${MACHINE}`,
        tooltip: [
          "infrastructure.cluster.x-k8s.io",
          "The link rests on the definition of its kind: this view does not read the owner.",
        ],
      });
    });

    it("has the owner also when no Machine names it, and none for a claim with no controller owner", () => {
      const details = claimDetails("fulfilled", (objects) => {
        named(objects, "IPAddressClaim", "fulfilled").metadata.ownerReferences[0].name = "another";
      });

      expect(details.place.machineCell).toMatchObject({
        text: "DevMachine another",
        link: false,
        tooltip: ["No Machine names the owner of this claim"],
      });
      expect(details.place.owner?.selfLink).toMatch(/\/devmachines\/another$/);
      expect(claimDetails("waiting").place.owner).toBeUndefined();
    });

    it("has an owner of a kind with no namespace under no namespace", () => {
      const owners = { DevMachine: clusterScoped(OWNER_DEFINITIONS.DevMachine) };

      expect(claimDetails("fulfilled", undefined, { owners }).place.owner?.selfLink).toBe(
        `/apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachines/${MACHINE}`,
      );
    });

    it("has the owner as text with why while its definition loads, was not read, or for a kind of Cluster API", () => {
      const ownerWith = (DevMachine: DefinitionRead) =>
        claimDetails("fulfilled", undefined, { owners: { DevMachine } }).place.owner;
      const why = "Its definition could not be read, so there is no link to it.";

      expect(ownerWith({ state: "pending" })).toMatchObject({ pending: true, selfLink: undefined });
      for (const read of [{ state: "refused", failure: REFUSED }, { state: "not-served" }] as const) {
        expect(ownerWith(read), read.state).toMatchObject({
          pending: false,
          selfLink: undefined,
          tooltip: ["infrastructure.cluster.x-k8s.io", why],
        });
      }
      expect(
        claimDetails("fulfilled", (objects) => {
          const [owner] = named(objects, "IPAddressClaim", "fulfilled").metadata.ownerReferences;

          Object.assign(owner, { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Machine" });
        }).place.owner,
      ).toEqual({
        text: `Machine ${MACHINE}`,
        pending: false,
        selfLink: undefined,
        tooltip: ["cluster.x-k8s.io", "It is of a kind of Cluster API, whose details this link does not open."],
      });
    });

    it("has an owner of the core group as text with why, and never says that its definition was not read", () => {
      expect(
        claimDetails("fulfilled", (objects) => {
          const [owner] = named(objects, "IPAddressClaim", "fulfilled").metadata.ownerReferences;

          Object.assign(owner, { apiVersion: "v1", kind: "ConfigMap" });
        }).place.owner,
      ).toEqual({
        text: `ConfigMap ${MACHINE}`,
        pending: false,
        selfLink: undefined,
        tooltip: ["It is of a core kind of Kubernetes, to which this view gives no link."],
      });
    });
  });

  describe("the section Pool (P4)", () => {
    it("has the link of a pool that is there, its health by the rule of its role and its Ready", () => {
      const { pool } = claimDetails("waiting");

      expect(pool).toMatchObject({ kind: "AddressPool", name: "ready", group: POOL_GROUP, unread: undefined });
      expect(pool.cell).toMatchObject({ text: "AddressPool ready", pending: false });
      expect(pool.cell.selfLink).toBeDefined();
      expect(pool.read?.status.health.health).toBe("Healthy");
      expect(pool.read?.ready?.condition).toMatchObject({ type: "Ready", status: "True" });
    });

    it("has the message of the Ready of a pool that is not ready, and no Ready for one that writes none", () => {
      const notReady = claimDetails("pool-not-ready").pool.read;

      expect(notReady?.status.health.health).toBe("Unhealthy");
      expect(notReady?.ready?.condition.status).toBe("False");
      expect(notReady?.ready?.lines.map((line) => line.text)).toEqual(["The range of the pool has no prefix"]);
      expect(claimDetails("fulfilled-v6").pool.read).toMatchObject({
        ready: undefined,
        status: { health: { health: "Unknown" } },
      });
    });

    it.each<[string, string, IpamOptions, readonly string[], readonly string[], string | undefined]>([
      ["that is not there", "no-pool", {}, ["Pool gone not found"], [], undefined],
      ["of a kind with no definition", "no-kind", {}, ["Not read. This cluster serves no such kind."], [], undefined],
      [
        "whose kind was refused, with the permission",
        "waiting",
        { held: ["addressPools"] },
        ["Not read. Its kind could not be read in this namespace."],
        ["addressPools is forbidden"],
        permission("addresspools", POOL_GROUP),
      ],
      [
        "whose definition was refused, which says its own permission",
        "waiting",
        { definitions: { AddressPool: { state: "refused", failure: REFUSED } } },
        [
          "Not read. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.",
        ],
        ["forbidden"],
        undefined,
      ],
    ])("says why of a pool %s, each answer of the cluster once", (_, name, options, words, messages, takes) => {
      const { pool } = claimDetails(name, undefined, options);

      expect(pool.read).toBeUndefined();
      expect(pool.cell.selfLink).toBeUndefined();
      expect(pool.unread).toEqual({ words, messages, permission: takes });
    });

    it("says why of a pool with an empty group and of one of a kind of Cluster API", () => {
      const wordsWith = (poolRef: object) =>
        claimDetails("waiting", (objects) => {
          Object.assign(named(objects, "IPAddressClaim", "waiting").spec.poolRef, poolRef);
        }).pool.unread?.words;

      expect(wordsWith({ apiGroup: "" })).toEqual(["Its reference names no API group, and so no kind."]);
      expect(wordsWith({ apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig" })).toEqual([
        "It names a kind of Cluster API, which is no pool: this view does not read it.",
      ]);
    });

    it("has neither a health nor why for a pool that loads and for one of a kind with no namespace, a link by its definition", () => {
      const pending = claimDetails("waiting", undefined, { pending: ["addressPools"] }).pool;
      const global = claimDetails("waiting", undefined, {
        definitions: { AddressPool: clusterScoped(POOL_DEFINITIONS.AddressPool) },
      }).pool;

      expect(pending).toMatchObject({ read: undefined, unread: undefined, cell: { pending: true } });
      expect(global).toMatchObject({
        read: undefined,
        unread: undefined,
        cell: {
          pending: false,
          selfLink: `/apis/${POOL_GROUP}/v1alpha1/addresspools/ready`,
          tooltip: [
            POOL_GROUP,
            "Its kind has no namespace: the link rests on its definition, and this view does not read the pool.",
          ],
        },
      });
    });
  });

  describe("the section Address (P8)", () => {
    it("has the IPAddress of the claim, its address with the prefix and its gateway", () => {
      expect(claimDetails("fulfilled").address).toEqual({
        state: "found",
        name: "fulfilled",
        text: "10.10.0.11/24",
        gateway: "10.10.0.1",
        family: "IPv4",
        refused: undefined,
      });
      expect(claimDetails("fulfilled-v6").address).toMatchObject({
        text: "fd00:10:10::11/64",
        gateway: undefined,
        family: "IPv6",
      });
    });

    it("is none for a claim with no address yet, and for one whose IPAddress is not there", () => {
      const none = { state: "none", name: undefined, gateway: undefined, family: undefined, refused: undefined };

      expect(claimDetails("waiting").address).toEqual({ ...none, text: "No address yet" });
      expect(
        claimDetails("fulfilled", (objects) => {
          named(objects, "IPAddressClaim", "fulfilled").status.addressRef.name = "missing";
        }).address,
      ).toEqual({ ...none, text: "IPAddress missing not found" });
    });

    it("says what the cluster answered when the IPAddresses were refused, also for a claim that names none", () => {
      for (const name of ["fulfilled", "waiting"]) {
        expect(claimDetails(name, undefined, { held: ["addresses"] }).address, name).toMatchObject({
          state: "unread",
          name: undefined,
          text: "Not read.",
          refused: { messages: ["addresses is forbidden"], permission: permission("ipaddresses", IPAM) },
        });
      }
    });

    it("says that a kind is not selected, or not served, with no permission, and waits for one that loads", () => {
      const addressWith = (options: IpamOptions) => claimDetails("fulfilled", undefined, options).address;

      expect(addressWith({ filter: [] })).toMatchObject({
        state: "unread",
        text: `The IPAddresses of the namespace ${NAMESPACE} are not read: it is not selected in the namespace filter.`,
        refused: undefined,
      });
      expect(addressWith({ notServed: ["addresses"] })).toMatchObject({
        state: "unread",
        text: "This cluster serves no IPAddress at ipam.cluster.x-k8s.io/v1beta2.",
        refused: undefined,
      });
      expect(addressWith({ pending: ["addresses"] })).toMatchObject({ state: "pending", text: "", name: undefined });
    });
  });
});

describe("the details of an address (SPEC-0015, P7)", () => {
  it("are its own object and its address, and a Status only while it is deleting", () => {
    const details = addressDetails("fulfilled");
    const deleting = addressDetails("fulfilled", (objects) => {
      named(objects, "IPAddress", "fulfilled").metadata.deletionTimestamp = at(-30);
    });

    expect(details.address.metadata.name).toBe("fulfilled");
    expect(details.section).toEqual(addressSectionOf(details.address));
    expect(details.section.text).toBe("10.10.0.11/24");
    expect(details.status).toBeUndefined();
    expect(deleting.status?.activities).toMatchObject([{ name: "Deleting", since: { text: at(-30) } }]);
  });

  it("has its claim, a link by its address, and through it its Cluster, its Machine and its owner", () => {
    const { claim, ofClaim, remark } = addressDetails("fulfilled").place;

    expect(claim).toEqual({
      name: "fulfilled",
      address: `${NAMESPACE}/fulfilled`,
      why: undefined,
      pending: false,
      refused: undefined,
    });
    expect(ofClaim).toMatchObject({
      cluster: { namespace: NAMESPACE, name: NAMESPACE, read: { object: { kind: "Cluster" } } },
      clusterCell: { text: NAMESPACE, link: true },
      machineCell: { text: MACHINE, link: true },
      owner: { text: `DevMachine ${MACHINE}` },
    });
    expect(remark).toBeUndefined();
  });

  it("says that its claim is not found, with no Place of it and no remark that says it again", () => {
    expect(addressDetails("orphan").place).toMatchObject({
      claim: {
        name: "released",
        address: undefined,
        why: "Claim released not found",
        pending: false,
        refused: undefined,
      },
      ofClaim: undefined,
      poolOfClaim: undefined,
      remark: undefined,
    });
  });

  // Its schema requires the name, so this is an object stored before a definition that required it.
  it("says N/A in the place of the name of the claim that it does not name, as the notice does", () => {
    const { claim, ofClaim } = addressDetails("fulfilled", (objects) => {
      named(objects, "IPAddress", "fulfilled").spec.claimRef = undefined;
    }).place;

    expect([claim.why, claim.address, ofClaim]).toEqual(["Claim N/A not found", undefined, undefined]);
  });

  it("never says not found of a claim that was not read: its permission after a refusal, the filter, or the spinner", () => {
    const claimWith = (options: IpamOptions) => addressDetails("fulfilled", undefined, options).place.claim;

    expect(claimWith({ held: ["claims"] })).toMatchObject({
      address: undefined,
      why: "Not read.",
      pending: false,
      refused: { messages: ["claims is forbidden"], permission: permission("ipaddressclaims", IPAM) },
    });
    expect(claimWith({ filter: [] }).why).toBe(
      `The IPAddressClaims of the namespace ${NAMESPACE} are not read: it is not selected in the namespace filter.`,
    );
    expect(claimWith({ pending: ["claims"] })).toMatchObject({ why: undefined, pending: true, refused: undefined });
  });

  it("says why it is the address of no claim when its claim is there, and only once the addresses tell it", () => {
    expect(addressDetails("other").place.remark).toBe(
      "It is the address of no claim: claim fulfilled has another address.",
    );
    expect(
      addressDetails("no-condition", (objects) => {
        named(objects, "IPAddressClaim", "no-condition").status = undefined;
        named(objects, "IPAddress", "no-condition").metadata.ownerReferences = [];
      }).place.remark,
    ).toBe("It is the address of no claim: claim no-condition does not own it.");
    expect(addressDetails("other", undefined, { pending: ["addresses"] }).place.remark).toBeUndefined();
  });

  it("has its own pool, and that of its claim only when the two differ", () => {
    const same = addressDetails("fulfilled").place;
    const changedPool = (poolRef: object) =>
      addressDetails("fulfilled", (objects) => {
        Object.assign(named(objects, "IPAddress", "fulfilled").spec.poolRef, poolRef);
      }).place;

    expect(same.pool).toMatchObject({
      kind: "AddressPool",
      name: "ready",
      read: { ready: { condition: { status: "True" } } },
    });
    expect(same.poolOfClaim).toBeUndefined();
    for (const poolRef of [{ name: "not-ready" }, { kind: "PrefixPool" }, { apiGroup: "" }]) {
      expect(changedPool(poolRef).pool, JSON.stringify(poolRef)).toMatchObject(
        "apiGroup" in poolRef ? { group: "" } : poolRef,
      );
      expect(changedPool(poolRef).poolOfClaim, JSON.stringify(poolRef)).toMatchObject({
        kind: "AddressPool",
        name: "ready",
        group: POOL_GROUP,
      });
    }
  });
});

describe("the address of an IPAddress (SPEC-0015, P7)", () => {
  const addressWith = (spec: object) =>
    addressSectionOf({ kind: "IPAddress", metadata: { name: "blue" }, spec } as KubeObjectData);

  it("has no gateway when none is written, or an empty one", () => {
    expect(addressWith({ address: "10.0.0.1", prefix: 24 }).gateway).toBeUndefined();
    expect(addressWith({ address: "10.0.0.1", prefix: 24, gateway: "" }).gateway).toBeUndefined();
    expect(addressWith({ address: "10.0.0.1", prefix: 24, gateway: "10.0.0.2" }).gateway).toBe("10.0.0.2");
  });

  it("is IPv6 when it holds a colon, else IPv4, and of no family with no address", () => {
    expect(addressWith({ address: "::1", prefix: 128 })).toMatchObject({ family: "IPv6", text: "::1/128" });
    expect(addressWith({ address: "10.0.0.1", prefix: 24 })).toMatchObject({ family: "IPv4" });
    expect(addressWith({})).toMatchObject({ state: "found", family: undefined, text: "N/A" });
  });
});

describe("the pool of a node of the tree, by its definition alone (SPEC-0015, P7)", () => {
  const reference = { apiGroup: POOL_GROUP, kind: "AddressPool", name: "blue" };
  const objectWith = (poolRef: object) =>
    ({
      kind: "IPAddressClaim",
      metadata: { name: "blue", namespace: "a-namespace" },
      spec: { poolRef },
    }) as KubeObjectData;
  const sectionWith = (resolution: ResolvedPool | undefined, poolRef: object = reference) =>
    poolSectionOfNode(objectWith(poolRef), resolution);
  const resolvedBy = (read: DefinitionRead) => resolvePool(reference, read);

  it("is a link, in its namespace or in none, that says that the tree does not read the pool, with no health", () => {
    const tooltip = [POOL_GROUP, "The link rests on the definition of its kind: the tree does not read the pool."];

    expect(sectionWith(resolvedBy(definitionRead(POOL_DEFINITIONS.AddressPool)))).toEqual({
      kind: "AddressPool",
      name: "blue",
      group: POOL_GROUP,
      cell: {
        text: "AddressPool blue",
        pending: false,
        selfLink: `/apis/${POOL_GROUP}/v1alpha1/namespaces/a-namespace/addresspools/blue`,
        tooltip,
        sort: ["AddressPool", "blue"],
      },
      read: undefined,
      unread: undefined,
    });
    expect(sectionWith(resolvedBy(clusterScoped(POOL_DEFINITIONS.AddressPool))).cell).toMatchObject({
      selfLink: `/apis/${POOL_GROUP}/v1alpha1/addresspools/blue`,
      tooltip,
    });
  });

  it("is text with why with no definition, for an empty group and for a kind of Cluster API, and waits for one that loads", () => {
    expect(sectionWith(resolvedBy({ state: "not-served" })).cell).toMatchObject({
      pending: false,
      selfLink: undefined,
      tooltip: [POOL_GROUP, "Not read. This cluster serves no such kind."],
    });
    expect(sectionWith(resolvedBy({ state: "refused", failure: REFUSED })).cell.tooltip.at(-1)).toBe("forbidden");
    expect(sectionWith(undefined, { ...reference, apiGroup: "" }).cell).toMatchObject({
      pending: false,
      tooltip: ["Its reference names no API group, and so no kind."],
    });
    expect(
      sectionWith(undefined, { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig", name: "blue" }).cell,
    ).toMatchObject({ pending: false, selfLink: undefined });
    for (const resolution of [undefined, resolvedBy({ state: "pending" })]) {
      expect(sectionWith(resolution).cell).toMatchObject({ pending: true, selfLink: undefined });
    }
  });
});

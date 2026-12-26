import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import {
  addressIndexOf,
  addressOfClaim,
  addressOrderOf,
  controllerOwnerOf,
  isClaimOfCluster,
  listedClaimsOf,
  machineOfOwner,
  machinesByInfrastructure,
  unclaimedAddressesOf,
} from "./ip-addresses";

import type { IPAddressClaimObject, KubeObjectData, MachineObject } from "../status/index";

// The cases of SPEC-0015, "Tests", for P5, P8 and P9: how a claim, its Cluster, its owner, its Machine and its address
// find each other, over made-up objects and over the set `ip-addresses` (P15).

const LABEL = "cluster.x-k8s.io/cluster-name";
const DEV_MACHINE = "infrastructure.cluster.x-k8s.io/v1beta2";

function claim(
  name: string,
  parts: { namespace?: string; metadata?: object; spec?: object; addressRef?: string } = {},
): IPAddressClaimObject {
  return {
    apiVersion: "ipam.cluster.x-k8s.io/v1beta2",
    kind: "IPAddressClaim",
    metadata: { name, namespace: parts.namespace ?? "a", ...parts.metadata },
    spec: { poolRef: { apiGroup: "ipam.example.test", kind: "ExamplePool", name: "blue" }, ...parts.spec },
    ...(parts.addressRef === undefined ? {} : { status: { addressRef: { name: parts.addressRef } } }),
  } as unknown as IPAddressClaimObject;
}

function owner(name: string, changes: object = {}): object {
  return { apiVersion: "ipam.cluster.x-k8s.io/v1beta2", kind: "IPAddressClaim", name, controller: true, ...changes };
}

function address(
  name: string,
  claimName: string,
  owners: readonly object[] = [],
  options: { namespace?: string; address?: unknown } = {},
): KubeObjectData {
  return {
    apiVersion: "ipam.cluster.x-k8s.io/v1beta2",
    kind: "IPAddress",
    metadata: { name, namespace: options.namespace ?? "a", ownerReferences: owners },
    spec: { claimRef: { name: claimName }, address: options.address ?? "10.0.0.1", prefix: 24 },
  } as unknown as KubeObjectData;
}

function machine(name: string, infrastructureRef: object | undefined, namespace = "a"): MachineObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { name, namespace },
    spec: { infrastructureRef },
  } as unknown as MachineObject;
}

describe("the Cluster of a claim (P5)", () => {
  it.each([
    ["the field", claim("one", { spec: { clusterName: "blue" } }), true],
    ["the label, with no field", claim("one", { metadata: { labels: { [LABEL]: "blue" } } }), true],
    [
      "the field, over the label",
      claim("one", { spec: { clusterName: "red" }, metadata: { labels: { [LABEL]: "blue" } } }),
      false,
    ],
    ["neither", claim("one"), false],
    ["the field, in another namespace", claim("one", { namespace: "b", spec: { clusterName: "blue" } }), false],
  ])("is that of %s", (_what, object, expected) => {
    expect(isClaimOfCluster(object, "a", "blue")).toBe(expected);
  });

  it("keeps the claims of the filter: all with none, none with an address that names no Cluster", () => {
    const claims = [
      claim("field", { spec: { clusterName: "blue" } }),
      claim("label", { metadata: { labels: { [LABEL]: "blue" } } }),
      claim("neither"),
    ];
    const names = (listed: readonly IPAddressClaimObject[]) => listed.map((each) => each.metadata.name);

    expect(names(listedClaimsOf(claims, { state: "closed" }))).toEqual(["field", "label", "neither"]);
    expect(names(listedClaimsOf(claims, { state: "invalid", value: "x" }))).toEqual([]);
    expect(names(listedClaimsOf(claims, { state: "cluster", namespace: "a", name: "blue" }))).toEqual([
      "field",
      "label",
    ]);
  });
});

describe("the Machine of a claim (P5)", () => {
  const reference = { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: "m-1" };
  const owned = claim("one", {
    metadata: {
      ownerReferences: [
        { apiVersion: "v1", kind: "ConfigMap", name: "first" },
        { apiVersion: DEV_MACHINE, kind: "DevMachine", name: "m-1", controller: true },
      ],
    },
  });
  const ownerOf = (object: IPAddressClaimObject) => {
    const found = controllerOwnerOf(object);

    if (found === undefined) throw new Error("no controller owner");
    return found;
  };

  it("is that whose infrastructure reference names the kind, the group and the name of its controller owner", () => {
    const wanted = machine("wanted", reference);
    const index = machinesByInfrastructure([machine("other", { ...reference, name: "m-2" }), wanted]);

    expect(ownerOf(owned)).toMatchObject({ group: reference.apiGroup, kind: "DevMachine", name: "m-1" });
    expect(machineOfOwner(ownerOf(owned), "a", index)).toBe(wanted);
  });

  it.each([
    ["no Machine names the owner", machine("m", { ...reference, name: "m-2" })],
    ["a Machine names another kind of the same name", machine("m", { ...reference, kind: "DevMachinePool" })],
    ["a Machine names the kind of another group", machine("m", { ...reference, apiGroup: "infrastructure.example" })],
    ["the Machine is in another namespace", machine("m", reference, "b")],
    ["the Machine has the name of the owner alone", machine("m-1", undefined)],
  ])("is none when %s", (_what, other) => {
    expect(machineOfOwner(ownerOf(owned), "a", machinesByInfrastructure([other]))).toBeUndefined();
  });

  it("takes no owner that is not the controller", () => {
    const loose = claim("one", {
      metadata: { ownerReferences: [{ apiVersion: DEV_MACHINE, kind: "DevMachine", name: "m-1" }] },
    });

    expect(controllerOwnerOf(loose)).toBeUndefined();
    expect(controllerOwnerOf(claim("one"))).toBeUndefined();
  });
});

describe("the IPAddress of a claim (P8)", () => {
  it("is the one that its addressRef names, in its namespace, whatever claim that one names", () => {
    const named = address("ip-1", "another");
    const index = addressIndexOf([address("ip-1", "one", [], { namespace: "b" }), named, address("one", "one")]);

    expect(addressOfClaim(claim("one", { addressRef: "ip-1" }), index)).toEqual({
      state: "found",
      name: "ip-1",
      object: named,
    });
  });

  it("is not another one while the one that its addressRef names is not there", () => {
    const index = addressIndexOf([address("one", "one", [owner("one")])]);

    expect(addressOfClaim(claim("one", { addressRef: "gone" }), index)).toEqual({ state: "not-found", name: "gone" });
  });

  it("is, with no addressRef, the one that names the claim and that the claim controls", () => {
    const controlled = address("ip-1", "one", [owner("one")]);

    expect(addressOfClaim(claim("one"), addressIndexOf([controlled]))).toEqual({
      state: "found",
      name: "ip-1",
      object: controlled,
    });
  });

  it.each([
    ["has only the name of the claim", address("one", "another")],
    ["names the claim, which does not own it", address("one", "one")],
    [
      "is owned by the claim, which is not its controller",
      address("one", "one", [owner("one", { controller: false })]),
    ],
    ["is controlled by another claim", address("one", "one", [owner("two")])],
    ["is controlled by another kind of that name", address("one", "one", [owner("one", { kind: "Machine" })])],
    [
      "is controlled by the kind of another group",
      address("one", "one", [owner("one", { apiVersion: "ipam.example.test/v1" })]),
    ],
    ["is controlled by the claim and names another", address("one", "another", [owner("one")])],
    ["is controlled by an earlier claim of the name", address("one", "one", [owner("one", { uid: "old" })])],
    ["is in another namespace", address("one", "one", [owner("one")], { namespace: "b" })],
  ])("is none when the only one %s", (_what, other) => {
    const object = claim("one", { metadata: { uid: "new" } });

    expect(addressOfClaim(object, addressIndexOf([other]))).toEqual({ state: "none" });
  });

  it("is the first by name of several that the claim controls", () => {
    const index = addressIndexOf(["ip-c", "ip-a", "ip-b"].map((name) => address(name, "one", [owner("one")])));

    expect(addressOfClaim(claim("one"), index)).toMatchObject({ state: "found", name: "ip-a" });
  });
});

describe("the addresses with no claim (P9)", () => {
  const whysOf = (claims: readonly IPAddressClaimObject[], addresses: readonly KubeObjectData[]) =>
    unclaimedAddressesOf(claims, addresses, addressIndexOf(addresses)).map(({ object, why, claim: named }) => [
      object.metadata.name,
      why,
      named?.metadata.name,
    ]);

  it("says of each why no row shows it, with the claim that it names when that one is there", () => {
    const claims = [claim("fulfilled", { addressRef: "ip-1" }), claim("loose")];

    expect(
      whysOf(claims, [
        address("ip-1", "fulfilled", [owner("fulfilled")]),
        address("ip-2", "gone"),
        address("ip-3", "fulfilled", [owner("fulfilled")]),
        address("ip-4", "loose"),
      ]),
    ).toEqual([
      ["ip-2", "claim gone not found", undefined],
      ["ip-3", "claim fulfilled has another address", "fulfilled"],
      ["ip-4", "claim loose does not own it", "loose"],
    ]);
  });

  it("says, of a claim whose addressRef names an IPAddress that is not there, that one, and never that it has another", () => {
    expect(
      whysOf([claim("one", { addressRef: "lost" })], [address("ip-1", "one", [owner("one")]), address("ip-2", "one")]),
    ).toEqual([
      ["ip-1", "claim one names IPAddress lost, not found", "one"],
      ["ip-2", "claim one names IPAddress lost, not found", "one"],
    ]);
  });

  it("says N/A in the place of the name of a claim that is written empty", () => {
    expect(whysOf([], [address("ip-1", "")])).toEqual([["ip-1", "claim N/A not found", undefined]]);
  });

  it("holds none that a claim names in its addressRef, whatever claim it names itself", () => {
    expect(whysOf([claim("one", { addressRef: "ip-1" })], [address("ip-1", "gone")])).toEqual([]);
  });

  it("holds, of several that a claim with no addressRef controls, all but the first by name", () => {
    const addresses = ["ip-b", "ip-a"].map((name) => address(name, "one", [owner("one")]));

    expect(whysOf([claim("one")], addresses)).toEqual([["ip-b", "claim one has another address", "one"]]);
  });

  it("looks for the claim in the namespace of the address", () => {
    expect(whysOf([claim("one", { namespace: "b" })], [address("ip-1", "one")])).toEqual([
      ["ip-1", "claim one not found", undefined],
    ]);
  });

  it("goes in the order of the addresses, IPv4 first, a text that is no address after them, and none last", () => {
    const written = ["fd00::1", "10.0.0.300", "10.0.0.10", "", "10.0.0.9"];
    const addresses = written.map((text, index) => address(`ip-${index}`, "gone", [], { address: text }));

    expect(
      unclaimedAddressesOf([], addresses, addressIndexOf(addresses)).map(
        ({ object }) => (object.spec as { address: string }).address,
      ),
    ).toEqual(["10.0.0.9", "10.0.0.10", "fd00::1", "10.0.0.300", ""]);
    expect(addressOrderOf(undefined)).toBe("\uffff");
  });

  it("holds the two addresses of the set that no claim has (P15)", () => {
    const objects = fixtureSet("ip-addresses");

    expect(
      whysOf(ofKind<IPAddressClaimObject>(objects, "IPAddressClaim"), ofKind<KubeObjectData>(objects, "IPAddress")),
    ).toEqual([
      ["orphan", "claim released not found", undefined],
      ["other", "claim fulfilled has another address", "fulfilled"],
    ]);
  });
});

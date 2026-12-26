import { describe, expect, it } from "vitest";
import { fixtureSet } from "../../../test/fixture-sets";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { indexContext } from "./context";
import {
  controlledBy,
  OWNER_KINDS,
  ownerAddressOf,
  ownerChipWords,
  ownerEmptyWords,
  parseOwnerAddress,
} from "./owner-address";

import type { KubeObjectData } from "../status/index";
import type { NamedControlPlanes, OwnerAddress, SetOwnerFilter } from "./owner-address";

// The cases of the parameter `owner` of the page of the Machines (SPEC-0009, P10, P15; SPEC-0010, P3; SPEC-0011, P11):
// the address of an owner written and read, each answer of a value, those of a control plane of another provider by what
// the page read of the Clusters among them, the Machines that an owner controls, and the words of the chip and of the
// list with no row.

const NAMESPACE = "freelens-capi-machine-pools";
const POOL = "freelens-capi-machine-pools-mp-0-s48vb";
const OWNER: OwnerAddress = { group: "cluster.x-k8s.io", kind: "MachinePool", namespace: NAMESPACE, name: POOL };
const ADDRESS = `cluster.x-k8s.io/MachinePool/${NAMESPACE}/${POOL}`;

const filterOf = (value: string) => parseOwnerAddress(value) as SetOwnerFilter;

describe("the address of the owner of the Machines (SPEC-0009, P10; SPEC-0010, P3)", () => {
  it("is <group>/<Kind>/<namespace>/<name>, written and read back", () => {
    expect(ownerAddressOf(OWNER)).toBe(ADDRESS);
    expect(parseOwnerAddress(ADDRESS)).toEqual({ state: "owner", ...OWNER });
    for (const { group, kind } of OWNER_KINDS) {
      const owner = { group, kind, namespace: "a-namespace", name: "a.name-2" };

      expect(parseOwnerAddress(ownerAddressOf(owner))).toEqual({ state: "owner", ...owner });
    }
  });

  it("is closed when the parameter is empty or not there", () => {
    expect(parseOwnerAddress("")).toEqual({ state: "closed" });
    expect(parseOwnerAddress(undefined)).toEqual({ state: "closed" });
  });

  it.each([
    ["one part", POOL],
    ["the form of the parameter cluster", `${NAMESPACE}/${POOL}`],
    ["the form of a node of the tree, with no namespace", `cluster.x-k8s.io/MachinePool/${POOL}`],
    ["five parts", `${ADDRESS}/more`],
    ["an empty group", `/MachinePool/${NAMESPACE}/${POOL}`],
    ["an empty kind", `cluster.x-k8s.io//${NAMESPACE}/${POOL}`],
    ["an empty namespace", `cluster.x-k8s.io/MachinePool//${POOL}`],
    ["an empty name", `cluster.x-k8s.io/MachinePool/${NAMESPACE}/`],
    ["a namespace that is ..", `cluster.x-k8s.io/MachinePool/../${POOL}`],
    ["a namespace that is no DNS-1123 label", `cluster.x-k8s.io/MachinePool/A_b/${POOL}`],
    ["a name that is no DNS-1123 subdomain", `cluster.x-k8s.io/MachinePool/${NAMESPACE}/A_b`],
  ])("names no owner, as written, with %s", (_case, value) => {
    expect(parseOwnerAddress(value)).toEqual({ state: "invalid", value });
  });

  it.each([
    ["a kind that no view takes yet", `cluster.x-k8s.io/MachineSet/${NAMESPACE}/a-set`],
    ["the kind of another group", `infrastructure.cluster.x-k8s.io/MachinePool/${NAMESPACE}/${POOL}`],
    ["the kind in another case", `cluster.x-k8s.io/machinepool/${NAMESPACE}/${POOL}`],
  ])("names no owner that the page takes, as written, with %s", (_case, value) => {
    expect(parseOwnerAddress(value)).toEqual({ state: "unknown-kind", value });
  });
});

describe("the address of a control plane as the owner of the Machines (SPEC-0011, P11)", () => {
  const PROVIDER = "controlplane.dev.example/ExampleControlPlane";
  // What the page read of the Clusters: the kinds that they name, by `group/kind`, and the namespaces read.
  const named = (kinds: readonly string[], namespaces: readonly string[]): NamedControlPlanes => ({
    kinds: new Set(kinds),
    clustersRead: (namespace) => namespaces.includes(namespace),
  });
  const providerOwner = {
    state: "owner",
    group: "controlplane.dev.example",
    kind: "ExampleControlPlane",
    namespace: NAMESPACE,
    name: "a-control-plane",
  };

  it("takes a KubeadmControlPlane by its own row, whatever the page read of the Clusters", () => {
    const address = `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${NAMESPACE}/a-control-plane`;
    const owner = {
      state: "owner",
      group: "controlplane.cluster.x-k8s.io",
      kind: "KubeadmControlPlane",
      namespace: NAMESPACE,
      name: "a-control-plane",
    };

    for (const controlPlanes of [undefined, named([], []), named([], [NAMESPACE])]) {
      expect(parseOwnerAddress(address, controlPlanes)).toEqual(owner);
    }
  });

  it("takes the kind of another provider that a Cluster read names, and, while the Clusters of its namespace are not read, one that a Cluster may yet name", () => {
    const value = `${PROVIDER}/${NAMESPACE}/a-control-plane`;

    expect(parseOwnerAddress(value, named([PROVIDER], [NAMESPACE]))).toEqual(providerOwner);
    expect(parseOwnerAddress(value, named([PROVIDER], []))).toEqual(providerOwner);
    expect(parseOwnerAddress(value, named([], []))).toEqual(providerOwner);
    expect(parseOwnerAddress(value, named([], ["another"]))).toEqual(providerOwner);
  });

  it("refuses, as written, a kind that no Cluster names once those of its namespace were read, the same kind of another group among them, and one that nothing is known of", () => {
    const value = `${PROVIDER}/${NAMESPACE}/a-control-plane`;

    expect(parseOwnerAddress(value, named([], [NAMESPACE]))).toEqual({ state: "unknown-kind", value });
    expect(parseOwnerAddress(value, named(["another.example/ExampleControlPlane"], [NAMESPACE]))).toEqual({
      state: "unknown-kind",
      value,
    });
    expect(parseOwnerAddress(value)).toEqual({ state: "unknown-kind", value });
  });

  it("refuses a kind of the core group that has no row before the Clusters are read, since it is of no provider, and a value of another form as one", () => {
    const value = `cluster.x-k8s.io/Cluster/${NAMESPACE}/a-cluster`;

    expect(parseOwnerAddress(value, named([], []))).toEqual({ state: "unknown-kind", value });
    // A value with no group, which has the form of the parameter of a node.
    expect(parseOwnerAddress(`ExampleControlPlane/${NAMESPACE}/a-control-plane`, named([], []))).toEqual({
      state: "invalid",
      value: `ExampleControlPlane/${NAMESPACE}/a-control-plane`,
    });
    expect(parseOwnerAddress(`/ExampleControlPlane/${NAMESPACE}/a-control-plane`, named([], []))).toEqual({
      state: "invalid",
      value: `/ExampleControlPlane/${NAMESPACE}/a-control-plane`,
    });
  });
});

describe("the objects that an owner controls (SPEC-0010, P3)", () => {
  const reference = { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachinePool", name: POOL, controller: true };
  const machine = (owners: readonly object[], metadata: object = {}) =>
    ({
      kind: "Machine",
      metadata: { name: "worker", namespace: NAMESPACE, ownerReferences: owners, ...metadata },
    }) as unknown as KubeObjectData;

  it("are those whose controller owner reference names its group, its kind and its name, in its namespace", () => {
    expect(controlledBy(machine([reference]), OWNER)).toBe(true);
    // The version of the reference is not the identity of the owner.
    expect(controlledBy(machine([{ ...reference, apiVersion: "cluster.x-k8s.io/v1beta1" }]), OWNER)).toBe(true);
    expect(controlledBy(machine([reference], { namespace: "another" }), OWNER)).toBe(false);
  });

  it("are not those of another controller, of a kind of that name in another group, of an owner that is no controller, or with its label alone", () => {
    expect(controlledBy(machine([{ ...reference, name: "another" }]), OWNER)).toBe(false);
    expect(controlledBy(machine([{ ...reference, kind: "MachineSet" }]), OWNER)).toBe(false);
    expect(controlledBy(machine([{ ...reference, apiVersion: "example.test/v1" }]), OWNER)).toBe(false);
    expect(controlledBy(machine([{ ...reference, controller: false }]), OWNER)).toBe(false);
    // The pool among the owners, and another object the controller.
    expect(
      controlledBy(
        machine([
          { ...reference, controller: undefined },
          { ...reference, kind: "MachineSet", name: "a-set" },
        ]),
        OWNER,
      ),
    ).toBe(false);
    expect(controlledBy(machine([], { labels: { "cluster.x-k8s.io/pool-name": POOL } }), OWNER)).toBe(false);
  });

  it("are the Machines that the context of the model finds for the owner, so that a count and the rows agree", () => {
    const set = fixtureSet("machine-pools");
    // A second pool in the namespace of the first, with a Machine of its own.
    const copies = structuredClone(set.filter(({ metadata }) => [POOL, "worker-c6khcq"].includes(metadata.name)));

    for (const { metadata } of copies) {
      metadata.name = metadata.name === POOL ? "another-pool" : "another-worker";
      for (const owner of metadata.ownerReferences ?? []) if (owner.name === POOL) owner.name = "another-pool";
    }

    const objects = hostObjects([
      ...set,
      ...copies,
      ...fixtureSet("machine-pool-without-machines"),
      ...fixtureSet("healthy"),
    ]);
    const index = indexContext(sourceOf(objects).objects());
    const ofKind = (kind: string) =>
      objects.filter((object) => object.kind === kind) as unknown as readonly KubeObjectData[];
    const machines = ofKind("Machine");
    const pools = ofKind("MachinePool");
    const names = (found: readonly KubeObjectData[]) => found.map((object) => object.metadata?.name).sort();
    const counts = pools.map((pool) => {
      const owner = { ...OWNER, namespace: pool.metadata?.namespace ?? "", name: pool.metadata?.name ?? "" };
      const rows = machines.filter((object) => controlledBy(object, owner));

      expect(names(rows)).toEqual(
        names(index.machinesByController.get(`${owner.namespace}/${owner.group}/${owner.kind}/${owner.name}`) ?? []),
      );
      return rows.length;
    });

    expect(counts).toEqual([1, 1, 0]);
  });
});

describe("the words of the filter by owner (SPEC-0009, P10, P15; SPEC-0010, P3)", () => {
  it("name the kind and the name of the owner on the chip, and what a press does in its label", () => {
    expect(ownerChipWords(filterOf(ADDRESS))).toEqual({
      text: `MachinePool ${POOL}`,
      label: `Remove the filter by MachinePool ${POOL}`,
    });
    expect(ownerChipWords(filterOf("controlplane.cluster.x-k8s.io/KubeadmControlPlane/a/b"))).toEqual({
      text: "KubeadmControlPlane b",
      label: "Remove the filter by KubeadmControlPlane b",
    });
  });

  it("show a value that names no owner on the chip as written", () => {
    expect(ownerChipWords(filterOf("a/b"))).toEqual({ text: "a/b", label: "Remove the filter by owner a/b" });
    expect(ownerChipWords(filterOf("cluster.x-k8s.io/MachineSet/a/b"))).toEqual({
      text: "cluster.x-k8s.io/MachineSet/a/b",
      label: "Remove the filter by owner cluster.x-k8s.io/MachineSet/a/b",
    });
  });

  it("say that the owner has no Machine, that the page read none of that name, and that its namespace is not selected", () => {
    const filter = filterOf(ADDRESS);

    expect(ownerEmptyWords(filter, "read")).toBe(`No Machines of MachinePool ${POOL} in ${NAMESPACE}`);
    expect(ownerEmptyWords(filter, "missing")).toBe(
      `The address names no owner that the page read: no MachinePool ${POOL} in the namespace ${NAMESPACE}, which it read.`,
    );
    expect(ownerEmptyWords(filter, "outside")).toBe(
      `The namespace ${NAMESPACE} of the MachinePool ${POOL} is not selected in the namespace filter, so the page has not read its Machines.`,
    );
  });

  it("say with the filter by Cluster that no Machine is of the two, and nothing of either alone", () => {
    expect(ownerEmptyWords(filterOf(ADDRESS), "read", { namespace: "a", name: "b" })).toBe(
      `No Machines of b in a are of MachinePool ${POOL} in ${NAMESPACE}`,
    );
  });

  it("give the value as written, with the form of the parameter, or with the kinds that the page takes, whatever the page read", () => {
    for (const read of ["read", "missing", "outside"] as const) {
      expect(ownerEmptyWords(filterOf("a/b"), read)).toBe(
        'The address names no owner: the value of owner is "a/b", which is not <group>/<Kind>/<namespace>/<name>.',
      );
      expect(ownerEmptyWords(filterOf("cluster.x-k8s.io/MachineSet/a/b"), read)).toBe(
        'The address names no owner that this page takes: the value of owner is "cluster.x-k8s.io/MachineSet/a/b", and it takes MachinePool of cluster.x-k8s.io, KubeadmControlPlane of controlplane.cluster.x-k8s.io and the control planes that the Clusters read name.',
      );
    }
  });
});

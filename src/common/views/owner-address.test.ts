import { describe, expect, it } from "vitest";
import { fixtureSet, STATES } from "../../../test/fixture-sets";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { indexContext } from "./context";
import {
  controlledBy,
  controllersOf,
  OWNER_KINDS,
  ownerAddressOf,
  ownerChipWords,
  ownerEmptyWords,
  parseOwnerAddress,
  throughOf,
} from "./owner-address";

import type { KubeObjectData } from "../status/index";
import type { NamedControlPlanes, OwnerAddress, SetOwnerFilter } from "./owner-address";

// The cases of the parameter `owner` of the page of the Machines (SPEC-0009, P10, P15; SPEC-0010, P3; SPEC-0011, P11):
// the address of an owner written and read, each answer of a value, those of a control plane of another provider by what
// the page read of the Clusters among them, the Machines that an owner controls, those of a MachineDeployment through its
// MachineSets, over every fixture set that holds the two kinds, and the words of the chip and of the list with no row.

const NAMESPACE = "freelens-capi-machine-pools";
const POOL = "freelens-capi-machine-pools-mp-0-th24z";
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
    ["a kind that owns no Machine", `cluster.x-k8s.io/Machine/${NAMESPACE}/a-machine`],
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
    const copies = structuredClone(set.filter(({ metadata }) => [POOL, "worker-bpnyd0"].includes(metadata.name)));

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

describe("the Machines of a MachineDeployment and of a MachineSet (SPEC-0009, P10, fact 3)", () => {
  const CORE = "cluster.x-k8s.io";
  const DEPLOYMENT: OwnerAddress = { group: CORE, kind: "MachineDeployment", namespace: "team-a", name: "blue" };
  const SET: OwnerAddress = { ...DEPLOYMENT, kind: "MachineSet", name: "blue-1" };
  const reference = { apiVersion: `${CORE}/v1beta2`, kind: "MachineDeployment", name: "blue", controller: true };
  const setOf = (name: string, owners: readonly object[], metadata: object = {}) =>
    ({
      kind: "MachineSet",
      metadata: { name, namespace: "team-a", ownerReferences: owners, ...metadata },
    }) as unknown as KubeObjectData;

  it("go through its MachineSets for a MachineDeployment, and through nothing for each other kind, that name in another group among them", () => {
    expect(throughOf(DEPLOYMENT)).toEqual({ group: CORE, kind: "MachineSet" });
    for (const owner of OWNER_KINDS) {
      if (owner.kind !== "MachineDeployment") expect(throughOf(owner), owner.kind).toBeUndefined();
    }
    expect(throughOf({ group: "another.example", kind: "MachineDeployment" })).toBeUndefined();
  });

  it("are controlled by the owner itself, whatever MachineSets the page read, unless it is a MachineDeployment", () => {
    for (const owner of [SET, OWNER]) {
      expect(controllersOf(owner, [])).toEqual([owner]);
      expect(controllersOf(owner, [setOf("blue-1", [reference]), setOf("blue-2", [])])).toEqual([owner]);
    }
  });

  it("are controlled by the MachineSets that a MachineDeployment controls in its namespace, never by one that its label alone gives it", () => {
    const sets = [
      setOf("blue-1", [reference]),
      setOf("in-another-namespace", [reference], { namespace: "team-b" }),
      setOf("of-another", [{ ...reference, name: "green" }]),
      setOf("of-another-group", [{ ...reference, apiVersion: "another.example/v1" }]),
      setOf("not-controlled", [{ ...reference, controller: undefined }]),
      setOf("by-its-label", [], { labels: { "cluster.x-k8s.io/deployment-name": "blue" } }),
      setOf("blue-2", [reference]),
    ];

    expect(controllersOf(DEPLOYMENT, sets)).toEqual([SET, { ...SET, name: "blue-2" }]);
    expect(controllersOf(DEPLOYMENT, [])).toEqual([]);
  });

  it("are those that the context of the model finds for each owner of every fixture set that holds the two kinds, so that a count and the rows agree", () => {
    const states = STATES.filter((state) =>
      fixtureSet(state).some(({ kind }) => kind === "MachineSet" || kind === "MachineDeployment"),
    );
    // How many owners of each kind had a Machine, so that an empty list on both sides is not all that is compared.
    const withMachines = { MachineDeployment: 0, MachineSet: 0 };

    expect(states.length).toBeGreaterThan(1);
    for (const state of states) {
      const objects = hostObjects(fixtureSet(state));
      const index = indexContext(sourceOf(objects).objects());
      const ofKind = (kind: string) =>
        objects.filter((object) => object.kind === kind) as unknown as readonly KubeObjectData[];
      const [machines, sets] = [ofKind("Machine"), ofKind("MachineSet")];
      const names = (found: readonly KubeObjectData[]) => found.map((object) => object.metadata?.name).sort();
      const machinesOf = (set: KubeObjectData) =>
        index.machinesByController.get(`${set.metadata?.namespace}/${CORE}/MachineSet/${set.metadata?.name}`) ?? [];

      for (const kind of ["MachineDeployment", "MachineSet"] as const) {
        for (const object of ofKind(kind)) {
          const owner = {
            group: CORE,
            kind,
            namespace: object.metadata?.namespace ?? "",
            name: object.metadata?.name ?? "",
          };
          const controllers = controllersOf(owner, sets);
          const rows = machines.filter((machine) => controllers.some((one) => controlledBy(machine, one)));
          const expected =
            kind === "MachineSet"
              ? machinesOf(object)
              : (index.machineSetsByController.get(`${owner.namespace}/${CORE}/${kind}/${owner.name}`) ?? []).flatMap(
                  machinesOf,
                );

          expect(names(rows), `${state}: ${kind} ${owner.name}`).toEqual(names(expected));
          if (rows.length > 0) withMachines[kind] += 1;
        }
      }
    }
    expect(withMachines.MachineDeployment).toBeGreaterThan(1);
    expect(withMachines.MachineSet).toBeGreaterThan(1);
  });

  it("are not a Machine whose labels name the owner and whose controller does not", () => {
    const machine = (owner: object) =>
      ({
        kind: "Machine",
        metadata: {
          name: "worker",
          namespace: "team-a",
          labels: { "cluster.x-k8s.io/deployment-name": "blue", "cluster.x-k8s.io/set-name": "blue-1" },
          ownerReferences: [owner],
        },
      }) as unknown as KubeObjectData;
    const sets = [setOf("blue-1", [reference])];
    const ofSet = { ...reference, kind: "MachineSet", name: "blue-1" };
    const rows = (owner: OwnerAddress, one: KubeObjectData) =>
      controllersOf(owner, sets).some((controller) => controlledBy(one, controller));

    for (const owner of [DEPLOYMENT, SET]) {
      expect(rows(owner, machine(ofSet)), owner.kind).toBe(true);
      expect(rows(owner, machine({ ...ofSet, name: "another" })), owner.kind).toBe(false);
      expect(rows(owner, machine({ ...ofSet, controller: undefined })), owner.kind).toBe(false);
    }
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
    expect(ownerChipWords(filterOf("cluster.x-k8s.io/Machine/a/b"))).toEqual({
      text: "cluster.x-k8s.io/Machine/a/b",
      label: "Remove the filter by owner cluster.x-k8s.io/Machine/a/b",
    });
  });

  it.each(["MachineDeployment", "MachineSet"])("name a %s, and say each state of it with its kind", (kind) => {
    const filter = filterOf(`cluster.x-k8s.io/${kind}/team-a/blue`);

    expect(ownerChipWords(filter)).toEqual({ text: `${kind} blue`, label: `Remove the filter by ${kind} blue` });
    expect(ownerEmptyWords(filter, "read")).toBe(`No Machines of ${kind} blue in team-a`);
    expect(ownerEmptyWords(filter, "missing")).toBe(
      `The address names no owner that the page read: no ${kind} blue in the namespace team-a, which it read.`,
    );
    expect(ownerEmptyWords(filter, "outside")).toBe(
      `The namespace team-a of the ${kind} blue is not selected in the namespace filter, so the page has not read its Machines.`,
    );
    expect(ownerEmptyWords(filter, "sets-held")).toBe(
      `The MachineSets of the namespace team-a, which tell the Machines of the ${kind} blue, could not be read, and are held back until a load of them ends well.`,
    );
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
    for (const read of ["read", "missing", "outside", "sets-held"] as const) {
      expect(ownerEmptyWords(filterOf("a/b"), read)).toBe(
        'The address names no owner: the value of owner is "a/b", which is not <group>/<Kind>/<namespace>/<name>.',
      );
      expect(ownerEmptyWords(filterOf("cluster.x-k8s.io/Machine/a/b"), read)).toBe(
        'The address names no owner that this page takes: the value of owner is "cluster.x-k8s.io/Machine/a/b", and it takes MachineDeployment of cluster.x-k8s.io, MachineSet of cluster.x-k8s.io, MachinePool of cluster.x-k8s.io, KubeadmControlPlane of controlplane.cluster.x-k8s.io and the control planes that the Clusters read name.',
      );
    }
  });
});

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { isDnsName, machineIdentityOf, nodeFactsOf, poolIdentityOf, proofOf } from "./node-identity";

import type { KubeObjectData } from "../status/index";
import type { NodeFacts, NodeIdentity } from "./node-identity";

// The cases of SPEC-0023, "Tests", U1: the names that may enter a path, what is taken of a Machine, of a MachinePool and
// of a Node, and every row of "The proof" broken alone, absent alone, and all together.

type MachineIdentity = Extract<NodeIdentity, { kind: "Machine" }>;
type PoolIdentity = Extract<NodeIdentity, { kind: "MachinePool" }>;

const PROVED = { proved: true };
const WEAK = { proved: false };
const differs = (field: string) => ({ proved: false, differs: field });

const MACHINE: MachineIdentity = {
  kind: "Machine",
  namespace: "team-a",
  name: "md-0-x7k2p-9vq4d",
  cluster: { namespace: "team-a", name: "blue", uid: "uid-of-blue" },
  node: "worker-0",
  providerID: "docker:////worker-0",
  machineID: "75dabcf2fa134487be5412c87f783acd",
  systemUUID: "0c7e5a52-4b1c-4bd1-9d1c-3f1d5a3b7f10",
};

const NODE: NodeFacts = {
  name: "worker-0",
  uid: "uid-of-worker-0",
  providerID: "docker:////worker-0",
  machineID: "75dabcf2fa134487be5412c87f783acd",
  systemUUID: "0c7e5a52-4b1c-4bd1-9d1c-3f1d5a3b7f10",
  clusterName: "blue",
  clusterNamespace: "team-a",
  machine: "md-0-x7k2p-9vq4d",
  ownerKind: "MachineSet",
  ownerName: "md-0-x7k2p",
};

const POOL: PoolIdentity = {
  kind: "MachinePool",
  namespace: "team-a",
  name: "pool-0",
  cluster: { namespace: "team-a", name: "blue", uid: "uid-of-blue" },
  node: "worker-0",
  nodeUid: "uid-of-worker-0",
};

// A copy without some of its fields.
function without<T extends object>(object: T, ...keys: (keyof T)[]): T {
  return Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key as keyof T))) as T;
}

const machineObject = (spec: object, status: object) =>
  ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { namespace: "team-a", name: "md-0-x7k2p-9vq4d", uid: "uid-of-the-machine" },
    spec: { clusterName: "blue", ...spec },
    status,
  }) as KubeObjectData;

const poolObject = (nodeRefs: unknown) =>
  ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachinePool",
    metadata: { namespace: "team-a", name: "pool-0", uid: "uid-of-the-pool" },
    spec: { clusterName: "blue" },
    status: { nodeRefs },
  }) as KubeObjectData;

describe("isDnsName (P9)", () => {
  it.each(["a", "0", "worker-0", "ip-10-0-0-1.eu-west-1.compute.internal", "a--b", "a".repeat(253)])(
    "takes a DNS name: %s",
    (name) => {
      expect(isDnsName(name)).toBe(true);
    },
  );

  it.each([
    ["a way up", "../../secrets/x"],
    ["a way up of one step", "../x"],
    ["a slash", "a/b"],
    ["254 characters", "a".repeat(254)],
    ["an empty text", ""],
    ["upper case", "Worker-0"],
    ["a dot at the end", "worker-0."],
    ["a dot at the start", ".worker-0"],
    ["two dots", "a..b"],
    ["a hyphen at the start", "-a"],
    ["a hyphen at the end", "a-"],
    ["a hyphen before a dot", "a-.b"],
    ["a query", "a?watch=1"],
    ["an escape", "a%2fb"],
    ["a new line at the end", "worker-0\n"],
    ["a second line", "worker-0\n/x"],
    ["no text", undefined],
    ["null", null],
    ["a number", 7],
    ["a list", ["worker-0"]],
  ])("refuses %s", (_what, name) => {
    expect(isDnsName(name)).toBe(false);
  });
});

describe("machineIdentityOf", () => {
  const NODE_REF = { nodeRef: { name: "worker-0" } };

  it("takes the fields of the proof and no other, never bootID", () => {
    const machine = machineObject(
      { providerID: "docker:////worker-0", version: "v1.37.0" },
      { ...NODE_REF, nodeInfo: { machineID: "m", systemUUID: "s", bootID: "b", kubeletVersion: "v1.37.0" } },
    );

    expect(machineIdentityOf(machine, "uid-of-blue")).toStrictEqual({
      kind: "Machine",
      namespace: "team-a",
      name: "md-0-x7k2p-9vq4d",
      cluster: { namespace: "team-a", name: "blue", uid: "uid-of-blue" },
      node: "worker-0",
      providerID: "docker:////worker-0",
      machineID: "m",
      systemUUID: "s",
    });
  });

  it("has no key for what the Machine does not hold, an empty text included", () => {
    const bare = {
      kind: "Machine",
      namespace: "team-a",
      name: "md-0-x7k2p-9vq4d",
      cluster: { namespace: "team-a", name: "blue" },
      node: "worker-0",
    };

    expect(machineIdentityOf(machineObject({}, NODE_REF))).toStrictEqual(bare);
    expect(
      machineIdentityOf(
        machineObject({ providerID: "" }, { ...NODE_REF, nodeInfo: { machineID: "", systemUUID: "" } }),
        "",
      ),
    ).toStrictEqual(bare);
    expect(
      machineIdentityOf(machineObject({ providerID: 7 }, { ...NODE_REF, nodeInfo: { machineID: {}, systemUUID: 1 } })),
    ).toStrictEqual(bare);
  });

  it("is undefined with no Node, and with no Cluster", () => {
    expect(machineIdentityOf(machineObject({}, {}))).toBeUndefined();
    expect(machineIdentityOf(machineObject({}, { nodeRef: {} }))).toBeUndefined();
    expect(machineIdentityOf(machineObject({}, { nodeRef: { name: "" } }))).toBeUndefined();
    expect(
      machineIdentityOf({ apiVersion: "v1", kind: "Machine", metadata: { namespace: "a", name: "b" } }),
    ).toBeUndefined();
    expect(machineIdentityOf(machineObject({ clusterName: undefined }, NODE_REF))).toBeUndefined();
  });
});

describe("poolIdentityOf", () => {
  const REFS = [
    { name: "worker-0", uid: "uid-of-worker-0" },
    { name: "worker-1", uid: "uid-of-worker-1" },
    { name: "worker-2" },
    "worker-3",
  ];

  it("takes the item of that name, with its uid", () => {
    expect(poolIdentityOf(poolObject(REFS), "worker-1", "uid-of-blue")).toStrictEqual({
      kind: "MachinePool",
      namespace: "team-a",
      name: "pool-0",
      cluster: { namespace: "team-a", name: "blue", uid: "uid-of-blue" },
      node: "worker-1",
      nodeUid: "uid-of-worker-1",
    });
  });

  it("has no key for a uid that the item has not", () => {
    expect(poolIdentityOf(poolObject(REFS), "worker-2")).toStrictEqual({
      kind: "MachinePool",
      namespace: "team-a",
      name: "pool-0",
      cluster: { namespace: "team-a", name: "blue" },
      node: "worker-2",
    });
  });

  it("is undefined when no item has the name", () => {
    expect(poolIdentityOf(poolObject(REFS), "worker-3")).toBeUndefined();
    expect(poolIdentityOf(poolObject([]), "worker-0")).toBeUndefined();
    expect(poolIdentityOf(poolObject(undefined), "worker-0")).toBeUndefined();
  });
});

describe("nodeFactsOf", () => {
  it("takes what the Node says and what its annotations claim", () => {
    const node = {
      apiVersion: "v1",
      kind: "Node",
      metadata: {
        name: "worker-0",
        uid: "uid-of-worker-0",
        annotations: {
          "cluster.x-k8s.io/cluster-name": "blue",
          "cluster.x-k8s.io/cluster-namespace": "team-a",
          "cluster.x-k8s.io/machine": "md-0-x7k2p-9vq4d",
          "cluster.x-k8s.io/owner-kind": "MachineSet",
          "cluster.x-k8s.io/owner-name": "md-0-x7k2p",
          "cluster.x-k8s.io/labels-from-machine": "",
        },
      },
      spec: { providerID: "docker:////worker-0" },
      status: { nodeInfo: { machineID: NODE.machineID, systemUUID: NODE.systemUUID, bootID: "b" } },
    };

    expect(nodeFactsOf(node)).toStrictEqual(NODE);
  });

  it("has no key for what the Node does not have, and keeps an annotation that is empty", () => {
    expect(nodeFactsOf({ apiVersion: "v1", kind: "Node", metadata: { name: "worker-0" } })).toStrictEqual({
      name: "worker-0",
    });
    expect(
      nodeFactsOf({
        apiVersion: "v1",
        kind: "Node",
        metadata: { name: "worker-0", annotations: { "cluster.x-k8s.io/machine": "" } },
        spec: { providerID: "" },
        status: { nodeInfo: { machineID: "", systemUUID: "" } },
      } as KubeObjectData),
    ).toStrictEqual({ name: "worker-0", machine: "" });
  });
});

describe("proofOf a Machine and a Node (P5)", () => {
  it("holds with every row", () => {
    expect(proofOf(MACHINE, NODE)).toStrictEqual(PROVED);
  });

  it.each([
    ["node", { name: "worker-1" }],
    ["providerID", { providerID: "docker:////worker-1" }],
    ["machineID", { machineID: "another" }],
    ["systemUUID", { systemUUID: "another" }],
    ["clusterName", { clusterName: "green" }],
    ["clusterNamespace", { clusterNamespace: "team-b" }],
    ["machine", { machine: "md-0-x7k2p-other" }],
  ])("fails when %s alone differs, and names it", (field, change) => {
    expect(proofOf(MACHINE, { ...NODE, ...change })).toStrictEqual(differs(field));
  });

  it("names the first that differs, in the order of the table", () => {
    const rows = [
      ["node", { name: "worker-1" }],
      ["providerID", { providerID: "x" }],
      ["machineID", { machineID: "x" }],
      ["systemUUID", { systemUUID: "x" }],
      ["clusterName", { clusterName: "x" }],
      ["clusterNamespace", { clusterNamespace: "x" }],
      ["machine", { machine: "x" }],
    ] as const;

    for (const [index, [field]] of rows.entries()) {
      const node = Object.assign({}, NODE, ...rows.slice(index).map(([, change]) => change));

      expect(proofOf(MACHINE, node)).toStrictEqual(differs(field));
    }
  });

  it("asks for a provider ID on both sides", () => {
    expect(proofOf(without(MACHINE, "providerID"), NODE)).toStrictEqual(differs("providerID"));
    expect(proofOf(MACHINE, without(NODE, "providerID"))).toStrictEqual(differs("providerID"));
    expect(proofOf(without(MACHINE, "providerID"), without(NODE, "providerID"))).toStrictEqual(differs("providerID"));
  });

  it.each(["machineID", "systemUUID"] as const)("compares %s only when the Machine holds it", (field) => {
    expect(proofOf(without(MACHINE, field), NODE)).toStrictEqual(PROVED);
    expect(proofOf(without(MACHINE, field), { ...NODE, [field]: "another" })).toStrictEqual(PROVED);
    expect(proofOf(MACHINE, without(NODE, field))).toStrictEqual(differs(field));
  });

  it("holds with no annotation, as on the Node of a paused Machine (F4)", () => {
    for (const annotation of ["clusterName", "clusterNamespace", "machine"] as const) {
      expect(proofOf(MACHINE, without(NODE, annotation))).toStrictEqual(PROVED);
    }
    expect(proofOf(MACHINE, without(NODE, "clusterName", "clusterNamespace", "machine"))).toStrictEqual(PROVED);
  });

  it("takes an annotation that is there and empty as a wrong one", () => {
    expect(proofOf(MACHINE, { ...NODE, machine: "" })).toStrictEqual(differs("machine"));
  });

  it("asks for one more than the provider ID, and any one of three is enough (F2)", () => {
    const machine = without(MACHINE, "machineID", "systemUUID");
    const node = without(NODE, "machine");

    // The two annotations of the Cluster do not count: every Node of that Cluster has them.
    expect(proofOf(machine, node)).toStrictEqual(WEAK);
    expect(proofOf(machine, without(node, "clusterName", "clusterNamespace"))).toStrictEqual(WEAK);
    expect(proofOf(machine, NODE)).toStrictEqual(PROVED);
    expect(proofOf(without(MACHINE, "systemUUID"), node)).toStrictEqual(PROVED);
    expect(proofOf(without(MACHINE, "machineID"), node)).toStrictEqual(PROVED);
  });

  it("holds after a reboot, when bootID alone differs (F3)", () => {
    const machine = machineObject(
      { providerID: "docker:////worker-0" },
      { nodeRef: { name: "worker-0" }, nodeInfo: { machineID: "m", systemUUID: "s", bootID: "before" } },
    );
    const node = nodeFactsOf({
      apiVersion: "v1",
      kind: "Node",
      metadata: { name: "worker-0" },
      spec: { providerID: "docker:////worker-0" },
      status: { nodeInfo: { machineID: "m", systemUUID: "s", bootID: "after" } },
    } as KubeObjectData);

    expect(proofOf(machineIdentityOf(machine) as NodeIdentity, node)).toStrictEqual(PROVED);
  });
});

describe("proofOf a MachinePool and a Node (P5)", () => {
  it("holds with the name and the uid, and compares nothing else", () => {
    expect(proofOf(POOL, NODE)).toStrictEqual(PROVED);
    expect(
      proofOf(POOL, { name: "worker-0", uid: "uid-of-worker-0", providerID: "x", clusterName: "green", machine: "x" }),
    ).toStrictEqual(PROVED);
  });

  it("fails with another name, with another uid, and with none on either side", () => {
    expect(proofOf(POOL, { ...NODE, name: "worker-1" })).toStrictEqual(differs("node"));
    expect(proofOf(POOL, { ...NODE, uid: "another" })).toStrictEqual(differs("uid"));
    expect(proofOf(without(POOL, "nodeUid"), NODE)).toStrictEqual(differs("uid"));
    expect(proofOf(POOL, without(NODE, "uid"))).toStrictEqual(differs("uid"));
    expect(proofOf(without(POOL, "nodeUid"), without(NODE, "uid"))).toStrictEqual(differs("uid"));
  });
});

describe("the identities of the fixtures", () => {
  const identitiesOf = (state: string) =>
    ofKind<KubeObjectData>(fixtureSet(state), "Machine").map((machine) => machineIdentityOf(machine));

  it.each([
    ["healthy", 3],
    ["without-topology", 3],
    ["machine-pools", 2],
  ])("has a whole one for each Machine of %s, whose names may enter a path", (state, count) => {
    const identities = identitiesOf(state);

    expect(identities).toHaveLength(count);
    for (const identity of identities) {
      expect(Object.keys(identity ?? {}).sort()).toEqual(
        ["kind", "namespace", "name", "cluster", "node", "providerID", "machineID", "systemUUID"].sort(),
      );
      expect([identity?.node, identity?.name, identity?.namespace].every(isDnsName)).toBe(true);
    }
  });

  it("has one for the Node of the MachinePool of machine-pools", () => {
    const pools = ofKind<KubeObjectData>(fixtureSet("machine-pools"), "MachinePool");

    expect(pools).toHaveLength(1);
    expect(poolIdentityOf(pools[0] as KubeObjectData, "freelens-capi-machine-pools-worker-bpnyd0")).toMatchObject({
      kind: "MachinePool",
      node: "freelens-capi-machine-pools-worker-bpnyd0",
      nodeUid: "c8b30035-f27b-49ee-afa3-0057eb77a344",
    });
  });
});

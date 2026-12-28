import { describe, expect, it } from "vitest";
import { managementNodeOf, selfManagedOf } from "./self-managed";

import type { ClusterObject, KubeObjectData } from "../status/index";
import type { InputState } from "./context";
import type { ManagementNode } from "./self-managed";

// The two proofs that a Cluster is the one that the user is in (SPEC-0026, P5, "The management cluster itself"), and what
// is kept of a Node (P11).

const NAME = "cluster.x-k8s.io/cluster-name";
const NAMESPACE = "cluster.x-k8s.io/cluster-namespace";

const cluster = {
  apiVersion: "cluster.x-k8s.io/v1beta2",
  kind: "Cluster",
  metadata: { name: "md", namespace: "default" },
} as unknown as ClusterObject;

const machine = (name: string, providerID?: string) =>
  ({ kind: "Machine", metadata: { name }, spec: { providerID } }) as unknown as KubeObjectData;
const pool = (name: string, providerIDList?: readonly string[]) =>
  ({ kind: "MachinePool", metadata: { name }, spec: { providerIDList } }) as unknown as KubeObjectData;
const marked = (name: string, fields: Partial<ManagementNode> = {}): ManagementNode => ({
  name,
  clusterName: "md",
  clusterNamespace: "default",
  ...fields,
});

const compare = (
  nodes: readonly ManagementNode[],
  machines: readonly KubeObjectData[] | InputState = [],
  pools: readonly KubeObjectData[] | InputState = [],
) => selfManagedOf(cluster, machines, pools, nodes);

describe("what is kept of a Node (SPEC-0026, P11)", () => {
  it("is its name, the two annotations of the project and its provider ID, and nothing else", () => {
    const node = {
      apiVersion: "v1",
      kind: "Node",
      metadata: {
        name: "md-4kcdh-cgs69",
        uid: "a",
        labels: { [NAME]: "a label is not an annotation" },
        annotations: {
          [NAME]: "md",
          [NAMESPACE]: "default",
          "cluster.x-k8s.io/machine": "md-4kcdh-cgs69",
          "cluster.x-k8s.io/labels-from-machine": "",
        },
      },
      spec: { providerID: "docker:////md-4kcdh-cgs69", podCIDR: "192.168.0.0/24" },
      status: { nodeInfo: { machineID: "b" }, addresses: [{ type: "InternalIP", address: "172.19.0.2" }] },
    };

    expect(managementNodeOf(node)).toStrictEqual({
      name: "md-4kcdh-cgs69",
      clusterName: "md",
      clusterNamespace: "default",
      providerID: "docker:////md-4kcdh-cgs69",
    });
  });

  it("is what a Node made by kind has, and an empty text counts as not there", () => {
    expect(
      managementNodeOf({ metadata: { name: "kind-control-plane" }, spec: { providerID: "kind://docker/kind/node" } }),
    ).toStrictEqual({ name: "kind-control-plane", providerID: "kind://docker/kind/node" });
    expect(
      managementNodeOf({
        metadata: { name: "empty", annotations: { [NAME]: "", [NAMESPACE]: "" } },
        spec: { providerID: "" },
      }),
    ).toStrictEqual({ name: "empty" });
  });

  it.each([undefined, null, "a Node", {}, { metadata: {} }, { metadata: { name: "" } }])(
    "is nothing for %j, which has no name",
    (item) => {
      expect(managementNodeOf(item)).toBeUndefined();
    },
  );
});

describe("the two proofs (SPEC-0026, P5)", () => {
  const ID = "docker:////md-4kcdh-cgs69";
  const own = machine("cgs69", ID);
  const ofPool = pool("mp-0", ["docker:////other", ID]);

  it("are both there for a Machine, and for a MachinePool", () => {
    expect(compare([marked("node", { providerID: ID })], [own])).toEqual({ state: "yes", node: "node" });
    expect(compare([marked("node", { providerID: ID })], [], [ofPool])).toEqual({ state: "yes", node: "node" });
    // One kind that was read is enough for the proof.
    expect(compare([marked("node", { providerID: ID })], [own], "held")).toEqual({ state: "yes", node: "node" });
  });

  it("refuse from two Nodes that hold one each, and name the one with both when there is one", () => {
    expect(compare([{ name: "machine", providerID: ID }, marked("marked")], [own])).toEqual({
      state: "yes",
      node: "marked",
    });
    expect(compare([marked("marked"), marked("both", { providerID: ID })], [own])).toEqual({
      state: "yes",
      node: "both",
    });
  });

  it.each([
    ["the machines compared", [machine("other", "docker:////other")], []],
    ["the Machines not read", "held", []],
    ["the MachinePools not read", [], "not-read"],
  ] as const)("are the name alone, with %s", (_, machines, pools) => {
    expect(compare([{ name: "first" }, marked("node", { providerID: ID })], machines, pools)).toEqual({
      state: "by-name",
      node: "node",
    });
  });

  it("are the machine alone, that of a Machine first, else that of a MachinePool", () => {
    const node = { name: "node", providerID: ID };

    expect(compare([node], [own], [ofPool])).toEqual({
      state: "by-machine",
      node: "node",
      kind: "Machine",
      name: "cgs69",
    });
    expect(compare([node], "held", [ofPool])).toEqual({
      state: "by-machine",
      node: "node",
      kind: "MachinePool",
      name: "mp-0",
    });
    expect(compare([{ name: "of-pool", providerID: "docker:////other" }, node], [own], [ofPool])).toMatchObject({
      node: "node",
      kind: "Machine",
    });
  });

  it.each([
    ["one annotation alone, the name", { name: "node", clusterName: "md" }],
    ["one annotation alone, the namespace", { name: "node", clusterNamespace: "default" }],
    ["the name in another namespace", marked("node", { clusterNamespace: "other" })],
    ["another name in the namespace", marked("node", { clusterName: "md-2" })],
    ["an empty provider ID on both sides", { name: "node", providerID: "" }],
    ["none on both sides", { name: "node" }],
    ["an ID with another letter", { name: "node", providerID: ID.toUpperCase() }],
    ["an ID that only begins the same", { name: "node", providerID: `${ID}-2` }],
    ["the name of the Machine as that of the Node", { name: "cgs69" }],
  ])("are none, with %s", (_, node) => {
    expect(compare([node], [own, machine("empty", ""), machine("none")], [pool("mp", [""]), pool("mp-1")])).toEqual({
      state: "no",
    });
  });

  it("do not join two annotations of two Nodes", () => {
    expect(
      compare([
        { name: "one", clusterName: "md" },
        { name: "two", clusterNamespace: "default" },
      ]),
    ).toEqual({ state: "no" });
  });

  it.each([
    ["the Machines", "held", []],
    ["the Machines, still loading", "pending", []],
    ["the MachinePools", [own], "not-read"],
  ] as const)("are not known when %s are not read, and never none", (_, machines, pools) => {
    expect(compare([{ name: "node", providerID: "docker:////other" }], machines, pools)).toEqual({
      state: "machines-not-read",
    });
  });
});

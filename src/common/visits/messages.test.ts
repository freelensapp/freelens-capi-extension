import { describe, expect, it } from "vitest";
import { ARRIVE_CHANNEL, isVisit, LATE_MILLISECONDS, TAKE_CHANNEL, VISIT_CHANNEL } from "./messages";

import type { NodeIdentity } from "../views/node-identity";
import type { Visit } from "./messages";

// The form of the messages of a visit (SPEC-0023, P9, P10): whole and closed, since main moves the window by them.

const MACHINE: NodeIdentity = {
  kind: "Machine",
  namespace: "default",
  name: "md-0-abc",
  cluster: { namespace: "default", name: "workload", uid: "uid-cluster" },
  node: "node-1",
  providerID: "docker:////node-1",
  machineID: "machine-id",
  systemUUID: "system-uuid",
};
const POOL: NodeIdentity = {
  kind: "MachinePool",
  namespace: "default",
  name: "mp-0",
  cluster: { namespace: "default", name: "workload", uid: "uid-cluster" },
  node: "node-1",
  nodeUid: "uid-node",
};
const TO_NODE: Visit = { cluster: "0af3_B-9", target: { kind: "Node", name: "node-1" } };

describe("the channels of the visits (SPEC-0023, Going there)", () => {
  it("have the names of the spec, and a visit is late after two minutes", () => {
    expect([VISIT_CHANNEL, TAKE_CHANNEL, ARRIVE_CHANNEL]).toEqual(["visit", "take", "arrive"]);
    expect(LATE_MILLISECONDS).toBe(120_000);
  });
});

describe("the form of a visit (SPEC-0023, P9, P10)", () => {
  it.each<[string, Visit]>([
    ["to a Node", TO_NODE],
    ["to a Machine", { cluster: "a", target: { kind: "Machine", namespace: "default", name: "m" } }],
    ["to a MachinePool", { cluster: "a", target: { kind: "MachinePool", namespace: "default", name: "mp.0" } }],
    ["with what proves the Node of a Machine", { ...TO_NODE, prove: MACHINE }],
    ["with what proves the Node of a MachinePool", { ...TO_NODE, prove: POOL }],
    [
      "with a proof that lacks what its object did not hold",
      { ...TO_NODE, prove: { ...MACHINE, providerID: undefined, cluster: { namespace: "default", name: "workload" } } },
    ],
  ])("is that of a visit %s", (_what, visit) => {
    expect(isVisit(visit)).toBe(true);
  });

  it.each<[string, unknown]>([
    ["nothing", undefined],
    ["null", null],
    ["a text", "visit"],
    ["a list", [TO_NODE]],
    ["no cluster", { target: TO_NODE.target }],
    ["no target", { cluster: "a" }],
    ["one key more", { ...TO_NODE, url: "/settings" }],
    ["an empty id", { ...TO_NODE, cluster: "" }],
    ["an id that goes up a path", { ...TO_NODE, cluster: "../settings" }],
    ["an id with a line more", { ...TO_NODE, cluster: "a\n" }],
    ["an id that is a number", { ...TO_NODE, cluster: 1 }],
    ["a target of another kind", { cluster: "a", target: { kind: "Secret", namespace: "default", name: "s" } }],
    ["a kind that is a list", { cluster: "a", target: { kind: ["Node"], name: "node-1" } }],
    ["a Node in a namespace", { cluster: "a", target: { kind: "Node", namespace: "default", name: "node-1" } }],
    ["a Node with no name", { cluster: "a", target: { kind: "Node" } }],
    ["a Machine in no namespace", { cluster: "a", target: { kind: "Machine", name: "m" } }],
    ["a Node named by a path", { cluster: "a", target: { kind: "Node", name: "../x" } }],
    ["a namespace that is a path", { cluster: "a", target: { kind: "Machine", namespace: "../x", name: "m" } }],
    ["a key more in the target", { cluster: "a", target: { kind: "Node", name: "node-1", uid: "u" } }],
    [
      "a proof for a Machine",
      { cluster: "a", target: { kind: "Machine", namespace: "default", name: "node-1" }, prove: MACHINE },
    ],
    ["the proof of another Node", { ...TO_NODE, prove: { ...MACHINE, node: "node-2" } }],
    ["a proof that is null", { ...TO_NODE, prove: null }],
    ["a proof of another kind", { ...TO_NODE, prove: { ...MACHINE, kind: "MachineSet" } }],
    ["a key more in the proof", { ...TO_NODE, prove: { ...MACHINE, token: "t" } }],
    ["a field of a pool in the proof of a Machine", { ...TO_NODE, prove: { ...MACHINE, nodeUid: "u" } }],
    ["a field of a Machine in the proof of a pool", { ...TO_NODE, prove: { ...POOL, providerID: "p" } }],
    ["a provider ID that is no text", { ...TO_NODE, prove: { ...MACHINE, providerID: { id: "p" } } }],
    ["a uid of a Node that is no text", { ...TO_NODE, prove: { ...POOL, nodeUid: 1 } }],
    ["a proof with no Cluster", { ...TO_NODE, prove: { ...MACHINE, cluster: undefined } }],
    ["a proof whose owner is a path", { ...TO_NODE, prove: { ...MACHINE, name: "../x" } }],
    [
      "a proof whose Cluster is a path",
      { ...TO_NODE, prove: { ...MACHINE, cluster: { namespace: "default", name: "../x" } } },
    ],
    [
      "a key more in the Cluster of a proof",
      { ...TO_NODE, prove: { ...MACHINE, cluster: { ...MACHINE.cluster, server: "s" } } },
    ],
  ])("is not that of a message with %s", (_what, message) => {
    expect(isVisit(message)).toBe(false);
  });
});

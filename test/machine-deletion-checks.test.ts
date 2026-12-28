/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pure parts of the steps of the deletion of a Machine (SPEC-0021, "Tests"), against the files of the fixtures and
// with no cluster: the objects of the steps, the requests that they name, the conditions that they write and what they
// read back.

import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../e2e/scripts/fixtures.mts";
import { namedWrites } from "../integration/__tests__/actions-objects";
import {
  conditionOf,
  DELETION_POLICY,
  DELETION_POLICY_WORDS,
  deletionOf,
  deletionPolicyObjects,
  deletionReviewOf,
  isRunning,
  linesNotSaid,
  MACHINE_DELETE,
  MACHINE_STATES,
  MACHINES_NAMESPACE,
  machinePathOf,
  machineStepObjects,
  machinesOf,
  membersNotSettled,
  newMachines,
  oneLetterWrong,
  STEP_CLUSTERS,
  STEP_MACHINES,
  withCondition,
} from "../integration/__tests__/machine-deletion-checks";
import * as toolbar from "../src/renderer/details/machine-toolbar";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

const objects = machineStepObjects(
  MACHINE_STATES.map((state) => readFixtureSet(path.resolve(import.meta.dirname, "..", FIXTURES_FOLDER, state))),
);
const MACHINE = { namespace: "ns", name: "worker-0" };
const FRAME = "https://0123abcd.renderer.freelens.app";
const AT = "2026-01-01T00:00:00Z";

function machine(name: string, given: Partial<KubeObject["metadata"]> = {}, status: Record<string, unknown> = {}) {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { name, uid: `uid-${name}`, ...given },
    status,
  } as KubeObject;
}

const ownedBy = (kind: string, name: string, controller = true) => ({
  ownerReferences: [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind, name, uid: `uid-${name}`, controller }],
});

describe("the objects of the steps", () => {
  it("are in a namespace of their own, each object once", () => {
    const keys = objects.map(({ apiVersion, kind, metadata }) => `${apiVersion} ${kind} ${metadata.name}`);

    expect(ownNamespaceProblem(MACHINES_NAMESPACE)).toBeUndefined();
    expect(new Set(objects.map(({ metadata }) => metadata.namespace))).toEqual(new Set([MACHINES_NAMESPACE]));
    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
  });

  it("take an object that two states name from the first of them", () => {
    const first = { ...machine("a"), spec: { from: "first" } };
    const second = { ...machine("a"), spec: { from: "second" } };

    expect(
      machineStepObjects([[first], [second, machine("b")]]).map(({ metadata, spec }) => [metadata.name, spec]),
    ).toEqual([
      ["a", { from: "first" }],
      ["b", undefined],
    ]);
  });

  it("hold every Machine and every Cluster that a step names, and none of those Machines is being deleted", () => {
    const named = (kind: string, names: readonly string[]) =>
      names.map((name) => objects.filter((object) => object.kind === kind && object.metadata.name === name).length);

    expect(named("Machine", Object.values(STEP_MACHINES))).toEqual(Object.values(STEP_MACHINES).map(() => 1));
    expect(named("Cluster", Object.values(STEP_CLUSTERS))).toEqual([1, 1]);
    for (const name of Object.values(STEP_MACHINES)) {
      expect(objects.find(({ metadata }) => metadata.name === name)?.metadata.deletionTimestamp, name).toBeUndefined();
    }
  });

  it("have the three members of scenario 3, one alone with its etcd False", () => {
    const etcd = (name: string) =>
      conditionOf(
        objects.find((object) => object.kind === "Machine" && object.metadata.name === name) as KubeObject,
        "EtcdMemberHealthy",
      );

    expect([STEP_MACHINES.member, STEP_MACHINES.other, STEP_MACHINES.unhealthy].map(etcd)).toEqual([
      "True",
      "True",
      "False",
    ]);
  });
});

describe("the ids and the words of the steps", () => {
  it("are those of the toolbar", () => {
    expect(MACHINE_DELETE).toBe(toolbar.MACHINE_DELETE);
  });

  it("have a name of one Machine that is wrong in its last letter alone, whatever that letter is", () => {
    expect([oneLetterWrong("worker-a"), oneLetterWrong("worker-x")]).toEqual(["worker-x", "worker-y"]);
  });

  it("find the lines that a confirmation does not say, whatever its spaces", () => {
    expect(linesNotSaid("DELETE  Machine\n ns/a. It goes.", ["DELETE Machine ns/a", "It stays.", "It goes."])).toEqual([
      "It stays.",
    ]);
  });
});

describe("the policy of D5", () => {
  it("refuses the DELETE of one Machine by the object that goes, in the namespace of the steps alone", () => {
    const [policy, binding] = deletionPolicyObjects("worker-0");

    expect(policy.spec).toMatchObject({
      matchConstraints: { resourceRules: [{ operations: ["DELETE"], resources: ["machines"] }] },
      validations: [{ expression: 'oldObject.metadata.name != "worker-0"', message: DELETION_POLICY_WORDS }],
    });
    expect(binding.spec).toEqual({
      policyName: DELETION_POLICY,
      validationActions: ["Deny"],
      matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": MACHINES_NAMESPACE } } },
    });
    expect([policy.metadata.name, binding.metadata.name]).toEqual([DELETION_POLICY, DELETION_POLICY]);
  });
});

describe("the requests that a step names", () => {
  it("ask once for the verb delete on that Machine", () => {
    expect(deletionReviewOf(MACHINE)).toEqual({
      method: "POST",
      path: "/api-kube/apis/authorization.k8s.io/v1/selfsubjectaccessreviews",
      query: "",
      body: {
        apiVersion: "authorization.k8s.io/v1",
        kind: "SelfSubjectAccessReview",
        spec: {
          resourceAttributes: {
            verb: "delete",
            group: "cluster.x-k8s.io",
            resource: "machines",
            namespace: "ns",
            name: "worker-0",
          },
        },
      },
    });
  });

  it("delete with the policy and the uid in the body, whole, and nothing in the query (K1)", () => {
    expect(deletionOf(MACHINE, "uid-0")).toEqual({
      method: "DELETE",
      path: "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/ns/machines/worker-0",
      query: "",
      body: {
        kind: "DeleteOptions",
        apiVersion: "v1",
        propagationPolicy: "Background",
        preconditions: { uid: "uid-0" },
      },
    });
  });

  it("differ from a DELETE of the frame that has a query, another uid or a dry run", () => {
    const { body } = deletionOf(MACHINE, "uid-0");
    const sent = (query: string, given: unknown) =>
      namedWrites([
        { method: "DELETE", url: `${FRAME}/api-kube${machinePathOf(MACHINE)}${query}`, body: JSON.stringify(given) },
      ]);

    expect(sent("", body)).toEqual([deletionOf(MACHINE, "uid-0")]);
    expect(sent("?propagationPolicy=Background", body)).not.toEqual([deletionOf(MACHINE, "uid-0")]);
    expect(sent("", { ...(body as object), preconditions: { uid: "uid-1" } })).not.toEqual([
      deletionOf(MACHINE, "uid-0"),
    ]);
    expect(sent("", { ...(body as object), dryRun: ["All"] })).not.toEqual([deletionOf(MACHINE, "uid-0")]);
  });
});

describe("a condition that a step writes", () => {
  const read = machine("m", {}, { conditions: [{ type: "Ready", status: "True" }, { type: "EtcdMemberHealthy" }] });
  const value = (type: string, status: string, reason: string) => ({
    type,
    status,
    reason,
    message: "Written by a test of the deletions.",
    lastTransitionTime: AT,
  });

  it("takes the place of the one of its type, whole, once the uid and the type of that place are tested", () => {
    expect(withCondition(read, "EtcdMemberHealthy", "False", "NotHealthy", AT)).toEqual([
      { op: "test", path: "/metadata/uid", value: "uid-m" },
      { op: "test", path: "/status/conditions/1/type", value: "EtcdMemberHealthy" },
      { op: "replace", path: "/status/conditions/1", value: value("EtcdMemberHealthy", "False", "NotHealthy") },
    ]);
  });

  it("goes after the others where there is none of its type", () => {
    expect(withCondition(read, "Deleting", "True", "WaitingForPreTerminateHook", AT)).toEqual([
      { op: "test", path: "/metadata/uid", value: "uid-m" },
      { op: "add", path: "/status/conditions/-", value: value("Deleting", "True", "WaitingForPreTerminateHook") },
    ]);
  });

  it("has a time in whole seconds, as the API server takes it", () => {
    const [, , replaced] = withCondition(read, "Ready", "Unknown", "Reason") as { value: Record<string, string> }[];

    expect(replaced.value.lastTransitionTime).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  });

  it("is refused for a Machine with no uid or no conditions", () => {
    expect(() => withCondition(machine("m"), "Ready", "True", "Reason", AT)).toThrow("The Machine m has no conditions");
    expect(() =>
      withCondition(machine("m", { uid: undefined }, { conditions: [] }), "Ready", "True", "Reason", AT),
    ).toThrow("The Machine m has no uid");
  });

  it("is read back by its type, and as undefined where it is not written", () => {
    expect([conditionOf(read, "Ready"), conditionOf(read, "Deleting"), conditionOf(machine("m"), "Ready")]).toEqual([
      "True",
      undefined,
      undefined,
    ]);
  });
});

describe("what the steps on the real project read", () => {
  const running = { phase: "Running" };

  it("are the Machines that an owner controls, by its uid or its name, but those being deleted", () => {
    const machines = [
      machine("a", ownedBy("MachineSet", "set")),
      machine("b", { ...ownedBy("MachineSet", "set"), deletionTimestamp: AT }),
      machine("c", ownedBy("MachineSet", "other")),
      machine("d", ownedBy("MachinePool", "set")),
      machine("e", ownedBy("MachineSet", "set", false)),
      machine("f"),
    ];
    const names = (kind: string, owner: string) =>
      machinesOf(machines, kind, owner).map(({ metadata }) => metadata.name);

    expect(names("MachineSet", "uid-set")).toEqual(["a"]);
    expect(names("MachineSet", "set")).toEqual(["a"]);
    expect(names("MachinePool", "set")).toEqual(["d"]);
  });

  it("tell a Machine that came by its uid, also under a name that was there", () => {
    const before = [machine("a"), machine("b")];

    expect(newMachines(before, [machine("b")])).toEqual([]);
    expect(newMachines(before, [machine("c"), machine("b"), machine("a", { uid: "uid-again" })])).toEqual(["a", "c"]);
  });

  it("tell a Machine that is Running, and nothing of one being deleted", () => {
    expect(isRunning(machine("a", {}, running))).toBe(true);
    expect(isRunning(machine("a", {}, { phase: "Provisioned" }))).toBe(false);
    expect(isRunning(machine("a", { deletionTimestamp: AT }, running))).toBe(false);
  });

  it("say what a control plane misses to have its members again, a Machine being deleted counted", () => {
    const owned = ownedBy("KubeadmControlPlane", "kcp");
    const conditions = (etcd: string) => [
      { type: "Available", status: "True" },
      { type: "EtcdClusterHealthy", status: etcd },
    ];
    const plane = (replicas: number, available: number, etcd: string) =>
      ({
        apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
        kind: "KubeadmControlPlane",
        metadata: { name: "kcp", uid: "uid-kcp" },
        spec: { replicas },
        status: { replicas, availableReplicas: available, conditions: conditions(etcd) },
      }) as KubeObject;
    const three = ["a", "b", "c"].map((name) => machine(name, owned, running));

    expect(membersNotSettled([...three, machine("worker", {}, running)], plane(3, 3, "True"), 3)).toEqual([]);
    expect(membersNotSettled(three, plane(3, 2, "Unknown"), 3)).toEqual([
      "it says 2 available",
      "EtcdClusterHealthy is Unknown",
    ]);
    expect(
      membersNotSettled([...three, machine("d", { ...owned, deletionTimestamp: AT }, running)], plane(3, 3, "True"), 3),
    ).toEqual(["4 Machines, not 3"]);
    expect(membersNotSettled(three, plane(3, 3, "True"), 1)).toEqual([
      "3 Machines, not 1",
      "3 Machines Running, not 1",
      "it asks for 3",
      "it says 3 replicas",
      "it says 3 available",
    ]);
  });
});

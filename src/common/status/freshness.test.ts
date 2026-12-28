// The marks of freshness (SPEC-0003, "Tests", "Unit", and "Freshness"; P19, P24, P25; SPEC-0001, H1): a pause from
// the condition, from the annotation with the value "false" and from `spec.paused` of the Cluster, for a kind that
// honours both and for each of the three that honour only the annotation; an IPAddressClaim paused by its Cluster;
// a kind of the operator with the annotation; an older generation from the status and from the condition that sums
// an object up, and none judged without either; a controller available, not available and unknown; a workload
// cluster that cannot be reached after the initialization of its control plane, and before it. The objects come
// from the fixtures of SPEC-0002 (test/status-objects.ts); a case that changes one says what it changes.

import { describe, expect, it } from "vitest";
import { fixtureSet } from "../../../test/fixture-sets";
import {
  CAPTURE,
  contextOf,
  healthy,
  machinePools,
  noStatus,
  paused,
  provisioning,
  remediation,
  rollingOut,
  scalingUp,
  withCondition,
  withMetadata,
  withoutCondition,
  withoutStatus,
  withSpec,
  withStatus,
} from "../../../test/status-objects";
import { nameOf, ObjectSet } from "../../../test/status-views";
import { statusOf } from "./index";

import type { FreshnessMark, KubeObjectData, Note, StatusContext } from "./index";

function marksOf(object: KubeObjectData, context: StatusContext = contextOf()): readonly FreshnessMark[] {
  return statusOf(object, context).freshness;
}

function causesOf(object: KubeObjectData, context?: StatusContext): string[] {
  return marksOf(object, context).map((mark) => mark.cause);
}

function notesOf(object: KubeObjectData, context: StatusContext = contextOf()): readonly Note[] {
  return statusOf(object, context).notes;
}

const pausedByAnnotation = { "cluster.x-k8s.io/paused": "false" };
// The Cluster of healthy paused by its field, as `clusterctl move` pauses one, with no condition written yet.
const pausedCluster = withSpec(healthy.cluster, { paused: true });

// An ExtensionConfig and an IPAddressClaim with a status, written from the schemas of the release, since no captured set
// has one: the kind of the first has no namespace, and no capture makes a claim that a provider answers (SPEC-0002).
// This claim names the Cluster of healthy.
const extensionConfig = {
  apiVersion: "runtime.cluster.x-k8s.io/v1beta2",
  kind: "ExtensionConfig",
  metadata: { name: "test-extension", generation: 2, creationTimestamp: "2025-12-31T23:58:00Z" },
  spec: {},
  status: {
    conditions: [
      {
        type: "Discovered",
        status: "True",
        observedGeneration: 1,
        lastTransitionTime: "2025-12-31T23:58:10Z",
        reason: "Discovered",
        message: "",
      },
    ],
  },
};
const ipAddressClaim = withStatus(
  withMetadata(withSpec(noStatus.ipAddressClaim, { clusterName: "freelens-capi-healthy" }), { generation: 2 }),
  {
    conditions: [
      {
        type: "Ready",
        status: "True",
        observedGeneration: 1,
        lastTransitionTime: "2025-12-31T23:59:58Z",
        reason: "Ready",
        message: "",
      },
    ],
    addressRef: { name: "freelens-capi-no-status" },
  },
);

describe("Paused", () => {
  it("is read from the condition, since its transition", () => {
    expect(marksOf(paused.cluster)).toEqual([
      {
        cause: "Paused",
        since: { state: "accepted", text: "2025-12-31T23:59:45Z", instant: Date.UTC(2025, 11, 31, 23, 59, 45) },
        topologiesHeld: false,
      },
    ]);
    expect(causesOf(paused.workerMachine, contextOf({ cluster: paused.cluster }))).toEqual(["Paused"]);
  });

  it("is read from the annotation by its presence, its value false included, with no time", () => {
    const machine = withMetadata(healthy.workerMachine, { annotations: pausedByAnnotation });

    expect(marksOf(machine, contextOf({ cluster: healthy.cluster }))).toEqual([
      { cause: "Paused", since: undefined, topologiesHeld: false },
    ]);
  });

  it("is read from spec.paused of the Cluster, for a kind that honours both", () => {
    expect(marksOf(healthy.workerMachine, contextOf({ cluster: pausedCluster }))).toEqual([
      { cause: "Paused", since: undefined, topologiesHeld: false },
    ]);
    expect(causesOf(healthy.kubeadmControlPlane, contextOf({ cluster: pausedCluster }))).toEqual(["Paused"]);
    expect(causesOf(pausedCluster)).toEqual(["Paused"]);
  });

  it.each([
    ["a MachineSet", healthy.machineSet, {}],
    ["a MachineDeployment", healthy.machineDeployment, {}],
    ["a MachinePool", machinePools.machinePool, {}],
    ["a MachineHealthCheck", healthy.machineHealthCheck, {}],
    ["a KubeadmConfig", healthy.kubeadmConfig, {}],
    ["an infrastructure cluster", healthy.devCluster, { role: "infrastructure-cluster" }],
    ["an infrastructure machine", healthy.devMachine, { role: "infrastructure-machine" }],
    ["an infrastructure machine pool", machinePools.devMachinePool, { role: "infrastructure-machine-pool" }],
    ["a control plane of a provider", healthy.devCluster, { role: "control-plane" }],
  ] as const)("is read from spec.paused of the Cluster for %s too", (_, object, role) => {
    const context = (cluster: KubeObjectData) =>
      contextOf({ ...role, provider: "infrastructure-docker", cluster: cluster as never });

    expect(causesOf(object as KubeObjectData, context(pausedCluster))).toContain("Paused");
    expect(causesOf(object as KubeObjectData, context(healthy.cluster))).not.toContain("Paused");
  });

  it.each([
    ["a ClusterClass", healthy.clusterClass],
    ["a ClusterResourceSet", healthy.clusterResourceSet],
    ["an ExtensionConfig", withMetadata(extensionConfig, { generation: 1 })],
  ])("is read for %s from its own annotation alone, never from its Cluster", (_, object) => {
    const annotated = withMetadata(object, { annotations: pausedByAnnotation });

    expect(causesOf(annotated, contextOf({ cluster: healthy.cluster }))).toEqual(["Paused"]);
    expect(causesOf(object, contextOf({ cluster: pausedCluster }))).toEqual([]);
  });

  it("follows the ClusterClass and the ClusterResourceSet of a paused Cluster, which report Paused False", () => {
    expect(causesOf(paused.clusterClass, contextOf({ cluster: paused.cluster }))).toEqual([]);
    expect(causesOf(paused.clusterResourceSet, contextOf({ cluster: paused.cluster }))).toEqual([]);
  });

  it("is not requested of an IPAddressClaim that names no Cluster, which needs none, its tone included", () => {
    // The claim above, Unhealthy, so that its tone reads what it takes, with no Cluster named: its
    // `spec.clusterName` unset, then empty.
    const unhealthy = withCondition(ipAddressClaim, "Ready", { status: "False", reason: "PoolExhausted" });

    for (const clusterName of [undefined, ""]) {
      const status = statusOf(
        withSpec(unhealthy, { clusterName }),
        contextOf({ provider: "ipam-test", controllers: {} }),
      );

      expect(status.health.health).toBe("Unhealthy");
      expect(status.freshness.map((mark) => mark.cause)).not.toContain("Paused");
      expect(status.notes).not.toContainEqual({ code: "input-not-given", input: "cluster" });
    }
    expect(notesOf(unhealthy, contextOf({ provider: "ipam-test", controllers: {} }))).toContainEqual({
      code: "input-not-given",
      input: "cluster",
    });
  });

  it("is read for an IPAddressClaim that names its Cluster by the label alone (SPEC-0015, P5)", () => {
    const labelled = withMetadata(withSpec(ipAddressClaim, { clusterName: undefined }), {
      labels: { "cluster.x-k8s.io/cluster-name": "freelens-capi-healthy" },
    });
    const context = (cluster?: KubeObjectData) => contextOf({ cluster: cluster as never, provider: "ipam-test" });

    expect(causesOf(labelled, context(pausedCluster))).toContain("Paused");
    expect(causesOf(labelled, context(withMetadata(healthy.cluster, { annotations: pausedByAnnotation })))).toContain(
      "Paused",
    );
    expect(causesOf(labelled, context(healthy.cluster))).not.toContain("Paused");
    expect(notesOf(labelled, context())).toContainEqual({ code: "input-not-given", input: "cluster" });
  });

  it("is not read for an IPAddressClaim from a Cluster that its label names and its field does not (SPEC-0015, P5)", () => {
    const claimOf = (clusterName: unknown) =>
      withMetadata(withSpec(ipAddressClaim, { clusterName }), {
        labels: { "cluster.x-k8s.io/cluster-name": "freelens-capi-healthy" },
      });
    const context = contextOf({ cluster: pausedCluster as never, provider: "ipam-test" });
    const notGiven = { code: "input-not-given", input: "cluster" };

    expect(causesOf(claimOf("another"), context)).not.toContain("Paused");
    expect(notesOf(claimOf("another"), context)).toContainEqual(notGiven);
    // The same claim with one name, and with a field that is not text, which cannot be compared.
    for (const clusterName of ["freelens-capi-healthy", undefined, 5]) {
      expect(causesOf(claimOf(clusterName), context), String(clusterName)).toContain("Paused");
      expect(notesOf(claimOf(clusterName), context), String(clusterName)).not.toContainEqual(notGiven);
    }
  });

  it("is read for an IPAddressClaim from the annotation of its Cluster, and not from its own", () => {
    const context = (cluster: KubeObjectData) => contextOf({ cluster: cluster as never, provider: "ipam-test" });
    const annotatedCluster = withMetadata(healthy.cluster, { annotations: pausedByAnnotation });
    const annotatedClaim = withMetadata(ipAddressClaim, { annotations: pausedByAnnotation });

    expect(causesOf(ipAddressClaim, context(annotatedCluster))).toContain("Paused");
    expect(causesOf(ipAddressClaim, context(pausedCluster))).toContain("Paused");
    expect(causesOf(annotatedClaim, context(healthy.cluster))).not.toContain("Paused");
  });

  it("pauses a Cluster by its own annotation, and not its objects (SPEC-0001, R4.57)", () => {
    const annotatedCluster = withMetadata(healthy.cluster, { annotations: pausedByAnnotation });

    expect(causesOf(annotatedCluster)).toEqual(["Paused"]);
    expect(causesOf(healthy.workerMachine, contextOf({ cluster: annotatedCluster }))).toEqual([]);
  });

  it("is never read for a kind of the operator from the annotation, which the operator does not read", () => {
    const operator = {
      apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
      kind: "InfrastructureProvider",
      metadata: { name: "docker", namespace: "capd-system", annotations: pausedByAnnotation },
      spec: { version: "v1.14.4" },
      status: { conditions: [], installedVersion: "v1.14.4" },
    };

    expect(causesOf(operator, contextOf({ cluster: pausedCluster }))).toEqual([]);
  });

  it("is read for the bootstrap config of a provider as for an infrastructure machine", () => {
    // The fixtures have no bootstrap provider other than kubeadm: the DevMachine of healthy read with that role.
    const context = (cluster: KubeObjectData) =>
      contextOf({ role: "bootstrap-config", provider: "infrastructure-docker", cluster: cluster as never });

    expect(causesOf(healthy.devMachine, context(pausedCluster))).toEqual(["Paused"]);
    expect(causesOf(healthy.devMachine, context(healthy.cluster))).toEqual([]);
  });

  it("is read for a remediation request from its condition alone", () => {
    const context = contextOf({
      role: "remediation-request",
      provider: "infrastructure-docker",
      cluster: pausedCluster,
    });

    expect(causesOf(healthy.devMachine, context)).toEqual([]);
    expect(
      causesOf(paused.devCluster, contextOf({ role: "remediation-request", provider: "infrastructure-docker" })),
    ).toEqual(["Paused"]);
  });

  it("notes annotations and a spec.paused of the wrong type, and marks no pause on no evidence", () => {
    const annotated = withMetadata(healthy.workerMachine, { annotations: "cluster.x-k8s.io/paused" });
    const oddCluster = withSpec(healthy.cluster, { paused: "yes" });

    expect(causesOf(annotated, contextOf({ cluster: healthy.cluster }))).toEqual([]);
    expect(notesOf(annotated, contextOf({ cluster: healthy.cluster }))).toEqual([
      { code: "field-unreadable", field: "metadata.annotations" },
    ]);
    expect(causesOf(healthy.workerMachine, contextOf({ cluster: oddCluster }))).toEqual([]);
    expect(notesOf(healthy.workerMachine, contextOf({ cluster: oddCluster }))).toEqual([
      { code: "field-unreadable", field: "cluster.spec.paused" },
    ]);
  });

  it("notes a Cluster that the view did not give, when nothing else says the object is paused", () => {
    // The KubeadmConfig of healthy, whose conditions do not follow the workload cluster, paused: its `Paused`
    // changed to `True`.
    const pausedConfig = withCondition(healthy.kubeadmConfig, "Paused", { status: "True", reason: "Paused" });

    expect(notesOf(healthy.kubeadmConfig, contextOf())).toEqual([{ code: "input-not-given", input: "cluster" }]);
    expect(notesOf(pausedConfig, contextOf())).toEqual([]);
  });
});

describe("Older generation", () => {
  it("is read from the status, with no time", () => {
    // The Machine of provisioning is at generation 2, and its status observed generation 1.
    expect(marksOf(provisioning.controlPlaneMachine, contextOf({ cluster: provisioning.cluster }))).toEqual([
      { cause: "Older generation", generation: 2, observedGeneration: 1, topologiesHeld: false },
    ]);
    expect(causesOf(healthy.workerMachine, contextOf({ cluster: healthy.cluster }))).toEqual([]);
  });

  it("is read from the condition that sums up an ExtensionConfig and an IPAddressClaim", () => {
    expect(marksOf(extensionConfig)).toEqual([
      { cause: "Older generation", generation: 2, observedGeneration: 1, topologiesHeld: false },
    ]);
    expect(marksOf(ipAddressClaim, contextOf({ cluster: healthy.cluster, provider: "ipam-test" }))).toEqual([
      { cause: "Older generation", generation: 2, observedGeneration: 1, topologiesHeld: false },
    ]);
  });

  it("is not judged without the generation of the status or of the summary", () => {
    const noObserved = withStatus(provisioning.controlPlaneMachine, { observedGeneration: undefined });
    const noCondition = withStatus(extensionConfig, { conditions: [] });

    expect(causesOf(noObserved, contextOf({ cluster: provisioning.cluster }))).toEqual([]);
    expect(causesOf(noCondition)).toEqual([]);
    expect(causesOf(withMetadata(provisioning.controlPlaneMachine, { generation: undefined }))).not.toContain(
      "Older generation",
    );
  });

  it("is read for an object of a provider from its status, else from the condition that sums it up", () => {
    const context = contextOf({
      role: "infrastructure-machine",
      provider: "infrastructure-docker",
      cluster: healthy.cluster,
    });
    // The DevMachine of healthy keeps no status.observedGeneration and its `Ready` is at its generation, 2.
    const olderReady = withCondition(healthy.devMachine, "Ready", { observedGeneration: 1 });

    expect(causesOf(healthy.devMachine, context)).toEqual([]);
    expect(causesOf(olderReady, context)).toEqual(["Older generation"]);
    expect(causesOf(withStatus(olderReady, { observedGeneration: 2 }), context)).toEqual([]);
  });

  it("says, for a ClusterClass, that the topology of its Clusters is held (P8)", () => {
    const changed = withMetadata(healthy.clusterClass, { generation: 2 });

    expect(marksOf(changed)).toEqual([
      { cause: "Older generation", generation: 2, observedGeneration: 1, topologiesHeld: true },
    ]);
    expect(statusOf(changed, contextOf()).health.health).toBe("Healthy");
  });

  describe("for a ClusterClass whose status holds no generation, since no reconcile of it succeeded (P8)", () => {
    // The class of healthy as its controller writes it when a template of its first generation is missing.
    const never = withCondition(
      withStatus(healthy.clusterClass, { observedGeneration: undefined }),
      "RefVersionsUpToDate",
      {
        status: "Unknown",
        reason: "InternalError",
      },
    );

    it("is read as observed at 0, and holds the topology of its Clusters", () => {
      expect(marksOf(never)).toEqual([
        { cause: "Older generation", generation: 1, observedGeneration: 0, topologiesHeld: true },
      ]);
      expect(statusOf(never, contextOf()).health.health).toBe("Healthy");
    });

    it("is said by the mark Paused while the class is paused", () => {
      const held = withCondition(never, "Paused", { status: "True", reason: "Paused" });

      expect(marksOf(held)).toMatchObject([{ cause: "Paused", topologiesHeld: true }]);
    });

    it("marks nothing while the class has no status, nor with a generation of the wrong type, which is noted", () => {
      expect(marksOf(withoutStatus(never))).toEqual([]);
      expect(marksOf(withStatus(never, { observedGeneration: "1" }))).toEqual([]);
      expect(notesOf(withStatus(never, { observedGeneration: "1" }))).toContainEqual({
        code: "field-unreadable",
        field: "status.observedGeneration",
      });
    });
  });

  it("is not marked while the object is paused: the pause is its own cause", () => {
    // The Cluster of paused is at generation 2 and observed 1, since its controller stopped at the pause.
    expect(causesOf(paused.cluster)).toEqual(["Paused"]);
    expect(causesOf(withSpec(paused.cluster, { paused: false }))).toEqual(["Paused"]);
    // Once resumed, before its controller observes the generation again: `spec.paused` and `Paused` changed.
    const resumed = withCondition(withSpec(paused.cluster, { paused: false }), "Paused", {
      status: "False",
      reason: "NotPaused",
    });

    expect(causesOf(resumed)).toEqual(["Older generation"]);
  });

  it("is not read while the object is paused, so a generation of the wrong type is not noted then", () => {
    // The Machine of healthy with its `status.observedGeneration` of the wrong type, paused by its Cluster.
    const odd = withStatus(healthy.workerMachine, { observedGeneration: "2" });
    const note = { code: "field-unreadable", field: "status.observedGeneration" };

    expect(notesOf(odd, contextOf({ cluster: pausedCluster }))).not.toContainEqual(note);
    expect(notesOf(odd, contextOf({ cluster: healthy.cluster }))).toContainEqual(note);
  });
});

describe("Controller not available (P24)", () => {
  const context = (controllers: StatusContext["controllers"]) => contextOf({ cluster: healthy.cluster, controllers });

  it("marks nothing and notes nothing when the controller is available", () => {
    expect(marksOf(healthy.workerMachine, context({ "cluster-api": { available: true } }))).toEqual([]);
    expect(notesOf(healthy.workerMachine, context({ "cluster-api": { available: true } }))).toEqual([]);
  });

  it("marks a controller that is not available, since its last change", () => {
    const controllers = { "cluster-api": { available: false, since: "2025-12-31T23:59:30Z" } };

    expect(marksOf(healthy.workerMachine, context(controllers))).toEqual([
      {
        cause: "Controller not available",
        provider: "cluster-api",
        since: { state: "accepted", text: "2025-12-31T23:59:30Z", instant: Date.UTC(2025, 11, 31, 23, 59, 30) },
      },
    ]);
  });

  it("carries the reason that `controllers` gives, beside its provider and its time (SPEC-0006, P10)", () => {
    const controllers = {
      "cluster-api": { available: false, since: "2025-12-31T23:59:30Z", reason: "MinimumReplicasUnavailable" },
    };

    expect(marksOf(healthy.workerMachine, context(controllers))).toEqual([
      {
        cause: "Controller not available",
        provider: "cluster-api",
        since: { state: "accepted", text: "2025-12-31T23:59:30Z", instant: Date.UTC(2025, 11, 31, 23, 59, 30) },
        reason: "MinimumReplicasUnavailable",
      },
    ]);
    expect(
      marksOf(healthy.workerMachine, context({ "cluster-api": { available: false, reason: "no replica runs" } })),
    ).toEqual([
      {
        cause: "Controller not available",
        provider: "cluster-api",
        since: { state: "absent" },
        reason: "no replica runs",
      },
    ]);
  });

  it("gives a mark with no reason for an entry with none, as a context built before SPEC-0006 does, and the reason changes no other rule", () => {
    const without = { "cluster-api": { available: false, since: "2025-12-31T23:59:30Z" } };
    const withReason = { "cluster-api": { ...without["cluster-api"], reason: "MinimumReplicasUnavailable" } };
    const marked = marksOf(healthy.workerMachine, context(without));

    expect(marked).toHaveLength(1);
    expect(Object.hasOwn(marked[0] ?? {}, "reason")).toBe(false);
    for (const object of [healthy.cluster, healthy.workerMachine, healthy.machineDeployment]) {
      const one = statusOf(object, context(without));
      const other = statusOf(object, context(withReason));

      expect([other.health, other.activities, other.notes, other.freshness.map((mark) => mark.cause)]).toEqual([
        one.health,
        one.activities,
        one.notes,
        one.freshness.map((mark) => mark.cause),
      ]);
    }
  });

  it("notes a controller whose availability is unknown or not given, and marks nothing", () => {
    expect(marksOf(healthy.workerMachine, context({ "cluster-api": { available: "unknown" } }))).toEqual([]);
    expect(notesOf(healthy.workerMachine, context({ "cluster-api": { available: "unknown" } }))).toEqual([
      { code: "controller-unknown", provider: "cluster-api" },
    ]);
    expect(notesOf(healthy.workerMachine, context({}))).toEqual([
      { code: "controller-unknown", provider: "cluster-api" },
    ]);
    expect(notesOf(healthy.workerMachine, context(undefined))).toEqual([
      { code: "input-not-given", input: "controllers" },
    ]);
  });

  it.each([
    ["a Cluster", "cluster-api", healthy.cluster],
    ["a ClusterClass", "cluster-api", healthy.clusterClass],
    ["a MachineDeployment", "cluster-api", healthy.machineDeployment],
    ["a MachineHealthCheck", "cluster-api", healthy.machineHealthCheck],
    ["a ClusterResourceSet", "cluster-api", healthy.clusterResourceSet],
    ["a KubeadmControlPlane", "control-plane-kubeadm", healthy.kubeadmControlPlane],
    ["a KubeadmConfig", "bootstrap-kubeadm", healthy.kubeadmConfig],
  ])("reads %s as served by the provider %s", (_, provider, object) => {
    expect(causesOf(object, context({ [provider]: { available: false } }))).toContain("Controller not available");
  });

  it("reads an object of a provider and an IPAddressClaim as served by the provider the view gives", () => {
    const controllers = { "infrastructure-docker": { available: false }, "ipam-test": { available: false } };

    expect(
      causesOf(
        healthy.devCluster,
        contextOf({ role: "infrastructure-cluster", provider: "infrastructure-docker", controllers }),
      ),
    ).toEqual(["Controller not available"]);
    expect(
      causesOf(ipAddressClaim, contextOf({ cluster: healthy.cluster, provider: "ipam-test", controllers })),
    ).toContain("Controller not available");
    expect(notesOf(healthy.devCluster, contextOf({ role: "infrastructure-cluster" }))).toContainEqual({
      code: "input-not-given",
      input: "provider",
    });
  });

  it("reads no provider for a kind of the operator, and notes nothing", () => {
    const operator = {
      apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
      kind: "CoreProvider",
      metadata: { name: "cluster-api", namespace: "capi-system" },
      spec: { version: "v1.14.4" },
      status: { conditions: [], installedVersion: "v1.14.4" },
    };

    expect(statusOf(operator, context({})).notes).toEqual([]);
  });
});

describe("Workload cluster unreachable (P25)", () => {
  // The Cluster of healthy with its probe changed to `False`, after its control plane was initialized.
  const unreachable = withCondition(healthy.cluster, "RemoteConnectionProbe", {
    status: "False",
    reason: "ProbeFailed",
    lastTransitionTime: "2025-12-31T23:59:50Z",
  });
  const context = contextOf({ cluster: unreachable });

  it.each([
    ["a Machine", healthy.workerMachine],
    ["a MachineSet", healthy.machineSet],
    ["a MachineDeployment", healthy.machineDeployment],
    ["a MachinePool", machinePools.machinePool],
    ["the control plane", healthy.kubeadmControlPlane],
    ["a MachineHealthCheck", healthy.machineHealthCheck],
  ])("marks %s of the Cluster, since the probe turned False", (_, object) => {
    expect(marksOf(object, context)).toEqual([
      {
        cause: "Workload cluster unreachable",
        since: { state: "accepted", text: "2025-12-31T23:59:50Z", instant: Date.UTC(2025, 11, 31, 23, 59, 50) },
      },
    ]);
  });

  it("marks a control plane of a provider, and no other object of a provider", () => {
    const provider = { provider: "infrastructure-docker", cluster: unreachable };

    expect(causesOf(scalingUp.kubeadmControlPlane, contextOf(provider))).toEqual(["Workload cluster unreachable"]);
    expect(causesOf(healthy.devCluster, contextOf({ ...provider, role: "control-plane" }))).toEqual([
      "Workload cluster unreachable",
    ]);
    expect(causesOf(healthy.devMachine, contextOf({ ...provider, role: "infrastructure-machine" }))).toEqual([]);
  });

  it("does not mark the Cluster itself, nor a kind whose conditions do not follow the workload cluster", () => {
    expect(causesOf(unreachable)).toEqual([]);
    expect(causesOf(healthy.kubeadmConfig, context)).toEqual([]);
    expect(causesOf(healthy.clusterResourceSet, context)).toEqual([]);
  });

  it("marks nothing while the probe is False before the control plane is initialized", () => {
    // The Cluster of provisioning, whose probe has been False since its creation.
    expect(causesOf(provisioning.kubeadmControlPlane, contextOf({ cluster: provisioning.cluster }))).toEqual([]);
    expect(causesOf(provisioning.workerMachine, contextOf({ cluster: provisioning.cluster }))).toEqual([]);
  });

  it("marks nothing for a Cluster whose probe is True, and notes a Cluster that the view did not give", () => {
    expect(causesOf(rollingOut.newMachine, contextOf({ cluster: rollingOut.cluster }))).toEqual([]);
    expect(notesOf(remediation.deferredMachine, contextOf())).toContainEqual({
      code: "input-not-given",
      input: "cluster",
    });
  });
});

describe("a kind with no status, and an object with no status yet", () => {
  it("marks nothing for a kind with no status", () => {
    expect(marksOf(healthy.binding, contextOf({ cluster: pausedCluster, controllers: {} }))).toEqual([]);
    expect(notesOf(healthy.binding, contextOf({ controllers: {} }))).toEqual([]);
  });

  it("marks nothing for a template of a provider, whatever its fields say (P16)", () => {
    // The DevMachineTemplate of healthy at generation 2, with a status that says 1, annotated as paused.
    const template = withStatus(
      withMetadata(healthy.devMachineTemplate, { generation: 2, annotations: pausedByAnnotation }),
      { observedGeneration: 1 },
    );
    const status = statusOf(template, contextOf({ role: "template", provider: "infrastructure-docker" }));

    expect(status.health).toEqual({ health: "none", because: "no status" });
    expect(status.freshness).toEqual([]);
  });

  it("marks the pause of an object with no status yet that is requested", () => {
    expect(causesOf(withoutStatus(healthy.workerMachine), contextOf({ cluster: pausedCluster }))).toEqual(["Paused"]);
  });
});

// What an object says of its pause (SPEC-0019, P6 and U4), which no mark and no health reads.
describe("PauseWord (SPEC-0019, P6)", () => {
  const wordOf = (object: KubeObjectData, context: StatusContext = contextOf()) => statusOf(object, context).pause;
  const annotated = <T extends object>(object: T) => withMetadata(object, { annotations: pausedByAnnotation });
  const ofHealthy = contextOf({ cluster: healthy.cluster });
  const ofPaused = contextOf({ cluster: pausedCluster });

  it("says what the condition Paused says, and nothing without one or with another status", () => {
    const { workerMachine } = healthy;

    expect(wordOf(paused.workerMachine, contextOf({ cluster: paused.cluster })).said).toBe("paused");
    expect(wordOf(workerMachine, ofHealthy).said).toBe("not-paused");
    expect(wordOf(withCondition(workerMachine, "Paused", { status: "Unknown" }), ofHealthy).said).toBe("nothing");
    expect(wordOf(withoutCondition(workerMachine, "Paused"), ofHealthy).said).toBe("nothing");
    // The request alone says nothing: the controller did not answer yet.
    expect(wordOf(workerMachine, ofPaused)).toMatchObject({ asked: "cluster", said: "not-paused" });
  });

  it.each([
    ["a Machine", healthy.workerMachine, {}],
    ["a MachineSet", healthy.machineSet, {}],
    ["a MachineDeployment", healthy.machineDeployment, {}],
    ["a MachinePool", machinePools.machinePool, {}],
    ["a MachineHealthCheck", healthy.machineHealthCheck, {}],
    ["a KubeadmControlPlane", healthy.kubeadmControlPlane, {}],
    ["a KubeadmConfig", healthy.kubeadmConfig, {}],
    ["an infrastructure cluster", healthy.devCluster, { role: "infrastructure-cluster" }],
    ["an infrastructure machine", healthy.devMachine, { role: "infrastructure-machine" }],
    ["an infrastructure machine pool", machinePools.devMachinePool, { role: "infrastructure-machine-pool" }],
  ] as const)(
    "is asked of %s by the field of its Cluster, by its own annotation, by both, or by neither",
    (_, given, role) => {
      const object = given as KubeObjectData;
      const askedOf = (each: KubeObjectData, cluster: unknown) =>
        wordOf(each, contextOf({ ...role, cluster: cluster as never })).asked;

      expect(askedOf(object, healthy.cluster)).toBe("none");
      expect(askedOf(object, pausedCluster)).toBe("cluster");
      expect(askedOf(annotated(object), healthy.cluster)).toBe("object");
      expect(askedOf(annotated(object), pausedCluster)).toBe("both");
      // The annotation of the Cluster pauses the Cluster alone.
      expect(askedOf(object, annotated(healthy.cluster))).toBe("none");
      expect(askedOf(object, undefined)).toBe("none");
    },
  );

  it("is asked of a Cluster by its own field and annotation", () => {
    expect(wordOf(healthy.cluster).asked).toBe("none");
    expect(wordOf(pausedCluster).asked).toBe("cluster");
    expect(wordOf(annotated(healthy.cluster)).asked).toBe("object");
    expect(wordOf(annotated(pausedCluster)).asked).toBe("both");
  });

  it("is asked of a ClusterClass, a ClusterResourceSet and an ExtensionConfig by their annotation alone", () => {
    for (const object of [healthy.clusterClass, healthy.clusterResourceSet, extensionConfig]) {
      expect(wordOf(object, ofPaused).asked).toBe("none");
      expect(wordOf(annotated(object), ofPaused).asked).toBe("object");
    }
  });

  it("is asked of an IPAddressClaim by the field or the annotation of its Cluster, never by its own", () => {
    expect(wordOf(ipAddressClaim, ofPaused).asked).toBe("cluster");
    expect(wordOf(ipAddressClaim, contextOf({ cluster: annotated(healthy.cluster) })).asked).toBe("cluster");
    expect(wordOf(annotated(ipAddressClaim), ofHealthy).asked).toBe("none");
    // A claim that names no Cluster belongs to none, whatever the view gives.
    expect(wordOf(withSpec(ipAddressClaim, { clusterName: undefined }), ofPaused).asked).toBe("none");
  });

  it("is asked of no template, no kind of the operator and no kind that the model does not know", () => {
    const nothing = { asked: "none", said: "nothing", changed: "not-known" };

    expect(
      wordOf(annotated(healthy.devMachineTemplate), contextOf({ role: "template", cluster: pausedCluster })),
    ).toEqual(nothing);
    expect(wordOf(annotated({ ...healthy.workerMachine, kind: "UnknownKind" }), ofPaused)).toEqual(nothing);
    expect(
      wordOf(
        annotated({ ...healthy.workerMachine, apiVersion: "operator.cluster.x-k8s.io/v1alpha2", kind: "CoreProvider" }),
      ).asked,
    ).toBe("none");
  });

  it("says that an object changed when its status describes an older generation", () => {
    const at = (generation: number | undefined, observedGeneration: number) =>
      wordOf(withStatus(withMetadata(healthy.machineDeployment, { generation }), { observedGeneration }), ofPaused)
        .changed;

    expect(at(4, 3)).toBe("yes");
    expect(at(4, 4)).toBe("no");
    expect(at(undefined, 1)).toBe("no");
    // Of a kind with no generation in its status, that of the condition that sums it up.
    expect(wordOf(ipAddressClaim, ofPaused).changed).toBe("yes");
    expect(wordOf(withMetadata(ipAddressClaim, { generation: 1 }), ofPaused).changed).toBe("no");
  });

  it("does not read the generation of the condition Paused, which follows it while the object is paused", () => {
    const machine = withStatus(withMetadata(paused.workerMachine, { generation: 4 }), { observedGeneration: 3 });

    expect(wordOf(withCondition(machine, "Paused", { observedGeneration: 4 }), ofPaused).changed).toBe("yes");
  });

  it("says yes with no observed generation on a kind of Cluster API, and that a DevMachine does not tell", () => {
    const devMachine = contextOf({ role: "infrastructure-machine", cluster: pausedCluster });

    expect(wordOf(withoutStatus(healthy.workerMachine), ofPaused).changed).toBe("yes");
    expect(wordOf(withoutStatus(healthy.kubeadmControlPlane), ofPaused).changed).toBe("yes");
    expect(wordOf(withoutStatus(healthy.devMachine), devMachine).changed).toBe("not-known");
    expect(wordOf(withoutStatus(healthy.clusterResourceSet)).changed).toBe("not-known");
    // A generation of the wrong type tells nothing.
    expect(wordOf(withStatus(healthy.workerMachine, { observedGeneration: "1" }), ofPaused).changed).toBe("not-known");
    expect(wordOf(withMetadata(healthy.workerMachine, { generation: "2" }), ofPaused).changed).toBe("not-known");
  });

  it("never says that a Cluster changed, whose generation the write of the pause raises", () => {
    expect(wordOf(withStatus(withMetadata(pausedCluster, { generation: 9 }), { observedGeneration: 1 })).changed).toBe(
      "no",
    );
  });

  // The objects of the providers of these sets have the generation in the condition that sums them up.
  it.each([
    [
      "paused",
      {
        Cluster: "cluster paused no",
        ClusterClass: "none not-paused no",
        ClusterResourceSet: "none not-paused no",
        ClusterResourceSetBinding: "none nothing not-known",
        DevCluster: "cluster paused no",
        DevClusterTemplate: "none nothing not-known",
        DevMachine: "cluster paused no",
        DevMachinePoolTemplate: "none nothing not-known",
        DevMachineTemplate: "none nothing not-known",
        KubeadmConfig: "cluster paused no",
        KubeadmConfigTemplate: "none nothing not-known",
        KubeadmControlPlane: "cluster paused no",
        KubeadmControlPlaneTemplate: "none nothing not-known",
        Machine: "cluster paused no",
        MachineDeployment: "cluster paused no",
        MachineHealthCheck: "cluster paused no",
        MachineSet: "cluster paused no",
      },
    ],
    [
      "kamaji-paused",
      {
        Cluster: "cluster paused no",
        ClusterResourceSet: "none not-paused no",
        ClusterResourceSetBinding: "none nothing not-known",
        DevCluster: "cluster paused no",
        DevMachine: "cluster paused no",
        DevMachineTemplate: "none nothing not-known",
        // Its provider had written no condition Paused at the capture.
        KamajiControlPlane: "cluster nothing no",
        KubeadmConfig: "cluster paused no",
        KubeadmConfigTemplate: "none nothing not-known",
        Machine: "cluster paused no",
        MachineDeployment: "cluster paused no",
        MachineSet: "cluster paused no",
        TenantControlPlane: "none nothing not-known",
      },
    ],
  ])("is, on every object of the set %s", (state, expected: Record<string, string>) => {
    const set = new ObjectSet(state, fixtureSet(state));

    expect(new Set(set.objects.map(({ kind }) => kind))).toEqual(new Set(Object.keys(expected)));
    for (const object of set.objects) {
      const { asked, said, changed } = set.statusOf(object, CAPTURE).pause;

      expect(`${asked} ${said} ${changed}`, nameOf(object)).toBe(expected[object.kind]);
    }
  });
});

// The entry points of the status model (SPEC-0003, "Tests", "Unit", and "What it takes and returns"), of which
// `healthCheckOf` has its cases in health-checks.test.ts: the
// condition that sums up each kind is the one that `clusterctl describe` shows for it, `Available` on a Cluster, a
// MachineDeployment and a control plane, else `Ready`, and `Ready` on a Machine and on the other objects of a
// provider, while neither a MachineSet nor a MachinePool has one there (SPEC-0001, R4.22, R4.33); an object of a kind
// the model does not know is Unknown with a note; and the shape of the result, with its activities, the tone of its
// health and the earliest time at which it would change. The objects come from the fixtures of SPEC-0002
// (test/status-objects.ts).

import { describe, expect, it } from "vitest";
import {
  CAPTURE,
  contextOf,
  healthy,
  machinePools,
  noStatus,
  provisioning,
  rollingOut,
  withStatus,
} from "../../../test/status-objects";
import { conditionsOf, statusOf } from "./index";

import type { KubeObjectData, StatusContext } from "./index";

function restsOnOf(object: KubeObjectData, context: Partial<StatusContext> = {}) {
  const { health } = statusOf(object, contextOf(context));

  return health.health === "none" ? undefined : health.restsOn;
}

describe("the condition that sums up each kind, as clusterctl describe shows it", () => {
  const provider = { provider: "infrastructure-docker" };

  it.each([
    ["a Cluster", "Available", healthy.cluster, {}],
    ["a MachineDeployment", "Available", healthy.machineDeployment, {}],
    ["a KubeadmControlPlane", "Available", healthy.kubeadmControlPlane, {}],
    ["a Machine", "Ready", healthy.workerMachine, {}],
    ["an infrastructure cluster", "Ready", healthy.devCluster, { ...provider, role: "infrastructure-cluster" }],
    ["an infrastructure machine", "Ready", healthy.devMachine, { ...provider, role: "infrastructure-machine" }],
  ] as const)("is %s's %s", (_, type, object, context) => {
    expect(restsOnOf(object, context)).toMatchObject({ form: "condition", type });
  });

  it("is Available, else Ready, on a control plane of a provider", () => {
    // The KubeadmControlPlane of healthy read as a control plane of another provider, which writes `Available`.
    const context = { provider: "control-plane-test", role: "control-plane" } as const;
    const other = {
      ...healthy.kubeadmControlPlane,
      apiVersion: "controlplane.test.example/v1beta2",
      kind: "TestControlPlane",
    };

    expect(restsOnOf(other, context)).toMatchObject({ form: "condition", type: "Available" });
    expect(restsOnOf(healthy.devCluster, context)).toMatchObject({ form: "condition", type: "Ready" });
  });

  it("is none on a MachineSet and a MachinePool, whose counters stand for one", () => {
    expect(restsOnOf(healthy.machineSet)).toEqual({ form: "replicas", available: 2, replicas: 2 });
    expect(restsOnOf(machinePools.machinePool, { machines: [machinePools.poolMachine] })).toEqual({
      form: "replicas",
      available: 0,
      replicas: 1,
    });
  });
});

describe("an object of a kind the model does not know", () => {
  it("is Unknown, with an activity Unknown and a note, and no mark, phase or remediation", () => {
    const configMap = {
      apiVersion: "v1",
      kind: "ConfigMap",
      metadata: { name: "cni-kindnet", namespace: "freelens-capi-healthy", generation: 3 },
      status: { observedGeneration: 1, conditions: [] },
    };

    expect(statusOf(configMap, contextOf())).toEqual({
      object: { apiVersion: "v1", kind: "ConfigMap", name: "cni-kindnet", namespace: "freelens-capi-healthy" },
      health: { health: "Unknown", restsOn: { form: "none" }, issues: [] },
      tone: { state: "read", tone: "health", setBy: undefined, changesAt: undefined, notes: [] },
      activities: { state: "read", activities: [], idle: false, unknown: true, changesAt: undefined, notes: [] },
      freshness: [],
      pause: { asked: "none", said: "nothing", changed: "not-known" },
      phase: undefined,
      remediation: undefined,
      notes: [{ code: "kind-unknown" }],
      changesAt: undefined,
    });
  });

  it("is a kind of Cluster API at a version that A2 does not name", () => {
    const v1beta1 = { ...healthy.cluster, apiVersion: "cluster.x-k8s.io/v1beta1" };

    expect(statusOf(v1beta1, contextOf()).notes).toEqual([{ code: "kind-unknown" }]);
  });

  it("lists its conditions, as those of an object of a provider", () => {
    const result = conditionsOf({ ...healthy.devCluster, kind: "UnknownKind" }, contextOf());

    expect(result.state === "read" && result.conditions.map((condition) => condition.type)).toEqual([
      "Ready",
      "LoadBalancerAvailable",
      "Paused",
    ]);
  });
});

describe("the result", () => {
  it("names the object it describes, and carries every part of the status", () => {
    // The fixtures of rolling-out have no MachineHealthCheck. Every threshold of the MachineDeployment ends with the
    // 30 minutes of its Cluster, created at 23:58:20.
    const passesAt = Date.UTC(2026, 0, 1, 0, 28, 20);
    const status = statusOf(
      rollingOut.machineDeployment,
      contextOf({
        cluster: rollingOut.cluster,
        machines: [rollingOut.oldMachine, rollingOut.newMachine],
        healthChecks: [],
      }),
    );

    expect(status).toEqual({
      object: {
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind: "MachineDeployment",
        name: "freelens-capi-rolling-out-md-0-t96dp",
        namespace: "freelens-capi-rolling-out",
      },
      health: expect.objectContaining({ health: "Degraded" }),
      tone: expect.objectContaining({ state: "read", tone: "progress", changesAt: passesAt, notes: [] }),
      activities: expect.objectContaining({
        state: "read",
        idle: false,
        unknown: false,
        changesAt: passesAt,
        notes: [],
      }),
      freshness: [],
      pause: { asked: "none", said: "not-paused", changed: "no" },
      phase: { phase: "ScalingDown", written: "ScalingDown", deprecated: false },
      remediation: undefined,
      notes: [],
      changesAt: passesAt,
    });
    expect(status.activities.state === "read" && status.activities.activities.map(({ name }) => name)).toEqual([
      "Provisioning",
      "Rolling out",
      "Scaling down",
    ]);
  });

  it("notes each input once, though several rules need it", () => {
    // The Machine of provisioning needs its Cluster for its pause, its probe, the floor of its threshold and the first
    // provisioning that it takes for its tone; the MachineHealthChecks of its namespace are given.
    expect(
      statusOf(provisioning.workerMachine, contextOf({ healthChecks: [provisioning.machineHealthCheck] })).notes,
    ).toEqual([{ code: "input-not-given", input: "cluster" }]);
  });

  it("changes with the passing of time only at the instant it names", () => {
    const at = (now: number) =>
      statusOf(
        provisioning.kubeadmControlPlane,
        contextOf({
          now,
          cluster: provisioning.cluster,
          machines: [provisioning.controlPlaneMachine],
          healthChecks: [],
        }),
      );
    const first = at(CAPTURE);
    // The 30 minutes of the first provisioning of the Cluster, created at 23:59:34.
    const changesAt = Date.UTC(2026, 0, 1, 0, 29, 34);

    expect(first.changesAt).toBe(changesAt);
    expect(at(changesAt - 1)).toEqual(first);
    expect(at(changesAt)).not.toEqual(first);
    expect(at(changesAt).tone.tone).toBe("warning");
  });

  it("notes the ClusterClass that the view did not give in the result as in the list of the conditions", () => {
    // Its gates can name a condition of the project as one of a third party, and change the health either way.
    const context = { machinePools: [], parts: { machineDeployments: [] } };

    expect(statusOf(healthy.cluster, contextOf(context)).notes).toEqual([
      { code: "input-not-given", input: "clusterClass" },
    ]);
    expect(conditionsOf(healthy.cluster, contextOf()).notes).toEqual([
      { code: "input-not-given", input: "clusterClass" },
    ]);
    expect(statusOf(healthy.cluster, contextOf({ ...context, clusterClass: healthy.clusterClass })).notes).toEqual([]);
  });

  it("gives a kind with no status no condition, no mark and no note", () => {
    expect(statusOf(noStatus.binding, contextOf({ controllers: undefined }))).toMatchObject({
      health: { health: "none", because: "no status" },
      freshness: [],
      notes: [],
    });
    expect(conditionsOf(noStatus.binding, contextOf())).toEqual({ state: "read", conditions: [], notes: [] });
  });

  it("never throws, whatever the object", () => {
    for (const object of [
      undefined,
      null,
      7,
      "Cluster",
      [],
      {},
      { kind: "Cluster", apiVersion: "cluster.x-k8s.io/v1beta2" },
    ]) {
      const status = statusOf(object as unknown as KubeObjectData, contextOf());

      expect(status.health.health).toBe("Unknown");
      expect(conditionsOf(object as unknown as KubeObjectData, contextOf()).state).toBeDefined();
    }
  });

  it("reads a context built wrong as one that gives less, and does not throw", () => {
    const wrong = {
      now: CAPTURE,
      cluster: "freelens-capi-healthy",
      machines: [null, machinePools.poolMachine],
      bindings: [{ binding: null }],
      controllers: ["cluster-api"],
    };

    expect(statusOf(healthy.workerMachine, wrong as never).notes).toEqual([
      { code: "input-not-given", input: "cluster" },
      { code: "input-not-given", input: "controllers" },
    ]);
    expect(statusOf(machinePools.machinePool, wrong as never).health.health).toBe("Unhealthy");
    expect(statusOf(healthy.clusterResourceSet, wrong as never).health).toMatchObject({
      health: "Healthy",
      restsOn: { clusters: [] },
    });
    expect(statusOf(healthy.workerMachine, undefined as never).health.health).toBe("Healthy");
  });

  it("reads the Cluster of a binding that is not an object as not given, and does not throw", () => {
    // The ClusterResourceSet of provisioning, Unhealthy, whose binding holds an entry for it: its tone reads the
    // Cluster of that binding.
    for (const cluster of [null, 7, "freelens-capi-provisioning", [provisioning.cluster]]) {
      const status = statusOf(
        provisioning.clusterResourceSet,
        contextOf({ bindings: [{ binding: provisioning.binding, cluster: cluster as never }] }),
      );

      expect(status.health.health).toBe("Unhealthy");
      expect(status.tone).toMatchObject({ tone: "health", notes: [{ code: "input-not-given", input: "cluster" }] });
    }
  });

  it("keeps whether a binding reaches its Cluster, and reads what is no boolean as not said (SPEC-0014, P6)", () => {
    // The ClusterResourceSet of healthy with an entry for it that holds no resource, Degraded where it is reached.
    const binding = {
      ...healthy.binding,
      spec: { ...healthy.binding.spec, bindings: [{ clusterResourceSetName: "cni-kindnet" }] },
    };
    const healthWith = (reached: unknown) =>
      statusOf(healthy.clusterResourceSet, contextOf({ bindings: [{ binding, reached: reached as never }] })).health;

    expect(healthWith(false)).toMatchObject({ health: "Healthy", restsOn: { clusters: [{ reached: false }] } });
    expect(healthWith(true)).toMatchObject({ health: "Degraded", restsOn: { clusters: [{ reached: true }] } });
    for (const reached of [null, 0, "false", undefined]) {
      expect(healthWith(reached)).toMatchObject({
        health: "Degraded",
        restsOn: { clusters: [{ reached: undefined }] },
      });
    }
  });

  it("reads a role or a contract outside its closed set as not given", () => {
    // The DevCluster of healthy, which the view reads only by the role it gives.
    for (const role of [null, "infrastructure-clustr", 5]) {
      expect(statusOf(healthy.devCluster, contextOf({ role: role as never }))).toMatchObject({
        health: { health: "Unknown" },
        notes: [{ code: "kind-unknown" }],
      });
    }
    // The DevMachine of healthy before it is provisioned: its `status.initialization` emptied, so that its
    // Provisioning reads the field that the contract names.
    const devMachine = withStatus(healthy.devMachine, { initialization: {} });
    const asMachine = { role: "infrastructure-machine", cluster: healthy.cluster, healthChecks: [] } as const;

    for (const contract of [null, "v1alpha4", 2]) {
      const { activities, notes } = statusOf(devMachine, contextOf({ ...asMachine, contract: contract as never }));

      expect(activities).toMatchObject({ activities: [], idle: false, unknown: true });
      expect(notes).toContainEqual({ code: "input-not-given", input: "contract" });
    }
  });

  it("gives a MachineHealthCheck the fields of every object, and none of those of healthCheckOf (SPEC-0013, P5)", () => {
    const fields = Object.keys(statusOf(healthy.machineHealthCheck, contextOf({ cluster: healthy.cluster })));

    expect(fields).toEqual([
      "object",
      "health",
      "tone",
      "activities",
      "freshness",
      "pause",
      "phase",
      "remediation",
      "notes",
      "changesAt",
    ]);
    expect(Object.keys(statusOf(healthy.workerMachine, contextOf()))).toEqual(fields);
  });

  it("reads a Cluster with no metadata as an object with no name", () => {
    const status = statusOf({ ...healthy.cluster, metadata: undefined } as never, contextOf());

    expect(status.object.name).toBeUndefined();
    expect(status.health.health).toBe("Healthy");
  });
});

// The rules of a Machine, a MachineSet, a MachineDeployment and a MachinePool (SPEC-0003, "Tests", "Unit", and "The
// rule of each kind", Machine, and MachineSet, MachineDeployment and MachinePool; P4, P5, P9, P10; SPEC-0001, R2.38
// to R2.69 and H1): what sums each up or stands for it, what makes it Degraded and what does not, the exceptions of
// H1 for a MachinePool, each phase of each closed set and one outside it, and the deprecated failure (P6). The
// objects come from the fixtures of SPEC-0002 (test/status-objects.ts); a case that changes one says what it changes.

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import {
  contextOf,
  healthy,
  machinePools,
  noStatus,
  poolWithoutMachines,
  provisioning,
  remediation,
  rollingOut,
  scalingDown,
  scalingUp,
  scalingUpHeld,
  withAddedCondition,
  withCondition,
  withMetadata,
  withoutCondition,
  withoutNode,
  withSpec,
  withStatus,
  withThirdPartyCondition,
} from "../../../test/status-objects";
import { marksOf, statusOf } from "./index";

import type { Health, KubeObjectData, MachineObject, StatusContext } from "./index";

function healthOf(object: KubeObjectData, context: Partial<StatusContext> = {}): Health {
  return statusOf(object, contextOf({ cluster: healthy.cluster, ...context })).health;
}

function wordOf(object: KubeObjectData, context: Partial<StatusContext> = {}) {
  return healthOf(object, context).health;
}

describe("a Machine", () => {
  it("reads Healthy when Ready is True", () => {
    expect(healthOf(healthy.workerMachine)).toMatchObject({
      health: "Healthy",
      restsOn: { form: "condition", type: "Ready" },
      issues: [],
    });
    expect(wordOf(healthy.controlPlaneMachine)).toBe("Healthy");
  });

  it("reads Degraded from any other condition of positive polarity, in practice one of a third party", () => {
    // The worker of healthy with a condition of a third party that is `False`.
    const backup = withAddedCondition(healthy.workerMachine, {
      type: "example.com/BackupReady",
      status: "False",
      reason: "BackupFailed",
      message: "",
      lastTransitionTime: "2025-12-31T23:59:50Z",
      observedGeneration: 1,
    });

    expect(healthOf(backup)).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "example.com/BackupReady" }],
    });
  });

  it("reads a condition of a third party as no issue, with the note, when a readiness gate that might name it cannot be read", () => {
    // The worker of healthy with a condition of a third party `False` and a readiness gate with no type.
    const unsure = withSpec(withThirdPartyCondition(healthy.workerMachine), {
      readinessGates: [{ polarity: "Negative" }],
    });
    const status = statusOf(unsure, contextOf({ cluster: healthy.cluster }));

    expect(status.health).toMatchObject({ health: "Healthy", issues: [] });
    expect(status.notes).toContainEqual({ code: "field-unreadable", field: "spec.readinessGates" });
  });

  it("is made Degraded neither by UpToDate (P4) nor by an Available that waits for minReadySeconds (P5)", () => {
    expect(healthOf(rollingOut.oldMachine)).toMatchObject({ health: "Healthy", issues: [] });
    // The worker of healthy with its `Available` changed to the wait.
    const waiting = withCondition(healthy.workerMachine, "Available", {
      status: "False",
      reason: "WaitingForMinReadySeconds",
    });

    expect(healthOf(waiting)).toMatchObject({ health: "Healthy", issues: [] });
  });

  it("reads Unknown while it waits for its Node, with NodeHealthy and so Ready Unknown", () => {
    expect(healthOf(withoutNode.machine)).toMatchObject({
      health: "Unknown",
      restsOn: { condition: { status: "Unknown" } },
    });
  });

  it("reads Unhealthy while it provisions, and when a check marks it for remediation", () => {
    expect(wordOf(provisioning.controlPlaneMachine)).toBe("Unhealthy");
    expect(wordOf(provisioning.workerMachine)).toBe("Unhealthy");
    expect(wordOf(remediation.deferredMachine)).toBe("Unhealthy");
  });

  it.each(["OwnerRemediated", "ExternallyRemediated"])(
    "counts an %s that is False as an issue until its check passes again (P21)",
    (type) => {
      // The Machine of healthy with a condition that a remediation left, beside the verdict of its check.
      const marked = (verdict: string) =>
        withAddedCondition(withCondition(healthy.workerMachine, "HealthCheckSucceeded", { status: verdict }), {
          type,
          status: "False",
          reason: "WaitingForRemediation",
          message: "",
          lastTransitionTime: "2025-12-31T23:59:50Z",
        });

      expect(healthOf(marked("False"))).toMatchObject({ issues: [{ type: "HealthCheckSucceeded" }, { type }] });
      expect(healthOf(marked("Unknown"))).toMatchObject({ issues: [{ type }] });
      expect(healthOf(marked("True"))).toMatchObject({ health: "Healthy", issues: [] });
    },
  );

  it("reads Unhealthy when its Node was deleted, though its phase stays Running (R2.44)", () => {
    // The worker of healthy once its Node is deleted: the project writes `NodeHealthy` `False` `NodeDeleted`, which
    // turns its `Ready` `False`.
    const nodeDeleted = withCondition(
      withCondition(healthy.workerMachine, "NodeHealthy", { status: "False", reason: "NodeDeleted" }),
      "Ready",
      { status: "False", reason: "NotReady" },
    );
    const status = statusOf(nodeDeleted, contextOf({ cluster: healthy.cluster }));

    expect(status.health.health).toBe("Unhealthy");
    expect(status.phase?.phase).toBe("Running");
  });

  it.each(["Pending", "Provisioning", "Provisioned", "Running", "Updating", "Deleting", "Deleted", "Unknown"])(
    "shows the phase %s as written",
    (phase) => {
      expect(statusOf(withStatus(healthy.workerMachine, { phase }), contextOf()).phase).toEqual({
        phase,
        written: phase,
        deprecated: false,
      });
    },
  );

  it("shows Failed with the deprecated label, and Unknown for a phase outside the set", () => {
    expect(statusOf(withStatus(healthy.workerMachine, { phase: "Failed" }), contextOf()).phase).toEqual({
      phase: "Failed",
      written: "Failed",
      deprecated: true,
    });
    expect(statusOf(withStatus(healthy.workerMachine, { phase: "Booting" }), contextOf()).phase).toEqual({
      phase: "Unknown",
      written: "Booting",
      deprecated: false,
    });
  });

  it("notes the deprecated failure, which it never reads for the health (P6)", () => {
    const failed = withStatus(healthy.workerMachine, {
      deprecated: { v1beta1: { failureReason: "UpdateError", failureMessage: "the instance was terminated" } },
    });
    const status = statusOf(failed, contextOf({ cluster: healthy.cluster }));

    expect(status.health.health).toBe("Healthy");
    expect(status.notes).toEqual([
      { code: "deprecated-failure", reason: "UpdateError", message: "the instance was terminated" },
    ]);
  });
});

describe("the deprecated failure of the owners of Machines (P6)", () => {
  // Each owner of the fixtures with a failure written under `status.deprecated.v1beta1`.
  const failure = { deprecated: { v1beta1: { failureReason: "UpdateError", failureMessage: "a Machine failed" } } };
  const noted = { code: "deprecated-failure", reason: "UpdateError", message: "a Machine failed" };

  it.each([
    ["a MachineSet", healthy.machineSet, [healthy.workerMachine]],
    ["a MachinePool", machinePools.machinePool, [machinePools.poolMachine]],
  ] as const)("notes it for %s, whose schema keeps it", (_, owner, machines) => {
    const status = statusOf(
      withStatus(owner as KubeObjectData, failure),
      contextOf({ cluster: healthy.cluster, machines }),
    );

    expect(status.notes).toContainEqual(noted);
  });

  it("notes none for a MachineDeployment, whose schema keeps none", () => {
    const status = statusOf(
      withStatus(healthy.machineDeployment, failure),
      contextOf({ cluster: healthy.cluster, machines: [healthy.workerMachine] }),
    );

    expect(status.notes).not.toContainEqual(noted);
  });
});

describe("a MachineSet (P9)", () => {
  it("reads Healthy when every wanted Machine is available, and rests on the counters", () => {
    expect(healthOf(healthy.machineSet)).toEqual({
      health: "Healthy",
      restsOn: { form: "replicas", available: 2, replicas: 2 },
      issues: [],
    });
  });

  it("reads Healthy with more Machines available than spec.replicas, as while a scale down deletes one", () => {
    // The MachineSet of healthy scaled down to one replica while both of its Machines are still available.
    expect(healthOf(withSpec(healthy.machineSet, { replicas: 1 }))).toMatchObject({
      health: "Healthy",
      restsOn: { form: "replicas", available: 2, replicas: 1 },
    });
  });

  it("reads Unhealthy while fewer Machines are available than spec.replicas", () => {
    expect(healthOf(withoutNode.machineSet)).toMatchObject({
      health: "Unhealthy",
      restsOn: { form: "replicas", available: 0, replicas: 1 },
    });
    expect(wordOf(rollingOut.newMachineSet)).toBe("Unhealthy");
    expect(wordOf(scalingUpHeld.machineSet)).toBe("Unhealthy");
    expect(wordOf(remediation.machineSet)).toBe("Unhealthy");
  });

  it("reads Degraded from MachinesReady when enough Machines are available, as at a scale down", () => {
    expect(healthOf(scalingDown.machineSet)).toMatchObject({
      health: "Degraded",
      restsOn: { form: "replicas", available: 1, replicas: 1 },
      issues: [{ form: "condition", type: "MachinesReady" }],
    });
  });

  it("reads Degraded from a condition of a third party that is False, as from MachinesReady (H1)", () => {
    expect(healthOf(withThirdPartyCondition(healthy.machineSet))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "example.com/BackupReady" }],
    });
  });

  it("is made Degraded neither by MachinesUpToDate (P4) nor by a MachinesReady that is Unknown", () => {
    expect(healthOf(rollingOut.oldMachineSet)).toMatchObject({ health: "Healthy", issues: [] });
    expect(
      wordOf(withCondition(healthy.machineSet, "MachinesReady", { status: "Unknown", reason: "ReadyUnknown" })),
    ).toBe("Healthy");
  });

  it("reads Unknown while spec.replicas or status.availableReplicas is unset", () => {
    expect(healthOf(withSpec(healthy.machineSet, { replicas: undefined }))).toMatchObject({
      health: "Unknown",
      restsOn: { form: "replicas", available: 2, replicas: undefined },
    });
    expect(wordOf(withStatus(healthy.machineSet, { availableReplicas: undefined }))).toBe("Unknown");
    expect(wordOf(noStatus.machineSet)).toBe("Unknown");
  });

  it("has no phase", () => {
    expect(statusOf(healthy.machineSet, contextOf()).phase).toBeUndefined();
  });
});

describe("a MachineDeployment", () => {
  it("reads Healthy when Available is True, and Degraded from MachinesReady", () => {
    expect(healthOf(healthy.machineDeployment)).toMatchObject({ health: "Healthy", restsOn: { type: "Available" } });
    expect(healthOf(rollingOut.machineDeployment)).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "MachinesReady" }],
    });
  });

  it("reads Degraded from a condition of a third party that is False, which Available leaves out (H1)", () => {
    expect(healthOf(withThirdPartyCondition(healthy.machineDeployment))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "example.com/BackupReady" }],
    });
  });

  it("reads Unhealthy when Available is False, and Unknown with no status", () => {
    expect(wordOf(scalingUp.machineDeployment)).toBe("Unhealthy");
    expect(wordOf(provisioning.machineDeployment)).toBe("Unhealthy");
    expect(wordOf(noStatus.machineDeployment)).toBe("Unknown");
  });

  it.each(["ScalingUp", "ScalingDown", "Running", "Unknown"])("shows the phase %s as written", (phase) => {
    expect(statusOf(withStatus(healthy.machineDeployment, { phase }), contextOf()).phase).toEqual({
      phase,
      written: phase,
      deprecated: false,
    });
  });

  it("shows Failed with the deprecated label, and Unknown for a phase outside the set", () => {
    expect(statusOf(withStatus(healthy.machineDeployment, { phase: "Failed" }), contextOf()).phase?.deprecated).toBe(
      true,
    );
    expect(statusOf(withStatus(healthy.machineDeployment, { phase: "Provisioned" }), contextOf()).phase).toEqual({
      phase: "Unknown",
      written: "Provisioned",
      deprecated: false,
    });
  });
});

describe("a MachinePool (P10)", () => {
  const machines = [machinePools.poolMachine];

  it("reads its Machines as a MachineSet: Unhealthy while fewer are available than spec.replicas", () => {
    expect(healthOf(machinePools.machinePool, { machines })).toEqual({
      health: "Unhealthy",
      restsOn: { form: "replicas", available: 0, replicas: 1 },
      issues: [{ form: "machine", name: "worker-bpnyd0", condition: expect.objectContaining({ type: "Ready" }) }],
    });
  });

  it("reads Degraded from a Machine that is not deleting and not Ready, while enough are available", () => {
    // The pool of machine-pools with its Machine counted available, while its `Ready` stays `False`.
    const counted = withStatus(machinePools.machinePool, { availableReplicas: 1 });

    expect(healthOf(counted, { machines })).toMatchObject({
      health: "Degraded",
      issues: [{ form: "machine", name: "worker-bpnyd0" }],
    });
  });

  it("counts no condition of its own, a third party's included, since its health comes from its Machines (H1)", () => {
    // The pool of machine-pools with its Machine `Ready`, available, and a condition of a third party `False`.
    const ready = withCondition(machinePools.poolMachine, "Ready", { status: "True", reason: "Ready" });
    const pool = withThirdPartyCondition(withStatus(machinePools.machinePool, { availableReplicas: 1 }));

    expect(healthOf(pool, { machines: [ready] })).toMatchObject({ health: "Healthy", issues: [] });
  });

  it("does not count a Machine that is deleting, nor one whose Ready is Unknown", () => {
    const counted = withStatus(machinePools.machinePool, { availableReplicas: 1 });
    const deleting: MachineObject = withMetadata(machinePools.poolMachine, {
      deletionTimestamp: "2025-12-31T23:59:58Z",
    });
    const unknown = withCondition(machinePools.poolMachine, "Ready", { status: "Unknown", reason: "ReadyUnknown" });

    expect(healthOf(counted, { machines: [deleting] })).toMatchObject({ health: "Healthy", issues: [] });
    expect(healthOf(counted, { machines: [unknown] })).toMatchObject({ health: "Healthy", issues: [] });
  });

  it("reads Unknown, with the reason and the deprecated v1beta1 Ready, with no Machine and replicas above zero", () => {
    const status = statusOf(poolWithoutMachines.machinePool, contextOf({ cluster: healthy.cluster, machines: [] }));

    expect(status.health).toMatchObject({
      health: "Unknown",
      restsOn: { form: "replicas", available: 1, replicas: 1 },
    });
    expect(status.notes).toEqual([
      {
        code: "no-machine",
        deprecatedReady: expect.objectContaining({
          type: "Ready",
          status: "False",
          reason: "WaitingForReplicasReady",
          severity: "Info",
        }),
      },
    ]);
  });

  it("reads Healthy with no Machine at 0 replicas, where nothing has a readiness to know", () => {
    // The pool without Machines asked to run none: its `spec.replicas` set to 0.
    expect(healthOf(withSpec(poolWithoutMachines.machinePool, { replicas: 0 }), { machines: [] })).toMatchObject({
      health: "Healthy",
      issues: [],
    });
  });

  it("reads Unknown and notes it when the view gave no Machines", () => {
    const status = statusOf(machinePools.machinePool, contextOf({ cluster: healthy.cluster }));

    expect(status.health.health).toBe("Unknown");
    expect(status.notes).toEqual([{ code: "input-not-given", input: "machines" }]);
  });

  it("reads Unknown with no status, whatever its Machines", () => {
    expect(wordOf(noStatus.machinePool, { machines: [] })).toBe("Unknown");
    expect(wordOf(withSpec(noStatus.machinePool, { replicas: 0 }), { machines: [] })).toBe("Unknown");
  });

  it.each([
    "Pending",
    "Provisioning",
    "Provisioned",
    "Running",
    "ScalingUp",
    "ScalingDown",
    "Scaling",
    "Deleting",
    "Unknown",
  ])("shows the phase %s as written", (phase) => {
    expect(statusOf(withStatus(machinePools.machinePool, { phase }), contextOf()).phase).toEqual({
      phase,
      written: phase,
      deprecated: false,
    });
  });

  it("shows Failed with the deprecated label, and Unknown for a phase outside the set", () => {
    expect(statusOf(withStatus(machinePools.machinePool, { phase: "Failed" }), contextOf()).phase?.deprecated).toBe(
      true,
    );
    expect(statusOf(withStatus(machinePools.machinePool, { phase: "Updating" }), contextOf()).phase?.phase).toBe(
      "Unknown",
    );
  });
});

// SPEC-0021, P7, F13, F15.
describe("the marks of a Machine", () => {
  const FIRST = "cluster.x-k8s.io/delete-machine";
  const REMEDIATE = "cluster.x-k8s.io/remediate-machine";
  const SKIP = "cluster.x-k8s.io/skip-remediation";
  const NONE = { first: false, remediate: undefined, skip: false };
  const marked = (annotations: unknown) => withMetadata(healthy.workerMachine as MachineObject, { annotations });

  it.each(["", "false", "true"])("are read by their presence, with the value %j too", (value) => {
    expect(marksOf(marked({ [FIRST]: value }))).toEqual({ ...NONE, first: true });
    expect(marksOf(marked({ [REMEDIATE]: value }))).toEqual({ ...NONE, remediate: { acted: false } });
    expect(marksOf(marked({ [SKIP]: value }))).toEqual({ ...NONE, skip: true });
    expect(marksOf(marked({ [FIRST]: value, [REMEDIATE]: value, [SKIP]: value }))).toEqual({
      first: true,
      remediate: { acted: false },
      skip: true,
    });
  });

  it("are none with no annotation of theirs, or with annotations that are no map", () => {
    for (const annotations of [undefined, null, {}, { "example.com/delete-machine": "" }, FIRST, [FIRST], 5]) {
      expect(marksOf(marked(annotations)), JSON.stringify(annotations)).toEqual(NONE);
    }
    expect(marksOf({ ...healthy.workerMachine, metadata: undefined } as unknown as MachineObject)).toEqual(NONE);
  });

  it("say that a health check acted on the one to be remediated by its reason alone", () => {
    const actedWith = (changes: Record<string, unknown>) =>
      marksOf(withCondition(marked({ [REMEDIATE]: "" }), "HealthCheckSucceeded", changes)).remediate?.acted;
    const reason = "HasRemediateAnnotation";

    expect(actedWith({ status: "False", reason })).toBe(true);
    expect(actedWith({ status: "False", reason: "UnhealthyNode" })).toBe(false);
    expect(actedWith({ status: "True", reason })).toBe(false);
    expect(marksOf(withoutCondition(marked({ [REMEDIATE]: "" }), "HealthCheckSucceeded")).remediate?.acted).toBe(false);
    expect(marksOf(withStatus(marked({ [REMEDIATE]: "" }), { conditions: "none" })).remediate?.acted).toBe(false);
    // The condition with no mark is not a mark.
    expect(
      marksOf(withCondition(marked({}), "HealthCheckSucceeded", { status: "False", reason })).remediate,
    ).toBeUndefined();
  });

  it("are those of the fixtures, and no other", () => {
    const found = STATES.flatMap((state) =>
      ofKind<MachineObject>(fixtureSet(state), "Machine").flatMap((machine) => {
        const { first, remediate, skip } = marksOf(machine);
        const words = [
          ...(first ? ["first"] : []),
          ...(remediate ? [remediate.acted ? "remediate, acted" : "remediate"] : []),
          ...(skip ? ["skip"] : []),
        ];

        return words.map((word) => `${state} ${machine.metadata.name.slice(-5)}: ${word}`);
      }),
    );

    expect(found.sort()).toEqual([
      "health-check-states h8wqj: skip",
      "health-check-states m9xhs: remediate, acted",
      "machine-states d7rjw: first",
      "remediation 4g8dq: remediate, acted",
      "remediation bd642: remediate, acted",
      "scaling-down lt8mz: first",
    ]);
  });
});

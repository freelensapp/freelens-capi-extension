// The rule of a MachineHealthCheck and of a MachineDrainRule (SPEC-0003, "Tests", "Unit", and "The rule of each kind",
// MachineHealthCheck; P11; SPEC-0001, R2.70 to R2.73 and H1): Healthy when every target is healthy; with and without
// the Machines of its targets when some are not; never Unhealthy; Unknown with no status or no
// `RemediationAllowed`; and the mark of remediation, allowed and not allowed, each with the weight of its condition,
// which gives its token (P31). Then the four outputs of `healthCheckOf` (SPEC-0013, "Tests", "Unit", and P5): how many
// targets are in each state, the trigger, what can be next, the remediation of each unhealthy target, and what holds a
// remediation back; and what the check looks for, the expressions of v1.15 included (F4, F14). The objects come from
// the fixtures of SPEC-0002 (test/status-objects.ts); a case that changes one says what it changes.

import { describe, expect, it } from "vitest";
import {
  at,
  CAPTURE,
  contextOf,
  healthy,
  noStatus,
  provisioning,
  remediation,
  withAddedCondition,
  withCondition,
  withMetadata,
  withoutCondition,
  withoutStatus,
  withSpec,
  withStatus,
} from "../../../test/status-objects";
import { healthCheckOf, statusOf } from "./index";

import type {
  ClusterObject,
  HealthCheckStatus,
  KubeObjectData,
  MachineHealthCheckObject,
  MachineObject,
  StatusContext,
} from "./index";

function statusIn(object: KubeObjectData, context: Partial<StatusContext> = {}) {
  return statusOf(object, contextOf({ cluster: healthy.cluster, ...context }));
}

const targets: MachineObject[] = [remediation.deletingMachine, remediation.deferredMachine];

describe("a MachineHealthCheck", () => {
  it("reads Healthy when every target is healthy, and rests on its targets", () => {
    expect(statusIn(healthy.machineHealthCheck).health).toEqual({
      health: "Healthy",
      restsOn: { form: "targets", expectedMachines: 2, currentHealthy: 2 },
      issues: [],
    });
  });

  it("reads Degraded when a target of the view has HealthCheckSucceeded False", () => {
    expect(statusIn(remediation.machineHealthCheck, { machines: targets }).health).toMatchObject({
      health: "Degraded",
      restsOn: { form: "targets", expectedMachines: 2, currentHealthy: 0 },
      issues: [
        { form: "machine", name: "freelens-capi-remediation-md-0-qrjs5-t4crs-4g8dq" },
        { form: "machine", name: "freelens-capi-remediation-md-0-qrjs5-t4crs-bd642" },
      ],
    });
  });

  it("reads Healthy when the targets that are not healthy only start, as its count alone cannot tell", () => {
    // The MachineHealthCheck of the workers of provisioning: its one target has no Node yet, and no
    // `HealthCheckSucceeded`.
    expect(statusIn(provisioning.machineHealthCheck, { machines: [provisioning.workerMachine] }).health).toMatchObject({
      health: "Healthy",
      restsOn: { expectedMachines: 1, currentHealthy: 0 },
      issues: [],
    });
  });

  it("reads Unknown and notes it when the view gave no Machines of its targets", () => {
    const status = statusIn(remediation.machineHealthCheck);

    expect(status.health.health).toBe("Unknown");
    expect(status.notes).toEqual([{ code: "input-not-given", input: "machines" }]);
  });

  it("is never Unhealthy, when remediation is not allowed either", () => {
    // The check of remediation past its limit: its `RemediationAllowed` changed to `False`.
    const tooMany = withCondition(remediation.machineHealthCheck, "RemediationAllowed", {
      status: "False",
      reason: "TooManyUnhealthy",
      message: "Remediation is not allowed, the number of not started or unhealthy machines exceeds maxUnhealthy",
    });

    expect(statusIn(tooMany, { machines: targets }).health.health).toBe("Degraded");
    expect(statusIn(tooMany, { machines: [] }).health.health).toBe("Healthy");
  });

  it("reads Unknown while its status or RemediationAllowed is missing", () => {
    expect(statusIn(noStatus.machineHealthCheck, { machines: [] }).health.health).toBe("Unknown");
    expect(statusIn(withoutCondition(healthy.machineHealthCheck, "RemediationAllowed")).health.health).toBe("Unknown");
  });

  it("reads Unknown a count of the wrong type, and notes it", () => {
    const status = statusIn(withStatus(healthy.machineHealthCheck, { currentHealthy: -2 }));

    expect(status.health.health).toBe("Unknown");
    expect(status.notes).toContainEqual({ code: "field-unreadable", field: "status.currentHealthy" });
  });

  it("has no phase", () => {
    expect(statusIn(healthy.machineHealthCheck).phase).toBeUndefined();
  });
});

describe("the mark of remediation (P11)", () => {
  it("says that remediation is allowed, with the weight of RemediationAllowed", () => {
    expect(statusIn(healthy.machineHealthCheck).remediation).toMatchObject({
      allowed: true,
      condition: { type: "RemediationAllowed", status: "True", weight: "Ok" },
    });
  });

  it("says that remediation is not allowed, with the weight and the message of the project", () => {
    const message =
      "Remediation is not allowed, the number of not started or unhealthy machines does not fall within the range";
    const tooMany = withCondition(healthy.machineHealthCheck, "RemediationAllowed", {
      status: "False",
      reason: "TooManyUnhealthy",
      message,
    });

    expect(statusIn(tooMany).remediation).toMatchObject({
      allowed: false,
      condition: { reason: "TooManyUnhealthy", message, weight: "Issue" },
    });
  });

  it("says nothing it cannot read", () => {
    expect(statusIn(noStatus.machineHealthCheck).remediation).toEqual({ allowed: undefined, condition: undefined });
    expect(
      statusIn(withCondition(healthy.machineHealthCheck, "RemediationAllowed", { status: "Unknown" })).remediation,
    ).toMatchObject({ allowed: undefined, condition: { weight: "Unknown" } });
  });

  it("is a mark of a MachineHealthCheck alone", () => {
    expect(statusIn(healthy.workerMachine).remediation).toBeUndefined();
  });
});

// The four outputs of SPEC-0013, P5, on the check of healthy, of its Cluster, and on Machines copied from its worker:
// created 86 seconds before the capture, with a Node, `InfrastructureReady` for 38 seconds. The Cluster has
// `InfrastructureReady` for 89 seconds and `ControlPlaneInitialized` for 55.
describe("healthCheckOf (SPEC-0013, P5)", () => {
  const { cluster } = healthy;
  const MACHINE_SET = { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachineSet", name: "workers", controller: true };
  const TEMPLATE = {
    apiVersion: "infrastructure.example.com/v1beta1",
    kind: "ExampleRemediationTemplate",
    name: "example",
  };
  const ONE_READY = [{ type: "NodeReady", status: "False", timeoutSeconds: 300 }];

  function condition(type: string, status: string, reason: string, seconds: number, message = "") {
    return { type, status, reason, message, lastTransitionTime: at(seconds), observedGeneration: 1 };
  }

  // A healthy target, and one with no verdict, one with the verdict `False`, and one with no Node.
  function target(name: string): MachineObject {
    return withMetadata(healthy.workerMachine, { name, ownerReferences: [MACHINE_SET] });
  }
  const unjudged = (name: string) => withoutCondition(target(name), "HealthCheckSucceeded");
  const failed = (name: string) =>
    withCondition(target(name), "HealthCheckSucceeded", { status: "False", reason: "UnhealthyNode" });
  const withoutNodeOf = (name: string) => withStatus(unjudged(name), { nodeRef: undefined });
  const ownerMark = condition("OwnerRemediated", "False", "WaitingForRemediation", -20, "Waiting for remediation");
  const externalMark = condition("ExternallyRemediated", "False", "WaitingForRemediation", -10);

  // The check with a number of targets, of which some are healthy, and a change of its spec.
  function check(expectedMachines: number, currentHealthy: number, spec: Record<string, unknown> = {}) {
    return withSpec(withStatus(healthy.machineHealthCheck, { expectedMachines, currentHealthy }), spec);
  }
  const triggered = (triggerIf: Record<string, unknown>, expected = 5, currentHealthy = 5) =>
    check(expected, currentHealthy, { remediation: { triggerIf } });
  const notAllowed = (object: MachineHealthCheckObject) =>
    withCondition(object, "RemediationAllowed", { status: "False", reason: "TooManyUnhealthy" });

  function read(object: KubeObjectData, context: Partial<StatusContext> = {}): HealthCheckStatus {
    const status = healthCheckOf(object, contextOf({ cluster, machines: [], ...context }));

    if (status === undefined) throw new Error("not a MachineHealthCheck");
    return status;
  }

  it("reads a MachineHealthCheck alone", () => {
    expect(healthCheckOf(healthy.machineHealthCheck, contextOf())).toBeDefined();
    expect(healthCheckOf(healthy.workerMachine, contextOf())).toBeUndefined();
    expect(healthCheckOf(noStatus.machineDrainRule, contextOf())).toBeUndefined();
  });

  describe("what the check looks for (F4, F10, F14)", () => {
    // An expression of v1.15 as the project writes them, with a clock of its own.
    const EXPRESSIONS = [
      { expression: 'node.has_condition_since("Ready", "Unknown", "5m")', message: "Node is unhealthy" },
      { expression: 'machine.has_condition_since("NodeReady", "False", "5m")', message: "Machine is unhealthy" },
    ];
    const looking = (checks: Record<string, unknown>) => check(1, 0, { checks });

    it("is the startup timeout, the conditions of a Machine and those of a Node with their seconds, and how many expressions", () => {
      const status = read(
        looking({
          nodeStartupTimeoutSeconds: 1200,
          unhealthyMachineConditions: ONE_READY,
          // The type and the status of a Node condition are free text, and one with no timeout has 0 seconds.
          unhealthyNodeConditions: [
            { type: "Ready", status: "Unknown", timeoutSeconds: 60 },
            { type: "a type", status: "a status" },
          ],
          unhealthyExpressions: EXPRESSIONS,
        }),
      );

      expect(status.checks).toEqual({
        startupSeconds: 1200,
        machineConditions: [{ type: "NodeReady", status: "False", seconds: 300 }],
        nodeConditions: [
          { type: "Ready", status: "Unknown", seconds: 60 },
          { type: "a type", status: "a status", seconds: 0 },
        ],
        expressions: 2,
      });
      expect(status.notes).toEqual([]);
    });

    it("tells a startup timeout that is unset from one that is off", () => {
      const NOTHING = { startupSeconds: undefined, machineConditions: [], nodeConditions: [], expressions: 0 };

      expect(read(looking({})).checks).toEqual(NOTHING);
      expect(read(check(1, 0, { checks: undefined })).checks).toEqual(NOTHING);
      expect(read(looking({ nodeStartupTimeoutSeconds: 0 })).checks).toEqual({ ...NOTHING, startupSeconds: 0 });
    });

    it("changes nothing of what can be next with a condition of a Node or an expression, whose clocks are not known", () => {
      const machines = [withCondition(withoutNodeOf("a"), "Ready", { status: "Unknown" })];
      const startup = { nodeStartupTimeoutSeconds: 100 };
      // Of the Node, not of the Machine, which has one of the same type and status.
      const unhealthyNodeConditions = [{ type: "Ready", status: "Unknown", timeoutSeconds: 1 }];
      const { next } = read(looking({ ...startup, unhealthyNodeConditions, unhealthyExpressions: EXPRESSIONS }), {
        machines,
      });

      expect(next).toHaveLength(1);
      expect(next).toEqual(read(looking(startup), { machines }).next);
    });

    it("notes what is of the wrong type, and leaves it out", () => {
      const Ready = { type: "Ready", status: "Unknown", timeoutSeconds: "soon" };
      const entries = read(looking({ unhealthyNodeConditions: [null, { type: "Ready", status: true }, Ready] }));
      const lists = read(looking({ unhealthyNodeConditions: 5, unhealthyExpressions: "true" }));
      const unreadable = (field: string) => ({ code: "field-unreadable", field: `spec.checks.${field}` });

      expect(entries.checks.nodeConditions).toEqual([{ type: "Ready", status: "Unknown", seconds: 0 }]);
      expect(entries.notes).toEqual([
        unreadable("unhealthyNodeConditions"),
        unreadable("unhealthyNodeConditions.timeoutSeconds"),
      ]);
      expect([lists.checks.nodeConditions, lists.checks.expressions]).toEqual([[], 0]);
      expect(lists.notes).toEqual([unreadable("unhealthyNodeConditions"), unreadable("unhealthyExpressions")]);
    });
  });

  describe("how many targets are in each state", () => {
    it("counts the healthy of the status, the unhealthy by their verdict, and the rest as waiting", () => {
      const unknown = withCondition(target("e"), "HealthCheckSucceeded", { status: "Unknown" });
      const machines = [target("a"), failed("b"), failed("c"), unjudged("d"), unknown];

      expect(read(check(5, 1), { machines }).counts).toEqual({ healthy: 1, unhealthy: 2, waiting: 2 });
    });

    it("counts as waiting a target that keeps a True inside a timeout, and one that keeps it while deleting", () => {
      const inside = withCondition(target("b"), "NodeReady", { status: "False", lastTransitionTime: at(-120) });
      const leaving = withMetadata(target("c"), { deletionTimestamp: at(-60) });

      expect(read(check(3, 1), { machines: [target("a"), inside, leaving] }).counts).toEqual({
        healthy: 1,
        unhealthy: 0,
        waiting: 2,
      });
    });

    it("counts as healthy, under a templateRef, the healthy targets that have no verdict", () => {
      const object = check(2, 2, { remediation: { templateRef: TEMPLATE } });

      expect(read(object, { machines: [unjudged("a"), unjudged("b")] }).counts).toEqual({
        healthy: 2,
        unhealthy: 0,
        waiting: 0,
      });
    });

    it("never counts under 0", () => {
      // The status was written before the verdict of the second Machine, or after it.
      expect(read(check(2, 2), { machines: [target("a"), failed("b")] }).counts).toEqual({
        healthy: 2,
        unhealthy: 1,
        waiting: 0,
      });
    });

    it("does not know the unhealthy nor the waiting without the Machines", () => {
      const status = read(check(3, 1), { machines: undefined });

      expect(status.counts).toEqual({ healthy: 1, unhealthy: undefined, waiting: undefined });
      expect(status.unhealthy).toBeUndefined();
      expect(status.next).toBeUndefined();
      expect(status.notes).toEqual([{ code: "input-not-given", input: "machines" }]);
    });

    it("does not know the healthy nor the waiting of a check with no status", () => {
      const status = read(noStatus.machineHealthCheck, { machines: [failed("a")] });

      expect(status.counts).toEqual({ healthy: undefined, unhealthy: 1, waiting: undefined });
      expect(status.trigger).toEqual({ form: "percentage", percent: 100, bound: undefined, set: false });
      expect(status.held).toEqual([]);
    });
  });

  describe("the trigger (F6)", () => {
    it.each([
      ["a range", { unhealthyInRange: "[1-3]" }, { form: "range", from: 1, bound: 3 }],
      ["a range of one number", { unhealthyInRange: "[2-2]" }, { form: "range", from: 2, bound: 2 }],
      [
        "a range before a limit",
        { unhealthyInRange: "[1-3]", unhealthyLessThanOrEqualTo: 4 },
        { form: "range", from: 1, bound: 3 },
      ],
      [
        "a limit beside an empty range",
        { unhealthyInRange: "", unhealthyLessThanOrEqualTo: 4 },
        { form: "number", bound: 4 },
      ],
      ["a number", { unhealthyLessThanOrEqualTo: 2 }, { form: "number", bound: 2 }],
      ["a number of 0", { unhealthyLessThanOrEqualTo: 0 }, { form: "number", bound: 0 }],
      [
        "a percentage, rounded down",
        { unhealthyLessThanOrEqualTo: "50%" },
        { form: "percentage", percent: 50, bound: 2, set: true },
      ],
      [
        "a percentage of 0",
        { unhealthyLessThanOrEqualTo: "0%" },
        { form: "percentage", percent: 0, bound: 0, set: true },
      ],
      ["no limit", {}, { form: "percentage", percent: 100, bound: 5, set: false }],
    ])("reads %s", (_, triggerIf, trigger) => {
      expect(read(triggered(triggerIf)).trigger).toEqual(trigger);
    });

    it.each([
      [
        "a range that ends before it begins",
        { unhealthyInRange: "[5-2]" },
        "range-reversed",
        { of: "range", range: { from: 5, to: 2 } },
      ],
      ["a range of another form", { unhealthyInRange: "1-3" }, "limit-not-valid", { of: "range" }],
      [
        "a range whose end is above 32 bits",
        { unhealthyInRange: "[1-4294967296]" },
        "limit-not-valid",
        { of: "range", range: { from: 1, to: 4294967296 } },
      ],
      ["the text of a number", { unhealthyLessThanOrEqualTo: "2" }, "limit-not-valid", { of: "limit" }],
      ["another text", { unhealthyLessThanOrEqualTo: "a few" }, "limit-not-valid", { of: "limit" }],
      ["a number that is not whole", { unhealthyLessThanOrEqualTo: 1.5 }, "limit-not-valid", { of: "limit" }],
      ["a value that is neither", { unhealthyLessThanOrEqualTo: true }, "limit-not-valid", { of: "limit" }],
    ])("finds not valid %s, which holds every remediation back", (_, triggerIf, because, written) => {
      const status = read(triggered(triggerIf));

      expect(status.trigger).toEqual({ form: "not-valid", because, ...written });
      expect(status.held).toEqual([{ cause: "trigger-not-valid", because }]);
    });
  });

  describe("what can be next (F4)", () => {
    const NO_NODE = { form: "no-node" };
    const checking = (checks: Record<string, unknown>) => check(1, 0, { checks });

    // Each entry as its name, its time in seconds from the capture and its cause.
    function nextOf(object: KubeObjectData, machines: MachineObject[], given: ClusterObject = cluster) {
      return read(object, { machines, cluster: given }).next?.map((entry) => [
        entry.machine.name,
        (entry.at - CAPTURE) / 1000,
        entry.cause,
      ]);
    }

    it("is the end of the startup timeout of a target with no Node", () => {
      const object = checking({ nodeStartupTimeoutSeconds: 100 });

      expect(nextOf(object, [withoutNodeOf("a")])).toEqual([["a", 62, NO_NODE]]);
      expect(nextOf(object, [unjudged("a")])).toEqual([]);
    });

    it("counts the startup timeout from the latest of its four starts", () => {
      const object = checking({ nodeStartupTimeoutSeconds: 100 });
      const later = { lastTransitionTime: at(-20) };
      const machine = withoutNodeOf("a");

      expect(nextOf(object, [withMetadata(machine, { creationTimestamp: at(-20) })])).toEqual([["a", 80, NO_NODE]]);
      expect(nextOf(object, [withCondition(machine, "InfrastructureReady", later)])).toEqual([["a", 80, NO_NODE]]);
      for (const type of ["InfrastructureReady", "ControlPlaneInitialized"]) {
        expect(nextOf(object, [machine], withCondition(cluster, type, later))).toEqual([["a", 80, NO_NODE]]);
      }
    });

    it("leaves out a start whose condition is not True", () => {
      const waiting = withCondition(withoutNodeOf("a"), "InfrastructureReady", {
        status: "False",
        lastTransitionTime: at(-20),
      });

      // The control plane of the Cluster was initialized 55 seconds before the capture.
      expect(nextOf(checking({ nodeStartupTimeoutSeconds: 100 }), [waiting])).toEqual([["a", 45, NO_NODE]]);
    });

    it("keeps a time that passed", () => {
      expect(nextOf(checking({ nodeStartupTimeoutSeconds: 30 }), [withoutNodeOf("a")])).toEqual([["a", -8, NO_NODE]]);
    });

    it("has no startup timeout at 0, and one of 600 seconds when it is unset", () => {
      expect(nextOf(checking({ nodeStartupTimeoutSeconds: 0 }), [withoutNodeOf("a")])).toEqual([]);
      expect(nextOf(checking({}), [withoutNodeOf("a")])).toEqual([["a", 562, NO_NODE]]);
    });

    it("is the end of the timeout of a condition of the Machine that has the status named", () => {
      const object = checking({ unhealthyMachineConditions: ONE_READY });
      const notReady = withCondition(target("a"), "NodeReady", { status: "False", lastTransitionTime: at(-120) });
      const cause = { form: "condition", type: "NodeReady", status: "False" };

      expect(nextOf(object, [notReady])).toEqual([["a", 180, cause]]);
      expect(nextOf(object, [withCondition(notReady, "NodeReady", { status: "Unknown" })])).toEqual([]);
      expect(nextOf(object, [withoutCondition(notReady, "NodeReady")])).toEqual([]);
    });

    it("reads a condition with no timeout as one of 0 seconds", () => {
      const object = checking({ unhealthyMachineConditions: [{ type: "NodeReady", status: "True" }] });

      expect(nextOf(object, [target("a")])).toMatchObject([["a", -21, { type: "NodeReady" }]]);
    });

    it("is the earliest of a target, the startup timeout first and then the order of the spec on the same time", () => {
      const machine = withCondition(withoutNodeOf("a"), "NodeReady", { status: "False", lastTransitionTime: at(-38) });
      const named = (type: string, status: string, timeoutSeconds: number) => ({ type, status, timeoutSeconds });
      const causes = (startup: number, ...unhealthyMachineConditions: object[]) =>
        nextOf(checking({ nodeStartupTimeoutSeconds: startup, unhealthyMachineConditions }), [machine]);

      expect(causes(100, named("NodeReady", "False", 99))).toMatchObject([["a", 61, { type: "NodeReady" }]]);
      expect(causes(99, named("NodeReady", "False", 100))).toEqual([["a", 61, NO_NODE]]);
      expect(causes(100, named("NodeReady", "False", 100))).toEqual([["a", 62, NO_NODE]]);
      expect(causes(0, named("InfrastructureReady", "True", 100), named("NodeReady", "False", 100))).toMatchObject([
        ["a", 62, { type: "InfrastructureReady" }],
      ]);
      expect(causes(0, named("NodeReady", "False", 100), named("InfrastructureReady", "True", 100))).toMatchObject([
        ["a", 62, { type: "NodeReady" }],
      ]);
    });

    it("sorts the targets by time, then by name, and leaves out one that is unhealthy already", () => {
      const object = checking({ nodeStartupTimeoutSeconds: 100 });
      const early = withCondition(withoutNodeOf("z"), "InfrastructureReady", { lastTransitionTime: at(-50) });
      const gone = withStatus(failed("a"), { nodeRef: undefined });

      expect(nextOf(object, [withoutNodeOf("aa"), withoutNodeOf("B"), gone, early])).toMatchObject([
        ["z", 50, NO_NODE],
        ["B", 62, NO_NODE],
        ["aa", 62, NO_NODE],
      ]);
    });

    it("counts a target that is being deleted, which the check judges too", () => {
      const leaving = withMetadata(withoutNodeOf("a"), { deletionTimestamp: at(-5) });

      expect(nextOf(checking({ nodeStartupTimeoutSeconds: 100 }), [leaving])).toEqual([["a", 62, NO_NODE]]);
    });

    it("has no target of a Cluster whose infrastructure is not ready", () => {
      const notReady = withCondition(cluster, "InfrastructureReady", { status: "False" });
      const first = withMetadata(withoutNodeOf("b"), { labels: { "cluster.x-k8s.io/control-plane": "" } });

      expect(nextOf(checking({}), [withoutNodeOf("a"), first], notReady)).toEqual([]);
    });

    it("has a control plane Machine alone before the control plane is initialized", () => {
      const starting = withCondition(cluster, "ControlPlaneInitialized", { status: "False" });
      const first = withMetadata(withoutNodeOf("b"), { labels: { "cluster.x-k8s.io/control-plane": "" } });

      expect(nextOf(checking({}), [withoutNodeOf("a"), first], starting)).toEqual([["b", 562, NO_NODE]]);
    });

    it("has no target while the check is paused, cannot reach the workload cluster or has no valid trigger", () => {
      const machines = [withoutNodeOf("a")];
      const paused = withMetadata(checking({}), { annotations: { "cluster.x-k8s.io/paused": "" } });
      const unreachable = withCondition(cluster, "RemoteConnectionProbe", { status: "False" });

      expect(nextOf(paused, machines)).toEqual([]);
      expect(nextOf(checking({}), machines, unreachable)).toEqual([]);
      expect(nextOf(triggered({ unhealthyInRange: "[5-2]" }), machines)).toEqual([]);
      // A remediation that is not allowed stops no verdict (F7).
      expect(nextOf(notAllowed(checking({})), machines)).toHaveLength(1);
    });

    it("is not known without the Cluster", () => {
      expect(read(checking({}), { machines: [withoutNodeOf("a")], cluster: undefined }).next).toBeUndefined();
    });
  });

  describe("the remediation of an unhealthy target (F8)", () => {
    const byOwner = check(1, 0);
    const byTemplate = check(1, 0, { remediation: { templateRef: TEMPLATE } });
    const ownedBy = (machine: MachineObject, ...ownerReferences: object[]) =>
      withMetadata(machine, { ownerReferences });

    function remediationIn(object: KubeObjectData, machine: MachineObject, given: ClusterObject = cluster) {
      return read(object, { machines: [machine], cluster: given }).unhealthy?.[0].remediation;
    }

    it("lists the unhealthy targets by name, each with its verdict", () => {
      const status = read(check(4, 1), { machines: [failed("b"), failed("c"), target("d"), failed("a")] });

      expect(status.unhealthy).toMatchObject([
        { machine: { kind: "Machine", name: "a" }, verdict: { type: "HealthCheckSucceeded", reason: "UnhealthyNode" } },
        { machine: { name: "b" }, verdict: { status: "False" } },
        { machine: { name: "c" } },
      ]);
    });

    it("is not marked with neither of the two conditions", () => {
      expect(remediationIn(byOwner, failed("a"))).toEqual({ state: "not-marked" });
      expect(remediationIn(byTemplate, failed("a"))).toEqual({ state: "not-marked" });
    });

    it("is marked by the condition of the way of the check when the Machine has both", () => {
      const both = withAddedCondition(withAddedCondition(failed("a"), externalMark), ownerMark);

      expect(remediationIn(byOwner, both)).toMatchObject({
        state: "marked",
        by: "owner",
        activity: {
          name: "Remediating",
          state: "Progressing",
          since: { text: at(-20) },
          condition: { reason: "WaitingForRemediation", message: "Waiting for remediation" },
        },
      });
      expect(remediationIn(byTemplate, both)).toMatchObject({
        state: "marked",
        by: "external",
        activity: { since: { text: at(-10) }, condition: { type: "ExternallyRemediated" } },
      });
    });

    it("is marked by the other condition when the Machine has that one alone", () => {
      expect(remediationIn(byOwner, withAddedCondition(failed("a"), externalMark))).toMatchObject({
        state: "marked",
        by: "external",
      });
      expect(remediationIn(byTemplate, withAddedCondition(failed("a"), ownerMark))).toMatchObject({
        state: "marked",
        by: "owner",
      });
    });

    it("is marked while its owner deletes it, and Blocked while its Cluster is paused", () => {
      // The Machine of remediation that its MachineSet remediates, with that owner.
      const machine = ownedBy(remediation.deletingMachine, MACHINE_SET);
      const pausedCluster = withSpec(remediation.cluster, { paused: true });

      expect(remediationIn(remediation.machineHealthCheck, machine, remediation.cluster)).toMatchObject({
        state: "marked",
        by: "owner",
        activity: { state: "Progressing", condition: { reason: "MachineDeleting" } },
      });
      expect(remediationIn(remediation.machineHealthCheck, machine, pausedCluster)).toMatchObject({
        state: "marked",
        activity: { state: "Blocked" },
      });
    });

    it("is deleting with a deletion timestamp and no mark, but not under a templateRef", () => {
      const leaving = withMetadata(failed("a"), { deletionTimestamp: at(-5) });

      expect(remediationIn(byOwner, leaving)).toEqual({ state: "deleting" });
      expect(remediationIn(byTemplate, leaving)).toEqual({ state: "not-marked" });
    });

    it("has no owner to answer the mark with no controller, or with a MachinePool", () => {
      const marked = withAddedCondition(failed("a"), ownerMark);
      const pool = { ...MACHINE_SET, kind: "MachinePool" };

      expect(remediationIn(byOwner, ownedBy(marked))).toEqual({ state: "no-owner" });
      expect(remediationIn(byOwner, withMetadata(marked, { ownerReferences: undefined }))).toEqual({
        state: "no-owner",
      });
      expect(remediationIn(byOwner, ownedBy(marked, { ...MACHINE_SET, controller: undefined }))).toEqual({
        state: "no-owner",
      });
      expect(remediationIn(byOwner, ownedBy(marked, pool))).toEqual({ state: "no-owner" });
      // A MachineSet, a control plane of any provider, and a kind of that name in another group act on their own.
      expect(remediationIn(byOwner, ownedBy(marked, MACHINE_SET))).toMatchObject({ state: "marked" });
      expect(remediationIn(byOwner, ownedBy(marked, { ...pool, apiVersion: "example.com/v1" }))).toMatchObject({
        state: "marked",
      });
      // The mark is what no owner answers: without it, or with one that ended, or under a templateRef, it is not said.
      expect(remediationIn(byOwner, ownedBy(failed("a")))).toEqual({ state: "not-marked" });
      expect(
        remediationIn(byOwner, ownedBy(withCondition(marked, "OwnerRemediated", { status: "True" }))),
      ).toMatchObject({ state: "marked" });
      expect(remediationIn(byTemplate, ownedBy(marked))).toMatchObject({ state: "marked", by: "owner" });
    });
  });

  describe("what holds a remediation back", () => {
    const unreachable = withCondition(cluster, "RemoteConnectionProbe", { status: "False" });
    const annotated = { annotations: { "cluster.x-k8s.io/paused": "" } };
    const heldOf = (object: KubeObjectData, context: Partial<StatusContext> = {}) => read(object, context).held;

    it("is nothing on a check that remediates", () => {
      expect(heldOf(check(1, 0), { machines: [failed("a")] })).toEqual([]);
    });

    it("is the pause, of the Cluster when it asks one, else of the check", () => {
      const pausedCluster = withSpec(cluster, { paused: true });

      expect(heldOf(withMetadata(check(2, 2), annotated))).toEqual([{ cause: "paused", by: "check" }]);
      expect(heldOf(check(2, 2), { cluster: pausedCluster })).toEqual([{ cause: "paused", by: "cluster" }]);
      expect(heldOf(withMetadata(check(2, 2), annotated), { cluster: pausedCluster })).toEqual([
        { cause: "paused", by: "cluster" },
      ]);
    });

    it("is the pause of the Cluster, not given, when the check has no annotation of its own", () => {
      const paused = withCondition(check(2, 2), "Paused", { status: "True", reason: "Paused" });
      const notRead = { cause: "cluster-not-read" };

      expect(heldOf(paused, { cluster: undefined })).toEqual([{ cause: "paused", by: "cluster" }, notRead]);
      expect(heldOf(withMetadata(paused, annotated), { cluster: undefined })).toEqual([
        { cause: "paused", by: "check" },
        notRead,
      ]);
      // A Cluster that is not paused, or no longer, while the check still says that it is.
      expect(heldOf(paused)).toEqual([{ cause: "paused", by: "check" }]);
    });

    it("is a workload cluster that cannot be reached", () => {
      expect(heldOf(check(2, 2), { cluster: unreachable })).toEqual([{ cause: "workload-cluster-unreachable" }]);
    });

    it.each([
      ["above a number", { unhealthyLessThanOrEqualTo: 2 }, 3, "above"],
      ["above a percentage", { unhealthyLessThanOrEqualTo: "40%" }, 3, "above"],
      ["above a range", { unhealthyInRange: "[1-2]" }, 3, "above"],
      ["below a range", { unhealthyInRange: "[1-2]" }, 0, "below"],
      ["neither, at the bound of a limit", { unhealthyLessThanOrEqualTo: 2 }, 2, undefined],
      ["neither, at the start of a range", { unhealthyInRange: "[1-2]" }, 1, undefined],
      ["neither, without a limit", {}, 5, undefined],
    ])("is a remediation that is not allowed, with its count %s", (_, triggerIf, count, side) => {
      expect(heldOf(notAllowed(triggered(triggerIf, 5, 5 - count)))).toEqual([
        { cause: "not-allowed", count, expectedMachines: 5, side },
      ]);
    });

    it("is a remediation that is not allowed, with no count when the status has none", () => {
      const object = notAllowed(withStatus(check(2, 1), { currentHealthy: undefined }));

      expect(heldOf(object)).toEqual([
        { cause: "not-allowed", count: undefined, expectedMachines: 2, side: undefined },
      ]);
      // Two counts of different passes: never under 0.
      expect(heldOf(notAllowed(check(1, 2)))).toMatchObject([{ cause: "not-allowed", count: 0 }]);
    });

    it("is a Cluster whose infrastructure is not ready, or whose control plane is not initialized", () => {
      expect(
        heldOf(check(2, 2), { cluster: withCondition(cluster, "InfrastructureReady", { status: "False" }) }),
      ).toEqual([{ cause: "infrastructure-not-ready" }]);
      expect(heldOf(check(2, 2), { cluster: withoutCondition(cluster, "ControlPlaneInitialized") })).toEqual([
        { cause: "control-plane-not-initialized" },
      ]);
    });

    it("is, under a templateRef, the targets that show no request", () => {
      const templated = check(4, 1, { remediation: { templateRef: TEMPLATE } });
      const machines = [target("a"), failed("b"), withAddedCondition(failed("c"), externalMark), unjudged("d")];

      // The one that waits and the one that is not marked.
      expect(heldOf(templated, { machines })).toEqual([{ cause: "not-asked", targets: 2 }]);
      expect(heldOf(check(4, 1), { machines })).toEqual([]);
      expect(heldOf(templated, { machines: undefined })).toEqual([]);
      // Before the first pass nothing says whether a remediation is allowed.
      expect(heldOf(withoutCondition(templated, "RemediationAllowed"), { machines })).toEqual([]);
      expect(heldOf(notAllowed(templated), { machines })).toMatchObject([{ cause: "not-allowed" }]);
      expect(
        heldOf(check(2, 1, { remediation: { templateRef: TEMPLATE } }), {
          machines: [target("a"), withAddedCondition(failed("c"), externalMark)],
        }),
      ).toEqual([]);
    });

    it("is not all known without the Cluster", () => {
      const status = read(check(2, 2), { cluster: undefined });

      expect(status.held).toEqual([{ cause: "cluster-not-read" }]);
      expect(status.notes).toEqual([{ code: "input-not-given", input: "cluster" }]);
    });

    it("lists the causes in the order of the spec", () => {
      const object = withMetadata(notAllowed(triggered({ unhealthyInRange: "[5-2]" }, 2, 1)), annotated);
      const starting = withCondition(unreachable, "InfrastructureReady", { status: "False" });
      const templated = check(2, 1, { remediation: { templateRef: TEMPLATE } });
      const first = withoutCondition(
        withCondition(cluster, "InfrastructureReady", { status: "False" }),
        "ControlPlaneInitialized",
      );
      const causes = (each: KubeObjectData, given: ClusterObject | undefined) =>
        heldOf(each, { cluster: given }).map(({ cause }) => cause);

      expect(causes(object, starting)).toEqual([
        "paused",
        "workload-cluster-unreachable",
        "trigger-not-valid",
        "not-allowed",
        "infrastructure-not-ready",
      ]);
      expect(causes(templated, first)).toEqual([
        "infrastructure-not-ready",
        "control-plane-not-initialized",
        "not-asked",
      ]);
      expect(causes(templated, undefined)).toEqual(["not-asked", "cluster-not-read"]);
    });
  });

  describe("the notes, and the next change", () => {
    it("notes a field of the wrong type, once, and reads it as absent", () => {
      const object = withStatus(
        check(1, 0, {
          checks: { nodeStartupTimeoutSeconds: "soon", unhealthyMachineConditions: [null, 5] },
          remediation: { triggerIf: 7 },
        }),
        { currentHealthy: "one" },
      );
      const status = read(object, { machines: [withoutNodeOf("a")] });

      expect(status.notes).toEqual(
        [
          "spec.remediation.triggerIf",
          "status.currentHealthy",
          "spec.checks.unhealthyMachineConditions",
          "spec.checks.nodeStartupTimeoutSeconds",
        ].map((field) => ({ code: "field-unreadable", field })),
      );
      expect(status.counts.healthy).toBeUndefined();
      expect(status.trigger).toMatchObject({ form: "percentage", set: false });
      expect(status.next).toMatchObject([{ at: CAPTURE + 562_000 }]);
    });

    it("changes at the earliest time ahead, of what can be next and of the thresholds of the remediations", () => {
      const object = check(3, 0, { checks: { nodeStartupTimeoutSeconds: 30, unhealthyMachineConditions: ONE_READY } });
      const due = withoutNodeOf("a");
      const inside = withCondition(target("b"), "NodeReady", { status: "False", lastTransitionTime: at(-120) });
      const marked = withAddedCondition(failed("c"), ownerMark);
      // The 30 minutes after the creation of the Cluster, 93 seconds before the capture, which is the floor of a
      // threshold (SPEC-0003, P2).
      const threshold = CAPTURE + (1800 - 93) * 1000;

      expect(read(object, { machines: [due] }).changesAt).toBeUndefined();
      expect(read(object, { machines: [marked] }).changesAt).toBe(threshold);
      expect(read(object, { machines: [due, inside, marked] }).changesAt).toBe(CAPTURE + 180_000);
    });

    it("changes after the time of the evaluation, never at it", () => {
      const object = check(2, 0, { checks: { nodeStartupTimeoutSeconds: 100 } });
      const early = withCondition(withoutNodeOf("a"), "InfrastructureReady", { lastTransitionTime: at(-50) });
      const machines = [early, withoutNodeOf("b")];

      expect(read(object, { machines, now: CAPTURE + 50_000 }).changesAt).toBe(CAPTURE + 62_000);
      expect(read(object, { machines, now: CAPTURE + 62_000 }).changesAt).toBeUndefined();
    });

    it("notes the checks of the namespace that the threshold of a remediation needs and was not given", () => {
      const object = withStatus(check(1, 0, { checks: { nodeStartupTimeoutSeconds: 3600 } }), { targets: ["a"] });
      const marked = withAddedCondition(failed("a"), ownerMark);
      const missing = [{ code: "input-not-given", input: "healthChecks" }];
      const thresholdOf = (status: HealthCheckStatus) => {
        const found = status.unhealthy?.[0].remediation;

        return found?.state === "marked" ? found.activity.threshold : undefined;
      };
      const without = read(object, { machines: [marked] });
      const given = read(object, { machines: [marked], healthChecks: [object] });

      expect([thresholdOf(without)?.seconds, without.notes]).toEqual([600, missing]);
      expect([thresholdOf(given)?.seconds, given.notes]).toEqual([3600, []]);
      // As the Machine itself reads and notes it.
      expect(statusIn(marked).notes).toEqual(missing);
      expect(statusIn(marked, { healthChecks: [object] }).activities).toMatchObject({
        activities: [{ name: "Remediating", threshold: thresholdOf(given) }],
      });
      expect(read(object, { machines: [failed("a")] }).notes).toEqual([]);
    });

    it("notes a target whose conditions cannot be read, in the health of the check too", () => {
      const machines = [withStatus(target("a"), { conditions: "broken" })];
      const notes = [{ code: "field-unreadable", field: "machines.status.conditions" }];
      const status = read(check(1, 0), { machines });

      expect(status.counts).toEqual({ healthy: 0, unhealthy: 0, waiting: 1 });
      expect(status.notes).toEqual(notes);
      expect(statusIn(check(1, 0), { machines }).notes).toEqual(notes);
    });

    it("notes a time of the evaluation that is no number, and has no next change", () => {
      const status = read(check(1, 0), { machines: [withoutNodeOf("a")], now: Number.NaN });

      expect(status.changesAt).toBeUndefined();
      expect(status.notes).toEqual([{ code: "field-unreadable", field: "now" }]);
    });

    it("never throws, whatever a field holds", () => {
      const JUNK = [null, 5, -1, "x", true, [], {}, [null], [5], [{}], { type: 5 }];
      const base = check(1, 0, {
        checks: { nodeStartupTimeoutSeconds: 30, unhealthyMachineConditions: ONE_READY },
        remediation: { triggerIf: { unhealthyInRange: "[1-2]" }, templateRef: TEMPLATE },
      });
      const machine = withAddedCondition(failed("a"), ownerMark);

      for (const junk of JUNK) {
        const objects = [
          withoutStatus(base),
          { ...base, status: junk },
          { ...base, spec: junk },
          { ...base, metadata: junk },
          withStatus(base, { conditions: junk, expectedMachines: junk, currentHealthy: junk }),
          withSpec(base, { checks: junk, remediation: junk }),
          withSpec(base, {
            checks: {
              nodeStartupTimeoutSeconds: junk,
              unhealthyMachineConditions: junk,
              unhealthyNodeConditions: junk,
              unhealthyExpressions: junk,
            },
            remediation: { triggerIf: junk, templateRef: junk },
          }),
          withSpec(base, {
            checks: { unhealthyMachineConditions: [{ type: "NodeReady", status: junk, timeoutSeconds: junk }] },
            remediation: { triggerIf: { unhealthyInRange: junk, unhealthyLessThanOrEqualTo: junk } },
          }),
        ];
        const machines = [
          junk,
          { ...machine, metadata: junk },
          { ...machine, status: junk },
          { ...machine, spec: junk },
          withStatus(machine, { conditions: junk }),
          withStatus(withoutNodeOf("b"), { nodeRef: junk }),
          withMetadata(machine, { ownerReferences: junk, labels: junk, creationTimestamp: junk, name: junk }),
          withMetadata(machine, { ownerReferences: [junk], deletionTimestamp: junk, annotations: junk }),
        ] as MachineObject[];
        const clusters = [
          cluster,
          junk,
          { ...cluster, status: junk },
          { ...cluster, spec: junk },
          withStatus(cluster, { conditions: junk }),
        ] as ClusterObject[];

        for (const object of [...objects, base]) {
          for (const given of clusters) {
            expect(read(object as KubeObjectData, { machines, cluster: given }).held).toBeInstanceOf(Array);
          }
        }
      }
    });
  });
});

describe("a MachineDrainRule", () => {
  it("has no health, no mark and no remediation", () => {
    const status = statusIn(noStatus.machineDrainRule);

    expect(status).toMatchObject({
      health: { health: "none", because: "no status" },
      freshness: [],
      remediation: undefined,
      notes: [],
    });
  });
});

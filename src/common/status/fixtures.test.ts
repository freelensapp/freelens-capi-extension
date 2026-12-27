// The cases on the fixtures of SPEC-0002 (SPEC-0003, "Tests", the table "The fixtures of SPEC-0002 give these
// results"): each set read from its files with the YAML reader of the scripts of the test environment, each object
// evaluated with the context that a view builds from the same set (test/status-views.ts), every provider available,
// as on the tier that installs with clusterctl, which has no object of the operator to tell (P24). Every case first
// asserts, on the fixture, the conditions that its row names, so that a capture in another state fails as such and
// not as a fault of the model; then the health with its issues, the tone, the activities and the marks of its row,
// at the capture and past the thresholds.
//
// - "At the capture" is the time of the capture, `CAPTURE_TIME` of the scripts, from which the fixtures keep every
//   time as an offset; "past the thresholds" is 30 minutes and one second after it. Every time that a threshold
//   counts from is at or before the capture, and every MachineHealthCheck of the sets leaves the threshold of a
//   Machine at 600 seconds, its `nodeStartupTimeoutSeconds` unset, 0 or 600 (D2), which the first cases check on
//   every set: so no threshold of the model is longer than the 30 minutes of a Cluster (P2).
// - Every row but those of `provisioning` is read after the 30 minutes of its Cluster: when the capture falls within
//   them, the case moves the creation of the Cluster back by 30 minutes, the one field it changes. A view that reads
//   a set applied with its times moved to the present, as the sessions of SPEC-0004 do, reads it within those 30
//   minutes, where the floor of P2 keeps every activity of the Cluster that is Progressing, Deleting and Paused apart,
//   in the tone of progress; one that is Blocked, as the Remediating of `control-plane-single` and the Upgrading of
//   `topology-hook-blocked` and of `topology-deferred`, has that of a warning at any time.

import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CAPTURE_TIME, FIXTURES_FOLDER, isTime, readFixtureSet } from "../../../e2e/scripts/fixtures.mts";
import { fixtureSetWithClass, ofKind } from "../../../test/fixture-sets";
import {
  ADDONS,
  BOOTSTRAP,
  CONTROL_PLANE,
  CORE,
  conditionOf,
  issuesOf,
  KAMAJI,
  nameOf as name,
  ObjectSet,
  offsetFrom,
  path,
  ROLES,
  readStatus,
} from "../../../test/status-views";
import { checksOf, healthCheckOf, statusOf } from "./index";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { Condition, StatusReading } from "../../../test/status-views";
import type { Activity } from "./activity";
import type { Fields } from "./fields";
import type { HealthCheckStatus, KubeObjectData, ObjectStatus, StatusContext } from "./index";

const SECOND = 1000;
// The thresholds of D2: one Machine, which a MachineHealthCheck of these sets leaves at 600 seconds; a deletion; the
// first provisioning of a Cluster.
const MACHINE = 600 * SECOND;
const DELETION = 900 * SECOND;
const CLUSTER = 1800 * SECOND;

const CAPTURE = Date.parse(CAPTURE_TIME);
const PAST = CAPTURE + CLUSTER + SECOND;

const IPAM = "ipam.cluster.x-k8s.io/v1beta2";

const FIXTURES = resolve(import.meta.dirname, "..", "..", "..", FIXTURES_FOLDER);

function instantOf(text: unknown): number {
  const instant = typeof text === "string" ? Date.parse(text) : Number.NaN;

  expect(instant, `a time: ${String(text)}`).not.toBeNaN();
  return instant;
}

const created = (object: KubeObject) => instantOf(object.metadata.creationTimestamp);
const deleted = (object: KubeObject) => instantOf(object.metadata.deletionTimestamp);
const transition = (object: KubeObject, type: string) => instantOf(conditionOf(object, type)?.lastTransitionTime);

// An instant as its offset from the capture, which the expectations and their failures print.
function offset(instant: number | undefined): string {
  return offsetFrom(CAPTURE, instant);
}

// What a case asserts of a result, every time written as its offset from the capture: the issues of its health
// with the rest, whatever the word, since the details list them for an Unhealthy object too.
interface Reading extends StatusReading {
  readonly issues: readonly string[];
}

function read(status: ObjectStatus): Reading {
  return { ...readStatus(status, CAPTURE), issues: issuesOf(status) };
}

// The activities of a result, with their tones and conditions, which the reading does not carry.
function activitiesOf(status: ObjectStatus): readonly Activity[] {
  return status.activities.state === "read" ? status.activities.activities : [];
}

// The one object of a kind in a set.
function only(set: ObjectSet, kind: string, apiVersion = CORE): KubeObject {
  const found = set.ofKind(kind, apiVersion);

  expect(found.map(name), `${set.label} has one ${kind}`).toHaveLength(1);
  return found[0];
}

// The Cluster of a set moved back by 30 minutes when the capture falls within them, the one field the case changes.
function settled(objects: readonly KubeObject[]): KubeObject[] {
  return objects.map((object) => {
    if (object.kind !== "Cluster" || object.apiVersion !== CORE || CAPTURE - created(object) >= CLUSTER) return object;
    return {
      ...object,
      metadata: {
        ...object.metadata,
        creationTimestamp: new Date(created(object) - CLUSTER).toISOString().replace(".000Z", "Z"),
      },
    };
  });
}

function readSet(state: string): KubeObject[] {
  return readFixtureSet(resolve(FIXTURES, state));
}

function fixture(state: string): ObjectSet {
  const objects = readSet(state);

  return new ObjectSet(state, state === "provisioning" || state === "kamaji-provisioning" ? objects : settled(objects));
}

// The fixture holds a condition of the row: its status, and its reason when the row names one.
function expectCondition(object: KubeObject, type: string, status: string, reason?: string): void {
  const found = conditionOf(object, type);

  expect(
    { status: found?.status, ...(reason === undefined ? {} : { reason: found?.reason }) },
    `${name(object)}: ${type}`,
  ).toEqual({ status, ...(reason === undefined ? {} : { reason }) });
}

function expectNoCondition(object: KubeObject, type: string): void {
  expect(conditionOf(object, type), `${name(object)} has no ${type}`).toBeUndefined();
}

// No condition of an activity `True`: the conditions of negative polarity that H2 reads, `Paused` and `Deleting` apart.
function expectNoActivityCondition(object: KubeObject): void {
  for (const type of ["RollingOut", "ScalingUp", "ScalingDown", "Remediating", "Updating"]) {
    expect(conditionOf(object, type)?.status, `${name(object)}: ${type}`).not.toBe("True");
  }
}

// A deprecated condition of an object, of its `status.deprecated.v1beta1`, which no rule of the model reads and which
// the sets written by hand say as the controllers write it.
interface DeprecatedCondition extends Condition {
  readonly severity?: string;
}

function deprecatedOf(object: KubeObject, type: string): DeprecatedCondition | undefined {
  const conditions = path(object, "status", "deprecated", "v1beta1", "conditions") as DeprecatedCondition[] | undefined;

  return conditions?.find((condition) => condition.type === type);
}

// The conditions of a Cluster with no workers that are `False` from its first status, the second of its
// `WorkersAvailable` `NoWorkers`: with no part that reports the activity the Cluster writes it `False`, and its control
// plane, which reports it later, has it `False` too
// (core/reconcilers/cluster/cluster_controller_status.go:905-927, 1053-1081).
function expectFromTheFirstStatus(cluster: KubeObject, types: readonly string[]): void {
  expectCondition(cluster, "WorkersAvailable", "True", "NoWorkers");
  for (const type of types) {
    expectCondition(cluster, type, "False");
    expect(offset(transition(cluster, type)), `${name(cluster)}: ${type}`).toBe(
      offset(transition(cluster, "WorkersAvailable")),
    );
  }
}

// The Cluster of a row read after its first provisioning: its control plane initialized, so that no object of it takes
// that first provisioning for its tone (D2), and its workload cluster reachable, so that no object of it carries the
// mark of P25.
function expectReachable(cluster: KubeObject): void {
  expectCondition(cluster, "ControlPlaneInitialized", "True");
  expectCondition(cluster, "RemoteConnectionProbe", "True");
}

function hasNode(machine: KubeObject): boolean {
  return typeof path(machine, "status", "nodeRef", "name") === "string";
}

function expectMachineStarting(machine: KubeObject, node: boolean): void {
  expect(hasNode(machine), `${name(machine)} has a Node`).toBe(node);
  expectCondition(machine, "Available", "False");
  expect(machine.metadata.deletionTimestamp, `${name(machine)} is not deleting`).toBeUndefined();
  expect(CAPTURE - created(machine), `${name(machine)} is younger than its threshold`).toBeLessThan(MACHINE);
}

// Every set of the fixtures, by its folder.
const STATES = [
  "provisioning",
  "healthy",
  "machine-without-node",
  "rolling-out",
  "scaling-up",
  "scaling-up-held",
  "scaling-down",
  "paused",
  "deleting",
  "upgrading",
  "without-topology",
  "machine-pools",
  "machine-pool-without-machines",
  "remediation",
  "no-status",
  // The set of SPEC-0008, P9, written by hand.
  "machine-states",
  // The set of SPEC-0009, P14, captured from the real project.
  "rollout-states",
  // The sets of SPEC-0011, P16, written by hand.
  "control-plane-remediating",
  "control-plane-single",
  "control-plane-external-etcd",
  // The Kamaji sets of SPEC-0028, captured from the provider (P1).
  "kamaji-provisioning",
  "kamaji-healthy",
  "kamaji-scaling",
  "kamaji-upgrading",
  "kamaji-version-refused",
  "kamaji-sleeping",
  "kamaji-not-ready",
  "kamaji-paused",
  "kamaji-deleting",
  // The set of SPEC-0013, P14, written by hand.
  "health-check-states",
  // The sets of SPEC-0012, P15, written by hand.
  "topology-states",
  "topology-shared-class",
  "topology-failed",
  "topology-hook-blocked",
  "topology-deferred",
  "topology-pending",
  // The set of SPEC-0010, P12, written by hand.
  "machine-pool-states",
  // The set of SPEC-0015, P15, written by hand.
  "ip-addresses",
  // The set of SPEC-0014, written by hand.
  "bootstrap-content",
];

describe("the fixture sets", () => {
  it("are every set of the folder of the fixtures", () => {
    expect(
      readdirSync(FIXTURES, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort(),
    ).toEqual([...STATES].sort());
  });

  it("start every threshold at or before the capture, and leave the threshold of every Machine at 600 seconds", () => {
    const later: string[] = [];
    const timeouts: string[] = [];

    for (const state of STATES) {
      for (const object of readSet(state)) {
        // The times that a threshold counts from: a creation, a deletion and the transition of a condition (P2).
        const conditions = (path(object, "status", "conditions") as Condition[] | undefined) ?? [];
        const starts = [
          object.metadata.creationTimestamp,
          object.metadata.deletionTimestamp,
          ...conditions.map((condition) => condition.lastTransitionTime),
        ];

        for (const start of starts) {
          if (typeof start === "string" && isTime(start) && Date.parse(start) > CAPTURE) {
            later.push(`${state} ${name(object)} ${start}`);
          }
        }
        if (object.kind === "MachineHealthCheck") {
          const timeout = path(object, "spec", "checks", "nodeStartupTimeoutSeconds");

          // Unset and 0 leave a Machine the 600 seconds of the project, which the views count (D2).
          if (![undefined, 0, 600].includes(timeout as number)) timeouts.push(`${state} ${name(object)} ${timeout}`);
        }
      }
    }
    expect(later).toEqual([]);
    expect(timeouts).toEqual([]);
  });

  // The control plane aggregates the deprecated `Ready` of its Machines with the reason of the first that is not
  // `True` and, for its message, the count of those that are, never the words of a Machine
  // (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:482;
  // util/conditions/deprecated/v1beta1/getter.go:253-273; merge_strategies.go:130-146). Its own deprecated `Ready`
  // repeats one of its conditions, reason and message (kubeadmcontrolplane_controller.go:353-364), and the Cluster
  // repeats that `Ready` in its `ControlPlaneReady` and in its own `Ready`
  // (core/reconcilers/cluster/cluster_controller_phases.go:305), each no earlier than what it repeats, since a new
  // message moves the time of a deprecated condition (util/conditions/deprecated/v1beta1/setter.go:41-63, 253-262).
  it("count the Machines in the deprecated MachinesReady of a control plane, and repeat its deprecated Ready on its Cluster", () => {
    const said = ({ status, reason, severity, message }: DeprecatedCondition) => ({
      status,
      reason,
      severity,
      message,
    });
    const counted: string[] = [];

    for (const state of STATES) {
      const set = fixture(state);

      for (const controlPlane of set.ofKind("KubeadmControlPlane", CONTROL_PLANE)) {
        const machines = set.controlledBy(controlPlane, "Machine");
        const ready = machines.filter((machine) => deprecatedOf(machine, "Ready")?.status === "True");
        const machinesReady = deprecatedOf(controlPlane, "MachinesReady");
        const summary = deprecatedOf(controlPlane, "Ready");

        if (machinesReady?.status === "False") {
          expect(machinesReady.message, state).toBe(`${ready.length} of ${machines.length} completed`);
          counted.push(state);
        }
        if (summary?.status !== "False") continue;

        const repeated = ["MachinesSpecUpToDate", "Resized", "MachinesReady"]
          .map((type) => deprecatedOf(controlPlane, type))
          .find((condition) => condition?.reason === summary.reason) as DeprecatedCondition;

        expect(said(summary), state).toEqual(said(repeated));
        expect(instantOf(summary.lastTransitionTime), state).toBeGreaterThanOrEqual(
          instantOf(repeated.lastTransitionTime),
        );
        for (const type of ["ControlPlaneReady", "Ready"]) {
          const mirrored = deprecatedOf(only(set, "Cluster"), type) as DeprecatedCondition;

          expect(said(mirrored), `${state} ${type}`).toEqual(said(summary));
          expect(instantOf(mirrored.lastTransitionTime), `${state} ${type}`).toBeGreaterThanOrEqual(
            instantOf(summary.lastTransitionTime),
          );
        }
      }
    }
    expect(counted).toEqual(["control-plane-remediating", "control-plane-single"]);
  });

  // The deprecated condition of a rollout counts the Machines that are up to date, so by its message it is no older
  // than the `UpToDate` `True` that the same reconcile writes on the last of them
  // (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:544, 1114-1170).
  it("say a rollout of a control plane no earlier than the last Machine that its message counts up to date", () => {
    const counted: string[] = [];

    for (const state of STATES) {
      const set = fixture(state);

      for (const controlPlane of set.ofKind("KubeadmControlPlane", CONTROL_PLANE)) {
        const rollout = deprecatedOf(controlPlane, "MachinesSpecUpToDate");
        const upToDate = set
          .controlledBy(controlPlane, "Machine")
          .filter((machine) => conditionOf(machine, "UpToDate")?.status === "True");

        if (rollout?.status !== "False") continue;
        expect(rollout.message, state).toContain(`(${upToDate.length} replicas up to date)`);
        for (const machine of upToDate) {
          expect(instantOf(rollout.lastTransitionTime), `${state} ${name(machine)}`).toBeGreaterThanOrEqual(
            transition(machine, "UpToDate"),
          );
          counted.push(state);
        }
      }
    }
    expect(counted.sort()).toEqual(["control-plane-remediating", "scaling-up-held", "topology-pending", "upgrading"]);
  });
});

describe("A Cluster provisioning", () => {
  const set = fixture("provisioning");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const [machine] = set.controlledBy(controlPlane, "Machine");
  // The infrastructure machine that the control plane Machine names.
  const infrastructure = set.named(
    "DevMachine",
    String(path(machine, "spec", "infrastructureRef", "name")),
  ) as KubeObject;
  const resourceSet = only(set, "ClusterResourceSet", ADDONS);
  const healthChecks = set.ofKind("MachineHealthCheck");
  const firstProvisioning = created(cluster) + CLUSTER;

  function clusterHas() {
    expectCondition(cluster, "ControlPlaneInitialized", "False");
    expectCondition(cluster, "Available", "False");
    expectCondition(cluster, "ScalingUp", "False");
    for (const type of ["ControlPlaneMachinesReady", "WorkerMachinesReady"]) expectCondition(cluster, type, "False");
    expect(CAPTURE - created(cluster)).toBeLessThan(CLUSTER);
  }

  function controlPlaneHas() {
    clusterHas();
    expect(path(controlPlane, "status", "initialization", "controlPlaneInitialized")).toBeUndefined();
    expectCondition(controlPlane, "ScalingUp", "False");
    expectCondition(controlPlane, "Initialized", "False");
    expectCondition(controlPlane, "MachinesReady", "False");
    expect(set.controlledBy(controlPlane, "Machine").map(name)).toEqual([name(machine)]);
    expect(hasNode(machine)).toBe(false);
  }

  // The DevMachine of the control plane Machine: provisioned, as the field of its contract says (P17), its bootstrap
  // still running.
  function infrastructureHas() {
    controlPlaneHas();
    expect(infrastructure, "the DevMachine of the control plane Machine").toBeDefined();
    expect(path(infrastructure, "status", "initialization", "provisioned")).toBe(true);
    expectCondition(infrastructure, "Ready", "False");
    expectCondition(infrastructure, "BootstrapCompleted", "False");
    for (const type of ["CGroupsReady", "ContainerProvisioned", "PreLoadedImagesReady"]) {
      expectCondition(infrastructure, type, "True");
    }
  }

  // The ClusterResourceSet of kindnet: its Cluster, in its first provisioning, cannot be reached yet, and its binding
  // has no entry of the resource (P12).
  function resourceSetHas() {
    clusterHas();
    expectCondition(cluster, "RemoteConnectionProbe", "False");
    expectCondition(resourceSet, "ResourcesApplied", "False", "InternalError");
    expect(
      set.ofKind("ClusterResourceSetBinding", ADDONS).map((binding) => ({
        cluster: path(binding, "spec", "clusterName"),
        bindings: path(binding, "spec", "bindings"),
      })),
    ).toEqual([{ cluster: cluster.metadata.name, bindings: [{ clusterResourceSetName: resourceSet.metadata.name }] }]);
  }

  // Its MachineHealthChecks: fewer healthy targets than expected, none of them failing a check, since they start.
  function healthChecksHave() {
    clusterHas();
    expect(healthChecks.map(name)).toHaveLength(2);
    for (const check of healthChecks) {
      const targets = (path(check, "status", "targets") as string[] | undefined) ?? [];

      expectCondition(check, "RemediationAllowed", "True");
      expect(path(check, "status", "currentHealthy"), name(check)).toBeLessThan(
        path(check, "status", "expectedMachines") as number,
      );
      expect(targets.length, name(check)).toBeGreaterThan(0);
      for (const target of targets) {
        const targetMachine = set.named("Machine", target) as KubeObject;

        expect(targetMachine, target).toBeDefined();
        expect(hasNode(targetMachine), `${target} has a Node`).toBe(false);
        expect(conditionOf(targetMachine, "HealthCheckSucceeded")?.status, target).not.toBe("False");
      }
    }
  }

  it("the Cluster, at the capture: Unhealthy, in the tone of progress for its first 30 minutes, Provisioning since its creation", () => {
    clusterHas();
    expect(read(set.statusOf(cluster, CAPTURE))).toEqual({
      health: "Unhealthy",
      issues: ["ControlPlaneInitialized", "ControlPlaneMachinesReady", "WorkerMachinesReady"],
      tone: `progress by Provisioning until ${offset(firstProvisioning)}`,
      activities: [`Provisioning Progressing since ${offset(created(cluster))}`],
      marks: [],
      notes: [],
    });
  });

  it("the Cluster, past the thresholds: Unhealthy, in the tone of a warning", () => {
    clusterHas();
    expect(read(set.statusOf(cluster, PAST))).toEqual({
      health: "Unhealthy",
      issues: ["ControlPlaneInitialized", "ControlPlaneMachinesReady", "WorkerMachinesReady"],
      tone: "warning by Provisioning",
      activities: [`Provisioning Progressing since ${offset(created(cluster))}`],
      marks: [],
      notes: [],
    });
  });

  it("its KubeadmControlPlane, at the capture: Unhealthy, in the tone of progress, Provisioning since its Machine was created", () => {
    controlPlaneHas();
    // The threshold of its Machine, raised to the end of the 30 minutes of the Cluster (P2).
    expect(read(set.statusOf(controlPlane, CAPTURE))).toEqual({
      health: "Unhealthy",
      issues: ["Initialized", "MachinesReady"],
      tone: `progress by Provisioning until ${offset(Math.max(created(machine) + MACHINE, firstProvisioning))}`,
      activities: [`Provisioning Progressing since ${offset(created(machine))}`],
      marks: [],
      notes: [],
    });
  });

  it("its KubeadmControlPlane, past the thresholds: Unhealthy, in the tone of a warning", () => {
    controlPlaneHas();
    expect(read(set.statusOf(controlPlane, PAST))).toEqual({
      health: "Unhealthy",
      issues: ["Initialized", "MachinesReady"],
      tone: "warning by Provisioning",
      activities: [`Provisioning Progressing since ${offset(created(machine))}`],
      marks: [],
      notes: [],
    });
  });

  // Idle, its contract field set (P17): the tone of progress comes from the first provisioning of its Cluster alone.
  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past the thresholds", PAST],
  ] as const) {
    it(`the DevMachine of its control plane Machine, ${label}: Unhealthy from BootstrapCompleted, Idle, in the tone of ${now === CAPTURE ? "progress of the first provisioning of its Cluster (D2)" : "a warning"}`, () => {
      infrastructureHas();
      expect(read(set.statusOf(infrastructure, now))).toEqual({
        health: "Unhealthy",
        issues: ["BootstrapCompleted"],
        tone:
          now === CAPTURE ? `progress by Provisioning until ${offset(firstProvisioning)}` : "warning by Provisioning",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    });

    it(`its ClusterResourceSet, ${label}: Unhealthy, its resource missing from the binding of its Cluster, with the reason of its deprecated ResourcesApplied (SPEC-0014, P6), Idle, in the tone of ${now === CAPTURE ? "progress of the first provisioning of that Cluster (P12, D2)" : "a warning"}`, () => {
      resourceSetHas();
      expect(read(set.statusOf(resourceSet, now))).toEqual({
        health: "Unhealthy",
        issues: [`resource ${resourceSet.metadata.name}`],
        tone:
          now === CAPTURE ? `progress by Provisioning until ${offset(firstProvisioning)}` : "warning by Provisioning",
        activities: ["Idle"],
        marks: [],
        notes: ["deprecated-reason: ResourcesApplied RemoteClusterClientFailed"],
      });
    });

    it(`its KubeadmConfigs, ${label}: that of its worker with the wait of its deprecated DataSecretAvailable (SPEC-0014, P6), that of its control plane, which made its data Secret, with no note`, () => {
      const configs = set.ofKind("KubeadmConfig", BOOTSTRAP);
      const notes = configs.map((config) => read(set.statusOf(config, now)).notes);

      expect(configs.map((config) => conditionOf(config, "Ready")?.status)).toEqual(["True", "False"]);
      expect(notes).toEqual([[], ["deprecated-reason: DataSecretAvailable WaitingForControlPlaneAvailable"]]);
    });

    it(`its MachineHealthChecks, whose targets start, ${label}: Healthy (P11), Idle`, () => {
      healthChecksHave();
      for (const check of healthChecks) {
        expect(read(set.statusOf(check, now)), name(check)).toEqual({
          health: "Healthy",
          issues: [],
          tone: "health",
          activities: ["Idle"],
          marks: [],
          notes: [],
        });
      }
    });
  }
});

describe("Provisioned and healthy", () => {
  const set = fixture("healthy");
  const kinds: [string, string][] = [
    ["Cluster", CORE],
    ["KubeadmControlPlane", CONTROL_PLANE],
    ["MachineDeployment", CORE],
    ["MachineSet", CORE],
    ["Machine", CORE],
    ["KubeadmConfig", BOOTSTRAP],
  ];
  const objects = kinds.flatMap(([kind, apiVersion]) => set.ofKind(kind, apiVersion));
  const summaries: Readonly<Record<string, string>> = {
    Cluster: "Available",
    KubeadmControlPlane: "Available",
    MachineDeployment: "Available",
    Machine: "Ready",
    KubeadmConfig: "Ready",
  };
  const NEGATIVE = new Set(["Paused", "Deleting", "RollingOut", "ScalingUp", "ScalingDown", "Remediating", "Updating"]);

  function has(object: KubeObject) {
    const summary = summaries[object.kind];

    if (summary === undefined) {
      // A MachineSet has no summary: what stands for one is every replica available (P9).
      expect(path(object, "status", "availableReplicas"), name(object)).toBe(path(object, "spec", "replicas"));
    } else {
      expectCondition(object, summary, "True");
    }
    for (const condition of (path(object, "status", "conditions") as Condition[] | undefined) ?? []) {
      if (!NEGATIVE.has(condition.type)) {
        expect(condition.status, `${name(object)}: ${condition.type}`).not.toBe("False");
      }
    }
    expectNoActivityCondition(object);
    if (object.kind === "Machine") expectCondition(object, "Ready", "True");
  }

  it("the Cluster, its control plane, MachineDeployments, MachineSets, Machines and KubeadmConfigs: Healthy and Idle", () => {
    expectReachable(only(set, "Cluster"));
    for (const [kind, apiVersion] of kinds) expect(set.ofKind(kind, apiVersion).length, kind).toBeGreaterThan(0);
    for (const object of objects) {
      has(object);
      for (const now of [CAPTURE, PAST]) {
        expect(read(set.statusOf(object, now)), `${name(object)} at ${offset(now)}`).toEqual({
          health: "Healthy",
          issues: [],
          tone: "health",
          activities: ["Idle"],
          marks: [],
          notes: [],
        });
      }
    }
  });

  it("its templates and its bindings: no health and no activity, the DevMachineTemplates with the capacity that the development provider writes (P16)", () => {
    const templates = set.objects.filter(
      (object) => object.kind.endsWith("Template") || object.kind === "ClusterResourceSetBinding",
    );

    expect(templates.length).toBeGreaterThan(0);
    for (const object of templates) {
      if (object.kind === "DevMachineTemplate") {
        expect(Object.keys(object.status ?? {}), name(object)).toEqual(["capacity"]);
      } else {
        expect(object.status, name(object)).toBeUndefined();
      }
      expect(read(set.statusOf(object, CAPTURE)), name(object)).toEqual({
        health: "none: no status",
        issues: [],
        tone: "health",
        activities: ["none"],
        marks: [],
        notes: [],
      });
    }
  });
});

describe("A Machine that never got a Node", () => {
  const set = fixture("machine-without-node");
  const machine = set.ofKind("Machine").find((each) => !hasNode(each)) as KubeObject;
  const machineSet = set.ofKind("MachineSet").find((each) => set.controlledBy(each, "Machine").includes(machine));
  const cluster = only(set, "Cluster");
  const threshold = () => created(machine) + MACHINE;

  function machineHas() {
    expectReachable(cluster);
    expect(machine, "a Machine with no Node").toBeDefined();
    expect(path(machine, "status", "phase")).toBe("Provisioned");
    expectCondition(machine, "BootstrapConfigReady", "True");
    expectCondition(machine, "InfrastructureReady", "True");
    expectCondition(machine, "NodeHealthy", "Unknown");
    expectNoCondition(machine, "HealthCheckSucceeded");
  }

  function machineSetHas() {
    machineHas();
    expect(machineSet, "the MachineSet of that Machine").toBeDefined();
    const owned = set.controlledBy(machineSet as KubeObject, "Machine");

    expect(path(machineSet, "status", "replicas")).toBe(path(machineSet, "spec", "replicas"));
    expect(path(machineSet, "status", "availableReplicas")).toBeLessThan(
      path(machineSet, "spec", "replicas") as number,
    );
    expect(owned.filter((each) => conditionOf(each, "Available")?.status !== "True").map(name)).toEqual([
      name(machine),
    ]);
  }

  it("the Machine, at the capture: Unknown, in the tone of its health, Provisioning in the tone of progress", () => {
    machineHas();
    const status = set.statusOf(machine, CAPTURE);

    expect(read(status)).toEqual({
      health: "Unknown",
      issues: ["Available"],
      tone: "health",
      activities: [`Provisioning Progressing since ${offset(created(machine))}`],
      marks: [],
      notes: [],
    });
    expect(activitiesOf(status)[0].tone).toBe("progress");
    expect(status.changesAt).toBe(threshold());
  });

  it("the Machine, past the threshold: Provisioning in the tone of a warning", () => {
    machineHas();
    const status = set.statusOf(machine, PAST);

    expect(read(status)).toEqual({
      health: "Unknown",
      issues: ["Available"],
      tone: "health",
      activities: [`Provisioning Progressing since ${offset(created(machine))}`],
      marks: [],
      notes: [],
    });
    expect(activitiesOf(status)[0].tone).toBe("warning");
  });

  it("its MachineSet, at the capture: Unhealthy, in the tone of progress, Provisioning since that Machine was created", () => {
    machineSetHas();
    expect(read(set.statusOf(machineSet as KubeObject, CAPTURE))).toEqual({
      health: "Unhealthy",
      issues: [],
      tone: `progress by Provisioning until ${offset(threshold())}`,
      activities: [`Provisioning Progressing since ${offset(created(machine))}`],
      marks: [],
      notes: [],
    });
  });

  it("its MachineSet, past the threshold of that Machine: in the tone of a warning", () => {
    machineSetHas();
    expect(read(set.statusOf(machineSet as KubeObject, PAST))).toEqual({
      health: "Unhealthy",
      issues: [],
      tone: "warning by Provisioning",
      activities: [`Provisioning Progressing since ${offset(created(machine))}`],
      marks: [],
      notes: [],
    });
  });

  // The Cluster counts only its MachineDeployments and MachinePools in `WorkersAvailable`
  // (core/reconcilers/cluster/cluster_controller_status.go:660-714), and its worker Machines in `WorkerMachinesReady`
  // (:68, :84, :731-741), which it has not computed again since that Machine came: it reconciles on a change of its
  // control plane Machines, MachineDeployments and MachinePools, not of a MachineSet or a worker Machine (the README
  // of the set), so it reports `True`.
  it("its Cluster, which owns that MachineSet beside its topology and does not follow it: Healthy and Idle", () => {
    machineSetHas();
    expect(machineSet?.metadata.ownerReferences?.map((owner) => owner.kind)).toEqual(["Cluster"]);
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "WorkersAvailable", "True");
    expectCondition(cluster, "WorkerMachinesReady", "True");
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    }
  });
});

describe("Rolling out", () => {
  const set = fixture("rolling-out");
  const deployment = only(set, "MachineDeployment");
  const cluster = only(set, "Cluster");
  const machines = set.machinesOf(deployment) ?? [];
  const starting = machines.filter((machine) => conditionOf(machine, "Ready")?.status !== "True");
  const [newMachine] = starting;
  const notUpToDate = machines.filter((machine) => conditionOf(machine, "UpToDate")?.status === "False");
  const oldMachineSets = set
    .controlledBy(deployment, "MachineSet")
    .filter((machineSet) => set.controlledBy(machineSet, "Machine").some((machine) => notUpToDate.includes(machine)));

  function deploymentHas() {
    expectReachable(cluster);
    expect(path(deployment, "spec", "rollout", "strategy", "type")).toBe("RollingUpdate");
    expectCondition(deployment, "RollingOut", "True");
    expectCondition(deployment, "Available", "True");
    expectCondition(deployment, "MachinesReady", "False");
    expectCondition(deployment, "MachinesUpToDate", "False");
    expectCondition(deployment, "ScalingDown", "True");
    expectCondition(deployment, "ScalingUp", "False");
    expect(starting.map(name)).toHaveLength(1);
    expectMachineStarting(newMachine, true);
    expect(machines.filter((machine) => machine.metadata.deletionTimestamp !== undefined)).toEqual([]);
  }

  // The reading of the Cluster rests on that of its MachineDeployment, which it rolls out and provisions through.
  function clusterHas() {
    deploymentHas();
    expectCondition(cluster, "RollingOut", "True");
    expectCondition(cluster, "ScalingDown", "True");
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "WorkerMachinesReady", "False");
    expectCondition(cluster, "WorkerMachinesUpToDate", "False");
  }

  // The Machines that the rollout replaces, and their MachineSet: ready and available, not up to date.
  function oldMachinesHave() {
    deploymentHas();
    expect(notUpToDate.map(name)).toHaveLength(2);
    for (const machine of notUpToDate) {
      expectCondition(machine, "UpToDate", "False", "NotUpToDate");
      expectCondition(machine, "Available", "True");
      expectCondition(machine, "Ready", "True");
      expectNoActivityCondition(machine);
      expect(machine.metadata.deletionTimestamp, `${name(machine)} is not deleting`).toBeUndefined();
    }
    expect(oldMachineSets.map(name)).toHaveLength(1);
    for (const machineSet of oldMachineSets) {
      expectCondition(machineSet, "MachinesUpToDate", "False");
      expectCondition(machineSet, "MachinesReady", "True");
      expectNoActivityCondition(machineSet);
      expect(path(machineSet, "status", "availableReplicas")).toBe(path(machineSet, "spec", "replicas"));
      expect(set.controlledBy(machineSet, "Machine").map(name).sort()).toEqual(notUpToDate.map(name).sort());
    }
  }

  it("the MachineDeployment, at the capture: Degraded from MachinesReady alone, Provisioning, Rolling out and Scaling down", () => {
    deploymentHas();
    expect(read(set.statusOf(deployment, CAPTURE))).toEqual({
      health: "Degraded",
      issues: ["MachinesReady"],
      tone: `progress by Scaling down until ${offset(transition(deployment, "ScalingDown") + DELETION)}`,
      activities: [
        `Provisioning Progressing since ${offset(created(newMachine))}`,
        `Rolling out Progressing since ${offset(transition(deployment, "RollingOut"))}`,
        `Scaling down Progressing since ${offset(transition(deployment, "ScalingDown"))}`,
      ],
      marks: [],
      notes: [],
    });
  });

  it("the MachineDeployment, past the thresholds: in the tone of a warning, its new Machine no longer Provisioning", () => {
    deploymentHas();
    expect(read(set.statusOf(deployment, PAST))).toEqual({
      health: "Degraded",
      issues: ["MachinesReady"],
      tone: "warning by Scaling down",
      activities: [
        `Rolling out Progressing since ${offset(transition(deployment, "RollingOut"))}`,
        `Scaling down Progressing since ${offset(transition(deployment, "ScalingDown"))}`,
      ],
      marks: [],
      notes: [],
    });
  });

  it("its Cluster, at the capture: Degraded from WorkerMachinesReady alone, Provisioning through its MachineDeployment, Rolling out and Scaling down", () => {
    clusterHas();
    expect(read(set.statusOf(cluster, CAPTURE))).toEqual({
      health: "Degraded",
      issues: ["WorkerMachinesReady"],
      tone: `progress by Scaling down until ${offset(transition(cluster, "ScalingDown") + DELETION)}`,
      activities: [
        `Provisioning Progressing since ${offset(created(newMachine))}`,
        `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
        `Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`,
      ],
      marks: [],
      notes: [],
    });
  });

  it("its Cluster, past the thresholds: in the tone of a warning", () => {
    clusterHas();
    expect(read(set.statusOf(cluster, PAST))).toEqual({
      health: "Degraded",
      issues: ["WorkerMachinesReady"],
      tone: "warning by Scaling down",
      activities: [
        `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
        `Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`,
      ],
      marks: [],
      notes: [],
    });
  });

  it("its Machines that are not up to date, and their MachineSet: Healthy and Idle, with the note that their Machines differ from the spec (P4)", () => {
    oldMachinesHave();
    for (const object of [...notUpToDate, ...oldMachineSets]) {
      for (const now of [CAPTURE, PAST]) {
        expect(read(set.statusOf(object, now)), `${name(object)} at ${offset(now)}`).toEqual({
          health: "Healthy",
          issues: [],
          tone: "health",
          activities: ["Idle"],
          marks: [],
          notes: ["machines-differ-from-spec"],
        });
      }
    }
  });
});

describe("Scaling up, held by the preflight checks", () => {
  const set = fixture("scaling-up-held");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const deployment = only(set, "MachineDeployment");
  const machineSet = only(set, "MachineSet");
  const owners = [deployment, machineSet];
  const [newControlPlaneMachine] = set.controlledBy(controlPlane, "Machine").filter((each) => !hasNode(each));

  function has() {
    expectReachable(cluster);
    for (const owner of owners) {
      expectCondition(owner, "ScalingUp", "True");
      expect(set.machinesOf(owner)?.length).toBeLessThan(path(owner, "spec", "replicas") as number);
      // Every Machine of them available, so none is Provisioning (D3).
      for (const machine of set.machinesOf(owner) ?? []) expectCondition(machine, "Available", "True");
    }
    expectCondition(deployment, "Available", "False");
    expect(path(deployment, "spec", "rollout", "strategy", "rollingUpdate", "maxUnavailable")).toBe(0);
    expect(conditionOf(machineSet, "ScalingUp")?.message).toContain(" is blocked because");
    expect(conditionOf(deployment, "ScalingUp")?.message).not.toContain(" is blocked because");
  }

  // The Cluster upgrades its topology: its KubeadmControlPlane rolls out, with a new Machine that has no Node yet, and
  // scales down, while the MachineDeployment scales up.
  function clusterHas() {
    has();
    expectCondition(cluster, "Available", "False");
    expectCondition(cluster, "WorkersAvailable", "False");
    expectCondition(cluster, "TopologyReconciled", "False", "ClusterUpgrading");
    expect(conditionOf(cluster, "TopologyReconciled")?.message).not.toContain("hook");
    for (const type of ["RollingOut", "ScalingUp", "ScalingDown"]) expectCondition(cluster, type, "True");
    expectCondition(cluster, "ControlPlaneMachinesReady", "False");
    expectCondition(cluster, "WorkerMachinesReady", "True");
    expectCondition(cluster, "ControlPlaneMachinesUpToDate", "False");
    expect(newControlPlaneMachine, "a control plane Machine with no Node").toBeDefined();
  }

  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past the thresholds", PAST],
  ] as const) {
    it(`the MachineDeployment and its MachineSet, ${label}: Unhealthy, Scaling up, Progressing, each with its own ScalingUp, in the tone of ${now === CAPTURE ? "progress" : "a warning"}`, () => {
      has();
      for (const owner of owners) {
        const ending = transition(owner, "ScalingUp") + MACHINE;
        const status = set.statusOf(owner, now);
        const scaling = conditionOf(owner, "ScalingUp") as Condition;

        expect(read(status), name(owner)).toEqual({
          health: "Unhealthy",
          issues: [],
          tone: now === CAPTURE ? `progress by Scaling up until ${offset(ending)}` : "warning by Scaling up",
          activities: [`Scaling up Progressing since ${offset(transition(owner, "ScalingUp"))}`],
          marks: [],
          notes: [],
        });
        // The message that the details show with it, that of the MachineSet with ` is blocked because` (D4).
        expect(activitiesOf(status)[0].condition, name(owner)).toMatchObject({
          type: "ScalingUp",
          status: "True",
          reason: scaling.reason,
          message: scaling.message,
        });
      }
    });

    it(`the Cluster, ${label}: Unhealthy, Provisioning through its control plane, Upgrading, Rolling out, Scaling up and Scaling down, in the tone of ${now === CAPTURE ? "progress" : "a warning"}`, () => {
      clusterHas();
      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Unhealthy",
        issues: ["ControlPlaneMachinesReady"],
        tone:
          now === CAPTURE
            ? `progress by Scaling down until ${offset(transition(cluster, "ScalingDown") + DELETION)}`
            : "warning by Scaling down",
        activities: [
          `Provisioning Progressing since ${offset(created(newControlPlaneMachine))}`,
          `Upgrading Progressing since ${offset(transition(cluster, "TopologyReconciled"))}`,
          `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
          `Scaling up Progressing since ${offset(transition(cluster, "ScalingUp"))}`,
          `Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`,
        ],
        marks: [],
        notes: [],
      });
    });
  }
});

describe("Scaling up", () => {
  const set = fixture("scaling-up");
  const deployment = only(set, "MachineDeployment");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const [newWorker] = (set.machinesOf(deployment) ?? []).filter(
    (each) => conditionOf(each, "Available")?.status !== "True",
  );
  const [newControlPlaneMachine] = set
    .controlledBy(controlPlane, "Machine")
    .filter((each) => conditionOf(each, "Available")?.status !== "True");

  function deploymentHas() {
    expectReachable(cluster);
    expectCondition(deployment, "ScalingUp", "False");
    expectCondition(deployment, "Available", "False");
    expectCondition(deployment, "MachinesReady", "False");
    expect(path(deployment, "spec", "rollout", "strategy", "rollingUpdate", "maxUnavailable")).toBe(0);
    expect(newWorker, "a new worker").toBeDefined();
    expectMachineStarting(newWorker, true);
  }

  function clusterHas() {
    deploymentHas();
    // `Available` `False` through `WorkersAvailable` alone, of the inputs that it merges (SPEC-0001, R2.21).
    expectCondition(cluster, "Available", "False");
    for (const type of ["RemoteConnectionProbe", "InfrastructureReady", "ControlPlaneAvailable"]) {
      expectCondition(cluster, type, "True");
    }
    expectCondition(cluster, "WorkersAvailable", "False");
    for (const type of ["ControlPlaneMachinesReady", "WorkerMachinesReady"]) expectCondition(cluster, type, "False");
    expectCondition(cluster, "ScalingUp", "True");
    expectCondition(controlPlane, "ScalingUp", "True");
    expect(newControlPlaneMachine, "a new control plane Machine").toBeDefined();
    expectMachineStarting(newControlPlaneMachine, false);
  }

  it("a MachineDeployment whose Machines are created, at the capture: Unhealthy, Provisioning since its new Machine was created", () => {
    deploymentHas();
    expect(read(set.statusOf(deployment, CAPTURE))).toEqual({
      health: "Unhealthy",
      issues: ["MachinesReady"],
      tone: `progress by Provisioning until ${offset(created(newWorker) + MACHINE)}`,
      activities: [`Provisioning Progressing since ${offset(created(newWorker))}`],
      marks: [],
      notes: [],
    });
  });

  it("a MachineDeployment whose Machines are created, past the threshold of its new Machine, which has its Node: Idle, in the tone of its health (D3)", () => {
    deploymentHas();
    expect(read(set.statusOf(deployment, PAST))).toEqual({
      health: "Unhealthy",
      issues: ["MachinesReady"],
      tone: "health",
      activities: ["Idle"],
      marks: [],
      notes: [],
    });
  });

  it("the Cluster of that MachineDeployment, at the capture: Unhealthy, Provisioning through the oldest part that provisions, and Scaling up", () => {
    clusterHas();
    const oldest = Math.min(created(newWorker), created(newControlPlaneMachine));

    expect(read(set.statusOf(cluster, CAPTURE))).toEqual({
      health: "Unhealthy",
      issues: ["ControlPlaneMachinesReady", "WorkerMachinesReady"],
      tone: `progress by Scaling up until ${offset(transition(cluster, "ScalingUp") + MACHINE)}`,
      activities: [
        `Provisioning Progressing since ${offset(oldest)}`,
        `Scaling up Progressing since ${offset(transition(cluster, "ScalingUp"))}`,
      ],
      marks: [],
      notes: [],
    });
  });

  it("the Cluster of that MachineDeployment, past the thresholds: in the tone of a warning, its control plane Machine still with no Node", () => {
    clusterHas();
    expect(read(set.statusOf(cluster, PAST))).toEqual({
      health: "Unhealthy",
      issues: ["ControlPlaneMachinesReady", "WorkerMachinesReady"],
      tone: "warning by Scaling up",
      activities: [
        `Provisioning Progressing since ${offset(created(newControlPlaneMachine))}`,
        `Scaling up Progressing since ${offset(transition(cluster, "ScalingUp"))}`,
      ],
      marks: [],
      notes: [],
    });
  });
});

describe("Scaling down", () => {
  const set = fixture("scaling-down");
  const cluster = only(set, "Cluster");
  const deployment = only(set, "MachineDeployment");
  const deleting = (set.machinesOf(deployment) ?? []).filter((each) => each.metadata.deletionTimestamp !== undefined);
  const [machine] = deleting;

  function has() {
    expectReachable(cluster);
    expectCondition(deployment, "ScalingDown", "True");
    expectCondition(deployment, "Available", "True");
    expectCondition(deployment, "MachinesReady", "False");
    expect(deleting.map(name)).toHaveLength(1);
    expect(CAPTURE - deleted(machine)).toBeLessThan(DELETION);
  }

  // The Machine that it deletes, held by a hook before its drain.
  function machineHas() {
    has();
    expectCondition(machine, "Deleting", "True", "WaitingForPreDrainHook");
    expectCondition(machine, "Ready", "False");
  }

  function clusterHas() {
    has();
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "WorkerMachinesReady", "False");
    expectCondition(cluster, "ScalingDown", "True");
    for (const type of ["RollingOut", "ScalingUp", "Remediating"]) expectCondition(cluster, type, "False");
  }

  it("a MachineDeployment scaling down, at the capture: Degraded from MachinesReady, Scaling down in the tone of progress", () => {
    has();
    expect(read(set.statusOf(deployment, CAPTURE))).toEqual({
      health: "Degraded",
      issues: ["MachinesReady"],
      tone: `progress by Scaling down until ${offset(transition(deployment, "ScalingDown") + DELETION)}`,
      activities: [`Scaling down Progressing since ${offset(transition(deployment, "ScalingDown"))}`],
      marks: [],
      notes: [],
    });
  });

  it("a MachineDeployment scaling down, past 15 minutes from the transition of ScalingDown: in the tone of a warning", () => {
    has();
    expect(read(set.statusOf(deployment, PAST))).toEqual({
      health: "Degraded",
      issues: ["MachinesReady"],
      tone: "warning by Scaling down",
      activities: [`Scaling down Progressing since ${offset(transition(deployment, "ScalingDown"))}`],
      marks: [],
      notes: [],
    });
  });

  for (const [label, now, tone] of [
    ["at the capture", CAPTURE, "terminated"],
    ["past 15 minutes of its deletion", PAST, "warning"],
  ] as const) {
    it(`the Machine that it deletes, ${label}: no health, Deleting alone, with the stage of its reason, in the tone ${tone}`, () => {
      machineHas();
      const status = set.statusOf(machine, now);

      expect(read(status)).toEqual({
        health: "none: deleting",
        issues: [],
        tone: "health",
        activities: [`Deleting Progressing since ${offset(deleted(machine))}`],
        marks: [],
        notes: [],
      });
      expect(activitiesOf(status)[0]).toMatchObject({
        tone,
        condition: { type: "Deleting", reason: "WaitingForPreDrainHook" },
      });
    });
  }

  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past 15 minutes from the transition of ScalingDown", PAST],
  ] as const) {
    it(`its Cluster, ${label}: Degraded from WorkerMachinesReady, Scaling down in the tone of ${now === CAPTURE ? "progress" : "a warning"}`, () => {
      clusterHas();
      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Degraded",
        issues: ["WorkerMachinesReady"],
        tone:
          now === CAPTURE
            ? `progress by Scaling down until ${offset(transition(cluster, "ScalingDown") + DELETION)}`
            : "warning by Scaling down",
        activities: [`Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`],
        marks: [],
        notes: [],
      });
    });
  }
});

describe("Paused", () => {
  const set = fixture("paused");
  const byOwnAnnotation = ["ClusterClass", "ClusterResourceSet"];
  const withStatus = set.objects.filter((object) => object.status !== undefined && ROLES[object.kind] !== "template");
  const followers = withStatus.filter((object) => !byOwnAnnotation.includes(object.kind));
  const others = withStatus.filter((object) => byOwnAnnotation.includes(object.kind));

  it("the Cluster and its objects with a status: the health of their conditions, Paused alone, with the mark Paused since its transition", () => {
    expectReachable(only(set, "Cluster"));
    expect(followers.length).toBeGreaterThan(1);
    for (const object of followers) {
      expectCondition(object, "Paused", "True");
      const status = set.statusOf(object, CAPTURE);

      expect(read(status), name(object)).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: [`Paused Progressing since ${offset(transition(object, "Paused"))}`],
        marks: [`Paused since ${offset(transition(object, "Paused"))}`],
        notes: [],
      });
      expect(read(set.statusOf(object, PAST)), name(object)).toEqual(read(status));
    }
  });

  it("its ClusterClass and its ClusterResourceSet, which follow their own annotation alone (P19): not paused, Idle", () => {
    expect(others.map((object) => object.kind).sort()).toEqual(byOwnAnnotation);
    for (const object of others) {
      expectCondition(object, "Paused", "False");
      expect(read(set.statusOf(object, CAPTURE)), name(object)).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    }
  });
});

describe("Deleting", () => {
  const set = fixture("deleting");
  const cluster = only(set, "Cluster");
  const deployment = only(set, "MachineDeployment");

  function has() {
    expect(cluster.metadata.deletionTimestamp).toBeDefined();
    expectCondition(cluster, "Deleting", "True", "WaitingForWorkersDeletion");
    expect(conditionOf(cluster, "TopologyReconciled")?.message).not.toContain("hook");
    // A scale down that its deletion makes, which a deleting object does not show, as decided while implementing
    // (SPEC-0003, "Notes and deviations").
    expectCondition(cluster, "ScalingDown", "True");
    expect(CAPTURE - deleted(cluster)).toBeLessThan(DELETION);
  }

  // Its MachineDeployment, deleted with it, and scaling down to no Machine; its workload cluster still reachable, which
  // the mark of P25 on an object of the Cluster follows.
  function deploymentHas() {
    has();
    expectReachable(cluster);
    expect(deployment.metadata.deletionTimestamp).toBeDefined();
    expectCondition(deployment, "Deleting", "True", "Deleting");
    expectCondition(deployment, "ScalingDown", "True");
    expect(CAPTURE - deleted(deployment)).toBeLessThan(DELETION);
  }

  for (const [label, now, tone] of [
    ["at the capture", CAPTURE, "terminated"],
    ["past 15 minutes of its deletion", PAST, "warning"],
  ] as const) {
    it(`the Cluster, ${label}: no health, Deleting alone, with the stage of its reason, in the tone ${tone}`, () => {
      has();
      const status = set.statusOf(cluster, now);

      expect(read(status)).toEqual({
        health: "none: deleting",
        issues: [],
        tone: "health",
        activities: [`Deleting Progressing since ${offset(deleted(cluster))}`],
        marks: [],
        notes: [],
      });
      expect(activitiesOf(status)[0]).toMatchObject({
        tone,
        condition: { type: "Deleting", reason: "WaitingForWorkersDeletion" },
      });
    });

    it(`its MachineDeployment, ${label}: no health, Deleting alone, its scale down not shown, in the tone ${tone}`, () => {
      deploymentHas();
      const status = set.statusOf(deployment, now);

      expect(read(status)).toEqual({
        health: "none: deleting",
        issues: [],
        tone: "health",
        activities: [`Deleting Progressing since ${offset(deleted(deployment))}`],
        marks: [],
        notes: [],
      });
      expect(activitiesOf(status)[0]).toMatchObject({ tone, condition: { type: "Deleting", reason: "Deleting" } });
    });
  }
});

describe("With a managed topology, upgrading", () => {
  const set = fixture("upgrading");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const [newMachine] = set.controlledBy(controlPlane, "Machine").filter((each) => !hasNode(each));

  function has() {
    expectReachable(cluster);
    expectCondition(cluster, "TopologyReconciled", "False", "ClusterUpgrading");
    expect(conditionOf(cluster, "TopologyReconciled")?.message).not.toContain("hook");
    expectCondition(cluster, "RollingOut", "True");
    expectCondition(cluster, "ScalingDown", "True");
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "ControlPlaneMachinesReady", "False");
    expectCondition(controlPlane, "RollingOut", "True");
    expect(newMachine, "a control plane Machine with no Node").toBeDefined();
  }

  // The KubeadmControlPlane upgrades: a version of `status.versions` below that of its spec, which the project writes
  // with no time (P28, P34); it rolls out to a new Machine with no Node yet, and scales down.
  function controlPlaneHas() {
    has();
    expect(path(controlPlane, "spec", "version")).toBe("v1.37.0");
    expect(
      ((path(controlPlane, "status", "versions") as { version: string }[] | undefined) ?? []).map(
        (entry) => entry.version,
      ),
    ).toContain("v1.36.4");
    expectCondition(controlPlane, "Available", "True");
    expectCondition(controlPlane, "ScalingDown", "True");
    expectCondition(controlPlane, "ScalingUp", "False");
    expectCondition(controlPlane, "MachinesReady", "False");
    expectCondition(controlPlane, "MachinesUpToDate", "False");
  }

  const activities = () => [
    `Provisioning Progressing since ${offset(created(newMachine))}`,
    `Upgrading Progressing since ${offset(transition(cluster, "TopologyReconciled"))}`,
    `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
    `Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`,
  ];

  const controlPlaneActivities = () => [
    `Provisioning Progressing since ${offset(created(newMachine))}`,
    "Upgrading Progressing",
    `Rolling out Progressing since ${offset(transition(controlPlane, "RollingOut"))}`,
    `Scaling down Progressing since ${offset(transition(controlPlane, "ScalingDown"))}`,
  ];

  it("the Cluster, at the capture: Degraded from ControlPlaneMachinesReady, Provisioning through its control plane, Upgrading, Rolling out and Scaling down", () => {
    has();
    expect(read(set.statusOf(cluster, CAPTURE))).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady"],
      tone: `progress by Scaling down until ${offset(transition(cluster, "ScalingDown") + DELETION)}`,
      activities: activities(),
      marks: [],
      notes: [],
    });
  });

  it("the Cluster, past the thresholds: in the tone of a warning", () => {
    has();
    expect(read(set.statusOf(cluster, PAST))).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady"],
      tone: "warning by Scaling down",
      activities: activities(),
      marks: [],
      notes: [],
    });
  });

  it("its KubeadmControlPlane, at the capture: Degraded from MachinesReady, Provisioning, Upgrading with no start and past its threshold at once (P34), Rolling out and Scaling down, in the tone of progress", () => {
    controlPlaneHas();
    const status = set.statusOf(controlPlane, CAPTURE);

    expect(read(status)).toEqual({
      health: "Degraded",
      issues: ["MachinesReady"],
      tone: `progress by Scaling down until ${offset(transition(controlPlane, "ScalingDown") + DELETION)}`,
      activities: controlPlaneActivities(),
      marks: [],
      notes: [],
    });
    expect(activitiesOf(status).map((activity) => `${activity.name}: ${activity.tone}`)).toEqual([
      "Provisioning: progress",
      "Upgrading: warning",
      "Rolling out: progress",
      "Scaling down: progress",
    ]);
  });

  it("its KubeadmControlPlane, past the thresholds: in the tone of a warning", () => {
    controlPlaneHas();
    expect(read(set.statusOf(controlPlane, PAST))).toEqual({
      health: "Degraded",
      issues: ["MachinesReady"],
      tone: "warning by Scaling down",
      activities: controlPlaneActivities(),
      marks: [],
      notes: [],
    });
  });
});

// The sets of SPEC-0012, P15, written by hand, each a Cluster with a managed topology: what their cases share.

// The label by which a MachineDeployment says its name in the topology of its Cluster.
const DEPLOYMENT_NAME = "topology.cluster.x-k8s.io/deployment-name";

// The annotation by which the controller of the topology says the step of an upgrade that is under way.
const UPGRADE_STEP = "topology.internal.cluster.x-k8s.io/upgrade-step";

function deploymentNamed(set: ObjectSet, inTopology: string): KubeObject {
  const found = set
    .ofKind("MachineDeployment")
    .filter((each) => each.metadata.labels?.[DEPLOYMENT_NAME] === inTopology);

  expect(found.map(name), `${set.label} has one ${inTopology}`).toHaveLength(1);
  return found[0];
}

// An owner of Machines with all that it controls: its MachineSets and their Machines, or its own Machines.
function withParts(set: ObjectSet, owner: KubeObject): KubeObject[] {
  return [
    owner,
    ...set.controlledBy(owner, "MachineSet").flatMap((each) => withParts(set, each)),
    ...set.controlledBy(owner, "Machine"),
  ];
}

// The version that an owner of Machines wants of them, or that a Machine wants.
function versionOf(object: KubeObject): unknown {
  return path(object, "spec", "version") ?? path(object, "spec", "template", "spec", "version");
}

// The lines of the condition by which the project says how far a topology is, without their indentation.
function topologyLines(cluster: KubeObject): string[] {
  return (conditionOf(cluster, "TopologyReconciled")?.message ?? "").split("\n").map((line) => line.trim());
}

// The versions left to the control plane of a Cluster and to its workers.
function plansOf(cluster: KubeObject): string[][] {
  return ["controlPlane", "workers"].map((part) =>
    ((path(cluster, "status", part, "upgradePlan") ?? []) as { version: string }[]).map(({ version }) => version),
  );
}

// Objects at rest: no condition of an activity `True`, none deleting, Healthy and Idle in the tone of their health, at
// the capture and past the thresholds.
function expectAtRest(set: ObjectSet, objects: readonly KubeObject[], notes: readonly string[] = []): void {
  expect(objects.length, `objects of ${set.label}`).toBeGreaterThan(0);
  for (const object of objects) {
    expectNoActivityCondition(object);
    expect(object.metadata.deletionTimestamp, `${name(object)} is not deleting`).toBeUndefined();
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(object, now)), `${name(object)} at ${offset(now)}`).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes,
      });
    }
  }
}

// The generation of a ClusterClass, which the files leave out when it is the 1 that an apply gives, and the one that its
// controller observed.
function generationsOf(clusterClass: KubeObject): unknown[] {
  return [clusterClass.metadata.generation ?? 1, path(clusterClass, "status", "observedGeneration")];
}

// A ClusterClass at rest by its conditions, as four of the five that these Clusters name, and as the two of
// `ip-addresses`.
function expectClassAtRest(set: ObjectSet, clusterClass: KubeObject): void {
  expectCondition(clusterClass, "VariablesReady", "True", "VariablesReady");
  expectCondition(clusterClass, "RefVersionsUpToDate", "True", "RefVersionsUpToDate");
  expect(generationsOf(clusterClass)).toEqual([1, 1]);
  expectAtRest(set, [clusterClass]);
}

describe("With a managed topology, at one step of an upgrade of two, written by hand (SPEC-0012, P15)", () => {
  const set = fixture("topology-states");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const rolling = deploymentNamed(set, "md-0");
  const deferred = deploymentNamed(set, "md-1");
  const pool = only(set, "MachinePool");
  const REVISION = "machinedeployment.clusters.x-k8s.io/revision";
  const isNew = (each: KubeObject) =>
    each.metadata.annotations?.[REVISION] === rolling.metadata.annotations?.[REVISION];
  const [newSet] = set.controlledBy(rolling, "MachineSet").filter(isNew);
  const [oldSet] = set.controlledBy(rolling, "MachineSet").filter((each) => !isNew(each));
  const [starting] = set.controlledBy(newSet, "Machine");
  const isDeleting = (each: KubeObject) => each.metadata.deletionTimestamp !== undefined;
  const [draining] = set.controlledBy(pool, "Machine").filter(isDeleting);
  const [replacement] = set.controlledBy(pool, "Machine").filter((each) => !isDeleting(each));
  const classNamed = (className: string) => {
    const found = set.named("ClusterClass", className);

    expect(found, className).toBeDefined();
    return found as KubeObject;
  };

  // The first of the two steps, v1.36.4, done by the control plane, under way in the first MachineDeployment and in the
  // MachinePool, and deferred by an annotation in the second MachineDeployment, which its line says with the reason of
  // an upgrade under way. The Cluster says the step and the hooks that wait, and its user how many take a step at once.
  function clusterHas() {
    expectReachable(cluster);
    expect(path(cluster, "spec", "topology", "version")).toBe("v1.37.0");
    expect(cluster.metadata.annotations).toEqual({
      "runtime.cluster.x-k8s.io/pending-hooks": "AfterClusterUpgrade,AfterWorkersUpgrade",
      "topology.cluster.x-k8s.io/upgrade-concurrency": "2",
      [UPGRADE_STEP]: "v1.36.4",
    });
    expect(plansOf(cluster)).toEqual([["v1.37.0"], ["v1.36.4", "v1.37.0"]]);
    expect([controlPlane, rolling, deferred, pool].map(versionOf)).toEqual([
      "v1.36.4",
      "v1.36.4",
      "v1.35.2",
      "v1.36.4",
    ]);
    expectCondition(cluster, "TopologyReconciled", "False", "ClusterUpgrading");
    expect(topologyLines(cluster)).toEqual([
      "Cluster is upgrading to v1.37.0",
      "* KubeadmControlPlane pending upgrade to version v1.37.0",
      `* ${name(rolling)} upgrading to version v1.36.4 (v1.37.0 pending)`,
      `* ${name(deferred)} upgrade to version v1.36.4 deferred using defer-upgrade or hold-upgrade-sequence annotations`,
      `* ${name(pool)} upgrading to version v1.36.4 (v1.37.0 pending)`,
    ]);
    for (const type of ["Available", "ControlPlaneMachinesReady", "RollingOut", "ScalingDown"]) {
      expectCondition(cluster, type, "True");
    }
    for (const type of ["WorkerMachinesReady", "WorkerMachinesUpToDate"]) expectCondition(cluster, type, "False");
    // It has no gates of its own, so that of its class holds, which it writes (SPEC-0001, R2.21).
    expect(path(cluster, "spec", "availabilityGates")).toBeUndefined();
    expect(path(classNamed("topology-full"), "spec", "availabilityGates")).toEqual([
      { conditionType: "example.com/BackupsReady", polarity: "Positive" },
    ]);
    expectCondition(cluster, "example.com/BackupsReady", "True");
  }

  function rolloutHas() {
    clusterHas();
    for (const type of ["Available", "RollingOut", "ScalingDown"]) expectCondition(rolling, type, "True");
    for (const type of ["ScalingUp", "MachinesReady", "MachinesUpToDate"]) expectCondition(rolling, type, "False");
    expect(versionOf(oldSet)).toBe("v1.35.2");
    expect(versionOf(newSet)).toBe("v1.36.4");
    expectCondition(newSet, "MachinesReady", "False", "NotReady");
    expectNoActivityCondition(newSet);
    expectMachineStarting(starting, false);
  }

  const provisioning = () => `Provisioning Progressing since ${offset(created(starting))}`;

  it("the Cluster: Degraded from WorkerMachinesReady, Provisioning through its MachineDeployment, Upgrading, Progressing though its message names a deferred MachineDeployment (P18), Rolling out and Scaling down, in the tone of progress at the capture and of a warning past the thresholds", () => {
    clusterHas();
    for (const [now, tone] of [
      [CAPTURE, `progress by Scaling down until ${offset(transition(cluster, "ScalingDown") + DELETION)}`],
      [PAST, "warning by Scaling down"],
    ] as const) {
      expect(read(set.statusOf(cluster, now)), offset(now)).toEqual({
        health: "Degraded",
        issues: ["WorkerMachinesReady"],
        tone,
        activities: [
          provisioning(),
          `Upgrading Progressing since ${offset(transition(cluster, "TopologyReconciled"))}`,
          `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
          `Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`,
        ],
        marks: [],
        notes: [],
      });
    }
  });

  it("its KubeadmControlPlane, which waits for the next step, and its Machine: Healthy and Idle", () => {
    clusterHas();
    expect(path(controlPlane, "status", "versions")).toEqual([{ replicas: 1, version: "v1.36.4" }]);
    expectCondition(controlPlane, "Available", "True");
    expectCondition(controlPlane, "MachinesUpToDate", "True");
    expectAtRest(set, withParts(set, controlPlane));
  });

  it("the MachineDeployment that the step upgrades: Degraded from MachinesReady, Provisioning through its new Machine, Rolling out and Scaling down, in the tone of progress at the capture and of a warning past the thresholds", () => {
    rolloutHas();
    for (const [now, tone] of [
      [CAPTURE, `progress by Scaling down until ${offset(transition(rolling, "ScalingDown") + DELETION)}`],
      [PAST, "warning by Scaling down"],
    ] as const) {
      expect(read(set.statusOf(rolling, now)), offset(now)).toEqual({
        health: "Degraded",
        issues: ["MachinesReady"],
        tone,
        activities: [
          provisioning(),
          `Rolling out Progressing since ${offset(transition(rolling, "RollingOut"))}`,
          `Scaling down Progressing since ${offset(transition(rolling, "ScalingDown"))}`,
        ],
        marks: [],
        notes: [],
      });
    }
  });

  it("its new MachineSet and the Machine of it, which has no Node yet: Unhealthy and Provisioning, past the threshold too", () => {
    rolloutHas();
    expectCondition(starting, "InfrastructureReady", "False", "NotReady");
    expectCondition(starting, "Ready", "False", "NotReady");
    for (const [object, issues] of [
      [newSet, ["MachinesReady"]],
      [starting, ["Available", "InfrastructureReady"]],
    ] as const) {
      for (const [now, tone] of [
        [CAPTURE, `progress by Provisioning until ${offset(created(starting) + MACHINE)}`],
        [PAST, "warning by Provisioning"],
      ] as const) {
        expect(read(set.statusOf(object, now)), `${name(object)} at ${offset(now)}`).toEqual({
          health: "Unhealthy",
          issues,
          tone,
          activities: [provisioning()],
          marks: [],
          notes: [],
        });
      }
    }
  });

  it("its old MachineSet and the Machine of it: Healthy and Idle, with the note that their Machines differ from the spec (P4)", () => {
    rolloutHas();
    const machines = set.controlledBy(oldSet, "Machine");

    expectCondition(oldSet, "MachinesUpToDate", "False", "NotUpToDate");
    for (const machine of machines) expectCondition(machine, "UpToDate", "False", "NotUpToDate");
    expectAtRest(set, [oldSet, ...machines], ["machines-differ-from-spec"]);
  });

  it("the MachineDeployment that an annotation defers, its MachineSet and its Machine, at the version before the step: Healthy and Idle, with no note", () => {
    clusterHas();
    const entries = path(cluster, "spec", "topology", "workers", "machineDeployments") as unknown[];

    expect(entries.map((entry) => path(entry, "metadata", "annotations"))).toEqual([
      undefined,
      { "topology.cluster.x-k8s.io/defer-upgrade": "" },
    ]);
    expectCondition(deferred, "MachinesUpToDate", "True");
    expectAtRest(set, withParts(set, deferred));
  });

  // The Machines of a MachinePool that surges by one: the new one ready, the old one draining, so its replicas are above
  // those of its spec, a scale whose start the project does not write (P20, P34).
  function poolHas() {
    expect(path(pool, "spec", "replicas")).toBe(1);
    for (const [counter, count] of [
      ["replicas", 2],
      ["readyReplicas", 1],
      ["availableReplicas", 1],
      ["upToDateReplicas", 1],
    ] as const) {
      expect(path(pool, "status", counter), counter).toBe(count);
    }
    expect(versionOf(replacement)).toBe("v1.36.4");
    expectCondition(replacement, "Ready", "True");
    expect(versionOf(draining)).toBe("v1.35.2");
    expectCondition(draining, "Deleting", "True", "DrainingNode");
    expect(CAPTURE - deleted(draining)).toBeLessThan(DELETION);
  }

  it("the MachinePool, which the step upgrades too: Healthy, Scaling down with no start, past its threshold at once, and Unknown", () => {
    poolHas();
    for (const now of [CAPTURE, PAST]) {
      const status = set.statusOf(pool, now);

      expect(read(status), offset(now)).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Scaling down Progressing", "Unknown"],
        marks: [],
        notes: [],
      });
      expect(activitiesOf(status).map((activity) => activity.tone)).toEqual(["warning"]);
    }
  });

  it("its two Machines: the new one Healthy and Idle, the old one deleting, with no health, in the tone of a deletion and past its threshold of a warning", () => {
    poolHas();
    expectAtRest(set, [replacement]);
    for (const [now, tone] of [
      [CAPTURE, "terminated"],
      [PAST, "warning"],
    ] as const) {
      const status = set.statusOf(draining, now);

      expect(read(status), offset(now)).toEqual({
        health: "none: deleting",
        issues: [],
        tone: "health",
        activities: [`Deleting Progressing since ${offset(deleted(draining))}`],
        marks: [],
        notes: [],
      });
      expect(activitiesOf(status).map((activity) => activity.tone)).toEqual([tone]);
    }
  });

  it("its five ClusterClasses, the first the one that the Cluster names: Healthy; Unhealthy for a conflict of variables; Unhealthy for an extension that does not answer, stale; Degraded for an old version of a template (P8); and Healthy, stale", () => {
    expect(path(cluster, "spec", "topology", "classRef")).toEqual({ name: "topology-full" });
    expect(set.ofKind("ClusterClass")).toHaveLength(5);
    expectClassAtRest(set, classNamed("topology-full"));

    const conflict = classNamed("topology-conflict");
    const callFailed = classNamed("topology-call-failed");
    const oldReference = classNamed("topology-old-reference");
    const olderGeneration = classNamed("topology-older-generation");

    expectCondition(conflict, "VariablesReady", "False", "VariableDiscoveryFailed");
    const variables = path(conflict, "status", "variables") as { name: string; definitionsConflict?: boolean }[];
    const inConflict = variables.filter((each) => each.definitionsConflict).map((each) => each.name);

    expect(inConflict).toEqual(["clusterSize", "networkMode"]);
    expect(conditionOf(conflict, "VariablesReady")?.message).toBe(
      `VariableDiscovery failed: the following variables have conflicting schemas: ${inConflict.join(",")}`,
    );
    expectCondition(callFailed, "VariablesReady", "False", "VariableDiscoveryFailed");
    expect(conditionOf(callFailed, "VariablesReady")?.message).toBe(
      'VariableDiscovery failed: failed to call DiscoverVariables for patch placement: failed to call extension handler "discover-variables.placement-extension": http call failed: got response with status code 503 != 200: response : "the extension is starting"',
    );
    expectCondition(oldReference, "RefVersionsUpToDate", "False", "RefVersionsNotUpToDate");
    expect(conditionOf(oldReference, "RefVersionsUpToDate")?.message).toBe(
      "The following templateRefs are not using the latest apiVersion:\n* KubeadmControlPlaneTemplate topology-old-reference-control-plane: current: v1beta1, latest: v1beta2",
    );
    for (const each of [conflict, callFailed, olderGeneration]) expectCondition(each, "RefVersionsUpToDate", "True");
    for (const each of [oldReference, olderGeneration]) expectCondition(each, "VariablesReady", "True");
    expect([conflict, oldReference].map(generationsOf)).toEqual([
      [1, 1],
      [1, 1],
    ]);
    expect([callFailed, olderGeneration].map(generationsOf)).toEqual([
      [2, 1],
      [2, 1],
    ]);
    for (const [clusterClass, health, issues, marks] of [
      [conflict, "Unhealthy", [], []],
      [callFailed, "Unhealthy", [], ["Older generation"]],
      [oldReference, "Degraded", ["RefVersionsUpToDate"], []],
      [olderGeneration, "Healthy", [], ["Older generation"]],
    ] as const) {
      for (const now of [CAPTURE, PAST]) {
        expect(read(set.statusOf(clusterClass, now)), `${name(clusterClass)} at ${offset(now)}`).toEqual({
          health,
          issues,
          tone: "health",
          activities: ["Idle"],
          marks,
          notes: [],
        });
      }
    }
  });
});

describe("With a managed topology, its class in another namespace, written by hand (SPEC-0012, P15)", () => {
  const set = fixture("topology-shared-class");
  const cluster = only(set, "Cluster");
  const [clusterClass] = ofKind(fixtureSetWithClass("topology-shared-class"), "ClusterClass");

  // Its class, which the set of another namespace holds, has a gate that this Cluster does not write; the Cluster has one
  // of its own, which holds in the place of those of its class (SPEC-0001, R2.21).
  function clusterHas() {
    expectReachable(cluster);
    expect(set.ofKind("ClusterClass")).toEqual([]);
    expect(path(cluster, "spec", "topology", "classRef")).toEqual({
      name: "topology-full",
      namespace: "freelens-capi-topology-states",
    });
    expect(clusterClass.metadata).toMatchObject({ name: "topology-full", namespace: "freelens-capi-topology-states" });
    expect(path(clusterClass, "spec", "availabilityGates")).toEqual([
      { conditionType: "example.com/BackupsReady", polarity: "Positive" },
    ]);
    expectNoCondition(cluster, "example.com/BackupsReady");
    expect(path(cluster, "spec", "availabilityGates")).toEqual([
      { conditionType: "example.com/NetworkReady", polarity: "Positive" },
    ]);
    expectCondition(cluster, "example.com/NetworkReady", "True");
    expectCondition(cluster, "TopologyReconciled", "True", "ReconcileSucceeded");
    for (const type of ["Available", "ControlPlaneMachinesReady", "WorkerMachinesReady"]) {
      expectCondition(cluster, type, "True");
    }
  }

  it("the Cluster, its control plane and its workers: Healthy and Idle", () => {
    clusterHas();
    expectAtRest(set, [
      cluster,
      ...withParts(set, only(set, "KubeadmControlPlane", CONTROL_PLANE)),
      ...withParts(set, deploymentNamed(set, "md-0")),
    ]);
  });

  it("the Cluster, with its class and without it: one result, with no note, which it has only without gates of its own", () => {
    clusterHas();
    for (const now of [CAPTURE, PAST]) {
      const context = set.contextOf(cluster, now);
      const evaluated = (object: KubeObject, given: object = {}) =>
        statusOf(object as unknown as KubeObjectData, { ...context, ...given } as StatusContext);
      const ungated = { ...cluster, spec: { ...cluster.spec, availabilityGates: undefined } };

      expect(context).not.toHaveProperty("clusterClass");
      expect(evaluated(cluster, { clusterClass })).toEqual(evaluated(cluster));
      expect(read(evaluated(cluster)).notes).toEqual([]);
      expect(read(evaluated(ungated)).notes).toEqual(["input-not-given: clusterClass"]);
      expect(read(evaluated(ungated, { clusterClass })).notes).toEqual([]);
    }
  });
});

describe("With a managed topology that cannot be reconciled, written by hand (SPEC-0012, P15)", () => {
  const set = fixture("topology-failed");
  const cluster = only(set, "Cluster");
  const clusterClass = only(set, "ClusterClass");
  const FAILURE =
    "ClusterClass is not successfully reconciled: ClusterClass.status.observedGeneration must be 2, but is 1";

  // The class changed to name a template that is not there: its controller, which finds none, does not observe the new
  // generation, and the topology of the Cluster waits for it.
  function clusterHas() {
    expectReachable(cluster);
    expectCondition(cluster, "TopologyReconciled", "False", "ReconcileFailed");
    expect(topologyLines(cluster)).toEqual([FAILURE]);
    expectCondition(cluster, "Available", "False", "NotAvailable");
    expect(conditionOf(cluster, "Available")?.message).toBe(`* TopologyReconciled: ${FAILURE}`);
    expectNoActivityCondition(cluster);
    for (const type of [
      "ControlPlaneAvailable",
      "WorkersAvailable",
      "ControlPlaneMachinesReady",
      "WorkerMachinesReady",
    ]) {
      expectCondition(cluster, type, "True");
    }
    const [worker] = path(clusterClass, "spec", "workers", "machineDeployments") as unknown[];
    const template = path(worker, "infrastructure", "templateRef", "name");

    expect(template).toEqual(expect.any(String));
    expect(set.objects.map((object) => object.metadata.name)).not.toContain(template);
    expect(generationsOf(clusterClass)).toEqual([2, 1]);
    expectCondition(clusterClass, "RefVersionsUpToDate", "Unknown", "InternalError");
    expect(conditionOf(clusterClass, "RefVersionsUpToDate")?.message).toBe("Please check controller logs for errors");
    expectCondition(clusterClass, "VariablesReady", "True");
  }

  it("the Cluster: Unhealthy, with the issue TopologyReconciled, and Idle, in the tone of its health: nothing is in progress", () => {
    clusterHas();
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(cluster, now)), offset(now)).toEqual({
        health: "Unhealthy",
        issues: ["TopologyReconciled"],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    }
  });

  it("its ClusterClass: Healthy with the mark Older generation, its RefVersionsUpToDate, Unknown, no issue (P8)", () => {
    clusterHas();
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(clusterClass, now)), offset(now)).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Idle"],
        marks: ["Older generation"],
        notes: [],
      });
    }
  });

  it("its control plane and its workers, as they were: Healthy and Idle", () => {
    clusterHas();
    expectAtRest(set, [
      ...withParts(set, only(set, "KubeadmControlPlane", CONTROL_PLANE)),
      ...withParts(set, deploymentNamed(set, "md-0")),
    ]);
  });
});

// A Cluster whose upgrade waits for a user: Healthy, its Upgrading Blocked since the transition of `TopologyReconciled`,
// in the tone of a warning at any time, since what waits for a user has no threshold (P31).
function expectUpgradeBlocked(set: ObjectSet, cluster: KubeObject): void {
  for (const now of [CAPTURE, PAST]) {
    const status = set.statusOf(cluster, now);

    expect(read(status), offset(now)).toEqual({
      health: "Healthy",
      issues: [],
      tone: "health",
      activities: [`Upgrading Blocked since ${offset(transition(cluster, "TopologyReconciled"))}`],
      marks: [],
      notes: [],
    });
    expect(activitiesOf(status).map((activity) => activity.tone)).toEqual(["warning"]);
  }
}

describe("With a managed topology whose upgrade a hook blocks, written by hand (SPEC-0012, P15)", () => {
  const set = fixture("topology-hook-blocked");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const deployment = deploymentNamed(set, "md-0");
  const HOOK = "before-upgrade.hook.cluster.cluster.x-k8s.io/maintenance-window";

  // The hook before the upgrade held by an annotation that a user sets, with every part still at the older version.
  function clusterHas() {
    expectReachable(cluster);
    expect(path(cluster, "spec", "topology", "version")).toBe("v1.37.0");
    expect([controlPlane, deployment].map(versionOf)).toEqual(["v1.36.4", "v1.36.4"]);
    expect(cluster.metadata.annotations).toEqual({ [HOOK]: "" });
    expect(plansOf(cluster)).toEqual([["v1.37.0"], ["v1.37.0"]]);
    expectCondition(cluster, "TopologyReconciled", "False", "ClusterUpgrading");
    expect(topologyLines(cluster)).toEqual([
      "Cluster is upgrading to v1.37.0",
      `* Following hooks are blocking upgrade: BeforeClusterUpgrade: annotation ${HOOK} is set`,
      "* KubeadmControlPlane pending upgrade to version v1.37.0",
      `* ${name(deployment)} pending upgrade to version v1.37.0`,
    ]);
    for (const type of ["Available", "ControlPlaneMachinesReady", "WorkerMachinesReady"]) {
      expectCondition(cluster, type, "True");
    }
    expectNoActivityCondition(cluster);
  }

  it("the Cluster: Healthy, Upgrading, Blocked by the hook in its message, in the tone of a warning from the capture (P18)", () => {
    clusterHas();
    expectUpgradeBlocked(set, cluster);
  });

  it("the same Cluster once no hook is in its message, the one line that the case takes away: Upgrading, Progressing", () => {
    clusterHas();
    const conditions = path(cluster, "status", "conditions") as Condition[];
    const released = {
      ...cluster,
      status: {
        ...cluster.status,
        conditions: conditions.map((condition) =>
          condition.type === "TopologyReconciled"
            ? {
                ...condition,
                message: topologyLines(cluster)
                  .filter((line) => !line.includes("hooks"))
                  .join("\n"),
              }
            : condition,
        ),
      },
    };
    const [upgrading] = activitiesOf(set.with(cluster, released).statusOf(released, CAPTURE));

    expect(upgrading).toMatchObject({ name: "Upgrading", state: "Progressing", tone: "progress" });
  });

  it("its control plane and its workers, at the older version, and its ClusterClass: Healthy and Idle", () => {
    clusterHas();
    expectAtRest(set, [...withParts(set, controlPlane), ...withParts(set, deployment)]);
    expectClassAtRest(set, only(set, "ClusterClass"));
  });
});

describe("With a managed topology whose upgrade is deferred, written by hand (SPEC-0012, P15)", () => {
  const set = fixture("topology-deferred");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const deployments = ["md-0", "md-1", "md-2"].map((each) => deploymentNamed(set, each));

  // The annotation on the second of the three holds it and the one after it, once the others are at the new version.
  function clusterHas() {
    expectReachable(cluster);
    const entries = path(cluster, "spec", "topology", "workers", "machineDeployments") as unknown[];

    expect(entries.map((entry) => path(entry, "metadata", "annotations"))).toEqual([
      undefined,
      { "topology.cluster.x-k8s.io/hold-upgrade-sequence": "" },
      undefined,
    ]);
    expect([controlPlane, ...deployments].map(versionOf)).toEqual(["v1.37.0", "v1.37.0", "v1.36.4", "v1.36.4"]);
    expect(cluster.metadata.annotations).toEqual({ [UPGRADE_STEP]: "v1.37.0" });
    expect(plansOf(cluster)).toEqual([[], ["v1.37.0"]]);
    expectCondition(cluster, "TopologyReconciled", "False", "MachineDeploymentsUpgradeDeferred");
    expect(topologyLines(cluster)).toEqual([
      "Cluster is upgrading to v1.37.0",
      `* MachineDeployments ${deployments
        .slice(1)
        .map((each) => each.metadata.name)
        .join(", ")} upgrade to version v1.37.0 deferred using defer-upgrade or hold-upgrade-sequence annotations`,
    ]);
    for (const type of ["Available", "ControlPlaneMachinesReady", "WorkerMachinesReady", "WorkerMachinesUpToDate"]) {
      expectCondition(cluster, type, "True");
    }
    expectNoActivityCondition(cluster);
  }

  it("the Cluster: Healthy, Upgrading, Blocked for its deferred reason, in the tone of a warning from the capture (P18)", () => {
    clusterHas();
    expectUpgradeBlocked(set, cluster);
  });

  it("its control plane and its three MachineDeployments, two of them at the older version, and its ClusterClass: Healthy and Idle", () => {
    clusterHas();
    expectAtRest(
      set,
      [controlPlane, ...deployments].flatMap((each) => withParts(set, each)),
    );
    expectClassAtRest(set, only(set, "ClusterClass"));
  });
});

describe("With a managed topology whose five MachineDeployments wait for their control plane, written by hand (SPEC-0012, P15)", () => {
  const set = fixture("topology-pending");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const deployments = ["md-0", "md-1", "md-2", "md-3", "md-4"].map((each) => deploymentNamed(set, each));
  const [starting] = set.controlledBy(controlPlane, "Machine").filter((each) => !hasNode(each));
  const [behind] = set.controlledBy(controlPlane, "Machine").filter(hasNode);

  // The control plane at the one step of the upgrade, as that of `upgrading`, and the message that names three of the
  // five that wait and counts the others.
  function clusterHas() {
    expectReachable(cluster);
    expect(path(cluster, "spec", "topology", "version")).toBe("v1.37.0");
    expect([controlPlane, ...deployments].map(versionOf)).toEqual(["v1.37.0", ...Array(5).fill("v1.36.4")]);
    expect(cluster.metadata.annotations).toEqual({ [UPGRADE_STEP]: "v1.37.0" });
    expect(plansOf(cluster)).toEqual([[], ["v1.37.0"]]);
    expectCondition(cluster, "TopologyReconciled", "False", "ClusterUpgrading");
    expect(topologyLines(cluster)).toEqual([
      "Cluster is upgrading to v1.37.0",
      "* KubeadmControlPlane upgrading to version v1.37.0",
      `* MachineDeployments ${deployments
        .slice(0, 3)
        .map((each) => each.metadata.name)
        .join(", ")}, ... (2 more) pending upgrade to version v1.37.0`,
    ]);
    for (const type of ["Available", "WorkerMachinesReady", "RollingOut", "ScalingDown"]) {
      expectCondition(cluster, type, "True");
    }
    for (const type of ["ControlPlaneMachinesReady", "ControlPlaneMachinesUpToDate"]) {
      expectCondition(cluster, type, "False");
    }
    expectMachineStarting(starting, false);
  }

  function controlPlaneHas() {
    clusterHas();
    expect(path(controlPlane, "status", "versions")).toEqual([
      { replicas: 1, version: "v1.36.4" },
      { replicas: 1, version: "v1.37.0" },
    ]);
    for (const type of ["Available", "RollingOut", "ScalingDown"]) expectCondition(controlPlane, type, "True");
    for (const type of ["MachinesReady", "MachinesUpToDate"]) expectCondition(controlPlane, type, "False");
    // The new Machine has no Node yet, so its etcd member and its components are not known, which is no issue.
    for (const type of ["EtcdClusterHealthy", "ControlPlaneComponentsHealthy"]) {
      expectCondition(controlPlane, type, "Unknown", "HealthUnknown");
    }
  }

  const provisioning = () => `Provisioning Progressing since ${offset(created(starting))}`;

  it("the Cluster: Degraded from ControlPlaneMachinesReady, Provisioning through its control plane, Upgrading, Progressing, Rolling out and Scaling down, in the tone of progress at the capture and of a warning past the thresholds", () => {
    clusterHas();
    for (const [now, tone] of [
      [CAPTURE, `progress by Scaling down until ${offset(transition(cluster, "ScalingDown") + DELETION)}`],
      [PAST, "warning by Scaling down"],
    ] as const) {
      expect(read(set.statusOf(cluster, now)), offset(now)).toEqual({
        health: "Degraded",
        issues: ["ControlPlaneMachinesReady"],
        tone,
        activities: [
          provisioning(),
          `Upgrading Progressing since ${offset(transition(cluster, "TopologyReconciled"))}`,
          `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
          `Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`,
        ],
        marks: [],
        notes: [],
      });
    }
  });

  it("its KubeadmControlPlane: Degraded from MachinesReady, Provisioning, Upgrading with no start (P34), Rolling out and Scaling down, in the same tones", () => {
    controlPlaneHas();
    for (const [now, tone] of [
      [CAPTURE, `progress by Scaling down until ${offset(transition(controlPlane, "ScalingDown") + DELETION)}`],
      [PAST, "warning by Scaling down"],
    ] as const) {
      expect(read(set.statusOf(controlPlane, now)), offset(now)).toEqual({
        health: "Degraded",
        issues: ["MachinesReady"],
        tone,
        activities: [
          provisioning(),
          "Upgrading Progressing",
          `Rolling out Progressing since ${offset(transition(controlPlane, "RollingOut"))}`,
          `Scaling down Progressing since ${offset(transition(controlPlane, "ScalingDown"))}`,
        ],
        marks: [],
        notes: [],
      });
    }
  });

  it("the two Machines of its control plane: the new one, with no Node yet, Unhealthy and Provisioning, past its threshold too; the first one Healthy and Idle, with the note that it differs from the spec (P4)", () => {
    controlPlaneHas();
    for (const [now, tone] of [
      [CAPTURE, `progress by Provisioning until ${offset(created(starting) + MACHINE)}`],
      [PAST, "warning by Provisioning"],
    ] as const) {
      expect(read(set.statusOf(starting, now)), offset(now)).toEqual({
        health: "Unhealthy",
        issues: ["Available", "InfrastructureReady"],
        tone,
        activities: [provisioning()],
        marks: [],
        notes: [],
      });
    }
    expectCondition(behind, "UpToDate", "False", "NotUpToDate");
    expectAtRest(set, [behind], ["machines-differ-from-spec"]);
  });

  it("its five MachineDeployments, their MachineSets and their Machines, and its ClusterClass: Healthy and Idle", () => {
    clusterHas();
    const waiting = deployments.flatMap((each) => withParts(set, each));

    expect(waiting).toHaveLength(15);
    expectAtRest(set, waiting);
    expectClassAtRest(set, only(set, "ClusterClass"));
  });
});

describe("Without a managed topology", () => {
  const set = fixture("without-topology");
  const cluster = only(set, "Cluster");

  it("the Cluster: Healthy and Idle", () => {
    expect(path(cluster, "spec", "topology")).toBeUndefined();
    expectNoCondition(cluster, "TopologyReconciled");
    expectCondition(cluster, "Available", "True");
    for (const type of ["ControlPlaneMachinesReady", "WorkerMachinesReady", "ControlPlaneInitialized"]) {
      expectCondition(cluster, type, "True");
    }
    expectNoActivityCondition(cluster);
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    }
  });
});

// The set of SPEC-0014 (P3, P6): four KubeadmConfigs, of the Machine of the control plane, of the Machine of a
// MachineDeployment, of a Machine that the Cluster owns itself and of a MachinePool, the first with its data Secret and
// the others with none, each for a reason that its deprecated conditions alone tell apart. A part that waits for its
// bootstrap data is Provisioning until it has a Node, so past the thresholds too.
describe("The states of a KubeadmConfig, written by hand (SPEC-0014, P3, P6)", () => {
  const set = fixture("bootstrap-content");
  const cluster = only(set, "Cluster");
  const named = (kind: string, suffix: string) => {
    const found = set.named(kind, `${cluster.metadata.name}-${suffix}`);

    expect(found, `${kind} ${suffix}`).toBeDefined();
    return found as KubeObject;
  };
  const DEV = "infrastructure.cluster.x-k8s.io/v1beta2";
  const MADE = "control-plane-n4k7d";
  const OF_DEPLOYMENT = "md-0-x6v2r-q8wzt";
  const ALONE = "worker-1";
  const POOL = "mp-0";
  const GENERATION_FAILED = "deprecated-reason: DataSecretAvailable DataSecretGenerationFailed";
  const NO_CONTAINER = ["BootstrapCompleted", "CGroupsReady", "ContainerProvisioned", "PreLoadedImagesReady"];
  const NO_BOOTSTRAP = ["Available", "BootstrapConfigReady", "InfrastructureReady"];

  // What an object with no bootstrap data reads at both times: Unhealthy, Provisioning since the creation of the part
  // that waits, in the tone of progress within the threshold of a Machine and of a warning past it.
  function expectWaiting(
    object: KubeObject,
    since: KubeObject,
    issues: readonly string[],
    notes: readonly string[] = [],
  ): void {
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(object, now)), `${name(object)} at ${offset(now)}`).toEqual({
        health: "Unhealthy",
        issues,
        tone:
          now === CAPTURE
            ? `progress by Provisioning until ${offset(created(since) + MACHINE)}`
            : "warning by Provisioning",
        activities: [`Provisioning Progressing since ${offset(created(since))}`],
        marks: [],
        notes,
      });
    }
  }

  function expectReading(object: KubeObject, reading: Partial<Reading>): void {
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(object, now)), `${name(object)} at ${offset(now)}`).toEqual({
        issues: [],
        tone: "health",
        marks: [],
        notes: [],
        ...reading,
      });
    }
  }

  // The conditions of a KubeadmConfig that its row names, and the deprecated ones that say more.
  function configHas(suffix: string, conditions: readonly string[], reasons: readonly (string | undefined)[]): void {
    const config = named("KubeadmConfig", suffix);
    const [ready, certificates, data] = ["Ready", "CertificatesAvailable", "DataSecretAvailable"].map((type) => {
      const condition = conditionOf(config, type);

      return `${condition?.status} ${condition?.reason}`;
    });

    expect([ready, certificates, data], suffix).toEqual(conditions);
    expect(
      ["CertificatesAvailable", "DataSecretAvailable"].map((type) => deprecatedOf(config, type)?.reason),
      suffix,
    ).toEqual(reasons);
  }

  it("the KubeadmConfig that made its data Secret, its Machine, its DevMachine and its control plane, and the DevCluster: Healthy and Idle, with no note", () => {
    const config = named("KubeadmConfig", MADE);

    configHas(MADE, ["True Ready", "True Available", "True Available"], [undefined, undefined]);
    expect(path(config, "status", "initialization", "dataSecretCreated")).toBe(true);
    expect(path(config, "status", "dataSecretName")).toBe(config.metadata.name);
    for (const object of [
      config,
      named("Machine", MADE),
      named("DevMachine", MADE),
      named("KubeadmControlPlane", "control-plane"),
      only(set, "DevCluster", DEV),
      only(set, "ClusterClass"),
    ]) {
      expectReading(object, { health: "Healthy", activities: ["Idle"] });
    }
  });

  it("the KubeadmConfig whose files cannot be prepared: Unhealthy and Provisioning, with the reason of its deprecated DataSecretAvailable, which tells a failure from a wait", () => {
    configHas(
      OF_DEPLOYMENT,
      ["False NotReady", "True Available", "False NotAvailable"],
      [undefined, "DataSecretGenerationFailed"],
    );
    expectWaiting(
      named("KubeadmConfig", OF_DEPLOYMENT),
      named("KubeadmConfig", OF_DEPLOYMENT),
      [],
      [GENERATION_FAILED],
    );
  });

  it("the KubeadmConfig that waits, its certificates corrupted: the reason of its deprecated CertificatesAvailable, before that of the wait", () => {
    configHas(
      ALONE,
      ["False NotReady", "Unknown InternalError", "False NotAvailable"],
      ["CertificatesCorrupted", "WaitingForControlPlaneAvailable"],
    );
    expectWaiting(
      named("KubeadmConfig", ALONE),
      named("KubeadmConfig", ALONE),
      [],
      ["deprecated-reason: CertificatesAvailable CertificatesCorrupted"],
    );
  });

  it("the KubeadmConfig of the MachinePool: as that of the MachineDeployment, since the creation of its own", () => {
    configHas(
      POOL,
      ["False NotReady", "True Available", "False NotAvailable"],
      [undefined, "DataSecretGenerationFailed"],
    );
    expectWaiting(named("KubeadmConfig", POOL), named("KubeadmConfig", POOL), [], [GENERATION_FAILED]);
  });

  it("the two Machines with no bootstrap data and their DevMachines: Unhealthy and Provisioning, past the threshold too, the one alone with no UpToDate", () => {
    for (const suffix of [OF_DEPLOYMENT, ALONE]) {
      const machine = named("Machine", suffix);

      expect(hasNode(machine), suffix).toBe(false);
      expectCondition(machine, "Ready", "False", "NotReady");
      expectCondition(machine, "BootstrapConfigReady", "False", "NotReady");
      expect(conditionOf(machine, "BootstrapConfigReady")?.message, suffix).toBe(
        conditionOf(named("KubeadmConfig", suffix), "Ready")?.message,
      );
      expectCondition(named("DevMachine", suffix), "ContainerProvisioned", "False", "WaitingForBootstrapData");
      expectWaiting(machine, machine, NO_BOOTSTRAP);
      expectWaiting(named("DevMachine", suffix), machine, NO_CONTAINER);
    }
    expectCondition(named("Machine", OF_DEPLOYMENT), "UpToDate", "True");
    expectNoCondition(named("Machine", ALONE), "UpToDate");
  });

  it("the MachineSet and the MachineDeployment of the first: Unhealthy from MachinesReady, Provisioning since their Machine was created", () => {
    for (const [kind, suffix] of [
      ["MachineSet", "md-0-x6v2r"],
      ["MachineDeployment", "md-0"],
    ]) {
      const owner = named(kind, suffix);

      expectCondition(owner, "MachinesReady", "False", "NotReady");
      expect(path(owner, "status", "availableReplicas"), kind).toBe(0);
      expectWaiting(owner, named("Machine", OF_DEPLOYMENT), ["MachinesReady"]);
    }
  });

  it("the MachinePool, which has no Machine: Unknown, Provisioning with no start, with the note that says so, whatever the error of its config that it repeats", () => {
    const pool = named("MachinePool", POOL);

    expect(set.machinesOf(pool)).toEqual([]);
    expect(path(pool, "status", "replicas")).toBeUndefined();
    expect(deprecatedOf(pool, "BootstrapReady")).toMatchObject({
      status: "False",
      reason: "DataSecretGenerationFailed",
    });
    expect(deprecatedOf(pool, "BootstrapReady")?.message).toBe(
      deprecatedOf(named("KubeadmConfig", POOL), "Ready")?.message,
    );
    expectReading(pool, {
      health: "Unknown",
      activities: ["Provisioning Progressing", "Unknown"],
      notes: ["no-machine"],
    });
    expectCondition(named("DevMachinePool", POOL), "Ready", "Unknown", "ReadyUnknown");
    expectReading(named("DevMachinePool", POOL), {
      health: "Unknown",
      activities: [`Provisioning Progressing since ${offset(created(named("DevMachinePool", POOL)))}`],
    });
  });

  it("the Cluster: Unhealthy from WorkerMachinesReady, Provisioning since the Machine of its MachineDeployment and not since the one alone, which is older, with one MachinePool of unknown health", () => {
    expectCondition(cluster, "Available", "False", "NotAvailable");
    expectCondition(cluster, "WorkersAvailable", "False", "NotAvailable");
    expectCondition(cluster, "ControlPlaneInitialized", "True");
    expectCondition(cluster, "ControlPlaneAvailable", "True");
    expectCondition(cluster, "WorkerMachinesReady", "False", "NotReady");
    expectCondition(cluster, "WorkerMachinesUpToDate", "Unknown", "UpToDateUnknown");
    expectNoActivityCondition(cluster);
    expect(created(named("Machine", ALONE))).toBeLessThan(created(named("Machine", OF_DEPLOYMENT)));
    expectWaiting(cluster, named("Machine", OF_DEPLOYMENT), ["WorkerMachinesReady"], ["machine-pools-unknown"]);
  });

  it("its templates, those of its class too: no health and no activity", () => {
    const templates = set.objects.filter((object) => object.kind.endsWith("Template"));

    expect(templates.map(name).sort()).toEqual([
      "DevClusterTemplate bootstrap-content-cluster",
      "DevMachineTemplate bootstrap-content-control-plane",
      "DevMachineTemplate bootstrap-content-worker",
      "DevMachineTemplate freelens-capi-bootstrap-content-control-plane",
      "DevMachineTemplate freelens-capi-bootstrap-content-md-0",
      "KubeadmConfigTemplate bootstrap-content-worker",
      "KubeadmControlPlaneTemplate bootstrap-content-control-plane",
    ]);
    for (const template of templates) expectReading(template, { health: "none: no status", activities: ["none"] });
  });
});

describe("The states of a MachineDeployment that no other set holds (SPEC-0009, P14)", () => {
  const set = fixture("rollout-states");
  const cluster = only(set, "Cluster");
  const REVISION = "machinedeployment.clusters.x-k8s.io/revision";
  // The annotations that the controller writes on every MachineSet of a MachineDeployment, the one that holds the
  // Machines of an old MachineSet under OnDelete, and the two of the autoscaler, which reach the MachineSets (fact 5).
  const DESIRED = "machinedeployment.clusters.x-k8s.io/desired-replicas";
  const MAX = "machinedeployment.clusters.x-k8s.io/max-replicas";
  const DISABLE = "cluster.x-k8s.io/disable-machine-create";
  const MIN_SIZE = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
  const MAX_SIZE = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";
  const EXPIRED = "* MachineDeployment spec.rolloutAfter expired";
  const deployment = (suffix: string) => {
    const found = set.named("MachineDeployment", `${cluster.metadata.name}-${suffix}`);

    expect(found, suffix).toBeDefined();
    return found as KubeObject;
  };
  const onDelete = deployment("on-delete");
  const paused = deployment("paused");
  const percentages = deployment("percentages");
  const revisionOf = (object: KubeObject) => object.metadata.annotations?.[REVISION];
  // On the cluster of the definitions the API server writes the time of the apply as the creation of every object, so
  // an old MachineSet is told from a new one by its revision, never by its creation (fact 5).
  const [newSet] = set.controlledBy(onDelete, "MachineSet").filter((each) => revisionOf(each) === revisionOf(onDelete));
  const [oldSet] = set.controlledBy(onDelete, "MachineSet").filter((each) => revisionOf(each) !== revisionOf(onDelete));
  const [pausedSet] = set.controlledBy(paused, "MachineSet");
  const [percentagesSet] = set.controlledBy(percentages, "MachineSet");
  // The Machines whose MachineSet `spec.rollout.after` made old, and those of the MachineDeployment at rest.
  const behind = [...set.controlledBy(oldSet, "Machine"), ...set.controlledBy(pausedSet, "Machine")];
  const atRest = set.controlledBy(percentagesSet, "Machine");

  function expectHealthy(object: KubeObject, activities: readonly string[], notes: readonly string[]): void {
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(object, now)), `${name(object)} at ${offset(now)}`).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities,
        marks: [],
        notes,
      });
    }
  }

  // The rollouts that `spec.rollout.after` asked of the first two, which no Machine follows: each Machine of their old
  // MachineSets ready and available, `UpToDate` `False` with the one line of the passed instant
  // (core/reconcilers/machine/machine_controller_status.go:699-713).
  function rolloutsHave() {
    expectReachable(cluster);
    for (const [object, count] of [
      [onDelete, 2],
      [paused, 1],
    ] as const) {
      expect(path(object, "spec", "rollout", "after"), name(object)).toEqual(expect.any(String));
      expectCondition(object, "RollingOut", "True", "RollingOut");
      expectCondition(object, "Available", "True");
      expectCondition(object, "MachinesReady", "True");
      expectCondition(object, "MachinesUpToDate", "False");
      // The line that counts the Machines, then that of the passed instant, the one that P2 keeps under Rollout paused
      // (core/reconcilers/machinedeployment/machinedeployment_status.go:190-242).
      expect(conditionOf(object, "RollingOut")?.message, name(object)).toBe(
        `Rolling out ${count} not up-to-date replicas\n${EXPIRED}`,
      );
      // No Machine up to date, which the column Up to date of P2 shows alone.
      expect(path(object, "status", "upToDateReplicas"), name(object)).toBe(0);
    }
    expect(behind.map(name)).toHaveLength(3);
    for (const machine of behind) {
      expectCondition(machine, "UpToDate", "False", "NotUpToDate");
      expect(conditionOf(machine, "UpToDate")?.message, name(machine)).toBe(EXPIRED);
      expectCondition(machine, "Ready", "True");
      expectCondition(machine, "Available", "True");
      expectNoActivityCondition(machine);
      expect(machine.metadata.deletionTimestamp, `${name(machine)} is not deleting`).toBeUndefined();
    }
  }

  it("the MachineDeployment under OnDelete: Healthy and Idle with the note that its Machines differ from the spec (P4), its new MachineSet the one of its revision, with no Machine", () => {
    rolloutsHave();
    expect(path(onDelete, "spec", "rollout", "strategy", "type")).toBe("OnDelete");
    expect(set.controlledBy(onDelete, "MachineSet").map(name)).toHaveLength(2);
    expect(revisionOf(onDelete)).toBe("2");
    // The surge under OnDelete is 0, so `max-replicas` is `spec.replicas`; no `revision-history` (fact 5).
    expect(newSet.metadata.annotations).toEqual({ [DISABLE]: "false", [DESIRED]: "2", [MAX]: "2", [REVISION]: "2" });
    expect(oldSet.metadata.annotations).toEqual({ [DISABLE]: "true", [DESIRED]: "2", [MAX]: "2", [REVISION]: "1" });
    expect(set.controlledBy(oldSet, "Machine").map(name)).toHaveLength(2);
    expect(set.controlledBy(newSet, "Machine")).toEqual([]);
    expect(path(newSet, "spec", "replicas")).toBe(0);
    expectHealthy(onDelete, ["Idle"], ["machines-differ-from-spec"]);
  });

  it("the MachineDeployment whose rollouts are paused: Healthy, Rollout paused with no start, and no new MachineSet (P34)", () => {
    rolloutsHave();
    expect(path(paused, "spec", "paused")).toBe(true);
    expect(path(paused, "spec", "rollout", "strategy", "type")).toBe("RollingUpdate");
    // Created with no strategy, the webhook gave it the defaults (fact 5).
    expect(path(paused, "spec", "rollout", "strategy", "rollingUpdate")).toEqual({ maxSurge: 1, maxUnavailable: 0 });
    // The annotation of its revision empty, as the capture printed it (SPEC-0009, fact 5, "Notes and deviations").
    expect(revisionOf(paused)).toBe("");
    expect(set.controlledBy(paused, "MachineSet").map(name)).toEqual([name(pausedSet)]);
    // `max-replicas` its one replica and the default surge of 1.
    expect(pausedSet.metadata.annotations).toEqual({ [DISABLE]: "false", [DESIRED]: "1", [MAX]: "2", [REVISION]: "1" });
    expectHealthy(paused, ["Rollout paused Progressing"], []);
  });

  it("the MachineSets that the passed instant made old, and their Machines: Healthy and Idle, with the note that their Machines differ from the spec (P4)", () => {
    rolloutsHave();
    for (const machineSet of [oldSet, pausedSet]) {
      expectCondition(machineSet, "MachinesUpToDate", "False");
      expectCondition(machineSet, "MachinesReady", "True");
      expectNoActivityCondition(machineSet);
    }
    for (const object of [oldSet, pausedSet, ...behind]) expectHealthy(object, ["Idle"], ["machines-differ-from-spec"]);
  });

  it("the new MachineSet under OnDelete, with no Machine: Healthy and Idle, with no note", () => {
    rolloutsHave();
    // Every counter written, 0, and no versions, which the controller leaves out with no Machine, while the old
    // MachineSet reports its two (SPEC-0009, "Notes and deviations", fact 4 refined).
    for (const counter of ["replicas", "readyReplicas", "availableReplicas", "upToDateReplicas"]) {
      expect(path(newSet, "status", counter), counter).toBe(0);
    }
    expect(path(newSet, "status")).not.toHaveProperty("versions");
    expect(path(oldSet, "status", "versions")).toEqual([{ replicas: 2, version: "v1.37.0" }]);
    expectNoActivityCondition(newSet);
    expectHealthy(newSet, ["Idle"], []);
  });

  it("the MachineDeployment of the percentages, its MachineSet and its Machines: Healthy and Idle", () => {
    expectReachable(cluster);
    expect(path(percentages, "spec", "rollout", "strategy", "rollingUpdate")).toEqual({
      maxSurge: "25%",
      maxUnavailable: "25%",
    });
    expect(path(percentages, "spec", "remediation", "maxInFlight")).toBe("20%");
    expectCondition(percentages, "RollingOut", "False", "NotRollingOut");
    expect(path(percentages, "status", "upToDateReplicas")).toBe(2);
    expect(percentages.metadata.annotations).toEqual({ [MIN_SIZE]: "1", [MAX_SIZE]: "5", [REVISION]: "1" });
    // The annotations of the autoscaler reach its MachineSet with no rollout, and `max-replicas` is 2 and 25% of 2
    // rounded up (fact 5).
    expect(percentagesSet.metadata.annotations).toEqual({
      [MIN_SIZE]: "1",
      [MAX_SIZE]: "5",
      [DISABLE]: "false",
      [DESIRED]: "2",
      [MAX]: "3",
      [REVISION]: "1",
    });
    expect(atRest.map(name)).toHaveLength(2);
    for (const object of [percentages, percentagesSet, ...atRest]) {
      expectNoActivityCondition(object);
      expectHealthy(object, ["Idle"], []);
    }
  });

  it("its Cluster: Healthy and Idle, its RollingOut through parts none of which rolls out, with the note that its Machines differ from the spec (P4)", () => {
    rolloutsHave();
    expectCondition(cluster, "RollingOut", "True");
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "WorkerMachinesReady", "True");
    expectCondition(cluster, "WorkerMachinesUpToDate", "False");
    expect(set.machinesOf(cluster)?.map(name)).toHaveLength(6);
    expectHealthy(cluster, ["Idle"], ["machines-differ-from-spec"]);
  });
});

describe("With MachinePools only", () => {
  const set = fixture("machine-pools");
  const cluster = only(set, "Cluster");
  const pool = only(set, "MachinePool");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const [controlPlaneMachine] = set.controlledBy(controlPlane, "Machine");
  const poolMachines = set.controlledBy(pool, "Machine");

  function poolHas() {
    expectReachable(cluster);
    expect(poolMachines.length).toBeGreaterThan(0);
    for (const machine of poolMachines) {
      expectCondition(machine, "Ready", "False");
      expectMachineStarting(machine, true);
    }
    expect(path(pool, "status", "replicas")).toBe(path(pool, "spec", "replicas"));
  }

  // The reading of the Cluster rests on that of its parts, its pool included.
  function clusterHas() {
    poolHas();
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "ControlPlaneMachinesReady", "False");
    expectCondition(cluster, "WorkersAvailable", "True", "NoWorkers");
    expectNoActivityCondition(cluster);
    expectMachineStarting(controlPlaneMachine, true);
  }

  it("the Cluster, at the capture: Degraded where the project says available, in the tone of progress through its parts", () => {
    clusterHas();
    expect(read(set.statusOf(cluster, CAPTURE))).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady", `machine-pool ${pool.metadata.name}`],
      tone: `progress by Provisioning until ${offset(created(poolMachines[0]) + MACHINE)}`,
      activities: [`Provisioning Progressing since ${offset(created(controlPlaneMachine))}`],
      marks: [],
      notes: [],
    });
  });

  it("the Cluster, past the thresholds of its Machines, which have their Nodes: Idle, in the tone of its health", () => {
    clusterHas();
    expect(read(set.statusOf(cluster, PAST))).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady", `machine-pool ${pool.metadata.name}`],
      tone: "health",
      activities: ["Idle"],
      marks: [],
      notes: [],
    });
  });

  it("a MachinePool with Machines, at the capture: Unhealthy, Provisioning since its Machine was created, and Unknown", () => {
    poolHas();
    expect(read(set.statusOf(pool, CAPTURE))).toEqual({
      health: "Unhealthy",
      issues: poolMachines.map((machine) => `machine ${machine.metadata.name}`),
      tone: `progress by Provisioning until ${offset(created(poolMachines[0]) + MACHINE)}`,
      activities: [`Provisioning Progressing since ${offset(created(poolMachines[0]))}`, "Unknown"],
      marks: [],
      notes: [],
    });
  });

  it("a MachinePool with Machines, past the threshold of its Machine, which has its Node: Unknown, in the tone of its health", () => {
    poolHas();
    expect(read(set.statusOf(pool, PAST))).toEqual({
      health: "Unhealthy",
      issues: poolMachines.map((machine) => `machine ${machine.metadata.name}`),
      tone: "health",
      activities: ["Unknown"],
      marks: [],
      notes: [],
    });
  });
});

describe("With MachinePools only, written by hand", () => {
  const set = fixture("machine-pool-without-machines");
  const cluster = only(set, "Cluster");
  const pool = only(set, "MachinePool");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const [controlPlaneMachine] = set.controlledBy(controlPlane, "Machine");
  const atZero = set.with(pool, { ...pool, spec: { ...pool.spec, replicas: 0 } });

  function poolHas() {
    expectReachable(cluster);
    expect(set.controlledBy(pool, "Machine")).toEqual([]);
    expect(path(pool, "spec", "replicas")).toBeGreaterThan(0);
    expect(path(pool, "status", "replicas")).toBe(path(pool, "spec", "replicas"));
    expect(path(pool, "status", "nodeRefs")).toHaveLength(1);
  }

  it("a MachinePool without Machines: Unknown, no Provisioning while its nodeRefs name its Node, no scale, and the note of its deprecated Ready", () => {
    poolHas();
    const status = set.statusOf(pool, CAPTURE);

    expect(read(status)).toEqual({
      health: "Unknown",
      issues: [],
      tone: "health",
      activities: ["Unknown"],
      marks: [],
      notes: ["no-machine"],
    });
    expect(status.notes[0]).toMatchObject({ deprecatedReady: { type: "Ready", status: "False" } });
  });

  it("the same MachinePool at 0 replicas: Healthy, Scaling down and Unknown, never Provisioning", () => {
    poolHas();
    for (const now of [CAPTURE, PAST]) {
      expect(read(atZero.statusOf(only(atZero, "MachinePool"), now))).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Scaling down Progressing", "Unknown"],
        marks: [],
        notes: [],
      });
    }
  });

  it("its Cluster: as the Cluster of the first set of MachinePools only, the pool adding no issue, with one MachinePool of unknown health", () => {
    poolHas();
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "ControlPlaneMachinesReady", "False");
    expectCondition(cluster, "WorkersAvailable", "True", "NoWorkers");
    expectNoActivityCondition(cluster);
    expectMachineStarting(controlPlaneMachine, true);
    expect(read(set.statusOf(cluster, CAPTURE))).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady"],
      tone: `progress by Provisioning until ${offset(created(controlPlaneMachine) + MACHINE)}`,
      activities: [`Provisioning Progressing since ${offset(created(controlPlaneMachine))}`],
      marks: [],
      notes: ["machine-pools-unknown"],
    });
    expect(read(set.statusOf(cluster, PAST))).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady"],
      tone: "health",
      activities: ["Idle"],
      marks: [],
      notes: ["machine-pools-unknown"],
    });
  });
});

describe("The states of a MachinePool, written by hand (SPEC-0010, P12)", () => {
  const set = fixture("machine-pool-states");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const [controlPlaneMachine] = set.controlledBy(controlPlane, "Machine");
  const pools = set.ofKind("MachinePool");
  const infrastructure = set.ofKind("DevMachinePool", "infrastructure.cluster.x-k8s.io/v1beta2");

  // The object of a list whose name starts with that of the pool, whose suffix the topology controller generates.
  function named(objects: readonly KubeObject[], pool: string): KubeObject {
    const found = objects.filter(({ metadata }) => metadata.name.startsWith(`freelens-capi-pool-states-${pool}`));

    expect(found.map(name), `one object of the pool ${pool}`).toHaveLength(1);
    return found[0];
  }

  // The desired, the current and the available replicas of a pool, and its phase, which no rule reads.
  function countersOf(pool: KubeObject): unknown[] {
    return [
      path(pool, "spec", "replicas"),
      path(pool, "status", "replicas"),
      path(pool, "status", "availableReplicas"),
      path(pool, "status", "phase"),
    ];
  }

  // No pool of the set has a Machine.
  function poolHas(pool: KubeObject, counters: readonly unknown[]): void {
    expectReachable(cluster);
    expect(set.controlledBy(pool, "Machine")).toEqual([]);
    expect(countersOf(pool)).toEqual(counters);
  }

  // The activities of an object, each with its own tone, which the tone of an Unknown health does not follow.
  function tonesAt(object: KubeObject, now: number): string[] {
    return activitiesOf(set.statusOf(object, now)).map((activity) => `${activity.name} ${activity.tone}`);
  }

  // What the model gives a pool with no Machines and no activity, which each case changes in what it differs.
  const RESTING = {
    health: "Unknown",
    issues: [],
    tone: "health",
    activities: ["Unknown"],
    marks: [],
    notes: ["no-machine"],
  };

  it("holds eight MachinePools, none with a Machine", () => {
    expect(pools).toHaveLength(8);
    expect(set.ofKind("Machine").map(name)).toEqual([name(controlPlaneMachine)]);
  });

  it("a MachinePool with 3 of the 5 instances asked: Scaling up in the tone of a warning, since the pool does not write its start", () => {
    const pool = named(pools, "scaling-up");

    poolHas(pool, [5, 3, 3, "ScalingUp"]);
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(pool, now))).toEqual({
        ...RESTING,
        activities: ["Scaling up Progressing", "Unknown"],
      });
      expect(tonesAt(pool, now)).toEqual(["Scaling up warning"]);
    }
  });

  it("a MachinePool with 4 instances of 3 asked, its replicas set outside Cluster API: no Scaling down, which the project names Scaling (P30)", () => {
    const pool = named(pools, "autoscaled");

    poolHas(pool, [3, 4, 4, "Scaling"]);
    expect(pool.metadata.annotations).toHaveProperty(["cluster.x-k8s.io/replicas-managed-by"]);
    expect(read(set.statusOf(pool, CAPTURE))).toEqual(RESTING);
    expect(read(set.statusOf(pool, PAST))).toEqual(RESTING);
  });

  it.each([
    ["two-versions", [2, 2, 2, "Running"]],
    ["many", [30, 30, 30, "Running"]],
    ["no-machine-yet", [2, 2, 0, "Running"]],
  ] as const)("the MachinePool %s, with no Machine: Unknown, no activity, and the note", (pool, counters) => {
    const object = named(pools, pool);

    poolHas(object, counters);
    expect(read(set.statusOf(object, CAPTURE))).toEqual(RESTING);
    expect(read(set.statusOf(object, PAST))).toEqual(RESTING);
  });

  it("a MachinePool that is paused: Paused since its condition says so, and stale", () => {
    const pool = named(pools, "paused");
    const paused = offset(transition(pool, "Paused"));

    poolHas(pool, [1, 1, 1, "Running"]);
    expectCondition(pool, "Paused", "True", "Paused");
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(pool, now))).toEqual({
        ...RESTING,
        activities: [`Paused Progressing since ${paused}`, "Unknown"],
        marks: [`Paused since ${paused}`],
      });
    }
  });

  it("a MachinePool whose infrastructure is not provisioned: Provisioning in the tone of a warning, with no start, its replicas not written", () => {
    const pool = named(pools, "provisioning");

    poolHas(pool, [1, undefined, undefined, "Provisioning"]);
    expect(path(pool, "status", "initialization")).toEqual({
      bootstrapDataSecretCreated: true,
      infrastructureProvisioned: false,
    });
    // The deprecated condition that mirrors the readiness of the infrastructure pool has no severity, so the summary of
    // the controller leaves it under its True ones: the note of the model says Ready True.
    expect(deprecatedOf(pool, "InfrastructureReady")).toMatchObject({ status: "False", reason: "NotReady" });
    expect(deprecatedOf(pool, "InfrastructureReady")).not.toHaveProperty("severity");
    expect(set.statusOf(pool, CAPTURE).notes[0]).toMatchObject({ deprecatedReady: { type: "Ready", status: "True" } });
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(pool, now))).toEqual({
        ...RESTING,
        activities: ["Provisioning Progressing", "Unknown"],
      });
      expect(tonesAt(pool, now)).toEqual(["Provisioning warning"]);
    }
  });

  it("its infrastructure pool: Unhealthy with the issue of its instances, Provisioning since it was created, past its threshold later", () => {
    const pool = named(infrastructure, "provisioning");
    const since = offset(created(pool));

    expectCondition(pool, "Ready", "False", "NotReady");
    expectCondition(pool, "ReplicasReady", "False", "NotReady");
    expect(read(set.statusOf(pool, CAPTURE))).toMatchObject({
      health: "Unhealthy",
      issues: ["ReplicasReady"],
      activities: [`Provisioning Progressing since ${since}`],
      marks: [],
      notes: [],
    });
    expect(read(set.statusOf(pool, CAPTURE)).tone).toMatch(/^progress by Provisioning until /);
    expect(read(set.statusOf(pool, PAST)).tone).toBe("warning by Provisioning");
  });

  it("a MachinePool that is deleting, with its infrastructure pool: no health, Deleting alone since its deletion", () => {
    for (const object of [named(pools, "removed"), named(infrastructure, "removed")]) {
      const since = offset(deleted(object));
      const expected = {
        health: "none: deleting",
        issues: [],
        // No mark of health to have a tone, only that of the activity.
        tone: "health",
        activities: [`Deleting Progressing since ${since}`],
        marks: [],
        notes: [],
      };

      expect(read(set.statusOf(object, CAPTURE))).toEqual(expected);
      expect(read(set.statusOf(object, PAST))).toEqual(expected);
      expect(tonesAt(object, CAPTURE)).toEqual(["Deleting terminated"]);
      expect(tonesAt(object, PAST)).toEqual(["Deleting warning"]);
    }
    poolHas(named(pools, "removed"), [2, 2, 2, "Deleting"]);
  });

  it("the other infrastructure pools: Healthy, Idle", () => {
    const others = infrastructure.filter((object) => !/-(provisioning|removed)/.test(name(object)));

    expect(others).toHaveLength(6);
    for (const object of others) {
      expect(read(set.statusOf(object, CAPTURE)), name(object)).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    }
  });

  it("the Cluster: Degraded by its control plane alone, seven MachinePools of unknown health, Provisioning and Upgrading, held for the pool of two versions", () => {
    expectReachable(cluster);
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "ControlPlaneMachinesReady", "False");
    expectCondition(cluster, "TopologyReconciled", "False", "ClusterUpgrading");
    expectMachineStarting(controlPlaneMachine, true);

    const upgrading = `Upgrading Progressing since ${offset(transition(cluster, "TopologyReconciled"))}`;
    const status = set.statusOf(cluster, CAPTURE);

    expect(read(status)).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady"],
      tone: `progress by Upgrading until ${offset(transition(cluster, "TopologyReconciled") + MACHINE)}`,
      activities: [`Provisioning Progressing since ${offset(created(controlPlaneMachine))}`, upgrading],
      marks: [],
      notes: ["machine-pools-unknown"],
    });
    expect(status.notes[0]).toMatchObject({ count: 7 });
    expect(read(set.statusOf(cluster, PAST))).toEqual({
      health: "Degraded",
      issues: ["ControlPlaneMachinesReady"],
      tone: "warning by Upgrading",
      activities: ["Provisioning Progressing", upgrading],
      marks: [],
      notes: ["machine-pools-unknown"],
    });
  });
});

describe("The states of a Machine, written by hand (SPEC-0008, P9)", () => {
  const set = fixture("machine-states");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const deployment = only(set, "MachineDeployment");
  const machineSet = only(set, "MachineSet");
  const controlPlaneMachines = set.controlledBy(controlPlane, "Machine");
  const workers = set.machinesOf(deployment) ?? [];
  const draining = workers.find((each) => each.metadata.deletionTimestamp !== undefined) as KubeObject;
  const gone = workers.find((each) => conditionOf(each, "NodeHealthy")?.reason === "NodeDeleted") as KubeObject;
  const outdated = workers.find((each) => conditionOf(each, "UpToDate")?.status === "False") as KubeObject;

  function machinesHave() {
    expectReachable(cluster);
    expect(set.ofKind("MachineHealthCheck")).toEqual([]);
    expect(controlPlaneMachines.map(name)).toHaveLength(2);
    expect(workers.map(name)).toHaveLength(3);
    expect(new Set([draining, gone, outdated].map(name)).size).toBe(3);
    for (const machine of [...controlPlaneMachines, ...workers]) expectNoCondition(machine, "HealthCheckSucceeded");
  }

  // The control plane Machines, their certificates inside the threshold of 30 days of their control plane, one of them
  // past its date, and the worker whose kubelet reports the version before: ready and available, not up to date.
  function notUpToDateHave() {
    machinesHave();
    expect(path(controlPlane, "spec", "rollout", "before", "certificatesExpiryDays")).toBe(30);
    expect(
      controlPlaneMachines.map((machine) =>
        Math.round((instantOf(path(machine, "status", "certificatesExpiryDate")) - CAPTURE) / (24 * 3600 * SECOND)),
      ),
    ).toEqual([20, -2]);
    for (const machine of controlPlaneMachines) expectCondition(machine, "UpToDate", "False", "NotUpToDate");
    expectCondition(outdated, "UpToDate", "False", "Updating");
    expect(path(outdated, "spec", "version")).toBe("v1.37.0");
    expect(path(outdated, "status", "nodeInfo", "kubeletVersion")).toBe("v1.36.4");
    for (const machine of [...controlPlaneMachines, outdated]) {
      expectCondition(machine, "Ready", "True");
      expectCondition(machine, "Available", "True");
      expectCondition(machine, "Updating", "False");
      expect(hasNode(machine)).toBe(true);
    }
  }

  // The worker whose Node is gone: still Running, with the Node that it had, older than the threshold of a Machine.
  function goneHas() {
    machinesHave();
    expectCondition(gone, "NodeHealthy", "False", "NodeDeleted");
    expectCondition(gone, "NodeReady", "False", "NodeDeleted");
    expectCondition(gone, "Ready", "False");
    expectCondition(gone, "Available", "False", "NotReady");
    expect(path(gone, "status", "phase")).toBe("Running");
    expect(hasNode(gone)).toBe(true);
    expect(CAPTURE - created(gone)).toBeGreaterThan(MACHINE);
  }

  // The worker whose drain is in progress, the one that the scale down takes.
  function drainingHas() {
    machinesHave();
    expect(Object.keys(draining.metadata.annotations ?? {})).toEqual(["cluster.x-k8s.io/delete-machine"]);
    expectCondition(draining, "Deleting", "True", "DrainingNode");
    expectCondition(draining, "Ready", "False");
    expect(instantOf(path(draining, "status", "deletion", "nodeDrainStartTime"))).toBe(deleted(draining));
    expect(String(conditionOf(draining, "Deleting")?.message).split("\n")).toHaveLength(3);
    expect(CAPTURE - deleted(draining)).toBeLessThan(DELETION);
  }

  function ownersHave() {
    goneHas();
    drainingHas();
    notUpToDateHave();
    for (const owner of [machineSet, deployment]) {
      expect(path(owner, "spec", "replicas")).toBe(2);
      expect(path(owner, "status", "replicas")).toBe(3);
      expect(path(owner, "status", "availableReplicas")).toBe(1);
      expectCondition(owner, "ScalingDown", "True");
      expectCondition(owner, "ScalingUp", "False");
      expectCondition(owner, "MachinesReady", "False");
      expectCondition(owner, "MachinesUpToDate", "False");
      expectCondition(owner, "Remediating", "False");
    }
    expectCondition(deployment, "Available", "False", "NotAvailable");
    expectCondition(deployment, "RollingOut", "True");
  }

  function controlPlaneHas() {
    notUpToDateHave();
    expect(path(controlPlane, "spec", "replicas")).toBe(3);
    expect(path(controlPlane, "status", "replicas")).toBe(2);
    expect(path(controlPlane, "status", "upToDateReplicas")).toBe(0);
    expectCondition(controlPlane, "Available", "True");
    expectCondition(controlPlane, "MachinesReady", "True");
    expectCondition(controlPlane, "MachinesUpToDate", "False");
    expectCondition(controlPlane, "RollingOut", "True");
    expectCondition(controlPlane, "ScalingUp", "True");
    expectCondition(controlPlane, "ScalingDown", "False");
  }

  function clusterHas() {
    ownersHave();
    controlPlaneHas();
    expectCondition(cluster, "Available", "False", "NotAvailable");
    expectCondition(cluster, "ControlPlaneAvailable", "True");
    expectCondition(cluster, "WorkersAvailable", "False");
    expectCondition(cluster, "ControlPlaneMachinesReady", "True");
    expectCondition(cluster, "WorkerMachinesReady", "False");
    for (const type of ["RollingOut", "ScalingUp", "ScalingDown"]) expectCondition(cluster, type, "True");
    expectCondition(cluster, "Remediating", "False");
  }

  it("the Machines whose certificates are inside the threshold or expired, and the one whose kubelet is older: Healthy and Idle, UpToDate no issue of their health but the note of P4", () => {
    notUpToDateHave();
    for (const machine of [...controlPlaneMachines, outdated]) {
      for (const now of [CAPTURE, PAST]) {
        expect(read(set.statusOf(machine, now)), name(machine)).toEqual({
          health: "Healthy",
          issues: [],
          tone: "health",
          activities: ["Idle"],
          marks: [],
          // A Machine writes no RollingOut: what is pending on it is the note of P4, whoever rolls it out.
          notes: ["machines-differ-from-spec"],
        });
      }
    }
  });

  it("the Machine whose Node is gone, older than its threshold: Unhealthy from its Node, Idle, never Provisioning again", () => {
    goneHas();
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(gone, now))).toEqual({
        health: "Unhealthy",
        issues: ["Available", "NodeHealthy", "NodeReady"],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    }
  });

  // On the cluster of the definitions the apply creates its Cluster too, whose first 30 minutes, the floor of the
  // threshold, hold its Provisioning for the window of a session; this case holds the Cluster past them, so that the
  // 600 s of the Machine alone decide.
  it("the same Machine created a minute before, in a Cluster past its first 30 minutes: Provisioning too, within its own 600 s (D3)", () => {
    goneHas();
    const applied = set.with(gone, {
      ...gone,
      metadata: { ...gone.metadata, creationTimestamp: CAPTURE_TIME },
    });
    const machine = applied.named("Machine", gone.metadata.name) as KubeObject;

    expect(read(applied.statusOf(machine, CAPTURE + 60 * SECOND))).toEqual({
      health: "Unhealthy",
      issues: ["Available", "NodeHealthy", "NodeReady"],
      tone: `progress by Provisioning until ${offset(CAPTURE + MACHINE)}`,
      activities: [`Provisioning Progressing since ${offset(CAPTURE)}`],
      marks: [],
      notes: [],
    });
  });

  for (const [label, now, tone] of [
    ["at the capture", CAPTURE, "terminated"],
    ["past 15 minutes of its deletion", PAST, "warning"],
  ] as const) {
    it(`the Machine whose drain is in progress, ${label}: no health, Deleting alone, at the stage DrainingNode, in the tone ${tone}`, () => {
      drainingHas();
      const status = set.statusOf(draining, now);

      expect(read(status)).toEqual({
        health: "none: deleting",
        issues: [],
        tone: "health",
        activities: [`Deleting Progressing since ${offset(deleted(draining))}`],
        marks: [],
        notes: [],
      });
      expect(activitiesOf(status)[0]).toMatchObject({ tone, condition: { type: "Deleting", reason: "DrainingNode" } });
    });
  }

  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past the thresholds", PAST],
  ] as const) {
    it(`its KubeadmControlPlane, ${label}: Healthy, in the tone of its health, Rolling out and Scaling up from its conditions, ${now === CAPTURE ? "Rolling out in the tone of progress, Scaling up, from its first status, past its threshold" : "each in the tone of a warning"}`, () => {
      controlPlaneHas();
      const status = set.statusOf(controlPlane, now);

      expect(read(status)).toEqual({
        health: "Healthy",
        issues: [],
        // A Healthy object keeps the tone of its health, whatever it does (D2).
        tone: "health",
        activities: [
          `Rolling out Progressing since ${offset(transition(controlPlane, "RollingOut"))}`,
          `Scaling up Progressing since ${offset(transition(controlPlane, "ScalingUp"))}`,
        ],
        marks: [],
        notes: [],
      });
      // Its Scaling up started with its first status, more than 600 s before the capture, in a Cluster that the
      // fixtures of the unit cases hold past its first 30 minutes: a warning at the capture already.
      expect(activitiesOf(status).map((activity) => activity.tone)).toEqual(
        now === CAPTURE ? ["progress", "warning"] : ["warning", "warning"],
      );
    });

    it(`its MachineSet, ${label}: Unhealthy, one Machine available of the two asked, Scaling down in the tone of ${now === CAPTURE ? "progress" : "a warning"}`, () => {
      ownersHave();
      expect(read(set.statusOf(machineSet, now))).toEqual({
        health: "Unhealthy",
        issues: ["MachinesReady"],
        tone:
          now === CAPTURE
            ? `progress by Scaling down until ${offset(transition(machineSet, "ScalingDown") + DELETION)}`
            : "warning by Scaling down",
        activities: [`Scaling down Progressing since ${offset(transition(machineSet, "ScalingDown"))}`],
        marks: [],
        // A MachineSet writes no RollingOut: the older kubelet of its Machine is the note of P4.
        notes: ["machines-differ-from-spec"],
      });
    });

    it(`its MachineDeployment, ${label}: Unhealthy from Available, Rolling out through the older kubelet and Scaling down, in the tone of ${now === CAPTURE ? "progress" : "a warning"} of the scale down, the last to pass its threshold`, () => {
      ownersHave();
      expect(read(set.statusOf(deployment, now))).toEqual({
        health: "Unhealthy",
        issues: ["MachinesReady"],
        tone:
          now === CAPTURE
            ? `progress by Scaling down until ${offset(transition(deployment, "ScalingDown") + DELETION)}`
            : "warning by Scaling down",
        activities: [
          `Rolling out Progressing since ${offset(transition(deployment, "RollingOut"))}`,
          `Scaling down Progressing since ${offset(transition(deployment, "ScalingDown"))}`,
        ],
        marks: [],
        notes: [],
      });
    });

    it(`its Cluster, ${label}: Unhealthy from its workers, Rolling out, Scaling up and Scaling down, in the tone of ${now === CAPTURE ? "progress" : "a warning"}`, () => {
      clusterHas();
      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Unhealthy",
        issues: ["WorkerMachinesReady"],
        tone:
          now === CAPTURE
            ? `progress by Scaling down until ${offset(transition(cluster, "ScalingDown") + DELETION)}`
            : "warning by Scaling down",
        activities: [
          `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
          `Scaling up Progressing since ${offset(transition(cluster, "ScalingUp"))}`,
          `Scaling down Progressing since ${offset(transition(cluster, "ScalingDown"))}`,
        ],
        marks: [],
        notes: [],
      });
    });
  }
});

describe("A control plane of three Machines that defers a remediation within its retry period, written by hand (SPEC-0011, P16)", () => {
  const set = fixture("control-plane-remediating");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const healthCheck = only(set, "MachineHealthCheck");
  const members = set.controlledBy(controlPlane, "Machine");
  const replacement = members.find(
    (member) => member.metadata.annotations?.["controlplane.cluster.x-k8s.io/remediation-for"],
  );
  const older = members.filter((member) => member !== replacement);
  const after = () => Date.parse(path(controlPlane, "spec", "rollout", "after") as string);
  // The threshold that the model gives a remediation from its start, 600 seconds.
  const REMEDIATION = 600 * SECOND;
  const deferred = () => transition(replacement as KubeObject, "OwnerRemediated");
  const remediating = () => `Remediating Progressing since ${offset(deferred())}`;
  const provisioning = () => `Provisioning Progressing since ${offset(created(replacement as KubeObject))}`;
  const tone = (now: number) =>
    now === CAPTURE ? `progress by Remediating until ${offset(deferred() + REMEDIATION)}` : "warning by Remediating";

  // Three members of an initialized control plane: the two created before its rollout after, not up to date and
  // healthy, and the replacement of a remediated Machine, created after it, with its etcd member and its API server Pod
  // down, marked by the health check, whose remediation the control plane defers within its retry period.
  function membersHave() {
    expectReachable(cluster);
    expect(members).toHaveLength(3);
    expect(replacement).toBeDefined();
    expect(path(controlPlane, "spec", "remediation", "retryPeriodSeconds")).toBe(600);
    expect(CAPTURE - after()).toBe(600_000);
    for (const member of older) {
      expect(created(member)).toBeLessThan(after());
      expectCondition(member, "UpToDate", "False", "NotUpToDate");
      expectCondition(member, "Ready", "True");
    }
    const machine = replacement as KubeObject;
    const remediation = JSON.parse(
      machine.metadata.annotations?.["controlplane.cluster.x-k8s.io/remediation-for"] as string,
    ) as { machine: string; timestamp: string; retryCount: number };

    expect(created(machine)).toBeGreaterThan(after());
    expect(members.map(name)).not.toContain(remediation.machine);
    expect(CAPTURE - Date.parse(remediation.timestamp)).toBeLessThan(600_000);
    expect(remediation.retryCount).toBe(0);
    expectCondition(machine, "EtcdMemberHealthy", "False", "NotHealthy");
    expectCondition(machine, "APIServerPodHealthy", "False", "Failed");
    expectCondition(machine, "HealthCheckSucceeded", "False", "UnhealthyMachine");
    expectCondition(machine, "OwnerRemediated", "False", "RemediationDeferred");
    // The words of the retry period (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/remediation.go:484-554).
    expect(conditionOf(machine, "OwnerRemediated")?.message).toBe(
      "KubeadmControlPlane can't remediate this machine because the operation already failed in the latest 10m0s (RetryPeriodSeconds)",
    );
    expect(path(controlPlane, "status", "lastRemediation")).toEqual({
      machine: remediation.machine,
      retryCount: 0,
      time: remediation.timestamp,
    });
  }

  function controlPlaneHas() {
    membersHave();
    for (const type of ["EtcdClusterHealthy", "ControlPlaneComponentsHealthy"]) {
      expectCondition(controlPlane, type, "False", "NotHealthy");
    }
    expectCondition(controlPlane, "Available", "True");
    // Its two lines in their order: etcd, then the components.
    expect(conditionOf(controlPlane, "Available")?.message?.split("\n")).toEqual([
      "* 2 of 3 etcd members are healthy, at least 2 healthy member required for etcd quorum",
      "* 2 of 3 Machines have healthy control plane components, at least 1 required",
    ]);
    for (const type of ["RollingOut", "Remediating"]) expectCondition(controlPlane, type, "True");
  }

  // A condition keeps its time while its status holds (util/conditions/setter.go:99-110). The replacement is not
  // available from its first status; its `Ready`, `False` then too, is `Unknown` once its infrastructure is ready and
  // until its Node registers, when no condition of the summary is an issue, `Deleting` and `Updating` being none while
  // they are `False`, and those of the Node and of the components are `Unknown`
  // (core/reconcilers/machine/machine_controller_status.go:400-407, 750-819;
  // controlplane/kubeadm/pkg/workload_cluster_conditions.go:96-112, 583-611), so it is `False` again from the second
  // of the Node, that of its phase Running, as on the control plane Machine of the captured set `machine-pools`.
  it("the times of the replacement: not ready again from the second of its Node, and its owners not before it", () => {
    membersHave();
    const machine = replacement as KubeObject;
    const registered = instantOf(path(machine, "status", "lastUpdated"));

    expect(transition(machine, "InfrastructureReady")).toBeLessThan(registered);
    expect(transition(machine, "Available")).toBeLessThan(transition(machine, "InfrastructureReady"));
    expect(offset(transition(machine, "Ready"))).toBe(offset(registered));
    expect(transition(controlPlane, "MachinesReady")).toBeGreaterThanOrEqual(registered);
    expect(transition(cluster, "ControlPlaneMachinesReady")).toBeGreaterThanOrEqual(registered);
    // The reconcile that first counts three Machines writes the `UpToDate` of the third before its own `ScalingUp`.
    expect(transition(controlPlane, "ScalingUp")).toBeGreaterThanOrEqual(transition(machine, "UpToDate"));
    expect(transition(cluster, "ScalingUp")).toBeGreaterThanOrEqual(transition(controlPlane, "ScalingUp"));
    expectFromTheFirstStatus(cluster, ["ScalingDown"]);
  });

  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past the thresholds", PAST],
  ] as const) {
    it(`the replacement, ${label}: Unhealthy, Remediating Progressing while the control plane defers it`, () => {
      membersHave();
      expect(read(set.statusOf(replacement as KubeObject, now))).toEqual({
        health: "Unhealthy",
        issues: ["Available", "EtcdMemberHealthy", "APIServerPodHealthy", "HealthCheckSucceeded", "OwnerRemediated"],
        tone: tone(now),
        // Provisioning while the replacement, not available, is within its threshold from its creation (D3).
        activities: now === CAPTURE ? [provisioning(), remediating()] : [remediating()],
        marks: [],
        notes: [],
      });
    });

    it(`the two older members, ${label}: Healthy and Idle, not up to date`, () => {
      membersHave();
      for (const member of older) {
        expect(read(set.statusOf(member, now)), name(member)).toEqual({
          health: "Healthy",
          issues: [],
          tone: "health",
          activities: ["Idle"],
          marks: [],
          notes: ["machines-differ-from-spec"],
        });
      }
    });

    it(`its KubeadmControlPlane, ${label}: Degraded, Available with a part down, Rolling out and Remediating`, () => {
      controlPlaneHas();
      expect(read(set.statusOf(controlPlane, now))).toEqual({
        health: "Degraded",
        issues: ["EtcdClusterHealthy", "ControlPlaneComponentsHealthy", "MachinesReady"],
        tone: tone(now),
        activities: [
          ...(now === CAPTURE ? [provisioning()] : []),
          `Rolling out Progressing since ${offset(transition(controlPlane, "RollingOut"))}`,
          remediating(),
        ],
        marks: [],
        notes: [],
      });
    });

    it(`its Cluster, ${label}: Degraded through its control plane`, () => {
      controlPlaneHas();
      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Degraded",
        issues: ["ControlPlaneMachinesReady"],
        tone: tone(now),
        activities: [
          ...(now === CAPTURE ? [provisioning()] : []),
          `Rolling out Progressing since ${offset(transition(cluster, "RollingOut"))}`,
          remediating(),
        ],
        marks: [],
        notes: [],
      });
    });

    it(`its MachineHealthCheck, ${label}: Degraded, one of its three targets not healthy, Idle`, () => {
      membersHave();
      expect(path(healthCheck, "status", "expectedMachines")).toBe(3);
      expect(path(healthCheck, "status", "currentHealthy")).toBe(2);
      expect(read(set.statusOf(healthCheck, now))).toEqual({
        health: "Degraded",
        issues: [`machine ${(replacement as KubeObject).metadata.name}`],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    });
  }

  // The conditions that the controllers read from an object of the workload cluster, a Node or a static Pod.
  const WORKLOAD = [
    "NodeHealthy",
    "NodeReady",
    "NodeKubeadmLabelsAndTaintsSet",
    "APIServerPodHealthy",
    "ControllerManagerPodHealthy",
    "SchedulerPodHealthy",
    "EtcdPodHealthy",
  ];
  const conditionsIn = (object: KubeObject, ...at: string[]) => {
    const found = path(object, "status", ...at, "conditions");

    return Array.isArray(found) ? (found as Condition[]) : [];
  };
  const bothVersions = (object: KubeObject) => [
    ...conditionsIn(object),
    ...conditionsIn(object, "deprecated", "v1beta1"),
  ];

  // Etcd raises a `NOSPACE` alarm for the whole cluster, which then takes reads and deletes alone: from the alarm the
  // workload cluster takes no write, so every condition that the controllers read from it turned before the alarm, on
  // every member and in both versions, and the control plane reports the alarm in the same second as the Machine.
  it("the alarm of the etcd member of the replacement: after the last write of the workload cluster that the set shows", () => {
    membersHave();
    const machine = replacement as KubeObject;
    const alarm = transition(machine, "EtcdMemberHealthy");
    const sameSecond = (object: KubeObject, type: string) =>
      bothVersions(object)
        .filter((condition) => condition.type === type)
        .map((condition) => instantOf(condition.lastTransitionTime) - alarm);

    for (const type of WORKLOAD) expect(conditionOf(machine, type), `${name(machine)}: ${type}`).toBeDefined();
    expect(
      members.flatMap((member) =>
        bothVersions(member)
          .filter((condition) => WORKLOAD.includes(condition.type))
          .filter((condition) => instantOf(condition.lastTransitionTime) >= alarm)
          .map(
            (condition) => `${name(member)}: ${condition.type} at ${offset(instantOf(condition.lastTransitionTime))}`,
          ),
      ),
      `no write of the workload cluster from the alarm, at ${offset(alarm)}`,
    ).toEqual([]);
    expect(sameSecond(machine, "EtcdMemberHealthy")).toEqual([0, 0]);
    expect(sameSecond(controlPlane, "EtcdClusterHealthy")).toEqual([0, 0]);
  });
});

describe("A control plane of one Machine that a health check marked, written by hand (SPEC-0011, P16)", () => {
  const set = fixture("control-plane-single");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const healthCheck = only(set, "MachineHealthCheck");
  const [machine] = set.controlledBy(controlPlane, "Machine");

  // The one Machine of an initialized control plane, marked by the health check for a condition of its Node that is
  // none of the components, which the control plane cannot remediate: the six conditions that it writes on its member
  // `True`, its components and etcd healthy.
  function machineHas() {
    expectReachable(cluster);
    expect(set.controlledBy(controlPlane, "Machine").map(name)).toEqual([name(machine)]);
    expect(set.ofKind("MachineDeployment")).toEqual([]);
    expect(path(controlPlane, "status", "initialization", "controlPlaneInitialized")).toBe(true);
    for (const type of [
      "APIServerPodHealthy",
      "ControllerManagerPodHealthy",
      "SchedulerPodHealthy",
      "EtcdPodHealthy",
      "EtcdMemberHealthy",
      "NodeKubeadmLabelsAndTaintsSet",
    ]) {
      expectCondition(machine, type, "True");
    }
    expectCondition(machine, "NodeHealthy", "True");
    expectCondition(machine, "HealthCheckSucceeded", "False", "UnhealthyNode");
    expectCondition(machine, "OwnerRemediated", "False", "CannotBeRemediated");
    // The words of one replica or fewer (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/remediation.go:226-243).
    expect(conditionOf(machine, "OwnerRemediated")?.message).toBe(
      "KubeadmControlPlane can't remediate if current replicas are less or equal to 1",
    );
    expectCondition(machine, "Ready", "False", "NotReady");
    expectCondition(machine, "Available", "False", "NotReady");
    expect(CAPTURE - created(machine)).toBeGreaterThan(MACHINE);
  }

  function controlPlaneHas() {
    machineHas();
    expect(path(controlPlane, "spec", "replicas")).toBe(1);
    expect(path(controlPlane, "status", "replicas")).toBe(1);
    expect(path(controlPlane, "status", "readyReplicas")).toBe(0);
    expect(path(controlPlane, "status", "lastRemediation")).toBeUndefined();
    for (const type of ["Available", "EtcdClusterHealthy", "ControlPlaneComponentsHealthy"]) {
      expectCondition(controlPlane, type, "True");
    }
    expectCondition(controlPlane, "MachinesReady", "False", "NotReady");
    expectCondition(controlPlane, "Remediating", "True", "Remediating");
    for (const type of ["RollingOut", "ScalingUp", "ScalingDown"]) expectCondition(controlPlane, type, "False");
  }

  function clusterHas() {
    controlPlaneHas();
    expectCondition(cluster, "Available", "True");
    expectCondition(cluster, "ControlPlaneAvailable", "True");
    expectFromTheFirstStatus(cluster, ["RollingOut", "ScalingDown"]);
    expectCondition(cluster, "ControlPlaneMachinesReady", "False", "NotReady");
    expectCondition(cluster, "Remediating", "True", "Remediating");
  }

  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past the thresholds", PAST],
  ] as const) {
    it(`the Machine, ${label}: Unhealthy from its health check and its remediation, Remediating Blocked by CannotBeRemediated, older than its threshold`, () => {
      machineHas();
      expect(read(set.statusOf(machine, now))).toEqual({
        health: "Unhealthy",
        issues: ["Available", "HealthCheckSucceeded", "OwnerRemediated"],
        tone: "health",
        activities: [`Remediating Blocked since ${offset(transition(machine, "OwnerRemediated"))}`],
        marks: [],
        notes: [],
      });
    });

    it(`its KubeadmControlPlane, ${label}: Degraded from MachinesReady alone, Available, its components and etcd healthy, Remediating Blocked through its Machine`, () => {
      controlPlaneHas();
      expect(read(set.statusOf(controlPlane, now))).toEqual({
        health: "Degraded",
        issues: ["MachinesReady"],
        tone: "health",
        activities: [`Remediating Blocked since ${offset(transition(machine, "OwnerRemediated"))}`],
        marks: [],
        notes: [],
      });
    });

    it(`its Cluster, ${label}: Degraded from ControlPlaneMachinesReady alone, with no workers, Remediating Blocked through its control plane`, () => {
      clusterHas();
      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Degraded",
        issues: ["ControlPlaneMachinesReady"],
        tone: "health",
        activities: [`Remediating Blocked since ${offset(transition(machine, "OwnerRemediated"))}`],
        marks: [],
        notes: [],
      });
    });

    it(`its MachineHealthCheck, ${label}: Degraded, its one target not healthy, Idle`, () => {
      machineHas();
      expect(path(healthCheck, "status", "expectedMachines")).toBe(1);
      expect(path(healthCheck, "status", "currentHealthy")).toBe(0);
      expect(read(set.statusOf(healthCheck, now))).toEqual({
        health: "Degraded",
        issues: [`machine ${machine.metadata.name}`],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    });
  }
});

describe("A control plane that names an external etcd, written by hand (SPEC-0011, P16)", () => {
  const set = fixture("control-plane-external-etcd");
  const cluster = only(set, "Cluster");
  const controlPlane = only(set, "KubeadmControlPlane", CONTROL_PLANE);
  const [machine] = set.controlledBy(controlPlane, "Machine");
  const gates = () =>
    ((path(machine, "spec", "readinessGates") as { conditionType: string }[]) ?? []).map((gate) => gate.conditionType);

  // A control plane that does not manage etcd: its kubeadm configuration names an external etcd, its Machine carries
  // the four gates of the components and no gate of etcd, with no condition of etcd, and its `EtcdClusterHealthy` is
  // the `Unknown` from before its initialization.
  function controlPlaneHas() {
    expectReachable(cluster);
    expect(
      path(controlPlane, "spec", "kubeadmConfigSpec", "clusterConfiguration", "etcd", "external", "endpoints"),
    ).toHaveLength(3);
    expect(path(controlPlane, "status", "initialization", "controlPlaneInitialized")).toBe(true);
    expect(gates()).toEqual([
      "NodeKubeadmLabelsAndTaintsSet",
      "APIServerPodHealthy",
      "ControllerManagerPodHealthy",
      "SchedulerPodHealthy",
    ]);
    for (const type of gates()) expectCondition(machine, type, "True");
    for (const type of ["EtcdPodHealthy", "EtcdMemberHealthy"]) expectNoCondition(machine, type);
    expectCondition(controlPlane, "EtcdClusterHealthy", "Unknown", "InspectionFailed");
    // The words of the wait for the initialization
    // (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:1020-1034).
    expect(conditionOf(controlPlane, "EtcdClusterHealthy")?.message).toBe(
      "Waiting for Cluster control plane to be initialized",
    );
    expectCondition(controlPlane, "ControlPlaneComponentsHealthy", "True");
    expectCondition(controlPlane, "Available", "True");
    expect(conditionOf(controlPlane, "Available")?.message).toBe("");
    expectNoActivityCondition(controlPlane);
  }

  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past the thresholds", PAST],
  ] as const) {
    it(`the KubeadmControlPlane, ${label}: Healthy and Idle, its EtcdClusterHealthy Unknown changing nothing`, () => {
      controlPlaneHas();
      expect(read(set.statusOf(controlPlane, now))).toEqual({
        health: "Healthy",
        issues: [],
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    });

    it(`its Machine and its Cluster, ${label}: Healthy and Idle`, () => {
      controlPlaneHas();
      expectFromTheFirstStatus(cluster, ["RollingOut", "ScalingDown"]);
      for (const object of [machine, cluster]) {
        expect(read(set.statusOf(object, now)), name(object)).toEqual({
          health: "Healthy",
          issues: [],
          tone: "health",
          activities: ["Idle"],
          marks: [],
          notes: [],
        });
      }
    });
  }
});

describe("A remediation in progress", () => {
  const set = fixture("remediation");
  const cluster = only(set, "Cluster");
  const deployment = only(set, "MachineDeployment");
  const machineSet = only(set, "MachineSet");
  const workers = set.machinesOf(deployment) ?? [];
  const waiting = workers.find((each) => each.metadata.deletionTimestamp === undefined) as KubeObject;
  const remediated = workers.find((each) => each.metadata.deletionTimestamp !== undefined) as KubeObject;
  const healthCheck = set
    .ofKind("MachineHealthCheck")
    .find((check) => workers.every((worker) => set.machinesOf(check)?.includes(worker))) as KubeObject;

  function machineHas() {
    expectReachable(cluster);
    expect(workers.map(name)).toHaveLength(2);
    expectCondition(waiting, "HealthCheckSucceeded", "False");
    expectCondition(waiting, "OwnerRemediated", "False", "RemediationDeferred");
    expectMachineStarting(waiting, true);
  }

  function ownersHave() {
    machineHas();
    expectCondition(remediated, "OwnerRemediated", "False", "MachineDeleting");
    expectCondition(remediated, "Deleting", "True", "WaitingForPreDrainHook");
    expect(CAPTURE - deleted(remediated)).toBeLessThan(DELETION);
    for (const owner of [machineSet, deployment]) {
      expectCondition(owner, "Remediating", "True");
      expectCondition(owner, "MachinesReady", "False");
    }
  }

  // Its MachineHealthCheck of the workers: neither of its two targets healthy, each failing its check (P11).
  function healthCheckHas() {
    ownersHave();
    expect(healthCheck, "the MachineHealthCheck of the workers").toBeDefined();
    expectCondition(healthCheck, "RemediationAllowed", "True");
    expect(path(healthCheck, "status", "currentHealthy")).toBe(0);
    expect(path(healthCheck, "status", "expectedMachines")).toBe(2);
    for (const worker of workers) expectCondition(worker, "HealthCheckSucceeded", "False");
  }

  // The Cluster takes for its tone the activities of its MachineDeployment (D2), its Replacing among them, which is
  // not an activity of a Cluster (H2).
  function clusterHas() {
    ownersHave();
    expectCondition(cluster, "Available", "False");
    expectCondition(cluster, "WorkersAvailable", "False");
    expectCondition(cluster, "WorkerMachinesReady", "False");
    expectCondition(cluster, "Remediating", "True");
    for (const type of ["RollingOut", "ScalingUp", "ScalingDown"]) expectCondition(cluster, type, "False");
  }

  it("the Machine whose remediation waits, at the capture: Unhealthy, Remediating, and Provisioning while younger than its threshold (D3)", () => {
    machineHas();
    expect(read(set.statusOf(waiting, CAPTURE))).toEqual({
      health: "Unhealthy",
      issues: ["Available", "HealthCheckSucceeded", "OwnerRemediated"],
      tone: `progress by Remediating until ${offset(transition(waiting, "OwnerRemediated") + MACHINE)}`,
      activities: [
        `Provisioning Progressing since ${offset(created(waiting))}`,
        `Remediating Progressing since ${offset(transition(waiting, "OwnerRemediated"))}`,
      ],
      marks: [],
      notes: [],
    });
  });

  it("the Machine whose remediation waits, past the threshold of its remediation: Remediating, in the tone of a warning", () => {
    machineHas();
    expect(read(set.statusOf(waiting, PAST))).toEqual({
      health: "Unhealthy",
      issues: ["Available", "HealthCheckSucceeded", "OwnerRemediated"],
      tone: "warning by Remediating",
      activities: [`Remediating Progressing since ${offset(transition(waiting, "OwnerRemediated"))}`],
      marks: [],
      notes: [],
    });
  });

  for (const [label, now] of [
    ["at the capture", CAPTURE],
    ["past the thresholds", PAST],
  ] as const) {
    it(`its MachineSet and MachineDeployment, ${label}: Unhealthy, Remediating and Replacing${now === CAPTURE ? ", and Provisioning through the waiting Machine" : ""}`, () => {
      ownersHave();
      for (const owner of [machineSet, deployment]) {
        const replacing = deleted(remediated);

        expect(read(set.statusOf(owner, now)), name(owner)).toEqual({
          health: "Unhealthy",
          issues: ["MachinesReady"],
          tone:
            now === CAPTURE ? `progress by Replacing until ${offset(replacing + DELETION)}` : "warning by Replacing",
          activities: [
            ...(now === CAPTURE ? [`Provisioning Progressing since ${offset(created(waiting))}`] : []),
            `Remediating Progressing since ${offset(transition(owner, "Remediating"))}`,
            `Replacing Progressing since ${offset(replacing)}`,
          ],
          marks: [],
          notes: [],
        });
      }
    });

    it(`the remediated Machine, ${label}: no health, Deleting alone, with the stage of its reason, in the tone ${now === CAPTURE ? "terminated" : "warning"}`, () => {
      ownersHave();
      const status = set.statusOf(remediated, now);

      expect(read(status)).toEqual({
        health: "none: deleting",
        issues: [],
        tone: "health",
        activities: [`Deleting Progressing since ${offset(deleted(remediated))}`],
        marks: [],
        notes: [],
      });
      expect(activitiesOf(status)[0]).toMatchObject({
        tone: now === CAPTURE ? "terminated" : "warning",
        condition: { type: "Deleting", reason: "WaitingForPreDrainHook" },
      });
    });

    it(`its MachineHealthCheck of the workers, ${label}: Degraded, its issues the two Machines that fail their check (P11), Idle`, () => {
      healthCheckHas();
      expect(read(set.statusOf(healthCheck, now))).toEqual({
        health: "Degraded",
        issues: workers.map((worker) => `machine ${worker.metadata.name}`).sort(),
        tone: "health",
        activities: ["Idle"],
        marks: [],
        notes: [],
      });
    });

    it(`its Cluster, ${label}: Unhealthy from WorkerMachinesReady, ${now === CAPTURE ? "Provisioning through its MachineDeployment and Remediating, in the tone of progress" : "Remediating, in the tone of a warning"} of the Replacing of its MachineDeployment (D2)`, () => {
      clusterHas();
      const replacing = deleted(remediated);

      expect(read(set.statusOf(cluster, now))).toEqual({
        health: "Unhealthy",
        issues: ["WorkerMachinesReady"],
        tone: now === CAPTURE ? `progress by Replacing until ${offset(replacing + DELETION)}` : "warning by Replacing",
        activities: [
          ...(now === CAPTURE ? [`Provisioning Progressing since ${offset(created(waiting))}`] : []),
          `Remediating Progressing since ${offset(transition(cluster, "Remediating"))}`,
        ],
        marks: [],
        notes: [],
      });
      expect(set.statusOf(cluster, now).tone.setBy?.heldBy, "the part that sets the tone").toMatchObject({
        kind: "MachineDeployment",
        name: deployment.metadata.name,
      });
    });
  }
});

describe("The claims and the addresses of an IPAM provider, written by hand (SPEC-0015, P15)", () => {
  const set = fixture("ip-addresses");
  const cluster = only(set, "Cluster");
  const claimNamed = (claim: string) => {
    const found = set.named("IPAddressClaim", claim);

    if (found === undefined) throw new Error(`No IPAddressClaim ${claim}`);
    return found;
  };
  // The tone of the one activity of a claim, with the instant at which it turns to that of a warning. The tone of the
  // mark of its health stays the one of the health (SPEC-0003, D2), which no wait moves for Unknown.
  const toneOf = (claim: KubeObject, now: number) => {
    const status = set.statusOf(claim, now);

    return activitiesOf(status).map(({ tone, threshold }) => [tone, threshold?.seconds]);
  };

  // The Cluster is older than the 30 minutes that would keep every wait of it in the tone of progress (SPEC-0003, D2).
  function clusterHas() {
    expectReachable(cluster);
    // On its file, since `fixture` moves back the creation of a younger one.
    const [written] = ofKind(readSet("ip-addresses"), "Cluster");

    expect(CAPTURE - created(written)).toBeGreaterThan(CLUSTER);
    expectFromTheFirstStatus(cluster, ["RollingOut", "ScalingDown"]);
  }

  it("the Cluster, its control plane and its Machine: Healthy and Idle", () => {
    clusterHas();
    expectAtRest(set, [cluster, ...withParts(set, only(set, "KubeadmControlPlane", CONTROL_PLANE))]);
  });

  // What tells the two apart is the handler that each names, and no rule of SPEC-0003 reads an ExtensionConfig.
  it("the two classes, whose upgrade plan comes from an extension that is there or not: Healthy and Idle", () => {
    const classes = set.ofKind("ClusterClass");

    expect(
      classes.map((each) => [
        each.metadata.name,
        path(each, "spec", "upgrade", "external", "generateUpgradePlanExtension"),
      ]),
    ).toEqual([
      ["freelens-capi-plan-discovered", "plan.discovered"],
      ["freelens-capi-plan-gone", "gone.discovered"],
    ]);
    expect(path(cluster, "spec", "topology")).toBeUndefined();
    for (const each of classes) expectClassAtRest(set, each);
  });

  it("the claims with an address, two with a Ready and one with none: Healthy and Idle", () => {
    const [machine] = set.ofKind("Machine");
    const ready = { fulfilled: "True", "fulfilled-v6": "True", "no-condition": undefined };

    for (const [claim, status] of Object.entries(ready)) {
      expect(path(claimNamed(claim), "status", "addressRef", "name")).toBe(claim);
      expect(conditionOf(claimNamed(claim), "Ready")?.status, claim).toBe(status);
    }
    // The first two are of the infrastructure machine of the one Machine.
    for (const claim of ["fulfilled", "fulfilled-v6"]) {
      expect(claimNamed(claim).metadata.ownerReferences).toEqual([
        {
          apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
          blockOwnerDeletion: true,
          controller: true,
          kind: "DevMachine",
          name: path(machine, "spec", "infrastructureRef", "name"),
        },
      ]);
    }
    expectAtRest(set, Object.keys(ready).map(claimNamed), ["input-not-given: provider"]);
  });

  // The state that each waiting claim has in the set, then its result at the capture and past the thresholds.
  it.each<[string, string, (claim: KubeObject) => void]>([
    ["waiting", "-300s", (claim) => expect(claim.status).toBeUndefined()],
    [
      "pool-not-ready",
      "-360s",
      (claim) => {
        expect(claim.status).toBeUndefined();
        expectCondition(set.named("AddressPool", "not-ready") as KubeObject, "Ready", "False");
        expect(path(claim, "spec", "poolRef", "name")).toBe("not-ready");
      },
    ],
    [
      "deprecated-ready",
      "-420s",
      (claim) => {
        expect(Object.keys(claim.status ?? {})).toEqual(["deprecated"]);
        expect(deprecatedOf(claim, "Ready")).toMatchObject({ status: "False", severity: "Info" });
      },
    ],
    [
      "cluster-gone",
      "-480s",
      (claim) => {
        expect(path(claim, "spec", "clusterName")).toBe("freelens-capi-gone");
        expect(set.clusterOf(claim)).toBeUndefined();
      },
    ],
    [
      "by-label",
      "-540s",
      (claim) => {
        expect(path(claim, "spec", "clusterName")).toBeUndefined();
        expect(set.clusterOf(claim)).toBe(cluster);
      },
    ],
    [
      "no-cluster",
      "-1500s",
      (claim) => {
        expect(path(claim, "spec", "clusterName")).toBeUndefined();
        expect(claim.metadata.labels).toBeUndefined();
        expect(claim.metadata.ownerReferences).toBeUndefined();
      },
    ],
    [
      "no-pool",
      "-240s",
      (claim) => expect(set.named("AddressPool", `${path(claim, "spec", "poolRef", "name")}`)).toBeUndefined(),
    ],
    ["no-kind", "-180s", (claim) => expect(path(claim, "spec", "poolRef", "kind")).toBe("RetiredPool")],
  ])(
    "the claim %s, with no address: Unknown, and Provisioning from its creation, a warning after 10 minutes",
    (claimed, since, has) => {
      const claim = claimNamed(claimed);

      clusterHas();
      has(claim);
      expect(offset(created(claim))).toBe(since);
      for (const now of [CAPTURE, PAST]) {
        expect(read(set.statusOf(claim, now)), offset(now)).toEqual({
          health: "Unknown",
          issues: [],
          tone: "health",
          activities: [`Provisioning Progressing since ${since}`],
          marks: [],
          // The Cluster that a claim names and that is not there is an input that the view could not give.
          notes: [...(claimed === "cluster-gone" ? ["input-not-given: cluster"] : []), "input-not-given: provider"],
        });
        expect(toneOf(claim, now), offset(now)).toEqual([
          [now - created(claim) > MACHINE ? "warning" : "progress", MACHINE / SECOND],
        ]);
      }
      // At the capture one of them alone has waited for more than its 10 minutes.
      expect(toneOf(claim, CAPTURE)[0][0]).toBe(claimed === "no-cluster" ? "warning" : "progress");
    },
  );

  it("the claim of an exhausted pool: Unhealthy for its Ready, and Provisioning Blocked", () => {
    const claim = claimNamed("exhausted");

    expectCondition(claim, "Ready", "False", "PoolExhausted");
    expect(conditionOf(claim, "Ready")?.message).toBe("No free address in AddressPool ready");
    for (const now of [CAPTURE, PAST]) {
      expect(read(set.statusOf(claim, now)), offset(now)).toEqual({
        health: "Unhealthy",
        issues: [],
        tone: "health",
        activities: ["Provisioning Blocked since -1200s"],
        marks: [],
        notes: ["input-not-given: provider"],
      });
      expect(toneOf(claim, now), offset(now)).toEqual([["warning", undefined]]);
    }
  });

  it("the claim in deletion: no health, and Deleting alone, with no wait", () => {
    const claim = claimNamed("deleting");

    expect(claim.status).toBeUndefined();
    expect(claim.metadata.finalizers).toBeUndefined();
    expect(offset(deleted(claim))).toBe("-120s");
    for (const [now, tone] of [
      [CAPTURE, "terminated"],
      [PAST, "warning"],
    ] as const) {
      expect(read(set.statusOf(claim, now)), offset(now)).toMatchObject({
        health: "none: deleting",
        activities: ["Deleting Progressing since -120s"],
      });
      expect(toneOf(claim, now), offset(now)).toEqual([[tone, DELETION / SECOND]]);
    }
  });

  it("the addresses, one of no claim and one that its claim does not name: no health and no activity", () => {
    const addresses = set.ofKind("IPAddress", IPAM);
    const claimOf = (address: KubeObject) => `${path(address, "spec", "claimRef", "name")}`;

    expect(addresses.map((address) => address.metadata.name)).toEqual([
      "fulfilled",
      "fulfilled-v6",
      "no-condition",
      "orphan",
      "other",
    ]);
    expect(set.named("IPAddressClaim", claimOf(set.named("IPAddress", "orphan") as KubeObject))).toBeUndefined();
    expect(claimOf(set.named("IPAddress", "other") as KubeObject)).toBe("fulfilled");
    for (const address of addresses) {
      expect(read(set.statusOf(address, CAPTURE)), name(address)).toMatchObject({
        health: "none: no status",
        activities: ["none"],
        marks: [],
      });
    }
  });
});

describe("The states of a health check and of a drain rule, written by hand (SPEC-0013, P14)", () => {
  const set = fixture("health-check-states");
  const NAMESPACE = "freelens-capi-health-check-states";
  const MACHINE_SET = `${NAMESPACE}-workers`;
  const HEALTH_OF = { health: "Healthy", issues: [], tone: "health", activities: ["Idle"], marks: [], notes: [] };
  const machine = (suffix: string) => `machine ${suffix === "alone" ? NAMESPACE : MACHINE_SET}-${suffix}`;

  // What a case asserts of the four outputs of P5: the counts as healthy, unhealthy and waiting; the instants of `next`
  // with their causes and the state of each unhealthy Machine, both by the suffix of the Machine.
  function outputsOf(found: HealthCheckStatus | undefined) {
    const suffix = (each: { name?: string }) => each.name?.split("-").at(-1);

    return {
      counts: [found?.counts.healthy, found?.counts.unhealthy, found?.counts.waiting],
      next: found?.next?.map(({ machine: each, at, cause }) =>
        [suffix(each), offset(at), ...(cause.form === "condition" ? [cause.type, cause.status] : ["no Node"])].join(
          " ",
        ),
      ),
      unhealthy: found?.unhealthy?.map(({ machine: each, verdict, remediation }) =>
        [
          suffix(each),
          verdict.reason,
          remediation.state,
          ...(remediation.state === "marked" ? [remediation.by, remediation.activity.name] : []),
        ].join(" "),
      ),
      held: found?.held,
    };
  }

  interface Row {
    // `RemediationAllowed`, `currentHealthy` of `expectedMachines` and `remediationsAllowed`, as the files hold them.
    readonly has: readonly [string | undefined, number, number, number | undefined];
    readonly reading: Partial<Reading>;
    readonly outputs: ReturnType<typeof outputsOf>;
  }

  const ROWS: Readonly<Record<string, Row>> = {
    "at-the-bound": {
      has: ["True", 1, 3, 0],
      reading: { health: "Degraded", issues: [machine("c7fpx")] },
      outputs: {
        counts: [1, 1, 1],
        next: ["g5rnd 180s NodeReady False"],
        unhealthy: ["c7fpx UnhealthyNode marked owner Remediating"],
        held: [],
      },
    },
    "above-the-limit": {
      has: ["False", 1, 4, 0],
      reading: { health: "Degraded", issues: [machine("l6tkd"), machine("m9xhs")] },
      outputs: {
        counts: [1, 2, 1],
        next: [],
        unhealthy: ["l6tkd NodeStartupTimeout not-marked", "m9xhs HasRemediateAnnotation not-marked"],
        held: [{ cause: "not-allowed", count: 3, expectedMachines: 4, side: "above" }],
      },
    },
    "below-the-range": {
      has: ["False", 1, 1, 0],
      reading: {},
      outputs: {
        counts: [1, 0, 0],
        next: [],
        unhealthy: [],
        held: [{ cause: "not-allowed", count: 0, expectedMachines: 1, side: "below" }],
      },
    },
    "range-reversed": {
      has: [undefined, 0, 1, undefined],
      reading: { health: "Unknown" },
      outputs: {
        counts: [0, 0, 1],
        next: [],
        unhealthy: [],
        held: [{ cause: "trigger-not-valid", because: "range-reversed" }],
      },
    },
    "no-owner": {
      has: ["True", 0, 1, 0],
      reading: { health: "Degraded", issues: [machine("alone")] },
      outputs: { counts: [0, 1, 0], next: [], unhealthy: ["alone NodeDeleted no-owner"], held: [] },
    },
    external: {
      has: ["True", 1, 3, 1],
      reading: { health: "Degraded", issues: [machine("c7fpx")] },
      outputs: {
        counts: [1, 1, 1],
        // Due: its startup timeout has passed, and the request of the first Machine ends each pass before it.
        next: ["q3cyr -2s no Node"],
        unhealthy: ["c7fpx UnhealthyNode marked external Remediating"],
        held: [{ cause: "not-asked", targets: 1 }],
      },
    },
    "own-pause": {
      has: ["True", 1, 1, 1],
      reading: { activities: ["Paused Progressing since -300s"], marks: ["Paused since -300s"] },
      outputs: { counts: [1, 0, 0], next: [], unhealthy: [], held: [{ cause: "paused", by: "check" }] },
    },
    "no-targets": {
      has: ["True", 0, 0, 0],
      reading: {},
      outputs: { counts: [0, 0, 0], next: [], unhealthy: [], held: [] },
    },
    "not-shown": {
      has: [undefined, 1, 1, undefined],
      reading: { health: "Unknown" },
      outputs: {
        counts: [1, 0, 0],
        next: [],
        unhealthy: [],
        held: [{ cause: "trigger-not-valid", because: "limit-not-valid" }],
      },
    },
  };

  it("have a row for each check of the set", () => {
    expect(
      set
        .ofKind("MachineHealthCheck")
        .map((check) => check.metadata.name)
        .sort(),
    ).toEqual(Object.keys(ROWS).sort());
  });

  for (const [check, { has, reading, outputs }] of Object.entries(ROWS)) {
    it(`${check}: its health and its mark, then its targets, what can be next, the remediations and what holds them back (P5, P11)`, () => {
      const object = set.named("MachineHealthCheck", check) as KubeObject;
      const allowed = conditionOf(object, "RemediationAllowed")?.status;
      const status = (field: string) => path(object, "status", field);

      expectReachable(only(set, "Cluster"));
      expect([allowed, status("currentHealthy"), status("expectedMachines"), status("remediationsAllowed")]).toEqual(
        has,
      );
      for (const now of [CAPTURE, PAST]) {
        const found = set.statusOf(object, now);

        expect(read(found)).toEqual({ ...HEALTH_OF, ...reading });
        expect(found.remediation?.allowed).toBe(allowed === undefined ? undefined : allowed === "True");
        expect(
          outputsOf(healthCheckOf(object as unknown as KubeObjectData, set.contextOf(object, now))),
          offset(now),
        ).toEqual(outputs);
      }
    });
  }

  it("keep a verdict that is true inside a timeout and while a Machine is deleted, and give none where no pass writes one (F5, F8)", () => {
    const verdicts = Object.fromEntries(
      set
        .ofKind("Machine")
        .map((each) => [
          each.metadata.name.split("-").at(-1),
          conditionOf(each, "HealthCheckSucceeded")?.status ?? "none",
        ]),
    );

    expect(verdicts).toEqual({
      alone: "False",
      w7nqd: "none",
      bk4zt: "True",
      c7fpx: "False",
      g5rnd: "True",
      h8wqj: "none",
      j2vmc: "True",
      l6tkd: "False",
      m9xhs: "False",
      n4bgw: "True",
      p7ldz: "True",
      q3cyr: "none",
      r5snk: "none",
    });
    expectCondition(set.named("Machine", `${MACHINE_SET}-g5rnd`) as KubeObject, "NodeReady", "False");
    expect(deleted(set.named("Machine", `${MACHINE_SET}-n4bgw`) as KubeObject)).toBeLessThan(CAPTURE);
  });

  // The readings of its Cluster, its control plane, its MachineSet and its Machines, at the capture and past every
  // threshold, where only a tone changes.
  interface Aging {
    readonly reading: Partial<Reading>;
    // The tone at the capture and past the thresholds, where it is not that of the health at both.
    readonly tones?: readonly [string, string];
  }

  const REMEDIATED_AT = (seconds: number) => ({
    activities: [`Remediating Progressing since ${seconds}s`],
    tones: [`progress by Remediating until ${seconds + 600}s`, "warning by Remediating"] as const,
  });
  const NEVER_HAD_A_NODE = ["Provisioning Progressing since -900s"];
  const PARTS: Readonly<Record<string, Aging>> = {
    [`Cluster ${NAMESPACE}`]: {
      reading: { health: "Degraded", issues: ["WorkerMachinesReady"], activities: REMEDIATED_AT(-420).activities },
      tones: REMEDIATED_AT(-420).tones,
    },
    [`KubeadmControlPlane ${NAMESPACE}-control-plane`]: { reading: {} },
    [`MachineSet ${MACHINE_SET}`]: {
      reading: {
        health: "Unhealthy",
        issues: ["MachinesReady"],
        activities: [
          "Provisioning Progressing since -900s",
          "Remediating Progressing since -2s",
          "Replacing Progressing since -60s",
        ],
      },
      tones: ["progress by Replacing until 840s", "warning by Replacing"],
    },
    [`Machine ${NAMESPACE}-alone`]: {
      reading: {
        health: "Unhealthy",
        issues: ["Available", "NodeHealthy", "NodeReady", "HealthCheckSucceeded", "OwnerRemediated"],
        activities: REMEDIATED_AT(-420).activities,
      },
      tones: REMEDIATED_AT(-420).tones,
    },
    [`Machine ${NAMESPACE}-control-plane-w7nqd`]: { reading: {} },
    [`Machine ${MACHINE_SET}-bk4zt`]: { reading: {} },
    [`Machine ${MACHINE_SET}-c7fpx`]: {
      reading: {
        health: "Unhealthy",
        issues: ["Available", "HealthCheckSucceeded", "OwnerRemediated", "ExternallyRemediated"],
        activities: REMEDIATED_AT(-2).activities,
      },
      tones: REMEDIATED_AT(-2).tones,
    },
    [`Machine ${MACHINE_SET}-g5rnd`]: {
      reading: { health: "Unhealthy", issues: ["Available", "NodeHealthy", "NodeReady"] },
    },
    [`Machine ${MACHINE_SET}-h8wqj`]: { reading: {} },
    [`Machine ${MACHINE_SET}-j2vmc`]: { reading: {} },
    [`Machine ${MACHINE_SET}-l6tkd`]: {
      reading: {
        health: "Unhealthy",
        issues: ["Available", "HealthCheckSucceeded"],
        activities: NEVER_HAD_A_NODE,
      },
      tones: ["warning by Provisioning", "warning by Provisioning"],
    },
    [`Machine ${MACHINE_SET}-m9xhs`]: {
      reading: { health: "Unhealthy", issues: ["Available", "HealthCheckSucceeded"] },
    },
    [`Machine ${MACHINE_SET}-n4bgw`]: {
      reading: { health: "none: deleting", activities: ["Deleting Progressing since -60s"] },
    },
    [`Machine ${MACHINE_SET}-p7ldz`]: { reading: {} },
    [`Machine ${MACHINE_SET}-q3cyr`]: {
      reading: { health: "Unknown", issues: ["Available"], activities: NEVER_HAD_A_NODE },
    },
    [`Machine ${MACHINE_SET}-r5snk`]: { reading: {} },
  };

  it("have a row for its Cluster, its control plane, its MachineSet and each of its Machines", () => {
    const parts = [
      ...set.ofKind("Cluster"),
      ...set.ofKind("KubeadmControlPlane", CONTROL_PLANE),
      ...set.ofKind("MachineSet"),
      ...set.ofKind("Machine"),
    ];

    expect(parts.map(name).sort()).toEqual(Object.keys(PARTS).sort());
  });

  for (const [part, { reading, tones }] of Object.entries(PARTS)) {
    it(`${part}: its health, its activities and its tone, at the capture and past the thresholds`, () => {
      const [kind, named] = part.split(" ");
      const object = set
        .ofKind(kind, kind === "KubeadmControlPlane" ? CONTROL_PLANE : CORE)
        .find((each) => each.metadata.name === named) as KubeObject;

      for (const [index, now] of [CAPTURE, PAST].entries()) {
        expect(read(set.statusOf(object, now)), offset(now)).toEqual({
          ...HEALTH_OF,
          ...reading,
          tone: tones?.[index] ?? "health",
        });
      }
    });
  }

  it("Deleting, the tone of the Machine that is deleted: terminated, then a warning past its 15 minutes", () => {
    const deleting = set.named("Machine", `${MACHINE_SET}-n4bgw`) as KubeObject;
    const toneAt = (now: number) => activitiesOf(set.statusOf(deleting, now)).map((activity) => activity.tone);

    expect(toneAt(CAPTURE)).toEqual(["terminated"]);
    expect(toneAt(deleted(deleting) + DELETION + SECOND)).toEqual(["warning"]);
  });

  it("its four MachineDrainRules: no health, since the kind has no status", () => {
    const rules = set.ofKind("MachineDrainRule");

    expect(rules.map((rule) => rule.metadata.name)).toEqual([
      "10-logging-first",
      "20-skip-monitoring",
      "30-wait-jobs",
      "40-drain-rest",
    ]);
    for (const rule of rules) {
      expect(read(set.statusOf(rule, CAPTURE))).toEqual({
        ...HEALTH_OF,
        health: "none: no status",
        activities: ["none"],
      });
      expect(healthCheckOf(rule as unknown as KubeObjectData, set.contextOf(rule, CAPTURE))).toBeUndefined();
    }
  });
});

describe("The MachineHealthChecks of every set (SPEC-0013, P5; SPEC-0003, P11)", () => {
  const CHECKS = STATES.flatMap((state) => {
    const set = fixture(state);

    return set.ofKind("MachineHealthCheck").map((check) => ({ set, check, status: set.statusOf(check, CAPTURE) }));
  });

  it("have the health, the mark and the fields of the result that they had before the four outputs", () => {
    const others = CHECKS.flatMap(({ set, check, status }) => {
      const row = `${status.health.health}, ${status.remediation?.allowed ?? "not known"}`;

      // The state for the name that a topology makes up, the same twice where two checks of a set read alike.
      return row === "Healthy, true"
        ? []
        : [`${set.label}: ${set.label === "health-check-states" ? check.metadata.name : "one"}: ${row}`];
    });

    expect(CHECKS).toHaveLength(56);
    expect(others).toEqual([
      "remediation: one: Degraded, true",
      "no-status: one: Unknown, not known",
      "control-plane-remediating: one: Degraded, true",
      "control-plane-single: one: Degraded, true",
      "health-check-states: above-the-limit: Degraded, false",
      "health-check-states: at-the-bound: Degraded, true",
      "health-check-states: below-the-range: Healthy, false",
      "health-check-states: external: Degraded, true",
      "health-check-states: no-owner: Degraded, true",
      "health-check-states: not-shown: Unknown, not known",
      "health-check-states: range-reversed: Unknown, not known",
    ]);
    for (const { status } of CHECKS) {
      expect(Object.keys(status)).toEqual([
        "object",
        "health",
        "tone",
        "activities",
        "freshness",
        "phase",
        "remediation",
        "notes",
        "changesAt",
      ]);
    }
  });

  it("count each target once, healthy, unhealthy or waiting, where the status and the Machines are known", () => {
    const unknown: string[] = [];

    for (const { set, check } of CHECKS) {
      const found = healthCheckOf(check as unknown as KubeObjectData, set.contextOf(check, CAPTURE));
      const { healthy, unhealthy, waiting } = found?.counts ?? {};

      if (healthy === undefined || unhealthy === undefined || waiting === undefined) {
        unknown.push(`${set.label}: ${name(check)}`);
        continue;
      }
      expect(healthy + unhealthy + waiting, `${set.label}: ${name(check)}`).toBe(
        path(check, "status", "expectedMachines"),
      );
    }
    // Its status is not written yet, so nothing says how many targets it has.
    expect(unknown).toEqual(["no-status: MachineHealthCheck freelens-capi-no-status-md-0"]);
  });

  it("look for all that their files name, the expressions of the sets that v1.15 wrote included (F4, F14)", () => {
    const withExpressions: string[] = [];

    for (const { set, check } of CHECKS) {
      const found = healthCheckOf(check as unknown as KubeObjectData, set.contextOf(check, CAPTURE))?.checks;
      const named = (list: string) => ((path(check, "spec", "checks", list) ?? []) as unknown[]).length;

      expect(
        [found?.startupSeconds, found?.machineConditions.length, found?.nodeConditions.length, found?.expressions],
        `${set.label}: ${name(check)}`,
      ).toEqual([
        path(check, "spec", "checks", "nodeStartupTimeoutSeconds"),
        named("unhealthyMachineConditions"),
        named("unhealthyNodeConditions"),
        named("unhealthyExpressions"),
      ]);
      if (found?.expressions !== 0) withExpressions.push(set.label);
    }
    expect(withExpressions.sort()).toEqual(["machine-pool-states", "machine-pool-without-machines", "machine-pools"]);
  });

  it("are read as the health check of the part of the class that sets them, but for the default of the webhook (F4, F9)", () => {
    const set = fixture("machine-pools");
    const [check, clusterClass] = ["MachineHealthCheck", "ClusterClass"].map((kind) => only(set, kind));
    const [deployments] = path(clusterClass, "spec", "workers", "machineDeployments") as unknown[];
    const read = checksOf(check.spec as Fields);
    const ofPart = (part: unknown) => checksOf(path(part, "healthCheck") as Fields);
    const five = (type: string) => ["Unknown", "False"].map((status) => ({ type, status, seconds: 300 }));

    expect(read).toEqual({ startupSeconds: 600, machineConditions: [], nodeConditions: [], expressions: 2 });
    expect(ofPart(path(clusterClass, "spec", "controlPlane"))).toEqual({ ...read, startupSeconds: undefined });
    expect(ofPart(deployments)).toEqual({
      startupSeconds: undefined,
      machineConditions: five("NodeReady"),
      nodeConditions: five("Ready"),
      expressions: 0,
    });
  });
});

describe("Objects with no status", () => {
  const set = fixture("no-status");

  function has(object: KubeObject) {
    expect(object.status, name(object)).toBeUndefined();
  }

  it("the Cluster, its Machine, MachinePool, KubeadmControlPlane, KubeadmConfigs, MachineDeployment and MachineSet: Unknown, the owners with no Machine", () => {
    const objects = [
      ...["Cluster", "Machine", "MachinePool", "MachineDeployment", "MachineSet"].map((kind) => only(set, kind)),
      only(set, "KubeadmControlPlane", CONTROL_PLANE),
      ...set.ofKind("KubeadmConfig", BOOTSTRAP),
    ];

    for (const object of objects) {
      has(object);
      if (["MachineSet", "MachineDeployment", "MachinePool", "KubeadmControlPlane"].includes(object.kind)) {
        expect(set.machinesOf(object), name(object)).toEqual([]);
      }
      expect(read(set.statusOf(object, CAPTURE)), name(object)).toEqual({
        health: "Unknown",
        issues: [],
        tone: "health",
        activities: ["Unknown"],
        marks: [],
        notes: object.kind === "Cluster" ? ["machine-pools-unknown"] : [],
      });
    }
  });

  // A claim with no address waits, whether it has a status or not (SPEC-0015, P6), so its activities are read.
  it("its IPAddressClaim: Unknown, and Provisioning from its creation, with the note of its provider, since its pool belongs to a group that no provider of the tier serves", () => {
    const claim = only(set, "IPAddressClaim", IPAM);

    has(claim);
    expect(offset(created(claim))).toBe("0s");
    for (const [now, tone] of [
      [CAPTURE, "progress"],
      [PAST, "warning"],
    ] as const) {
      expect(read(set.statusOf(claim, now)), offset(now)).toEqual({
        health: "Unknown",
        issues: [],
        tone: "health",
        activities: ["Provisioning Progressing since 0s"],
        marks: [],
        notes: ["input-not-given: provider"],
      });
      expect(
        activitiesOf(set.statusOf(claim, now)).map((activity) => activity.tone),
        offset(now),
      ).toEqual([tone]);
    }
  });

  it("its MachineHealthCheck, ClusterResourceSet and ClusterClass: Unknown, with the note of P12", () => {
    const objects = [
      only(set, "MachineHealthCheck"),
      only(set, "ClusterResourceSet", ADDONS),
      only(set, "ClusterClass"),
    ];
    const notes: Readonly<Record<string, readonly string[]>> = {
      ClusterResourceSet: ["applied-to-no-cluster"],
    };

    for (const object of objects) {
      has(object);
      expect(read(set.statusOf(object, CAPTURE)), name(object)).toEqual({
        health: "Unknown",
        issues: [],
        tone: "health",
        activities: ["Unknown"],
        marks: [],
        notes: notes[object.kind] ?? [],
      });
    }
  });

  it("each kind with no status: no health and no activity", () => {
    const kinds = [
      "ClusterResourceSetBinding",
      "DevClusterTemplate",
      "DevMachinePoolTemplate",
      "DevMachineTemplate",
      "IPAddress",
      "KubeadmConfigTemplate",
      "KubeadmControlPlaneTemplate",
      "MachineDrainRule",
      "Provider",
    ];
    const objects = set.objects.filter((object) => kinds.includes(object.kind));

    expect([...new Set(objects.map((object) => object.kind))].sort()).toEqual(kinds);
    for (const object of objects) {
      has(object);
      expect(read(set.statusOf(object, CAPTURE)), name(object)).toEqual({
        health: "none: no status",
        issues: [],
        tone: "health",
        activities: ["none"],
        marks: [],
        notes: [],
      });
    }
  });
});

// The Kamaji sets of SPEC-0028 (P1): the Cluster of each state, its KamajiControlPlane, read with the role control
// plane that the reference of its Cluster gives it, the contract `v1beta2` of its definition and the provider
// `control-plane-kamaji` available, the label of its definitions on the first tier (K2; P8), its DevCluster, and the
// objects of its worker, at the capture and past the thresholds, as the other rows; the Cluster of
// `kamaji-provisioning` read as captured, within its first provisioning, as that of `provisioning`. The
// TenantControlPlane is evaluated by no rule: no view shows its status (P13). Each row is `health | tone | activities |
// marks | notes | issues`, written from the set; each state first asserts on the set the conditions that its rows rest
// on.
describe("The Kamaji sets (SPEC-0028, P1, P9)", () => {
  const DEV = "infrastructure.cluster.x-k8s.io/v1beta2";
  const KINDS: Readonly<Record<string, string>> = {
    Cluster: CORE,
    KamajiControlPlane: KAMAJI,
    DevCluster: DEV,
    MachineDeployment: CORE,
    MachineSet: CORE,
    Machine: CORE,
    DevMachine: DEV,
    KubeadmConfig: BOOTSTRAP,
    ClusterResourceSet: ADDONS,
  };
  const NOT_WRITTEN = "activities-not-written";
  const HEALTHY = "Healthy | health | Idle |  |  | ";
  const PAUSED = "Healthy | health | Paused Progressing since -2s | Paused since -2s |  | ";
  const worker = (row: string): Record<string, readonly [string, string]> =>
    Object.fromEntries(
      ["MachineDeployment", "MachineSet", "Machine", "DevMachine", "KubeadmConfig"].map((kind) => [kind, [row, row]]),
    );
  const same = (row: string) => [row, row] as const;
  // What each state holds on its set, and the rows of its objects, at the capture and past the thresholds.
  const STATES_OF_KAMAJI: Readonly<
    Record<string, { has: (set: ObjectSet) => void; rows: Readonly<Record<string, readonly [string, string]>> }>
  > = {
    "kamaji-provisioning": {
      has: (set) => {
        const controlPlane = only(set, "KamajiControlPlane", KAMAJI);

        expectCondition(controlPlane, "TenantControlPlaneAddressReady", "False", "Pending");
        expectNoCondition(controlPlane, "Available");
        expect(path(controlPlane, "status", "version")).toBe("");
        expectCondition(only(set, "Cluster"), "ControlPlaneInitialized", "False");
        expect(set.ofKind("Machine")).toEqual([]);
      },
      rows: {
        Cluster: [
          `Unhealthy | progress by Provisioning until 1789s | Provisioning Progressing since -11s; Unknown |  | ${NOT_WRITTEN} | ControlPlaneInitialized`,
          `Unhealthy | warning by Provisioning | Provisioning Progressing since -11s; Unknown |  | ${NOT_WRITTEN} | ControlPlaneInitialized`,
        ],
        KamajiControlPlane: same(
          `Unknown | health | Provisioning Progressing since -11s; Unknown |  | ${NOT_WRITTEN} | TenantControlPlaneAddressReady`,
        ),
        DevCluster: same(HEALTHY),
      },
    },
    "kamaji-healthy": {
      has: (set) => {
        expectCondition(only(set, "KamajiControlPlane", KAMAJI), "Available", "True");
        expectCondition(only(set, "Cluster"), "Available", "True");
        expectReachable(only(set, "Cluster"));
      },
      rows: {
        Cluster: same(`Healthy | health | Unknown |  | ${NOT_WRITTEN} | `),
        KamajiControlPlane: same(`Healthy | health | Unknown |  | ${NOT_WRITTEN} | `),
        DevCluster: same(HEALTHY),
        ...worker(HEALTHY),
        ClusterResourceSet: same(HEALTHY),
      },
    },
    "kamaji-scaling": {
      has: (set) => {
        const controlPlane = only(set, "KamajiControlPlane", KAMAJI);

        expect([path(controlPlane, "spec", "replicas"), path(controlPlane, "status", "replicas")]).toEqual([3, 1]);
        expectCondition(controlPlane, "KamajiControlPlaneIsReady", "False", "Failed");
        expectCondition(controlPlane, "Available", "False", "NotAvailable");
        expectReachable(only(set, "Cluster"));
      },
      rows: {
        Cluster: same(`Unhealthy | health | Unknown |  | ${NOT_WRITTEN} | `),
        KamajiControlPlane: same(`Unhealthy | health | Unknown |  | ${NOT_WRITTEN} | KamajiControlPlaneIsReady`),
        DevCluster: same(HEALTHY),
        ...worker(HEALTHY),
        ClusterResourceSet: same(HEALTHY),
      },
    },
    "kamaji-upgrading": {
      has: (set) => {
        const controlPlane = only(set, "KamajiControlPlane", KAMAJI);

        expect([path(controlPlane, "spec", "version"), path(controlPlane, "status", "version")]).toEqual([
          "v1.37.0",
          "v1.36.4",
        ]);
        expectCondition(controlPlane, "Available", "True");
        expectReachable(only(set, "Cluster"));
      },
      rows: {
        Cluster: same(`Healthy | health | Unknown |  | ${NOT_WRITTEN} | `),
        KamajiControlPlane: same(`Healthy | health | Upgrading Progressing; Unknown |  | ${NOT_WRITTEN} | `),
        DevCluster: same(HEALTHY),
        ...worker(HEALTHY),
        ClusterResourceSet: same(HEALTHY),
      },
    },
    "kamaji-version-refused": {
      has: (set) => {
        const controlPlane = only(set, "KamajiControlPlane", KAMAJI);

        expect([path(controlPlane, "spec", "version"), path(controlPlane, "status", "version")]).toEqual([
          "v1.38.0",
          "v1.36.4",
        ]);
        expectCondition(controlPlane, "TenantControlPlaneCreated", "False", "Pending");
        expectCondition(controlPlane, "Available", "True");
        expect([controlPlane.metadata.generation, conditionOf(controlPlane, "Available")]).toMatchObject([
          2,
          { observedGeneration: 1 },
        ]);
      },
      rows: {
        Cluster: same(`Healthy | health | Unknown |  | ${NOT_WRITTEN} | `),
        KamajiControlPlane: same(
          `Degraded | warning by Upgrading | Upgrading Progressing; Unknown | Older generation | ${NOT_WRITTEN} | TenantControlPlaneCreated`,
        ),
        DevCluster: same(HEALTHY),
        ...worker(HEALTHY),
        ClusterResourceSet: same(HEALTHY),
      },
    },
    ...Object.fromEntries(
      (["kamaji-sleeping", "kamaji-not-ready"] as const).map((state) => [
        state,
        {
          has: (set: ObjectSet) => {
            const controlPlane = only(set, "KamajiControlPlane", KAMAJI);
            const machine = only(set, "Machine");

            expectCondition(controlPlane, "KamajiControlPlaneIsReady", "False", "Failed");
            expect(conditionOf(controlPlane, "KamajiControlPlaneIsReady")?.message).toContain(
              state === "kamaji-sleeping" ? "Sleeping" : "NotReady",
            );
            expectCondition(only(set, "Cluster"), "RemoteConnectionProbe", "False", "ProbeFailed");
            for (const type of ["NodeReady", "NodeHealthy"])
              expectCondition(machine, type, "Unknown", "ConnectionDown");
          },
          rows: {
            Cluster: [
              `Unhealthy | progress by Provisioning until 228s | Provisioning Progressing since -372s; Unknown |  | ${NOT_WRITTEN} | `,
              `Unhealthy | health | Unknown |  | ${NOT_WRITTEN} | `,
            ],
            KamajiControlPlane: same(
              `Unhealthy | health | Unknown | Workload cluster unreachable | ${NOT_WRITTEN} | KamajiControlPlaneIsReady`,
            ),
            DevCluster: same(HEALTHY),
            MachineDeployment: [
              "Unhealthy | progress by Provisioning until 228s | Provisioning Progressing since -372s | Workload cluster unreachable |  | ",
              "Unhealthy | health | Idle | Workload cluster unreachable |  | ",
            ],
            MachineSet: [
              "Unhealthy | progress by Provisioning until 228s | Provisioning Progressing since -372s | Workload cluster unreachable |  | ",
              "Unhealthy | health | Idle | Workload cluster unreachable |  | ",
            ],
            Machine: [
              "Unknown | health | Provisioning Progressing since -372s | Workload cluster unreachable |  | Available",
              "Unknown | health | Idle | Workload cluster unreachable |  | Available",
            ],
            DevMachine: same(HEALTHY),
            KubeadmConfig: same(HEALTHY),
            ClusterResourceSet: same(
              "Unhealthy | health | Idle |  | deprecated-reason: ResourcesApplied RemoteClusterClientFailed | ",
            ),
          },
        },
      ]),
    ),
    "kamaji-paused": {
      has: (set) => {
        const controlPlane = only(set, "KamajiControlPlane", KAMAJI);

        expect(path(only(set, "Cluster"), "spec", "paused")).toBe(true);
        expectCondition(only(set, "Cluster"), "Paused", "True");
        expectNoCondition(controlPlane, "Paused");
      },
      rows: {
        Cluster: same(
          `Healthy | health | Paused Progressing since -2s; Unknown | Paused since -2s | ${NOT_WRITTEN} | `,
        ),
        KamajiControlPlane: same(`Healthy | health | Paused Progressing; Unknown | Paused | ${NOT_WRITTEN} | `),
        DevCluster: same(PAUSED),
        ...worker(PAUSED),
        ClusterResourceSet: same(HEALTHY),
      },
    },
    "kamaji-deleting": {
      has: (set) => {
        const controlPlane = only(set, "KamajiControlPlane", KAMAJI);

        expect(controlPlane.metadata.deletionTimestamp).toBeDefined();
        expectCondition(controlPlane, "Available", "True");
        expect([controlPlane.metadata.generation, conditionOf(controlPlane, "Available")]).toMatchObject([
          2,
          { observedGeneration: 1 },
        ]);
        expectCondition(only(set, "Cluster"), "Deleting", "True", "WaitingForControlPlaneDeletion");
        expect(set.ofKind("Machine")).toEqual([]);
      },
      rows: {
        Cluster: same("none: deleting | health | Deleting Progressing since -12s |  |  | "),
        KamajiControlPlane: same("none: deleting | health | Deleting Progressing since -2s | Older generation |  | "),
        DevCluster: same(HEALTHY),
        ClusterResourceSet: same(HEALTHY),
      },
    },
  };

  // A reading in the form of the rows.
  function rowOf(status: ObjectStatus): string {
    const reading = read(status);

    return [
      reading.health,
      reading.tone,
      reading.activities.join("; "),
      reading.marks.join(", "),
      reading.notes.join(", "),
      reading.issues.join(", "),
    ].join(" | ");
  }

  it("cover every Kamaji set, every Cluster, KamajiControlPlane, DevCluster and object of its worker, each once", () => {
    expect(Object.keys(STATES_OF_KAMAJI)).toEqual(STATES.filter((state) => state.startsWith("kamaji-")));
    for (const [state, { rows }] of Object.entries(STATES_OF_KAMAJI)) {
      expect(Object.keys(rows).sort(), state).toEqual(
        Object.keys(KINDS)
          .filter((kind) => fixture(state).ofKind(kind, KINDS[kind]).length > 0)
          .sort(),
      );
    }
  });

  for (const [state, { has, rows }] of Object.entries(STATES_OF_KAMAJI)) {
    for (const [kind, [atCapture, past]] of Object.entries(rows)) {
      it(`${state}: its ${kind}, at the capture and past the thresholds`, () => {
        const set = fixture(state);
        const object = only(set, kind, KINDS[kind]);

        has(set);
        expect(rowOf(set.statusOf(object, CAPTURE)), "at the capture").toBe(atCapture);
        expect(rowOf(set.statusOf(object, PAST)), "past the thresholds").toBe(past);
      });
    }
  }
});

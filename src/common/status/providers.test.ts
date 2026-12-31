// The rules of what providers serve (SPEC-0003, "Tests", "Unit", and "The rule of each kind", ClusterResourceSet,
// IPAM and providers, and Objects of a provider; P13, P14, P15, P16; SPEC-0001, R2.86 to R2.88 and H1): an
// IPAddressClaim with and without `Ready`; the kinds of the operator, the wait for the core provider, an upgrade that
// failed or whose manifests cannot be fetched, and a `ProviderUpgraded` that is stale; the objects of a provider by
// their role, by their condition and, with none, by the field of their contract unless something else that they write
// says that they are not ready; and the kinds of the group with no status. The fixtures of SPEC-0002 have objects of the development
// provider, which the cases read in each role, and no captured IPAddressClaim with a status nor any object of the
// operator, since the IPAM provider of the test environment writes no condition on a claim (SPEC-0015, P16) and
// clusterctl installs its providers: those are written from the schemas of
// the release and of the operator, with the wait for the core provider before and after its threshold, the activity
// and the tone of the health. And the wait of an IPAddressClaim for its address (SPEC-0015, P6): the activity, its
// state for each reason, and its tone around its threshold and the floor of its Cluster.

import { describe, expect, it } from "vitest";
import {
  at,
  CAPTURE,
  contextOf,
  healthy,
  machinePools,
  noStatus,
  provisioning,
  withAddedCondition,
  withCondition,
  withMetadata,
  withSpec,
  withStatus,
} from "../../../test/status-objects";
import { statusOf } from "./index";

import type { Health, KubeObjectData, ProviderRole, StatusContext } from "./index";

function healthOf(object: KubeObjectData, context: Partial<StatusContext> = {}): Health {
  return statusOf(object, contextOf({ cluster: healthy.cluster, ...context })).health;
}

const READY_AT = "2025-12-31T23:59:58Z";

function condition(type: string, status: string, reason: string, message = "") {
  return { type, status, reason, message, lastTransitionTime: READY_AT, observedGeneration: 1 };
}

describe("an IPAddressClaim (P13)", () => {
  const claim = (status: Record<string, unknown>) => withStatus(noStatus.ipAddressClaim, status);
  const context = { provider: "ipam-test" };

  it("reads Ready when the provider writes it", () => {
    expect(healthOf(claim({ conditions: [condition("Ready", "True", "Ready")] }), context)).toMatchObject({
      health: "Healthy",
      restsOn: { form: "condition", type: "Ready" },
    });
    expect(healthOf(claim({ conditions: [condition("Ready", "False", "PoolExhausted")] }), context).health).toBe(
      "Unhealthy",
    );
  });

  it("reads Healthy with no Ready and an address, which the contract makes the mark of a claim served", () => {
    expect(healthOf(claim({ addressRef: { name: "freelens-capi-no-status" } }), context)).toEqual({
      health: "Healthy",
      restsOn: { form: "address", address: "freelens-capi-no-status" },
      issues: [],
    });
  });

  it("reads Unknown with neither, and with no status", () => {
    expect(healthOf(claim({ conditions: [] }), context)).toEqual({
      health: "Unknown",
      restsOn: { form: "address", address: undefined },
      issues: [],
    });
    expect(healthOf(noStatus.ipAddressClaim, context).health).toBe("Unknown");
  });

  it("reads Unknown, and notes it, an address of the wrong type", () => {
    for (const [addressRef, field] of [
      ["freelens-capi-no-status", "status.addressRef"],
      [{ name: 5 }, "status.addressRef.name"],
    ] as const) {
      const status = statusOf(claim({ addressRef }), contextOf({ cluster: healthy.cluster, ...context }));

      expect(status.health).toMatchObject({ health: "Unknown", restsOn: { form: "address", address: undefined } });
      expect(status.notes).toContainEqual({ code: "field-unreadable", field });
    }
  });
});

describe("the wait of an IPAddressClaim for its address (SPEC-0015, P6)", () => {
  const AGE = 300;
  const waiting = withMetadata(withSpec(noStatus.ipAddressClaim, { clusterName: "freelens-capi-healthy" }), {
    creationTimestamp: at(-AGE),
  });
  const reported = (status: string, reason: string, more: Record<string, unknown> = {}) =>
    withStatus(waiting, { conditions: [condition("Ready", status, reason)], ...more });
  // The Cluster of healthy, created so many seconds before the capture.
  const cluster = (age: number) => withMetadata(healthy.cluster, { creationTimestamp: at(-age) });
  const read = (object: KubeObjectData, context: Partial<StatusContext> = {}) =>
    statusOf(
      object,
      contextOf({
        cluster: cluster(7200),
        provider: "ipam-test",
        controllers: { "ipam-test": { available: true } },
        ...context,
      }),
    );
  const deprecated = { v1beta1: { conditions: [{ type: "Ready", status: "False", severity: "Info" }] } };

  it.each([
    ["no status", waiting],
    ["a status with no condition", withStatus(waiting, { conditions: [] })],
    ["the conditions of v1beta1 alone", withStatus(waiting, { deprecated })],
    ["Ready True and no address", reported("True", "Ready")],
    ["an empty name", withStatus(waiting, { addressRef: { name: "" } })],
  ])("is Provisioning from its creation, and nothing unread, with %s", (_, object) => {
    const { activities, notes } = read(object);

    expect(notes).toEqual([]);
    expect(activities).toMatchObject({
      state: "read",
      idle: false,
      unknown: false,
      changesAt: CAPTURE + (600 - AGE) * 1000,
      notes: [],
    });
    expect(activities.state === "read" ? activities.activities : []).toEqual([
      {
        name: "Provisioning",
        state: "Progressing",
        since: { state: "accepted", text: at(-AGE), instant: CAPTURE - AGE * 1000 },
        threshold: { seconds: 600, passesAt: CAPTURE + (600 - AGE) * 1000 },
        tone: "progress",
        condition: undefined,
        source: undefined,
      },
    ]);
  });

  it.each([
    ["False", "AllocationFailed", "Blocked", "warning"],
    ["False", "PoolNotReady", "Blocked", "warning"],
    ["False", "PoolExhausted", "Blocked", "warning"],
    ["False", "WaitingForAddress", "Progressing", "progress"],
    // P6 names three reasons and no other: InternalError does not make the wait Unknown.
    ["False", "InternalError", "Progressing", "progress"],
    ["Unknown", "PoolExhausted", "Progressing", "progress"],
  ])("with Ready %s for %s is %s", (status, reason, state, tone) => {
    const { activities, health } = read(reported(status, reason));

    expect(activities).toMatchObject({
      unknown: false,
      activities: [{ name: "Provisioning", state, tone, condition: status === "False" ? { reason } : undefined }],
    });
    // The health is that of its Ready, as before (SPEC-0003, P13).
    expect(health.health).toBe(status === "False" ? "Unhealthy" : "Unknown");
  });

  it.each([
    ["an address", withStatus(waiting, { addressRef: { name: "address" } }), "Healthy"],
    ["an address and Ready True", reported("True", "Ready", { addressRef: { name: "address" } }), "Healthy"],
    ["an address and Ready False", reported("False", "PoolExhausted", { addressRef: { name: "a" } }), "Unhealthy"],
  ])("is over, and the claim Idle, with %s", (_, object, health) => {
    const status = read(object);

    expect(status.activities).toMatchObject({ activities: [], idle: true, unknown: false });
    expect(status.health.health).toBe(health);
  });

  it("is over while the claim is deleting, which is then what it does", () => {
    const { activities } = read(withMetadata(waiting, { deletionTimestamp: at(-60) }));

    expect(activities).toMatchObject({ activities: [{ name: "Deleting" }], unknown: false });
    expect(activities.state === "read" ? activities.activities : []).toHaveLength(1);
  });

  it("outlasts its threshold at 600 seconds, with a Cluster older than 30 minutes and with none", () => {
    const toneAt = (object: KubeObjectData, now: number, context: Partial<StatusContext> = {}) => {
      const { activities } = read(object, { now, ...context });

      return activities.state === "read" ? activities.activities.map((activity) => activity.tone) : [];
    };
    const past = CAPTURE + (600 - AGE) * 1000;
    const alone = withSpec(waiting, { clusterName: undefined });

    expect(toneAt(waiting, past - 1)).toEqual(["progress"]);
    expect(toneAt(waiting, past)).toEqual(["warning"]);
    // With no Cluster there is no floor, even when the view gives one that is young.
    expect(toneAt(alone, past - 1, { cluster: cluster(600) })).toEqual(["progress"]);
    expect(toneAt(alone, past, { cluster: cluster(600) })).toEqual(["warning"]);
    expect(read(alone, { cluster: undefined }).notes).toEqual([]);
  });

  it("is held to the 30 minutes of its Cluster, named by the field or by the label (P5)", () => {
    const labelled = withMetadata(withSpec(waiting, { clusterName: undefined }), {
      labels: { "cluster.x-k8s.io/cluster-name": "freelens-capi-healthy" },
    });
    const floor = CAPTURE + (1800 - 600) * 1000;

    for (const object of [waiting, labelled]) {
      const at30 = (now: number) => read(object, { now, cluster: cluster(600) }).activities;

      expect(at30(floor - 1)).toMatchObject({ activities: [{ tone: "progress", threshold: { passesAt: floor } }] });
      expect(at30(floor)).toMatchObject({ activities: [{ tone: "warning" }] });
    }
  });

  it("is Blocked while the claim is paused by its Cluster, next to Paused (P33)", () => {
    const { activities } = read(waiting, { cluster: withSpec(cluster(7200), { paused: true }) });

    expect(activities).toMatchObject({
      activities: [
        { name: "Paused", state: "Progressing" },
        { name: "Provisioning", state: "Blocked", tone: "warning" },
      ],
    });
  });

  it.each([
    ["status.addressRef", { addressRef: "address" }],
    ["status.addressRef.name", { addressRef: { name: 5 } }],
    // The health rests on its Ready, and does not read the address.
    ["status.addressRef", { addressRef: 5, conditions: [condition("Ready", "False", "PoolExhausted")] }],
  ])("is not known, and noted once, when %s cannot be read", (field, status) => {
    const claim = read(withStatus(waiting, status));

    expect(claim.activities).toMatchObject({ activities: [], idle: false, unknown: true });
    expect(claim.notes).toEqual([{ code: "field-unreadable", field }]);
  });

  it("is not known, and noted once, when the status cannot be read", () => {
    const claim = read({ ...waiting, status: "ready" } as KubeObjectData);

    expect(claim.activities).toMatchObject({ activities: [], idle: false, unknown: true });
    expect(claim.notes).toEqual([{ code: "field-unreadable", field: "status" }]);
  });

  it("keeps Unknown next to the wait when the conditions or the spec cannot be read", () => {
    for (const object of [withStatus(waiting, { conditions: "Ready" }), { ...waiting, spec: "spec" }]) {
      expect(read(object as KubeObjectData).activities).toMatchObject({
        activities: [{ name: "Provisioning" }],
        unknown: true,
      });
    }
  });
});

describe("a kind of the operator (P14)", () => {
  function operator(conditions: Record<string, unknown>[], installedVersion?: string, version = "v1.14.4") {
    return {
      apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
      kind: "BootstrapProvider",
      metadata: { name: "kubeadm", namespace: "capi-kubeadm-bootstrap-system", generation: 1 },
      spec: { version },
      status: { conditions, installedVersion, observedGeneration: 1 },
    };
  }
  const installed = condition("ProviderInstalled", "True", "ProviderInstalled");
  const preflight = condition("PreflightCheckPassed", "True", "PreflightCheckPassed");
  const ready = condition("Ready", "True", "DeploymentAvailable");
  const waiting = condition(
    "PreflightCheckPassed",
    "False",
    "WaitingForCoreProviderReady",
    "Waiting for the core provider",
  );

  it("reads Healthy only when PreflightCheckPassed, ProviderInstalled and Ready are all True", () => {
    expect(healthOf(operator([preflight, installed, ready], "v1.14.4"))).toEqual({
      health: "Healthy",
      restsOn: { form: "condition", type: "Ready", condition: expect.objectContaining({ status: "True" }) },
      issues: [],
    });
  });

  it("reads Unhealthy when Ready is False, and Unknown when Ready is Unknown", () => {
    const down = condition("Ready", "False", "MinimumReplicasUnavailable");

    expect(healthOf(operator([preflight, installed, down], "v1.14.4")).health).toBe("Unhealthy");
    expect(healthOf(operator([preflight, installed, { ...ready, status: "Unknown" }], "v1.14.4")).health).toBe(
      "Unknown",
    );
  });

  it("reads Degraded when Ready is True and another of the three is not, the wait for the core provider included", () => {
    expect(healthOf(operator([waiting, installed, ready], "v1.14.4"))).toMatchObject({
      health: "Degraded",
      issues: [
        { form: "condition", type: "PreflightCheckPassed", condition: { reason: "WaitingForCoreProviderReady" } },
      ],
    });
    expect(healthOf(operator([installed, ready], "v1.14.4"))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "PreflightCheckPassed", condition: undefined }],
    });
  });

  it("reads, with no Ready, Unhealthy for a first installation that failed and Unknown while it waits", () => {
    const failed = condition("ProviderInstalled", "False", "ComponentsFetchError");
    const refused = condition("PreflightCheckPassed", "False", "IncorrectVersionFormat");

    expect(healthOf(operator([preflight, failed]))).toMatchObject({
      health: "Unhealthy",
      restsOn: { type: "ProviderInstalled" },
    });
    expect(healthOf(operator([refused]))).toMatchObject({
      health: "Unhealthy",
      restsOn: { type: "PreflightCheckPassed" },
    });
    expect(healthOf(operator([waiting]))).toMatchObject({
      health: "Unknown",
      restsOn: { type: "Ready", condition: undefined },
    });
    expect(healthOf(operator([preflight, installed])).health).toBe("Unknown");
  });

  it("reads Unknown, with no Ready, a preflight check that is False with a reason of the wrong type, and notes it", () => {
    // Only the reason tells the wait for the core provider from a check that refuses: written as a number here.
    const status = statusOf(operator([{ ...waiting, reason: 7 }]), contextOf());

    expect(status.health).toMatchObject({ health: "Unknown", restsOn: { type: "Ready", condition: undefined } });
    expect(status.notes).toContainEqual({
      code: "field-unreadable",
      field: "status.conditions[PreflightCheckPassed].reason",
    });
    expect(status.activities).toMatchObject({ activities: [{ name: "Provisioning", state: "Unknown" }] });
  });

  it("counts a ProviderUpgraded that is False while the installed version differs from the spec", () => {
    const upgradeFailed = condition("ProviderUpgraded", "False", "ComponentsUpgradeError");

    expect(healthOf(operator([preflight, installed, ready, upgradeFailed], "v1.14.4", "v1.15.0"))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "ProviderUpgraded" }],
    });
  });

  it("reads an upgrade whose manifests cannot be fetched as an upgrade that failed", () => {
    const fetchFailed = condition("ProviderInstalled", "False", "ComponentsFetchError");

    expect(healthOf(operator([preflight, fetchFailed, ready], "v1.14.4", "v1.15.0"))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "ProviderInstalled" }],
    });
  });

  it("compares the two versions as text, as the operator does, so that v1.14.4 and 1.14.4 differ", () => {
    const upgradeFailed = condition("ProviderUpgraded", "False", "ComponentsUpgradeError");
    const status = statusOf(operator([preflight, installed, ready, upgradeFailed], "v1.14.4", "1.14.4"), contextOf());

    expect(status.health).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "ProviderUpgraded" }],
    });
    expect(status.notes).not.toContainEqual({ code: "stale-condition", type: "ProviderUpgraded" });
    expect(status.activities).toMatchObject({ activities: [{ name: "Upgrading" }] });
  });

  it("reads a ProviderUpgraded that is False once the version is set back as stale, At rest and no issue", () => {
    const upgradeFailed = condition("ProviderUpgraded", "False", "ComponentsUpgradeError");
    const status = statusOf(operator([preflight, installed, ready, upgradeFailed], "v1.14.4"), contextOf());

    expect(status.health).toMatchObject({ health: "Healthy", issues: [] });
    expect(status.notes).toEqual([{ code: "stale-condition", type: "ProviderUpgraded" }]);
  });

  describe("the wait for the core provider, which the operator treats as no error (P14)", () => {
    // The operator looks only for a CoreProvider object, which the model does not see: with one that turns ready,
    // the wait ends with the next preflight check; without one, it lasts for good, and only the clock tells it.
    const created = "2025-12-31T23:58:00Z";
    const passesAt = Date.parse(created) + 600_000;
    const at = (object: KubeObjectData, now: number) =>
      statusOf(withMetadata(object, { creationTimestamp: created }), contextOf({ now }));

    it("is a step of the Provisioning of a kind not installed yet, in progress within 600 seconds, a warning past them", () => {
      const installing = operator([waiting]);

      expect(at(installing, passesAt - 1)).toMatchObject({
        health: { health: "Unknown" },
        activities: { activities: [{ name: "Provisioning", state: "Progressing", tone: "progress" }] },
        tone: { tone: "health" },
      });
      for (const now of [passesAt, passesAt + 86_400_000]) {
        expect(at(installing, now)).toMatchObject({
          health: { health: "Unknown" },
          activities: { activities: [{ name: "Provisioning", state: "Progressing", tone: "warning" }] },
          tone: { tone: "health" },
        });
      }
    });

    it("ends once a CoreProvider is ready, when the preflight check passes and the installation goes on", () => {
      expect(at(operator([preflight]), passesAt - 1)).toMatchObject({
        activities: { activities: [{ name: "Provisioning", state: "Progressing" }] },
      });
      expect(at(operator([preflight, installed, ready], "v1.14.4"), passesAt - 1)).toMatchObject({
        health: { health: "Healthy" },
        activities: { activities: [], idle: true },
      });
    });

    it("is a step of an upgrade, with no start, so that a Degraded health and the activity take the tone of a warning", () => {
      expect(at(operator([waiting, installed, ready], "v1.14.4", "v1.15.0"), passesAt - 1)).toMatchObject({
        health: { health: "Degraded" },
        activities: { activities: [{ name: "Upgrading", state: "Progressing", since: undefined, tone: "warning" }] },
        tone: { tone: "warning", setBy: { activity: { name: "Upgrading" } } },
      });
    });

    it("is no activity of a kind installed and up to date, which reads Degraded in the tone of its health", () => {
      expect(at(operator([waiting, installed, ready], "v1.14.4"), passesAt - 1)).toMatchObject({
        health: { health: "Degraded" },
        activities: { activities: [], idle: true },
        tone: { tone: "health" },
      });
    });
  });

  it("reads each of the seven kinds by the same rule", () => {
    for (const kind of [
      "CoreProvider",
      "BootstrapProvider",
      "ControlPlaneProvider",
      "InfrastructureProvider",
      "AddonProvider",
      "IPAMProvider",
      "RuntimeExtensionProvider",
    ]) {
      expect(healthOf({ ...operator([preflight, installed, ready], "v1.14.4"), kind }).health).toBe("Healthy");
    }
  });
});

describe("an object of a provider (P15)", () => {
  const as = (role: ProviderRole) => ({ role, provider: "infrastructure-docker" });

  it("reads an infrastructure cluster by Ready, and Degraded from any other condition of positive polarity", () => {
    expect(healthOf(healthy.devCluster, as("infrastructure-cluster"))).toMatchObject({
      health: "Healthy",
      restsOn: { type: "Ready" },
    });
    // The DevCluster of healthy with its load balancer gone: `LoadBalancerAvailable` changed to `False`.
    const noBalancer = withCondition(healthy.devCluster, "LoadBalancerAvailable", { status: "False" });

    expect(healthOf(noBalancer, as("infrastructure-cluster"))).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "LoadBalancerAvailable" }],
    });
  });

  it("reads an infrastructure machine by Ready", () => {
    expect(healthOf(healthy.devMachine, as("infrastructure-machine")).health).toBe("Healthy");
    expect(healthOf(provisioning.devMachine, as("infrastructure-machine"))).toMatchObject({
      health: "Unhealthy",
      restsOn: { type: "Ready" },
      issues: [{ form: "condition", type: "BootstrapCompleted" }],
    });
  });

  it("reads an infrastructure machine pool, a bootstrap config and an IPAM pool by Ready", () => {
    expect(healthOf(machinePools.devMachinePool, as("infrastructure-machine-pool")).health).toBe("Healthy");
    expect(healthOf(healthy.devMachine, as("bootstrap-config")).health).toBe("Healthy");
    expect(healthOf(healthy.devCluster, as("ipam-pool"))).toMatchObject({
      health: "Healthy",
      restsOn: { type: "Ready" },
    });
  });

  it("reads a control plane by Available, else by Ready", () => {
    // The DevCluster of healthy read as a control plane of another provider, which writes `Ready` alone, then also an
    // `Available` that is `False`.
    const unavailable = withAddedCondition(healthy.devCluster, condition("Available", "False", "NotAvailable"));

    expect(healthOf(healthy.devCluster, as("control-plane"))).toMatchObject({
      health: "Healthy",
      restsOn: { type: "Ready" },
    });
    expect(healthOf(unavailable, as("control-plane"))).toMatchObject({
      health: "Unhealthy",
      restsOn: { type: "Available" },
    });
    expect(healthOf(noStatus.devCluster, as("control-plane"))).toMatchObject({
      health: "Unknown",
      restsOn: { type: "Available", condition: undefined },
    });
  });

  it("reads a remediation request as Unknown, with the note that no contract names its status", () => {
    const status = statusOf(healthy.devMachine, contextOf({ ...as("remediation-request"), cluster: healthy.cluster }));

    expect(status.health).toEqual({ health: "Unknown", restsOn: { form: "none" }, issues: [] });
    expect(status.notes).toEqual([{ code: "no-contract-status" }]);
  });

  it("gives a template of a provider no health", () => {
    expect(healthOf(healthy.devMachineTemplate, as("template"))).toEqual({ health: "none", because: "no status" });
  });

  it("reads Unknown, with a note, an object whose role the view did not give", () => {
    const status = statusOf(healthy.devCluster, contextOf());

    expect(status.health).toEqual({ health: "Unknown", restsOn: { form: "none" }, issues: [] });
    expect(status.notes).toEqual([{ code: "kind-unknown" }]);
  });

  it("reads Unknown an object of a provider with no status yet", () => {
    expect(healthOf(noStatus.devCluster, as("infrastructure-cluster")).health).toBe("Unknown");
  });

  // The contracts ask for no condition, and Cluster API reads their field in its place: the `InfrastructureReady` of
  // the Clusters of the fleet of the demo is `True`, with a DevCluster in memory that writes `Paused` alone.
  describe("with no condition that sums it up", () => {
    const paused = condition("Paused", "False", "NotPaused");
    const provisioned = { initialization: { provisioned: true } };
    const V1BETA1 = { contract: "v1beta1" } as const;
    const V1BETA2 = { contract: "v1beta2" } as const;
    // The whole status, with nothing of that of the fixture.
    const writing = (status: Record<string, unknown>): KubeObjectData => ({ ...healthy.devCluster, status });

    it.each<[ProviderRole, Record<string, unknown>, Partial<StatusContext>, string]>([
      ["infrastructure-cluster", provisioned, V1BETA2, "status.initialization.provisioned"],
      ["infrastructure-cluster", { ready: true }, V1BETA1, "status.ready"],
      ["infrastructure-machine", provisioned, V1BETA2, "status.initialization.provisioned"],
      ["infrastructure-machine", { ready: true }, V1BETA1, "status.ready"],
      ["infrastructure-machine-pool", provisioned, V1BETA2, "status.initialization.provisioned"],
      ["infrastructure-machine-pool", { ready: true }, V1BETA2, "status.ready"],
      ["infrastructure-machine-pool", { ready: true }, V1BETA1, "status.ready"],
      [
        "bootstrap-config",
        { initialization: { dataSecretCreated: true } },
        V1BETA2,
        "status.initialization.dataSecretCreated",
      ],
      [
        "control-plane",
        { initialization: { controlPlaneInitialized: true } },
        V1BETA2,
        "status.initialization.controlPlaneInitialized",
      ],
      ["control-plane", { initialized: true }, V1BETA1, "status.initialized"],
      ["bootstrap-config", { ready: true }, V1BETA1, "status.ready"],
      // With no contract given, as the fact "Ready by its contract" of the details reads it.
      ["infrastructure-cluster", provisioned, {}, "status.initialization.provisioned"],
    ])("reads as %s, with %j and %j, Healthy by the field of its contract", (role, status, context, field) => {
      for (const conditions of [undefined, [], [paused]]) {
        expect(healthOf(writing({ ...status, conditions }), { ...as(role), ...context })).toEqual({
          health: "Healthy",
          restsOn: { form: "contract", field },
          issues: [],
        });
      }
    });

    it.each([
      ["not set", {}],
      ["false", { initialization: { provisioned: false } }],
      ["of the wrong type", { initialization: { provisioned: "true" } }],
      ["that of the other contract", { ready: true }],
    ])("reads Unknown while the field of its contract is %s", (_title, status) => {
      expect(healthOf(writing({ ...status, conditions: [paused] }), as("infrastructure-cluster"))).toEqual({
        health: "Unknown",
        restsOn: { form: "condition", type: "Ready", condition: undefined },
        issues: [],
      });
    });

    it.each([
      ["is no list", "Ready"],
      ["holds an entry that is no condition", [paused, "Ready"]],
    ])(
      "reads Unknown when the list of its conditions %s, which may hold the one that sums it up",
      (_title, conditions) => {
        const status = statusOf(writing({ ...provisioned, conditions }), contextOf(as("infrastructure-cluster")));

        expect(status.health).toEqual({ health: "Unknown", restsOn: { form: "none" }, issues: [] });
        expect(status.notes).toContainEqual({ code: "field-unreadable", field: "status.conditions" });
      },
    );

    it("reads Degraded when another condition of positive polarity is False", () => {
      const balancer = condition("LoadBalancerAvailable", "False", "NotAvailable");
      const object = writing({ ...provisioned, conditions: [paused, balancer] });

      expect(healthOf(object, as("infrastructure-cluster"))).toMatchObject({
        health: "Degraded",
        restsOn: { form: "contract", field: "status.initialization.provisioned" },
        issues: [{ form: "condition", type: "LoadBalancerAvailable" }],
      });
    });

    it("gives way to the condition as soon as the object writes it, whatever the field says", () => {
      for (const [status, word] of [
        ["False", "Unhealthy"],
        ["Unknown", "Unknown"],
      ] as const) {
        const object = writing({ ...provisioned, conditions: [condition("Ready", status, "X")] });

        expect(healthOf(object, as("infrastructure-cluster"))).toMatchObject({
          health: word,
          restsOn: { form: "condition", type: "Ready" },
        });
      }
    });

    // The field says that the object was ready once: what says that it is not now comes first.
    describe("while the object says something else", () => {
      const initialized = { initialization: { controlPlaneInitialized: true } };
      const ready = (status: string) => condition("Ready", status, "X");
      // A control plane, whose spec says how many replicas it wants.
      const plane = (status: Record<string, unknown>, replicas?: unknown): KubeObjectData => ({
        ...writing(status),
        spec: replicas === undefined ? {} : { replicas },
      });
      const unknownBy = (type: string) => ({
        health: "Unknown",
        restsOn: { form: "condition", type, condition: undefined },
        issues: [],
      });

      it.each([
        ["status.conditions", (old: unknown[]) => ({ conditions: old, v1beta2: { conditions: [paused] } })],
        [
          "status.deprecated.v1beta1.conditions",
          (old: unknown[]) => ({ conditions: [paused], deprecated: { v1beta1: { conditions: old } } }),
        ],
      ])("reads Unknown when its Ready is only in %s, which is left aside, and is not True", (_field, lists) => {
        for (const status of ["False", "Unknown"]) {
          const object = writing({ ...provisioned, ...lists([ready(status)]) });

          expect(healthOf(object, as("infrastructure-cluster"))).toEqual(unknownBy("Ready"));
        }
        for (const old of [[ready("True")], [condition("LoadBalancerAvailable", "False", "X")], []]) {
          expect(healthOf(writing({ ...provisioned, ...lists(old) }), as("infrastructure-cluster"))).toMatchObject({
            health: "Healthy",
            restsOn: { form: "contract" },
          });
        }
      });

      it("reads the Available of a control plane there before its Ready", () => {
        const aside = (available: string, other: string) =>
          plane({
            ...initialized,
            conditions: [ready(other), condition("Available", available, "X")],
            v1beta2: { conditions: [paused] },
          });

        expect(healthOf(aside("False", "True"), as("control-plane"))).toEqual(unknownBy("Available"));
        expect(healthOf(aside("True", "False"), as("control-plane")).health).toBe("Healthy");
      });

      it.each(["failureReason", "failureMessage"])(
        "reads Unknown with a %s, the terminal failure of v1beta1",
        (field) => {
          const failed = (text: string) => writing({ ready: true, [field]: text });
          const context = { ...as("infrastructure-machine"), ...V1BETA1 };

          expect(healthOf(failed("UpdateError"), context)).toEqual(unknownBy("Ready"));
          expect(healthOf(failed(""), context).health).toBe("Healthy");
        },
      );

      it("reads Unknown a control plane with fewer replicas available than it asks for", () => {
        const at = (available: number | undefined, replicas?: number) =>
          healthOf(plane({ ...initialized, availableReplicas: available }, replicas), {
            ...as("control-plane"),
            ...V1BETA2,
          });

        expect(at(0, 3)).toEqual(unknownBy("Available"));
        expect(at(2, 3)).toEqual(unknownBy("Available"));
        // As many as it asks for or more, a counter that its provider does not write, and no replicas in its spec.
        for (const [available, replicas] of [
          [3, 3],
          [4, 3],
          [undefined, 3],
          [0, 0],
          [0, undefined],
        ] as const) {
          expect(at(available, replicas).health).toBe("Healthy");
        }
      });

      it.each<["v1beta1" | "v1beta2", Record<string, unknown>]>([
        ["v1beta1", { initialized: true }],
        ["v1beta2", initialized],
      ])(
        "reads Unknown a control plane of the contract %s with fewer replicas ready than it asks for, and no other counter",
        (contract, provisionedBy) => {
          const at = (ready: number, replicas?: number) =>
            healthOf(plane({ ...provisionedBy, replicas: 3, readyReplicas: ready }, replicas), {
              ...as("control-plane"),
              contract,
            });

          expect(at(0, 3)).toEqual(unknownBy("Available"));
          expect(at(2, 3)).toEqual(unknownBy("Available"));
          for (const [ready, replicas] of [
            [3, 3],
            [4, 3],
            [0, 0],
            [0, undefined],
          ] as const) {
            expect(at(ready, replicas).health).toBe("Healthy");
          }
        },
      );

      it("reads Unknown a control plane of the contract v1beta1 with replicas unavailable, or whose ready is false", () => {
        const at = (status: Record<string, unknown>, contract: "v1beta1" | "v1beta2" = "v1beta1", replicas = 3) =>
          healthOf(plane({ initialized: true, ...initialized, ...status }, replicas), {
            ...as("control-plane"),
            contract,
          });

        expect(at({ unavailableReplicas: 1 })).toEqual(unknownBy("Available"));
        expect(at({ ready: false })).toEqual(unknownBy("Available"));
        expect(at({ ready: true, unavailableReplicas: 0 }).health).toBe("Healthy");
        // The available ones are the desired less the unavailable ones, none below 0.
        expect(at({ unavailableReplicas: 1 }, "v1beta1", 0).health).toBe("Healthy");
        // The fields of one contract say nothing at the other.
        expect(at({ availableReplicas: 0 }).health).toBe("Healthy");
        expect(at({ ready: false, unavailableReplicas: 3 }, "v1beta2").health).toBe("Healthy");
      });

      it("asks no counter of an object of another role", () => {
        const object = plane({ ...provisioned, availableReplicas: 0 }, 3);

        expect(healthOf(object, as("infrastructure-machine-pool")).health).toBe("Healthy");
      });

      it.each<[string, KubeObjectData, Partial<StatusContext>]>([
        [
          "status.conditions",
          plane({ ...initialized, conditions: "Ready", v1beta2: { conditions: [paused] } }),
          V1BETA2,
        ],
        [
          "status.deprecated.v1beta1.conditions",
          plane({ ...initialized, deprecated: { v1beta1: { conditions: [1] } } }),
          V1BETA2,
        ],
        ["status.failureReason", plane({ ...initialized, failureReason: 1 }), V1BETA2],
        ["status.failureMessage", plane({ ...initialized, failureMessage: {} }), V1BETA2],
        ["spec.replicas", plane({ ...initialized, availableReplicas: 3 }, "3"), V1BETA2],
        ["status.availableReplicas", plane({ ...initialized, availableReplicas: "3" }, 3), V1BETA2],
        ["status.readyReplicas", plane({ ...initialized, availableReplicas: 3, readyReplicas: "3" }, 3), V1BETA2],
        ["status.unavailableReplicas", plane({ initialized: true, unavailableReplicas: -1 }, 3), V1BETA1],
        ["status.ready", plane({ initialized: true, ready: "true" }), V1BETA1],
      ])("reads Unknown, and notes it, a %s of the wrong type, which may say so", (field, object, context) => {
        const status = statusOf(object, contextOf({ ...as("control-plane"), ...context }));

        expect(status.health).toEqual(unknownBy("Available"));
        expect(status.notes).toContainEqual({ code: "field-unreadable", field });
      });
    });

    it("stays Unknown as an IPAM pool, whose contract has no such field", () => {
      const object = writing({ ...provisioned, ready: true, conditions: [paused] });

      expect(healthOf(object, as("ipam-pool"))).toMatchObject({
        health: "Unknown",
        restsOn: { form: "condition", type: "Ready", condition: undefined },
      });
    });
  });
});

describe("the kinds of the group with no status (P16)", () => {
  it.each([
    ["an IPAddress", noStatus.ipAddress],
    ["the Provider of clusterctl", noStatus.provider],
  ])("gives %s no health", (_, object) => {
    expect(statusOf(object, contextOf()).health).toEqual({ health: "none", because: "no status" });
  });
});

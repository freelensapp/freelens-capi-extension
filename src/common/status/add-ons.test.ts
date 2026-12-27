// The rule of a ClusterResourceSet and of its binding (SPEC-0003, "Tests", "Unit", and "The rule of each kind",
// ClusterResourceSet; P12; SPEC-0001, R2.84, R2.85 and H1): `ResourcesApplied` with what each binding records,
// Cluster by Cluster; a resource missing from a binding or not applied in it; the binding of a Cluster that cannot be
// reached yet, Unhealthy, in the tone of progress while that Cluster is in its first provisioning and in that of its
// health after it (D2), and an `InternalError` with no such binding; a set that applied to no Cluster; and the
// bindings that the view did not give. Then what SPEC-0014, P6 adds: the five states of a resource, each with its time,
// and the Cluster that the ClusterResourceSet does not reach now. The objects come from the fixtures of SPEC-0002
// (test/status-objects.ts); a case that changes one says what it changes.

import { describe, expect, it } from "vitest";
import {
  contextOf,
  healthy,
  noStatus,
  paused,
  provisioning,
  withCondition,
  withSpec,
} from "../../../test/status-objects";
import { appliedToClustersOf, statusOf } from "./index";

import type { BindingInput, ClusterObject, ClusterResourceSetBindingObject, KubeObjectData } from "./index";

function statusWith(set: KubeObjectData, bindings?: readonly BindingInput[]) {
  return statusOf(set, contextOf({ bindings }));
}

function boundTo(binding: ClusterResourceSetBindingObject): BindingInput {
  return { binding };
}

// The binding of healthy, with its one entry changed as a case says.
function bindingWith(resources: readonly Record<string, unknown>[]): ClusterResourceSetBindingObject {
  return withSpec(healthy.binding, {
    bindings: [{ clusterResourceSetName: "cni-kindnet", resources }],
  });
}

describe("a ClusterResourceSet (P12)", () => {
  it("reads Healthy when ResourcesApplied is True and its binding applied every resource, Cluster by Cluster", () => {
    expect(statusWith(healthy.clusterResourceSet, [boundTo(healthy.binding)]).health).toEqual({
      health: "Healthy",
      restsOn: {
        form: "bindings",
        condition: expect.objectContaining({ type: "ResourcesApplied", status: "True" }),
        clusters: [
          {
            cluster: "freelens-capi-healthy",
            reached: undefined,
            resources: [
              {
                kind: "ConfigMap",
                name: "cni-kindnet",
                state: "applied",
                time: { state: "accepted", text: "2025-12-31T23:59:05Z", instant: Date.UTC(2025, 11, 31, 23, 59, 5) },
              },
            ],
          },
        ],
      },
      issues: [],
    });
  });

  it("reads Degraded when a binding has no entry for one of its resources, which the project sets True", () => {
    // The binding of healthy without the entry of the resource, as the project records a resource it skipped.
    expect(statusWith(healthy.clusterResourceSet, [boundTo(bindingWith([]))]).health).toMatchObject({
      health: "Degraded",
      issues: [
        {
          form: "resource",
          cluster: "freelens-capi-healthy",
          kind: "ConfigMap",
          name: "cni-kindnet",
          state: "missing",
        },
      ],
    });
  });

  it("reads Degraded when a binding records a resource that failed to apply", () => {
    // The binding of healthy with its entry changed to `applied` false.
    const failed = bindingWith([{ kind: "ConfigMap", name: "cni-kindnet", applied: false }]);

    expect(statusWith(healthy.clusterResourceSet, [boundTo(failed)]).health).toMatchObject({
      health: "Degraded",
      issues: [{ form: "resource", name: "cni-kindnet", state: "not applied" }],
    });
  });

  it("reads Unhealthy for the binding of a Cluster that cannot be reached yet, as the project says", () => {
    expect(statusWith(provisioning.clusterResourceSet, [boundTo(provisioning.binding)]).health).toMatchObject({
      health: "Unhealthy",
      restsOn: {
        form: "bindings",
        condition: { status: "False", reason: "InternalError" },
        clusters: [{ cluster: "freelens-capi-provisioning", resources: [{ name: "cni-kindnet", state: "missing" }] }],
      },
    });
  });

  it("reads Unhealthy in the tone of progress while that Cluster is in its first provisioning, and of its health after it", () => {
    // The Cluster of provisioning, and the same Cluster once its control plane is initialized: its
    // `ControlPlaneInitialized` changed to `True`.
    const initialized = withCondition(provisioning.cluster, "ControlPlaneInitialized", {
      status: "True",
      reason: "Initialized",
    });
    const bound = (cluster: ClusterObject) =>
      statusWith(provisioning.clusterResourceSet, [{ binding: provisioning.binding, cluster }]);

    expect(bound(provisioning.cluster)).toMatchObject({
      health: { health: "Unhealthy" },
      tone: { tone: "progress", setBy: { heldBy: { kind: "Cluster", name: "freelens-capi-provisioning" } } },
    });
    expect(bound(initialized)).toMatchObject({ health: { health: "Unhealthy" }, tone: { tone: "health" } });
  });

  it("reads Unhealthy for an InternalError with no such binding, in the tone of its health", () => {
    const status = statusWith(provisioning.clusterResourceSet, []);

    expect(status.health).toMatchObject({ health: "Unhealthy", restsOn: { clusters: [] }, issues: [] });
    expect(status.tone.tone).toBe("health");
    expect(status.notes).toEqual([]);
  });

  it("reads only the entries of its own name, in the bindings of its namespace", () => {
    const other = withSpec(healthy.binding, {
      bindings: [{ clusterResourceSetName: "another-set", resources: [] }],
    });

    expect(statusWith(healthy.clusterResourceSet, [boundTo(other)]).health).toMatchObject({
      health: "Healthy",
      restsOn: { clusters: [] },
    });
  });

  it("reads Unknown, with the note, when no binding holds an entry for it and it has no ResourcesApplied", () => {
    const status = statusWith(noStatus.clusterResourceSet, [boundTo(noStatus.binding)]);

    expect(status.health).toMatchObject({ health: "Unknown", restsOn: { form: "bindings", condition: undefined } });
    expect(status.notes).toEqual([{ code: "applied-to-no-cluster" }]);
  });

  it("rests on ResourcesApplied alone, with the note, when the view gave no bindings", () => {
    const status = statusWith(healthy.clusterResourceSet);

    expect(status.health).toEqual({
      health: "Healthy",
      restsOn: { form: "bindings", condition: expect.objectContaining({ status: "True" }), clusters: undefined },
      issues: [],
    });
    expect(status.notes).toEqual([{ code: "input-not-given", input: "bindings" }]);
    expect(statusWith(provisioning.clusterResourceSet).health.health).toBe("Unhealthy");
    expect(statusWith(noStatus.clusterResourceSet).notes).toEqual([{ code: "input-not-given", input: "bindings" }]);
  });

  it("reads Unknown a binding of the wrong type, and notes it", () => {
    const broken = withSpec(healthy.binding, { bindings: "cni-kindnet" });
    const status = statusWith(healthy.clusterResourceSet, [boundTo(broken)]);

    expect(status.health.health).toBe("Unknown");
    expect(status.notes).toEqual([{ code: "field-unreadable", field: "bindings.spec.bindings" }]);
  });

  it("honours only its own annotation of pause, and applies to a paused Cluster", () => {
    expect(statusOf(paused.clusterResourceSet, contextOf({ cluster: paused.cluster, bindings: [] })).freshness).toEqual(
      [],
    );
  });
});

// The ClusterResourceSet of healthy with the resources that a case names, each a ConfigMap but where it says a kind.
function setOf(...names: readonly (string | Record<string, string>)[]): KubeObjectData {
  return withSpec(healthy.clusterResourceSet, {
    resources: names.map((name) => (typeof name === "string" ? { kind: "ConfigMap", name } : name)),
  });
}

const TRIED = "2025-12-31T23:59:30Z";
const HASH = "sha256:the-hash-of-a-resource";

// What the result records for each resource in one Cluster, as `<kind> <name>: <state> <time>`.
function recordedOf(set: KubeObjectData, inputs: readonly BindingInput[]): string[][] {
  const { health } = statusWith(set, inputs);
  const clusters = health.health !== "none" && health.restsOn.form === "bindings" ? health.restsOn.clusters : undefined;

  return (clusters ?? []).map(({ resources }) =>
    resources.map(
      ({ kind, name, state, time }) =>
        `${kind} ${name}: ${state}, ${time.state === "accepted" ? time.text : `time ${time.state}`}`,
    ),
  );
}

describe("what a binding records for each resource (SPEC-0014, P5, P6)", () => {
  it("is one of five states, each with its time, those that the ClusterResourceSet names first", () => {
    const binding = bindingWith([
      { kind: "ConfigMap", name: "gone", applied: true, hash: HASH, lastAppliedTime: "2025-12-31T23:59:01Z" },
      { kind: "ConfigMap", name: "applied", applied: true, hash: HASH, lastAppliedTime: "2025-12-31T23:59:02Z" },
      { kind: "ConfigMap", name: "failed", applied: false, hash: HASH, lastAppliedTime: "2025-12-31T23:59:03Z" },
      { kind: "ConfigMap", name: "unread", applied: false, lastAppliedTime: "2025-12-31T23:59:04Z" },
    ]);

    expect(recordedOf(setOf("missing", "unread", "failed", "applied"), [boundTo(binding)])).toEqual([
      [
        "ConfigMap missing: missing, time absent",
        "ConfigMap unread: content not read, 2025-12-31T23:59:04Z",
        "ConfigMap failed: not applied, 2025-12-31T23:59:03Z",
        "ConfigMap applied: applied, 2025-12-31T23:59:02Z",
        "ConfigMap gone: no longer named, 2025-12-31T23:59:01Z",
      ],
    ]);
  });

  it.each([
    ["applied, with no hash", { applied: true }, "applied"],
    ["not applied, with a hash", { applied: false, hash: HASH }, "not applied"],
    ["not applied, with no hash", { applied: false }, "content not read"],
    ["not applied, with an empty hash, which is none", { applied: false, hash: "" }, "content not read"],
    ["not applied, with a hash that is no text, which is none", { applied: false, hash: 7 }, "content not read"],
  ])("reads the hash for whether it is there alone: %s", (_, entry, state) => {
    const binding = bindingWith([{ kind: "ConfigMap", name: "cni-kindnet", lastAppliedTime: TRIED, ...entry }]);

    expect(recordedOf(healthy.clusterResourceSet, [boundTo(binding)])).toEqual([
      [`ConfigMap cni-kindnet: ${state}, ${TRIED}`],
    ]);
  });

  it("never gives the hash", () => {
    const binding = bindingWith([
      { kind: "ConfigMap", name: "cni-kindnet", applied: true, hash: HASH },
      { kind: "ConfigMap", name: "failed", applied: false, hash: HASH },
      { kind: "ConfigMap", name: "gone", applied: false, hash: HASH },
    ]);
    const status = statusWith(setOf("cni-kindnet", "failed"), [boundTo(binding)]);

    expect(JSON.stringify(status)).toContain("no longer named");
    expect(JSON.stringify(status)).not.toContain("the-hash-of-a-resource");
  });

  it("keeps apart two resources of one name and of different kinds", () => {
    const binding = bindingWith([
      { kind: "Secret", name: "shared", applied: false, hash: HASH, lastAppliedTime: TRIED },
      { kind: "ConfigMap", name: "shared", applied: true, hash: HASH, lastAppliedTime: TRIED },
    ]);

    expect(recordedOf(setOf("shared", { kind: "Secret", name: "shared" }), [boundTo(binding)])).toEqual([
      [`ConfigMap shared: applied, ${TRIED}`, `Secret shared: not applied, ${TRIED}`],
    ]);
    expect(recordedOf(setOf("shared"), [boundTo(binding)])).toEqual([
      [`ConfigMap shared: applied, ${TRIED}`, `Secret shared: no longer named, ${TRIED}`],
    ]);
  });

  it("gives a time that is none of the calendar as unavailable, and reads the rest", () => {
    const binding = bindingWith([
      { kind: "ConfigMap", name: "cni-kindnet", applied: true, hash: HASH, lastAppliedTime: "2025-02-30T00:00:00Z" },
    ]);
    const { health } = statusWith(healthy.clusterResourceSet, [boundTo(binding)]);

    expect(health.health).toBe("Healthy");
    expect(recordedOf(healthy.clusterResourceSet, [boundTo(binding)])).toEqual([
      ["ConfigMap cni-kindnet: applied, time unavailable"],
    ]);
  });

  it("leaves out an entry that names no resource, and counts as no issue one that is no longer named", () => {
    const binding = bindingWith([
      { kind: "ConfigMap", name: "cni-kindnet", applied: true, hash: HASH, lastAppliedTime: TRIED },
      { kind: "ConfigMap", name: "gone", applied: false, hash: HASH, lastAppliedTime: TRIED },
      { kind: "ConfigMap", name: "gone-too", applied: "no", lastAppliedTime: TRIED },
      { kind: "ConfigMap", applied: false },
      { kind: 7, name: "no-kind", applied: false },
    ]);

    expect(recordedOf(healthy.clusterResourceSet, [boundTo(binding)])).toEqual([
      [
        `ConfigMap cni-kindnet: applied, ${TRIED}`,
        `ConfigMap gone: no longer named, ${TRIED}`,
        `ConfigMap gone-too: no longer named, ${TRIED}`,
      ],
    ]);
    expect(statusWith(healthy.clusterResourceSet, [boundTo(binding)]).health).toMatchObject({
      health: "Healthy",
      issues: [],
    });
  });

  it("counts a content that could not be read as an issue, not applied", () => {
    const binding = bindingWith([{ kind: "ConfigMap", name: "cni-kindnet", applied: false, lastAppliedTime: TRIED }]);

    expect(statusWith(healthy.clusterResourceSet, [boundTo(binding)]).health).toMatchObject({
      health: "Degraded",
      issues: [{ form: "resource", kind: "ConfigMap", name: "cni-kindnet", state: "not applied" }],
    });
  });
});

describe("a Cluster that the ClusterResourceSet does not reach now (SPEC-0014, P6)", () => {
  // Three resources in the binding: one missing, one not applied and one whose content could not be read.
  const set = setOf("missing", "failed", "unread");
  const binding = bindingWith([
    { kind: "ConfigMap", name: "failed", applied: false, hash: HASH, lastAppliedTime: TRIED },
    { kind: "ConfigMap", name: "unread", applied: false, lastAppliedTime: TRIED },
  ]);
  const elsewhere = withSpec(binding, { clusterName: "another-cluster" });

  it("holds no issue, and its result stays", () => {
    const status = statusWith(set, [{ binding, reached: false }]);

    expect(status.health).toMatchObject({
      health: "Healthy",
      issues: [],
      restsOn: { clusters: [{ cluster: "freelens-capi-healthy", reached: false }] },
    });
    expect(recordedOf(set, [{ binding, reached: false }])).toEqual([
      [
        "ConfigMap missing: missing, time absent",
        `ConfigMap failed: not applied, ${TRIED}`,
        `ConfigMap unread: content not read, ${TRIED}`,
      ],
    ]);
  });

  it.each([[true], [undefined]])("counts when the view says %s", (reached) => {
    const { health } = statusWith(set, [{ binding, reached }]);

    expect(health).toMatchObject({ health: "Degraded", restsOn: { clusters: [{ reached }] } });
    expect(health.health !== "none" && health.issues).toHaveLength(3);
  });

  it("counts the resources of the others alone", () => {
    const { health } = statusWith(set, [
      { binding, reached: false },
      { binding: elsewhere, reached: true },
    ]);

    expect(health).toMatchObject({
      health: "Degraded",
      issues: [
        { cluster: "another-cluster", name: "missing", state: "missing" },
        { cluster: "another-cluster", name: "failed", state: "not applied" },
        { cluster: "another-cluster", name: "unread", state: "not applied" },
      ],
    });
  });

  it("is still a Cluster that the ClusterResourceSet applied to", () => {
    // The ClusterResourceSet of no-status, with no condition, and an entry for it in a Cluster that it no longer
    // reaches.
    const { name } = noStatus.clusterResourceSet.metadata;
    const bound = withSpec(noStatus.binding, { bindings: [{ clusterResourceSetName: name, resources: [] }] });

    expect(statusWith(noStatus.clusterResourceSet, [{ binding: bound, reached: false }]).notes).toEqual([]);
  });
});

describe("what each binding records for a ClusterResourceSet, whatever its health (SPEC-0014, P2, P5)", () => {
  const { clusterResourceSet: set, binding } = healthy;
  const recorded = [
    {
      cluster: "freelens-capi-healthy",
      reached: true,
      resources: [
        {
          kind: "ConfigMap",
          name: "cni-kindnet",
          state: "applied",
          time: expect.objectContaining({ state: "accepted" }),
        },
      ],
    },
  ];

  it("is what the health rests on", () => {
    const bindings = [{ binding, reached: true }];
    const { health } = statusWith(set, bindings);

    expect(appliedToClustersOf(set, bindings)).toEqual(recorded);
    expect(health).toMatchObject({ health: "Healthy", restsOn: { clusters: appliedToClustersOf(set, bindings) } });
  });

  it("is given for a ClusterResourceSet that is deleting, which has no health", () => {
    const deleting = { ...set, metadata: { ...set.metadata, deletionTimestamp: "2025-12-31T23:59:00Z" } };

    expect(statusWith(deleting, [{ binding, reached: true }]).health).toEqual({ health: "none", because: "deleting" });
    expect(appliedToClustersOf(deleting, [{ binding, reached: true }])).toEqual(recorded);
  });

  it("leaves out a binding with no entry for it, and is none for a ClusterResourceSet with no name", () => {
    expect(appliedToClustersOf(set, [{ binding: withSpec(binding, { bindings: [] }) }])).toEqual([]);
    expect(appliedToClustersOf({ ...set, metadata: {} } as KubeObjectData, [{ binding }])).toEqual([]);
  });

  it.each<[string, KubeObjectData, ClusterResourceSetBindingObject]>([
    ["a spec that is no object", { ...set, spec: "none" } as unknown as KubeObjectData, binding],
    ["resources that are no list", withSpec(set, { resources: "cni-kindnet" }), binding],
    ["a binding whose entries are no list", set, withSpec(binding, { bindings: "cni-kindnet" })],
  ])("is not known with %s", (_, of, bound) => {
    expect(appliedToClustersOf(of, [{ binding: bound }])).toBeUndefined();
  });
});

describe("a ClusterResourceSetBinding", () => {
  it("has no health, since what it records is in its spec", () => {
    expect(statusOf(healthy.binding, contextOf()).health).toEqual({ health: "none", because: "no status" });
  });
});

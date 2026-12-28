// The rules of a ClusterClass and of an ExtensionConfig (SPEC-0003, "Tests", "Unit", and "The rule of each kind",
// ClusterClass and ExtensionConfig; P8; SPEC-0001, R2.33 to R2.37): what sums each up, what makes it Degraded, an
// older generation, which is a mark and, for a class, says that the topology of its Clusters is held, and the pause
// that each honours from its own annotation alone. The ClusterClass comes from the fixtures of SPEC-0002
// (test/status-objects.ts); the ExtensionConfig is an object of this file, written from the schema of the release, since
// no captured set has one: the kind has no namespace. And its mark CA not injected (SPEC-0015, P12).

import { describe, expect, it } from "vitest";
import {
  contextOf,
  healthy,
  noStatus,
  paused,
  withCondition,
  withMetadata,
  withoutCondition,
  withSpec,
  withStatus,
  withThirdPartyCondition,
} from "../../../test/status-objects";
import { acceptsClusters, conditionsOf, statusOf } from "./index";

import type { KubeObjectData } from "./index";

function statusIn(object: KubeObjectData) {
  return statusOf(object, contextOf());
}

const extensionConfig = {
  apiVersion: "runtime.cluster.x-k8s.io/v1beta2",
  kind: "ExtensionConfig",
  metadata: { name: "test-extension", generation: 1, creationTimestamp: "2025-12-31T23:58:00Z" },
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
      {
        type: "Paused",
        status: "False",
        observedGeneration: 1,
        lastTransitionTime: "2025-12-31T23:58:05Z",
        reason: "NotPaused",
        message: "",
      },
    ],
  },
};

describe("a ClusterClass", () => {
  it("reads Healthy when VariablesReady is True and RefVersionsUpToDate is not an issue", () => {
    expect(statusIn(healthy.clusterClass)).toMatchObject({
      health: { health: "Healthy", restsOn: { form: "condition", type: "VariablesReady" }, issues: [] },
      freshness: [],
      phase: undefined,
      notes: [],
    });
  });

  it("reads Degraded from RefVersionsUpToDate", () => {
    // The class of healthy whose templates do not use the latest version of their kinds.
    const outdated = withCondition(healthy.clusterClass, "RefVersionsUpToDate", {
      status: "False",
      reason: "RefVersionsNotUpToDate",
    });

    expect(statusIn(outdated).health).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "RefVersionsUpToDate" }],
    });
  });

  it("reads Degraded from a condition of a third party that is False, which VariablesReady leaves out (H1)", () => {
    expect(statusIn(withThirdPartyCondition(healthy.clusterClass)).health).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "example.com/BackupReady" }],
    });
  });

  it("reads Unhealthy when VariablesReady is False, and Unknown while it is missing or Unknown", () => {
    const failed = withCondition(healthy.clusterClass, "VariablesReady", {
      status: "False",
      reason: "VariableDiscoveryFailed",
    });

    expect(statusIn(failed).health.health).toBe("Unhealthy");
    expect(statusIn(withoutCondition(healthy.clusterClass, "VariablesReady")).health.health).toBe("Unknown");
    expect(statusIn(withCondition(healthy.clusterClass, "VariablesReady", { status: "Unknown" })).health.health).toBe(
      "Unknown",
    );
    expect(statusIn(noStatus.clusterClass).health.health).toBe("Unknown");
  });

  it("says on its mark Paused that the topology of its Clusters is held while its generation is not observed (P8)", () => {
    // The class of healthy paused by its own annotation, which it honours; then with its spec changed while it is
    // paused, its generation raised.
    const pausedClass = withMetadata(healthy.clusterClass, { annotations: { "cluster.x-k8s.io/paused": "" } });

    expect(statusIn(pausedClass).freshness).toEqual([{ cause: "Paused", since: undefined, topologiesHeld: false }]);
    expect(statusIn(withMetadata(pausedClass, { generation: 2 })).freshness).toEqual([
      { cause: "Paused", since: undefined, topologiesHeld: true },
    ]);
  });

  it("keeps its health with an older generation, and marks that the topology of its Clusters is held (P8)", () => {
    // The class of healthy after a change of its spec that its controller has not observed: its generation raised.
    const changed = statusIn(withMetadata(healthy.clusterClass, { generation: 2 }));

    expect(changed.health.health).toBe("Healthy");
    expect(changed.freshness).toEqual([
      { cause: "Older generation", generation: 2, observedGeneration: 1, topologiesHeld: true },
    ]);
  });

  it("follows no pause of its Clusters, and reports Paused False when they are paused", () => {
    expect(statusOf(paused.clusterClass, contextOf({ cluster: paused.cluster })).freshness).toEqual([]);
  });
});

describe("an ExtensionConfig", () => {
  it("reads Healthy when Discovered is True", () => {
    expect(statusIn(extensionConfig)).toMatchObject({
      health: { health: "Healthy", restsOn: { form: "condition", type: "Discovered" }, issues: [] },
      freshness: [],
      phase: undefined,
    });
  });

  it("reads Unhealthy when Discovered is False, and Unknown while it is missing or it has no status", () => {
    const failed = withCondition(extensionConfig, "Discovered", { status: "False", reason: "NotDiscovered" });

    expect(statusIn(failed).health.health).toBe("Unhealthy");
    expect(statusIn(withoutCondition(extensionConfig, "Discovered")).health.health).toBe("Unknown");
    expect(statusIn({ ...extensionConfig, status: undefined }).health.health).toBe("Unknown");
  });

  it("is made Degraded by none of its own conditions, and by a condition of a third party (H1)", () => {
    const another = withStatus(extensionConfig, {
      conditions: [
        ...extensionConfig.status.conditions,
        {
          type: "example.com/HandlersReady",
          status: "False",
          reason: "NotReady",
          message: "",
          lastTransitionTime: "2025-12-31T23:58:20Z",
        },
      ],
    });

    expect(statusIn(extensionConfig).health).toMatchObject({ health: "Healthy", issues: [] });
    expect(statusIn(another).health).toMatchObject({
      health: "Degraded",
      issues: [{ form: "condition", type: "example.com/HandlersReady" }],
    });
  });

  it("marks a change of its spec that Discovered has not observed, from the generation of that condition", () => {
    const changed = statusIn(withMetadata(extensionConfig, { generation: 3 }));

    expect(changed.health.health).toBe("Healthy");
    expect(changed.freshness).toEqual([
      { cause: "Older generation", generation: 3, observedGeneration: 1, topologiesHeld: false },
    ]);
  });
});

describe("the mark CA not injected of an ExtensionConfig (SPEC-0015, P12)", () => {
  const SECRET = "freelens-capi/test-extension-ca";
  const INJECT_CA = "runtime.cluster.x-k8s.io/inject-ca-from-secret";
  // The object with the annotation, and the bundle that a case gives it.
  const asking = (
    bundle: Record<string, unknown> = {},
    annotations: Record<string, unknown> = { [INJECT_CA]: SECRET },
  ) =>
    withSpec(withMetadata(extensionConfig, { annotations }), {
      clientConfig: { service: { namespace: "freelens-capi", name: "test-extension" }, ...bundle },
    }) as KubeObjectData;
  const marksOf = (object: KubeObjectData) => statusIn(object).freshness;

  it("stands with the Secret as the annotation names it, with no bundle, an empty one or no endpoint", () => {
    const mark = [{ cause: "CA not injected", secret: SECRET }];

    expect(marksOf(asking())).toEqual(mark);
    expect(marksOf(asking({ caBundle: "" }))).toEqual(mark);
    expect(marksOf(withSpec(asking(), { clientConfig: undefined }))).toEqual(mark);
  });

  it.each(["", "no-namespace", "/"])("stands too for an annotation of another form, as written: %j", (secret) => {
    expect(marksOf(asking({}, { [INJECT_CA]: secret }))).toEqual([{ cause: "CA not injected", secret }]);
  });

  it("does not stand with a bundle, nor without the annotation", () => {
    expect(marksOf(asking({ caBundle: "LS0t" }))).toEqual([]);
    expect(marksOf(asking({}, {}))).toEqual([]);
    expect(marksOf(asking({}, { "example.com/inject-ca-from-secret": SECRET }))).toEqual([]);
  });

  it("does not stand while the object is paused, by its condition or by its annotation", () => {
    const byCondition = withCondition(asking(), "Paused", { status: "True", reason: "Paused" });
    const byAnnotation = asking({}, { [INJECT_CA]: SECRET, "cluster.x-k8s.io/paused": "" });

    expect(marksOf(byCondition).map((mark) => mark.cause)).toEqual(["Paused"]);
    expect(marksOf(byAnnotation).map((mark) => mark.cause)).toEqual(["Paused"]);
  });

  it("stands next to an older generation, after it", () => {
    expect(marksOf(withMetadata(asking(), { generation: 3 })).map((mark) => mark.cause)).toEqual([
      "Older generation",
      "CA not injected",
    ]);
  });

  it("changes neither the health nor the conditions, Discovered True, False or not written", () => {
    const without = asking({}, {});

    for (const change of [
      (object: KubeObjectData) => object,
      (object: KubeObjectData) => withCondition(object, "Discovered", { status: "False", reason: "NotDiscovered" }),
      (object: KubeObjectData) => ({ ...object, status: undefined }),
    ]) {
      const [marked, plain] = [change(asking()), change(without)];

      expect(marksOf(marked).map((mark) => mark.cause)).toEqual(["CA not injected"]);
      expect(marksOf(plain)).toEqual([]);
      expect(statusIn(marked).health).toEqual(statusIn(plain).health);
      expect(statusIn(marked).activities).toEqual(statusIn(plain).activities);
      expect(conditionsOf(marked, contextOf())).toEqual(conditionsOf(plain, contextOf()));
    }
    expect(statusIn(asking()).health.health).toBe("Healthy");
  });

  it("does not stand, and the field is noted once, when the annotation, the bundle or the endpoint cannot be read", () => {
    for (const [object, field] of [
      [asking({}, { [INJECT_CA]: 5 }), "metadata.annotations"],
      [withMetadata(asking(), { annotations: "annotations" }), "metadata.annotations"],
      [asking({ caBundle: 5 }), "spec.clientConfig"],
      [withSpec(asking(), { clientConfig: "endpoint" }), "spec.clientConfig"],
    ] as const) {
      expect(marksOf(object)).toEqual([]);
      expect(statusIn(object).notes).toEqual([{ code: "field-unreadable", field }]);
    }
  });

  it("is of an ExtensionConfig alone: a ClusterClass with the same annotation has none", () => {
    expect(marksOf(withMetadata(healthy.clusterClass, { annotations: { [INJECT_CA]: SECRET } }))).toEqual([]);
  });
});

// SPEC-0024, F9: what the webhook of Cluster asks of a class before it checks a new Cluster against it.
describe("whether a class accepts Clusters that are checked against it", () => {
  const { clusterClass } = healthy;
  const ready = (changes: Record<string, unknown>) => withCondition(clusterClass, "VariablesReady", changes);

  it("does with VariablesReady True, and the status of its generation", () => {
    expect(acceptsClusters(clusterClass)).toEqual({ accepts: true });
  });

  it("does with VariablesReady Unknown, as the webhook does", () => {
    expect(acceptsClusters(ready({ status: "Unknown" }))).toEqual({ accepts: true });
  });

  it("looks at no other condition", () => {
    expect(acceptsClusters(withCondition(clusterClass, "RefVersionsUpToDate", { status: "False" }))).toEqual({
      accepts: true,
    });
    expect(acceptsClusters(withThirdPartyCondition(clusterClass))).toEqual({ accepts: true });
  });

  it("does not with VariablesReady False, with the message when it has one", () => {
    const failed = { status: "False", reason: "VariableDiscoveryFailed" };

    expect(acceptsClusters(ready({ ...failed, message: "the extension did not answer" }))).toStrictEqual({
      accepts: false,
      cause: "not-ready",
      message: "the extension did not answer",
    });
    expect(acceptsClusters(ready({ ...failed, message: "" }))).toStrictEqual({ accepts: false, cause: "not-ready" });
    expect(acceptsClusters(ready({ ...failed, message: undefined }))).toStrictEqual({
      accepts: false,
      cause: "not-ready",
    });
  });

  it.each([
    ["no such condition", withoutCondition(clusterClass, "VariablesReady")],
    ["no conditions", withStatus(clusterClass, { conditions: undefined })],
    ["conditions that cannot be read", withStatus(clusterClass, { conditions: "conditions" })],
  ])("does not with %s", (_what, object) => {
    expect(acceptsClusters(object)).toStrictEqual({ accepts: false, cause: "not-ready" });
  });

  it.each([
    ["missing, with the whole of it", noStatus.clusterClass],
    ["older", withMetadata(clusterClass, { generation: 2 })],
    ["missing", withStatus(clusterClass, { observedGeneration: undefined })],
    ["not a number", withStatus(clusterClass, { observedGeneration: "1" })],
    ["of an object with no generation", withMetadata(clusterClass, { generation: undefined })],
    [
      "missing, as that of the object is",
      withMetadata(withStatus(clusterClass, { observedGeneration: undefined }), { generation: undefined }),
    ],
  ])("does not with a status whose generation is %s", (_what, object) => {
    expect(acceptsClusters(object)).toStrictEqual({ accepts: false, cause: "older-status" });
  });

  it("says first that the status is older, whose message can be of the class before its last change", () => {
    const both = withMetadata(ready({ status: "False", message: "why" }), { generation: 2 });

    expect(acceptsClusters(both)).toStrictEqual({ accepts: false, cause: "older-status" });
  });
});

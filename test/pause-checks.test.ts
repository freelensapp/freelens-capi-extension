/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions expect of the pause of a Cluster (SPEC-0019, "Tests"), with no cluster: the PATCH of each action from
// the forms of the pause, what a step may change, the row "Paused objects" read from its text, and the objects of the
// steps, on the files of the fixtures.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, creationLevels } from "../e2e/scripts/fixtures.mts";
import {
  changedBesidePause,
  clusterPath,
  conditionWords,
  countedObjects,
  deploymentLike,
  expectedPausePatch,
  formsOf,
  namesOf,
  PAUSED_ANNOTATION,
  pausedConditionOf,
  pausedRowOf,
  pauseObjects,
  pausePolicyObjects,
  requestsOfPause,
  STEP_CLUSTERS,
  withPaused,
  writtenLines,
} from "../integration/__tests__/pause-checks";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

type Fields = Record<string, any>;

const NAMESPACE = "freelens-capi-pause";
const UID = { op: "test", path: "/metadata/uid", value: "uid-1" };
const ANNOTATION = "/metadata/annotations/cluster.x-k8s.io~1paused";

// A Cluster with the forms given: `annotations` whole, as the API server has them.
function clusterWith(paused?: boolean, annotations?: Record<string, string>): KubeObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: {
      name: "md",
      namespace: "default",
      uid: "uid-1",
      labels: { cni: "kindnet" },
      ...(annotations === undefined ? {} : { annotations }),
    },
    spec: { ...(paused === undefined ? {} : { paused }), topology: { version: "v1.37.0" } },
  };
}

const byAnnotation = (value: string) => ({ [PAUSED_ANNOTATION]: value });

function objectOf(objects: readonly KubeObject[], kind: string, name?: string): KubeObject {
  const found = objects.find((each) => each.kind === kind && (name === undefined || each.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""}`);
  return found;
}

describe("the PATCH of an action on the pause (SPEC-0019, The requests)", () => {
  it("pauses by the field alone: tested with null and added where it is not set, tested with false and replaced where it is false", () => {
    expect(expectedPausePatch("pause", clusterWith())).toEqual([
      UID,
      { op: "test", path: "/spec/paused", value: null },
      { op: "add", path: "/spec/paused", value: true },
    ]);
    expect(expectedPausePatch("pause", clusterWith(false, byAnnotation("")))).toEqual([
      UID,
      { op: "test", path: "/spec/paused", value: false },
      { op: "replace", path: "/spec/paused", value: true },
    ]);
  });

  it("resumes by the field, with the annotation tested with null only where the Cluster has annotations", () => {
    const removal = [
      { op: "test", path: "/spec/paused", value: true },
      { op: "remove", path: "/spec/paused" },
    ];

    expect(expectedPausePatch("resume", clusterWith(true))).toEqual([UID, ...removal]);
    expect(expectedPausePatch("resume", clusterWith(true, { other: "x" }))).toEqual([
      UID,
      { op: "test", path: ANNOTATION, value: null },
      ...removal,
    ]);
  });

  it("resumes by the annotation, an empty one too, with the field tested as it is", () => {
    for (const [paused, value] of [
      [undefined, null],
      [false, false],
    ] as const) {
      expect(expectedPausePatch("resume", clusterWith(paused, byAnnotation("")))).toEqual([
        UID,
        { op: "test", path: "/spec/paused", value },
        { op: "test", path: ANNOTATION, value: "" },
        { op: "remove", path: ANNOTATION },
      ]);
    }
  });

  it("resumes by both with the two tests before the two removals", () => {
    expect(expectedPausePatch("resume", clusterWith(true, byAnnotation("by-hand")))).toEqual([
      UID,
      { op: "test", path: "/spec/paused", value: true },
      { op: "test", path: ANNOTATION, value: "by-hand" },
      { op: "remove", path: "/spec/paused" },
      { op: "remove", path: ANNOTATION },
    ]);
  });

  it("expects no write that would change nothing", () => {
    expect(() => expectedPausePatch("pause", clusterWith(true))).toThrow("md is paused by its field already");
    expect(() => expectedPausePatch("resume", clusterWith(false, { other: "x" }))).toThrow("Nothing pauses md");
  });

  it("names the question about the permission, then the one PATCH, each at its path with no query", () => {
    const [review, patch, ...rest] = requestsOfPause("pause", clusterWith());

    expect(rest).toEqual([]);
    expect(review).toEqual({
      method: "POST",
      path: "/api-kube/apis/authorization.k8s.io/v1/selfsubjectaccessreviews",
      query: "",
      body: {
        apiVersion: "authorization.k8s.io/v1",
        kind: "SelfSubjectAccessReview",
        spec: {
          resourceAttributes: {
            verb: "patch",
            group: "cluster.x-k8s.io",
            resource: "clusters",
            namespace: "default",
            name: "md",
          },
        },
      },
    });
    expect(patch).toEqual({
      method: "PATCH",
      path: "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md",
      query: "",
      body: expectedPausePatch("pause", clusterWith()),
    });
    expect(clusterPath(clusterWith())).toBe("/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md");
  });

  it("says each field that is written, before and after", () => {
    expect(writtenLines("pause", clusterWith())).toEqual(["spec.paused: not set -> true"]);
    expect(writtenLines("pause", clusterWith(false))).toEqual(["spec.paused: false -> true"]);
    expect(writtenLines("resume", clusterWith(true, byAnnotation("by-hand")))).toEqual([
      "spec.paused: true -> not set",
      "metadata.annotations[cluster.x-k8s.io/paused]: by-hand -> not set",
    ]);
    expect(writtenLines("resume", clusterWith(false, byAnnotation("by-hand")))).toEqual([
      "metadata.annotations[cluster.x-k8s.io/paused]: by-hand -> not set",
    ]);
    // Any value pauses, the empty one too, and the view does not say it as "not set".
    expect(writtenLines("resume", clusterWith(false, byAnnotation("")))).toEqual([
      'metadata.annotations[cluster.x-k8s.io/paused]: "" -> not set',
    ]);
  });
});

describe("what a step may change of a Cluster (SPEC-0019, P1)", () => {
  it("is the two forms of the pause, and what the API server counts for itself", () => {
    const before = clusterWith();
    const after = clusterWith(true, byAnnotation(""));

    after.metadata.generation = 2;
    after.metadata.resourceVersion = "9";
    after.metadata.managedFields = [{ manager: "Freelens" }];
    after.status = { observedGeneration: 1 };
    expect(changedBesidePause(before, after)).toEqual([]);
    expect(formsOf(before)).toEqual({ field: null, annotation: null });
    expect(formsOf(after)).toEqual({ field: true, annotation: "" });
    expect(formsOf(clusterWith(false))).toEqual({ field: false, annotation: null });
  });

  it("takes the order of the keys for no change", () => {
    const before = clusterWith();
    const after = clusterWith();

    (before.spec as Fields).topology = { version: "v1.37.0", classRef: { name: "quick-start" } };
    (after.spec as Fields).topology = { classRef: { name: "quick-start" }, version: "v1.37.0" };
    expect(changedBesidePause(before, after)).toEqual([]);
  });

  it("is nothing else of the spec or of the metadata, each named", () => {
    const after = clusterWith(true, { other: "x" });

    (after.spec as Fields).topology.version = "v1.38.0";
    (after.spec as Fields).controlPlaneEndpoint = { host: "h" };
    after.metadata = {
      ...after.metadata,
      uid: "uid-2",
      labels: {},
      finalizers: ["f"],
      deletionTimestamp: "2026-01-01T00:00:00Z",
      ownerReferences: [{ apiVersion: "v1", kind: "K", name: "n" }],
    };
    expect([...changedBesidePause(clusterWith(), after)].sort()).toEqual([
      "metadata.annotations changed",
      "metadata.deletionTimestamp changed",
      "metadata.finalizers changed",
      "metadata.labels changed",
      "metadata.ownerReferences changed",
      "metadata.uid changed",
      "spec.controlPlaneEndpoint changed",
      "spec.topology changed",
    ]);
  });
});

describe("the row Paused objects, from its text (SPEC-0019, P6)", () => {
  const NOTHING = { still: [], notYet: [], doNotSay: [], treeCounts: false };

  it("is its numbers and the objects of each sentence, however its lines are joined", () => {
    expect(pausedRowOf("Paused objects11 of 11 say that they are paused.")).toEqual({ ...NOTHING, said: 11, all: 11 });
    for (const between of ["", " ", "\n"]) {
      expect(
        pausedRowOf(
          [
            "9 of 11 say that they are paused.",
            "Not yet: Machine md-cp-2, Machine md-cp-1.",
            "2 do not say: DevCluster md, DevMachine md-1.",
            "The tree counts every object.",
          ].join(between),
        ),
      ).toEqual({
        said: 9,
        all: 11,
        still: [],
        notYet: ["Machine md-cp-1", "Machine md-cp-2"],
        doNotSay: ["DevCluster md", "DevMachine md-1"],
        treeCounts: true,
      });
    }
    expect(pausedRowOf("1 of 2 say that they are paused. 1 does not say: DevCluster md.")).toEqual({
      ...NOTHING,
      said: 1,
      all: 2,
      doNotSay: ["DevCluster md"],
    });
  });

  it("tells who still says it after the resume, and is none while a kind loads", () => {
    expect(pausedRowOf("2 of 11 still say that they are paused: Machine md-cp-2, Machine md-cp-1.")).toEqual({
      ...NOTHING,
      said: 2,
      all: 11,
      still: ["Machine md-cp-1", "Machine md-cp-2"],
    });
    expect(pausedRowOf("Paused objects")).toBeUndefined();
  });

  it("counts 9 objects of healthy in the list and 15 in the tree, 8 and 12 of paused, each of paused saying it and none of healthy", () => {
    for (const [state, list, tree, said] of [
      ["healthy", 9, 15, "False"],
      ["paused", 8, 12, "True"],
    ] as const) {
      const objects = fixtureSet(state) as KubeObject[];
      const inTree = countedObjects(objects, STEP_CLUSTERS[state], "tree");

      expect(countedObjects(objects, STEP_CLUSTERS[state], "list"), state).toHaveLength(list);
      expect(inTree, state).toHaveLength(tree);
      expect([...new Set(inTree.map(pausedConditionOf))], state).toEqual([said]);
    }
  });

  it("counts the objects of its own Cluster alone, by the label or by the name in the spec, each named by its kind", () => {
    const machine = (name: string, labels: Record<string, string>, clusterName?: string): KubeObject => ({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Machine",
      metadata: { name, labels },
      spec: { clusterName },
    });

    expect(
      namesOf(
        countedObjects(
          [
            machine("m-2", { "cluster.x-k8s.io/cluster-name": "md" }),
            machine("m-1", {}, "md"),
            machine("m-3", { "cluster.x-k8s.io/cluster-name": "other" }, "other"),
          ],
          "md",
          "list",
        ),
      ),
    ).toEqual(["Machine m-1", "Machine m-2"]);
  });
});

describe("the condition Paused that a step writes (SPEC-0019, D1)", () => {
  const machine = objectOf(fixtureSet("healthy") as KubeObject[], "Machine");

  it("changes that condition alone", () => {
    const written = withPaused(machine, "True", "2026-01-01T00:00:00Z");
    const was = (machine.status as Fields).conditions as Fields[];

    expect(written).toHaveLength(was.length);
    expect(written.filter((each, index) => each !== was[index])).toEqual([
      expect.objectContaining({
        type: "Paused",
        status: "True",
        reason: "Paused",
        lastTransitionTime: "2026-01-01T00:00:00Z",
      }),
    ]);
    expect(conditionWords({ ...machine, status: { conditions: written } }, "Paused")).toBe("True Paused");
    expect(conditionWords(machine, "Paused")).toBe("False NotPaused");
  });

  it("is refused on an object that has none", () => {
    expect(() => withPaused({ ...machine, status: {} }, "True", "")).toThrow("has no condition Paused");
    expect(conditionWords({ ...machine, status: undefined }, "Paused")).toBe("none");
  });
});

describe("the objects of the steps (SPEC-0019, D1 to D3, R2)", () => {
  const objects = pauseObjects(
    [fixtureSet("healthy"), fixtureSet("paused"), fixtureSet("deleting")] as KubeObject[][],
    NAMESPACE,
  );

  it("are the three Clusters in one namespace that a session may fill, each object once, the first set giving the shared ones", () => {
    const keys = objects.map(({ kind, metadata }) => `${kind}/${metadata.name}`);

    expect(ownNamespaceProblem(NAMESPACE)).toBeUndefined();
    expect(new Set(keys).size).toBe(keys.length);
    expect(objects.filter(({ metadata }) => metadata.namespace !== NAMESPACE)).toEqual([]);
    expect(
      objects
        .filter(({ kind }) => kind === "Cluster")
        .map(({ metadata }) => metadata.name)
        .sort(),
    ).toEqual(Object.values(STEP_CLUSTERS).sort());

    const first = pauseObjects([[clusterWith(true)], [clusterWith()]], NAMESPACE);

    expect(first.map(formsOf)).toEqual([{ field: true, annotation: null }]);
  });

  it("can be applied: every owner is among them, and the Cluster of deleting is deleted there", () => {
    const plans = objects.map((object) => applyPlan(object, 0));

    expect(creationLevels(plans.map(({ create }) => create)).flat()).toHaveLength(objects.length);
    expect(plans.filter(({ deleting }) => deleting).map(({ key }) => key)).toContainEqual(
      expect.stringContaining(STEP_CLUSTERS.deleting),
    );
    expect(
      plans.find(({ create }) => create.kind === "Cluster" && create.metadata.name === STEP_CLUSTERS.deleting),
    ).toMatchObject({
      deleting: true,
    });
  });

  it("make a MachineDeployment of 1 replica from another, whose Machines are its own and not of the first", () => {
    const source = objectOf(fixtureSet("without-topology") as KubeObject[], "MachineDeployment");
    const made = deploymentLike(source, "hook");
    const spec = made.spec as Fields;

    expect(JSON.stringify([made.metadata, spec.selector, spec.template.metadata])).not.toContain(source.metadata.name);
    expect(made.metadata.name).toBe("hook");
    expect(Object.keys(made.metadata).sort()).toEqual(["labels", "name", "namespace"]);
    expect(made.status).toBeUndefined();
    expect(spec.replicas).toBe(1);
    expect(spec.selector.matchLabels["cluster.x-k8s.io/deployment-name"]).toBe("hook");
    expect(spec.template.metadata.labels).toMatchObject(spec.selector.matchLabels);
    expect(spec.template.spec).toEqual((source.spec as Fields).template.spec);
    // That of a topology has no label of its own name in its selector.
    expect(() => deploymentLike(objectOf(objects, "MachineDeployment"), "hook")).toThrow("does not hold its name");
  });

  it("have a policy that refuses the field on one Cluster of their namespace alone", () => {
    const [policy, binding] = pausePolicyObjects(NAMESPACE, STEP_CLUSTERS.healthy);
    const [rule] = (policy.spec as Fields).matchConstraints.resourceRules;

    expect(rule).toMatchObject({ resources: ["clusters"], resourceNames: [STEP_CLUSTERS.healthy] });
    expect((binding.spec as Fields).policyName).toBe(policy.metadata.name);
    expect((binding.spec as Fields).matchResources.namespaceSelector.matchLabels).toEqual({
      "kubernetes.io/metadata.name": NAMESPACE,
    });
  });
});

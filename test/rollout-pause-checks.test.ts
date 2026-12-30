/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions expect of the pause of the rollouts of a MachineDeployment (SPEC-0019, "Tests", D4, D5 and R3), with no
// cluster: the request of each action from the field, what a step may change, the words of the Machines, and the objects of
// the step on the real project, on the files of the fixtures.

import { describe, expect, it } from "vitest";
import { deploymentLike } from "../integration/__tests__/pause-checks";
import {
  changedBesideRollouts,
  healthCheckFor,
  patchOfRollouts,
  pathOfRollouts,
  requestsOfRollouts,
  resumeLineOf,
  reviewOfRollouts,
  rolloutsFieldOf,
  templateCopy,
  withTemplate,
  writtenRollouts,
} from "../integration/__tests__/rollout-pause-checks";
import { ROLLOUT_PAUSE_WORDS } from "../src/common/views/words";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

const UID = { op: "test", path: "/metadata/uid", value: "uid-1" };
const PATH = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinedeployments/md-0";

function deploymentWith(paused?: boolean): KubeObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachineDeployment",
    metadata: { name: "md-0", namespace: "default", uid: "uid-1", generation: 1, labels: { of: "md" } },
    spec: { ...(paused === undefined ? {} : { paused }), replicas: 3, template: { spec: { version: "v1.37.0" } } },
  };
}

function objectOf(state: string, kind: string, name?: string): KubeObject {
  const found = fixtureSet(state).find(
    (each) => each.kind === kind && (name === undefined || each.metadata.name === name),
  );

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in ${state}`);
  return found as KubeObject;
}

describe("the request of an action on the rollouts (SPEC-0019, P7, The requests)", () => {
  it("pauses by the field, tested with null and added where it is not set, tested with false and replaced where it is false", () => {
    expect(patchOfRollouts("pause", deploymentWith())).toEqual([
      UID,
      { op: "test", path: "/spec/paused", value: null },
      { op: "add", path: "/spec/paused", value: true },
    ]);
    expect(patchOfRollouts("pause", deploymentWith(false))).toEqual([
      UID,
      { op: "test", path: "/spec/paused", value: false },
      { op: "replace", path: "/spec/paused", value: true },
    ]);
    expect(() => patchOfRollouts("pause", deploymentWith(true))).toThrow("paused by its field already");
  });

  it("resumes by taking the field away, with no test of an annotation, on an object that has annotations too", () => {
    const object = deploymentWith(true);

    object.metadata.annotations = { "cluster.x-k8s.io/paused": "" };
    expect(patchOfRollouts("resume", object)).toEqual([
      UID,
      { op: "test", path: "/spec/paused", value: true },
      { op: "remove", path: "/spec/paused" },
    ]);
    for (const field of [undefined, false]) {
      expect(() => patchOfRollouts("resume", deploymentWith(field)), String(field)).toThrow("Nothing pauses");
    }
  });

  it("asks once whether the account may patch the MachineDeployment, then sends the one PATCH to it", () => {
    const object = deploymentWith();

    expect(pathOfRollouts(object)).toBe(PATH);
    expect(reviewOfRollouts(object).body).toMatchObject({
      kind: "SelfSubjectAccessReview",
      spec: {
        resourceAttributes: {
          verb: "patch",
          group: "cluster.x-k8s.io",
          resource: "machinedeployments",
          namespace: "default",
          name: "md-0",
        },
      },
    });
    expect(requestsOfRollouts("pause", object)).toEqual([
      reviewOfRollouts(object),
      { method: "PATCH", path: `/api-kube${PATH}`, query: "", body: patchOfRollouts("pause", object) },
    ]);
  });

  it("says what is written from the field that is there, and not set for one that is not", () => {
    expect(writtenRollouts("pause", deploymentWith())).toBe("spec.paused: not set -> true");
    expect(writtenRollouts("pause", deploymentWith(false))).toBe("spec.paused: false -> true");
    expect(writtenRollouts("resume", deploymentWith(true))).toBe("spec.paused: true -> not set");
  });
});

describe("a MachineDeployment read back", () => {
  it("has the field, or none, and never takes false for none", () => {
    expect([undefined, false, true].map((field) => rolloutsFieldOf(deploymentWith(field)))).toEqual([
      null,
      false,
      true,
    ]);
  });

  it("differs from before by the field alone: any other change of the spec or of the metadata is named, its own annotation of the pause too, and the counts of the API server are not", () => {
    const [before, after] = [deploymentWith(), deploymentWith(true)];

    after.metadata.generation = 2;
    after.metadata.resourceVersion = "2";
    after.status = { replicas: 1 };
    expect(changedBesideRollouts(before, after)).toEqual([]);
    expect(changedBesideRollouts(before, { ...after, spec: { ...after.spec, replicas: 2 } })).toEqual([
      "spec.replicas changed",
    ]);
    expect(
      changedBesideRollouts(before, { ...after, metadata: { ...after.metadata, labels: { of: "another" } } }),
    ).toEqual(["metadata.labels changed"]);
    expect(
      changedBesideRollouts(before, {
        ...after,
        metadata: { ...after.metadata, annotations: { "cluster.x-k8s.io/paused": "" } },
      }),
    ).toEqual(["the annotation of the pause changed"]);
  });
});

describe("what Resume rollouts says of the Machines", () => {
  const counted = (upToDateReplicas: number | undefined, replicas: number | undefined, generation = 1): KubeObject => {
    const object = deploymentWith(true);

    object.metadata.generation = generation;
    object.status = {
      observedGeneration: 1,
      ...(replicas === undefined ? {} : { replicas }),
      ...(upToDateReplicas === undefined ? {} : { upToDateReplicas }),
    };
    return object;
  };

  it("counts those that are up to date, as the view words them", () => {
    expect(resumeLineOf(counted(1, 3))).toBe("Its rollout starts at once: 1 of its 3 Machines is up to date.");
    for (const [upToDate, all] of [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 3],
    ]) {
      expect(resumeLineOf(counted(upToDate, all))).toBe(ROLLOUT_PAUSE_WORDS.resumeStarts(upToDate, all));
    }
    expect(resumeLineOf(counted(3, 3))).toBe(ROLLOUT_PAUSE_WORDS.allUpToDate);
  });

  it("says that they are not known with a counter missing, with a spec newer than the status, and with no status", () => {
    for (const object of [counted(undefined, 3), counted(1, undefined), counted(1, 3, 2), deploymentWith(true)]) {
      expect(resumeLineOf(object)).toBe(ROLLOUT_PAUSE_WORDS.resumeNotKnown);
    }
  });

  it("counts 0 of 1 on the paused one of rollout-states as its file has it, which no step wrote yet", () => {
    const paused = structuredClone(
      objectOf("rollout-states", "MachineDeployment", "freelens-capi-rollout-states-paused"),
    );

    expect(rolloutsFieldOf(paused)).toBe(true);
    paused.metadata.generation = 1;
    expect(resumeLineOf(paused)).toBe("Its rollout starts at once: 0 of its 1 Machine is up to date.");
    paused.metadata.generation = 2;
    expect(resumeLineOf(paused)).toBe(ROLLOUT_PAUSE_WORDS.resumeNotKnown);
  });
});

describe("the objects of the step on the real project (R3)", () => {
  const NAME = "freelens-capi-rollout-states-percentages-rollouts";
  const source = objectOf("rollout-states", "MachineDeployment", "freelens-capi-rollout-states-percentages");
  const deployment = deploymentLike(source, NAME);

  it("select with the MachineHealthCheck the Machines of the MachineDeployment of the step and of no other", () => {
    const check = healthCheckFor(deployment, NAME);
    const labels = (deployment.spec as any).template.metadata.labels;
    const { selector, ...spec } = check.spec as any;

    expect(check).toMatchObject({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "MachineHealthCheck",
      metadata: { name: NAME, namespace: source.metadata.namespace },
    });
    expect(spec).toEqual({ clusterName: "freelens-capi-rollout-states" });
    expect(labels).toMatchObject(selector.matchLabels);
    expect(selector.matchLabels["cluster.x-k8s.io/deployment-name"]).toBe(NAME);
    expect((source.spec as any).template.metadata.labels).not.toMatchObject(selector.matchLabels);
  });

  it("copy the infrastructure template with its spec, without the labels, the owners and the annotations that say it is of the topology", () => {
    const template = objectOf("healthy", "DevMachineTemplate");
    const copy = templateCopy(template, NAME);

    expect(Object.keys(template.metadata.labels ?? {})).toContain("topology.cluster.x-k8s.io/owned");
    expect(copy).toEqual({
      apiVersion: template.apiVersion,
      kind: "DevMachineTemplate",
      metadata: {
        name: NAME,
        namespace: template.metadata.namespace,
        labels: { "cluster.x-k8s.io/cluster-name": "freelens-capi-healthy" },
      },
      spec: template.spec,
    });
  });

  it("change of the template of the MachineDeployment the name of that copy alone", () => {
    expect(withTemplate(NAME)).toEqual({ spec: { template: { spec: { infrastructureRef: { name: NAME } } } } });
  });
});

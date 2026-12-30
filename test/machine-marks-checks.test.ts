/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pure parts of the steps of the three marks of a Machine (SPEC-0021, "Tests"), against the files of the fixtures and
// with no cluster: the objects of the steps, the requests that they name, the annotations that they read back and the
// scaling of the real project.

import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../e2e/scripts/fixtures.mts";
import { MACHINES_NAMESPACE } from "../integration/__tests__/machine-deletion-checks";
import {
  annotationProblems,
  annotationsOf,
  INSTANCE_CHECK,
  instanceCheckOf,
  isBare,
  MACHINE_MARKS_BUTTON,
  MARK_CLUSTER,
  MARK_ITEMS,
  MARK_KEYS,
  MARK_MACHINES,
  MARK_STATES,
  MARKS_NAMESPACE,
  markOf,
  markReviewOf,
  markStepObjects,
  topologyScaleOf,
  unmarkOf,
  verdictOf,
  WORKERS_CHECK,
} from "../integration/__tests__/machine-marks-checks";
import { MACHINE_MARKS } from "../src/common/status/machines";
import * as menu from "../src/renderer/details/machine-marks-menu";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

const objects = markStepObjects(
  MARK_STATES.map((state) => readFixtureSet(path.resolve(import.meta.dirname, "..", FIXTURES_FOLDER, state))),
);
const MACHINE = { namespace: "ns", name: "worker-0" };
const FRAME_PATH = "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/ns/machines/worker-0";
const TEST_UID = { op: "test", path: "/metadata/uid", value: "uid-0" };

const found = (kind: string, name: string) =>
  objects.filter((object) => object.kind === kind && object.metadata.name === name);

function machine(annotations?: Record<string, string>, status: Record<string, unknown> = {}, uid = "uid-0") {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { name: "worker-0", uid, ...(annotations === undefined ? {} : { annotations }) },
    status,
  } as KubeObject;
}

describe("the objects of the steps", () => {
  it("are in a namespace of their own, apart from that of the deletions, each object once", () => {
    const keys = objects.map(({ apiVersion, kind, metadata }) => `${apiVersion} ${kind} ${metadata.name}`);

    expect(ownNamespaceProblem(MARKS_NAMESPACE)).toBeUndefined();
    expect(MARKS_NAMESPACE).not.toBe(MACHINES_NAMESPACE);
    expect(new Set(objects.map(({ metadata }) => metadata.namespace))).toEqual(new Set([MARKS_NAMESPACE]));
    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
  });

  it("hold every Machine that a step names and the Cluster of the tree, none of them being deleted", () => {
    const names = Object.values(MARK_MACHINES);

    expect(names.map((name) => found("Machine", name).length)).toEqual(names.map(() => 1));
    expect(names.flatMap((name) => found("Machine", name)[0]?.metadata.deletionTimestamp ?? [])).toEqual([]);
    expect(found("Cluster", MARK_CLUSTER)).toHaveLength(1);
  });

  it("have the annotations that the steps start from: none of the workers and of the instance, two of the member, and the skip", () => {
    const keysOf = (name: string) => Object.keys(annotationsOf(found("Machine", name)[0] as KubeObject));

    for (const name of [MARK_MACHINES.worker, MARK_MACHINES.other, MARK_MACHINES.instance, MARK_MACHINES.atTheBound]) {
      expect(isBare(found("Machine", name)[0] as KubeObject), name).toBe(true);
    }
    expect(keysOf(MARK_MACHINES.member)).toHaveLength(2);
    expect(keysOf(MARK_MACHINES.member).filter((key) => Object.values(MARK_KEYS).includes(key))).toEqual([]);
    expect(keysOf(MARK_MACHINES.skipped)).toEqual([MARK_KEYS.skip]);
  });

  it("have a health check of the two workers and, made by a step, one of the instance, each by the labels of its Machines", () => {
    const checked = (check: KubeObject) => {
      const { matchLabels } = check.spec?.selector as { matchLabels: Record<string, string> };

      return objects
        .filter(
          ({ kind, metadata, spec }) =>
            kind === "Machine" &&
            spec?.clusterName === check.spec?.clusterName &&
            Object.entries(matchLabels).every(([key, value]) => metadata.labels?.[key] === value),
        )
        .map(({ metadata }) => metadata.name)
        .sort();
    };
    const [workers] = found("MachineHealthCheck", WORKERS_CHECK) as [KubeObject];
    const instance = instanceCheckOf(objects);

    expect(checked(workers)).toEqual([MARK_MACHINES.worker, MARK_MACHINES.other]);
    expect(workers.status).toMatchObject({
      targets: [MARK_MACHINES.worker, MARK_MACHINES.other],
      expectedMachines: 2,
      currentHealthy: 2,
      remediationsAllowed: 2,
    });
    // Not among the objects: the step first reads what the menu says with none.
    expect(found("MachineHealthCheck", INSTANCE_CHECK)).toEqual([]);
    expect(instance.metadata).toMatchObject({ name: INSTANCE_CHECK, namespace: MARKS_NAMESPACE });
    expect(checked(instance)).toEqual([MARK_MACHINES.instance]);
    expect(instance.status).toMatchObject({ targets: [MARK_MACHINES.instance], expectedMachines: 1 });
    expect(workers.metadata.ownerReferences, "an owner that is not among them").toBeUndefined();
    expect(() => instanceCheckOf([])).toThrow(/^No MachineHealthCheck /);
  });
});

describe("the ids of the steps", () => {
  it("are those of the menu, and the keys those of the status model", () => {
    expect(MACHINE_MARKS_BUTTON).toBe(menu.MACHINE_MARKS_BUTTON);
    expect(MARK_ITEMS).toEqual(menu.MACHINE_MARK_ITEMS);
    expect(MARK_KEYS).toEqual(MACHINE_MARKS);
  });
});

describe("the requests that a step names", () => {
  it("ask once whether the Machine may be patched, by its name", () => {
    expect(markReviewOf(MACHINE)).toEqual({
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
            resource: "machines",
            namespace: "ns",
            name: "worker-0",
          },
        },
      },
    });
  });

  it("set a mark beside other annotations by its key alone, escaped, tested with null", () => {
    expect(markOf(MACHINE, "uid-0", "first", false)).toEqual({
      method: "PATCH",
      path: FRAME_PATH,
      query: "",
      body: [
        TEST_UID,
        { op: "test", path: "/metadata/annotations/cluster.x-k8s.io~1delete-machine", value: null },
        { op: "add", path: "/metadata/annotations/cluster.x-k8s.io~1delete-machine", value: "" },
      ],
    });
  });

  it("set a mark on a Machine with no annotations at all by the whole map, its key not escaped", () => {
    expect(markOf(MACHINE, "uid-0", "remediate", true)).toEqual({
      method: "PATCH",
      path: FRAME_PATH,
      query: "",
      body: [
        TEST_UID,
        { op: "test", path: "/metadata/annotations", value: null },
        { op: "add", path: "/metadata/annotations", value: { "cluster.x-k8s.io/remediate-machine": "" } },
      ],
    });
  });

  it("take a mark off with the value that was shown tested, whatever it is", () => {
    for (const value of ["", "false"]) {
      expect(unmarkOf(MACHINE, "uid-0", "skip", value)).toEqual({
        method: "PATCH",
        path: FRAME_PATH,
        query: "",
        body: [
          TEST_UID,
          { op: "test", path: "/metadata/annotations/cluster.x-k8s.io~1skip-remediation", value },
          { op: "remove", path: "/metadata/annotations/cluster.x-k8s.io~1skip-remediation" },
        ],
      });
    }
  });
});

describe("what is read back", () => {
  const before = machine({ kept: "as it was", "pre-drain/one": "" });

  it("finds nothing wrong in a mark that was set, or taken off, with the others as they were", () => {
    const marked = machine({ kept: "as it was", "pre-drain/one": "", [MARK_KEYS.first]: "" });

    expect(annotationProblems(before, marked, "first", "")).toEqual([]);
    expect(annotationProblems(marked, before, "first", null)).toEqual([]);
    expect(annotationProblems(machine(), machine({ [MARK_KEYS.skip]: "" }), "skip", "")).toEqual([]);
    expect(annotationProblems(machine({ [MARK_KEYS.skip]: "" }), machine(), "skip", null)).toEqual([]);
  });

  it("sees a mark that is not there, one that stayed, and another value of it", () => {
    const marked = machine({ [MARK_KEYS.first]: "" });

    expect(annotationProblems(machine(), machine(), "first", "")).toEqual([
      `${MARK_KEYS.first} is not there, expected ""`,
    ]);
    expect(annotationProblems(marked, marked, "first", null)).toEqual([`${MARK_KEYS.first} is "", expected not there`]);
    expect(annotationProblems(machine(), machine({ [MARK_KEYS.first]: "true" }), "first", "")).toEqual([
      `${MARK_KEYS.first} is "true", expected ""`,
    ]);
  });

  it("sees another annotation that was lost, added or changed", () => {
    const after = machine({ kept: "changed", added: "", [MARK_KEYS.first]: "" });

    expect(annotationProblems(before, after, "first", "")).toEqual([
      'added is "", expected not there',
      'kept is "changed", expected "as it was"',
      'pre-drain/one is not there, expected ""',
    ]);
  });

  it("sees another Machine of the same name", () => {
    expect(annotationProblems(before, { ...machine(annotationsOf(before), {}, "uid-1") }, "first", null)).toEqual([
      "another Machine has the name",
    ]);
  });

  it("tells a map with nothing in it from none, as the two rows of the request do", () => {
    expect([machine(), machine({}), machine({ a: "" })].map(isBare)).toEqual([true, false, false]);
  });

  it("reads the verdict of a condition with its reason, and none where it is not written", () => {
    const verdict = { type: "HealthCheckSucceeded", status: "False", reason: "HasRemediateAnnotation" };

    expect(verdictOf(machine({}, { conditions: [verdict] }), "HealthCheckSucceeded")).toBe(
      "False HasRemediateAnnotation",
    );
    expect(verdictOf(machine({}, { conditions: [verdict] }), "OwnerRemediated")).toBeUndefined();
    expect(verdictOf(machine(), "Ready")).toBeUndefined();
  });
});

describe("the scaling of a MachineDeployment of a topology", () => {
  const cluster = (machineDeployments: readonly unknown[]) =>
    ({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name: "md" },
      spec: { topology: { workers: { machineDeployments } } },
    }) as KubeObject;

  it("writes the replicas at the place of its name, which it tests, and gives the number of before", () => {
    expect(
      topologyScaleOf(
        cluster([
          { name: "a", replicas: 5 },
          { name: "md-0", replicas: 2 },
        ]),
        "md-0",
        1,
      ),
    ).toEqual({
      from: 2,
      patch: [
        { op: "test", path: "/spec/topology/workers/machineDeployments/1/name", value: "md-0" },
        { op: "replace", path: "/spec/topology/workers/machineDeployments/1/replicas", value: 1 },
      ],
    });
  });

  it("refuses a topology that has not that name, or that leaves its number to somebody else", () => {
    const words = /^The topology of md sets no replicas of md-0$/;

    expect(() => topologyScaleOf(cluster([{ name: "a", replicas: 5 }]), "md-0", 1)).toThrow(words);
    expect(() => topologyScaleOf(cluster([{ name: "md-0" }]), "md-0", 1)).toThrow(words);
    expect(() => topologyScaleOf({ ...cluster([]), spec: {} }, "md-0", 1)).toThrow(words);
  });
});

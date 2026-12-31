/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps that scale through the topology of a Cluster, and the control planes, make and name (SPEC-0018,
// "Tests", D1, D2, D4, D6, D7, R1, R3), with no cluster: their objects, each with the scaling that its case counts on, by
// the code of the views; the policy that refuses two numbers; the requests, against those that the code under test makes;
// and what they read back.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, creationLevels } from "../e2e/scripts/fixtures.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import { ACTIONS_NAMESPACE, POLICY, pathOf } from "../integration/__tests__/actions-objects";
import { CONTROL_PLANE_RESOLUTIONS } from "../integration/__tests__/control-planes-checks";
import {
  DEPLOYMENT_ENTRY,
  labelOfNumber,
  numberAt,
  PLAIN_SCALING,
  POOL_ENTRY,
  placeOfEntry,
  SCALING_CLUSTERS,
  SCALING_POLICY,
  SCALING_REFUSALS,
  scaleCheckOf,
  scalingPolicyObjects,
  TWIN_REPLICAS,
  topologyProblems,
  topologyScaleOf,
  topologyScalingNamespaceOf,
  topologyScalingObjects,
  writtenOf,
} from "../integration/__tests__/topology-scaling-objects";
import { UPGRADE_POLICY, upgradeNamespaceOf } from "../integration/__tests__/upgrade-objects";
import { replicasSetBy as controlPlaneSetBy } from "../src/common/views/control-plane-cells";
import { replicasSetBy as poolSetBy } from "../src/common/views/machine-pool-cells";
import { MACHINE_DEPLOYMENT_WORKERS, replicasSetByTopology } from "../src/common/views/replica-cells";
import { controlPlaneScalingOf, scalePlanOf, scalingOf } from "../src/common/views/scaling";
import { jsonPatchOf, jsonPatchOfCheck } from "../src/common/views/write-requests";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { TopologyPlace, TopologyScalingSets } from "../integration/__tests__/topology-scaling-objects";
import type { ObjectStatus } from "../src/common/status/index";
import type { ControlPlaneClusterInput, MachineClusterInput } from "../src/common/views/context";
import type { Scaling } from "../src/common/views/scaling";

type Fields = Record<string, any>;

const SETS: TopologyScalingSets = {
  healthy: fixtureSet("healthy"),
  machinePools: fixtureSet("machine-pools"),
  controlPlaneRemediating: fixtureSet("control-plane-remediating"),
  kamajiHealthy: fixtureSet("kamaji-healthy"),
};
const NAMESPACE = topologyScalingNamespaceOf(ACTIONS_NAMESPACE);
const OBJECTS = topologyScalingObjects(SETS, NAMESPACE);

// An object as the API server gives it back, with a uid.
function named(kind: string, name: string): KubeObject {
  const found = OBJECTS.filter((object) => object.kind === kind && object.metadata.name === name);

  if (found.length !== 1) throw new Error(`${found.length} objects are the ${kind} ${name}, not one`);
  return { ...found[0], metadata: { ...found[0].metadata, uid: `uid-of-${kind}-${name}` } } as KubeObject;
}

const clusterOf = (name: string) => named("Cluster", name);
const { healthy: HEALTHY, machinePools: POOLS, controlPlaneRemediating: REMEDIATING, kamajiHealthy } = SCALING_CLUSTERS;
const WORKERS = { MachineDeployment: [HEALTHY, "deployment-name"], MachinePool: [POOLS, "pool-name"] } as const;

// The status decides no button and no request: that of an object at rest.
const STATUS = {
  health: { health: "Healthy" },
  activities: { state: "read", activities: [] },
  notes: [],
} as unknown as ObjectStatus;

// The object of the entry of the workers of a Cluster, and what the views say of it.
function workersOf(kind: keyof typeof WORKERS): { object: KubeObject; cluster: KubeObject; scaling: Scaling } {
  const [name, label] = WORKERS[kind];
  const found = OBJECTS.find(
    (object) => object.kind === kind && object.metadata.labels?.[`topology.cluster.x-k8s.io/${label}`] !== undefined,
  ) as KubeObject;
  const cluster = clusterOf(name);
  const object = named(kind, found.metadata.name);

  return { object, cluster, scaling: scalingIn(kind, object, cluster) };
}

function scalingIn(kind: keyof typeof WORKERS, object: KubeObject, cluster: KubeObject): Scaling {
  const input = { object: cluster } as unknown as MachineClusterInput;
  const setBy =
    kind === "MachinePool"
      ? poolSetBy(object, input)
      : replicasSetByTopology(object, input, MACHINE_DEPLOYMENT_WORKERS);

  return scalingOf(
    object,
    { kind, status: STATUS, setBy, unit: "Machines", controlPlane: undefined, gone: false },
    input,
  );
}

function controlPlaneOf(clusterName: string): { object: KubeObject; cluster: KubeObject; scaling: Scaling } {
  const cluster = clusterOf(clusterName);
  const { kind, name } = (cluster.spec as Fields).controlPlaneRef;
  const object = named(kind, name);
  const row = {
    group: "controlplane.cluster.x-k8s.io",
    kind,
    object,
    status: STATUS,
    cluster: { state: "named", object: cluster, others: [] } as unknown as ControlPlaneClusterInput,
  };

  return {
    object,
    cluster,
    scaling: controlPlaneScalingOf(row as never, {
      setBy: controlPlaneSetBy(row as never),
      unit: "Machines",
      clusterStatus: undefined,
      resolution: CONTROL_PLANE_RESOLUTIONS[kind],
      gone: false,
    }),
  };
}

describe("the objects of the steps that scale through a topology", () => {
  it("are each once in a namespace that the scripts take, which is that of no state and of no other steps, with no Secret", () => {
    const keys = OBJECTS.map((object) => `${object.kind}/${object.metadata.name}`);

    expect(NAMESPACE).toBe("freelens-capi-actions-scaling");
    expect(ownNamespaceProblem(NAMESPACE)).toBeUndefined();
    expect(SET_STATES.map((state) => state.namespace)).not.toContain(NAMESPACE);
    expect([ACTIONS_NAMESPACE, upgradeNamespaceOf(ACTIONS_NAMESPACE)]).not.toContain(NAMESPACE);
    expect([...new Set(OBJECTS.map(({ metadata }) => metadata.namespace))]).toEqual([NAMESPACE]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(OBJECTS.filter(({ kind }) => ["Secret", "ConfigMap", "TenantControlPlane"].includes(kind))).toEqual([]);
  });

  it("can be applied: every owner is among them, and the scripts make a plan of each", () => {
    expect(creationLevels(OBJECTS).flat()).toHaveLength(OBJECTS.length);
    for (const object of OBJECTS) expect(applyPlan(object, 0).create.metadata.name).toBe(object.metadata.name);
  });

  it("leave the files that they are made from as they were", () => {
    // `OBJECTS` was made from them already, so what a file has is told and not compared with a second making.
    const topologyOf = (objects: readonly KubeObject[]) =>
      (objects.find(({ kind }) => kind === "Cluster")?.spec as Fields).topology;

    expect(Object.keys(topologyOf(SETS.healthy).workers)).toEqual(["machineDeployments"]);
    expect(topologyOf(SETS.controlPlaneRemediating).controlPlane).toEqual({ replicas: 3 });
    expect(SETS.kamajiHealthy.map(({ metadata }) => metadata.namespace)).not.toContain(NAMESPACE);
  });

  it("have two entries of one name in the two lists of a topology, each found in its own, at the numbers of the cases", () => {
    const cluster = clusterOf(HEALTHY);
    const deployments = placeOfEntry(cluster, "machineDeployments", DEPLOYMENT_ENTRY);
    const pools = placeOfEntry(cluster, "machinePools", DEPLOYMENT_ENTRY);

    expect([deployments, pools]).toEqual([
      { list: "machineDeployments", index: 0, name: "md-0" },
      { list: "machinePools", index: 0, name: "md-0" },
    ]);
    expect([deployments, pools].map((place) => numberAt(cluster, place as TopologyPlace))).toEqual([2, TWIN_REPLICAS]);
    expect(placeOfEntry(cluster, "machineDeployments", "md-1")).toBeUndefined();
    expect(placeOfEntry(clusterOf(PLAIN_SCALING), "machineDeployments", DEPLOYMENT_ENTRY)).toBeUndefined();
    expect(
      numberAt(clusterOf(POOLS), placeOfEntry(clusterOf(POOLS), "machinePools", POOL_ENTRY) as TopologyPlace),
    ).toBe(1);
    expect(numberAt(clusterOf(REMEDIATING), "controlPlane")).toBe(3);
  });

  it("offer a number of the topology to the workers and to the control plane, the last with a dry run of its own object", () => {
    expect(workersOf("MachineDeployment").scaling).toMatchObject({ state: "offered", from: 2 });
    expect(workersOf("MachinePool").scaling).toMatchObject({ state: "offered", from: 1 });
    for (const { scaling } of [workersOf("MachineDeployment"), workersOf("MachinePool")]) {
      expect(scaling).toMatchObject({ target: { kind: "Cluster" } });
      expect(scaling).not.toHaveProperty("check");
    }

    const { object, scaling } = controlPlaneOf(REMEDIATING);

    expect(scaling).toMatchObject({
      state: "offered",
      from: 3,
      target: { kind: "Cluster", name: REMEDIATING },
      check: { from: 3, target: { kind: "KubeadmControlPlane", name: object.metadata.name } },
    });
  });

  it("offer their own number to a control plane of a Cluster with no topology and to that of another provider, with no dry run", () => {
    const plain = controlPlaneOf(PLAIN_SCALING);

    expect((plain.cluster.spec as Fields).topology).toBeUndefined();
    expect(JSON.stringify([plain.cluster.metadata, plain.object.metadata])).not.toContain("topology.");
    expect(plain.object.metadata.labels?.["cluster.x-k8s.io/cluster-name"]).toBe(PLAIN_SCALING);
    expect(plain.object).not.toHaveProperty("status");
    for (const [name, from] of [
      [PLAIN_SCALING, 3],
      [kamajiHealthy, 1],
    ] as const) {
      const { object, scaling } = controlPlaneOf(name);

      expect(scaling, name).toMatchObject({
        state: "offered",
        from,
        target: { kind: object.kind, name: object.metadata.name },
      });
      expect(scaling, name).not.toHaveProperty("place");
      expect(scaling, name).not.toHaveProperty("check");
    }
  });

  it("fail when a set holds no object that a case needs, or the entry of the MachineDeployment has another name", () => {
    expect(() => topologyScalingObjects({ ...SETS, kamajiHealthy: [] }, NAMESPACE)).toThrow(
      "0 objects of a set are a Cluster, not one",
    );

    const renamed = structuredClone(SETS.healthy) as KubeObject[];

    (renamed.find(({ kind }) => kind === "Cluster")?.spec as Fields).topology.workers.machineDeployments[0].name = "x";
    expect(() => topologyScalingObjects({ ...SETS, healthy: renamed }, NAMESPACE)).toThrow("is x");
  });
});

describe("the policy that refuses two numbers of a control plane", () => {
  const [policy, binding] = scalingPolicyObjects(NAMESPACE).map(({ kind, metadata, spec }) => ({
    kind,
    metadata,
    spec: spec as Fields,
  }));

  it("refuses each with a reason and a sentence of its own, on the KubeadmControlPlanes of the namespace of the steps alone", () => {
    expect([policy, binding].map(({ kind, metadata }) => [kind, metadata.name, metadata.namespace])).toEqual([
      ["ValidatingAdmissionPolicy", SCALING_POLICY, undefined],
      ["ValidatingAdmissionPolicyBinding", SCALING_POLICY, undefined],
    ]);
    expect(policy.spec.matchConstraints.resourceRules).toEqual([
      {
        apiGroups: ["controlplane.cluster.x-k8s.io"],
        apiVersions: ["v1beta2"],
        operations: ["UPDATE"],
        resources: ["kubeadmcontrolplanes"],
      },
    ]);
    expect(policy.spec.validations).toEqual([
      {
        expression: "!has(object.spec.replicas) || object.spec.replicas != 5",
        reason: "Invalid",
        message: "The test of the actions refuses five members.",
      },
      {
        expression: "!has(object.spec.replicas) || object.spec.replicas != 7",
        reason: "Forbidden",
        message: "The test of the actions forbids seven members.",
      },
    ]);
    expect(binding.spec).toEqual({
      policyName: SCALING_POLICY,
      validationActions: ["Deny"],
      matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": NAMESPACE } } },
    });
    expect([POLICY, UPGRADE_POLICY]).not.toContain(SCALING_POLICY);
  });

  it("refuses with the status that the API server gives each reason, and numbers that the form takes with no hint", () => {
    expect(SCALING_REFUSALS.map(({ reason, status }) => `${reason} ${status}`)).toEqual([
      "Invalid 422",
      "Forbidden 403",
    ]);
    for (const { replicas } of SCALING_REFUSALS) {
      const plan = scalePlanOf(controlPlaneOf(REMEDIATING).scaling, String(replicas));

      expect(plan, String(replicas)).toMatchObject({ check: { to: replicas } });
      expect(plan, String(replicas)).not.toHaveProperty("hint");
      expect(plan, String(replicas)).not.toHaveProperty("problem");
    }
  });
});

describe("the requests that a step names", () => {
  it("test the uid, the name of an entry and its number, then replace it, at the path of the Cluster", () => {
    const { cluster } = workersOf("MachineDeployment");
    const place = { list: "machineDeployments", index: 1, name: "md-0" } as const;

    expect(topologyScaleOf(cluster, place, 2, 4)).toEqual({
      method: "PATCH",
      path: `/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/${NAMESPACE}/clusters/${HEALTHY}`,
      query: "",
      body: [
        { op: "test", path: "/metadata/uid", value: `uid-of-Cluster-${HEALTHY}` },
        { op: "test", path: "/spec/topology/workers/machineDeployments/1/name", value: "md-0" },
        { op: "test", path: "/spec/topology/workers/machineDeployments/1/replicas", value: 2 },
        { op: "replace", path: "/spec/topology/workers/machineDeployments/1/replicas", value: 4 },
      ],
    });
  });

  it.each([
    { what: "a MachineDeployment", ...workersOf("MachineDeployment"), list: "machineDeployments", to: 4 },
    { what: "a MachinePool", ...workersOf("MachinePool"), list: "machinePools", to: 2 },
    { what: "a control plane", ...controlPlaneOf(REMEDIATING), list: undefined, to: 5 },
  ] as const)(
    "are those that the code under test makes for $what, with its label",
    ({ cluster, scaling, list, to }) => {
      const entry = list === "machinePools" ? POOL_ENTRY : DEPLOYMENT_ENTRY;
      const place = list === undefined ? "controlPlane" : (placeOfEntry(cluster, list, entry) as TopologyPlace);
      const { writes } = scalePlanOf(scaling, String(to));

      expect(writes).toHaveLength(1);
      expect(topologyScaleOf(cluster, place, Number(numberAt(cluster, place)), to).body).toEqual(
        jsonPatchOf(writes[0]),
      );
      expect(topologyScaleOf(cluster, place, 0, to).path).toBe(`/api-kube${pathOf(writtenOf(cluster))}`);
      expect(labelOfNumber(place)).toBe(writes[0].label);
    },
  );

  it("follow an entry to its new index, by its name", () => {
    const { object, cluster } = workersOf("MachineDeployment");
    const moved = structuredClone(cluster);

    (moved.spec as Fields).topology.workers.machineDeployments.unshift({ class: "default-worker", name: "md-first" });

    const place = placeOfEntry(moved, "machineDeployments", DEPLOYMENT_ENTRY) as TopologyPlace;
    const { writes } = scalePlanOf(scalingIn("MachineDeployment", object, moved), "4");

    expect(place).toMatchObject({ index: 1 });
    expect(topologyScaleOf(moved, place, 2, 4).body).toEqual(jsonPatchOf(writes[0]));
  });

  it("have the dry run of the control plane alone, whose query is that of a check", () => {
    const { object, scaling } = controlPlaneOf(REMEDIATING);
    const { check } = scalePlanOf(scaling, "5");

    if (check === undefined) throw new Error("The plan has no check");
    expect(scaleCheckOf(object, "kubeadmcontrolplanes", 5)).toEqual({
      method: "PATCH",
      path: `/api-kube${pathOf(writtenOf(object))}`,
      query: "?dryRun=All",
      body: jsonPatchOfCheck(check),
    });
  });
});

describe("what kubectl reads back of a topology", () => {
  const cluster = clusterOf(HEALTHY);
  const place = placeOfEntry(cluster, "machineDeployments", DEPLOYMENT_ENTRY) as TopologyPlace;
  const changed = (change: (spec: Fields) => void): KubeObject => {
    const copy = structuredClone(cluster);

    change(copy.spec as Fields);
    return copy;
  };

  it("has no problem when that number alone is new, of an entry or of the control plane", () => {
    const workers = changed((spec) => (spec.topology.workers.machineDeployments[0].replicas = 4));
    const controlPlane = changed((spec) => (spec.topology.controlPlane.replicas = 3));

    expect(topologyProblems(cluster, workers, place, 4)).toEqual([]);
    expect(topologyProblems(cluster, controlPlane, "controlPlane", 3)).toEqual([]);
  });

  it("names another number, and a change of anything else, the entry of that name in the other list among them", () => {
    expect(topologyProblems(cluster, cluster, place, 4)).toEqual([
      "spec.topology.workers.machineDeployments[md-0].replicas is 2, and not 4",
    ]);
    expect(
      topologyProblems(
        cluster,
        changed((spec) => {
          spec.topology.workers.machineDeployments[0].replicas = 4;
          spec.topology.workers.machinePools[0].replicas = 4;
        }),
        place,
        4,
      ),
    ).toEqual(["spec.topology changed"]);
    expect(
      topologyProblems(
        cluster,
        changed((spec) => (spec.paused = true)),
        place,
        2,
      ),
    ).toEqual(["spec.paused changed"]);
  });

  it("is never the number of another entry at that index", () => {
    const other = changed((spec) => (spec.topology.workers.machineDeployments[0].name = "md-first"));

    expect(() => numberAt(other, place)).toThrow("has the entry md-first at");
  });
});

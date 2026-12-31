// What the sessions of the actions make and name (SPEC-0018, "Tests"), with no cluster: the objects of the session on
// the definitions, each with the button that its case counts on, by the code of the views; those of the session on the
// real project; the policy that refuses a number; and the requests that a step names, against those that the code under
// test makes.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, creationLevels } from "../e2e/scripts/fixtures.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import {
  ACTIONS_NAMESPACE,
  AUTOSCALED,
  actionObjects,
  apartFrom,
  DEPLOYMENT,
  EMPTIED,
  LONE_POOL,
  LONE_SET,
  madeAgain,
  managersOfReplicas,
  namedWrites,
  PLAIN_CLUSTER,
  POLICY,
  POLICY_REFUSES,
  POLICY_WORDS,
  pathOf,
  policyObjects,
  REFUSED,
  reviewOf,
  SET_OF_DEPLOYMENT,
  scaleOf,
  specProblems,
  TOPOLOGY_DEPLOYMENT,
  TOPOLOGY_POOL,
  UNSET_POOL,
  versionedResourceOf,
} from "../integration/__tests__/actions-objects";
import { replicasSetBy } from "../src/common/views/machine-pool-cells";
import { ownersOf } from "../src/common/views/objects";
import {
  MACHINE_DEPLOYMENT_WORKERS,
  replicasSetByOwner,
  replicasSetByTopology,
} from "../src/common/views/replica-cells";
import { scalingOf } from "../src/common/views/scaling";
import { jsonPatchOf } from "../src/common/views/write-requests";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ScaledTarget, WrittenTarget } from "../integration/__tests__/actions-objects";
import type { ObjectStatus } from "../src/common/status/index";
import type { MachineClusterInput } from "../src/common/views/context";
import type { Scaling } from "../src/common/views/scaling";

type Fields = Record<string, any>;

const SETS = {
  withoutTopology: fixtureSet("without-topology"),
  machinePools: fixtureSet("machine-pools"),
  rolloutStates: fixtureSet("rollout-states"),
  healthy: fixtureSet("healthy"),
  paused: fixtureSet("paused"),
};
const objects = actionObjects(SETS);

function named(kind: string, name: string): KubeObject {
  const found = objects.filter((object) => object.kind === kind && object.metadata.name === name);

  if (found.length !== 1) throw new Error(`${found.length} objects are the ${kind} ${name}, not one`);
  return found[0];
}

const objectOf = ({ kind, name }: ScaledTarget) => named(kind, name);

// What the views say of an object of the session: the status, which decides no button, is that of an object at rest.
function scalingOfTarget(target: ScaledTarget): Scaling {
  const object = objectOf(target);
  const cluster = { object: named("Cluster", (object.spec as Fields).clusterName) } as unknown as MachineClusterInput;
  const setBy = {
    MachineDeployment: () => replicasSetByTopology(object, cluster, MACHINE_DEPLOYMENT_WORKERS),
    MachineSet: () =>
      replicasSetByOwner(
        object,
        ownersOf(object).some((owner) => owner.controller && owner.kind === "MachineDeployment"),
      ),
    MachinePool: () => replicasSetBy(object, cluster),
  }[target.kind]();
  const status = { activities: { state: "read", activities: [] }, notes: [] } as unknown as ObjectStatus;

  return scalingOf(
    object,
    { kind: target.kind, status, setBy, unit: "Machines", controlPlane: undefined, gone: false },
    cluster,
  );
}

const OFFERED = [
  [DEPLOYMENT, 2],
  [AUTOSCALED, 2],
  [REFUSED, 1],
  [EMPTIED, 2],
  [LONE_SET, 2],
  [LONE_POOL, 1],
  [UNSET_POOL, 1],
] as const;

describe("the objects of the session of the actions", () => {
  it("are each once in a namespace of the scripts that is that of no state, and none is a Secret or a ConfigMap", () => {
    const keys = objects.map((object) => `${object.kind}/${object.metadata.name}`);

    expect(ownNamespaceProblem(ACTIONS_NAMESPACE)).toBeUndefined();
    expect(SET_STATES.map((state) => state.namespace)).not.toContain(ACTIONS_NAMESPACE);
    expect(new Set(objects.map((object) => object.metadata.namespace))).toEqual(new Set([ACTIONS_NAMESPACE]));
    expect(new Set(keys).size).toBe(keys.length);
    expect(objects.filter(({ kind }) => kind === "Secret" || kind === "ConfigMap")).toEqual([]);
  });

  it("can be applied: every owner is among them, and the scripts make a plan of each", () => {
    expect(creationLevels(objects).flat()).toHaveLength(objects.length);
    for (const object of objects) expect(applyPlan(object, 0).create.metadata.name).toBe(object.metadata.name);
  });

  it.each(OFFERED)("offer the button of $kind $name, from the number that its case starts with", (target, replicas) => {
    const scaling = scalingOfTarget(target);

    expect(scaling).toMatchObject({ state: "offered", from: replicas });
  });

  it("give the two bounds of an autoscaler, and the topology that leaves a number unset, to the objects of those cases alone", () => {
    const factsOf = (target: ScaledTarget) => {
      const scaling = scalingOfTarget(target);

      return scaling.state === "offered" ? scaling.facts : undefined;
    };

    expect(factsOf(AUTOSCALED)?.bounds).toMatchObject({ min: 1, max: 5 });
    expect(factsOf(UNSET_POOL)?.writers).toEqual([
      "The topology of the Cluster leaves this number unset, and does not put it back.",
    ]);
    for (const [target] of OFFERED) {
      if (target !== AUTOSCALED) expect(factsOf(target)?.bounds, target.name).toBeUndefined();
      if (target !== UNSET_POOL) expect(factsOf(target)?.writers, target.name).toEqual([]);
    }
  });

  it("hold the MachineSet whose button is off, under the MachineDeployment of the first case, and two objects whose button writes the topology of their Cluster", () => {
    expect(scalingOfTarget(SET_OF_DEPLOYMENT)).toMatchObject({
      state: "off",
      why: "Its MachineDeployment sets this number back. Scale the MachineDeployment.",
    });
    expect(ownersOf(objectOf(SET_OF_DEPLOYMENT)).map(({ name }) => name)).toEqual([DEPLOYMENT.name]);
    expect(scalingOfTarget(TOPOLOGY_DEPLOYMENT)).toMatchObject({
      state: "offered",
      from: 2,
      target: { kind: "Cluster", name: "freelens-capi-healthy" },
      place: { path: "/spec/topology/workers/machineDeployments/0/replicas" },
    });
    expect(scalingOfTarget(TOPOLOGY_POOL)).toMatchObject({
      state: "offered",
      from: 1,
      target: { kind: "Cluster", name: "freelens-capi-machine-pools" },
      place: { path: "/spec/topology/workers/machinePools/0/replicas" },
    });
  });

  it("hold a MachineSet that its Cluster owns and nothing controls, under a selector that no Machine of the sets has", () => {
    const { metadata, spec } = objectOf(LONE_SET);
    const { selector, template } = spec as Fields;
    const selects = (labels: Record<string, string> = {}) =>
      Object.entries(selector.matchLabels).every(([key, value]) => labels[key] === value);

    expect(metadata.ownerReferences).toEqual([
      { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: PLAIN_CLUSTER },
    ]);
    expect(selects(template.metadata.labels)).toBe(true);
    expect(objects.filter(({ kind, metadata: { labels } }) => kind === "Machine" && selects(labels))).toEqual([]);
  });

  it("hold a MachinePool of the Cluster with no topology, with no label of one", () => {
    const { metadata, spec } = objectOf(LONE_POOL);

    expect((spec as Fields).clusterName).toBe(PLAIN_CLUSTER);
    expect((spec as Fields).template.spec.clusterName).toBe(PLAIN_CLUSTER);
    expect((named("Cluster", PLAIN_CLUSTER).spec as Fields).topology).toBeUndefined();
    expect(Object.keys(metadata.labels ?? {}).filter((key) => key.startsWith("topology."))).toEqual([]);
  });

  it("fail when a set holds no object that a case needs", () => {
    expect(() => actionObjects({ ...SETS, machinePools: [] })).toThrow(/hold no MachinePool/);
    expect(() => actionObjects({ ...SETS, withoutTopology: [] })).toThrow(/hold no MachineSet/);
  });

  it("leave the files that they are made from as they were", () => {
    const before = structuredClone(SETS);

    actionObjects(SETS);
    expect(SETS).toEqual(before);
  });
});

describe("an object made again under its name", () => {
  it("keeps what somebody writes and nothing that the cluster gave the first", () => {
    const object = {
      ...objectOf(DEPLOYMENT),
      status: { replicas: 2 },
    };
    const given = { uid: "first", resourceVersion: "7", generation: 3, creationTimestamp: "2026-12-28T10:00:00Z" };
    const again = madeAgain({ ...object, metadata: { ...object.metadata, ...given, finalizers: ["held"] } });

    expect(Object.keys(again.metadata).sort()).toEqual([
      "annotations",
      "labels",
      "name",
      "namespace",
      "ownerReferences",
    ]);
    expect(again.spec).toEqual(object.spec);
    expect(again).not.toHaveProperty("status");
  });
});

describe("the two objects of the session on the real project", () => {
  // The one of the project has the labels of its topology.
  const deployment = objectOf(TOPOLOGY_DEPLOYMENT);
  const both = [
    apartFrom(deployment, "MachineDeployment", "one", { mark: "real" }),
    apartFrom(deployment, "MachineSet", "two", { mark: "real" }),
  ];

  it("have no replicas, the templates of the MachineDeployment that is there, and nothing of its topology", () => {
    const from = (deployment.spec as Fields).template.spec;

    for (const { metadata, spec } of both) {
      const { replicas, clusterName, template } = spec as Fields;

      expect(replicas).toBe(0);
      expect(clusterName).toBe((deployment.spec as Fields).clusterName);
      expect(template.spec).toEqual(from);
      expect(metadata.namespace).toBe(deployment.metadata.namespace);
      expect(metadata.labels).toEqual({ "cluster.x-k8s.io/cluster-name": clusterName, mark: "real" });
      expect(JSON.stringify([metadata, template.metadata])).not.toContain("topology.");
    }
    expect(both.map(({ kind, metadata }) => `${kind} ${metadata.name}`)).toEqual([
      "MachineDeployment one",
      "MachineSet two",
    ]);
  });

  it("each select the Machines of their own template, and none of the other or of the one that is there", () => {
    const [one, two, there] = [...both, deployment].map(({ spec }) => spec as Fields);
    const selects = (selector: Fields, labels: Fields) =>
      Object.entries(selector.matchLabels).every(([key, value]) => labels[key] === value);

    expect(selects(one.selector, one.template.metadata.labels)).toBe(true);
    expect(selects(two.selector, two.template.metadata.labels)).toBe(true);
    for (const [selector, labels] of [
      [one.selector, two.template.metadata.labels],
      [two.selector, one.template.metadata.labels],
      [one.selector, there.template.metadata.labels],
      [two.selector, there.template.metadata.labels],
      [there.selector, one.template.metadata.labels],
      [there.selector, two.template.metadata.labels],
    ]) {
      expect(selects(selector, labels)).toBe(false);
    }
  });
});

describe("the policy that refuses a number", () => {
  it("refuses that number alone, on the MachineDeployments alone, in the namespace of the session alone, with its sentence", () => {
    const [policy, binding] = policyObjects().map(({ kind, metadata, spec }) => ({
      kind,
      metadata,
      spec: spec as Fields,
    }));

    expect([policy, binding].map(({ kind, metadata }) => [kind, metadata.name, metadata.namespace])).toEqual([
      ["ValidatingAdmissionPolicy", POLICY, undefined],
      ["ValidatingAdmissionPolicyBinding", POLICY, undefined],
    ]);
    expect(policy.spec.matchConstraints.resourceRules).toEqual([
      {
        apiGroups: ["cluster.x-k8s.io"],
        apiVersions: ["v1beta2"],
        operations: ["UPDATE"],
        resources: ["machinedeployments"],
      },
    ]);
    expect(policy.spec.validations).toEqual([
      {
        expression: `!has(object.spec.replicas) || object.spec.replicas != ${POLICY_REFUSES}`,
        message: POLICY_WORDS,
      },
    ]);
    expect(binding.spec).toEqual({
      policyName: POLICY,
      validationActions: ["Deny"],
      matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": ACTIONS_NAMESPACE } } },
    });
  });
});

describe("the requests that a step names", () => {
  const ORIGIN = "https://0123abcd.renderer.freelens.app:9081";
  const PATCHED = `/api-kube${pathOf(DEPLOYMENT)}`;

  it("have the path of the object at v1beta2 and the body that the code under test makes, one for each write", () => {
    const { kind, namespace, name } = DEPLOYMENT;
    const target = {
      ...{ group: "cluster.x-k8s.io", version: "v1beta2", resource: "machinedeployments" },
      ...{ kind, namespace, name, uid: "u-1" },
    };
    const written = { verb: "patch", target, guards: [], path: "/spec/replicas", label: "", from: 2, to: 3 } as const;

    expect(PATCHED).toBe(
      "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-actions/machinedeployments/freelens-capi-without-topology-md-0",
    );
    expect(scaleOf(DEPLOYMENT, "u-1", 2, 3)).toEqual({
      method: "PATCH",
      path: PATCHED,
      query: "",
      body: jsonPatchOf(written),
    });
  });

  it("are read whole from those that the frame sent, in their order, with no GET and not the metrics of the host", () => {
    const review = reviewOf(DEPLOYMENT);
    const scale = scaleOf(DEPLOYMENT, "u-1", 2, 3);
    const sent = [
      { method: "GET", url: `${ORIGIN}${PATCHED}` },
      { method: "POST", url: `${ORIGIN}${review.path}`, body: JSON.stringify(review.body) },
      { method: "POST", url: `${ORIGIN}/api/metrics?x=1`, body: "{}" },
      { method: "PATCH", url: `${ORIGIN}${PATCHED}`, body: JSON.stringify(scale.body) },
      { method: "PATCH", url: `${ORIGIN}${PATCHED}?dryRun=All`, body: "no JSON" },
      { method: "DELETE", url: `${ORIGIN}${PATCHED}` },
    ];

    expect(namedWrites(sent)).toEqual([
      review,
      scale,
      { method: "PATCH", path: PATCHED, query: "?dryRun=All", body: "no JSON" },
      { method: "DELETE", path: PATCHED, query: "", body: undefined },
    ]);
  });

  it("are at the group and the version of a control plane, and of the Cluster whose topology is written", () => {
    const of = (kind: WrittenTarget["kind"]) => ({ kind, namespace: "ns", name: "one" });

    expect(
      (["Cluster", "KubeadmControlPlane", "KamajiControlPlane", "MachinePool"] as const).map((kind) => [
        pathOf(of(kind)),
        versionedResourceOf(of(kind)),
      ]),
    ).toEqual([
      ["/apis/cluster.x-k8s.io/v1beta2/namespaces/ns/clusters/one", "clusters.v1beta2.cluster.x-k8s.io"],
      [
        "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/ns/kubeadmcontrolplanes/one",
        "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io",
      ],
      [
        "/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/ns/kamajicontrolplanes/one",
        "kamajicontrolplanes.v1alpha2.controlplane.cluster.x-k8s.io",
      ],
      ["/apis/cluster.x-k8s.io/v1beta2/namespaces/ns/machinepools/one", "machinepools.v1beta2.cluster.x-k8s.io"],
    ]);
    expect(scaleOf(of("KamajiControlPlane"), "u-1", 1, 0).path).toBe(`/api-kube${pathOf(of("KamajiControlPlane"))}`);
    expect((reviewOf(of("KubeadmControlPlane")).body as Fields).spec.resourceAttributes).toEqual({
      verb: "patch",
      group: "controlplane.cluster.x-k8s.io",
      resource: "kubeadmcontrolplanes",
      namespace: "ns",
      name: "one",
    });
  });

  it("ask for the permission to patch that one object", () => {
    expect((reviewOf(LONE_POOL).body as Fields).spec.resourceAttributes).toEqual({
      verb: "patch",
      group: "cluster.x-k8s.io",
      resource: "machinepools",
      namespace: ACTIONS_NAMESPACE,
      name: LONE_POOL.name,
    });
  });
});

describe("what kubectl reads back", () => {
  const object = objectOf(DEPLOYMENT);
  const withSpec = (change: Fields): KubeObject => ({ ...object, spec: { ...(object.spec as Fields), ...change } });

  it("gives the managers of the number by the field itself, not those of the object", () => {
    const entry = (manager: string, fields: Fields) => ({ manager, fieldsV1: { "f:spec": fields } });
    const managedFields = [
      entry("another-tool", { "f:replicas": {} }),
      entry("Freelens", { "f:template": { "f:replicas": {} } }),
      { manager: "a-controller", fieldsV1: { "f:status": { "f:replicas": {} } } },
    ];

    expect(managersOfReplicas({ ...object, metadata: { ...object.metadata, managedFields } } as KubeObject)).toEqual([
      "another-tool",
    ]);
    expect(managersOfReplicas(object)).toEqual([]);
  });

  it("has no problem when the number alone is new, whatever the order of the keys", () => {
    // The same values, with the keys of each object of the spec the other way round.
    const turned = (value: unknown): unknown =>
      typeof value === "object" && value !== null && !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value)
              .reverse()
              .map(([key, each]) => [key, turned(each)]),
          )
        : value;
    const spec: Fields = { ...(turned(object.spec) as Fields), replicas: 3 };

    expect(specProblems(object, withSpec({ replicas: 3 }), 3)).toEqual([]);
    expect(JSON.stringify(spec.template)).not.toBe(JSON.stringify((object.spec as Fields).template));
    expect(specProblems(object, { ...object, spec }, 3)).toEqual([]);
  });

  it("names another number, and each field of the spec that changed, came or went", () => {
    const { deletion: _deletion, ...without } = withSpec({ deletion: { order: "Oldest" } }).spec as Fields;

    expect(specProblems(object, withSpec({ replicas: 2 }), 3)).toEqual(["spec.replicas is 2, and not 3"]);
    expect(specProblems(object, withSpec({ replicas: 3, paused: true }), 3)).toEqual(["spec.paused changed"]);
    expect(
      specProblems(withSpec({ deletion: { order: "Oldest" } }), { ...object, spec: { ...without, replicas: 3 } }, 3),
    ).toEqual(["spec.deletion changed"]);
  });
});

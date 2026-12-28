// The objects that the steps of the deletion of a Cluster make, and the requests and the stages that they name, with no
// cluster (SPEC-0026, "Tests"): what they are, by lists written by hand, that the scripts that apply them accept them,
// and what each reading takes and leaves out.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, creationLevels } from "../e2e/scripts/fixtures.mts";
import {
  ABSENT_CLASS,
  APPLIED,
  appliedCluster,
  CLUSTER_FINALIZER,
  clusterLike,
  DELETION_NAMESPACE,
  DELETION_POLICY_WORDS,
  deletionObjects,
  deletionOf,
  deletionPolicyObjects,
  deletionReviewOf,
  LASTING_STAGES,
  machineOnNode,
  nodeRequests,
  STAGES,
  stageOf,
  stageProblems,
} from "../integration/__tests__/deletion-objects";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

type Fields = Record<string, any>;

const sets = {
  healthy: fixtureSet("healthy"),
  withoutTopology: fixtureSet("without-topology"),
  machinePools: fixtureSet("machine-pools"),
  deleting: fixtureSet("deleting"),
};
const objects = deletionObjects(sets);
const named = (kind: string, name: string) =>
  objects.find((object) => object.kind === kind && object.metadata.name === name) as KubeObject;

describe("the objects of the steps of the deletion", () => {
  it("are the four sets and the objects made by hand, in the namespace of the steps, each once", () => {
    const keys = objects.map(({ kind, metadata }) => `${kind}/${metadata.name}`);

    expect(ownNamespaceProblem(DELETION_NAMESPACE)).toBeUndefined();
    expect(new Set(objects.map(({ metadata }) => metadata.namespace))).toEqual(new Set(["freelens-capi-deletion"]));
    expect(new Set(keys).size).toBe(keys.length);
    // The ten Clusters: one of each set, and the six made by hand. What two sets name is there once.
    expect(keys.filter((key) => key.startsWith("Cluster/")).sort()).toEqual([
      "Cluster/freelens-capi-deleting",
      "Cluster/freelens-capi-deletion-again",
      "Cluster/freelens-capi-deletion-held",
      "Cluster/freelens-capi-deletion-lost",
      "Cluster/freelens-capi-deletion-management",
      "Cluster/freelens-capi-deletion-not-held",
      "Cluster/freelens-capi-deletion-refused",
      "Cluster/freelens-capi-healthy",
      "Cluster/freelens-capi-machine-pools",
      "Cluster/freelens-capi-without-topology",
    ]);
    for (const set of Object.values(sets)) {
      expect(keys).toEqual(expect.arrayContaining(set.map(({ kind, metadata }) => `${kind}/${metadata.name}`)));
    }
    // The fixtures stay as they were: the objects are copies.
    expect(sets.healthy[0].metadata.namespace).toBe("freelens-capi-healthy");
  });

  it("are taken by the scripts that apply them: every owner is among them, and the one that is deleting is deleted", () => {
    expect(creationLevels(objects).flat()).toHaveLength(objects.length);
    expect(
      objects
        .filter((object) => object.kind === "Cluster" && applyPlan(object, 0).deleting)
        .map((object) => object.metadata.name),
    ).toEqual(["freelens-capi-deleting"]);
  });

  it("hold a Cluster of an absent class with its finalizer, and one of the same class that nothing holds", () => {
    const held = named("Cluster", "freelens-capi-deletion-held");
    const notHeld = named("Cluster", "freelens-capi-deletion-not-held");

    expect(objects.filter(({ kind }) => kind === "ClusterClass").map(({ metadata }) => metadata.name)).not.toContain(
      ABSENT_CLASS,
    );
    for (const cluster of [held, notHeld]) {
      expect((cluster.spec as Fields).topology.classRef).toEqual({ name: ABSENT_CLASS });
      expect(cluster.status).toBeUndefined();
    }
    expect(held.metadata.finalizers).toEqual([CLUSTER_FINALIZER]);
    expect(notHeld.metadata.finalizers).toEqual([]);
  });

  it("give the held Cluster a paused MachineDeployment of one Machine and a Machine with a hook, both its own", () => {
    const deployment = named("MachineDeployment", "freelens-capi-deletion-held-md-0");
    const machine = named("Machine", "freelens-capi-deletion-held-worker");
    const owner = [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "freelens-capi-deletion-held" }];

    for (const part of [deployment, machine]) {
      expect(part.metadata.labels).toEqual({ "cluster.x-k8s.io/cluster-name": "freelens-capi-deletion-held" });
      expect(part.metadata.ownerReferences).toEqual(owner);
      expect((part.spec as Fields).clusterName).toBe("freelens-capi-deletion-held");
    }
    expect(deployment.metadata.annotations).toMatchObject({ "cluster.x-k8s.io/paused": "" });
    expect((deployment.spec as Fields).replicas).toBe(1);
    expect((deployment.status as Fields).conditions).toContainEqual(
      expect.objectContaining({ type: "Paused", status: "True", reason: "Paused" }),
    );
    expect(machine.metadata.annotations).toEqual({
      "pre-terminate.delete.hook.machine.cluster.x-k8s.io/test-environment": "",
    });
  });

  it("leave the other Clusters made by hand with no part and no topology", () => {
    for (const name of ["management", "again", "refused", "lost"].map((each) => `freelens-capi-deletion-${each}`)) {
      expect(Object.keys(named("Cluster", name).spec as Fields), name).toEqual(["clusterNetwork"]);
      expect(named("Cluster", name).metadata.finalizers, name).toEqual([CLUSTER_FINALIZER]);
      expect(
        objects.filter(({ metadata }) => metadata.labels?.["cluster.x-k8s.io/cluster-name"] === name),
        name,
      ).toEqual([]);
    }
  });

  it("do not hold the Cluster that another tool applies, which has nothing that only a server or a controller writes", () => {
    const applied = appliedCluster(sets);

    expect(named("Cluster", APPLIED.name)).toBeUndefined();
    expect(applied.metadata).toEqual({ name: "freelens-capi-deletion-applied", namespace: "freelens-capi-deletion" });
    expect(Object.keys(applied).sort()).toEqual(["apiVersion", "kind", "metadata", "spec"]);
  });

  it("nor the Machine on a Node, which has the provider ID that it is given and the uid of its Cluster", () => {
    const machine = machineOnNode(sets, "kind://docker/a/b", "uid-1");
    const name = "freelens-capi-deletion-management";

    expect(named("Machine", machine.metadata.name)).toBeUndefined();
    expect(machine.metadata).toEqual({
      name: `${name}-worker`,
      namespace: "freelens-capi-deletion",
      labels: { "cluster.x-k8s.io/cluster-name": name },
      ownerReferences: [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name, uid: "uid-1" }],
    });
    expect(machine.spec).toMatchObject({ clusterName: name, providerID: "kind://docker/a/b" });
    expect(machine.status).toBeUndefined();
  });
});

describe("the policy of the steps of the deletion", () => {
  it("refuses the DELETE of one Cluster, by its old object, in the namespace of the steps alone", () => {
    const [policy, binding, ...others] = deletionPolicyObjects();
    const { matchConstraints, validations } = policy.spec as Fields;

    expect(others).toEqual([]);
    expect(matchConstraints.resourceRules).toEqual([
      { apiGroups: ["cluster.x-k8s.io"], apiVersions: ["v1beta2"], operations: ["DELETE"], resources: ["clusters"] },
    ]);
    // `object` is null in a DELETE: an expression on it would refuse every Cluster of the namespace.
    expect(validations).toEqual([
      {
        expression: 'oldObject.metadata.name != "freelens-capi-deletion-refused"',
        message: DELETION_POLICY_WORDS,
        reason: "Invalid",
      },
    ]);
    expect(binding.spec).toEqual({
      policyName: policy.metadata.name,
      validationActions: ["Deny"],
      matchResources: {
        namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": "freelens-capi-deletion" } },
      },
    });
  });
});

describe("the requests of the deletion", () => {
  const cluster = { namespace: "space", name: "one" };

  it("are a question about the permission for that Cluster, and a DELETE with no query, whose body has the policy and the uid", () => {
    expect(deletionReviewOf(cluster)).toEqual({
      method: "POST",
      path: "/api-kube/apis/authorization.k8s.io/v1/selfsubjectaccessreviews",
      query: "",
      body: {
        apiVersion: "authorization.k8s.io/v1",
        kind: "SelfSubjectAccessReview",
        spec: {
          resourceAttributes: {
            verb: "delete",
            group: "cluster.x-k8s.io",
            resource: "clusters",
            namespace: "space",
            name: "one",
          },
        },
      },
    });
    expect(deletionOf(cluster, "uid-1")).toEqual({
      method: "DELETE",
      path: "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/space/clusters/one",
      query: "",
      body: {
        kind: "DeleteOptions",
        apiVersion: "v1",
        propagationPolicy: "Background",
        preconditions: { uid: "uid-1" },
      },
    });
  });

  it("have the lists of the Nodes, told apart from a watch, from one Node and from any other path, each with its query", () => {
    const get = (path: string, method = "GET") => ({ method, url: `https://frame.example:9081${path}` });

    expect(
      nodeRequests([
        get("/api-kube/api/v1/nodes"),
        get("/api-kube/api/v1/nodes?limit=500"),
        get("/api-kube/api/v1/nodes?watch=1"),
        get("/api-kube/api/v1/nodes/one"),
        get("/api-kube/api/v1/namespaces"),
        get("/api/v1/nodes"),
        get("/api-kube/api/v1/nodes", "DELETE"),
      ]),
    ).toEqual(["/api/v1/nodes", "/api/v1/nodes?limit=500"]);
  });
});

describe("the stages of a deletion", () => {
  it("are read from the line of a view, whose lines follow with nothing between, and there is none while none is written", () => {
    expect(stageOf("Stage: WaitingForWorkersDeletion")).toBe("WaitingForWorkersDeletion");
    expect(stageOf("Stage: WaitingForControlPlaneDeletion* KubeadmControlPlane: one")).toBe(
      "WaitingForControlPlaneDeletion",
    );
    expect(stageOf("Stage: none written yet")).toBeUndefined();
    // One that the project has not is given as it is, for `stageProblems` to say.
    expect(stageOf("Stage: Other")).toBe("Other");
  });

  it("are right in the order of the project, also where one is missed or seen twice", () => {
    expect(stageProblems([])).toEqual([]);
    expect(stageProblems(STAGES)).toEqual([]);
    expect(stageProblems(["WaitingForWorkersDeletion", "WaitingForInfrastructureDeletion"])).toEqual([]);
    expect(stageProblems(["WaitingForWorkersDeletion", "WaitingForWorkersDeletion"])).toEqual([]);
    // What the real project showed on 2026-12-28.
    expect(
      stageProblems([
        "WaitingForBeforeDeleteHook",
        "WaitingForWorkersDeletion",
        "WaitingForControlPlaneDeletion",
        "WaitingForInfrastructureDeletion",
      ]),
    ).toEqual([]);
    expect(STAGES).toEqual(expect.arrayContaining([...LASTING_STAGES]));
  });

  it("are wrong where one comes after a later one, or is not of the project", () => {
    expect(stageProblems(["WaitingForControlPlaneDeletion", "WaitingForWorkersDeletion", "DeletionCompleted"])).toEqual(
      ["WaitingForWorkersDeletion came after WaitingForControlPlaneDeletion"],
    );
    expect(stageProblems(["WaitingForWorkersDeletion", "Other"])).toEqual(["Other is no stage of a deletion"]);
  });
});

describe("the Cluster that the steps of the real project make", () => {
  const model: KubeObject = {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: {
      name: "model",
      namespace: "default",
      labels: {
        cni: "kindnet",
        "cluster.x-k8s.io/cluster-name": "model",
        "topology.cluster.x-k8s.io/owned": "",
        "example.com/team": "one",
      },
      annotations: { note: "one" },
      finalizers: [CLUSTER_FINALIZER],
      uid: "uid-1",
    },
    spec: {
      clusterNetwork: { serviceDomain: "cluster.local" },
      controlPlaneEndpoint: { host: "10.0.0.1", port: 6443 },
      topology: {
        classRef: { name: "class" },
        version: "v1.37.0",
        controlPlane: { replicas: 3, metadata: {} },
        workers: {
          machineDeployments: [
            { class: "worker", name: "md-0", replicas: 2 },
            { class: "worker", name: "md-1", replicas: 2 },
          ],
        },
      },
    },
    status: { phase: "Provisioned" },
  };

  it("is of the class of its model, with one Machine of each role, the labels of somebody and nothing that a controller wrote", () => {
    expect(clusterLike(model, "copy")).toEqual({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name: "copy", namespace: "default", labels: { cni: "kindnet", "example.com/team": "one" } },
      spec: {
        clusterNetwork: { serviceDomain: "cluster.local" },
        topology: {
          classRef: { name: "class" },
          version: "v1.37.0",
          controlPlane: { replicas: 1, metadata: {} },
          workers: { machineDeployments: [{ class: "worker", name: "md-0", replicas: 1 }] },
        },
      },
    });
    expect((model.spec as Fields).topology.controlPlane.replicas).toBe(3);
  });

  it("is refused for a model with no MachineDeployment in its topology", () => {
    expect(() => clusterLike({ ...model, spec: { topology: {} } }, "copy")).toThrow(
      "model has no MachineDeployment in its topology",
    );
  });
});

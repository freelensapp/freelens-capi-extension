/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The objects that the steps of the deletion of a Cluster make, and the requests that they name, as pure functions, which
// their unit test checks with no cluster (SPEC-0026, "Tests"). Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { API_KUBE_PREFIX } from "./expected-refusals";
import { movedTo } from "./large-cluster";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";

type Fields = Record<string, any>;

/** The bin in the toolbar of a Cluster. */
export const DELETE_CLUSTER = "capi-delete-cluster";
/** The one path of the list of the Nodes that a confirmation sends (P11). */
export const NODES_PATH = "/api/v1/nodes";

/** The namespace of the steps, apart from that of the scaling: a policy on DELETE and Clusters with no controller. */
export const DELETION_NAMESPACE = "freelens-capi-deletion";

export interface DeletedCluster {
  readonly namespace: string;
  readonly name: string;
}

const inDeletion = (name: string): DeletedCluster => ({ namespace: DELETION_NAMESPACE, name });

/** The Cluster of `healthy`, deleted from its page (D1). */
export const FROM_THE_PAGE = inDeletion("freelens-capi-healthy");
/** That of `without-topology`, deleted from the root of its tree (D1). */
export const FROM_THE_TREE = inDeletion("freelens-capi-without-topology");
/** That of `machine-pools`, paused by either form and never deleted (D2, D5). */
export const PAUSED_BY_STEPS = inDeletion("freelens-capi-machine-pools");
/** That of `deleting`, whose deletion has a stage (D2). */
export const DELETING = inDeletion("freelens-capi-deleting");

// Those made by hand: Clusters with no control plane and no infrastructure, but the parts that a step reads.

/** One of a class that is not there, with its finalizer, a part that is paused and a Machine with a hook (D4). */
export const HELD = inDeletion("freelens-capi-deletion-held");
/** One of the same class with no finalizer, which one DELETE removes at once (D4). */
export const NOT_HELD = inDeletion("freelens-capi-deletion-not-held");
/** The one that a step makes look like the cluster that it runs in (D3). */
export const LIKE_THE_MANAGEMENT = inDeletion("freelens-capi-deletion-management");
/** The one that is made again under its name (D5). */
export const MADE_AGAIN = inDeletion("freelens-capi-deletion-again");
/** The one whose DELETE a policy refuses (D5). */
export const REFUSED_DELETION = inDeletion("freelens-capi-deletion-refused");
/** The one whose answer is lost (D5). */
export const LOST_ANSWER = inDeletion("freelens-capi-deletion-lost");
/** The one that a step applies with another manager (D4): no object of `deletionObjects`. */
export const APPLIED = inDeletion("freelens-capi-deletion-applied");

/** The class that no namespace has. */
export const ABSENT_CLASS = "freelens-capi-deletion-absent";
/** The parts of `HELD`, and the hook of its Machine. */
export const HELD_DEPLOYMENT = `${HELD.name}-md-0`;
export const HELD_MACHINE = `${HELD.name}-worker`;
export const HOOK = "test-environment";
export const HOOK_ANNOTATION = `pre-terminate.delete.hook.machine.cluster.x-k8s.io/${HOOK}`;

/** The two annotations by which a Node names its Cluster (P5). */
export const NODE_CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
export const NODE_CLUSTER_NAMESPACE = "cluster.x-k8s.io/cluster-namespace";

export const PAUSED_ANNOTATION = "cluster.x-k8s.io/paused";
/** The finalizer that a Cluster keeps while its controller deletes what it has. */
export const CLUSTER_FINALIZER = "cluster.cluster.x-k8s.io";

const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
const DEPLOYMENT_NAME = "cluster.x-k8s.io/deployment-name";

/** The sets of the fixtures that the steps move. */
export interface DeletionSets {
  readonly healthy: readonly KubeObject[];
  readonly withoutTopology: readonly KubeObject[];
  readonly machinePools: readonly KubeObject[];
  readonly deleting: readonly KubeObject[];
}

/** The objects of the steps, in their namespace: two sets can name one object, and the first that names it gives it. */
export function deletionObjects(sets: DeletionSets): KubeObject[] {
  const cluster = find(sets.healthy, "Cluster", FROM_THE_PAGE.name);
  const objects = new Map<string, KubeObject>();

  for (const object of [
    ...sets.healthy,
    ...sets.withoutTopology,
    ...sets.machinePools,
    ...sets.deleting,
    clusterByHand(cluster, HELD.name, { className: ABSENT_CLASS }),
    pausedDeployment(only(sets.withoutTopology, "MachineDeployment")),
    withHook(workerMachine(sets.withoutTopology, HELD, HELD_MACHINE)),
    clusterByHand(cluster, NOT_HELD.name, { className: ABSENT_CLASS, finalizers: [] }),
    ...[LIKE_THE_MANAGEMENT, MADE_AGAIN, REFUSED_DELETION, LOST_ANSWER].map(({ name }) => clusterByHand(cluster, name)),
  ]) {
    const key = `${object.kind}/${object.metadata.name}`;

    if (!objects.has(key)) objects.set(key, object);
  }
  return movedTo([...objects.values()], DELETION_NAMESPACE);
}

/** The Cluster that another tool applies: one with no finalizer yet, which no controller has seen (D4). */
export function appliedCluster({ healthy }: Pick<DeletionSets, "healthy">): KubeObject {
  const { apiVersion, kind, metadata, spec } = clusterByHand(
    find(healthy, "Cluster", FROM_THE_PAGE.name),
    APPLIED.name,
    { finalizers: [] },
  );

  return { apiVersion, kind, metadata: { name: metadata.name, namespace: DELETION_NAMESPACE }, spec };
}

/** The Machine of `LIKE_THE_MANAGEMENT` that has the provider ID of a Node of the cluster (D3), owned by the Cluster of that uid. */
export function machineOnNode(
  { withoutTopology }: Pick<DeletionSets, "withoutTopology">,
  providerID: string,
  uid: string,
): KubeObject {
  const { apiVersion, kind, metadata, spec } = workerMachine(
    withoutTopology,
    LIKE_THE_MANAGEMENT,
    `${LIKE_THE_MANAGEMENT.name}-worker`,
  );

  return {
    apiVersion,
    kind,
    metadata: {
      name: metadata.name,
      namespace: DELETION_NAMESPACE,
      labels: metadata.labels,
      ownerReferences: metadata.ownerReferences?.map((owner) => ({ ...owner, uid })),
    },
    spec: { ...spec, providerID },
  };
}

function find(objects: readonly KubeObject[], kind: string, name: string): KubeObject {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`The sets of the steps of the deletion hold no ${kind} ${name}`);
  return found;
}

function only(objects: readonly KubeObject[], kind: string): KubeObject {
  const [found, ...others] = objects.filter((object) => object.kind === kind);

  if (found === undefined || others.length > 0) throw new Error(`The set holds not one ${kind}`);
  return found;
}

// A Cluster with a name of its own, no control plane, no infrastructure and no status, as before its controller sees it,
// but for the finalizer, which its controller writes first.
function clusterByHand(
  from: KubeObject,
  name: string,
  { className, finalizers = [CLUSTER_FINALIZER] }: { className?: string; finalizers?: string[] } = {},
): KubeObject {
  const { clusterNetwork, topology } = structuredClone(from.spec) as Fields;

  return {
    apiVersion: from.apiVersion,
    kind: "Cluster",
    metadata: {
      name,
      namespace: from.metadata.namespace,
      creationTimestamp: from.metadata.creationTimestamp,
      finalizers,
    },
    spec: {
      clusterNetwork,
      ...(className === undefined ? {} : { topology: { classRef: { name: className }, version: topology.version } }),
    },
  };
}

function clusterOwner(name: string) {
  return { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name };
}

// The MachineDeployment of `HELD`, of one Machine, with the annotation of the pause and the condition that its
// controller answers it with (cluster-api-v1.15.1:util/paused/paused.go:94-115).
function pausedDeployment(from: KubeObject): KubeObject {
  const copy = structuredClone(from);
  const spec = copy.spec as Fields;
  const status = copy.status as Fields;
  const labels = { [CLUSTER_NAME]: HELD.name, [DEPLOYMENT_NAME]: HELD_DEPLOYMENT };

  copy.metadata = {
    ...copy.metadata,
    name: HELD_DEPLOYMENT,
    annotations: { ...copy.metadata.annotations, [PAUSED_ANNOTATION]: "" },
    labels: { [CLUSTER_NAME]: HELD.name },
    ownerReferences: [clusterOwner(HELD.name)],
  };
  spec.clusterName = HELD.name;
  spec.replicas = 1;
  spec.selector = { matchLabels: labels };
  spec.template.metadata = { labels };
  spec.template.spec.clusterName = HELD.name;
  status.replicas = 1;
  status.conditions = (status.conditions as Fields[]).map((condition) =>
    condition.type === "Paused"
      ? {
          ...condition,
          status: "True",
          reason: "Paused",
          message: `MachineDeployment has the ${PAUSED_ANNOTATION} annotation`,
        }
      : condition,
  );
  return copy;
}

// A worker Machine that its Cluster owns, on its own, made from the first worker of the set.
function workerMachine(objects: readonly KubeObject[], cluster: DeletedCluster, name: string): KubeObject {
  const from = objects.find(
    ({ kind, metadata }) => kind === "Machine" && metadata.labels?.[DEPLOYMENT_NAME] !== undefined,
  );

  if (from === undefined) throw new Error("The set holds no worker Machine");

  const copy = structuredClone(from);

  copy.metadata = {
    ...copy.metadata,
    name,
    annotations: {},
    labels: { [CLUSTER_NAME]: cluster.name },
    ownerReferences: [clusterOwner(cluster.name)],
  };
  (copy.spec as Fields).clusterName = cluster.name;
  return copy;
}

function withHook(machine: KubeObject): KubeObject {
  return { ...machine, metadata: { ...machine.metadata, annotations: { [HOOK_ANNOTATION]: "" } } };
}

export const DELETION_POLICY = "freelens-capi-actions-deletion";
export const DELETION_POLICY_WORDS = "The test of the deletion refuses this Cluster.";

/**
 * The policy that refuses the DELETE of one Cluster of the namespace, and its binding (D5). In a DELETE the object is
 * `oldObject`: `object` is null there.
 */
export function deletionPolicyObjects(): KubeObject[] {
  return [
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicy",
      metadata: { name: DELETION_POLICY },
      spec: {
        failurePolicy: "Fail",
        matchConstraints: {
          resourceRules: [
            {
              apiGroups: ["cluster.x-k8s.io"],
              apiVersions: ["v1beta2"],
              operations: ["DELETE"],
              resources: ["clusters"],
            },
          ],
        },
        validations: [
          {
            expression: `oldObject.metadata.name != "${REFUSED_DELETION.name}"`,
            message: DELETION_POLICY_WORDS,
            // The status of the refusal, 422, which is the default too.
            reason: "Invalid",
          },
        ],
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: DELETION_POLICY },
      spec: {
        policyName: DELETION_POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": DELETION_NAMESPACE } } },
      },
    },
  ];
}

// The requests

/** The path of a Cluster in the API of the cluster. */
export function clusterPathOf({ namespace, name }: DeletedCluster): string {
  return `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/clusters/${name}`;
}

/** The question about the permission: `delete` on the Cluster, by its namespace and its name (P10). */
export function deletionReviewOf({ namespace, name }: DeletedCluster): NamedWrite {
  return {
    method: "POST",
    path: `${API_KUBE_PREFIX}/apis/authorization.k8s.io/v1/selfsubjectaccessreviews`,
    query: "",
    body: {
      apiVersion: "authorization.k8s.io/v1",
      kind: "SelfSubjectAccessReview",
      spec: {
        resourceAttributes: { verb: "delete", group: "cluster.x-k8s.io", resource: "clusters", namespace, name },
      },
    },
  };
}

/** The DELETE, whole: no query, and the policy and the uid in its body (P3). */
export function deletionOf(cluster: DeletedCluster, uid: string): NamedWrite {
  return {
    method: "DELETE",
    path: `${API_KUBE_PREFIX}${clusterPathOf(cluster)}`,
    query: "",
    body: {
      kind: "DeleteOptions",
      apiVersion: "v1",
      propagationPolicy: "Background",
      preconditions: { uid },
    },
  };
}

/**
 * The lists of the Nodes among the requests of a frame, each by its path and its query: one for each confirmation, with
 * no query (P5, P11). A watch is none of them, and neither is the GET of one Node.
 */
export function nodeRequests(
  requests: readonly { readonly method: string; readonly url: string }[],
): readonly string[] {
  return requests.flatMap(({ method, url }) => {
    const { pathname, search, searchParams } = new URL(url);

    return method === "GET" && pathname === `${API_KUBE_PREFIX}${NODES_PATH}` && !searchParams.has("watch")
      ? [`${NODES_PATH}${search}`]
      : [];
  });
}

// The stages

/**
 * The stages of the deletion of a Cluster, in the order of F1. The first is that of a Cluster with a topology alone, while
 * the hooks of the runtime extensions are on, and lasts an instant when none holds the deletion (F4).
 */
export const STAGES = [
  "WaitingForBeforeDeleteHook",
  "WaitingForWorkersDeletion",
  "WaitingForControlPlaneDeletion",
  "WaitingForInfrastructureDeletion",
  "DeletionCompleted",
] as const;

/** The two that every deletion of the steps shows, each for some seconds. */
export const LASTING_STAGES = [
  "WaitingForWorkersDeletion",
  "WaitingForControlPlaneDeletion",
] as const satisfies readonly (typeof STAGES)[number][];

/**
 * The stage that the line of a view says, whose lines follow it with nothing between; undefined while none is written,
 * and the text as it is for one that is not of the project.
 */
export function stageOf(text: string): string | undefined {
  const said = text.replace(/^Stage: /, "");

  if (said === "none written yet") return undefined;
  return STAGES.find((stage) => said.startsWith(stage)) ?? said;
}

/**
 * What is wrong with the stages that a view, or `kubectl`, showed one after the other (R1): one that the project has not,
 * or one that comes after a later one. One may be missed: the last lasts less than the time between two reads.
 */
export function stageProblems(stages: readonly string[]): string[] {
  let last = -1;

  return stages.flatMap((stage) => {
    const place = (STAGES as readonly string[]).indexOf(stage);

    if (place === -1) return [`${stage} is no stage of a deletion`];
    if (place < last) return [`${stage} came after ${STAGES[last]}`];
    last = place;
    return [];
  });
}

// The Cluster of the real project (R1, R2)

/**
 * A Cluster of the class of another one, with one control plane Machine and one worker, as `kubectl create` makes it: the
 * labels that somebody gave the other, by which its network add-on comes, and nothing that a controller wrote.
 */
export function clusterLike(from: KubeObject, name: string): KubeObject {
  const { clusterNetwork, topology } = structuredClone(from.spec) as Fields;
  const [worker] = (topology?.workers?.machineDeployments ?? []) as Fields[];

  if (worker === undefined) throw new Error(`${from.metadata.name} has no MachineDeployment in its topology`);
  return {
    apiVersion: from.apiVersion,
    kind: "Cluster",
    metadata: {
      name,
      namespace: from.metadata.namespace,
      labels: Object.fromEntries(
        Object.entries(from.metadata.labels ?? {}).filter(([key]) => !key.split("/")[0].endsWith("cluster.x-k8s.io")),
      ),
    },
    spec: {
      clusterNetwork,
      topology: {
        ...topology,
        controlPlane: { ...topology.controlPlane, replicas: 1 },
        workers: { machineDeployments: [{ ...worker, replicas: 1 }] },
      },
    },
  };
}

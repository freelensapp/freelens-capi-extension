/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The objects that the sessions of the actions write (SPEC-0018, "Tests"), and the requests that a step of one names, as
// pure functions, which their unit test checks with no cluster: those of `actions.tests.ts`, moved to a namespace of its
// own from the files of the fixtures, with the few that no file has; those of `actions-real.tests.ts`, made from the
// MachineDeployment of the real project; and the policy of D3. Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { ACCESS_REVIEWS } from "./actions-page";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { movedTo } from "./large-cluster";
import { writesOfAnyGroup } from "./tree-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

type Fields = Record<string, any>;

/** The namespace of the session on the definitions, which is that of no state of the fixtures. */
export const ACTIONS_NAMESPACE = "freelens-capi-actions";

/** The object of a kind that an action writes. */
export interface ScaledTarget {
  readonly kind: "MachineDeployment" | "MachineSet" | "MachinePool";
  readonly namespace: string;
  readonly name: string;
}

/** The same, or what else a scaling writes: a Cluster, for a number of its topology, or a control plane. */
export type WrittenTarget = Omit<ScaledTarget, "kind"> & {
  readonly kind: ScaledTarget["kind"] | "Cluster" | "KubeadmControlPlane" | "KamajiControlPlane";
};

const inActions = (kind: ScaledTarget["kind"], name: string): ScaledTarget => ({
  kind,
  namespace: ACTIONS_NAMESPACE,
  name,
});

/** The Cluster of `without-topology`, in whose tree the MachinePool with no topology is. */
export const PLAIN_CLUSTER = "freelens-capi-without-topology";

/** The MachineDeployment of a Cluster with no topology, of 2 replicas (D1, D4). */
export const DEPLOYMENT = inActions("MachineDeployment", "freelens-capi-without-topology-md-0");
/** Its MachineSet, whose number it sets back (D2). */
export const SET_OF_DEPLOYMENT = inActions("MachineSet", "freelens-capi-without-topology-md-0-rpwxk");
/** The one with the two bounds of an autoscaler, 1 and 5, of 2 replicas (D2). */
export const AUTOSCALED = inActions("MachineDeployment", "freelens-capi-rollout-states-percentages");
/** One of 1 replica, for the policy that refuses 7 (D3). */
export const REFUSED = inActions("MachineDeployment", "freelens-capi-rollout-states-paused");
/** One of 2 replicas, which goes to 0 (D6). */
export const EMPTIED = inActions("MachineDeployment", "freelens-capi-rollout-states-on-delete");
/** Two whose number the topology of their Cluster sets, whose button writes it there. */
export const TOPOLOGY_DEPLOYMENT = inActions("MachineDeployment", "freelens-capi-healthy-md-0-m9x7h");
export const TOPOLOGY_POOL = inActions("MachinePool", "freelens-capi-machine-pools-mp-0-th24z");

// The ones that no file of the fixtures has.

/** A MachineSet that no MachineDeployment controls, of 2 replicas (D1). */
export const LONE_SET = inActions("MachineSet", "freelens-capi-actions-set");
/** A MachinePool of a Cluster with no topology, of 1 replica (D1). */
export const LONE_POOL = inActions("MachinePool", "freelens-capi-actions-pool");
/** A MachinePool whose topology has an entry for it with no number, of 1 replica (D2). */
export const UNSET_POOL = inActions("MachinePool", "freelens-capi-actions-unset");

/** The entry of that MachinePool in the topology of its Cluster. */
const UNSET_ENTRY = "mp-unset";

const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
const TOPOLOGY_POOL_NAME = "topology.cluster.x-k8s.io/pool-name";
const TOPOLOGY_PREFIX = "topology.cluster.x-k8s.io/";
// The labels of the project that make a Machine one of a MachineDeployment, or of a MachineSet.
const DEPLOYMENT_NAME = "cluster.x-k8s.io/deployment-name";
const SET_NAME = "cluster.x-k8s.io/set-name";

function find(objects: readonly KubeObject[], kind: string, name: string): KubeObject {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`The sets of the session of the actions hold no ${kind} ${name}`);
  return found;
}

function withoutTopology(labels: Record<string, string> | undefined): Record<string, string> {
  return Object.fromEntries(Object.entries(labels ?? {}).filter(([key]) => !key.startsWith(TOPOLOGY_PREFIX)));
}

// The MachineSet as the project keeps one that somebody made alone: its Cluster owns it and nothing controls it
// (cluster-api:core/reconcilers/machineset/machineset_controller.go), under a selector of its own, so that it counts
// no Machine of the MachineDeployment whose MachineSet it is made from.
function loneSet(from: KubeObject): KubeObject {
  const copy = structuredClone(from);
  const spec = copy.spec as Fields;
  const labels = { [CLUSTER_NAME]: spec.clusterName as string, [SET_NAME]: LONE_SET.name };

  copy.metadata = {
    ...copy.metadata,
    name: LONE_SET.name,
    annotations: {},
    labels: { [CLUSTER_NAME]: spec.clusterName as string },
    ownerReferences: [clusterOwner(spec.clusterName)],
  };
  spec.selector = { matchLabels: labels };
  spec.template.metadata = { labels };
  return copy;
}

function clusterOwner(name: string) {
  return { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name };
}

// The MachinePool of `machine-pools` in the Cluster with no topology, under a name of its own. It keeps the reference to
// the pool of the provider, by which the views tell that it keeps Machines.
function lonePool(from: KubeObject): KubeObject {
  const copy = structuredClone(from);
  const spec = copy.spec as Fields;
  const labels = { ...withoutTopology(copy.metadata.labels), [CLUSTER_NAME]: PLAIN_CLUSTER };

  copy.metadata = {
    ...copy.metadata,
    name: LONE_POOL.name,
    labels,
    ownerReferences: [clusterOwner(PLAIN_CLUSTER)],
  };
  spec.clusterName = PLAIN_CLUSTER;
  spec.template.metadata = { labels };
  spec.template.spec.clusterName = PLAIN_CLUSTER;
  return copy;
}

// The same MachinePool again, of the same Cluster, for a second entry of its topology.
function unsetPool(from: KubeObject): KubeObject {
  const copy = structuredClone(from);
  const labels = { ...copy.metadata.labels, [TOPOLOGY_POOL_NAME]: UNSET_ENTRY };

  copy.metadata = { ...copy.metadata, name: UNSET_POOL.name, labels };
  (copy.spec as Fields).template.metadata = { labels };
  return copy;
}

// The Cluster of `machine-pools` with that entry, which has a class and a name and leaves its number unset.
function withUnsetEntry(cluster: KubeObject): KubeObject {
  const copy = structuredClone(cluster);
  const { workers } = (copy.spec as Fields).topology;
  const [{ class: className }] = workers.machinePools;

  workers.machinePools.push({ class: className, name: UNSET_ENTRY });
  return copy;
}

/** The files of the fixtures that the session on the definitions reads, by their states. */
export interface ActionSets {
  readonly withoutTopology: readonly KubeObject[];
  readonly machinePools: readonly KubeObject[];
  readonly rolloutStates: readonly KubeObject[];
  readonly healthy: readonly KubeObject[];
  readonly paused: readonly KubeObject[];
}

/** Of a state its Cluster and its MachineDeployment, with nothing that they made. */
export function clusterAndDeployment(objects: readonly KubeObject[]): KubeObject[] {
  return objects.filter(({ kind }) => kind === "Cluster" || kind === "MachineDeployment");
}

/**
 * The objects of the session on the definitions, in its namespace: those of `without-topology`, of `machine-pools` and
 * of `rollout-states`, the Cluster and the MachineDeployment of `healthy` and of `paused`, and the three that no file
 * has. The sets were captured in a namespace each, so two of them can name one object: the first that names it gives it.
 */
export function actionObjects(sets: ActionSets): KubeObject[] {
  const pool = find(sets.machinePools, "MachinePool", TOPOLOGY_POOL.name);
  const objects = new Map<string, KubeObject>();

  for (const object of [
    ...sets.withoutTopology,
    ...sets.machinePools.map((each) => (each.kind === "Cluster" ? withUnsetEntry(each) : each)),
    ...sets.rolloutStates,
    ...clusterAndDeployment(sets.healthy),
    ...clusterAndDeployment(sets.paused),
    loneSet(find(sets.withoutTopology, "MachineSet", SET_OF_DEPLOYMENT.name)),
    lonePool(pool),
    unsetPool(pool),
  ]) {
    const key = `${object.kind}/${object.metadata.name}`;

    if (!objects.has(key)) objects.set(key, object);
  }
  return movedTo([...objects.values()], ACTIONS_NAMESPACE);
}

/**
 * An object as somebody makes it again under its name: what the API server or a controller gave the first is left out,
 * its uid above all (D4).
 */
export function madeAgain(object: KubeObject): KubeObject {
  const { apiVersion, kind, metadata, spec } = object;
  const { name, namespace, labels, annotations, ownerReferences } = metadata;

  return { apiVersion, kind, metadata: { name, namespace, labels, annotations, ownerReferences }, spec };
}

// The two objects of the real project (R2)

/**
 * A MachineDeployment, or a MachineSet, with 0 replicas and the templates of a MachineDeployment of a topology, in the
 * same Cluster, of which that topology says nothing: no label of the topology, and a selector of its own, so that the
 * two never count one Machine (R2).
 */
export function apartFrom(
  deployment: KubeObject,
  kind: "MachineDeployment" | "MachineSet",
  name: string,
  label: Readonly<Record<string, string>>,
): KubeObject {
  const { clusterName, template } = structuredClone(deployment.spec) as Fields;
  const own = { [CLUSTER_NAME]: clusterName as string, [kind === "MachineSet" ? SET_NAME : DEPLOYMENT_NAME]: name };

  return {
    apiVersion: deployment.apiVersion,
    kind,
    metadata: {
      name,
      namespace: deployment.metadata.namespace,
      labels: { [CLUSTER_NAME]: clusterName, ...label },
    },
    spec: {
      clusterName,
      replicas: 0,
      selector: { matchLabels: own },
      template: { metadata: { labels: own }, spec: template.spec },
    },
  };
}

// The policy of D3

/** The policy of the session and its binding, which are of the whole cluster and have one name. */
export const POLICY = "freelens-capi-actions-replicas";
export const POLICY_REFUSES = 7;
export const POLICY_WORDS = "Seven is the number that the test of the actions refuses.";

/** The policy that refuses 7 replicas on a MachineDeployment, and its binding to the namespace of the session alone. */
export function policyObjects(): KubeObject[] {
  return [
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicy",
      metadata: { name: POLICY },
      spec: {
        failurePolicy: "Fail",
        matchConstraints: {
          resourceRules: [
            {
              apiGroups: ["cluster.x-k8s.io"],
              apiVersions: ["v1beta2"],
              operations: ["UPDATE"],
              resources: ["machinedeployments"],
            },
          ],
        },
        validations: [
          {
            expression: `!has(object.spec.replicas) || object.spec.replicas != ${POLICY_REFUSES}`,
            message: POLICY_WORDS,
          },
        ],
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: POLICY },
      spec: {
        policyName: POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": ACTIONS_NAMESPACE } } },
      },
    },
  ];
}

// The requests that a step names

/** The plural of a kind, as the paths and `kubectl` have it. */
export function resourceOf({ kind }: Pick<WrittenTarget, "kind">): string {
  return `${kind.toLowerCase()}s`;
}

const CORE = { group: "cluster.x-k8s.io", version: "v1beta2" };
// The group and the version of the kinds that are not of the core.
const CONTROL_PLANES: Partial<Record<WrittenTarget["kind"], typeof CORE>> = {
  KubeadmControlPlane: { group: "controlplane.cluster.x-k8s.io", version: "v1beta2" },
  KamajiControlPlane: { group: "controlplane.cluster.x-k8s.io", version: "v1alpha2" },
};
const servedOf = ({ kind }: Pick<WrittenTarget, "kind">) => CONTROL_PLANES[kind] ?? CORE;

/** The plural of a kind with its version and its group, as `kubectl` takes it. */
export function versionedResourceOf(target: Pick<WrittenTarget, "kind">): string {
  const { group, version } = servedOf(target);

  return `${resourceOf(target)}.${version}.${group}`;
}

/** The path of the list of an object's kind in its namespace, in the API of the cluster, which its watch has too. */
export function listPathOf(target: WrittenTarget): string {
  const { group, version } = servedOf(target);

  return `/apis/${group}/${version}/namespaces/${target.namespace}/${resourceOf(target)}`;
}

/** The path of an object in the API of the cluster. */
export function pathOf(target: WrittenTarget): string {
  return `${listPathOf(target)}/${target.name}`;
}

/** A request that is no GET, whole: its method, its path on the frame, its query and its body. */
export interface NamedWrite {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: unknown;
}

/** The question about the permission that a confirmation asks once as it opens (SPEC-0018, G6). */
export function reviewOf({ kind, namespace, name }: WrittenTarget): NamedWrite {
  return {
    method: "POST",
    path: `${API_KUBE_PREFIX}${ACCESS_REVIEWS}`,
    query: "",
    body: {
      apiVersion: "authorization.k8s.io/v1",
      kind: "SelfSubjectAccessReview",
      spec: {
        resourceAttributes: {
          verb: "patch",
          group: servedOf({ kind }).group,
          resource: resourceOf({ kind }),
          namespace,
          name,
        },
      },
    },
  };
}

/** The PATCH of a scaling: the uid and the number shown, tested, then the new number (SPEC-0018, G2). */
export function scaleOf(target: WrittenTarget, uid: string, from: number, to: number): NamedWrite {
  return {
    method: "PATCH",
    path: `${API_KUBE_PREFIX}${pathOf(target)}`,
    query: "",
    body: [
      { op: "test", path: "/metadata/uid", value: uid },
      { op: "test", path: "/spec/replicas", value: from },
      { op: "replace", path: "/spec/replicas", value: to },
    ],
  };
}

/** The requests that are no GET among those recorded, but the metrics of the host (`writesOfAnyGroup`), each whole. */
export function namedWrites(
  requests: readonly { readonly method: string; readonly url: string; readonly body?: string }[],
): NamedWrite[] {
  return writesOfAnyGroup(requests).map((request) => {
    const { pathname, search } = new URL(request.url);
    const { body } = request as { readonly body?: string };

    return { method: request.method, path: pathname, query: search, body: parsed(body) };
  });
}

// The body as JSON; its text when it is none, which no request of an action has.
function parsed(body: string | undefined): unknown {
  if (body === undefined) return undefined;
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

// What `kubectl` reads back

/** The managers of the number of an object, by the key of the field itself (SPEC-0018, G3). */
export function managersOfReplicas(object: KubeObject): string[] {
  const entries = (object.metadata.managedFields ?? []) as Fields[];

  return entries
    .filter((entry) => entry.fieldsV1?.["f:spec"]?.["f:replicas"] !== undefined)
    .map((entry) => String(entry.manager));
}

/** What a step left of an object that is not its number as named, with the rest of its spec as it was: none when right. */
export function specProblems(before: KubeObject, after: KubeObject, replicas: number): string[] {
  const { replicas: _before, ...was } = (before.spec ?? {}) as Fields;
  const { replicas: now, ...is } = (after.spec ?? {}) as Fields;

  return [
    ...(now === replicas ? [] : [`spec.replicas is ${now}, and not ${replicas}`]),
    ...[...new Set([...Object.keys(was), ...Object.keys(is)])]
      .filter((key) => canonical(was[key]) !== canonical(is[key]))
      .map((key) => `spec.${key} changed`),
  ];
}

// A value as text, the keys of its objects in one order.
function canonical(value: unknown): string {
  return (
    JSON.stringify(value, (_key, each: unknown) =>
      typeof each === "object" && each !== null && !Array.isArray(each)
        ? Object.fromEntries(Object.entries(each).sort(([one], [other]) => (one < other ? -1 : 1)))
        : each,
    ) ?? "undefined"
  );
}

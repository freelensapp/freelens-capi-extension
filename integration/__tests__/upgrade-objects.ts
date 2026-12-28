/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The objects of the steps of the upgrade and the requests that they name (SPEC-0025, "Tests"), as pure functions with
// their unit cases in `test/upgrade-objects.test.ts`. Its name does not match `*.tests.ts`, so Vitest does not collect it
// as a session.

import { isDeepStrictEqual } from "node:util";
import { ACCESS_REVIEWS } from "./actions-page";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { movedTo } from "./large-cluster";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";

type Fields = Record<string, any>;

/** The policy of D5 and D6, which refuses one version on the Cluster and on its control plane. */
export const UPGRADE_POLICY = "freelens-capi-actions-version";
export const UPGRADE_POLICY_WORDS = "The test of the actions refuses this version.";

/** The files of the fixtures that the steps read, by their states. */
export type UpgradeSets = Readonly<
  Record<
    "healthy" | "machinePools" | "paused" | "upgrading" | "topologyDeferred" | "topologySharedClass",
    readonly KubeObject[]
  >
>;

/** The Clusters of the steps, by the state whose files make each. */
export const UPGRADE_CLUSTERS = {
  healthy: "freelens-capi-healthy",
  machinePools: "freelens-capi-machine-pools",
  paused: "freelens-capi-paused",
  upgrading: "freelens-capi-upgrading",
  topologyDeferred: "freelens-capi-topology-deferred",
  topologySharedClass: "freelens-capi-topology-shared-class",
} as const satisfies Record<keyof UpgradeSets, string>;

/** The class of the Clusters of the steps but the last two, which lists no version until a step gives it a list. */
export const UPGRADE_CLASS = "quick-start";
/** The class of `topology-shared-class`, which stays in the namespace of the fixtures of `topology-states`. */
export const SHARED_CLASS = { namespace: "freelens-capi-topology-states", name: "topology-full" } as const;

/**
 * The namespace of the steps, beside the one of their session: `healthy` and `machine-pools` are there already for the
 * scaling, under the names of their files.
 */
export function upgradeNamespaceOf(namespace: string): string {
  return `${namespace}-upgrade`;
}

/**
 * The objects of the steps, in a namespace. The sets were captured in a namespace each, and most name their class and its
 * templates alike: the first that names an object gives it.
 */
export function upgradeObjects(sets: UpgradeSets, namespace: string): KubeObject[] {
  const objects = new Map<string, KubeObject>();

  for (const state of Object.keys(UPGRADE_CLUSTERS) as (keyof UpgradeSets)[]) {
    if (!sets[state].some(({ kind, metadata }) => kind === "Cluster" && metadata.name === UPGRADE_CLUSTERS[state])) {
      throw new Error(`The set ${state} of the steps of the upgrade holds no Cluster ${UPGRADE_CLUSTERS[state]}`);
    }
    for (const object of sets[state]) {
      const key = `${object.kind}/${object.metadata.name}`;

      if (!objects.has(key)) objects.set(key, object);
    }
  }
  return movedTo([...objects.values()], namespace);
}

/** The version of a number of minor versions after one, with the patch given: `v1.38.4` one after `v1.37.0`. */
export function minorsAfter(version: string, minors: number, patch = 0): string {
  const [, major, minor] = /^v(\d+)\.(\d+)\./.exec(version) ?? [];

  if (minor === undefined) throw new Error(`${version} is no version of Kubernetes`);
  return `v${major}.${Number(minor) + minors}.${patch}`;
}

// The two resources of an upgrade, with the group of each and the field that holds its version.
const RESOURCES = {
  clusters: { group: "cluster.x-k8s.io", refuses: "!has(object.spec.topology) || object.spec.topology.version" },
  kubeadmcontrolplanes: { group: "controlplane.cluster.x-k8s.io", refuses: "object.spec.version" },
} as const;

export type UpgradedResource = keyof typeof RESOURCES;

/** The name of a resource as `kubectl` takes it, at the version of the requests. */
export function versionedResource(resource: UpgradedResource): string {
  return `${resource}.v1beta2.${RESOURCES[resource].group}`;
}

/** The policy that refuses a version on one of the two resources, and its binding to the namespace. */
export function upgradePolicyObjects(resource: UpgradedResource, version: string, namespace: string): KubeObject[] {
  const { group, refuses } = RESOURCES[resource];

  return [
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicy",
      metadata: { name: UPGRADE_POLICY },
      spec: {
        failurePolicy: "Fail",
        matchConstraints: {
          resourceRules: [
            { apiGroups: [group], apiVersions: ["v1beta2"], operations: ["UPDATE"], resources: [resource] },
          ],
        },
        validations: [{ expression: `${refuses} != '${version}'`, message: UPGRADE_POLICY_WORDS }],
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: UPGRADE_POLICY },
      spec: {
        policyName: UPGRADE_POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": namespace } } },
      },
    },
  ];
}

/** An object of the requests of an upgrade, as `kubectl` read it. */
export interface UpgradedObject {
  readonly namespace: string;
  readonly name: string;
  readonly uid: string;
}

/** The path of an object of an upgrade in the API of the cluster. */
export function upgradePathOf(
  resource: UpgradedResource | "clusterclasses",
  { namespace, name }: Pick<UpgradedObject, "namespace" | "name">,
): string {
  const { group } = RESOURCES[resource === "clusterclasses" ? "clusters" : resource];

  return `/apis/${group}/v1beta2/namespaces/${namespace}/${resource}/${name}`;
}

/** The PATCH of the Cluster, whole ("The requests"). */
export function upgradeOf(cluster: UpgradedObject, paused: boolean | null, from: string, to: string): NamedWrite {
  return {
    method: "PATCH",
    path: `${API_KUBE_PREFIX}${upgradePathOf("clusters", cluster)}`,
    query: "",
    body: [
      { op: "test", path: "/metadata/uid", value: cluster.uid },
      { op: "test", path: "/spec/paused", value: paused },
      { op: "test", path: "/spec/topology/version", value: from },
      { op: "replace", path: "/spec/topology/version", value: to },
    ],
  };
}

/** The dry run on the control plane, whole. */
export function checkOf(controlPlane: UpgradedObject, version: string): NamedWrite {
  return {
    method: "PATCH",
    path: `${API_KUBE_PREFIX}${upgradePathOf("kubeadmcontrolplanes", controlPlane)}`,
    query: "?dryRun=All",
    body: [
      { op: "test", path: "/metadata/uid", value: controlPlane.uid },
      { op: "add", path: "/spec/version", value: version },
    ],
  };
}

/** The question about the right to patch the Cluster, or its control plane. */
export function reviewOfUpgrade(
  resource: UpgradedResource,
  { namespace, name }: Pick<UpgradedObject, "namespace" | "name">,
): NamedWrite {
  return {
    method: "POST",
    path: `${API_KUBE_PREFIX}${ACCESS_REVIEWS}`,
    query: "",
    body: {
      apiVersion: "authorization.k8s.io/v1",
      kind: "SelfSubjectAccessReview",
      spec: { resourceAttributes: { verb: "patch", group: RESOURCES[resource].group, resource, namespace, name } },
    },
  };
}

/** What of the spec of a Cluster changed beside the version of its topology. */
export function changedBesideVersion(before: KubeObject, after: KubeObject): string[] {
  const { topology: topologyBefore, ...was } = (before.spec ?? {}) as Fields;
  const { topology: topologyAfter, ...is } = (after.spec ?? {}) as Fields;
  const { version: _before, ...topologyWas } = (topologyBefore ?? {}) as Fields;
  const { version: _after, ...topologyIs } = (topologyAfter ?? {}) as Fields;

  return [...changedKeys(was, is, "spec"), ...changedKeys(topologyWas, topologyIs, "spec.topology")];
}

// The keys whose values differ, a key that came or went among them, whatever the order of the keys of the values.
function changedKeys(was: Fields, is: Fields, under: string): string[] {
  return [...new Set([...Object.keys(was), ...Object.keys(is)])]
    .filter((key) => !isDeepStrictEqual(was[key], is[key]))
    .map((key) => `${under}.${key} changed`);
}

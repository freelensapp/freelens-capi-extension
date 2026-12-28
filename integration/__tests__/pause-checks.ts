/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pause of a Cluster as the sessions read it (SPEC-0019, "Tests"): the test ids of its controls, the objects that the
// steps write, and what each step expects of a request, of an object read back and of the row "Paused objects", as pure
// functions, which `test/pause-checks.test.ts` checks with no cluster. The words are written by hand and never taken from
// those of the views.

import { ACCESS_REVIEWS } from "./actions-page";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { movedTo } from "./large-cluster";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

type Fields = Record<string, any>;

/** The icons of the toolbar, the text button at the line of the pause, and the row of the section Status. */
export const PAUSE_ICON = "capi-pause";
export const RESUME_ICON = "capi-resume";
export const RESUME_TEXT = "capi-details-resume";
export const PAUSED_OBJECTS = "capi-details-paused-objects";

export const PAUSED_ANNOTATION = "cluster.x-k8s.io/paused";
const ANNOTATION_PATH = "/metadata/annotations/cluster.x-k8s.io~1paused";

export type PauseVerb = "pause" | "resume";

// The two forms of a pause

/** The two forms of the pause of a Cluster, each as the API server has it; null for one that is not there. */
export interface PauseForms {
  readonly field: boolean | null;
  readonly annotation: string | null;
}

export function formsOf(cluster: KubeObject): PauseForms {
  return {
    field: ((cluster.spec as Fields | undefined)?.paused as boolean | undefined) ?? null,
    annotation: cluster.metadata.annotations?.[PAUSED_ANNOTATION] ?? null,
  };
}

/** What differs between a Cluster before a step and after it, but the two forms of the pause; none when all is well. */
export function changedBesidePause(before: KubeObject, after: KubeObject): readonly string[] {
  const [was, is] = [before, after].map(besidePause);

  return [...new Set([...Object.keys(was), ...Object.keys(is)])]
    .filter((key) => canonical(was[key]) !== canonical(is[key]))
    .map((key) => `${key} changed`);
}

// Every field that a user or a controller sets, by its path: the status, and what the API server counts for itself, the
// generation, the version and the managers of the fields, change with any write.
function besidePause({ metadata, spec }: KubeObject): Fields {
  const { paused: _paused, ...rest } = (spec ?? {}) as Fields;
  const { [PAUSED_ANNOTATION]: _annotation, ...annotations } = metadata.annotations ?? {};
  const kept = {
    uid: metadata.uid,
    deletionTimestamp: metadata.deletionTimestamp,
    labels: metadata.labels ?? {},
    annotations,
    finalizers: metadata.finalizers ?? [],
    ownerReferences: metadata.ownerReferences ?? [],
  };

  return Object.fromEntries([
    ...Object.entries(kept).map(([key, value]) => [`metadata.${key}`, value]),
    ...Object.entries(rest).map(([key, value]) => [`spec.${key}`, value]),
  ]);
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

// The requests

/** The operations of the one PATCH of an action, from the forms that the Cluster has ("The requests"). */
export function expectedPausePatch(verb: PauseVerb, cluster: KubeObject): readonly unknown[] {
  const { field, annotation } = formsOf(cluster);
  const uid = { op: "test", path: "/metadata/uid", value: cluster.metadata.uid };
  const fieldIs = { op: "test", path: "/spec/paused", value: field };
  const annotationIs = { op: "test", path: ANNOTATION_PATH, value: annotation };
  const removeField = { op: "remove", path: "/spec/paused" };
  const removeAnnotation = { op: "remove", path: ANNOTATION_PATH };

  if (verb === "pause") {
    if (field === true) throw new Error(`${cluster.metadata.name} is paused by its field already`);
    return [uid, fieldIs, { op: field === null ? "add" : "replace", path: "/spec/paused", value: true }];
  }
  if (field === true && annotation !== null) return [uid, fieldIs, annotationIs, removeField, removeAnnotation];
  if (annotation !== null) return [uid, fieldIs, annotationIs, removeAnnotation];
  if (field !== true) throw new Error(`Nothing pauses ${cluster.metadata.name}`);
  // The annotation is tested where it could be: with no annotations at all the path has no parent, and fails.
  return [uid, ...(cluster.metadata.annotations === undefined ? [] : [annotationIs]), fieldIs, removeField];
}

/** A request that is no GET, whole: its method, its path on the frame, its query and its body. */
export interface NamedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: unknown;
}

/** The path of a Cluster in the API of the cluster. */
export function clusterPath({ metadata }: KubeObject): string {
  return `/apis/cluster.x-k8s.io/v1beta2/namespaces/${metadata.namespace}/clusters/${metadata.name}`;
}

/** The question about the permission that the confirmation of either action asks once as it opens (SPEC-0018, G6). */
export function reviewOfPause({ metadata }: KubeObject): NamedRequest {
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
          group: "cluster.x-k8s.io",
          resource: "clusters",
          namespace: metadata.namespace,
          name: metadata.name,
        },
      },
    },
  };
}

/** The requests of an action that was confirmed: the question, then the one PATCH. */
export function requestsOfPause(verb: PauseVerb, cluster: KubeObject): readonly NamedRequest[] {
  return [
    reviewOfPause(cluster),
    {
      method: "PATCH",
      path: `${API_KUBE_PREFIX}${clusterPath(cluster)}`,
      query: "",
      body: expectedPausePatch(verb, cluster),
    },
  ];
}

/** The lines of "What is written" of an action, from the forms that the Cluster has: an empty annotation is said as "". */
export function writtenLines(verb: PauseVerb, cluster: KubeObject): readonly string[] {
  const { field, annotation } = formsOf(cluster);

  if (verb === "pause") return [`spec.paused: ${field ?? "not set"} -> true`];
  return [
    ...(field === true ? ["spec.paused: true -> not set"] : []),
    ...(annotation === null
      ? []
      : [`metadata.annotations[${PAUSED_ANNOTATION}]: ${annotation === "" ? '""' : annotation} -> not set`]),
  ];
}

// The row "Paused objects"

/** The kinds that the list and the panel of the host count, and those that the tree counts too. */
const LIST_KINDS = [
  "KubeadmControlPlane",
  "MachineDeployment",
  "MachineSet",
  "MachinePool",
  "Machine",
  "MachineHealthCheck",
  "DevCluster",
];
const TREE_KINDS = [...LIST_KINDS, "KubeadmConfig", "DevMachine"];

/** The same kinds as `kubectl` names them. */
export const COUNTED_RESOURCES = [
  "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io",
  "machinedeployments.v1beta2.cluster.x-k8s.io",
  "machinesets.v1beta2.cluster.x-k8s.io",
  "machinepools.v1beta2.cluster.x-k8s.io",
  "machines.v1beta2.cluster.x-k8s.io",
  "machinehealthchecks.v1beta2.cluster.x-k8s.io",
  "devclusters.v1beta2.infrastructure.cluster.x-k8s.io",
  "kubeadmconfigs.v1beta2.bootstrap.cluster.x-k8s.io",
  "devmachines.v1beta2.infrastructure.cluster.x-k8s.io",
];

/** The objects of a Cluster that the row of a place counts, the Cluster itself left out. */
export function countedObjects(
  objects: readonly KubeObject[],
  cluster: string,
  place: "list" | "tree",
): readonly KubeObject[] {
  const kinds = place === "tree" ? TREE_KINDS : LIST_KINDS;

  return objects.filter(
    ({ kind, metadata, spec }) =>
      kinds.includes(kind) &&
      (metadata.labels?.["cluster.x-k8s.io/cluster-name"] === cluster || spec?.clusterName === cluster),
  );
}

/** An object as the views name it in a list, "Machine md-0-abc", and many of them in one order. */
export function namesOf(objects: readonly KubeObject[]): string[] {
  return objects.map(({ kind, metadata }) => `${kind} ${metadata.name}`).sort();
}

/** What the row says: its two numbers, whether it speaks of after the resume, and the objects that each sentence names. */
export interface PausedRow {
  readonly said: number;
  readonly all: number;
  readonly still: readonly string[];
  readonly notYet: readonly string[];
  readonly doNotSay: readonly string[];
  /** Whether it ends in the sentence of the list and of the panel of the host. */
  readonly treeCounts: boolean;
}

/** The row from its text; undefined for one that does not count, as while a kind loads. No name of the steps has a dot. */
export function pausedRowOf(text: string): PausedRow | undefined {
  const words = text.replace(/\s+/g, " ");
  const counted = /(\d+) of (\d+) (?:still )?say that they are paused/.exec(words);
  const namesAfter = (before: RegExp) => {
    const names = new RegExp(`${before.source}: ([^.]*)\\.`).exec(words)?.[1];

    return names === undefined ? [] : names.split(", ").sort();
  };

  if (counted === null) return undefined;
  return {
    said: Number(counted[1]),
    all: Number(counted[2]),
    still: namesAfter(/still say that they are paused/),
    notYet: namesAfter(/Not yet/),
    doNotSay: namesAfter(/\d+ do(?:es)? not say/),
    treeCounts: words.includes("The tree counts every object."),
  };
}

// The condition Paused

/** The status of the condition Paused of an object; undefined for an object that has none. */
export function pausedConditionOf(object: KubeObject): string | undefined {
  return conditionsOf(object).find(({ type }) => type === "Paused")?.status;
}

/** The conditions of an object with its condition Paused at another status, as its controller would write it (F4). */
export function withPaused(object: KubeObject, status: "True" | "False", at: string): readonly Fields[] {
  if (pausedConditionOf(object) === undefined) {
    throw new Error(`${object.kind} ${object.metadata.name} has no condition Paused`);
  }
  return conditionsOf(object).map((condition) =>
    condition.type === "Paused"
      ? { ...condition, status, reason: status === "True" ? "Paused" : "NotPaused", lastTransitionTime: at }
      : condition,
  );
}

/** The status and the reason of a condition, as `False Paused`. */
export function conditionWords(object: KubeObject, type: string): string {
  const condition = conditionsOf(object).find((each) => each.type === type);

  return condition === undefined ? "none" : `${condition.status} ${condition.reason}`;
}

function conditionsOf({ status }: KubeObject): readonly Fields[] {
  return ((status as Fields | undefined)?.conditions ?? []) as readonly Fields[];
}

// The objects of the steps

/** The Clusters of the steps on the definitions, by the state of the fixtures that each comes from. */
export const STEP_CLUSTERS = {
  healthy: "freelens-capi-healthy",
  paused: "freelens-capi-paused",
  deleting: "freelens-capi-deleting",
} as const;

/**
 * The objects of the three states in one namespace. Each state was captured in a namespace of its own, with a class of one
 * name: the first that names an object gives it.
 */
export function pauseObjects(sets: readonly (readonly KubeObject[])[], namespace: string): KubeObject[] {
  const objects = new Map<string, KubeObject>();

  for (const object of sets.flat()) {
    const key = `${object.kind}/${object.metadata.name}`;

    if (!objects.has(key)) objects.set(key, object);
  }
  return movedTo([...objects.values()], namespace);
}

/** The hook that holds the deletion of a Machine before its drain, of the steps alone (R2). */
export const PRE_DRAIN_HOOK = "pre-drain.delete.hook.machine.cluster.x-k8s.io/freelens-capi-pause";

/**
 * A MachineDeployment of 1 replica from another of the same Cluster, under its own name: what the API server and the
 * controllers gave the first is left out, and its name in the labels that place its Machines is the new one (R2).
 */
export function deploymentLike(object: KubeObject, name: string): KubeObject {
  const { selector, template, ...spec } = structuredClone(object.spec) as Fields;
  const own = (labels: Record<string, string> = {}) =>
    Object.fromEntries(
      Object.entries(labels).map(([key, value]) => [key, value === object.metadata.name ? name : value]),
    );

  // With no label of its own the two would count one another's Machines.
  if (!Object.values(selector?.matchLabels ?? {}).includes(object.metadata.name)) {
    throw new Error(`The selector of ${object.metadata.name} does not hold its name`);
  }
  return {
    apiVersion: object.apiVersion,
    kind: object.kind,
    metadata: { name, namespace: object.metadata.namespace, labels: own(object.metadata.labels) },
    spec: {
      ...spec,
      replicas: 1,
      selector: { ...selector, matchLabels: own(selector?.matchLabels) },
      template: { ...template, metadata: { ...template.metadata, labels: own(template.metadata?.labels) } },
    },
  };
}

// The policy of D5

/** The policy of the steps and its binding, which are of the whole cluster and have one name. */
export const PAUSE_POLICY = "freelens-capi-actions-pause";
export const PAUSE_POLICY_WORDS = "The test of the actions refuses this pause.";

/** The policy that refuses the field on one Cluster, and its binding to the namespace of the steps alone. */
export function pausePolicyObjects(namespace: string, cluster: string): KubeObject[] {
  return [
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicy",
      metadata: { name: PAUSE_POLICY },
      spec: {
        failurePolicy: "Fail",
        matchConstraints: {
          resourceRules: [
            {
              apiGroups: ["cluster.x-k8s.io"],
              apiVersions: ["v1beta2"],
              operations: ["UPDATE"],
              resources: ["clusters"],
              resourceNames: [cluster],
            },
          ],
        },
        validations: [{ expression: "!has(object.spec.paused) || !object.spec.paused", message: PAUSE_POLICY_WORDS }],
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: PAUSE_POLICY },
      spec: {
        policyName: PAUSE_POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": namespace } } },
      },
    },
  ];
}

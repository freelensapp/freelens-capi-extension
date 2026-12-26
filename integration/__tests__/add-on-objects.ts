/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The objects `add-on-states` of SPEC-0014, "The fixtures": three Clusters of one namespace, thirteen
// ClusterResourceSets, each in a state of its own, and the bindings of the Clusters, as pure data that the unit tests
// read with no cluster and that the session of the page of the ClusterResourceSets applies with `applyObjects` in a
// namespace of their own and removes at its end. They are no fixture set, since a set holds one Cluster. Each status is
// written as the controllers of the project write it, with no Secret and no ConfigMap: what a ClusterResourceSet names
// is a kind and a name. Every time is an offset from CAPTURE_TIME, as in the files of the fixtures.
//
// Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { CAPTURE_TIME, shiftTime } from "../../e2e/scripts/fixtures.mts";

import type { KubeObject, ObjectMetadata } from "../../e2e/scripts/fixtures.mts";

// The namespace of the objects: a namespace of the scripts, which `applyObjects` and `removeObjects` accept.
export const ADD_ON_NAMESPACE = "freelens-capi-add-on-states";

// The three Clusters: the first two carry the label that the ClusterResourceSets of both select, the third does not.
export const ADD_ON_CLUSTERS = { a: "add-on-a", b: "add-on-b", c: "add-on-c" } as const;

// The ClusterResourceSets, each with the name of its state.
export const ADD_ON_SETS = [
  "complete",
  "missing",
  "apply-failed",
  "unreadable",
  "wrong-type",
  "read-failed",
  "unreachable",
  "left-behind",
  "stale",
  "no-selector",
  "paused",
  "reconcile",
  "deleting",
] as const;

type AddOnSet = (typeof ADD_ON_SETS)[number];

const ADDONS = "addons.cluster.x-k8s.io/v1beta2";

// The label that the first two Clusters carry and that the ClusterResourceSets of both select; those of one Cluster
// select the label of its name, which every Cluster has.
const ADD_ONS_LABEL = "test-environment.freelens.app/add-ons";
const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";

const BOTH = { matchLabels: { [ADD_ONS_LABEL]: "true" } };
const ONLY_A = { matchLabels: { [CLUSTER_NAME_LABEL]: ADD_ON_CLUSTERS.a } };
const ONLY_B = { matchLabels: { [CLUSTER_NAME_LABEL]: ADD_ON_CLUSTERS.b } };
// The label of a Cluster that is gone, with its binding.
const NONE = { matchLabels: { [CLUSTER_NAME_LABEL]: "add-on-gone" } };
// The schema of both releases accepts an empty selector, which selects no Cluster; the webhook of the project refuses
// it, and the cluster of the definitions, which these objects go to, runs none.
const EMPTY = {};

// What the ClusterResourceSets name: a kind and a name, of objects that do not exist.
interface Resource {
  readonly kind: "ConfigMap" | "Secret";
  readonly name: string;
}

const NETWORK: Resource = { kind: "ConfigMap", name: "network-manifests" };
const STORAGE: Resource = { kind: "ConfigMap", name: "storage-manifests" };
const REGISTRY: Resource = { kind: "Secret", name: "registry-manifests" };

// A time as an offset in seconds before the capture.
function before(seconds: number): string {
  return shiftTime(CAPTURE_TIME, -seconds);
}

// A condition of v1beta2, observed at the first generation.
function condition(type: string, status: "True" | "False", reason: string, seconds: number, message = "") {
  return { lastTransitionTime: before(seconds), message, observedGeneration: 1, reason, status, type };
}

function metadataOf(name: string, seconds: number, more: Partial<ObjectMetadata> = {}): ObjectMetadata {
  return { creationTimestamp: before(seconds), name, namespace: ADD_ON_NAMESPACE, ...more };
}

// A Cluster past its first provisioning, available, with a control plane of one replica and no worker. The control
// plane and the infrastructure cluster that it names are not among the objects.
function clusterObject(name: string, labels: Readonly<Record<string, string>>): KubeObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: metadataOf(name, 3600, {
      finalizers: ["cluster.cluster.x-k8s.io"],
      labels: { [CLUSTER_NAME_LABEL]: name, ...labels },
    }),
    spec: {
      clusterNetwork: { pods: { cidrBlocks: ["192.168.0.0/16"] }, serviceDomain: "cluster.local" },
      controlPlaneEndpoint: { host: `${name}.example.com`, port: 6443 },
      controlPlaneRef: {
        apiGroup: "controlplane.cluster.x-k8s.io",
        kind: "KubeadmControlPlane",
        name: `${name}-control-plane`,
      },
      infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name },
    },
    status: {
      conditions: [
        condition("Available", "True", "Available", 3300),
        condition("RemoteConnectionProbe", "True", "ProbeSucceeded", 3400),
        condition("InfrastructureReady", "True", "Ready", 3500),
        condition("ControlPlaneInitialized", "True", "Initialized", 3400),
        condition("ControlPlaneAvailable", "True", "Available", 3300),
        condition("WorkersAvailable", "True", "NoWorkers", 3590),
        condition("RollingOut", "False", "NotRollingOut", 3590),
        condition("Remediating", "False", "NotRemediating", 3590),
        condition("ScalingDown", "False", "NotScalingDown", 3590),
        condition("ScalingUp", "False", "NotScalingUp", 3400),
        condition("ControlPlaneMachinesReady", "True", "Ready", 3300),
        condition("WorkerMachinesReady", "True", "NoReplicas", 3590),
        condition("ControlPlaneMachinesUpToDate", "True", "UpToDate", 3590),
        condition("WorkerMachinesUpToDate", "True", "NoReplicas", 3590),
        condition("Paused", "False", "NotPaused", 3599),
        condition("Deleting", "False", "NotDeleting", 3590),
      ],
      controlPlane: {
        availableReplicas: 1,
        desiredReplicas: 1,
        readyReplicas: 1,
        replicas: 1,
        upToDateReplicas: 1,
        versions: [{ replicas: 1, version: "v1.37.0" }],
      },
      initialization: { controlPlaneInitialized: true, infrastructureProvisioned: true },
      observedGeneration: 1,
      phase: "Provisioned",
    },
  };
}

// The deprecated condition of a failure. Its message is the text of an error, which no view may show: the synthetic one
// of each ClusterResourceSet holds a mark of its own.
function failure(set: AddOnSet, reason: string, severity: "Error" | "Warning", seconds: number) {
  return {
    lastTransitionTime: before(seconds),
    message: `error of the add-on: never-shown-${set}`,
    reason,
    severity,
    status: "False",
    type: "ResourcesApplied",
  };
}

const NOT_PAUSED = condition("Paused", "False", "NotPaused", 1799);

// The status of a ClusterResourceSet whose last reconcile ended with no error, which alone writes the generation that
// it observed.
function appliedStatus(seconds: number) {
  return {
    conditions: [condition("ResourcesApplied", "True", "Applied", seconds), NOT_PAUSED],
    deprecated: {
      v1beta1: { conditions: [{ lastTransitionTime: before(seconds), status: "True", type: "ResourcesApplied" }] },
    },
    observedGeneration: 1,
  };
}

function failedStatus(
  set: AddOnSet,
  seconds: number,
  [reason, message]: readonly [string, string],
  [deprecated, severity]: readonly [string, "Error" | "Warning"],
) {
  return {
    conditions: [condition("ResourcesApplied", "False", reason, seconds, message), NOT_PAUSED],
    deprecated: { v1beta1: { conditions: [failure(set, deprecated, severity, seconds)] } },
  };
}

const INTERNAL_ERROR = ["InternalError", "Please check controller logs for errors"] as const;

function setObject(
  name: AddOnSet,
  clusterSelector: object,
  resources: readonly Resource[],
  status: Record<string, unknown>,
  { strategy = "ApplyOnce", metadata = {} }: { strategy?: string; metadata?: Partial<ObjectMetadata> } = {},
): KubeObject {
  return {
    apiVersion: ADDONS,
    kind: "ClusterResourceSet",
    metadata: metadataOf(name, 1800, { finalizers: ["addons.cluster.x-k8s.io"], ...metadata }),
    spec: { clusterSelector, resources, strategy },
    status,
  };
}

function setObjects(): KubeObject[] {
  return [
    setObject("complete", BOTH, [NETWORK, REGISTRY], appliedStatus(1500)),
    // The project skips a resource that it does not find, and ends with `True` when nothing else fails (fact 3).
    setObject("missing", BOTH, [NETWORK, STORAGE], appliedStatus(1400)),
    setObject(
      "apply-failed",
      BOTH,
      [NETWORK],
      failedStatus(
        "apply-failed",
        1300,
        ["NotApplied", "Failed to apply ClusterResourceSet resources to Cluster"],
        ["ApplyFailed", "Warning"],
      ),
    ),
    // A content that is no list of Kubernetes objects writes no condition (fact 6).
    setObject("unreadable", BOTH, [STORAGE], { conditions: [NOT_PAUSED] }),
    setObject(
      "wrong-type",
      ONLY_A,
      [REGISTRY],
      failedStatus(
        "wrong-type",
        1200,
        ["WrongSecretType", `Secret type of resource ${REGISTRY.name} is not supported`],
        ["WrongSecretType", "Warning"],
      ),
    ),
    setObject(
      "read-failed",
      ONLY_A,
      [NETWORK],
      failedStatus("read-failed", 1100, INTERNAL_ERROR, ["RetrievingResourceFailed", "Warning"]),
    ),
    setObject(
      "unreachable",
      ONLY_B,
      [NETWORK],
      failedStatus("unreachable", 1000, INTERNAL_ERROR, ["RemoteClusterClientFailed", "Error"]),
    ),
    // The Cluster that it could not reach is gone: its last reconcile found no Cluster, ended with no error and left
    // the conditions as they were (fact 7).
    setObject("left-behind", NONE, [NETWORK], {
      ...failedStatus("left-behind", 1000, INTERNAL_ERROR, ["RemoteClusterClientFailed", "Error"]),
      observedGeneration: 1,
    }),
    setObject("stale", ONLY_A, [NETWORK], appliedStatus(900)),
    setObject("no-selector", EMPTY, [NETWORK], { conditions: [NOT_PAUSED], observedGeneration: 1 }),
    // Paused since its creation: the controller writes this condition and nothing else (fact 2).
    setObject(
      "paused",
      ONLY_A,
      [NETWORK],
      {
        conditions: [
          condition("Paused", "True", "Paused", 1799, "ClusterResourceSet has the cluster.x-k8s.io/paused annotation"),
        ],
      },
      { metadata: { annotations: { "cluster.x-k8s.io/paused": "" } } },
    ),
    setObject("reconcile", BOTH, [NETWORK], appliedStatus(800), { strategy: "Reconcile" }),
    // Its deletion raised its generation, as the API server does, and the controller has not reconciled it since.
    setObject("deleting", ONLY_A, [NETWORK], appliedStatus(700), {
      metadata: { deletionTimestamp: before(60), generation: 2 },
    }),
  ];
}

// A hash as the project writes it, of no content.
const HASH = `sha256:${"0123456789abcdef".repeat(4)}`;

function applied(resource: Resource, seconds: number) {
  return { applied: true, hash: HASH, ...resource, lastAppliedTime: before(seconds) };
}

// An apply that failed, with the hash of what was tried, and a content that could not be read, with none (facts 5, 6).
function applyFailed(resource: Resource, seconds: number) {
  return { ...applied(resource, seconds), applied: false };
}

function notRead(resource: Resource, seconds: number) {
  return { applied: false, ...resource, lastAppliedTime: before(seconds) };
}

// The binding of a Cluster, with the name of the Cluster, owned by every ClusterResourceSet that it holds an entry for;
// an entry with no resource is the one that the project writes before it reaches the Cluster (fact 4).
function bindingObject(
  cluster: string,
  entries: readonly (readonly [set: AddOnSet, resources?: readonly object[]])[],
): KubeObject {
  return {
    apiVersion: ADDONS,
    kind: "ClusterResourceSetBinding",
    metadata: metadataOf(cluster, 1790, {
      ownerReferences: entries.map(([set]) => ({ apiVersion: ADDONS, kind: "ClusterResourceSet", name: set })),
    }),
    spec: {
      bindings: entries.map(([set, resources]) => ({
        clusterResourceSetName: set,
        ...(resources === undefined ? {} : { resources }),
      })),
      clusterName: cluster,
    },
  };
}

function bindingObjects(): KubeObject[] {
  return [
    bindingObject(ADD_ON_CLUSTERS.a, [
      ["complete", [applied(NETWORK, 1510), applied(REGISTRY, 1505)]],
      ["missing", [applied(NETWORK, 1410)]],
      ["apply-failed", [applied(NETWORK, 1310)]],
      ["unreadable", [notRead(STORAGE, 120)]],
      ["stale", [applied(NETWORK, 900)]],
      ["reconcile", [applied(NETWORK, 810)]],
      ["deleting", [applied(NETWORK, 700)]],
    ]),
    bindingObject(ADD_ON_CLUSTERS.b, [
      ["complete", [applied(NETWORK, 1502), applied(REGISTRY, 1500)]],
      ["missing", [applied(NETWORK, 1400)]],
      ["apply-failed", [applyFailed(NETWORK, 90)]],
      ["unreadable", [notRead(STORAGE, 110)]],
      ["unreachable"],
      ["reconcile", [applied(NETWORK, 800)]],
    ]),
    // The Cluster that `stale` no longer selects: a resource that it no longer names, and none of the one that it
    // names.
    bindingObject(ADD_ON_CLUSTERS.c, [["stale", [applied(STORAGE, 1700)]]]),
  ];
}

// The Clusters, the ClusterResourceSets and the bindings, new objects at each call, so that a test may change them.
export function addOnObjects(): KubeObject[] {
  const { a, b, c } = ADD_ON_CLUSTERS;
  const selected = { [ADD_ONS_LABEL]: "true" };

  // A copy of each, since they are built with values that they share.
  return [
    clusterObject(a, selected),
    clusterObject(b, selected),
    clusterObject(c, {}),
    ...setObjects(),
    ...bindingObjects(),
  ].map((object) => structuredClone(object));
}

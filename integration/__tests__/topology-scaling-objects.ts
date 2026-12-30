/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The objects and the requests of the steps that scale through the topology of a Cluster, and the control planes
// (SPEC-0018, D1, D2, D4, D6, D7, R1, R3): plain data, which `test/topology-scaling-objects.test.ts` holds.

import { isDeepStrictEqual } from "node:util";
import { madeAgain } from "./actions-objects";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { movedTo } from "./large-cluster";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite, WrittenTarget } from "./actions-objects";

type Fields = Record<string, any>;

/** Where a number is written in a Cluster: the entry of a list by its index and its name, or the control plane. */
export type TopologyPlace =
  | {
      readonly list: "machineDeployments" | "machinePools";
      readonly index: number;
      readonly name: string;
    }
  | "controlPlane";

/** The namespace of the steps, beside that of the session. */
export function topologyScalingNamespaceOf(namespace: string): string {
  return `${namespace}-scaling`;
}

// The objects

/** The files of the fixtures that the steps read, by their states. */
export type TopologyScalingSets = Readonly<
  Record<"healthy" | "machinePools" | "controlPlaneRemediating" | "kamajiHealthy", readonly KubeObject[]>
>;

/** The Clusters of the steps, by the state whose files make each. */
export const SCALING_CLUSTERS = {
  healthy: "freelens-capi-healthy",
  machinePools: "freelens-capi-machine-pools",
  controlPlaneRemediating: "freelens-capi-control-plane-remediating",
  kamajiHealthy: "freelens-capi-kamaji-healthy",
} as const satisfies Record<keyof TopologyScalingSets, string>;

/** The entry of the MachineDeployment of `healthy`, which has 2, and that of the MachinePool of `machine-pools`, 1. */
export const DEPLOYMENT_ENTRY = "md-0";
export const POOL_ENTRY = "mp-0";
/** The number of the MachinePool of `healthy` that has the name of its MachineDeployment, and no object (D4). */
export const TWIN_REPLICAS = 7;

/** The Cluster with no topology that the steps make, and its KubeadmControlPlane, of 3 (D6). */
export const PLAIN_SCALING = "freelens-capi-actions-control-plane";

const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
const TOPOLOGY_PREFIX = "topology.cluster.x-k8s.io/";

const inTopology = (object: KubeObject): Fields => (object.spec as Fields).topology;

function only(objects: readonly KubeObject[], kind: string): KubeObject {
  const found = objects.filter((object) => object.kind === kind);

  if (found.length !== 1) throw new Error(`${found.length} objects of a set are a ${kind}, not one`);
  return found[0];
}

// An entry of the MachinePools under the name of that of the MachineDeployments: each list keys its own entries, so the
// API server takes both.
function withTwin(cluster: KubeObject): KubeObject {
  const copy = structuredClone(cluster);
  const { workers } = inTopology(copy);
  const [{ class: className, name }] = workers.machineDeployments;

  if (name !== DEPLOYMENT_ENTRY) throw new Error(`The entry of ${cluster.metadata.name} is ${name}`);
  workers.machinePools = [{ class: className, name, replicas: TWIN_REPLICAS }];
  return copy;
}

const withoutTopology = (values: Readonly<Record<string, string>> | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(values ?? {}).filter(([key]) => !key.startsWith(TOPOLOGY_PREFIX)));

// The Cluster and the control plane of a set as somebody makes them with no class: no topology, no label of one, and the
// one that names the other.
function plainPair(objects: readonly KubeObject[]): KubeObject[] {
  const cluster = structuredClone(madeAgain(only(objects, "Cluster")));
  const controlPlane = structuredClone(madeAgain(only(objects, "KubeadmControlPlane")));
  const { topology: _topology, ...spec } = cluster.spec as Fields;

  return [
    {
      ...cluster,
      metadata: {
        ...cluster.metadata,
        name: PLAIN_SCALING,
        labels: { ...withoutTopology(cluster.metadata.labels), [CLUSTER_NAME]: PLAIN_SCALING },
      },
      spec: { ...spec, controlPlaneRef: { ...spec.controlPlaneRef, name: PLAIN_SCALING } },
    },
    {
      ...controlPlane,
      metadata: {
        ...controlPlane.metadata,
        name: PLAIN_SCALING,
        labels: { ...withoutTopology(controlPlane.metadata.labels), [CLUSTER_NAME]: PLAIN_SCALING },
        ownerReferences: [
          { ...controlPlane.metadata.ownerReferences?.[0], name: PLAIN_SCALING },
        ] as KubeObject["metadata"]["ownerReferences"],
      },
    },
  ];
}

/**
 * The objects of the steps, in a namespace: those of three states whole, of `kamaji-healthy` its Cluster and its control
 * plane alone, and the two with no topology. Two states can name one object: the first that names it gives it.
 */
export function topologyScalingObjects(sets: TopologyScalingSets, namespace: string): KubeObject[] {
  const objects = new Map<string, KubeObject>();

  for (const object of [
    ...sets.healthy.map((each) => (each.kind === "Cluster" ? withTwin(each) : each)),
    ...sets.machinePools,
    ...sets.controlPlaneRemediating,
    only(sets.kamajiHealthy, "Cluster"),
    only(sets.kamajiHealthy, "KamajiControlPlane"),
    ...plainPair(sets.controlPlaneRemediating),
  ]) {
    const key = `${object.kind}/${object.metadata.name}`;

    if (!objects.has(key)) objects.set(key, object);
  }
  return movedTo([...objects.values()], namespace);
}

/** An object as the requests of a scaling name it, with the kind that it was read as. */
export function writtenOf({ kind, metadata: { name, namespace } }: KubeObject): WrittenTarget {
  return { kind: kind as WrittenTarget["kind"], namespace: String(namespace), name };
}

// The requests that a step names

const pathOfNumber = (place: TopologyPlace): string =>
  place === "controlPlane"
    ? "/spec/topology/controlPlane/replicas"
    : `/spec/topology/workers/${place.list}/${place.index}/replicas`;

/** The field of a number of a topology as the confirmation names it, an entry by its name. */
export function labelOfNumber(place: TopologyPlace): string {
  return place === "controlPlane"
    ? "spec.topology.controlPlane.replicas"
    : `spec.topology.workers.${place.list}[${place.name}].replicas`;
}

// The path of an object at the version that it was read at.
function pathOfObject({ apiVersion, metadata }: KubeObject, resource: string): string {
  return `${API_KUBE_PREFIX}/apis/${apiVersion}/namespaces/${metadata.namespace}/${resource}/${metadata.name}`;
}

/** The PATCH of a number in the topology of a Cluster, whole, as the step names it. */
export function topologyScaleOf(cluster: KubeObject, place: TopologyPlace, from: number, to: number): NamedWrite {
  const path = pathOfNumber(place);

  return {
    method: "PATCH",
    path: pathOfObject(cluster, "clusters"),
    query: "",
    body: [
      { op: "test", path: "/metadata/uid", value: cluster.metadata.uid },
      ...(place === "controlPlane"
        ? []
        : [{ op: "test", path: `/spec/topology/workers/${place.list}/${place.index}/name`, value: place.name }]),
      { op: "test", path, value: from },
      { op: "replace", path, value: to },
    ],
  };
}

/** The dry run of G10 on a control plane, whole. */
export function scaleCheckOf(controlPlane: KubeObject, resource: string, to: number): NamedWrite {
  return {
    method: "PATCH",
    path: pathOfObject(controlPlane, resource),
    query: "?dryRun=All",
    body: [
      { op: "test", path: "/metadata/uid", value: controlPlane.metadata.uid },
      { op: "add", path: "/spec/replicas", value: to },
    ],
  };
}

// The policy of D7

/** The policy of the steps and its binding, which are of the whole cluster and have one name. */
export const SCALING_POLICY = "freelens-capi-actions-control-plane";
/** The numbers that it refuses, each odd, with the reason of its answer, the status of that reason and its sentence. */
export const SCALING_REFUSALS = [
  { replicas: 5, reason: "Invalid", status: "422", words: "The test of the actions refuses five members." },
  { replicas: 7, reason: "Forbidden", status: "403", words: "The test of the actions forbids seven members." },
] as const;

/** The policy that refuses a number of a control plane with the reason Invalid, and another with Forbidden (D7). */
export function scalingPolicyObjects(namespace: string): readonly KubeObject[] {
  return [
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicy",
      metadata: { name: SCALING_POLICY },
      spec: {
        failurePolicy: "Fail",
        matchConstraints: {
          resourceRules: [
            {
              apiGroups: ["controlplane.cluster.x-k8s.io"],
              apiVersions: ["v1beta2"],
              operations: ["UPDATE"],
              resources: ["kubeadmcontrolplanes"],
            },
          ],
        },
        validations: SCALING_REFUSALS.map(({ replicas, reason, words }) => ({
          expression: `!has(object.spec.replicas) || object.spec.replicas != ${replicas}`,
          reason,
          message: words,
        })),
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: SCALING_POLICY },
      spec: {
        policyName: SCALING_POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": namespace } } },
      },
    },
  ];
}

// What `kubectl` reads back

// The holder of a number in a topology: the entry at that index, or the control plane.
const holderOf = (topology: Fields | undefined, place: TopologyPlace): Fields | undefined =>
  place === "controlPlane" ? topology?.controlPlane : topology?.workers?.[place.list]?.[place.index];

/** The number that the topology of a Cluster has at a place; an entry of another name there is an error. */
export function numberAt(cluster: KubeObject, place: TopologyPlace): number | undefined {
  const holder = holderOf(inTopology(cluster), place);

  if (place !== "controlPlane" && holder?.name !== place.name) {
    throw new Error(
      `${cluster.metadata.name} has the entry ${holder?.name} at ${pathOfNumber(place)}, not ${place.name}`,
    );
  }
  return holder?.replicas;
}

/** The place of now of an entry of a list, found by its name; undefined for one that is not there. */
export function placeOfEntry(
  cluster: KubeObject,
  list: "machineDeployments" | "machinePools",
  name: string,
): Exclude<TopologyPlace, "controlPlane"> | undefined {
  const entries: Fields[] = inTopology(cluster)?.workers?.[list] ?? [];
  const index = entries.findIndex((entry) => entry.name === name);

  return index === -1 ? undefined : { list, index, name };
}

/** What a step left of a Cluster that is not its number as named, with the rest of its spec as it was: none when right. */
export function topologyProblems(before: KubeObject, after: KubeObject, place: TopologyPlace, to: number): string[] {
  // The spec with no number at that place, whatever its entry is called.
  const rest = ({ spec }: KubeObject) => {
    const copy = structuredClone(spec) as Fields;

    delete holderOf(copy.topology, place)?.replicas;
    return copy;
  };
  const now = holderOf(inTopology(after), place)?.replicas;
  const [was, is] = [rest(before), rest(after)];

  return [
    ...(now === to ? [] : [`${labelOfNumber(place)} is ${now}, and not ${to}`]),
    ...[...new Set([...Object.keys(was), ...Object.keys(is)])]
      .filter((key) => !isDeepStrictEqual(was[key], is[key]))
      .map((key) => `spec.${key} changed`),
  ];
}

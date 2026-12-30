/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The three marks of a Machine as the sessions read them (SPEC-0021, "Tests"): the test ids of the menu and of the row
// Marks, the requests that a step names and what is read back, as pure functions, which
// `test/machine-marks-checks.test.ts` checks with no cluster. The words are written by hand and never taken from those of
// the views.

import { ACCESS_REVIEWS } from "./actions-page";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { machinePathOf, machineStepObjects } from "./machine-deletion-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { DeletedMachine } from "./machine-deletion-checks";

/** The namespace that the steps on the definitions make and delete, apart from that of the deletions. */
export const MARKS_NAMESPACE = "freelens-capi-marks";

export type MarkName = "first" | "remediate" | "skip";

/** The button that opens the menu, its items, and the row of the section Place with one of its lines. */
export const MACHINE_MARKS_BUTTON = "capi-machine-marks";
export const MARK_ITEMS: Readonly<Record<MarkName, string>> = {
  first: "capi-machine-mark-first",
  remediate: "capi-machine-mark-remediate",
  skip: "capi-machine-mark-skip",
};
export const MARKS_ROW = "capi-machine-place-marks";
export const MARK_LINE = "capi-machine-place-mark";

export const MARK_KEYS: Readonly<Record<MarkName, string>> = {
  first: "cluster.x-k8s.io/delete-machine",
  remediate: "cluster.x-k8s.io/remediate-machine",
  skip: "cluster.x-k8s.io/skip-remediation",
};

/** The words of each item, by whether its mark is set. */
export const MARK_LABELS: Readonly<Record<MarkName, { readonly set: string; readonly unset: string }>> = {
  first: { set: "Mark to go first", unset: "Unmark as first to go" },
  remediate: { set: "Force remediation", unset: "Withdraw the remediation" },
  skip: { set: "Skip remediation", unset: "Stop skipping remediation" },
};

/** The states whose objects the steps move there. The first that names an object gives it. */
export const MARK_STATES = [
  "healthy",
  "without-topology",
  "machine-pools",
  "control-plane-remediating",
  "health-check-states",
] as const;

/** The Machines of the steps, by what each stands for. */
export const MARK_MACHINES = {
  /** Two workers of a MachineSet, with no annotations at all. */
  worker: "freelens-capi-without-topology-md-0-rpwxk-hghvs",
  other: "freelens-capi-without-topology-md-0-rpwxk-mts4f",
  /** The member of a control plane that its health check found unhealthy, with two annotations of the project. */
  member: "freelens-capi-control-plane-remediating-r8m2q-v5j8k",
  /** The instance of a MachinePool, which no health check of the fixtures watches. */
  instance: "worker-bpnyd0",
  /** One that skips its remediation, and a healthy one whose health check allows no more unhealthy target. */
  skipped: "freelens-capi-health-check-states-workers-h8wqj",
  atTheBound: "freelens-capi-health-check-states-workers-bk4zt",
} as const;

/** The Cluster in whose tree the steps open the worker. */
export const MARK_CLUSTER = "freelens-capi-without-topology";

/** The health checks of the steps: of the two workers, which no health check of their state watches, and of the instance. */
export const WORKERS_CHECK = "freelens-capi-marks-workers";
export const INSTANCE_CHECK = "freelens-capi-marks-instance";

// The health check of the fixtures from which the steps make theirs, for a spec that the API server takes.
const CHECK_COPIED = "freelens-capi-healthy-md-0-m9x7h";

function checkFrom(
  objects: readonly KubeObject[],
  name: string,
  cluster: string,
  matchLabels: Readonly<Record<string, string>>,
  targets: readonly string[],
): KubeObject {
  const copied = objects.find(({ kind, metadata }) => kind === "MachineHealthCheck" && metadata.name === CHECK_COPIED);

  if (copied === undefined) throw new Error(`No MachineHealthCheck ${CHECK_COPIED} among the objects of the steps`);

  const { creationTimestamp } = copied.metadata as { readonly creationTimestamp?: string };

  return structuredClone({
    ...copied,
    metadata: {
      name,
      namespace: MARKS_NAMESPACE,
      labels: { "cluster.x-k8s.io/cluster-name": cluster },
      ...(creationTimestamp === undefined ? {} : { creationTimestamp }),
    },
    spec: { ...copied.spec, clusterName: cluster, selector: { matchLabels } },
    status: {
      ...copied.status,
      expectedMachines: targets.length,
      currentHealthy: targets.length,
      remediationsAllowed: targets.length,
      targets,
    },
  }) as KubeObject;
}

/** The objects of the steps, from those of `MARK_STATES` in their order, with the health check of the two workers. */
export function markStepObjects(sets: readonly (readonly KubeObject[])[]): KubeObject[] {
  const objects = machineStepObjects(sets, MARKS_NAMESPACE);

  return [
    ...objects,
    checkFrom(
      objects,
      WORKERS_CHECK,
      MARK_CLUSTER,
      { "cluster.x-k8s.io/deployment-name": "freelens-capi-without-topology-md-0" },
      [MARK_MACHINES.worker, MARK_MACHINES.other],
    ),
  ];
}

/** The health check of the instance of the MachinePool, which a step makes once it read what the menu says with none. */
export function instanceCheckOf(objects: readonly KubeObject[]): KubeObject {
  return checkFrom(
    objects,
    INSTANCE_CHECK,
    "freelens-capi-machine-pools",
    { "cluster.x-k8s.io/pool-name": "freelens-capi-machine-pools-mp-0-th24z" },
    [MARK_MACHINES.instance],
  );
}

// The requests that a step names

/** The question about the permission that the confirmation of a mark asks once as it opens: a `patch` of the Machine. */
export function markReviewOf({ namespace, name }: DeletedMachine): NamedWrite {
  return {
    method: "POST",
    path: `${API_KUBE_PREFIX}${ACCESS_REVIEWS}`,
    query: "",
    body: {
      apiVersion: "authorization.k8s.io/v1",
      kind: "SelfSubjectAccessReview",
      spec: {
        resourceAttributes: { verb: "patch", group: "cluster.x-k8s.io", resource: "machines", namespace, name },
      },
    },
  };
}

const pointerOf = (mark: MarkName) => `/metadata/annotations/${MARK_KEYS[mark].replaceAll("/", "~1")}`;

function patchOf(machine: DeletedMachine, uid: string, change: readonly unknown[]): NamedWrite {
  return {
    method: "PATCH",
    path: `${API_KUBE_PREFIX}${machinePathOf(machine)}`,
    query: "",
    body: [{ op: "test", path: "/metadata/uid", value: uid }, ...change],
  };
}

/** The one PATCH that sets a mark, whole, by the two rows of "What is written": `bare` for no annotations at all. */
export function markOf(machine: DeletedMachine, uid: string, mark: MarkName, bare: boolean): NamedWrite {
  return patchOf(
    machine,
    uid,
    bare
      ? [
          { op: "test", path: "/metadata/annotations", value: null },
          { op: "add", path: "/metadata/annotations", value: { [MARK_KEYS[mark]]: "" } },
        ]
      : [
          { op: "test", path: pointerOf(mark), value: null },
          { op: "add", path: pointerOf(mark), value: "" },
        ],
  );
}

/** The one PATCH that takes a mark off, whole, with the value that the confirmation showed. */
export function unmarkOf(machine: DeletedMachine, uid: string, mark: MarkName, value: string): NamedWrite {
  return patchOf(machine, uid, [
    { op: "test", path: pointerOf(mark), value },
    { op: "remove", path: pointerOf(mark) },
  ]);
}

// What is read back

/** The annotations of an object, none for one that has no map of them. */
export const annotationsOf = ({ metadata }: KubeObject): Readonly<Record<string, string>> =>
  (metadata.annotations ?? {}) as Readonly<Record<string, string>>;

/** Whether an object has no annotations at all, which the first of the two rows of "What is written" asks for. */
export const isBare = ({ metadata }: KubeObject): boolean => metadata.annotations === undefined;

/**
 * What a step left of the annotations of a Machine that is not what it asked, `value` for the mark and null for one that
 * was taken off: none when right. The Machine is the same one, by its uid.
 */
export function annotationProblems(
  before: KubeObject,
  after: KubeObject,
  mark: MarkName,
  value: string | null,
): readonly string[] {
  const { [MARK_KEYS[mark]]: _, ...others } = annotationsOf(before);
  const expected: Readonly<Record<string, string>> = value === null ? others : { ...others, [MARK_KEYS[mark]]: value };
  const found = annotationsOf(after);
  const said = (map: Readonly<Record<string, string>>, key: string) =>
    Object.hasOwn(map, key) ? JSON.stringify(map[key]) : "not there";

  return [
    ...(after.metadata.uid === before.metadata.uid ? [] : ["another Machine has the name"]),
    ...[...new Set([...Object.keys(expected), ...Object.keys(found)])]
      .sort()
      .filter((key) => said(expected, key) !== said(found, key))
      .map((key) => `${key} is ${said(found, key)}, expected ${said(expected, key)}`),
  ];
}

/** The reason of a condition of an object, with its status, as `False HasRemediateAnnotation`; undefined with none. */
export function verdictOf(object: KubeObject, type: string): string | undefined {
  const conditions = (object.status?.conditions ?? []) as readonly {
    readonly type?: string;
    readonly status?: string;
    readonly reason?: string;
  }[];
  const condition = conditions.find((each) => each.type === type);

  return condition === undefined ? undefined : `${condition.status} ${condition.reason}`;
}

// The scaling of R2, with `kubectl`

/**
 * The JSON patch that writes the replicas of one MachineDeployment of the topology of a Cluster, whose place is tested by
 * its name; and the number that is there.
 */
export function topologyScaleOf(
  cluster: KubeObject,
  name: string,
  replicas: number,
): { readonly from: number; readonly patch: readonly unknown[] } {
  const { topology } = (cluster.spec ?? {}) as {
    readonly topology?: {
      readonly workers?: {
        readonly machineDeployments?: readonly { readonly name: string; readonly replicas?: number }[];
      };
    };
  };
  const entries = topology?.workers?.machineDeployments ?? [];
  const index = entries.findIndex((entry) => entry.name === name);
  const from = entries[index]?.replicas;

  if (from === undefined) throw new Error(`The topology of ${cluster.metadata.name} sets no replicas of ${name}`);

  const path = `/spec/topology/workers/machineDeployments/${index}`;

  return {
    from,
    patch: [
      { op: "test", path: `${path}/name`, value: name },
      { op: "replace", path: `${path}/replicas`, value: replicas },
    ],
  };
}

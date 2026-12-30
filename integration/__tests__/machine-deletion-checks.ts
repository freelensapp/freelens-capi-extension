/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The deletion of a Machine as the sessions read it (SPEC-0021, "Tests"): the test ids of its controls, the objects and
// the policy of its steps, the requests that a step names and what is read back, as pure functions, which
// `test/machine-deletion-checks.test.ts` checks with no cluster. The words are written by hand and never taken from those
// of the views.

import { ACCESS_REVIEWS } from "./actions-page";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { movedTo } from "./large-cluster";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";

/** The icon Delete of the toolbar of a Machine, and the line of a deletion that its control plane holds. */
export const MACHINE_DELETE = "capi-machine-delete";
export const STAGE_HELD = "capi-machine-stage-held";

/** The Machines as `kubectl` names them, at the version that the views read. */
export const MACHINES = "machines.v1beta2.cluster.x-k8s.io";

/** The namespace of the steps on the definitions, which is that of no state of the fixtures. */
export const MACHINES_NAMESPACE = "freelens-capi-machines";

/** The states whose objects the steps move there. The first that names an object gives it. */
export const MACHINE_STATES = [
  "healthy",
  "without-topology",
  "machine-pools",
  "control-plane-single",
  "control-plane-remediating",
  "health-check-states",
  "kamaji-healthy",
] as const;

/** The Machines of the steps, by what each stands for. */
export const STEP_MACHINES = {
  /** Two workers of the MachineSet of a Cluster with no topology, and two of one that a topology made. */
  worker: "freelens-capi-without-topology-md-0-rpwxk-hghvs",
  replaced: "freelens-capi-without-topology-md-0-rpwxk-mts4f",
  treeWorker: "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
  refused: "freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
  /** The instance of a MachinePool, a Machine that nothing owns but its Cluster, a worker of a control plane of Kamaji. */
  instance: "worker-bpnyd0",
  alone: "freelens-capi-health-check-states-alone",
  tenantWorker: "freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss",
  /** The only control plane Machine of its Cluster. */
  only: "freelens-capi-control-plane-single-k4n7w-p9r2t",
  /** Three members of one control plane: two that are healthy, and one with its etcd False. */
  member: "freelens-capi-control-plane-remediating-r8m2q-c4w7d",
  other: "freelens-capi-control-plane-remediating-r8m2q-f2n9s",
  unhealthy: "freelens-capi-control-plane-remediating-r8m2q-v5j8k",
} as const;

/** The Clusters in whose trees the steps open a Machine. */
export const STEP_CLUSTERS = {
  healthy: "freelens-capi-healthy",
  remediating: "freelens-capi-control-plane-remediating",
} as const;

/** The objects of the steps, from those of `MACHINE_STATES` in their order, each once, in the namespace of the steps. */
export function machineStepObjects(
  sets: readonly (readonly KubeObject[])[],
  namespace: string = MACHINES_NAMESPACE,
): KubeObject[] {
  const objects = new Map<string, KubeObject>();

  for (const object of sets.flat()) {
    const key = `${object.apiVersion} ${object.kind} ${object.metadata.name}`;

    if (!objects.has(key)) objects.set(key, object);
  }
  return movedTo([...objects.values()], namespace);
}

// The policy of D5

/** The policy of the steps and its binding, which are of the whole cluster and have one name, and its sentence. */
export const DELETION_POLICY = "freelens-capi-machines-deletion";
export const DELETION_POLICY_WORDS = "This Machine is the one that the test of the deletions keeps.";

/** The policy that refuses the deletion of one Machine, and its binding to the namespace of the steps alone. */
export function deletionPolicyObjects(name: string): KubeObject[] {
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
              resources: ["machines"],
            },
          ],
        },
        // The object of a DELETE is null: the one that goes is the old one.
        validations: [{ expression: `oldObject.metadata.name != "${name}"`, message: DELETION_POLICY_WORDS }],
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: DELETION_POLICY },
      spec: {
        policyName: DELETION_POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": MACHINES_NAMESPACE } } },
      },
    },
  ];
}

// The requests that a step names

/** A Machine that a step deletes. */
export interface DeletedMachine {
  readonly namespace: string;
  readonly name: string;
}

/** The path of a Machine in the API of the cluster. */
export function machinePathOf({ namespace, name }: DeletedMachine): string {
  return `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machines/${name}`;
}

/** The question about the permission that the confirmation asks once as it opens (SPEC-0018, G6). */
export function deletionReviewOf({ namespace, name }: DeletedMachine): NamedWrite {
  return {
    method: "POST",
    path: `${API_KUBE_PREFIX}${ACCESS_REVIEWS}`,
    query: "",
    body: {
      apiVersion: "authorization.k8s.io/v1",
      kind: "SelfSubjectAccessReview",
      spec: {
        resourceAttributes: { verb: "delete", group: "cluster.x-k8s.io", resource: "machines", namespace, name },
      },
    },
  };
}

/** The one DELETE, whole: no query, its policy and its precondition in the body (K1). */
export function deletionOf(machine: DeletedMachine, uid: string): NamedWrite {
  return {
    method: "DELETE",
    path: `${API_KUBE_PREFIX}${machinePathOf(machine)}`,
    query: "",
    body: {
      kind: "DeleteOptions",
      apiVersion: "v1",
      propagationPolicy: "Background",
      preconditions: { uid },
    },
  };
}

// What `kubectl` writes and reads

interface Condition {
  readonly type?: string;
}

/**
 * A condition of a Machine written over what its status has, whole, as the JSON patch of `kubectl patch
 * --subresource=status --type json`: the uid of the Machine is tested, and the type at the place that the patch replaces.
 */
export function withCondition(
  machine: KubeObject,
  type: string,
  status: "True" | "False" | "Unknown",
  reason: string,
  at: string = new Date().toISOString().replace(/\.\d+Z$/, "Z"),
): readonly unknown[] {
  const uid = machine.metadata.uid as string | undefined;
  const conditions = machine.status?.conditions as readonly Condition[] | undefined;

  if (uid === undefined || conditions === undefined) {
    throw new Error(`The Machine ${machine.metadata.name} has no ${uid === undefined ? "uid" : "conditions"}`);
  }

  const place = conditions.findIndex((condition) => condition.type === type);
  const value = { type, status, reason, message: "Written by a test of the deletions.", lastTransitionTime: at };

  return [
    { op: "test", path: "/metadata/uid", value: uid },
    ...(place === -1
      ? [{ op: "add", path: "/status/conditions/-", value }]
      : [
          { op: "test", path: `/status/conditions/${place}/type`, value: type },
          { op: "replace", path: `/status/conditions/${place}`, value },
        ]),
  ];
}

/** The status of a condition of an object; undefined where it is not written. */
export function conditionOf(object: KubeObject, type: string): string | undefined {
  const conditions = (object.status?.conditions ?? []) as readonly (Condition & { readonly status?: string })[];

  return conditions.find((condition) => condition.type === type)?.status;
}

const controllerOf = ({ metadata }: KubeObject) => metadata.ownerReferences?.find((owner) => owner.controller === true);

export const isDeleting = ({ metadata }: KubeObject): boolean => metadata.deletionTimestamp !== undefined;

/** The Machines that an owner controls, by its kind and its uid or its name, that are not being deleted. */
export function machinesOf(machines: readonly KubeObject[], kind: string, owner: string): readonly KubeObject[] {
  return machines.filter((machine) => {
    const controller = controllerOf(machine);

    return !isDeleting(machine) && controller?.kind === kind && (controller.uid === owner || controller.name === owner);
  });
}

/** Whether a Machine is Running, by its phase, with nothing deleting it. */
export function isRunning(machine: KubeObject): boolean {
  return !isDeleting(machine) && machine.status?.phase === "Running";
}

/**
 * The Machines that came since `before`, by their names, in one reading. More than one at a time after one deletion says
 * that its owner made too many.
 */
export function newMachines(before: readonly KubeObject[], now: readonly KubeObject[]): readonly string[] {
  const known = new Set(before.map(({ metadata }) => metadata.uid));

  return now
    .filter(({ metadata }) => !known.has(metadata.uid))
    .map(({ metadata }) => metadata.name)
    .sort();
}

/** What a control plane still misses to have this many members, each running, and its etcd healthy: none when it is so. */
export function membersNotSettled(
  machines: readonly KubeObject[],
  controlPlane: KubeObject,
  replicas: number,
): readonly string[] {
  // Those being deleted too: the project counts them.
  const owned = machines.filter((machine) => controllerOf(machine)?.uid === controlPlane.metadata.uid);
  const running = owned.filter(isRunning).length;
  const { replicas: said, availableReplicas } = (controlPlane.status ?? {}) as Record<string, unknown>;

  return [
    ...(owned.length === replicas ? [] : [`${owned.length} Machines, not ${replicas}`]),
    ...(running === replicas ? [] : [`${running} Machines Running, not ${replicas}`]),
    ...(controlPlane.spec?.replicas === replicas ? [] : [`it asks for ${String(controlPlane.spec?.replicas)}`]),
    ...(said === replicas ? [] : [`it says ${String(said)} replicas`]),
    ...(availableReplicas === replicas ? [] : [`it says ${String(availableReplicas)} available`]),
    ...["Available", "EtcdClusterHealthy"]
      .filter((type) => conditionOf(controlPlane, type) !== "True")
      .map((type) => `${type} is ${conditionOf(controlPlane, type) ?? "not written"}`),
  ];
}

// The words

/** The lines that the text of a confirmation does not hold, in their order: none when it says each. */
export function linesNotSaid(text: string, lines: readonly string[]): readonly string[] {
  const words = text.replace(/\s+/g, " ");

  return lines.filter((line) => !words.includes(line));
}

/** A name with its last letter wrong. */
export function oneLetterWrong(name: string): string {
  return `${name.slice(0, -1)}${name.endsWith("x") ? "y" : "x"}`;
}

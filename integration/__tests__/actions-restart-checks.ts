/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of the restart of a rollout compare (SPEC-0020, "Tests"), as pure functions, which their unit test
// checks with no cluster: the objects that they write, the requests that they name, the date that `kubectl` reads back
// with the time that the API server gives its write, the clock of the frame that they move, and how far a rollout of the
// real project is. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { ACCESS_REVIEWS } from "./actions-page";
import { API_KUBE_PREFIX } from "./expected-refusals";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";

type Fields = Record<string, any>;

/** An object that a restart writes. */
export interface RestartedTarget {
  readonly kind: "MachineDeployment" | "KubeadmControlPlane";
  readonly namespace: string;
  readonly name: string;
}

const GROUPS = {
  MachineDeployment: "cluster.x-k8s.io",
  KubeadmControlPlane: "controlplane.cluster.x-k8s.io",
} as const satisfies Record<RestartedTarget["kind"], string>;

// The objects of the steps on the definitions

/** The states of the fixtures that the steps need in the namespace of the session. */
export const RESTART_STATES = ["without-topology", "rollout-states", "paused"] as const;

/** The objects of those states, by their names, which are the same in every namespace. */
export const RESTART_NAMES = {
  /** A MachineDeployment of 2 replicas and no date, whose percentages come to a surge of 1 and none unavailable. */
  deployment: "freelens-capi-rollout-states-percentages",
  /** Its Cluster, which has no topology. */
  cluster: "freelens-capi-rollout-states",
  /** The MachineDeployment whose rollouts `spec.paused` holds. */
  rolloutsPaused: "freelens-capi-rollout-states-paused",
  /** The control plane of one member of a Cluster with no topology. */
  controlPlane: "freelens-capi-without-topology-control-plane",
  /** The MachineDeployment of a paused Cluster, whose topology has an entry for it with no date. */
  paused: "freelens-capi-paused-md-0-vzf8f",
} as const;

/** The policy that refuses a date, and its binding, which are of the whole cluster and have one name. */
export const DATE_POLICY = "freelens-capi-actions-date";
export const DATE_POLICY_WORDS = "The date of this rollout is one that the test of the actions refuses.";

/** The policy that refuses any change of the date of the MachineDeployments, bound to one namespace alone. */
export function datePolicyObjects(namespace: string): KubeObject[] {
  const date = (object: string) => `(has(${object}.spec.rollout) && has(${object}.spec.rollout.after))`;

  return [
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicy",
      metadata: { name: DATE_POLICY },
      spec: {
        failurePolicy: "Fail",
        matchConstraints: {
          resourceRules: [
            {
              apiGroups: [GROUPS.MachineDeployment],
              apiVersions: ["v1beta2"],
              operations: ["UPDATE"],
              resources: ["machinedeployments"],
            },
          ],
        },
        validations: [
          {
            expression: `!${date("object")} || (${date("oldObject")} && object.spec.rollout.after == oldObject.spec.rollout.after)`,
            message: DATE_POLICY_WORDS,
          },
        ],
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: DATE_POLICY },
      spec: {
        policyName: DATE_POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": namespace } } },
      },
    },
  ];
}

// The requests that a step names

/** A kind as `kubectl` names it, at the version that the views read. */
export function versionedOf({ kind }: Pick<RestartedTarget, "kind">): string {
  return `${kind.toLowerCase()}s.v1beta2.${GROUPS[kind]}`;
}

/** The path of an object in the API of the cluster. */
export function restartedPath({ kind, namespace, name }: RestartedTarget): string {
  return `/apis/${GROUPS[kind]}/v1beta2/namespaces/${namespace}/${kind.toLowerCase()}s/${name}`;
}

/** The question about the permission that a confirmation asks once as it opens (SPEC-0018, G6; SPEC-0020, P10). */
export function restartReview({ kind, namespace, name }: RestartedTarget): NamedWrite {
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
          group: GROUPS[kind],
          resource: `${kind.toLowerCase()}s`,
          namespace,
          name,
        },
      },
    },
  };
}

const DATE_PATH = "/spec/rollout/after";

/** The PATCH of a restart: the uid and the date shown, tested, then the new date (SPEC-0020, "What is written"). */
export function restartPatch(target: RestartedTarget, uid: string, from: string | null, to: string): NamedWrite {
  return {
    method: "PATCH",
    path: `${API_KUBE_PREFIX}${restartedPath(target)}`,
    query: "",
    body: [
      { op: "test", path: "/metadata/uid", value: uid },
      { op: "test", path: DATE_PATH, value: from },
      { op: from === null ? "add" : "replace", path: DATE_PATH, value: to },
    ],
  };
}

/** The date that each PATCH among some requests asks for, in their order. */
export function datesSent(writes: readonly NamedWrite[]): string[] {
  return writes
    .filter(({ method }) => method === "PATCH")
    .flatMap(({ body }) => (body as Fields[]).filter(({ op, path }) => op !== "test" && path === DATE_PATH))
    .map(({ value }) => String(value));
}

// What `kubectl` reads back

/** The date of an object as it is written, null for one that is not set. */
export function dateOf(object: KubeObject): string | null {
  return (object.spec as Fields | undefined)?.rollout?.after ?? null;
}

/** Who wrote the date of an object last, and when, by the key of the field itself (SPEC-0018, G3). */
export function dateWriterOf(object: KubeObject): { readonly manager: string; readonly time: string } | undefined {
  const entries = ((object.metadata.managedFields ?? []) as Fields[]).filter(
    (entry) => entry.fieldsV1?.["f:spec"]?.["f:rollout"]?.["f:after"] !== undefined,
  );
  const last = entries.reduce<Fields | undefined>(
    (latest, entry) => (latest === undefined || Date.parse(entry.time) >= Date.parse(latest.time) ? entry : latest),
    undefined,
  );

  return last === undefined ? undefined : { manager: String(last.manager), time: String(last.time) };
}

// How far the date may be from the time that the API server gives its write (D1).
const CLOCK_SECONDS = 5;

/**
 * What is wrong with a date and with those that the managed fields say wrote it, on an object or in a topology: one that
 * is not of whole seconds in UTC, one that nobody or another than the frame wrote, and one that is not within five
 * seconds of the time of its write (SPEC-0020, P3, D1).
 */
export function writtenDateProblems(
  date: string,
  writers: readonly { readonly manager: string; readonly time: string }[],
): string[] {
  return [
    ...(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(date) ? [] : [`${date} is not of whole seconds in UTC`]),
    ...(writers.length === 0 ? [`nobody is the manager of the date ${date}`] : []),
    ...writers.flatMap(({ manager, time }) => {
      const apart = Math.abs(Date.parse(date) - Date.parse(time)) / 1000;

      return [
        // The name under which the API server keeps what the frame writes (SPEC-0018, G3).
        ...(manager === "Freelens" ? [] : [`${manager} wrote the date, not Freelens`]),
        ...(apart <= CLOCK_SECONDS ? [] : [`${date} is ${apart} s from the time of its write, ${time}`]),
      ];
    }),
  ];
}

/** What is wrong with the date that a restart left on an object, whose writer is the last one (SPEC-0020, P3, D1). */
export function dateProblems(object: KubeObject): string[] {
  const date = dateOf(object);
  const writer = dateWriterOf(object);

  if (date === null) return ["the object has no date"];
  return writtenDateProblems(date, writer === undefined ? [] : [writer]);
}

/** The fields of the spec of an object that changed, by their paths, but the date (D1: "every other field"). */
export function otherChanges(before: KubeObject, after: KubeObject): string[] {
  return [...new Set([...changedPaths(before.spec, after.spec, "spec")])].filter(
    (path) => path !== "spec.rollout.after",
  );
}

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function changedPaths(was: unknown, is: unknown, path: string): string[] {
  // An object that a date alone made or left is compared by its fields, so a missing one is as an empty one.
  if ((isFields(was) || was === undefined) && (isFields(is) || is === undefined) && was !== is) {
    const [one, other] = [was ?? {}, is ?? {}];

    return [...new Set([...Object.keys(one), ...Object.keys(other)])].flatMap((key) =>
      changedPaths(one[key], other[key], `${path}.${key}`),
    );
  }
  return JSON.stringify(was) === JSON.stringify(is) ? [] : [path];
}

// The clock of the frame

/**
 * Moves the clock of the document that runs it by some milliseconds, or puts it back with 0: `Date.now()` and `Date`
 * with no argument. The timers keep their pace, which the fake clock of Playwright would hold. It runs in the frame, so
 * it names nothing from outside itself.
 */
export function moveClock(by: number): void {
  const page = globalThis as unknown as { Date: DateConstructor; capiRealDate?: DateConstructor };
  const real = page.capiRealDate ?? page.Date;

  page.capiRealDate = real;
  page.Date =
    by === 0
      ? real
      : new Proxy(real, {
          construct: (target, given, made) =>
            Reflect.construct(target, given.length === 0 ? [target.now() + by] : given, made),
          apply: (target) => new target(target.now() + by).toString(),
          get: (target, key) => (key === "now" ? () => target.now() + by : Reflect.get(target, key)),
        });
}

// The row Rollout after

/** The number of Machines created since that the row says, undefined while it says none (P7). */
export function createdSinceOf(row: string): number | undefined {
  const said = /, passed: (\d+)(?: of \d+)? Machines? created since$/.exec(row);

  return said === null ? undefined : Number(said[1]);
}

/**
 * What is wrong with the counts that a row said while a rollout ran: it ends at all, and never goes back (R1, R3). The
 * first may be more than 0: a control plane had its first new Machine 2.4 seconds after the request.
 */
export function countProblems(counts: readonly number[], all: number): string[] {
  const back = counts.findIndex((count, index) => index > 0 && count < counts[index - 1]);

  return [
    ...(counts.at(-1) === all ? [] : [`the last count is ${counts.at(-1) ?? "none"}, not ${all}`]),
    ...(back === -1 ? [] : [`the count went back from ${counts[back - 1]} to ${counts[back]}`]),
  ];
}

// The rollout on the real project

/** The status of a condition of an object, undefined for one that it does not have. */
export function conditionStatusOf(object: KubeObject, type: string): string | undefined {
  const conditions = ((object as { status?: Fields }).status?.conditions ?? []) as Fields[];

  return conditions.find((condition) => condition.type === type)?.status;
}

/**
 * What of a restart is not over yet, by what `kubectl` reads: a Machine of before that is there, a number of Machines
 * that is not that of the spec, one that is deleting or not available, `RollingOut` that is not `False`, and a counter
 * of the status that is not that of the spec. Empty once every Machine is a new one and works.
 */
export function restartLeft(object: KubeObject, machines: readonly KubeObject[], old: readonly string[]): string[] {
  const desired = (object.spec as Fields).replicas as number;
  const status = ((object as { status?: Fields }).status ?? {}) as Fields;
  const rollingOut = conditionStatusOf(object, "RollingOut");

  return [
    ...machines
      .filter(({ metadata }) => old.includes(String(metadata.uid)))
      .map(({ metadata }) => `the Machine ${metadata.name} is one of before`),
    ...(machines.length === desired ? [] : [`${machines.length} Machines, of ${desired} asked`]),
    ...machines.flatMap((machine) => [
      ...(machine.metadata.deletionTimestamp === undefined ? [] : [`the Machine ${machine.metadata.name} is deleting`]),
      ...(conditionStatusOf(machine, "Available") === "True"
        ? []
        : [`the Machine ${machine.metadata.name} is not available`]),
    ]),
    ...(rollingOut === "False" ? [] : [`RollingOut is ${rollingOut ?? "not written"}`]),
    ...["replicas", "availableReplicas", "upToDateReplicas"]
      .filter((counter) => status[counter] !== desired)
      .map((counter) => `status.${counter} is ${status[counter] ?? "not written"}, of ${desired}`),
  ];
}

/** The fewest Machines that a rollout may leave available, by the strategy of a MachineDeployment in numbers (R1). */
export function availableFloor(deployment: KubeObject): number {
  const { replicas, rollout } = deployment.spec as Fields;
  const unavailable = rollout?.strategy?.rollingUpdate?.maxUnavailable ?? 0;

  if (typeof unavailable !== "number") throw new Error(`maxUnavailable is ${unavailable}, and no number`);
  return replicas - unavailable;
}

/** One operation of a JSON patch. */
export interface Operation {
  readonly op: string;
  readonly path: string;
  readonly value?: unknown;
}

/**
 * The two patches of a Cluster that make its topology write a MachineDeployment again and leave nothing: an annotation
 * on the entry of that MachineDeployment, found by its name, and the entry as it was (R1).
 */
export function annotationPatches(
  cluster: KubeObject,
  entry: string,
  key: string,
): { readonly add: Operation[]; readonly undo: Operation[] } {
  const entries = ((cluster.spec as Fields).topology?.workers?.machineDeployments ?? []) as Fields[];
  const index = entries.findIndex(({ name }) => name === entry);

  if (index === -1) throw new Error(`The topology of ${cluster.metadata.name} has no entry ${entry}`);

  const place = `/spec/topology/workers/machineDeployments/${index}`;
  const { metadata } = entries[index];
  const named: Operation = { op: "test", path: `${place}/name`, value: entry };
  const annotated = { ...metadata, annotations: { ...metadata?.annotations, [key]: "seen" } };

  return {
    add: [named, { op: "add", path: `${place}/metadata`, value: annotated }],
    undo: [
      named,
      metadata === undefined
        ? { op: "remove", path: `${place}/metadata` }
        : { op: "replace", path: `${place}/metadata`, value: metadata },
    ],
  };
}

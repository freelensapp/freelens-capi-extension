/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Events that the session of the events writes about the objects that it makes (SPEC-0017, "Tests", "In Freelens, on
// the definitions"), and the 501 warnings of the step of the large Cluster (5), as pure functions, which their unit test
// checks with no cluster; and what the views show of them, written by hand and never computed with the code of the views.
// Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { groupOf } from "../../e2e/scripts/fixtures.mts";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

// The namespace of the objects and of the Events of the session, which is the namespace of no state of the fixtures.
export const EVENTS_NAMESPACE = "freelens-capi-events";

// The warnings of the step of the large Cluster, one more than a page of the host holds (E6; "In Freelens", 5).
export const LARGE_WARNINGS = 501;

// The label of every Event that the session writes, as the Deployments of the session of the controllers have theirs.
const SESSION_LABEL = { "test-environment.freelens.app/session": "events" } as const;

// The content of the made-up entry of `files` in the message of `FailedScaleUp`, which no view of the extension may show
// (P4, E10): no secret, and nothing that looks like one.
export const MADE_UP_CONTENT = "made-up content of a file";

// What the section says in the place of that message (P4), written by hand and never taken from `shownMessage`.
export const MESSAGE_NOT_SHOWN =
  "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it.";

// The label of a control plane Machine (SPEC-0008, fact 3).
const CONTROL_PLANE_LABEL = "cluster.x-k8s.io/control-plane";

// What an Event names of the object that it is about.
export interface EventSubject {
  readonly apiVersion: string;
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly uid: string;
}

// The objects of the session: one for each row of the table of the spec that names an object that it makes, and one of
// each other kind whose details have the section Events ("Notes and deviations"). The tree of its Cluster holds every
// one but the KubeadmControlPlaneTemplate, which is no node of a tree, the MachinePool and the IPAddressClaim.
export type SubjectId =
  | "worker"
  | "controlPlaneMachine"
  | "controlPlane"
  | "controlPlaneTemplate"
  | "cluster"
  | "clusterClass"
  | "clusterResourceSet"
  | "machineDeployment"
  | "machineSet"
  | "machinePool"
  | "ipAddressClaim"
  | "kubeadmConfig"
  | "quietKubeadmConfig";

export type EventSubjects = Readonly<Record<SubjectId, EventSubject>>;

// A row of the section Events as a session expects it, with the text of each of its cells (P4).
export interface ExpectedEventRow {
  // The type before the reason, `Warning`, and null for `Normal`, which the row does not say.
  readonly type: string | null;
  readonly reason: string;
  readonly message: string;
  // The whole line "Sub-object: ...", null when the Event names none.
  readonly subObject: string | null;
  readonly source: string;
  readonly count: string;
  // The Event of the row, by its name, for a write of the session.
  readonly name: string;
  // When it was last seen, in milliseconds.
  readonly lastSeen: number;
}

// The `uid` of the three objects that the cluster does not hold, which no object of a cluster has.
const MADE_UP_UIDS = {
  pod: "00000000-0000-4000-8000-000000000001",
  formerMachine: "00000000-0000-4000-8000-000000000002",
  formerKubeadmConfig: "00000000-0000-4000-8000-000000000003",
} as const;

// The Events of the session, and the rows that the details of each object show, the newest first (P4).
export interface PlannedEvents {
  readonly events: readonly KubeObject[];
  readonly rows: Readonly<Record<SubjectId, readonly ExpectedEventRow[]>>;
}

// The objects that the session makes, from the files of three sets, before they move to its namespace: those of
// `healthy`, and, since it holds neither a MachinePool nor an IPAddressClaim, that of a set that holds one of the first
// kind and that of a set that holds one of the second. The two come alone and with no owner, which the scripts would
// look for: their Clusters are not there, so they are in no tree.
export function sessionObjects(
  healthy: readonly KubeObject[],
  withPool: readonly KubeObject[],
  withClaim: readonly KubeObject[],
): KubeObject[] {
  const aloneOf = (kind: string, set: readonly KubeObject[]): KubeObject => {
    const found = set.filter((object) => object.kind === kind);

    if (found.length !== 1) throw new Error(`The set holds ${found.length} ${kind}s, and not one`);

    const { ownerReferences: _owners, ...metadata } = found[0].metadata;

    return { ...found[0], metadata };
  };

  return [...healthy, aloneOf("MachinePool", withPool), aloneOf("IPAddressClaim", withClaim)];
}

// The objects of the session among those that the cluster holds, with the `uid` that it gave each.
export function eventSubjects(objects: readonly KubeObject[]): EventSubjects {
  const subjectOf = (what: string, object: KubeObject | undefined): EventSubject => {
    if (object === undefined) throw new Error(`The session finds no ${what} among its objects`);

    const { name, namespace, uid } = object.metadata;

    if (typeof uid !== "string" || uid === "" || namespace === undefined) {
      throw new Error(`The ${what} ${name} has no uid or no namespace`);
    }
    return { apiVersion: object.apiVersion, kind: object.kind, namespace, name, uid };
  };
  const only = (kind: string): EventSubject => {
    const found = objects.filter((object) => object.kind === kind);

    if (found.length > 1) throw new Error(`The session finds ${found.length} objects of the kind ${kind}, and not one`);
    return subjectOf(kind, found[0]);
  };
  const isOfControlPlane = (machine: KubeObject) => machine.metadata.labels?.[CONTROL_PLANE_LABEL] !== undefined;
  const machines = objects.filter((object) => object.kind === "Machine");
  const workers = machines
    .filter((machine) => !isOfControlPlane(machine))
    .sort((one, other) => (one.metadata.name < other.metadata.name ? -1 : 1));
  const configOf = (machine: KubeObject) =>
    subjectOf(
      `KubeadmConfig of ${machine.metadata.name}`,
      objects.find(
        (object) =>
          object.kind === "KubeadmConfig" &&
          object.metadata.ownerReferences?.some(
            (owner) => owner.kind === "Machine" && owner.name === machine.metadata.name,
          ),
      ),
    );

  if (workers.length !== 2) throw new Error(`The session finds ${workers.length} worker Machines, and not two`);
  return {
    worker: subjectOf("worker Machine", workers[0]),
    controlPlaneMachine: subjectOf("control plane Machine", machines.find(isOfControlPlane)),
    controlPlane: only("KubeadmControlPlane"),
    controlPlaneTemplate: only("KubeadmControlPlaneTemplate"),
    cluster: only("Cluster"),
    clusterClass: only("ClusterClass"),
    clusterResourceSet: only("ClusterResourceSet"),
    machineDeployment: only("MachineDeployment"),
    machineSet: only("MachineSet"),
    machinePool: only("MachinePool"),
    ipAddressClaim: only("IPAddressClaim"),
    kubeadmConfig: configOf(workers[1]),
    quietKubeadmConfig: configOf(workers[0]),
  };
}

// The identity of the node of an object of the session in the tree of its Cluster (SPEC-0005, P2).
export function nodeIdOf(subject: EventSubject): string {
  return `${groupOf(subject.apiVersion)}/${subject.kind}/${subject.name}`;
}

// What a button says that it opens, in `data-capi-opens`, for an object whose details are on the page of the control
// planes: its group, its kind, its namespace and its name (SPEC-0011, P7, P13).
export function controlPlaneOpens({ apiVersion, kind, namespace, name }: EventSubject): string {
  return `control-plane:${groupOf(apiVersion)}/${kind}/${namespace}/${name}`;
}

// The address of an object of the session in the API, which the details of the host open.
export function selfLinkOf({ apiVersion, kind, namespace, name }: EventSubject): string {
  const resource = `${kind.toLowerCase()}${kind.endsWith("s") ? "es" : "s"}`;

  return `/apis/${apiVersion}/namespaces/${namespace}/${resource}/${name}`;
}

// The Events

// A time as Kubernetes writes one in an Event of the older shape, in whole seconds, and as it writes one of the newer
// shape, in microseconds.
const timeOf = (at: number) => new Date(at).toISOString().replace(/\.\d{3}Z$/, "Z");
const microTimeOf = (at: number) => new Date(at).toISOString().replace(/\.\d{3}Z$/, ".000000Z");

interface Written {
  readonly name: string;
  readonly type: "Normal" | "Warning";
  readonly reason: string;
  readonly message: string;
  // When it was last seen, in milliseconds, a whole second.
  readonly at: number;
  readonly count?: number;
  readonly fieldPath?: string;
}

// What the API server asks of an Event that it is given, from general knowledge of Kubernetes and not from the pinned
// sources: that it is in the namespace of its `involvedObject`; and, of one with an `eventTime` alone, a
// `reportingComponent` that is a qualified name, a `reportingInstance`, an `action`, a `reason`, and a message of 1024
// characters at most. The unit test checks these rules, and the API server took every Event of the session.
function eventAbout(
  subject: EventSubject,
  { name, type, reason, message, fieldPath }: Written,
  writer: object,
): KubeObject {
  const { apiVersion, kind, namespace, uid } = subject;

  return {
    apiVersion: "v1",
    kind: "Event",
    metadata: { name, namespace, labels: { ...SESSION_LABEL } },
    involvedObject: {
      ...{ apiVersion, kind, namespace, name: subject.name, uid },
      ...(fieldPath === undefined ? {} : { fieldPath }),
    },
    ...{ type, reason, message },
    ...writer,
  };
}

// An Event of the older shape, first seen a minute before it was last seen when it has a count.
function olderEvent(
  subject: EventSubject,
  written: Written,
  source: { readonly component: string; readonly host?: string },
): KubeObject {
  const { at, count = 1 } = written;

  return eventAbout(subject, written, {
    source,
    count,
    firstTimestamp: timeOf(count > 1 ? at - 60 * 1000 : at),
    lastTimestamp: timeOf(at),
  });
}

// The Events of the table of the spec about the objects of the session, their times counted back from `now`.
export function plannedEvents(subjects: EventSubjects, now: number): PlannedEvents {
  // So many seconds before now, on a whole second, within the last 50 minutes: the cluster keeps an Event for an hour
  // (E12), and drops none while the session runs.
  const ago = (seconds: number) => Math.floor(now / 1000) * 1000 - seconds * 1000;

  const drained: Written = {
    name: "capi-events-worker-2",
    type: "Warning",
    reason: "FailedDrainNode",
    message: "made-up message: the drain of the Node waits for 2 Pods",
    at: ago(180),
    count: 7,
  };
  const noded: Written = {
    name: "capi-events-worker-1",
    type: "Normal",
    reason: "SuccessfulSetNodeRef",
    message: "made-up message: the Machine has its Node",
    at: ago(1500),
  };
  const uncordoned: Written = {
    name: "capi-events-control-plane-machine-2",
    type: "Normal",
    reason: "SuccessfulDrainNode",
    message: "made-up message: the Node was drained",
    at: ago(240),
    count: 3,
  };
  const unfound: Written = {
    name: "capi-events-control-plane-machine-1",
    type: "Warning",
    // A reason can be a sentence (E10).
    reason: "Failed to retrieve Node by ProviderID",
    message: "made-up message: no Node has the provider ID of the Machine",
    at: ago(900),
    fieldPath: "spec.providerID",
  };
  const scaleUp: Written = {
    name: "capi-events-control-plane-4",
    type: "Warning",
    reason: "FailedScaleUp",
    message: `made-up message: the KubeadmConfig was refused: spec.files[0]: Invalid value: {"path":"/etc/made-up","content":"${MADE_UP_CONTENT}"}`,
    at: ago(120),
  };
  const unhealthy = ["the first member of etcd", "the second member of etcd", "the API server"].map(
    (part, index): Written => ({
      name: `capi-events-control-plane-${index + 1}`,
      type: "Warning",
      reason: "ControlPlaneUnhealthy",
      message: `made-up message: ${part} does not answer`,
      at: ago(600 - 60 * index),
    }),
  );
  // The first two at one second: the names alone give their order (P4).
  const updated = [420, 420, 360].map(
    (seconds, index): Written => ({
      name: `capi-events-cluster-${index + 1}`,
      type: "Normal",
      reason: "TopologyUpdate",
      message: `made-up message: the topology changed the object ${index + 1}`,
      at: ago(seconds),
    }),
  );
  // One a minute, the first the oldest.
  const created = Array.from({ length: 25 }, (_, index): Written => {
    const number = String(index + 1).padStart(2, "0");

    return {
      name: `capi-events-machine-set-${number}`,
      type: "Normal",
      reason: "SuccessfulCreate",
      message: `made-up message: the Machine ${number} was created`,
      at: ago(60 * (30 - index)),
    };
  });
  const unlinked: Written = {
    name: "capi-events-machine-pool-1",
    type: "Warning",
    reason: "FailedSetNodeRef",
    message: "made-up message: a provider ID of the MachinePool has no Node",
    at: ago(1080),
  };
  const waiting: Written = {
    name: "capi-events-ip-address-claim-1",
    type: "Warning",
    reason: "NoFreeAddress",
    message: "made-up message: the pool of the claim has no free address",
    at: ago(1260),
  };
  const violation: Written = {
    name: "capi-events-kubeadm-config-1",
    type: "Warning",
    reason: "PolicyViolation",
    message: "made-up message: a policy of the cluster names this object",
    at: ago(720),
  };

  const machineController = { component: "machine-controller" };
  const topologyController = { component: "topology-cluster-controller", host: "made-up-host" };
  // The text of the cell Source of the newer shape: the controller, then its instance (E5).
  const reporting = {
    reportingComponent: "cluster.x-k8s.io/machine-controller",
    reportingInstance: "made-up-instance",
  };
  const rowOf = (written: Written, source: string, message = written.message): ExpectedEventRow => ({
    type: written.type === "Warning" ? "Warning" : null,
    reason: written.reason,
    message,
    subObject: written.fieldPath === undefined ? null : `Sub-object: ${written.fieldPath}`,
    source,
    count: String(written.count ?? 1),
    name: written.name,
    lastSeen: written.at,
  });

  return {
    events: [
      olderEvent(subjects.worker, noded, machineController),
      olderEvent(subjects.worker, drained, machineController),
      olderEvent(subjects.controlPlaneMachine, unfound, machineController),
      eventAbout(subjects.controlPlaneMachine, uncordoned, {
        eventTime: microTimeOf(uncordoned.at - 60 * 1000),
        series: { count: uncordoned.count, lastObservedTime: microTimeOf(uncordoned.at) },
        action: "Drain",
        ...reporting,
      }),
      ...[...unhealthy, scaleUp].map((written) =>
        olderEvent(subjects.controlPlane, written, { component: "kubeadm-control-plane-controller" }),
      ),
      ...updated.map((written) => olderEvent(subjects.cluster, written, topologyController)),
      ...created.map((written) => olderEvent(subjects.machineSet, written, { component: "machineset-controller" })),
      olderEvent(subjects.kubeadmConfig, violation, { component: "another-controller" }),
      // About no object of the tree (P9): the MachinePool and the IPAddressClaim, which are of other Clusters; a Pod; a
      // former Machine with the name of the worker, whose details do not show it (P3); and a former KubeadmConfig with
      // the name of the one that has none, whose cell would say Warning in a tree that knew an object by its name: the
      // worker has a Warning of its own.
      olderEvent(subjects.machinePool, unlinked, { component: "machinepool-controller" }),
      olderEvent(subjects.ipAddressClaim, waiting, { component: "another-controller" }),
      olderEvent(
        { ...subjects.worker, apiVersion: "v1", kind: "Pod", name: "made-up-pod", uid: MADE_UP_UIDS.pod },
        {
          name: "capi-events-pod-1",
          type: "Warning",
          reason: "MadeUpReason",
          message: "made-up message: about a Pod",
          at: ago(300),
        },
        { component: "another-controller" },
      ),
      olderEvent(
        { ...subjects.worker, uid: MADE_UP_UIDS.formerMachine },
        {
          name: "capi-events-former-machine-1",
          type: "Warning",
          reason: "FormerObject",
          message: "made-up message: about a former Machine of the same name",
          at: ago(60),
        },
        machineController,
      ),
      olderEvent(
        { ...subjects.quietKubeadmConfig, uid: MADE_UP_UIDS.formerKubeadmConfig },
        {
          name: "capi-events-former-kubeadm-config-1",
          type: "Warning",
          reason: "FormerObject",
          message: "made-up message: about a former KubeadmConfig of the same name",
          at: ago(60),
        },
        { component: "another-controller" },
      ),
    ],
    rows: {
      worker: [rowOf(drained, "machine-controller"), rowOf(noded, "machine-controller")],
      controlPlaneMachine: [
        rowOf(uncordoned, "cluster.x-k8s.io/machine-controller made-up-instance"),
        rowOf(unfound, "machine-controller"),
      ],
      controlPlane: [
        rowOf(scaleUp, "kubeadm-control-plane-controller", MESSAGE_NOT_SHOWN),
        rowOf(unhealthy[2], "kubeadm-control-plane-controller"),
        rowOf(unhealthy[1], "kubeadm-control-plane-controller"),
        rowOf(unhealthy[0], "kubeadm-control-plane-controller"),
      ],
      controlPlaneTemplate: [],
      cluster: [updated[2], updated[0], updated[1]].map((written) =>
        rowOf(written, "topology-cluster-controller made-up-host"),
      ),
      clusterClass: [],
      clusterResourceSet: [],
      machineDeployment: [],
      machineSet: [...created].reverse().map((written) => rowOf(written, "machineset-controller")),
      machinePool: [rowOf(unlinked, "machinepool-controller")],
      ipAddressClaim: [rowOf(waiting, "another-controller")],
      kubeadmConfig: [rowOf(violation, "another-controller")],
      quietKubeadmConfig: [],
    },
  };
}

// The Warning that the session adds while the tree is open, about an object that has none (P11; "In Freelens", 2).
export function addedWarning(subject: EventSubject, now: number): KubeObject {
  return olderEvent(
    subject,
    {
      name: "capi-events-added-1",
      type: "Warning",
      reason: "FailedUpdate",
      message: "made-up message: a warning that came while the tree was open",
      at: Math.floor(now / 1000) * 1000,
    },
    { component: "machinedeployment-controller" },
  );
}

// `LARGE_WARNINGS` warnings about these objects in turn, all in their namespace ("In Freelens", 5).
export function largeWarnings(subjects: readonly EventSubject[], now: number): KubeObject[] {
  if (subjects.length === 0) throw new Error("There is no object to write the warnings about");
  return Array.from({ length: LARGE_WARNINGS }, (_, index) =>
    olderEvent(
      subjects[index % subjects.length],
      {
        name: `capi-events-large-${String(index + 1).padStart(String(LARGE_WARNINGS).length, "0")}`,
        type: "Warning",
        reason: "FailedDrainNode",
        message: `made-up message: the warning ${index + 1}`,
        // Five seconds apart, the last of them less than 42 minutes old.
        at: Math.floor(now / 1000) * 1000 - 5000 * index,
      },
      { component: "machine-controller" },
    ),
  );
}

// A list of objects as the input of a run of kubectl.
export function manifestOf(objects: readonly KubeObject[]): string {
  return JSON.stringify({ apiVersion: "v1", kind: "List", items: objects });
}

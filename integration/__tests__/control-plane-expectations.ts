/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the control planes expects of the fixtures (SPEC-0011, "Tests", "In Freelens, on the definitions and
// the fixtures"), by state: the rows of the list, their default order, and what the details say. Written by hand from the
// files, and proven against the model by `test/control-plane-expectations.test.ts`: a count and a version are read from the
// files, never written. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { fixtureSet, ofKind } from "../../test/fixture-sets";
import { KUBEADM_CONTROL_PLANE_SECTIONS, OTHER_CONTROL_PLANE_SECTIONS } from "./control-planes-page";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

/** A row of the list as the sessions expect it, the namespaces of every state selected. */
export interface ExpectedControlPlane {
  readonly name: string;
  readonly cluster: string;
  readonly kind: string;
  readonly replicas: string;
  readonly version: string;
  readonly initialized: string;
  readonly activities: readonly string[];
  // Those of them that are Blocked, not Progressing (SPEC-0003, P31).
  readonly blocked?: readonly string[];
  readonly condition: string;
  // Whether the Condition carries the mark stale.
  readonly stale?: true;
  readonly status: string;
}

/** The states of P16, each a Cluster with one KubeadmControlPlane. */
export const CONTROL_PLANE_STATES = [
  "control-plane-remediating",
  "control-plane-single",
  "control-plane-external-etcd",
] as const;

/** The kinds of the control planes of the fixtures, that of Cluster API and that of another provider (P1). */
const KINDS = ["KubeadmControlPlane", "KamajiControlPlane"];

// The fields of a control plane, of a Cluster and of a Machine that the expectations read in the files.
type Fields = KubeObject & {
  readonly spec?: {
    readonly replicas?: number;
    readonly version?: string;
    readonly controlPlaneRef?: { name?: string };
  };
  readonly status?: { readonly availableReplicas?: number; readonly version?: string };
};

// The files of each state that an expectation reads, once.
const SETS = new Map<string, readonly KubeObject[]>();

function setOf(state: string): readonly KubeObject[] {
  const set = SETS.get(state) ?? fixtureSet(state);

  SETS.set(state, set);
  return set;
}

// The one control plane of a set.
function controlPlaneOf(state: string): Fields {
  const objects = setOf(state);
  const [found, ...others] = KINDS.flatMap((kind) => ofKind<Fields>(objects, kind));

  if (found === undefined || others.length > 0) throw new Error(`${state} holds no one control plane`);
  return found;
}

/** The address of the one control plane of a state, by its file: the names that the sessions open. */
export function namedControlPlane(state: string): {
  readonly state: string;
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
} {
  const { kind, metadata } = controlPlaneOf(state);

  return { state, kind, namespace: metadata.namespace ?? "", name: metadata.name };
}

/** The lines of the message of the `Available` of the control plane of a state, by its file, as a tooltip has them. */
export function linesOfAvailable(state: string): string[] {
  const { conditions = [] } = (controlPlaneOf(state).status ?? {}) as {
    conditions?: { type: string; message?: string }[];
  };
  const message = conditions.find(({ type }) => type === "Available")?.message ?? "";

  if (message === "") throw new Error(`The control plane of ${state} has no message of Available`);
  return message.split("\n").map((line) => line.trim());
}

/** The names of the Machines that the control plane of a state controls, by its files. */
export function membersOfState(state: string): string[] {
  const { name } = namedControlPlane(state);

  return ofKind<Fields>(setOf(state), "Machine")
    .filter(({ metadata }) =>
      ((metadata.ownerReferences ?? []) as { kind?: string; name?: string; controller?: boolean }[]).some(
        (owner) => owner.controller === true && KINDS.includes(owner.kind ?? "") && owner.name === name,
      ),
    )
    .map(({ metadata }) => metadata.name);
}

// The Version: the one wanted, with those that the Machines, or the status of a control plane with none, report when one
// of them is another (P3).
function versionOf(state: string): string {
  const { spec, status } = controlPlaneOf(state);
  const members = membersOfState(state);
  const reported = ofKind<Fields>(setOf(state), "Machine")
    .filter(({ metadata }) => members.includes(metadata.name))
    .map((machine) => machine.spec?.version ?? "");
  const versions = [...new Set(members.length > 0 ? reported : [status?.version ?? ""])].filter((each) => each).sort();
  const wanted = spec?.version ?? "N/A";

  return versions.every((each) => each === wanted) ? wanted : `wanted ${wanted}, reported ${versions.join(", ")}`;
}

type Words = Pick<ExpectedControlPlane, "activities" | "blocked" | "condition" | "stale" | "status"> & {
  readonly initialized?: string;
};

// The row of the one control plane of a state: its names, its counts and its versions from its files, its words by hand.
function controlPlane(state: string, { initialized = "Yes", ...words }: Words): ExpectedControlPlane {
  const { kind, metadata, spec, status } = controlPlaneOf(state);
  const cluster = ofKind<Fields>(setOf(state), "Cluster").find(
    (each) => each.spec?.controlPlaneRef?.name === metadata.name,
  );

  return {
    name: metadata.name,
    cluster: cluster?.metadata.name ?? "N/A",
    kind,
    replicas: `${status?.availableReplicas ?? "N/A"}/${spec?.replicas ?? "N/A"}`,
    version: versionOf(state),
    initialized,
    ...words,
  };
}

// A control plane that has what it wants. Its `Available` is True with no message, so its Status is that condition.
function atRest(state: string): ExpectedControlPlane {
  return controlPlane(state, { activities: ["Idle"], condition: "Healthy", status: "Available" });
}

// A control plane whose one Machine is available for the API server and not for the management cluster yet.
function memberProvisioning(state: string): ExpectedControlPlane {
  return controlPlane(state, { activities: ["Provisioning"], condition: "Degraded", status: "Available" });
}

// The message of `Available` of a control plane that waits for its second Machine.
const ONE_OF_TWO_HEALTHY = "1 of 2 Machines has healthy control plane components, at least 1 required";

// A control plane between two versions: the new Machine starts, and the old one goes once it is healthy.
function upgrading(state: string): ExpectedControlPlane {
  return controlPlane(state, {
    activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling down"],
    condition: "Degraded",
    status: ONE_OF_TWO_HEALTHY,
  });
}

/** The rows of the control planes of each state that holds one, by state, the Kamaji states among them. */
export const EXPECTED_CONTROL_PLANES: Readonly<Record<string, readonly ExpectedControlPlane[]>> = {
  "bootstrap-content": [atRest("bootstrap-content")],
  "control-plane-external-etcd": [atRest("control-plane-external-etcd")],
  "control-plane-remediating": [
    controlPlane("control-plane-remediating", {
      activities: ["Provisioning", "Rolling out", "Remediating"],
      condition: "Degraded",
      status: "2 of 3 etcd members are healthy, at least 2 healthy member required for etcd quorum",
    }),
  ],
  "control-plane-single": [
    controlPlane("control-plane-single", {
      activities: ["Provisioning", "Remediating"],
      blocked: ["Remediating"],
      condition: "Degraded",
      status: "Available",
    }),
  ],
  deleting: [atRest("deleting")],
  "health-check-states": [atRest("health-check-states")],
  healthy: [atRest("healthy")],
  "ip-addresses": [atRest("ip-addresses")],
  // Deleting comes from its `deletionTimestamp`, and it has no health to show, so no mark stale beside it.
  "kamaji-deleting": [
    controlPlane("kamaji-deleting", { activities: ["Deleting"], condition: "N/A", status: "Available" }),
  ],
  // A control plane of its provider has no condition of a rollout, so its activity is Unknown (P14).
  "kamaji-healthy": [
    controlPlane("kamaji-healthy", { activities: ["Unknown"], condition: "Healthy", status: "Available" }),
  ],
  "kamaji-not-ready": [
    controlPlane("kamaji-not-ready", {
      activities: ["Unknown"],
      condition: "Unhealthy",
      stale: true,
      status: "NotAvailable",
    }),
  ],
  "kamaji-paused": [
    controlPlane("kamaji-paused", {
      activities: ["Paused", "Unknown"],
      condition: "Healthy",
      stale: true,
      status: "Available",
    }),
  ],
  "kamaji-provisioning": [
    controlPlane("kamaji-provisioning", {
      initialized: "No",
      activities: ["Provisioning", "Unknown"],
      condition: "Unknown",
      status: "N/A",
    }),
  ],
  "kamaji-scaling": [
    controlPlane("kamaji-scaling", { activities: ["Unknown"], condition: "Unhealthy", status: "NotAvailable" }),
  ],
  "kamaji-sleeping": [
    controlPlane("kamaji-sleeping", {
      activities: ["Unknown"],
      condition: "Unhealthy",
      stale: true,
      status: "NotAvailable",
    }),
  ],
  "kamaji-upgrading": [
    controlPlane("kamaji-upgrading", {
      activities: ["Upgrading", "Unknown"],
      condition: "Healthy",
      status: "Available",
    }),
  ],
  "kamaji-version-refused": [
    controlPlane("kamaji-version-refused", {
      activities: ["Upgrading", "Unknown"],
      condition: "Degraded",
      stale: true,
      status: "Available",
    }),
  ],
  "machine-pool-states": [memberProvisioning("machine-pool-states")],
  "machine-pool-without-machines": [memberProvisioning("machine-pool-without-machines")],
  "machine-pools": [memberProvisioning("machine-pools")],
  "machine-states": [
    controlPlane("machine-states", {
      activities: ["Rolling out", "Scaling up"],
      condition: "Healthy",
      status: "Available",
    }),
  ],
  "machine-without-node": [atRest("machine-without-node")],
  // No status: whether it was initialized cannot be told, and there is nothing to say in its Status.
  "no-status": [
    controlPlane("no-status", {
      initialized: "Unknown",
      activities: ["Unknown"],
      condition: "Unknown",
      status: "N/A",
    }),
  ],
  paused: [controlPlane("paused", { activities: ["Paused"], condition: "Healthy", stale: true, status: "Available" })],
  provisioning: [
    controlPlane("provisioning", {
      initialized: "No",
      activities: ["Provisioning"],
      condition: "Unhealthy",
      status: "Control plane not yet initialized",
    }),
  ],
  remediation: [atRest("remediation")],
  "rolling-out": [atRest("rolling-out")],
  "rollout-states": [atRest("rollout-states")],
  "scaling-down": [atRest("scaling-down")],
  "scaling-up": [
    controlPlane("scaling-up", {
      activities: ["Provisioning", "Scaling up"],
      condition: "Degraded",
      status: ONE_OF_TWO_HEALTHY,
    }),
  ],
  "scaling-up-held": [upgrading("scaling-up-held")],
  "topology-deferred": [atRest("topology-deferred")],
  "topology-failed": [atRest("topology-failed")],
  "topology-hook-blocked": [atRest("topology-hook-blocked")],
  "topology-pending": [upgrading("topology-pending")],
  "topology-shared-class": [atRest("topology-shared-class")],
  "topology-states": [atRest("topology-states")],
  upgrading: [upgrading("upgrading")],
  "without-topology": [atRest("without-topology")],
};

/**
 * Every control plane of the fixtures, `<namespace>/<name>`, in the default order, by the Cluster then the name (P9). The
 * Cluster of each has the name of its namespace.
 */
export const CONTROL_PLANES_ORDER: readonly string[] = [
  "freelens-capi-bootstrap-content/freelens-capi-bootstrap-content-control-plane",
  "freelens-capi-control-plane-external-etcd/freelens-capi-control-plane-external-etcd-v6d2s",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating-r8m2q",
  "freelens-capi-control-plane-single/freelens-capi-control-plane-single-k4n7w",
  "freelens-capi-deleting/freelens-capi-deleting-4kcdh",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-control-plane",
  "freelens-capi-healthy/freelens-capi-healthy-d2lgq",
  "freelens-capi-ip-addresses/freelens-capi-ip-addresses-control-plane",
  "freelens-capi-kamaji-deleting/freelens-capi-kamaji-deleting",
  "freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy",
  "freelens-capi-kamaji-not-ready/freelens-capi-kamaji-not-ready",
  "freelens-capi-kamaji-paused/freelens-capi-kamaji-paused",
  "freelens-capi-kamaji-provisioning/freelens-capi-kamaji-provisioning",
  "freelens-capi-kamaji-scaling/freelens-capi-kamaji-scaling",
  "freelens-capi-kamaji-sleeping/freelens-capi-kamaji-sleeping",
  "freelens-capi-kamaji-upgrading/freelens-capi-kamaji-upgrading",
  "freelens-capi-kamaji-version-refused/freelens-capi-kamaji-version-refused",
  "freelens-capi-machine-pools/freelens-capi-machine-pools-ft5nz",
  "freelens-capi-machine-states/freelens-capi-machine-states-x7k2p",
  "freelens-capi-no-status/freelens-capi-no-status-control-plane",
  "freelens-capi-paused/freelens-capi-paused-q6kg9",
  "freelens-capi-pool-states/freelens-capi-pool-states-ft5nz",
  "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines-ft5nz",
  "freelens-capi-provisioning/freelens-capi-provisioning-5cqww",
  "freelens-capi-remediation/freelens-capi-remediation-glx8b",
  "freelens-capi-rolling-out/freelens-capi-rolling-out-hsfpd",
  "freelens-capi-rollout-states/freelens-capi-rollout-states-control-plane",
  "freelens-capi-scaling-down/freelens-capi-scaling-down-z8tnq",
  "freelens-capi-scaling-up/freelens-capi-scaling-up-dzqt7",
  "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held-jr7rd",
  "freelens-capi-topology-deferred/freelens-capi-topology-deferred-n4wzk",
  "freelens-capi-topology-failed/freelens-capi-topology-failed-tlqr9",
  "freelens-capi-topology-hook-blocked/freelens-capi-topology-hook-blocked-tgp7l",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-w9tbc",
  "freelens-capi-topology-shared-class/freelens-capi-topology-shared-class-b6njv",
  "freelens-capi-topology-states/freelens-capi-topology-states-7wq2k",
  "freelens-capi-upgrading/freelens-capi-upgrading-52g8b",
  "freelens-capi-without-node/freelens-capi-without-node-glvg7",
  "freelens-capi-without-topology/freelens-capi-without-topology-control-plane",
];

/** What the details of a control plane say: the sections that they have, and words of each. */
export interface ExpectedControlPlaneDetails {
  readonly state: string;
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly sections: readonly string[];
  readonly says: Readonly<Record<string, readonly string[]>>;
  // Words that a section must not hold, such as those of etcd in the table of the control plane of an external one.
  readonly never?: Readonly<Record<string, readonly string[]>>;
}

// The namespace of a state, before its name.
const NAMESPACES = "freelens-capi-";

const NO_THRESHOLD = "no threshold: this control plane rolls nothing for the certificates";

// The row of the kubeadm configuration, in the place of its content (P4).
const NOT_SHOWN = "Kubeadm configurationnot shown";

// What a button of the details says and opens, in the form of `sectionTexts`.
function clusterLink(state: string): string {
  const { cluster } = controlPlane(state, { activities: [], condition: "", status: "" });

  return `Cluster[${cluster}](cluster:${namedControlPlane(state).namespace}/${cluster})`;
}

function memberLinks(state: string): string[] {
  const { namespace } = namedControlPlane(state);

  return membersOfState(state).map((name) => `[${name}](machine:${namespace}/${name})`);
}

// The button of the Machines of a control plane, whose words are their number and their health.
function machinesLink(state: string): string {
  const { kind, namespace, name } = namedControlPlane(state);

  return `](owner:controlplane.cluster.x-k8s.io/${kind}/${namespace}/${name})`;
}

/** The name of the template that the control plane of a state was made from, by the annotation of its file (P13). */
export function templateOfState(state: string): string {
  const { "cluster.x-k8s.io/cloned-from-name": name } = (controlPlaneOf(state).metadata.annotations ?? {}) as Record<
    string,
    string
  >;

  if (name === undefined) throw new Error(`The control plane of ${state} was made from no template`);
  return name;
}

function madeFrom(state: string): string {
  const { namespace } = namedControlPlane(state);
  const template = templateOfState(state);

  return `[KubeadmControlPlaneTemplate ${template}](control-plane:controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate/${namespace}/${template})`;
}

// Each version that the Machines of a control plane report, with their number.
function reportedVersions(state: string): string[] {
  const members = membersOfState(state);
  const versions = ofKind<Fields>(setOf(state), "Machine")
    .filter(({ metadata }) => members.includes(metadata.name))
    .map(({ spec }) => spec?.version ?? "");

  return [...new Set(versions)].map((version) => {
    const count = versions.filter((each) => each === version).length;

    return `${version}: ${count} ${count === 1 ? "Machine" : "Machines"}`;
  });
}

/** The details that the session opens, in the order in which it opens them. */
export const EXPECTED_CONTROL_PLANE_DETAILS: readonly ExpectedControlPlaneDetails[] = [
  {
    ...namedControlPlane("healthy"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      status: ["Healthy", "Available: True", "Idle"],
      place: [clusterLink("healthy"), "managed by the topology of its Cluster", madeFrom("healthy")],
      replicas: [`set by the topology of its Cluster](cluster:${NAMESPACES}healthy/${NAMESPACES}healthy)`],
      members: [machinesLink("healthy"), ...memberLinks("healthy"), "etcd member"],
      rollout: ["RollingUpdate, max surge 1"],
      remediation: ["Max retriesno bound", "Min healthy period1h, the default of the controller", "none yet"],
      versions: [`Wanted${controlPlaneOf("healthy").spec?.version}`],
      certificates: [NO_THRESHOLD, ...memberLinks("healthy")],
      template: ["DevMachineTemplate [", NOT_SHOWN],
      conditions: ["EtcdClusterHealthy", "ControlPlaneComponentsHealthy"],
    },
    never: { certificates: ["expired"], rollout: ["Not up to date"] },
  },
  {
    ...namedControlPlane("provisioning"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      status: ["Unhealthy", "Available: False", "Provisioning", "Control plane not yet initialized"],
      members: ["InspectionFailed", ...memberLinks("provisioning")],
      // The Machine has no date of a certificate yet.
      certificates: memberLinks("provisioning").map((link) => `${link}N/A`),
    },
  },
  {
    ...namedControlPlane("upgrading"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      status: ["Degraded", "Upgrading", "Rolling out", "Scaling down"],
      members: [machinesLink("upgrading"), ...memberLinks("upgrading"), "Not up to date"],
      rollout: ["Not up to date", `${controlPlaneOf("upgrading").spec?.version} required`],
      versions: reportedVersions("upgrading"),
    },
  },
  // Two Machines whose certificates end before the days of `rolloutBefore`, one of them ended already (P12).
  {
    ...namedControlPlane("machine-states"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      status: ["Healthy", "Rolling out", "Scaling up"],
      members: [machinesLink("machine-states"), ...memberLinks("machine-states")],
      rollout: ["Certificates will expire soon"],
      certificates: ["rolled 30 days before", "expired", ...memberLinks("machine-states")],
    },
    never: { certificates: [NO_THRESHOLD] },
  },
  {
    ...namedControlPlane("deleting"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: { status: ["Healthy", "Idle"], place: [clusterLink("deleting")], members: memberLinks("deleting") },
  },
  {
    ...namedControlPlane("control-plane-remediating"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      status: ["Degraded", "Remediating", "at least 2 healthy member required for etcd quorum"],
      members: [
        "Etcd reports alarms: NOSPACE",
        "CrashLoopBackOff",
        machinesLink("control-plane-remediating"),
        ...memberLinks("control-plane-remediating"),
      ],
      rollout: [
        "max surge 0",
        "Rollout after",
        ", passed: ",
        " created since",
        "KubeadmControlPlane spec.rolloutAfter expired",
      ],
      remediation: ["Retry period10m", "no retry", "Pending", "RemediationDeferred"],
    },
  },
  {
    ...namedControlPlane("control-plane-single"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      status: ["Degraded", "Remediating Blocked"],
      members: ["Remediating Blocked", ...memberLinks("control-plane-single")],
      remediation: [
        "CannotBeRemediated",
        "KubeadmControlPlane can't remediate if current replicas are less or equal to 1",
      ],
    },
  },
  // The words of etcd are those of its one row: the table has no column for it (P10).
  {
    ...namedControlPlane("control-plane-external-etcd"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      members: ["not managed by this control plane", "InspectionFailed", ...memberLinks("control-plane-external-etcd")],
    },
    never: { members: ["etcd Pod", "etcd member"] },
  },
  {
    ...namedControlPlane("kamaji-healthy"),
    // It controls no Machine, so its details have no section of them (P14).
    sections: OTHER_CONTROL_PLANE_SECTIONS.filter((section) => section !== "machines"),
    says: {
      status: ["Healthy", "has none of the conditions RollingOut, ScalingUp and ScalingDown"],
      place: [
        clusterLink("kamaji-healthy"),
        "Its tenant shows in the Kamaji extension, @freelensapp/kamaji-extension, which is not enabled here.",
        `[KamajiControlPlane ${namedControlPlane("kamaji-healthy").name}](link)`,
      ],
      versions: ["deprecated"],
      contract: ["InitializedYes", "Externally managedYes"],
    },
  },
  {
    ...namedControlPlane("without-topology"),
    sections: KUBEADM_CONTROL_PLANE_SECTIONS,
    says: {
      status: ["Healthy", "Idle"],
      place: [clusterLink("without-topology"), "Not managed by a topology"],
      members: memberLinks("without-topology"),
    },
    never: { place: ["Made from"], replicas: ["set by the topology of its Cluster"] },
  },
];

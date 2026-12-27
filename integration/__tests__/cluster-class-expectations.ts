/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions expect of the ClusterClasses and of the topologies of the fixtures (SPEC-0012, "Tests"), written by
// hand from the rules of SPEC-0003 and of SPEC-0012, no function of the views computing it: the classes of the sets of P15
// by what each one is, the row of every class of the fixtures, the default order of the list, the two tables of the class
// `topology-full` and the floors of both, what the search of the list keeps, what the details of a class of each kind say,
// and the section Topology of the Clusters that the session opens. Its unit case reads the sets, the cells and the
// sections beside it. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import type { ReadClassTables } from "./cluster-classes-page";
import type { ReadTopology, ReadTopologyPart } from "./cluster-topology-page";

/** The set of SPEC-0012, P15 that holds five classes, `integration/fixtures/topology-states`. */
export const TOPOLOGY_STATES = {
  state: "topology-states",
  namespace: "freelens-capi-topology-states",
  classes: {
    // Every part that the details show, used by two Clusters of two namespaces.
    full: "topology-full",
    // `VariablesReady` False for two variables in conflict.
    conflict: "topology-conflict",
    // `VariablesReady` False for a call of an extension that failed.
    callFailed: "topology-call-failed",
    // `RefVersionsUpToDate` False, a template named at an older version.
    oldReference: "topology-old-reference",
    // Its generation is not observed yet.
    olderGeneration: "topology-older-generation",
  },
} as const;

/** The states of P15 whose one class has the name of the state, each in a namespace of its own. */
export const ONE_CLASS_STATES = [
  "topology-failed",
  "topology-hook-blocked",
  "topology-deferred",
  "topology-pending",
] as const;

/** The state whose Cluster names the class `topology-full` of another namespace (P15). */
export const SHARED_CLASS_STATE = "topology-shared-class";

/** A row of the list as the sessions expect it, the namespaces of every state selected. */
export interface ExpectedClusterClass {
  readonly name: string;
  readonly clusters: string;
  readonly infrastructure: string;
  readonly controlPlane: string;
  readonly workers: string;
  readonly activities: readonly string[];
  readonly condition: string;
  // Whether the Condition carries the mark stale, as that of a class whose generation is not observed.
  readonly stale?: true;
  readonly status: string;
}

// The templates that every class of the fixtures names, by their kinds.
const TEMPLATES = { infrastructure: "DevClusterTemplate", controlPlane: "KubeadmControlPlaneTemplate" } as const;

// A class that its controller observed whole, of one class of workers of each kind, used by the Cluster of its set. Its
// `VariablesReady` is True with no message, so its Status is that condition (SPEC-0012, "The list").
function healthyClass(name: string): ExpectedClusterClass {
  return {
    name,
    clusters: "1",
    ...TEMPLATES,
    workers: "1 MachineDeployment class, 1 MachinePool class",
    activities: ["Idle"],
    condition: "Healthy",
    status: "VariablesReady",
  };
}

// A class that no Cluster uses, with one class of workers: four of `topology-states`, that of `bootstrap-content` and
// the two of `ip-addresses`.
function unusedClass(name: string, health: Pick<ExpectedClusterClass, "condition" | "stale" | "status">) {
  return {
    name,
    clusters: "0",
    ...TEMPLATES,
    workers: "1 MachineDeployment class",
    activities: ["Idle"],
    ...health,
  };
}

/** The class of the captures that Cluster API's quick start gives, one in the namespace of each of their states. */
export const QUICK_START = "quick-start";

/** The rows of the classes of each state that holds one, by state. */
export const EXPECTED_CLUSTER_CLASSES: Readonly<Record<string, readonly ExpectedClusterClass[]>> = {
  // The Cluster of the set names no class (SPEC-0014).
  "bootstrap-content": [unusedClass("bootstrap-content", { condition: "Healthy", status: "VariablesReady" })],
  "control-plane-external-etcd": [healthyClass("freelens-capi-control-plane-external-etcd")],
  "control-plane-remediating": [healthyClass("freelens-capi-control-plane-remediating")],
  "control-plane-single": [healthyClass("freelens-capi-control-plane-single")],
  deleting: [healthyClass(QUICK_START)],
  healthy: [healthyClass(QUICK_START)],
  "machine-pool-states": [healthyClass(QUICK_START)],
  "machine-pool-without-machines": [healthyClass(QUICK_START)],
  "machine-pools": [healthyClass(QUICK_START)],
  "machine-states": [healthyClass(QUICK_START)],
  "machine-without-node": [healthyClass(QUICK_START)],
  // The two classes that name an extension for their upgrade plan, one that an ExtensionConfig has found and one that
  // none has: no Cluster names them, and their health says nothing of it (SPEC-0015, P13, P15).
  "ip-addresses": [
    unusedClass("freelens-capi-plan-discovered", { condition: "Healthy", status: "VariablesReady" }),
    unusedClass("freelens-capi-plan-gone", { condition: "Healthy", status: "VariablesReady" }),
  ],
  // A class with no status: Unknown, and nothing to say in its Status.
  "no-status": [
    {
      name: "freelens-capi-no-status",
      clusters: "0",
      ...TEMPLATES,
      workers: "1 MachineDeployment class",
      activities: ["Unknown"],
      condition: "Unknown",
      status: "N/A",
    },
  ],
  // The Cluster is paused, its class is not.
  paused: [healthyClass(QUICK_START)],
  provisioning: [healthyClass(QUICK_START)],
  remediation: [healthyClass(QUICK_START)],
  "rolling-out": [healthyClass(QUICK_START)],
  "scaling-down": [healthyClass(QUICK_START)],
  "scaling-up": [healthyClass(QUICK_START)],
  "scaling-up-held": [healthyClass(QUICK_START)],
  "topology-deferred": [healthyClass("topology-deferred")],
  // Its generation is not observed, which is why the topology of its Cluster fails.
  "topology-failed": [{ ...healthyClass("topology-failed"), stale: true }],
  "topology-hook-blocked": [healthyClass("topology-hook-blocked")],
  "topology-pending": [healthyClass("topology-pending")],
  [TOPOLOGY_STATES.state]: [
    // Its controller failed at the generation before the one it has.
    unusedClass(TOPOLOGY_STATES.classes.callFailed, {
      condition: "Unhealthy",
      stale: true,
      status:
        'VariableDiscovery failed: failed to call DiscoverVariables for patch placement: failed to call extension handler "discover-variables.placement-extension": http call failed: got response with status code 503 != 200: response : "the extension is starting"',
    }),
    unusedClass(TOPOLOGY_STATES.classes.conflict, {
      condition: "Unhealthy",
      status: "VariableDiscovery failed: the following variables have conflicting schemas: clusterSize,networkMode",
    }),
    // Two classes of workers for MachineDeployments, and the Clusters of two namespaces: that of its set and that of
    // `topology-shared-class`.
    {
      ...healthyClass(TOPOLOGY_STATES.classes.full),
      clusters: "2",
      workers: "2 MachineDeployment classes, 1 MachinePool class",
    },
    unusedClass(TOPOLOGY_STATES.classes.oldReference, {
      condition: "Degraded",
      status: "The following templateRefs are not using the latest apiVersion:",
    }),
    unusedClass(TOPOLOGY_STATES.classes.olderGeneration, {
      condition: "Healthy",
      stale: true,
      status: "VariablesReady",
    }),
  ],
  upgrading: [healthyClass(QUICK_START)],
};

/** Every class of the fixtures, each `<namespace>/<name>`, in the default order of the list, by name then namespace (P5). */
export const CLUSTER_CLASSES_ORDER: readonly string[] = [
  "freelens-capi-bootstrap-content/bootstrap-content",
  "freelens-capi-control-plane-external-etcd/freelens-capi-control-plane-external-etcd",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating",
  "freelens-capi-control-plane-single/freelens-capi-control-plane-single",
  "freelens-capi-no-status/freelens-capi-no-status",
  "freelens-capi-ip-addresses/freelens-capi-plan-discovered",
  "freelens-capi-ip-addresses/freelens-capi-plan-gone",
  "freelens-capi-deleting/quick-start",
  "freelens-capi-healthy/quick-start",
  "freelens-capi-machine-pools/quick-start",
  "freelens-capi-machine-states/quick-start",
  "freelens-capi-paused/quick-start",
  "freelens-capi-pool-states/quick-start",
  "freelens-capi-pool-without-machines/quick-start",
  "freelens-capi-provisioning/quick-start",
  "freelens-capi-remediation/quick-start",
  "freelens-capi-rolling-out/quick-start",
  "freelens-capi-scaling-down/quick-start",
  "freelens-capi-scaling-up/quick-start",
  "freelens-capi-scaling-up-held/quick-start",
  "freelens-capi-upgrading/quick-start",
  "freelens-capi-without-node/quick-start",
  "freelens-capi-topology-states/topology-call-failed",
  "freelens-capi-topology-states/topology-conflict",
  "freelens-capi-topology-deferred/topology-deferred",
  "freelens-capi-topology-failed/topology-failed",
  "freelens-capi-topology-states/topology-full",
  "freelens-capi-topology-hook-blocked/topology-hook-blocked",
  "freelens-capi-topology-states/topology-old-reference",
  "freelens-capi-topology-states/topology-older-generation",
  "freelens-capi-topology-pending/topology-pending",
];

// A variable of `topology-full`, whose definitions agree.
function variable(name: string, required: string, type: string, definedBy: string) {
  return { Name: name, Required: required, Type: type, "Defined by": definedBy, Conflict: "No" };
}

/** The two tables of the details of `topology-full`, cell by cell (P1, P16). */
export const EXPECTED_FULL_TABLES: ReadClassTables = {
  variables: {
    "": [
      variable("registryMirror", "Yes", "string", "inline"),
      variable("nodeProfile", "Yes", "string", "inline"),
      variable("controlPlanePort", "Yes", "integer", "inline"),
      variable("nodeBanner", "No", "boolean", "inline"),
      variable("maintenance", "No", "object", "inline"),
    ],
    // A variable that the external patch defines, which the status alone holds.
    Discovered: [variable("auditLevel", "No", "string", "patch audit-policy")],
  },
  patches: [
    {
      Name: "node-banner",
      Form: "inline",
      Enabled: "conditional",
      "Applies to": [
        "KubeadmControlPlaneTemplate (controlplane.cluster.x-k8s.io/v1beta2): control plane",
        "KubeadmConfigTemplate (bootstrap.cluster.x-k8s.io/v1beta2): MachineDeployment classes default-worker, batch-worker",
      ].join("\n"),
    },
    {
      Name: "infrastructure",
      Form: "inline",
      Enabled: "always",
      "Applies to": [
        "DevClusterTemplate (infrastructure.cluster.x-k8s.io/v1beta2): infrastructure cluster",
        "DevMachineTemplate (infrastructure.cluster.x-k8s.io/v1beta2): MachineDeployment classes *",
        "DevMachinePoolTemplate (infrastructure.cluster.x-k8s.io/v1beta2): MachinePool classes default-worker",
      ].join("\n"),
    },
    { Name: "audit-policy", Form: "external", Enabled: "always", "Applies to": "N/A" },
  ],
};

/**
 * The floors of the two tables, the `min-width` under which the box of each scrolls sideways, in CSS pixels, as measured
 * in Freelens 2.2.0, whose tables have a font of 14 px (P16, "Notes and deviations").
 */
export const TABLE_FLOORS = { variables: 413, patches: 574 } as const;

// The versions of Kubernetes of the sets: the one that every topology asks, and those that the upgrades leave.
const ASKED = "v1.37.0";
const BEFORE = "v1.36.4";
const TWO_BEFORE = "v1.35.2";

// The first line of the message of an upgrade, as v1.14 writes it, which wrote every set whose upgrade stands below: v1.15
// ends it with a colon (cluster-api-v1.15.1:core/reconcilers/topology/cluster/status.go:228).
const UPGRADING = `Cluster is upgrading to ${ASKED}`;

// The control plane of a topology, which names no class.
function controlPlane(name: string, versions: string, more: Partial<ReadTopologyPart> = {}): ReadTopologyPart {
  return {
    kind: "KubeadmControlPlane",
    name,
    className: "N/A",
    replicas: "1",
    versions,
    activities: [],
    marks: [],
    ...more,
  };
}

// An entry of the workers of a topology, by the name of the entry.
function workers(name: string, versions: string, more: Partial<ReadTopologyPart> = {}): ReadTopologyPart {
  return {
    kind: "MachineDeployment",
    name,
    className: "default-worker",
    replicas: "1",
    versions,
    activities: [],
    marks: [],
    ...more,
  };
}

// The columns that an upgrade that is on adds to the row of a part whose object is healthy and idle (P12).
function idleAt(stage: string): Partial<ReadTopologyPart> {
  return { stage, health: "Healthy", activities: ["Idle"] };
}

// A part that Cluster API rolls to another version.
const ROLLING = ["Rolling out", "Scaling down"];

// The rows of a topology of the quick start that no upgrade moves.
const QUICK_START_TOPOLOGY = {
  className: QUICK_START,
  classHealth: "Healthy",
  reconciled: "Yes",
  message: [],
  versionAsked: ASKED,
  variables: "imageRepository, etcdImageTag, coreDNSImageTag, podSecurityStandard",
  hooks: "none",
} as const;

// The rows of a topology whose class is `topology-full`.
const FULL_TOPOLOGY = {
  ...QUICK_START_TOPOLOGY,
  className: TOPOLOGY_STATES.classes.full,
  allowed: `allowed by the class: ${TWO_BEFORE}, ${BEFORE}, ${ASKED} (asked)`,
  variables: "registryMirror, nodeProfile, controlPlanePort, nodeBanner",
  unset: "Not set: maintenance, auditLevel",
} as const;

/** The section Topology of the Cluster of each state that the session opens (P11, P12), by state. */
export const EXPECTED_TOPOLOGIES: Readonly<Record<string, ReadTopology>> = {
  healthy: {
    ...QUICK_START_TOPOLOGY,
    parts: [controlPlane("freelens-capi-healthy-d2lgq", ASKED), workers("md-0", ASKED, { replicas: "2" })],
  },
  // The control plane is at the version asked but for one Machine, and the workers wait for it.
  upgrading: {
    ...QUICK_START_TOPOLOGY,
    reconciled: "No (ClusterUpgrading)",
    message: [
      UPGRADING,
      `* KubeadmControlPlane upgrading to version ${ASKED}`,
      `* MachineDeployment freelens-capi-upgrading-md-0-82krw pending upgrade to version ${ASKED}`,
    ],
    upgrade: "Upgrading",
    controlPlanePlan: "Control plane: none",
    workersPlan: `Workers: ${ASKED}`,
    step: `control plane at ${ASKED}`,
    parts: [
      controlPlane("freelens-capi-upgrading-52g8b", `wanted ${ASKED}, reported ${BEFORE}: 1, ${ASKED}: 1`, {
        stage: "in progress",
        health: "Degraded",
        activities: ["Provisioning", "Upgrading", ...ROLLING],
      }),
      workers("md-0", BEFORE, idleAt("not yet")),
    ],
  },
  paused: {
    ...QUICK_START_TOPOLOGY,
    reconciled: "No (Paused)",
    message: ["Cluster spec.paused is set to true"],
    parts: [controlPlane("freelens-capi-paused-q6kg9", ASKED), workers("md-0", ASKED)],
  },
  // The topology fails since its class is not reconciled at its generation.
  "topology-failed": {
    ...QUICK_START_TOPOLOGY,
    className: "topology-failed",
    classStale:
      "stale Older generation, generation 2, observed 1. The topology of its Clusters is not reconciled until the class is.",
    reconciled: "No (ReconcileFailed)",
    message: [
      "ClusterClass is not successfully reconciled: ClusterClass.status.observedGeneration must be 2, but is 1",
    ],
    parts: [controlPlane("freelens-capi-topology-failed-tlqr9", ASKED), workers("md-0", ASKED)],
  },
  // A hook blocks the upgrade before it starts.
  "topology-hook-blocked": {
    ...QUICK_START_TOPOLOGY,
    className: "topology-hook-blocked",
    reconciled: "No (ClusterUpgrading)",
    message: [
      UPGRADING,
      "* Following hooks are blocking upgrade: BeforeClusterUpgrade: annotation before-upgrade.hook.cluster.cluster.x-k8s.io/maintenance-window is set",
      `* KubeadmControlPlane pending upgrade to version ${ASKED}`,
      `* MachineDeployment freelens-capi-topology-hook-blocked-md-0-5z68p pending upgrade to version ${ASKED}`,
    ],
    upgrade: "Upgrading Blocked",
    controlPlanePlan: `Control plane: ${ASKED}`,
    workersPlan: `Workers: ${ASKED}`,
    parts: [
      controlPlane("freelens-capi-topology-hook-blocked-tgp7l", BEFORE, idleAt("not yet")),
      workers("md-0", BEFORE, idleAt("not yet")),
    ],
  },
  // One entry holds the sequence, and the entry after it is held by it.
  "topology-deferred": {
    ...QUICK_START_TOPOLOGY,
    className: "topology-deferred",
    reconciled: "No (MachineDeploymentsUpgradeDeferred)",
    message: [
      UPGRADING,
      `* MachineDeployments freelens-capi-topology-deferred-md-1-h4dxw, freelens-capi-topology-deferred-md-2-r9gpz upgrade to version ${ASKED} deferred using defer-upgrade or hold-upgrade-sequence annotations`,
    ],
    upgrade: "Upgrading Blocked",
    controlPlanePlan: "Control plane: none",
    workersPlan: `Workers: ${ASKED}`,
    step: `control plane at ${ASKED}`,
    parts: [
      controlPlane("freelens-capi-topology-deferred-n4wzk", ASKED, idleAt("done")),
      workers("md-0", ASKED, idleAt("done")),
      workers("md-1", BEFORE, { ...idleAt("not yet"), marks: ["hold-upgrade-sequence"] }),
      workers("md-2", BEFORE, { ...idleAt("not yet"), heldBy: "held by md-1" }),
    ],
  },
  // The control plane rolls while five entries of the workers wait.
  "topology-pending": {
    ...QUICK_START_TOPOLOGY,
    className: "topology-pending",
    reconciled: "No (ClusterUpgrading)",
    message: [
      UPGRADING,
      `* KubeadmControlPlane upgrading to version ${ASKED}`,
      `* MachineDeployments freelens-capi-topology-pending-md-0-j8xwd, freelens-capi-topology-pending-md-1-q2lpv, freelens-capi-topology-pending-md-2-v5nqr, ... (2 more) pending upgrade to version ${ASKED}`,
    ],
    upgrade: "Upgrading",
    controlPlanePlan: "Control plane: none",
    workersPlan: `Workers: ${ASKED}`,
    step: `control plane at ${ASKED}`,
    parts: [
      controlPlane("freelens-capi-topology-pending-w9tbc", `wanted ${ASKED}, reported ${BEFORE}: 1, ${ASKED}: 1`, {
        stage: "in progress",
        health: "Degraded",
        activities: ["Provisioning", "Upgrading", ...ROLLING],
      }),
      ...["md-0", "md-1", "md-2", "md-3", "md-4"].map((name) => workers(name, BEFORE, idleAt("not yet"))),
    ],
  },
  // The first of two steps: the first MachineDeployment and the MachinePool upgrade at once, one entry defers.
  [TOPOLOGY_STATES.state]: {
    ...FULL_TOPOLOGY,
    reconciled: "No (ClusterUpgrading)",
    message: [
      UPGRADING,
      `* KubeadmControlPlane pending upgrade to version ${ASKED}`,
      `* MachineDeployment freelens-capi-topology-states-md-0-rz8kw upgrading to version ${BEFORE} (${ASKED} pending)`,
      `* MachineDeployment freelens-capi-topology-states-md-1-jd5hr upgrade to version ${BEFORE} deferred using defer-upgrade or hold-upgrade-sequence annotations`,
      `* MachinePool freelens-capi-topology-states-mp-0-h2sgt upgrading to version ${BEFORE} (${ASKED} pending)`,
    ],
    upgrade: "Upgrading",
    controlPlanePlan: `Control plane: ${ASKED}`,
    workersPlan: `Workers: ${BEFORE}, ${ASKED}`,
    step: `control plane at ${BEFORE}`,
    concurrency: "2",
    parts: [
      controlPlane("freelens-capi-topology-states-7wq2k", BEFORE, idleAt(`at the step ${BEFORE}`)),
      workers("md-0", `wanted ${BEFORE}, reported ${TWO_BEFORE}: 1, ${BEFORE}: 1`, {
        stage: "in progress",
        health: "Degraded",
        activities: ["Provisioning", ...ROLLING],
        overrides: "overrides: registryMirror",
      }),
      workers("md-1", TWO_BEFORE, { ...idleAt("not yet"), className: "batch-worker", marks: ["defer-upgrade"] }),
      workers("mp-0", `wanted ${BEFORE}, reported ${TWO_BEFORE}: 1, ${BEFORE}: 1`, {
        kind: "MachinePool",
        stage: "in progress",
        health: "Healthy",
        // A MachinePool reports no condition of a rollout, so the model cannot tell whether one is on.
        activities: ["Scaling down", "Unknown"],
      }),
    ],
    hooks: "AfterClusterUpgrade, AfterWorkersUpgrade",
  },
  // Its class is in the namespace of `topology-states`.
  [SHARED_CLASS_STATE]: {
    ...FULL_TOPOLOGY,
    className: `${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.full}`,
    parts: [controlPlane("freelens-capi-topology-shared-class-b6njv", ASKED), workers("md-0", ASKED)],
  },
};

// The classes whose workers have no class of MachinePools.
const WITHOUT_MACHINE_POOLS: readonly string[] = [
  "freelens-capi-bootstrap-content/bootstrap-content",
  "freelens-capi-ip-addresses/freelens-capi-plan-discovered",
  "freelens-capi-ip-addresses/freelens-capi-plan-gone",
  "freelens-capi-no-status/freelens-capi-no-status",
  `${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.callFailed}`,
  `${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.conflict}`,
  `${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.oldReference}`,
  `${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.olderGeneration}`,
];

/** The classes that the search of the list keeps for a text, each `<namespace>/<name>`, never all of them (P5). */
export const EXPECTED_SEARCHES: readonly { readonly text: string; readonly classes: readonly string[] }[] = [
  // The name of a Cluster of another namespace, which no cell of the row of its class shows.
  {
    text: "freelens-capi-topology-shared-class",
    classes: [`${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.full}`],
  },
  { text: "Degraded", classes: [`${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.oldReference}`] },
  // The kind of a template of the workers, which every class names but these eight, so that a list not filtered, or not
  // yet, is another one; then the name of a template, which the row shows in no cell.
  {
    text: "DevMachinePoolTemplate",
    classes: CLUSTER_CLASSES_ORDER.filter((address) => !WITHOUT_MACHINE_POOLS.includes(address)),
  },
  {
    text: "topology-old-reference-control-plane",
    classes: [`${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.oldReference}`],
  },
];

/** What the details of a class say: the sections that they have, and words of each, as `readClassSections` reads them. */
export interface ExpectedClassDetails {
  readonly state: string;
  readonly namespace: string;
  readonly name: string;
  // Those that the details show: a class leaves out the sections in which it has nothing to show.
  readonly sections: readonly string[];
  readonly says: Readonly<Record<string, readonly string[]>>;
}

const TEMPLATE_SECTIONS = ["status", "clusters", "versions", "infrastructure", "control-plane", "workers"];
const EVERY_SECTION_BUT_GATES = [...TEMPLATE_SECTIONS, "variables", "patches", "conditions"];
const NO_VERSION_LIST = "The class lists no version and names no extension for its upgrade plan";
const NOT_USED = "No Cluster of the namespaces read uses this class";
const OBSERVED_BEFORE = "Older generation, generation 2, observed 1";

// The count of a class of one Cluster, a button, and what the row Topology says of it.
function usedOnce(namespace: string, name: string, topology: string): readonly string[] {
  return [`[1 Cluster](class:${namespace}/${name})`, `Versions asked${ASKED}: 1`, `Topology${topology}`];
}

/** The details of the classes that the session opens, in the order in which it opens them (P1, P4, P6, P8, P11, P15). */
export const EXPECTED_CLASS_DETAILS: readonly ExpectedClassDetails[] = [
  {
    state: "healthy",
    namespace: "freelens-capi-healthy",
    name: QUICK_START,
    sections: EVERY_SECTION_BUT_GATES,
    says: {
      status: ["Healthy", "VariablesReady: True"],
      clusters: usedOnce("freelens-capi-healthy", QUICK_START, "1 reconciled"),
      versions: [NO_VERSION_LIST],
      infrastructure: ["DevClusterTemplate [quick-start-cluster](link)"],
      workers: ["MachineDeployment class default-worker", "1 MachineDeployment of 1 Cluster", "no Cluster read"],
    },
  },
  // A class that its controller has not seen yet: no conditions, and no variables or patches of its own.
  {
    state: "no-status",
    namespace: "freelens-capi-no-status",
    name: "freelens-capi-no-status",
    sections: TEMPLATE_SECTIONS,
    says: { status: ["Unknown", "VariablesReady, not written yet"], clusters: [NOT_USED] },
  },
  {
    state: "paused",
    namespace: "freelens-capi-paused",
    name: QUICK_START,
    sections: EVERY_SECTION_BUT_GATES,
    says: { clusters: usedOnce("freelens-capi-paused", QUICK_START, "0 reconciled; 1 not: Paused 1") },
  },
  // Its generation is not observed, since a template that it names is not there.
  {
    state: "topology-failed",
    namespace: "freelens-capi-topology-failed",
    name: "topology-failed",
    sections: EVERY_SECTION_BUT_GATES,
    says: {
      status: [OBSERVED_BEFORE],
      clusters: usedOnce(
        "freelens-capi-topology-failed",
        "topology-failed",
        "0 reconciled; 1 not: ReconcileFailed 1 ([freelens-capi-topology-failed](cluster:freelens-capi-topology-failed/freelens-capi-topology-failed))",
      ),
      workers: ["DevMachineTemplate topology-failed-default-worker-machinetemplate-missing"],
    },
  },
  {
    state: "topology-hook-blocked",
    namespace: "freelens-capi-topology-hook-blocked",
    name: "topology-hook-blocked",
    sections: EVERY_SECTION_BUT_GATES,
    says: {
      clusters: usedOnce(
        "freelens-capi-topology-hook-blocked",
        "topology-hook-blocked",
        "0 reconciled; 1 not: ClusterUpgrading 1",
      ),
    },
  },
  {
    state: "topology-deferred",
    namespace: "freelens-capi-topology-deferred",
    name: "topology-deferred",
    sections: EVERY_SECTION_BUT_GATES,
    says: {
      clusters: usedOnce(
        "freelens-capi-topology-deferred",
        "topology-deferred",
        "0 reconciled; 1 not: MachineDeploymentsUpgradeDeferred 1",
      ),
      workers: ["3 MachineDeployments of 1 Cluster"],
    },
  },
  {
    state: "topology-pending",
    namespace: "freelens-capi-topology-pending",
    name: "topology-pending",
    sections: EVERY_SECTION_BUT_GATES,
    says: {
      clusters: usedOnce(
        "freelens-capi-topology-pending",
        "topology-pending",
        "0 reconciled; 1 not: ClusterUpgrading 1",
      ),
      workers: ["5 MachineDeployments of 1 Cluster"],
    },
  },
  // Every section, its Clusters in two namespaces, both read.
  {
    state: TOPOLOGY_STATES.state,
    namespace: TOPOLOGY_STATES.namespace,
    name: TOPOLOGY_STATES.classes.full,
    sections: [...TEMPLATE_SECTIONS, "availability-gates", "variables", "patches", "conditions"],
    says: {
      clusters: [
        `[2 Clusters](class:${TOPOLOGY_STATES.namespace}/${TOPOLOGY_STATES.classes.full})`,
        `Versions asked${ASKED}: 2`,
        "Topology1 reconciled; 1 not: ClusterUpgrading 1",
      ],
      versions: [
        `${TWO_BEFORE}, ${BEFORE}, ${ASKED}`,
        "[generate-upgrade-plan.test-environment](runtime-extension:test-environment)",
      ],
      infrastructure: ["DevClusterTemplate [topology-full-cluster](link)", "{{ .cluster.name }}-{{ .random }}"],
      workers: ["MachineDeployment class batch-worker", "MachinePool class default-worker"],
      "availability-gates": ["example.com/BackupsReady, polarity Positive"],
    },
  },
  {
    state: TOPOLOGY_STATES.state,
    namespace: TOPOLOGY_STATES.namespace,
    name: TOPOLOGY_STATES.classes.conflict,
    sections: EVERY_SECTION_BUT_GATES,
    says: {
      status: ["Unhealthy", "the following variables have conflicting schemas: clusterSize,networkMode"],
      clusters: [NOT_USED],
      variables: ["In the status alone", "storageClass"],
    },
  },
  {
    state: TOPOLOGY_STATES.state,
    namespace: TOPOLOGY_STATES.namespace,
    name: TOPOLOGY_STATES.classes.callFailed,
    sections: EVERY_SECTION_BUT_GATES,
    says: {
      status: ["Unhealthy", OBSERVED_BEFORE, "got response with status code 503 != 200"],
      clusters: [NOT_USED],
      variables: ["zoneCount", "In the status alone", "rackAffinity"],
    },
  },
  {
    state: TOPOLOGY_STATES.state,
    namespace: TOPOLOGY_STATES.namespace,
    name: TOPOLOGY_STATES.classes.oldReference,
    sections: [...TEMPLATE_SECTIONS, "conditions"],
    says: {
      status: ["Degraded", "RefVersionsUpToDate: False, RefVersionsNotUpToDate"],
      clusters: [NOT_USED],
      conditions: [
        "KubeadmControlPlaneTemplate topology-old-reference-control-plane: current: v1beta1, latest: v1beta2",
      ],
    },
  },
  {
    state: TOPOLOGY_STATES.state,
    namespace: TOPOLOGY_STATES.namespace,
    name: TOPOLOGY_STATES.classes.olderGeneration,
    sections: [...TEMPLATE_SECTIONS, "conditions"],
    says: {
      status: ["Healthy", OBSERVED_BEFORE],
      clusters: [NOT_USED],
      versions: [`${BEFORE}, ${ASKED}`],
      conditions: ["older generation"],
    },
  },
];

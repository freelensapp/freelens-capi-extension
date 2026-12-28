/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions expect of the MachinePools of the fixtures (SPEC-0010, "Tests"), written by hand from the rules of
// SPEC-0003 and of SPEC-0010, no function of the views computing it: the pools of the set of P12, `machine-pool-states`,
// by what each one is, the row of every pool of the fixtures, and the default order of the list. Its unit case reads the
// sets and the cells beside it. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

/** The set of SPEC-0010, P12, `integration/fixtures/machine-pool-states`: its state, its Cluster and its eight pools. */
export const MACHINE_POOL_STATES = {
  state: "machine-pool-states",
  namespace: "freelens-capi-pool-states",
  cluster: "freelens-capi-pool-states",
  controlPlane: "freelens-capi-pool-states-ft5nz",
  controlPlaneMachine: "freelens-capi-pool-states-ft5nz-q58rs",
  pools: {
    // Scales up, 3 of 5, "set by the topology of its Cluster".
    scalingUp: "freelens-capi-pool-states-scaling-up-k7v2m",
    // Its replicas set outside Cluster API, 4 of 3, with the bounds of an autoscaler.
    autoscaled: "freelens-capi-pool-states-autoscaled",
    // Reports two versions, "not set by the topology".
    twoVersions: "freelens-capi-pool-states-two-versions-b5n8k",
    // 30 instances, for the disclosures of P8.
    many: "freelens-capi-pool-states-many",
    // Deleting, "no entry of the topology found".
    deleting: "freelens-capi-pool-states-removed-w4f6j",
    // Paused by its own annotation.
    paused: "freelens-capi-pool-states-paused",
    // Provisioning, with a user data Secret, its infrastructure pool not ready.
    provisioning: "freelens-capi-pool-states-provisioning",
    // Its provider keeps Machines and has made none.
    noMachineYet: "freelens-capi-pool-states-no-machine-yet",
  },
} as const;

/** A row of the list as the sessions expect it. */
export interface ExpectedMachinePool {
  readonly name: string;
  readonly replicas: string;
  readonly nodes: string;
  readonly version: string;
  readonly activities: readonly string[];
  // The word of the Condition, or N/A for a pool that is deleting (P17).
  readonly condition: string;
  // Whether the Condition carries the mark of a health that no controller refreshes, as that of a paused pool.
  readonly stale?: true;
  readonly status?: string;
}

// The two sentences of the Status of a pool that is asked replicas and has no Machine (P4), by what its infrastructure
// pool says: that names no kind, or that names the kind of its Machines.
const NO_MACHINES =
  "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.";
const NO_MACHINES_YET =
  "This MachinePool has no Machines yet: its provider keeps Machines for it, as DevMachine, and has made none.";

/**
 * The rows of the pools of each state that holds one, in the default order of the list, that of the Cluster and then of
 * the name (P13), which is that of the namespace here, since each state has its namespace after its Cluster. Every pool
 * that is not deleting ends with the activity Unknown, since a pool writes neither RollingOut nor Remediating.
 */
export const EXPECTED_MACHINE_POOLS: Readonly<Record<string, readonly ExpectedMachinePool[]>> = {
  "bootstrap-content": [
    {
      // Its bootstrap data cannot be built (SPEC-0014), so its infrastructure pool waits and reports no replicas.
      name: "freelens-capi-bootstrap-content-mp-0",
      replicas: "0/1",
      nodes: "0",
      version: "v1.37.0",
      activities: ["Provisioning", "Unknown"],
      condition: "Unknown",
      status: NO_MACHINES_YET,
    },
  ],
  "machine-pools": [
    {
      name: "freelens-capi-machine-pools-mp-0-th24z",
      replicas: "0/1",
      nodes: "1",
      version: "v1.37.0",
      activities: ["Provisioning", "Unknown"],
      condition: "Unhealthy",
      status: "0 of 1 Machines available",
    },
  ],
  "no-status": [
    {
      name: "freelens-capi-no-status-mp-0",
      replicas: "N/A/1",
      nodes: "N/A",
      version: "v1.37.0",
      activities: ["Unknown"],
      condition: "Unknown",
      status: "N/A",
    },
  ],
  "machine-pool-states": [
    {
      // More than asked, and no Scaling down: something outside Cluster API sets its count (SPEC-0003, P30).
      name: MACHINE_POOL_STATES.pools.autoscaled,
      replicas: "4/3",
      nodes: "4",
      version: "v1.37.0",
      activities: ["Unknown"],
      condition: "Unknown",
      status: NO_MACHINES,
    },
    {
      name: MACHINE_POOL_STATES.pools.many,
      replicas: "30/30",
      nodes: "30",
      version: "v1.37.0",
      activities: ["Unknown"],
      condition: "Unknown",
      status: NO_MACHINES,
    },
    {
      name: MACHINE_POOL_STATES.pools.noMachineYet,
      replicas: "0/2",
      nodes: "2",
      version: "v1.37.0",
      activities: ["Unknown"],
      condition: "Unknown",
      status: NO_MACHINES_YET,
    },
    {
      name: MACHINE_POOL_STATES.pools.paused,
      replicas: "1/1",
      nodes: "1",
      version: "v1.37.0",
      activities: ["Paused", "Unknown"],
      condition: "Unknown",
      stale: true,
      status: NO_MACHINES,
    },
    {
      // No counter is written yet, and its status is there: 0 Nodes, not N/A.
      name: MACHINE_POOL_STATES.pools.provisioning,
      replicas: "N/A/1",
      nodes: "0",
      version: "v1.37.0",
      activities: ["Provisioning", "Unknown"],
      condition: "Unknown",
      status: NO_MACHINES,
    },
    {
      // Deleting alone, and N/A in its cells of state (P17).
      name: MACHINE_POOL_STATES.pools.deleting,
      replicas: "2/2",
      nodes: "2",
      version: "v1.37.0",
      activities: ["Deleting"],
      condition: "N/A",
      status: "N/A",
    },
    {
      name: MACHINE_POOL_STATES.pools.scalingUp,
      replicas: "3/5",
      nodes: "3",
      version: "v1.37.0",
      activities: ["Scaling up", "Unknown"],
      condition: "Unknown",
      status: NO_MACHINES,
    },
    {
      name: MACHINE_POOL_STATES.pools.twoVersions,
      replicas: "2/2",
      nodes: "2",
      version: "wanted v1.37.0, reported v1.36.4, v1.37.0",
      activities: ["Unknown"],
      condition: "Unknown",
      status: NO_MACHINES,
    },
  ],
  "machine-pool-without-machines": [
    {
      name: "freelens-capi-pool-without-machines-mp-0-th24z",
      replicas: "1/1",
      nodes: "1",
      version: "v1.37.0",
      activities: ["Unknown"],
      condition: "Unknown",
      status: NO_MACHINES,
    },
  ],
  "topology-states": [
    {
      name: "freelens-capi-topology-states-mp-0-h2sgt",
      replicas: "1/1",
      nodes: "2",
      version: "wanted v1.36.4, reported v1.35.2, v1.36.4",
      activities: ["Scaling down", "Unknown"],
      condition: "Healthy",
      status: "1 of 1 Machines available",
    },
  ],
};

/** Every pool of the fixtures, each `<namespace>/<name>`, in the default order of the list (P13). */
export const MACHINE_POOLS_ORDER: readonly string[] = [
  "freelens-capi-bootstrap-content/freelens-capi-bootstrap-content-mp-0",
  "freelens-capi-machine-pools/freelens-capi-machine-pools-mp-0-th24z",
  "freelens-capi-no-status/freelens-capi-no-status-mp-0",
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.autoscaled}`,
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.many}`,
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.noMachineYet}`,
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.paused}`,
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.provisioning}`,
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.deleting}`,
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.scalingUp}`,
  `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.pools.twoVersions}`,
  "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines-mp-0-th24z",
  "freelens-capi-topology-states/freelens-capi-topology-states-mp-0-h2sgt",
];

/**
 * The words of the details of a pool that a session expects: its five counters, Desired first, each with the word of what
 * it counts (P4), who sets its replicas (P7) and the bounds of an autoscaler, the deprecated count of its ready Nodes
 * where its provider keeps no Machines (P16), whether they are those of the start of its deletion (P17), the row Count of
 * its Nodes (P8) and of its Machines (P9), the versions reported with their counts (P5), the row Topology of its place,
 * what stands in the place of a bootstrap config that it does not name, the word of the health of its infrastructure pool,
 * N/A for one that is deleting, and its issues, and the deprecated conditions of its Status that are `False`, each issue
 * and each condition with the lines of its message after it (P15).
 */
export interface ExpectedPoolDetails {
  readonly counters: readonly string[];
  readonly setBy: string;
  readonly bounds?: string;
  readonly readyNodes?: string;
  readonly asItWas: boolean;
  readonly nodes: string;
  readonly machines: string;
  readonly reported: readonly string[];
  readonly topology: string;
  readonly noBootstrap?: string;
  readonly infrastructure: string;
  readonly infrastructureIssues: readonly string[];
  readonly deprecatedConditions: readonly string[];
}

const KEEPS_NO_MACHINES = "None: its provider keeps no Machines for this pool.";
// Of a pool whose infrastructure pool has no status yet, which shows no row of ready Nodes either (P9, P16).
const MACHINES_NOT_KNOWN = "None found. Whether its provider keeps Machines is not known.";
const NO_PROVIDER_ID = "No Node references yet. This MachinePool lists no provider ID.";

/** The words of the details of each pool that the session opens, by its name. */
export const EXPECTED_POOL_DETAILS: Readonly<Record<string, ExpectedPoolDetails>> = {
  "freelens-capi-machine-pools-mp-0-th24z": {
    counters: ["1 Machine", "1 Machine", "0 Machines", "0 Machines", "1 Machine"],
    setBy: "set by the topology of its Cluster",
    asItWas: false,
    nodes: "1",
    machines: "1 Machine: 1 Unhealthy",
    reported: ["v1.37.0: 1 Machine"],
    topology: "mp-0, managed by the topology of its Cluster",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: ["ReplicasReady: False, WaitingForReplicasReady"],
  },
  "freelens-capi-pool-without-machines-mp-0-th24z": {
    counters: ["1 replica", "1 replica", "1 replica", "1 replica", "1 replica"],
    setBy: "set by the topology of its Cluster",
    readyNodes: "0 of 1",
    asItWas: false,
    nodes: "1",
    machines: KEEPS_NO_MACHINES,
    reported: ["v1.37.0: 1 replica"],
    topology: "mp-0, managed by the topology of its Cluster",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: ["ReplicasReady: False, WaitingForReplicasReady"],
  },
  "freelens-capi-no-status-mp-0": {
    counters: [
      "1 replica",
      "N/A, not written yet",
      "N/A, not written yet",
      "N/A, not written yet",
      "N/A, not written yet",
    ],
    setBy: "",
    asItWas: false,
    nodes: NO_PROVIDER_ID,
    machines: MACHINES_NOT_KNOWN,
    reported: [],
    topology: "Not managed by a topology",
    infrastructure: "Unknown",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
  [MACHINE_POOL_STATES.pools.scalingUp]: {
    counters: ["5 replicas", "3 replicas", "3 replicas", "3 replicas", "5 replicas"],
    setBy: "set by the topology of its Cluster",
    readyNodes: "3 of 3",
    asItWas: false,
    nodes: "3",
    machines: KEEPS_NO_MACHINES,
    reported: ["v1.37.0: 3 replicas"],
    topology: "scaling-up, managed by the topology of its Cluster",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
  [MACHINE_POOL_STATES.pools.autoscaled]: {
    counters: ["3 replicas", "4 replicas", "4 replicas", "4 replicas", "3 replicas"],
    setBy: "set outside Cluster API: external-autoscaler",
    bounds: "Autoscaler bounds: 2 to 6",
    readyNodes: "4 of 4",
    asItWas: false,
    nodes: "4",
    machines: KEEPS_NO_MACHINES,
    reported: ["v1.37.0: 4 replicas"],
    topology: "Not managed by a topology",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
  [MACHINE_POOL_STATES.pools.twoVersions]: {
    counters: ["2 replicas", "2 replicas", "2 replicas", "2 replicas", "2 replicas"],
    setBy: "not set by the topology",
    readyNodes: "2 of 2",
    asItWas: false,
    nodes: "2",
    machines: KEEPS_NO_MACHINES,
    reported: ["v1.36.4: 1 replica", "v1.37.0: 1 replica"],
    topology: "two-versions, managed by the topology of its Cluster",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
  [MACHINE_POOL_STATES.pools.many]: {
    counters: ["30 replicas", "30 replicas", "30 replicas", "30 replicas", "30 replicas"],
    setBy: "",
    readyNodes: "30 of 30",
    asItWas: false,
    nodes: "30",
    machines: KEEPS_NO_MACHINES,
    reported: ["v1.37.0: 30 replicas"],
    topology: "Not managed by a topology",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
  [MACHINE_POOL_STATES.pools.deleting]: {
    counters: ["2 replicas", "2 replicas", "2 replicas", "2 replicas", "2 replicas"],
    setBy: "no entry of the topology found",
    readyNodes: "2 of 2",
    asItWas: true,
    nodes: "2",
    machines: KEEPS_NO_MACHINES,
    reported: ["v1.37.0: 2 replicas"],
    topology: "removed, managed by the topology of its Cluster",
    infrastructure: "N/A",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
  [MACHINE_POOL_STATES.pools.paused]: {
    counters: ["1 replica", "1 replica", "1 replica", "1 replica", "1 replica"],
    setBy: "",
    readyNodes: "1 of 1",
    asItWas: false,
    nodes: "1",
    machines: KEEPS_NO_MACHINES,
    reported: ["v1.37.0: 1 replica"],
    topology: "Not managed by a topology",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
  [MACHINE_POOL_STATES.pools.provisioning]: {
    counters: ["1 replica", "N/A, not written yet", "N/A, not written yet", "N/A, not written yet", "1 replica"],
    setBy: "",
    readyNodes: "0 of N/A",
    asItWas: false,
    nodes: NO_PROVIDER_ID,
    machines: KEEPS_NO_MACHINES,
    reported: [],
    topology: "Not managed by a topology",
    noBootstrap:
      "No bootstrap config: its bootstrap data are in the Secret freelens-capi-pool-states-provisioning-user-data, which the view does not read.",
    infrastructure: "Unhealthy",
    infrastructureIssues: ["ReplicasReady: False, NotReady", "Waiting for the instances of the pool"],
    deprecatedConditions: ["InfrastructureReady: False, NotReady", "Waiting for the instances of the pool"],
  },
  [MACHINE_POOL_STATES.pools.noMachineYet]: {
    counters: ["2 Machines", "2 Machines", "0 Machines", "0 Machines", "0 Machines"],
    setBy: "",
    asItWas: false,
    nodes: "2",
    machines: "None yet: its provider keeps Machines for this pool, as DevMachine.",
    reported: [],
    topology: "Not managed by a topology",
    infrastructure: "Healthy",
    infrastructureIssues: [],
    deprecatedConditions: [],
  },
};

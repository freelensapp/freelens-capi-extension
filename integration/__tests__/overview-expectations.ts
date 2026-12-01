// What the overview of a management cluster shows of the states of the fixtures of SPEC-0002 and of the nine sets of
// SPEC-0028 (SPEC-0006, "Tests", "Unit"), written by hand from the results that SPEC-0003 and SPEC-0028 give the objects
// of the sets, and never computed by the code that it tests, so that a defect of that code cannot write its own
// expectation. The unit tests of the functions of the overview read them, and the sessions of the overview in Freelens
// will read them with the page, as `tree-expectations.ts` serves both.

// The rows of "What is changing" (SPEC-0006, P9).
//
// For each state, the rows of its Cluster at the capture and 30 minutes and one second after it, past every threshold,
// in the order of P9, each `<namespace>/<name> | <activity> <state> | since <offset> | <tone> | <through>`: the offset
// of the start of the activity from the capture in seconds, or `no start`; the tone of the activity at that time; and
// the part that makes it hold, its kind and its name, or `N/A` with where the model reads it on the Cluster. The
// results are those of SPEC-0003, "The fixtures of SPEC-0002 give these results", and of SPEC-0028, P1 and P9, for the
// sets as they are, every provider available: at the capture the floor of the 30 minutes of a Cluster keeps every
// activity of its Cluster in the tone of progress, a Cluster whose control plane is initialized provisioning through
// the oldest of its parts that provision; past the thresholds that Provisioning has ended on the sets whose parts no
// longer provision, and every activity in progress is in the tone of a warning. `healthy` and `kamaji-healthy`, whose
// activity is Unknown (SPEC-0028, P9), have none, nor has any set whose Cluster is Idle or Unknown alone.
export interface ChangeExpectation {
  readonly capture: readonly string[];
  readonly past: readonly string[];
}

const NONE: ChangeExpectation = { capture: [], past: [] };

export const EXPECTED_CHANGES: Readonly<Record<string, ChangeExpectation>> = {
  deleting: {
    capture: [
      "freelens-capi-deleting/freelens-capi-deleting | Deleting Progressing | since -13s | terminated | N/A From its condition Deleting",
    ],
    past: [
      "freelens-capi-deleting/freelens-capi-deleting | Deleting Progressing | since -13s | warning | N/A From its condition Deleting",
    ],
  },
  healthy: NONE,
  "kamaji-deleting": {
    capture: [
      "freelens-capi-kamaji-deleting/freelens-capi-kamaji-deleting | Deleting Progressing | since -12s | terminated | N/A From its condition Deleting",
    ],
    past: [
      "freelens-capi-kamaji-deleting/freelens-capi-kamaji-deleting | Deleting Progressing | since -12s | warning | N/A From its condition Deleting",
    ],
  },
  "kamaji-healthy": NONE,
  "kamaji-not-ready": {
    capture: [
      "freelens-capi-kamaji-not-ready/freelens-capi-kamaji-not-ready | Provisioning Progressing | since -372s | progress | MachineDeployment freelens-capi-kamaji-not-ready-md-0",
    ],
    past: [],
  },
  "kamaji-paused": {
    capture: [
      "freelens-capi-kamaji-paused/freelens-capi-kamaji-paused | Paused Progressing | since -2s | terminated | N/A From its condition Paused",
    ],
    past: [
      "freelens-capi-kamaji-paused/freelens-capi-kamaji-paused | Paused Progressing | since -2s | terminated | N/A From its condition Paused",
    ],
  },
  "kamaji-provisioning": {
    capture: [
      "freelens-capi-kamaji-provisioning/freelens-capi-kamaji-provisioning | Provisioning Progressing | since -11s | progress | N/A From its condition ControlPlaneInitialized",
    ],
    past: [
      "freelens-capi-kamaji-provisioning/freelens-capi-kamaji-provisioning | Provisioning Progressing | since -11s | warning | N/A From its condition ControlPlaneInitialized",
    ],
  },
  "kamaji-scaling": NONE,
  "kamaji-sleeping": {
    capture: [
      "freelens-capi-kamaji-sleeping/freelens-capi-kamaji-sleeping | Provisioning Progressing | since -372s | progress | MachineDeployment freelens-capi-kamaji-sleeping-md-0",
    ],
    past: [],
  },
  "kamaji-upgrading": NONE,
  "kamaji-version-refused": NONE,
  "machine-pool-without-machines": {
    capture: [
      "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines | Provisioning Progressing | since -77s | progress | KubeadmControlPlane freelens-capi-pool-without-machines-xcx9m",
    ],
    past: [],
  },
  "machine-pools": {
    capture: [
      "freelens-capi-machine-pools/freelens-capi-machine-pools | Provisioning Progressing | since -77s | progress | KubeadmControlPlane freelens-capi-machine-pools-xcx9m",
    ],
    past: [],
  },
  "machine-without-node": NONE,
  "no-status": NONE,
  paused: {
    capture: [
      "freelens-capi-paused/freelens-capi-paused | Paused Progressing | since -15s | terminated | N/A From its condition Paused",
    ],
    past: [
      "freelens-capi-paused/freelens-capi-paused | Paused Progressing | since -15s | terminated | N/A From its condition Paused",
    ],
  },
  provisioning: {
    capture: [
      "freelens-capi-provisioning/freelens-capi-provisioning | Provisioning Progressing | since -26s | progress | N/A From its condition ControlPlaneInitialized",
    ],
    past: [
      "freelens-capi-provisioning/freelens-capi-provisioning | Provisioning Progressing | since -26s | warning | N/A From its condition ControlPlaneInitialized",
    ],
  },
  remediation: {
    capture: [
      "freelens-capi-remediation/freelens-capi-remediation | Provisioning Progressing | since -73s | progress | MachineDeployment freelens-capi-remediation-md-0-qrjs5",
      "freelens-capi-remediation/freelens-capi-remediation | Remediating Progressing | since -5s | progress | N/A From its condition Remediating",
    ],
    past: [
      "freelens-capi-remediation/freelens-capi-remediation | Remediating Progressing | since -5s | warning | N/A From its condition Remediating",
    ],
  },
  "rolling-out": {
    capture: [
      "freelens-capi-rolling-out/freelens-capi-rolling-out | Provisioning Progressing | since -20s | progress | MachineDeployment freelens-capi-rolling-out-md-0-t96dp",
      "freelens-capi-rolling-out/freelens-capi-rolling-out | Rolling out Progressing | since -20s | progress | N/A From its condition RollingOut",
      "freelens-capi-rolling-out/freelens-capi-rolling-out | Scaling down Progressing | since -17s | progress | N/A From its condition ScalingDown",
    ],
    past: [
      "freelens-capi-rolling-out/freelens-capi-rolling-out | Rolling out Progressing | since -20s | warning | N/A From its condition RollingOut",
      "freelens-capi-rolling-out/freelens-capi-rolling-out | Scaling down Progressing | since -17s | warning | N/A From its condition ScalingDown",
    ],
  },
  "scaling-down": {
    capture: [
      "freelens-capi-scaling-down/freelens-capi-scaling-down | Scaling down Progressing | since -7s | progress | N/A From its condition ScalingDown",
    ],
    past: [
      "freelens-capi-scaling-down/freelens-capi-scaling-down | Scaling down Progressing | since -7s | warning | N/A From its condition ScalingDown",
    ],
  },
  "scaling-up": {
    capture: [
      "freelens-capi-scaling-up/freelens-capi-scaling-up | Provisioning Progressing | since -24s | progress | KubeadmControlPlane freelens-capi-scaling-up-dzqt7",
      "freelens-capi-scaling-up/freelens-capi-scaling-up | Scaling up Progressing | since -23s | progress | N/A From its condition ScalingUp",
    ],
    past: [
      "freelens-capi-scaling-up/freelens-capi-scaling-up | Provisioning Progressing | since -24s | warning | KubeadmControlPlane freelens-capi-scaling-up-dzqt7",
      "freelens-capi-scaling-up/freelens-capi-scaling-up | Scaling up Progressing | since -23s | warning | N/A From its condition ScalingUp",
    ],
  },
  "scaling-up-held": {
    capture: [
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Upgrading Progressing | since -21s | progress | N/A From its condition TopologyReconciled",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Provisioning Progressing | since -20s | progress | KubeadmControlPlane freelens-capi-scaling-up-held-jr7rd",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Scaling up Progressing | since -20s | progress | N/A From its condition ScalingUp",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Rolling out Progressing | since -19s | progress | N/A From its condition RollingOut",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Scaling down Progressing | since -18s | progress | N/A From its condition ScalingDown",
    ],
    past: [
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Upgrading Progressing | since -21s | warning | N/A From its condition TopologyReconciled",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Provisioning Progressing | since -20s | warning | KubeadmControlPlane freelens-capi-scaling-up-held-jr7rd",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Scaling up Progressing | since -20s | warning | N/A From its condition ScalingUp",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Rolling out Progressing | since -19s | warning | N/A From its condition RollingOut",
      "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held | Scaling down Progressing | since -18s | warning | N/A From its condition ScalingDown",
    ],
  },
  upgrading: {
    capture: [
      "freelens-capi-upgrading/freelens-capi-upgrading | Upgrading Progressing | since -20s | progress | N/A From its condition TopologyReconciled",
      "freelens-capi-upgrading/freelens-capi-upgrading | Provisioning Progressing | since -19s | progress | KubeadmControlPlane freelens-capi-upgrading-52g8b",
      "freelens-capi-upgrading/freelens-capi-upgrading | Rolling out Progressing | since -18s | progress | N/A From its condition RollingOut",
      "freelens-capi-upgrading/freelens-capi-upgrading | Scaling down Progressing | since -17s | progress | N/A From its condition ScalingDown",
    ],
    past: [
      "freelens-capi-upgrading/freelens-capi-upgrading | Upgrading Progressing | since -20s | warning | N/A From its condition TopologyReconciled",
      "freelens-capi-upgrading/freelens-capi-upgrading | Provisioning Progressing | since -19s | warning | KubeadmControlPlane freelens-capi-upgrading-52g8b",
      "freelens-capi-upgrading/freelens-capi-upgrading | Rolling out Progressing | since -18s | warning | N/A From its condition RollingOut",
      "freelens-capi-upgrading/freelens-capi-upgrading | Scaling down Progressing | since -17s | warning | N/A From its condition ScalingDown",
    ],
  },
  "without-topology": NONE,
};

// The groups of "Why" (SPEC-0006, P8).
//
// For each state written so far, the groups of "Why" at the capture, worst first, each
// `<kind> | <group of P4> | <what its health rests on> | <objects> | <Clusters>`, every provider available. `healthy`
// has none, every object Healthy; `deleting` none, its Cluster deleting within its 15 minutes, which has no health and
// needs no look (SPEC-0003, P31); `paused` none, its objects paused by their Cluster, which is no reason (P5). On
// `kamaji-version-refused` the KamajiControlPlane is Degraded from `TenantControlPlaneCreated` `False` `Pending` with
// `Available` `True`, its Upgrading refused for good, in the tone of a warning (SPEC-0028, P1). On
// `machine-without-node` the Machine that no Node reaches reads Unknown from its `Ready` `Unknown`, and its MachineSet
// counts no Machine available of its replicas.
//
// The other states, from the rows of SPEC-0003, "The fixtures of SPEC-0002 give these results", at the capture, where
// the 30 minutes of each Cluster keep every activity in the tone of progress (SPEC-0003, P2), and from the summaries
// and the reasons that the sets write; an object that the table of SPEC-0003 does not name, such as a MachineSet or a
// KubeadmControlPlane beside the parts that it lists, by the rule of its kind: a health Degraded rests on the first
// issue that the model gives it, a MachineSet and a MachinePool on their replicas, and a result that has no status
// on its summary, not written (P8). `without-topology` has none, every summary `True`. On `kamaji-deleting` the
// KamajiControlPlane is deleting within its 15 minutes, with no health, and keeps the mark Older generation, which P5
// counts as a reason to look whatever the health, so that it is in the group with no health, resting on that mark.
export const EXPECTED_REASONS: Readonly<Record<string, readonly string[]>> = {
  deleting: [],
  healthy: [],
  "kamaji-deleting": ["KamajiControlPlane | With no health | Older generation | 1 | 1"],
  "kamaji-healthy": [],
  "kamaji-not-ready": [
    "KamajiControlPlane | Unhealthy | Available False NotAvailable | 1 | 1",
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
    "Machine | Unknown | Ready Unknown ReadyUnknown | 1 | 1",
  ],
  "kamaji-paused": [],
  "kamaji-provisioning": [
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "KamajiControlPlane | Unknown | Available not written | 1 | 1",
  ],
  "kamaji-scaling": [
    "Cluster | Unhealthy | Available False NotAvailable | 1 | 1",
    "KamajiControlPlane | Unhealthy | Available False NotAvailable | 1 | 1",
  ],
  "kamaji-sleeping": [
    "KamajiControlPlane | Unhealthy | Available False NotAvailable | 1 | 1",
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
    "Machine | Unknown | Ready Unknown ReadyUnknown | 1 | 1",
  ],
  "kamaji-upgrading": [],
  "kamaji-version-refused": [
    "KamajiControlPlane | Degraded, past its threshold | TenantControlPlaneCreated False Pending | 1 | 1",
  ],
  "machine-pool-without-machines": [
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
    "MachinePool | Unknown | This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes. | 1 | 1",
  ],
  "machine-pools": [
    "Machine | Unhealthy, in progress | Ready False NotReady | 2 | 1",
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "MachinePool | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  "machine-without-node": [
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
    "Machine | Unknown | Ready Unknown ReadyUnknown | 1 | 1",
  ],
  "no-status": [
    "Cluster | Unknown | Available not written | 1 | 1",
    "ClusterClass | Unknown | VariablesReady not written | 1 | 1",
    "DevCluster | Unknown | Ready not written | 1 | 1",
    "KubeadmControlPlane | Unknown | Available not written | 1 | 1",
    "Machine | Unknown | Ready not written | 1 | 1",
    "MachineDeployment | Unknown | Available not written | 1 | 1",
    "MachineHealthCheck | Unknown | Targets healthy of those expected | 1 | 1",
    "MachinePool | Unknown | Machines available of the replicas | 1 | 1",
    "MachineSet | Unknown | Machines available of the replicas | 1 | 1",
  ],
  paused: [],
  provisioning: [
    "Machine | Unhealthy, in progress | Ready False NotReady | 2 | 1",
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "KubeadmControlPlane | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  remediation: [
    "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False HasRemediateAnnotation | 1 | 1",
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  "rolling-out": [
    "Cluster | Degraded, in progress | WorkerMachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
    "MachineDeployment | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  "scaling-down": [
    "Cluster | Degraded, in progress | WorkerMachinesReady False NotReady | 1 | 1",
    "MachineDeployment | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "MachineSet | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
  ],
  "scaling-up": [
    "Machine | Unhealthy, in progress | Ready False NotReady | 2 | 1",
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | EtcdClusterHealthy False NotHealthy | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  "scaling-up-held": [
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  upgrading: [
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
  ],
  "without-topology": [],
};

// The groups of the numbers and what needs a look (SPEC-0006, P4, P5).
//
// The panel of the Clusters of a state, each group with its count, as `<words> <count>`: a Cluster that is deleting
// within its 15 minutes has no health (SPEC-0003, "The rule every kind follows"), and that of `healthy` is Healthy with
// no mark (SPEC-0003, "The fixtures of SPEC-0002 give these results").
export const EXPECTED_CLUSTER_PANELS: Readonly<Record<string, readonly string[]>> = {
  deleting: ["With no health 1"],
  healthy: ["Healthy 1"],
  // Healthy, with no mark: the MachineSet that has no Node is none of its parts (SPEC-0003, `machine-without-node`).
  "machine-without-node": ["Healthy 1"],
  // Healthy, with the mark Paused, a mark of freshness, so in the group of the stale Healthy (SPEC-0003, `paused`).
  paused: ["Healthy, stale 1"],
};

// The six panels of a state, each group with its count as `<words> <count>`, a panel with no object empty, from the
// results of SPEC-0003, "The fixtures of SPEC-0002 give these results": on `healthy` every summary `True` and every
// Machine `Ready`, its control plane Machine among the three Machines, and its ClusterClass Healthy, its `Paused`
// `False` as on `paused`, where the same conditions give Healthy; it has no MachinePool.
//
// The other states, as their rows give them: on `deleting` the Cluster and its MachineDeployment deleting within their
// 15 minutes, with no health, and the worker Machine with them, while the control plane and its Machine stay Healthy;
// on `paused` every object paused by its Cluster, Healthy with the mark Paused, but the ClusterClass, which follows its
// own annotation alone and is Healthy; on `kamaji-paused` the same, with no ClusterClass named (SPEC-0028, P1); on
// `machine-without-node` the Machine that no Node reaches Unknown and the others Healthy; on `without-topology` every
// summary `True`, with no class named; on `no-status` every object with no status Unknown, the ClusterClass named by no
// Cluster and so counted nowhere.
//
// The states of a rollout, a scale, an upgrade, a remediation and the MachinePools, at the capture, where the 30
// minutes of each Cluster keep its activities, and those of its parts, in the tone of progress: each object that a row
// of SPEC-0003 names with the health of that row, an Unhealthy or Degraded one in progress; a Machine that is not
// available and younger than its threshold, or deleting, as its row gives it; and each object that no row names, a
// control plane that a Machine with no Node or not available makes Degraded through `MachinesReady` in progress, the
// other Machines Ready and Healthy, and the ClusterClass Healthy as on `healthy`, by the rule of its kind.
//
// The Kamaji sets, which name no ClusterClass, as SPEC-0028, P1 gives them: on `kamaji-healthy` and
// `kamaji-upgrading` every object Healthy, the control plane Healthy while it upgrades; on `kamaji-version-refused` the
// control plane Degraded past its threshold, its Upgrading refused for good, with the mark Older generation; on
// `kamaji-scaling` the control plane Unhealthy, `NotAvailable`, and its Cluster with it, in the tone of their health,
// since the activity of such a control plane is Unknown (SPEC-0028, P9), the worker Healthy; on `kamaji-sleeping` and
// `kamaji-not-ready` the control plane Unhealthy, and the objects of the worker, with the mark of SPEC-0003, P25, the
// Machine Unknown from the Node that no longer reports, its MachineDeployment Unhealthy and the Cluster provisioning
// through it; on `kamaji-provisioning` the control plane Unknown with no `Available`, the Cluster Unhealthy and
// provisioning, no worker; on `kamaji-deleting` the Cluster and its control plane deleting, with no health, the control
// plane with the mark Older generation, its workers gone.
export const EXPECTED_PANELS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  deleting: {
    Cluster: ["With no health 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["With no health 1"],
    MachinePool: [],
    Machine: ["Healthy 1", "With no health 1"],
    ClusterClass: ["Healthy 1"],
  },
  "kamaji-paused": {
    Cluster: ["Healthy, stale 1"],
    ControlPlane: ["Healthy, stale 1"],
    MachineDeployment: ["Healthy, stale 1"],
    MachinePool: [],
    Machine: ["Healthy, stale 1"],
    ClusterClass: [],
  },
  "machine-without-node": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 2", "Unknown 1"],
    ClusterClass: ["Healthy 1"],
  },
  "no-status": {
    Cluster: ["Unknown 1"],
    ControlPlane: ["Unknown 1"],
    MachineDeployment: ["Unknown 1"],
    MachinePool: ["Unknown 1"],
    Machine: ["Unknown 1"],
    ClusterClass: [],
  },
  paused: {
    Cluster: ["Healthy, stale 1"],
    ControlPlane: ["Healthy, stale 1"],
    MachineDeployment: ["Healthy, stale 1"],
    MachinePool: [],
    Machine: ["Healthy, stale 2"],
    ClusterClass: ["Healthy 1"],
  },
  "without-topology": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 3"],
    ClusterClass: [],
  },
  healthy: {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 3"],
    ClusterClass: ["Healthy 1"],
  },
  "kamaji-deleting": {
    Cluster: ["With no health 1"],
    ControlPlane: ["With no health (1 stale) 1"],
    MachineDeployment: [],
    MachinePool: [],
    Machine: [],
    ClusterClass: [],
  },
  "kamaji-healthy": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 1"],
    ClusterClass: [],
  },
  "kamaji-not-ready": {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Unhealthy (1 stale) 1"],
    MachineDeployment: ["Unhealthy, in progress (1 stale) 1"],
    MachinePool: [],
    Machine: ["Unknown (1 stale) 1"],
    ClusterClass: [],
  },
  "kamaji-provisioning": {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Unknown 1"],
    MachineDeployment: [],
    MachinePool: [],
    Machine: [],
    ClusterClass: [],
  },
  "kamaji-scaling": {
    Cluster: ["Unhealthy 1"],
    ControlPlane: ["Unhealthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 1"],
    ClusterClass: [],
  },
  "kamaji-sleeping": {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Unhealthy (1 stale) 1"],
    MachineDeployment: ["Unhealthy, in progress (1 stale) 1"],
    MachinePool: [],
    Machine: ["Unknown (1 stale) 1"],
    ClusterClass: [],
  },
  "kamaji-upgrading": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 1"],
    ClusterClass: [],
  },
  "kamaji-version-refused": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Degraded, past its threshold (1 stale) 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 1"],
    ClusterClass: [],
  },
  "machine-pool-without-machines": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: [],
    MachinePool: ["Unknown 1"],
    Machine: ["Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
  "machine-pools": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: [],
    MachinePool: ["Unhealthy, in progress 1"],
    Machine: ["Unhealthy, in progress 2"],
    ClusterClass: ["Healthy 1"],
  },
  // The Cluster within its 30 minutes, its control plane and its worker not available: both Machines Unhealthy in
  // progress, the control plane Machine with the mark Older generation, its `status.observedGeneration` 1 behind its
  // generation 2 (SPEC-0003, "Freshness").
  provisioning: {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Unhealthy, in progress 1"],
    MachineDeployment: ["Unhealthy, in progress 1"],
    MachinePool: [],
    Machine: ["Unhealthy, in progress (1 stale) 2"],
    ClusterClass: ["Healthy 1"],
  },
  remediation: {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Unhealthy, in progress 1"],
    MachinePool: [],
    Machine: ["Healthy 1", "With no health 1", "Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
  "rolling-out": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Degraded, in progress 1"],
    MachinePool: [],
    Machine: ["Healthy 3", "Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
  "scaling-down": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Degraded, in progress 1"],
    MachinePool: [],
    Machine: ["Healthy 2", "With no health 1"],
    ClusterClass: ["Healthy 1"],
  },
  "scaling-up": {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: ["Unhealthy, in progress 1"],
    MachinePool: [],
    Machine: ["Healthy 2", "Unhealthy, in progress 2"],
    ClusterClass: ["Healthy 1"],
  },
  "scaling-up-held": {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: ["Unhealthy, in progress 1"],
    MachinePool: [],
    Machine: ["Healthy 2", "Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
  upgrading: {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 2", "Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
};

// The Clusters that need a look on a state, by `<namespace>/<name>`, by the rule of P5 from the results of SPEC-0003
// and SPEC-0028: the pause of a Cluster alone and a deletion within its 15 minutes are no reason, a Degraded control
// plane past its threshold is one (SPEC-0028, P1, `kamaji-version-refused`), and so is a Machine with no Node, Unknown,
// and its MachineSet, Unhealthy (SPEC-0003, `machine-without-node`).
//
// Every other state: a Cluster Unhealthy or Degraded, as every row of SPEC-0003 with a summary `False` gives it, or
// Unknown with no status, needs a look; so does that of `kamaji-deleting`, whose KamajiControlPlane, deleting within
// its 15 minutes, keeps the mark Older generation, which P5 counts whatever the health; those whose objects are all
// Healthy, or Healthy with the mark Paused alone, need none (SPEC-0028, P1, P9).
export const EXPECTED_LOOKS: Readonly<Record<string, readonly string[]>> = {
  deleting: [],
  healthy: [],
  "kamaji-deleting": ["freelens-capi-kamaji-deleting/freelens-capi-kamaji-deleting"],
  "kamaji-healthy": [],
  "kamaji-not-ready": ["freelens-capi-kamaji-not-ready/freelens-capi-kamaji-not-ready"],
  "kamaji-paused": [],
  "kamaji-provisioning": ["freelens-capi-kamaji-provisioning/freelens-capi-kamaji-provisioning"],
  "kamaji-scaling": ["freelens-capi-kamaji-scaling/freelens-capi-kamaji-scaling"],
  "kamaji-sleeping": ["freelens-capi-kamaji-sleeping/freelens-capi-kamaji-sleeping"],
  "kamaji-upgrading": [],
  "kamaji-version-refused": ["freelens-capi-kamaji-version-refused/freelens-capi-kamaji-version-refused"],
  "machine-pool-without-machines": ["freelens-capi-pool-without-machines/freelens-capi-pool-without-machines"],
  "machine-pools": ["freelens-capi-machine-pools/freelens-capi-machine-pools"],
  "machine-without-node": ["freelens-capi-without-node/freelens-capi-without-node"],
  "no-status": ["freelens-capi-no-status/freelens-capi-no-status"],
  paused: [],
  provisioning: ["freelens-capi-provisioning/freelens-capi-provisioning"],
  remediation: ["freelens-capi-remediation/freelens-capi-remediation"],
  "rolling-out": ["freelens-capi-rolling-out/freelens-capi-rolling-out"],
  "scaling-down": ["freelens-capi-scaling-down/freelens-capi-scaling-down"],
  "scaling-up": ["freelens-capi-scaling-up/freelens-capi-scaling-up"],
  "scaling-up-held": ["freelens-capi-scaling-up-held/freelens-capi-scaling-up-held"],
  upgrading: ["freelens-capi-upgrading/freelens-capi-upgrading"],
  "without-topology": [],
};

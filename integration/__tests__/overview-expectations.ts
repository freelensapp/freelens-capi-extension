// What the overview of a management cluster shows of the states of the fixtures of SPEC-0002 and of the nine sets of
// SPEC-0028 (SPEC-0006, "Tests", "Unit"), written by hand from the results that SPEC-0003 and SPEC-0028 give the objects
// of the sets, and never computed by the code that it tests, so that a defect of that code cannot write its own
// expectation. The unit tests of the functions of the overview read them, and the sessions of the overview in Freelens
// will read them with the page, as `tree-expectations.ts` serves both.

import { byCodeUnits } from "../../e2e/scripts/fixtures.mts";

// The rows of "What is changing" (SPEC-0006, P9).
//
// For each state, the rows of its Cluster at the capture and 30 minutes and one second after it, past every threshold,
// in the order of P9, each `<namespace>/<name> | <activity> <state> | since <offset> | <tone> | <through>`: the offset
// of the start of the activity from the capture in seconds, or `no start`; the tone of the activity at that time; and
// the part that makes it hold, its kind and its name, or `N/A` with where the model reads it on the Cluster. The
// results are those of SPEC-0003, "The fixtures of SPEC-0002 give these results", and of SPEC-0028, P1 and P9, for the
// sets as they are, every provider available: at the capture the floor of the 30 minutes of a Cluster keeps every
// activity of its Cluster that is Progressing in the tone of progress, Deleting and Paused apart, which have a tone of
// their own, a Cluster whose control plane is initialized provisioning through the oldest of its parts that provision;
// past the thresholds that Provisioning has ended on the sets whose parts no longer provision, and every activity in
// progress is in the tone of a warning, as the activities that are Blocked, the Remediating of `control-plane-single`
// and the Upgrading of `topology-hook-blocked` and of `topology-deferred`, are at both times (SPEC-0003, P31).
// `healthy` and `kamaji-healthy`, whose activity is Unknown (SPEC-0028, P9), have none, nor has any set whose Cluster is
// Idle or Unknown alone.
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
      "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines | Provisioning Progressing | since -115s | progress | KubeadmControlPlane freelens-capi-pool-without-machines-ft5nz",
    ],
    past: [],
  },
  // The set of SPEC-0010, P12: the Cluster provisions through its control plane, the oldest of its parts that do, and
  // upgrades, since a pool of its topology has a Node at an older version. Past the thresholds it still provisions,
  // through the pool that has no Node, whose Provisioning has no start.
  "machine-pool-states": {
    capture: [
      "freelens-capi-pool-states/freelens-capi-pool-states | Provisioning Progressing | since -115s | progress | KubeadmControlPlane freelens-capi-pool-states-ft5nz",
      "freelens-capi-pool-states/freelens-capi-pool-states | Upgrading Progressing | since -5s | progress | N/A From its condition TopologyReconciled",
    ],
    past: [
      "freelens-capi-pool-states/freelens-capi-pool-states | Upgrading Progressing | since -5s | warning | N/A From its condition TopologyReconciled",
      "freelens-capi-pool-states/freelens-capi-pool-states | Provisioning Progressing | no start | warning | MachinePool freelens-capi-pool-states-provisioning",
    ],
  },
  "machine-pools": {
    capture: [
      "freelens-capi-machine-pools/freelens-capi-machine-pools | Provisioning Progressing | since -115s | progress | KubeadmControlPlane freelens-capi-machine-pools-ft5nz",
    ],
    past: [],
  },
  // The set of SPEC-0008, P9: the Cluster scales its control plane up from the first status of its control plane,
  // rolls out, through its control plane and its MachineDeployment, and scales its workers down, each from its own
  // condition, and provisions through its MachineDeployment while the Machine whose Node is gone, not available, is
  // within its threshold, which the first 30 minutes of its Cluster hold; past the thresholds that Provisioning has
  // ended, the Machine Unhealthy and no longer provisioning.
  "machine-states": {
    capture: [
      "freelens-capi-machine-states/freelens-capi-machine-states | Scaling up Progressing | since -688s | progress | N/A From its condition ScalingUp",
      "freelens-capi-machine-states/freelens-capi-machine-states | Provisioning Progressing | since -686s | progress | MachineDeployment freelens-capi-machine-states-md-0-h6t4w",
      "freelens-capi-machine-states/freelens-capi-machine-states | Rolling out Progressing | since -79s | progress | N/A From its condition RollingOut",
      "freelens-capi-machine-states/freelens-capi-machine-states | Scaling down Progressing | since -11s | progress | N/A From its condition ScalingDown",
    ],
    past: [
      "freelens-capi-machine-states/freelens-capi-machine-states | Scaling up Progressing | since -688s | warning | N/A From its condition ScalingUp",
      "freelens-capi-machine-states/freelens-capi-machine-states | Rolling out Progressing | since -79s | warning | N/A From its condition RollingOut",
      "freelens-capi-machine-states/freelens-capi-machine-states | Scaling down Progressing | since -11s | warning | N/A From its condition ScalingDown",
    ],
  },
  // The set of SPEC-0011, P16, `control-plane-single`: its Cluster remediates through its control plane, Blocked, since
  // the control plane cannot remediate its one Machine, in the tone of a warning at any time (SPEC-0003, P31), and
  // provisions through its control plane while that Machine, not available, is within the first 30 minutes of its
  // Cluster; past them, Remediating alone.
  "control-plane-single": {
    capture: [
      "freelens-capi-control-plane-single/freelens-capi-control-plane-single | Remediating Blocked | since -30s | warning | N/A From its condition Remediating",
      "freelens-capi-control-plane-single/freelens-capi-control-plane-single | Provisioning Progressing | since -687s | progress | KubeadmControlPlane freelens-capi-control-plane-single-k4n7w",
    ],
    past: [
      "freelens-capi-control-plane-single/freelens-capi-control-plane-single | Remediating Blocked | since -30s | warning | N/A From its condition Remediating",
    ],
  },
  // `control-plane-external-etcd`: Healthy and Idle, as `healthy`.
  "control-plane-external-etcd": NONE,
  // `control-plane-remediating`: its Cluster provisions through its control plane while the replacement, not available,
  // is within the first 30 minutes of its Cluster, rolls out through it since the rollout after, and remediates through
  // it while the control plane defers the remediation within its retry period, each Progressing, in the tone of progress
  // within the threshold of each and of a warning past it.
  "control-plane-remediating": {
    capture: [
      "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating | Rolling out Progressing | since -598s | progress | N/A From its condition RollingOut",
      "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating | Provisioning Progressing | since -539s | progress | KubeadmControlPlane freelens-capi-control-plane-remediating-r8m2q",
      "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating | Remediating Progressing | since -203s | progress | N/A From its condition Remediating",
    ],
    past: [
      "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating | Rolling out Progressing | since -598s | warning | N/A From its condition RollingOut",
      "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating | Remediating Progressing | since -203s | warning | N/A From its condition Remediating",
    ],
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
  // The set of SPEC-0014: its Cluster provisions through its MachineDeployment, whose Machine has no bootstrap data,
  // past the thresholds too, since a Machine with no Node is still provisioning. The MachinePool, which provisions with
  // no start, and the Machine alone, older by twelve seconds, are no part that the activity of a Cluster names.
  "bootstrap-content": {
    capture: [
      "freelens-capi-bootstrap-content/freelens-capi-bootstrap-content | Provisioning Progressing | since -58s | progress | MachineDeployment freelens-capi-bootstrap-content-md-0",
    ],
    past: [
      "freelens-capi-bootstrap-content/freelens-capi-bootstrap-content | Provisioning Progressing | since -58s | warning | MachineDeployment freelens-capi-bootstrap-content-md-0",
    ],
  },
  // The set of SPEC-0009, P14: its Cluster Idle, its rollouts moving no Machine.
  "rollout-states": NONE,
  // The sets of SPEC-0012, P15. `topology-states`: one step of its upgrade under way, in its first MachineDeployment and
  // its MachinePool, so its Upgrading is Progressing, its second MachineDeployment deferred, and it provisions through
  // the new Machine of the first, past the thresholds too, since a Machine with no Node is still provisioning.
  "topology-states": {
    capture: [
      "freelens-capi-topology-states/freelens-capi-topology-states | Upgrading Progressing | since -118s | progress | N/A From its condition TopologyReconciled",
      "freelens-capi-topology-states/freelens-capi-topology-states | Provisioning Progressing | since -43s | progress | MachineDeployment freelens-capi-topology-states-md-0-rz8kw",
      "freelens-capi-topology-states/freelens-capi-topology-states | Rolling out Progressing | since -43s | progress | N/A From its condition RollingOut",
      "freelens-capi-topology-states/freelens-capi-topology-states | Scaling down Progressing | since -41s | progress | N/A From its condition ScalingDown",
    ],
    past: [
      "freelens-capi-topology-states/freelens-capi-topology-states | Upgrading Progressing | since -118s | warning | N/A From its condition TopologyReconciled",
      "freelens-capi-topology-states/freelens-capi-topology-states | Provisioning Progressing | since -43s | warning | MachineDeployment freelens-capi-topology-states-md-0-rz8kw",
      "freelens-capi-topology-states/freelens-capi-topology-states | Rolling out Progressing | since -43s | warning | N/A From its condition RollingOut",
      "freelens-capi-topology-states/freelens-capi-topology-states | Scaling down Progressing | since -41s | warning | N/A From its condition ScalingDown",
    ],
  },
  "topology-shared-class": NONE,
  // The set of SPEC-0015, P15: a claim that waits is no part of its Cluster, which stays Idle.
  "ip-addresses": NONE,
  // `topology-failed`: a topology that cannot be reconciled changes nothing.
  "topology-failed": NONE,
  // The two upgrades that wait for a user, Blocked from their start: one before anything moves, for its hook, and one
  // once every other part is at the new version, for the MachineDeployments that an annotation defers.
  "topology-hook-blocked": {
    capture: [
      "freelens-capi-topology-hook-blocked/freelens-capi-topology-hook-blocked | Upgrading Blocked | since -210s | warning | N/A From its condition TopologyReconciled",
    ],
    past: [
      "freelens-capi-topology-hook-blocked/freelens-capi-topology-hook-blocked | Upgrading Blocked | since -210s | warning | N/A From its condition TopologyReconciled",
    ],
  },
  "topology-deferred": {
    capture: [
      "freelens-capi-topology-deferred/freelens-capi-topology-deferred | Upgrading Blocked | since -480s | warning | N/A From its condition TopologyReconciled",
    ],
    past: [
      "freelens-capi-topology-deferred/freelens-capi-topology-deferred | Upgrading Blocked | since -480s | warning | N/A From its condition TopologyReconciled",
    ],
  },
  // `topology-pending`: as `upgrading`, since its five MachineDeployments wait and change nothing.
  "topology-pending": {
    capture: [
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Upgrading Progressing | since -20s | progress | N/A From its condition TopologyReconciled",
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Provisioning Progressing | since -19s | progress | KubeadmControlPlane freelens-capi-topology-pending-w9tbc",
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Rolling out Progressing | since -18s | progress | N/A From its condition RollingOut",
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Scaling down Progressing | since -17s | progress | N/A From its condition ScalingDown",
    ],
    past: [
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Upgrading Progressing | since -20s | warning | N/A From its condition TopologyReconciled",
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Provisioning Progressing | since -19s | warning | KubeadmControlPlane freelens-capi-topology-pending-w9tbc",
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Rolling out Progressing | since -18s | warning | N/A From its condition RollingOut",
      "freelens-capi-topology-pending/freelens-capi-topology-pending | Scaling down Progressing | since -17s | warning | N/A From its condition ScalingDown",
    ],
  },
  // The set of SPEC-0013, P14: its Cluster remediates since the first of the two Machines that wait for their owner, and
  // does nothing else: its workers are in no MachineDeployment, through which it would provision.
  "health-check-states": {
    capture: [
      "freelens-capi-health-check-states/freelens-capi-health-check-states | Remediating Progressing | since -420s | progress | N/A From its condition Remediating",
    ],
    past: [
      "freelens-capi-health-check-states/freelens-capi-health-check-states | Remediating Progressing | since -420s | warning | N/A From its condition Remediating",
    ],
  },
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
// the 30 minutes of each Cluster keep every activity that is Progressing, Deleting and Paused apart, in the tone of
// progress (SPEC-0003, P2), so that the Cluster of `control-plane-single` reads in progress for its Provisioning,
// beside its Remediating, which is Blocked, and from the summaries and the reasons that the sets write; an object that
// the table of SPEC-0003 does not name, such as a MachineSet or a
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
  // The set of SPEC-0010, P12: the MachinePool that is deleting, within its 15 minutes, is no reason.
  "machine-pool-states": [
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
    "MachinePool | Unknown | This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes. | 7 | 1",
  ],
  "machine-pools": [
    "Machine | Unhealthy, in progress | Ready False NotReady | 2 | 1",
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "MachinePool | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  // The set of SPEC-0008, P9: the Cluster and its MachineDeployment rest on their `Available`, the MachineSet on its
  // replicas, one available of two, and the Machine whose Node is gone on its `Ready`, each in progress at the capture.
  // The certificates and the older kubelet are no reason: `UpToDate` is no issue of a health, and the control plane and
  // those three Machines are Healthy; neither is the draining Machine, deleting within its 15 minutes.
  "machine-states": [
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  // The set of SPEC-0011, P16, `control-plane-single`: its Cluster and its control plane rest on the readiness of their
  // one Machine, which rests on its `Ready`, the health check that marked it on that Machine, each in progress at the
  // capture but the health check, which has no activity.
  "control-plane-single": [
    "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False UnhealthyNode | 1 | 1",
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
  ],
  // `control-plane-external-etcd`: nothing to look at; the `Unknown` `EtcdClusterHealthy` of its control plane changes
  // nothing (SPEC-0003, "The rule of each kind").
  "control-plane-external-etcd": [],
  // The set of SPEC-0015, P15: every object that the overview counts is Healthy, and no claim is one of them (P5).
  "ip-addresses": [],
  // `control-plane-remediating`: its Cluster rests on the readiness of the replacement, its control plane on that and on
  // its etcd and its components, the replacement on its `Ready`, and the health check on that Machine.
  "control-plane-remediating": [
    "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False UnhealthyMachine | 1 | 1",
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | EtcdClusterHealthy False NotHealthy | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
  ],
  "machine-without-node": [
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
    "Machine | Unknown | Ready Unknown ReadyUnknown | 1 | 1",
  ],
  "no-status": [
    "Cluster | Unknown | Available not written | 1 | 1",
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
  // The set of SPEC-0014: the two Machines with no bootstrap data on their `Ready`, the owners of the first and the
  // Cluster on what they count, and the MachinePool, which has no Machine, with no health. The KubeadmConfigs whose
  // failure is behind them are no kind of this panel, and the control plane is Healthy.
  "bootstrap-content": [
    "Machine | Unhealthy, in progress | Ready False NotReady | 2 | 1",
    "Cluster | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineDeployment | Unhealthy, in progress | Available False NotAvailable | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
    "MachinePool | Unknown | This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes. | 1 | 1",
  ],
  // The set of SPEC-0009, P14: every object Healthy, the MachineDeployment whose rollouts are paused among them, since
  // Rollout paused is an activity and no mark (SPEC-0003, "The fixtures of SPEC-0002 give these results").
  "rollout-states": [],
  // The sets of SPEC-0012, P15. `topology-states`: the new Machine, with no Node, rests on its `Ready`, and with it its
  // MachineSet, its MachineDeployment and the Cluster, as on `rolling-out`; no reason are the MachinePool, Healthy while
  // it scales down, its Machine that drains within its 15 minutes, and the four classes that no Cluster names.
  "topology-states": [
    "Cluster | Degraded, in progress | WorkerMachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
    "MachineDeployment | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
  ],
  "topology-shared-class": [],
  // `topology-failed`: the Cluster, with no activity, in the tone of its health, and its ClusterClass, Healthy but for
  // the mark Older generation, which P5 counts.
  "topology-failed": [
    "Cluster | Unhealthy | Available False NotAvailable | 1 | 1",
    "ClusterClass | Healthy, stale | Older generation | 1 | 1",
  ],
  // An upgrade that is Blocked is an activity, and no reason to look (P5): every object of both sets is Healthy.
  "topology-hook-blocked": [],
  "topology-deferred": [],
  // `topology-pending`: as `upgrading`.
  "topology-pending": [
    "Cluster | Degraded, in progress | ControlPlaneMachinesReady False NotReady | 1 | 1",
    "KubeadmControlPlane | Degraded, in progress | MachinesReady False NotReady | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 1 | 1",
  ],
  // The set of SPEC-0013, P14, at the capture, where its Cluster is an hour old, so that of its Machines that are not
  // `Ready` only the two that wait for the remediation of their owner are in progress, the one that never had a Node is
  // past its threshold, and the two others have no activity. Of its nine checks four are Degraded, each by its first
  // Machine with a verdict, two Unknown, with no `RemediationAllowed`, one Healthy with the pause of its own annotation,
  // which P5 counts, and two Healthy, one of them where a remediation is not allowed. Worst first.
  "health-check-states": [
    "Machine | Unhealthy | Ready False NotReady | 2 | 1",
    "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False UnhealthyNode | 2 | 1",
    "Machine | Unhealthy, past its threshold | Ready False NotReady | 1 | 1",
    "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False NodeDeleted | 1 | 1",
    "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False NodeStartupTimeout | 1 | 1",
    "Machine | Unhealthy, in progress | Ready False NotReady | 2 | 1",
    "Cluster | Degraded, in progress | WorkerMachinesReady False NotReady | 1 | 1",
    "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
    "MachineHealthCheck | Unknown | Targets healthy of those expected | 2 | 1",
    "Machine | Unknown | Ready Unknown ReadyUnknown | 1 | 1",
    "MachineHealthCheck | Healthy, stale | Paused | 1 | 1",
  ],
};

// The groups of the numbers and what needs a look (SPEC-0006, P4, P5).
//
// The panel of the Clusters of a state, each group with its count, as `<words> <count>`: a Cluster that is deleting
// within its 15 minutes has no health (SPEC-0003, "The rule every kind follows"), and that of `healthy` is Healthy with
// no mark (SPEC-0003, "The fixtures of SPEC-0002 give these results").
export const EXPECTED_CLUSTER_PANELS: Readonly<Record<string, readonly string[]>> = {
  deleting: ["With no health 1"],
  healthy: ["Healthy 1"],
  // Unhealthy, in progress at the capture: one worker available of the two asked (SPEC-0008, P9).
  "machine-states": ["Unhealthy, in progress 1"],
  // Degraded, in progress at the capture: the one Machine of its control plane not ready (SPEC-0011, P16).
  "control-plane-single": ["Degraded, in progress 1"],
  // Unhealthy, in progress at the capture: no worker available of the one that its MachineDeployment asks (SPEC-0014).
  "bootstrap-content": ["Unhealthy, in progress 1"],
  // Healthy (SPEC-0011, P16, `control-plane-external-etcd`).
  "control-plane-external-etcd": ["Healthy 1"],
  // Degraded, in progress at the capture: the replacement of its control plane not ready (SPEC-0011, P16).
  "control-plane-remediating": ["Degraded, in progress 1"],
  // Healthy, with no mark: the MachineSet that has no Node is none of its parts (SPEC-0003, `machine-without-node`).
  "machine-without-node": ["Healthy 1"],
  // Healthy, with the mark Paused, a mark of freshness, so in the group of the stale Healthy (SPEC-0003, `paused`).
  paused: ["Healthy, stale 1"],
  // The sets of SPEC-0012, P15: Degraded, in progress at the capture, a new Machine not ready, of the workers of the one
  // and of the control plane of the other; Unhealthy in the tone of its health, with nothing in progress, for a topology
  // that fails; and Healthy for the others, the two whose upgrade is Blocked among them.
  "topology-states": ["Degraded, in progress 1"],
  "topology-pending": ["Degraded, in progress 1"],
  "topology-failed": ["Unhealthy 1"],
  "topology-shared-class": ["Healthy 1"],
  // Healthy, with no mark, whatever its claims wait for (SPEC-0015, P15).
  "ip-addresses": ["Healthy 1"],
  "topology-hook-blocked": ["Healthy 1"],
  "topology-deferred": ["Healthy 1"],
  // Degraded, in progress: its workers not ready, two of them under remediation (SPEC-0013, P14).
  "health-check-states": ["Degraded, in progress 1"],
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
  // The set of SPEC-0014: the Machine of the control plane Healthy, the two workers with no bootstrap data Unhealthy,
  // in progress, the MachinePool with no Machine Unknown, and its ClusterClass, which no Cluster names, counted
  // nowhere.
  "bootstrap-content": {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Unhealthy, in progress 1"],
    MachinePool: ["Unknown 1"],
    Machine: ["Healthy 1", "Unhealthy, in progress 2"],
    ClusterClass: [],
  },
  // The set of SPEC-0009, P14, as `without-topology` with its three MachineDeployments: every object Healthy with no
  // mark, the paused rollouts of one of them an activity and no mark of freshness, and its six Machines, the one of the
  // control plane and the five workers, Ready.
  "rollout-states": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 3"],
    MachinePool: [],
    Machine: ["Healthy 6"],
    ClusterClass: [],
  },
  // The sets of SPEC-0012, P15. `topology-states`: the MachineDeployment that rolls out Degraded and the deferred one
  // Healthy; the MachinePool Healthy while it scales down; of the six Machines the new one of the rollout Unhealthy, in
  // progress, and the one that drains with no health; and of the five classes of its namespace the one that its Cluster
  // names.
  "topology-states": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1", "Degraded, in progress 1"],
    MachinePool: ["Healthy 1"],
    Machine: ["Healthy 4", "With no health 1", "Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
  // Its class is the one that the Cluster of `topology-states` names, in the namespace of that set, which counts it: a
  // class counts once however many Clusters name it (P4).
  "topology-shared-class": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 2"],
    ClusterClass: [],
  },
  // A topology that fails for its class: the Cluster Unhealthy, its class Healthy with the mark Older generation, and
  // every part Healthy as it was.
  "topology-failed": {
    Cluster: ["Unhealthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 2"],
    ClusterClass: ["Healthy, stale 1"],
  },
  // The two upgrades that are Blocked, an activity and no health: every object Healthy.
  "topology-hook-blocked": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 1"],
    MachinePool: [],
    Machine: ["Healthy 2"],
    ClusterClass: ["Healthy 1"],
  },
  "topology-deferred": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Healthy 3"],
    MachinePool: [],
    Machine: ["Healthy 4"],
    ClusterClass: ["Healthy 1"],
  },
  // As `upgrading`, with five MachineDeployments of one Machine each.
  "topology-pending": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: ["Healthy 5"],
    MachinePool: [],
    Machine: ["Healthy 6", "Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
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
  // The set of SPEC-0010, P12: seven MachinePools with no Machine, the paused one among them, and one deleting.
  "machine-pool-states": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: [],
    MachinePool: ["With no health 1", "Unknown (1 stale) 7"],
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
  // The set of SPEC-0011, P16, `control-plane-single`: its Cluster and its control plane Degraded, its one Machine
  // Unhealthy, each in progress at the capture, no workers, and its class Healthy.
  "control-plane-single": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: [],
    MachinePool: [],
    Machine: ["Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
  // `control-plane-external-etcd`: every part Healthy, its one Machine among them, and no workers.
  "control-plane-external-etcd": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: [],
    MachinePool: [],
    Machine: ["Healthy 1"],
    ClusterClass: ["Healthy 1"],
  },
  // The set of SPEC-0015, P15: a control plane of one Machine, every part Healthy, no workers, and its two
  // ClusterClasses, which no Cluster names, counted nowhere.
  "ip-addresses": {
    Cluster: ["Healthy 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: [],
    MachinePool: [],
    Machine: ["Healthy 1"],
    ClusterClass: [],
  },
  // `control-plane-remediating`: its Cluster and its control plane Degraded, in progress, its two older Machines Healthy
  // and the replacement Unhealthy, in progress, no workers, and its class Healthy.
  "control-plane-remediating": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Degraded, in progress 1"],
    MachineDeployment: [],
    MachinePool: [],
    Machine: ["Healthy 2", "Unhealthy, in progress 1"],
    ClusterClass: ["Healthy 1"],
  },
  // The set of SPEC-0008, P9, its five Machines by their groups: the two of the control plane and the worker with the
  // older kubelet Healthy, the draining one with no health, and the one whose Node is gone Unhealthy, in progress.
  "machine-states": {
    Cluster: ["Unhealthy, in progress 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: ["Unhealthy, in progress 1"],
    MachinePool: [],
    Machine: ["Healthy 3", "With no health 1", "Unhealthy, in progress 1"],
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
  // The set of SPEC-0013, P14, at the capture, its Cluster an hour old, with no class and no MachineDeployment: six of
  // its thirteen Machines Healthy, one deleting, one that no check judged Unknown, and five Unhealthy, two under
  // remediation, one past its threshold and two with no activity.
  "health-check-states": {
    Cluster: ["Degraded, in progress 1"],
    ControlPlane: ["Healthy 1"],
    MachineDeployment: [],
    MachinePool: [],
    Machine: [
      "Healthy 6",
      "With no health 1",
      "Unknown 1",
      "Unhealthy, in progress 2",
      "Unhealthy, past its threshold 1",
      "Unhealthy 2",
    ],
    ClusterClass: [],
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
// Healthy, or Healthy with the mark Paused alone, need none (SPEC-0028, P1, P9), the two whose Upgrading is Blocked
// among them, since an activity is no reason (P5; SPEC-0012, P15).
export const EXPECTED_LOOKS: Readonly<Record<string, readonly string[]>> = {
  "bootstrap-content": ["freelens-capi-bootstrap-content/freelens-capi-bootstrap-content"],
  deleting: [],
  "health-check-states": ["freelens-capi-health-check-states/freelens-capi-health-check-states"],
  healthy: [],
  "ip-addresses": [],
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
  "machine-pool-states": ["freelens-capi-pool-states/freelens-capi-pool-states"],
  "machine-pools": ["freelens-capi-machine-pools/freelens-capi-machine-pools"],
  "machine-states": ["freelens-capi-machine-states/freelens-capi-machine-states"],
  "control-plane-single": ["freelens-capi-control-plane-single/freelens-capi-control-plane-single"],
  "control-plane-external-etcd": [],
  "control-plane-remediating": ["freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating"],
  "machine-without-node": ["freelens-capi-without-node/freelens-capi-without-node"],
  "no-status": ["freelens-capi-no-status/freelens-capi-no-status"],
  paused: [],
  provisioning: ["freelens-capi-provisioning/freelens-capi-provisioning"],
  remediation: ["freelens-capi-remediation/freelens-capi-remediation"],
  "rolling-out": ["freelens-capi-rolling-out/freelens-capi-rolling-out"],
  "rollout-states": [],
  "scaling-down": ["freelens-capi-scaling-down/freelens-capi-scaling-down"],
  "scaling-up": ["freelens-capi-scaling-up/freelens-capi-scaling-up"],
  "scaling-up-held": ["freelens-capi-scaling-up-held/freelens-capi-scaling-up-held"],
  "topology-deferred": [],
  "topology-failed": ["freelens-capi-topology-failed/freelens-capi-topology-failed"],
  "topology-hook-blocked": [],
  "topology-pending": ["freelens-capi-topology-pending/freelens-capi-topology-pending"],
  "topology-shared-class": [],
  "topology-states": ["freelens-capi-topology-states/freelens-capi-topology-states"],
  upgrading: ["freelens-capi-upgrading/freelens-capi-upgrading"],
  "without-topology": [],
};

// What a session reads of a state after an apply, where it is not what the state gives at the capture: the API server
// writes the moment of the apply in the times of creation, so the objects of a set whose Cluster is older at the
// capture than its 30 minutes are within their thresholds again. On the set of SPEC-0013, P14, the five Machines that
// are Unhealthy all provision, within the threshold of each from the apply, and so are in progress.
export interface AfterApply {
  readonly reasons: readonly string[];
  readonly panels: Readonly<Record<string, readonly string[]>>;
}

export const AFTER_APPLY: Readonly<Record<string, AfterApply>> = {
  "health-check-states": {
    reasons: [
      "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False UnhealthyNode | 2 | 1",
      "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False NodeDeleted | 1 | 1",
      "MachineHealthCheck | Degraded | Machine with HealthCheckSucceeded False NodeStartupTimeout | 1 | 1",
      "Machine | Unhealthy, in progress | Ready False NotReady | 5 | 1",
      "Cluster | Degraded, in progress | WorkerMachinesReady False NotReady | 1 | 1",
      "MachineSet | Unhealthy, in progress | Machines available of the replicas | 1 | 1",
      "MachineHealthCheck | Unknown | Targets healthy of those expected | 2 | 1",
      "Machine | Unknown | Ready Unknown ReadyUnknown | 1 | 1",
      "MachineHealthCheck | Healthy, stale | Paused | 1 | 1",
    ],
    panels: {
      Cluster: ["Degraded, in progress 1"],
      ControlPlane: ["Healthy 1"],
      MachineDeployment: [],
      MachinePool: [],
      Machine: ["Healthy 6", "With no health 1", "Unknown 1", "Unhealthy, in progress 5"],
      ClusterClass: [],
    },
  },
};

// The groups of "Why" and the six panels of a state as a session reads them after an apply.
export function reasonsAfterApply(state: string): readonly string[] | undefined {
  return AFTER_APPLY[state]?.reasons ?? EXPECTED_REASONS[state];
}

export function panelsAfterApply(state: string): Readonly<Record<string, readonly string[]>> | undefined {
  return AFTER_APPLY[state]?.panels ?? EXPECTED_PANELS[state];
}

// What the session of the overview expects with the namespaces of several states selected at once (SPEC-0006, "In
// Freelens"), from the expectations of each state above, which it adds up: no function of the overview computes them.

// The groups of P4 in their order, each with the variable of the token of its mark, as P4 writes them; the order of the
// groups of a panel, and of the legend of its ring.
export const GROUP_ORDER: readonly (readonly [words: string, token: string])[] = [
  ["Healthy", "colorOk"],
  ["Healthy, stale", "colorVague"],
  ["With no health", "transparent"],
  ["Not found", "colorVague"],
  ["Not read", "colorVague"],
  ["Unknown", "colorVague"],
  ["Degraded, in progress", "colorInfo"],
  ["Unhealthy, in progress", "colorInfo"],
  ["Degraded", "colorWarning"],
  ["With no health, past its threshold", "colorWarning"],
  ["Degraded, past its threshold", "colorWarning"],
  ["Unhealthy, past its threshold", "colorWarning"],
  ["Unhealthy", "colorError"],
];

// A group of a panel, its words, how many of its objects are stale, and its count.
export interface PanelGroup {
  readonly words: string;
  readonly stale: number;
  readonly count: number;
}

// A group of a panel as the expectations write it, `<words>[ (<n> stale)] <count>`.
export function parsedGroup(written: string): PanelGroup {
  const match = /^(.+?)(?: \((\d+) stale\))? (\d+)$/.exec(written);

  if (match === null) throw new Error(`Not a group of a panel: ${written}`);
  return { words: match[1], stale: Number(match[2] ?? 0), count: Number(match[3]) };
}

// The label of a group in a panel, its words followed by its stale objects, as the panel gives it.
export function groupLabel(group: PanelGroup): string {
  return group.stale === 0 ? group.words : `${group.words} (${group.stale} stale)`;
}

// The groups of the panel of a kind over several states, in the order of P4: the counts and the stale objects of the
// groups of the same words added up.
export function summedPanel(kind: string, states: readonly string[]): PanelGroup[] {
  const sums = new Map<string, { stale: number; count: number }>();

  for (const state of states) {
    const panels = panelsAfterApply(state);

    if (panels === undefined) throw new Error(`No panels expected for ${state}`);
    for (const group of (panels[kind] ?? []).map(parsedGroup)) {
      const sum = sums.get(group.words) ?? { stale: 0, count: 0 };

      sums.set(group.words, { stale: sum.stale + group.stale, count: sum.count + group.count });
    }
  }

  const unknown = [...sums.keys()].filter((words) => !GROUP_ORDER.some(([each]) => each === words));

  if (unknown.length > 0) throw new Error(`Groups of no place in P4: ${unknown.join(", ")}`);
  return GROUP_ORDER.flatMap(([words]) => {
    const sum = sums.get(words);

    return sum === undefined ? [] : [{ words, ...sum }];
  });
}

// What the start of an activity of a Cluster is read from, on the cluster of a session.
export interface ChangingCluster {
  readonly metadata: { readonly creationTimestamp?: string };
  readonly status?: {
    readonly conditions?: readonly { readonly type: string; readonly lastTransitionTime?: string }[];
  };
}

// The rows of the activities that are Blocked over several states, the first of "What is changing", in the order in
// which the page draws them on a cluster (SPEC-0006, P9): the oldest start first, and those of the same second by the
// namespace of their Cluster and then by its name. No set has two on one Cluster, which the page would draw in the order
// of the closed set. The start is not the offset that the rows of the capture write, but what the model reads on the
// cluster, from the Cluster as `read` gives it by its id: the time of the condition that the row names, held to the
// creation of the Cluster (SPEC-0003, P34). The API server writes the creation at the apply, and the apply moves every
// time of a set to its own moment, so a condition that the capture found older than the apply is older than its Cluster.
export function blockedChanges(
  states: readonly string[],
  read: (cluster: string) => ChangingCluster,
): { cluster: string; activity: string; since: string }[] {
  return states
    .flatMap((state) => {
      const expected = EXPECTED_CHANGES[state];

      if (expected === undefined) throw new Error(`No changes expected for ${state}`);
      return expected.capture
        .map((row) => row.split(" | "))
        .filter(([, activity]) => activity.endsWith(" Blocked"))
        .map(([cluster, activity, , , through]) => {
          const type = /^N\/A From its condition (\S+)$/.exec(through)?.[1];
          const { metadata, status } = read(cluster);
          const condition = status?.conditions?.find((each) => each.type === type);
          const start = Math.max(
            Date.parse(metadata.creationTimestamp ?? ""),
            Date.parse(condition?.lastTransitionTime ?? ""),
          );

          if (Number.isNaN(start)) throw new Error(`No start on the cluster for ${cluster} | ${activity} | ${through}`);
          return { cluster, activity, start };
        });
    })
    .sort((one, other) => {
      const [namespace, name] = one.cluster.split("/");
      const [otherNamespace, otherName] = other.cluster.split("/");

      return one.start - other.start || byCodeUnits(namespace, otherNamespace) || byCodeUnits(name, otherName);
    })
    .map(({ cluster, activity, start }) => ({ cluster, activity, since: new Date(start).toISOString() }));
}

// The groups of "Why" over several states, each `<kind> | <group> | <rests on> | <objects> | <Clusters>`, those of the
// same kind, group and rest added up, sorted: the session compares them as a set, the order being the unit cases'.
export function mergedReasons(states: readonly string[]): string[] {
  const sums = new Map<string, { objects: number; clusters: number }>();

  for (const state of states) {
    const rows = reasonsAfterApply(state);

    if (rows === undefined) throw new Error(`No groups of Why expected for ${state}`);
    for (const row of rows) {
      const [kind, group, restsOn, objects, clusters] = row.split(" | ");
      const key = `${kind} | ${group} | ${restsOn}`;
      const sum = sums.get(key) ?? { objects: 0, clusters: 0 };

      sums.set(key, { objects: sum.objects + Number(objects), clusters: sum.clusters + Number(clusters) });
    }
  }
  return [...sums]
    .map(([key, sum]) => `${key} | ${sum.objects} | ${sum.clusters}`)
    .sort((one, other) => one.localeCompare(other));
}

// The words of the cell Where that the groups of "Why" of a state give its one Cluster: each object of a group is in
// the cell, by its kind, in the order of P6, counted under the first word of its group, in the order of the counts of
// the tree; the Cluster itself is in no cell. The stale ones, which the groups of "Why" do not count, are left out: the
// caller compares the cell without them.
const WHERE_ORDER: readonly [string, readonly string[], boolean][] = [
  ["Control plane", ["KubeadmControlPlane", "KamajiControlPlane"], true],
  ["MachineDeployments", ["MachineDeployment"], false],
  ["MachinePools", ["MachinePool"], false],
  ["MachineSets", ["MachineSet"], false],
  ["Machines", ["Machine"], false],
  ["MachineHealthChecks", ["MachineHealthCheck"], false],
  ["Infrastructure cluster", ["DevCluster"], true],
  ["ClusterClass", ["ClusterClass"], true],
];
const WHERE_COUNTS = ["Unhealthy", "Degraded", "Unknown", "not read", "not found", "Healthy", "with no health"];

function countWordOfGroup(group: string): string {
  const first = group.split(",")[0];

  return ["With no health", "Not read", "Not found"].includes(first) ? first.toLowerCase() : first;
}

export function whereOfReasons(rows: readonly string[]): string {
  const parsed = rows.map((row) => {
    const [kind, group, , objects] = row.split(" | ");

    return { kind, word: countWordOfGroup(group), objects: Number(objects) };
  });
  const parts = WHERE_ORDER.flatMap(([words, kinds, single]) => {
    const counts = new Map<string, number>();

    for (const row of parsed.filter((each) => kinds.includes(each.kind))) {
      counts.set(row.word, (counts.get(row.word) ?? 0) + row.objects);
    }
    if (counts.size === 0) return [];
    return [
      `${words}: ${WHERE_COUNTS.filter((word) => counts.has(word))
        .map((word) => (single ? word : `${counts.get(word)} ${word}`))
        .join(", ")}`,
    ];
  });

  return parts.length === 0 ? "None" : parts.join("; ");
}

// The lines of the tooltip of the cell Where that the groups of "Why" of a state give its one Cluster, each
// `<kind> | <group> | <rests on>` with how many objects say it, the Cluster itself in no line.
export function whereLinesOfReasons(rows: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    rows
      .map((row) => row.split(" | "))
      .filter(([kind]) => kind !== "Cluster")
      .map(([kind, group, restsOn, objects]) => [`${kind} | ${group} | ${restsOn}`, Number(objects)] as const),
  );
}

# A control plane of three Machines that defers a remediation within its retry period, written by hand

A KubeadmControlPlane of three Machines, initialized, rolling out since its
`spec.rollout.after`, whose replacement of a remediated Machine has its etcd
member and its API server Pod down, is marked by a MachineHealthCheck, and is
not remediated again, since the last remediation is within the retry period
of the control plane (SPEC-0011, P16; `kcp/remediation.go:484-554`). This set
is written by hand, and is no capture: the scripts reach no workload cluster,
where an etcd member or a static Pod fails.

Each status is the one that the controllers of Cluster API `v1.14.4` write
for the state, each condition with its type, status, reason and message as
their code builds them, each counter as it counts them. The lines named below
are those of the sources of that release; `kcp/` is
`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/` and `pkg/` is
`controlplane/kubeadm/pkg/`.

It starts from the set of `healthy`, as `control-plane-single` does: the
Cluster, its class with the templates of the class, the DevCluster, the
KubeadmControlPlane with the DevMachineTemplate of its Machines, its Machines
with their DevMachines and their KubeadmConfigs, and the MachineHealthCheck of
the control plane, with no workers. It takes the objects into the namespace
`freelens-capi-control-plane-remediating`, with that name in place of
`freelens-capi-healthy` and of the name of the class, new names for the
DevCluster, the KubeadmControlPlane, its template of the infrastructure
machines and its Machines, and every time twenty minutes earlier, so that the
three first members were up before the rollout after. It changes the objects
so:

## The class and the control plane

- The KubeadmControlPlaneTemplate of the class carries
  `remediation.retryPeriodSeconds` 600 and a rolling update with `maxSurge` 0,
  which the topology writes into the control plane; `spec.rollout.after`,
  ten minutes before the time of the set, is on the control plane alone. The
  topology asks for three replicas.
- The class adds `APIServerPodHealthy` `False` for 300 seconds to the checks of
  the Machines of its control plane, which the topology writes into the
  MachineHealthCheck of the control plane
  (`exp/topology/scope/blueprint.go:117-143`).

## The two older members

- The init member and the first joined one, created before the rollout after,
  are the control plane Machine of `healthy`, with their KubeadmConfigs, init
  and join, as those of `machine-states`. Each has `UpToDate` `False`
  `NotUpToDate`, "* KubeadmControlPlane spec.rolloutAfter expired", since the
  first reconcile after that instant (`pkg/filters.go:86-91`;
  `util/collections/machine_filters.go:219-229`), and every other condition of
  a healthy member.

## The replacement

- Created after the rollout after by the scale up of the rolling update, which
  the deletion of the remediated Machine left one replica short
  (`kcp/update.go:104-121`), and up to date. It carries the annotation
  `controlplane.cluster.x-k8s.io/remediation-for`, which the control plane
  copies from its own annotation of the remediation in progress
  (`pkg/desiredstate/desired_state.go:112-117`; `kcp/remediation.go:368-379`):
  the name of the remediated Machine, which is no member of the set, the time
  of that remediation, 570 seconds before the time of the set, and the retry
  count 0, as the JSON of `RemediationData` writes them
  (`kcp/remediation.go:886-916`).
- Its `EtcdMemberHealthy` is `False` `NotHealthy`, "Etcd reports alarms:
  NOSPACE", a member that is a voter with an alarm
  (`pkg/workload_cluster_conditions.go:133-188`), and its
  `APIServerPodHealthy` `False` `Failed`, "CrashLoopBackOff", a container
  waiting after an exit with an error
  (`pkg/workload_cluster_conditions.go:866-891`); its other components and its
  `NodeHealthy` `True`. The API server Pod is `False` from the second after its
  Node registered. The alarm comes after the last write of the workload cluster
  that the set shows, the `True` of its Node and of its other three Pods: etcd
  raises a `NOSPACE` alarm for the whole cluster, which then takes reads and
  deletes alone, so from the alarm the workload cluster takes no write, and what
  the controllers read of it, its Nodes and the status of its Pods, stays as it
  was last written. The deprecated conditions say the same with their reasons,
  `EtcdMemberUnhealthy` and `PodFailed`, as errors.
- `HealthCheckSucceeded` is `False` `UnhealthyMachine`, "Health check failed:"
  with the line of its condition under it, "Condition APIServerPodHealthy on
  Machine is reporting status False with reason Failed for more than 5m0s",
  301 seconds after that condition turned `False`
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:130-161`,
  `166-196`).
- `OwnerRemediated` is `False` `RemediationDeferred`, "KubeadmControlPlane
  can't remediate this machine because the operation already failed in the
  latest 10m0s (RetryPeriodSeconds)", in the same second: the remediation is
  for the same Machine, within the default healthy period of an hour, and
  within the 600 seconds of the retry period (`kcp/remediation.go:484-554`).
  The deprecated `OwnerRemediated` is `False` `WaitingForRemediation`, a
  warning, with the same words.
- `Ready` is `False` `NotReady`, the summary of `HealthCheckSucceeded`,
  `APIServerPodHealthy` and `EtcdMemberHealthy` in the order of its gates, one
  component alone keeping its name
  (`core/reconcilers/machine/machine_controller_status.go:549-614`, `750-819`;
  `util/conditions/merge_strategies.go:357-387`, `561-591`), and `Available`
  `False` `NotReady`. The deprecated `Ready` repeats the deprecated
  `HealthCheckSucceeded`, the first warning of its summary
  (`core/reconcilers/machine/machine_controller.go:327-347`).

## The MachineHealthCheck

- `expectedMachines` 3, `currentHealthy` 2 and `remediationsAllowed` 2, the
  most that its default allows, 100 percent of three, less the one unhealthy
  Machine (`machinehealthcheck_controller.go:741-753`, `782-794`).

## The KubeadmControlPlane

- `replicas` 3, `readyReplicas` and `availableReplicas` 2, `upToDateReplicas`
  1 (`kcp/status.go:212-230`).
- `Available` `True`, with the two lines that it writes while a part is down,
  more than 10 seconds after it went down: "* 2 of 3 etcd members are healthy,
  at least 2 healthy member required for etcd quorum", then "* 2 of 3 Machines
  have healthy control plane components, at least 1 required"
  (`kcp/status.go:551-767`, `838-865`).
- `EtcdClusterHealthy` and `ControlPlaneComponentsHealthy` `False`
  `NotHealthy`, each with the condition of the replacement under its name
  (`pkg/workload_cluster_conditions.go:200-230`, `690-716`, and the aggregate
  that they call); the deprecated ones `False`, errors, "Following Machines are
  reporting etcd member errors" and "control plane errors" with its name.
- `RollingOut` `True`, "Rolling out 2 not up-to-date replicas" and the line of
  the rollout after (`kcp/status.go:249-301`); `MachinesUpToDate` `False`
  `NotUpToDate` with the two older members under their names
  (`kcp/status.go:440-485`); `MachinesReady` `False` `NotReady` with the
  `Ready` of the replacement under its name (`kcp/status.go:400-438`);
  `Remediating` `True` `Remediating` with its `OwnerRemediated`
  (`kcp/status.go:494-531`); `ScalingUp` and `ScalingDown` `False`, three
  Machines of three. The rollout waits: its scale down runs the preflight
  checks, which the replacement fails (`kcp/update.go:122-174`).
- `status.lastRemediation`: the name of the remediated Machine, the time of the
  annotation and the retry count 0 (`kcp/status.go:809-836`).
- Deprecated `v1beta1` status: `readyReplicas` 3, the Nodes that are ready, and
  `updatedReplicas` 1 (`kcp/status.go:47-107`); `MachinesSpecUpToDate` `False`
  `RollingUpdateInProgress`, "Rolling 2 replicas with outdated spec (1
  replicas up to date)" (`kcp/kubeadmcontrolplane_controller.go:540-545`),
  which `Ready` repeats as the first warning of its summary
  (`kcp/kubeadmcontrolplane_controller.go:353-364`); `Resized` `False` from
  the moment the remediated Machine was gone, since the replacement is not
  ready (`kcp/status.go:71-90`); `MachinesReady` `False`, a warning, the reason
  of the deprecated `Ready` of the replacement with its kind and its name, and
  the message "2 of 3 completed", since an aggregate of the deprecated
  conditions counts the Machines that are ready and never repeats the words of
  one (`kcp/kubeadmcontrolplane_controller.go:482`;
  `util/conditions/deprecated/v1beta1/getter.go:253-273`,
  `util/conditions/deprecated/v1beta1/merge_strategies.go:130-146`).

## The Cluster's own conditions

- `ControlPlaneAvailable` `True` with the message of the `Available` of its
  control plane (`core/reconcilers/cluster/cluster_controller_status.go:450-500`),
  and `Available` `True` with that message under `ControlPlaneAvailable`, a
  summary keeping the message of a condition that is no issue while it is
  `True` (`cluster_controller_status.go:1167-1225`).
- `ControlPlaneMachinesReady` `False` and `ControlPlaneMachinesUpToDate`
  `False`, aggregated from the Machines as the control plane aggregates them
  (`cluster_controller_status.go:719-760`); `RollingOut` `True` with the
  `RollingOut` of the control plane under its name
  (`cluster_controller_status.go:891-960`); `Remediating` `True` from the
  `OwnerRemediated` of the replacement (`cluster_controller_status.go:842-880`).
- Counters of the control plane: `replicas` and `desiredReplicas` 3,
  `readyReplicas` and `availableReplicas` 2, `upToDateReplicas` 1
  (`cluster_controller_status.go:121-206`); the deprecated `ControlPlaneReady`
  and `Ready`, the deprecated `Ready` of the control plane.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures. The first member was created 1287 seconds before it and
the second 59 seconds later; the rollout after is 600 seconds before it, and
the Machines were not up to date from the next second; the remediation of the
removed Machine is 570 seconds before it, its deletion ended 540 seconds before
it, the replacement was created in the next second, and in the second after
the control plane counted three Machines, wrote the `UpToDate` of the
replacement and turned its own `ScalingUp` `False`; the Node of the
replacement registered 505 seconds before it, and the control plane saw its API
server Pod down in the next second; the last write of the workload cluster, the
`True` of its Node and of its other three Pods, is 482 seconds before it, the
alarm of its etcd member 480 seconds before it, and the health check marked it
203 seconds before it, when the control plane deferred the remediation. The
seconds between these steps are chosen within what the lines above allow.

What follows from these steps, where a time is not that of the step itself:

- A condition keeps its time while its status holds
  (`util/conditions/setter.go:99-110`). The replacement is not `Available` from
  its first status, 537 seconds before the time of the set. Its `Ready` was
  `False` then too, turned `Unknown` once its infrastructure was ready, 511
  seconds before it, when no condition of its summary was an issue, `Deleting`
  and `Updating` being none while they are `False`, and those of its Node and of
  its components were `Unknown`
  (`core/reconcilers/machine/machine_controller_status.go:400-407`, `750-819`;
  `pkg/workload_cluster_conditions.go:96-112`, `583-611`), and is `False` again
  from the second of its Node, not yet ready, as on the control plane Machine
  of the captured set `machine-pools`; the `MachinesReady` of the control plane
  and the `ControlPlaneMachinesReady` of the Cluster follow it one second later,
  as they did there as captured at `v1.14.4`.
- A deprecated condition moves its time with its message too
  (`util/conditions/deprecated/v1beta1/setter.go:41-63`, `253-262`). The words
  of the rollout changed with each count of the Machines, "(1 replicas up to
  date)" for the last time when the control plane first counted the
  replacement, so `MachinesSpecUpToDate` and `Ready` are of that second, 538
  seconds before the time of the set, and the `ControlPlaneReady` and the
  `Ready` of the Cluster, which repeat them, of the next one, as is its
  `ScalingUp`.
- With no workers, the Cluster has its `ScalingDown` `False` from its first
  status, the time of its `WorkersAvailable`, 1291 seconds before the time of
  the set: no part reports the activity yet, and its control plane, which does
  later, has it `False` too
  (`core/reconcilers/cluster/cluster_controller_status.go:1053-1081`).

On the cluster of the definitions the API server writes the creation of every
object at the apply, so there the replacement, not available, is younger than
the 600 seconds of a Machine for the window of a session, and the views read it
Provisioning beside Remediating (SPEC-0003, D3), as the expectations of the
sessions say. The time of the remediation inside the annotation moves with a
shift as the times of the fields do (`REMEDIATION_TIME_WORDS` of
`e2e/scripts/fixtures.mts`).

The other changes of a capture are those of `healthy`. `pnpm e2e:fixtures:up
control-plane-remediating` applies it to the cluster of the definitions, and
`pnpm e2e:fixtures:check control-plane-remediating` applies it, reads it back
and compares it with its files.

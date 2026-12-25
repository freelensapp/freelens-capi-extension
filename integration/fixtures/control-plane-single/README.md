# An initialized control plane of one Machine that a health check marked, written by hand

A KubeadmControlPlane of one Machine, initialized, whose Machine a
MachineHealthCheck marked for a condition of its Node that is none of the
components of the control plane, and which the control plane cannot remediate:
an initialized control plane of one Machine is not remediated, and one that is
not initialized is (SPEC-0011, P16; `kcp/remediation.go:226-243`, `338-366`).
This set is written by hand, and is no capture: the scripts reach no workload
cluster, where the condition of a Node changes.

Each status is the one that the controllers of Cluster API `v1.14.4` write
for the state, each condition with its type, status, reason and message as
their code builds them, each counter as it counts them. The lines named below
are those of the sources of that release; `kcp/` is
`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/`.

It starts from the set of `healthy`, a Cluster with a managed topology, one
control plane Machine and two workers of a MachineDeployment, at Kubernetes
`v1.37.0`. It keeps the Cluster, its class with the templates of the class,
the DevCluster, the KubeadmControlPlane with the DevMachineTemplate of its
Machines, its Machine with its DevMachine and its KubeadmConfig, and the
MachineHealthCheck of the control plane. It leaves out the MachineDeployment,
its MachineSet, its Machines and their objects, the templates of the
MachineDeployment, its MachineHealthCheck, and the ClusterResourceSet with its
binding. It takes the objects into the namespace
`freelens-capi-control-plane-single`, with that name in place of
`freelens-capi-healthy` and of the name of the class, `quick-start`, wherever
they were, so that no name is shared with another set, new names for the
DevCluster, the KubeadmControlPlane, its template of the infrastructure
machines and its Machine, and every time ten minutes earlier, so that the
Machine had its Node for longer than the timeout of the health check before
the time of the set. It changes the objects so:

## The Cluster and its class

- No workers: the topology of the Cluster names no MachineDeployment, and the
  label `cni` that selected the ClusterResourceSet is gone. `status.workers`
  is empty (`core/reconcilers/cluster/cluster_controller_status.go:208-216`);
  `WorkersAvailable` is `True` `NoWorkers`
  (`cluster_controller_status.go:674-680`), and `WorkerMachinesReady` and
  `WorkerMachinesUpToDate` `True` `NoReplicas`
  (`cluster_controller_status.go:719-781`), as on the Clusters of the sets
  that have no MachineDeployment.
- The class adds one condition of a Node to the health check of its control
  plane, `NetworkUnavailable` `True` for 300 seconds, beside the checks of
  `Ready`; the topology writes the MachineHealthCheck of the control plane from
  it (`exp/topology/scope/blueprint.go:117-143`), so that MachineHealthCheck
  carries it too. The condition is none of those that `NodeHealthy` of a
  Machine summarizes, `Ready` and the three pressures
  (`core/reconcilers/machine/machine_controller_status.go:440-470`).

## The Machine

- Its Node carries `NetworkUnavailable` `True`, reason `NoRouteCreated`, from
  about 5 minutes and 1 second before the health check marked the Machine. The
  Node is no object of the set, and its reason is made up. Every other
  condition of the Machine is the one of the control plane Machine of
  `healthy`: `NodeHealthy` and `NodeReady` `True`, and the six conditions that
  the control plane writes on its members, `APIServerPodHealthy`,
  `ControllerManagerPodHealthy`, `SchedulerPodHealthy`, `EtcdPodHealthy`,
  `EtcdMemberHealthy` and `NodeKubeadmLabelsAndTaintsSet`, `True`.
- `HealthCheckSucceeded` is `False` `UnhealthyNode`, "Health check failed:"
  with the line of that condition under it, "Condition NetworkUnavailable on
  Node is reporting status True with reason NoRouteCreated for more than
  5m0s", 30 seconds before the time of the set
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:138-150`,
  `261-290`); the deprecated `HealthCheckSucceeded` is `False`
  `UnhealthyNode`, a warning, with that line alone
  (`machinehealthcheck_targets.go:152-161`, `290`;
  `api/core/v1beta2/v1beta1_condition_consts.go:158-159`).
- `OwnerRemediated` is `False` `CannotBeRemediated`, "KubeadmControlPlane
  can't remediate if current replicas are less or equal to 1", in the same
  second: the health check first writes it `False` `WaitingForRemediation`, in
  the patch that writes `HealthCheckSucceeded`
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:539-569`),
  and the control plane, initialized and with one Machine, writes it again
  (`kcp/remediation.go:226-243`) with the same status, which keeps its time
  (`util/conditions/setter.go:99-110`). The deprecated `OwnerRemediated` is
  `False` `WaitingForRemediation`, a warning, with the same words
  (`kcp/remediation.go:234`), written in the reconcile of the control plane
  that aggregates its deprecated `MachinesReady`, in the same second
  (`kcp/kubeadmcontrolplane_controller.go:482`, `515`).
- `Ready` is `False` `NotReady`, the message of `HealthCheckSucceeded` under
  its type, indented as a summary indents a message of several lines
  (`machine_controller_status.go:750-819`;
  `util/conditions/merge_strategies.go:561-591`), and `Available` `False`
  `NotReady` (`machine_controller_status.go:874-897`). The deprecated `Ready`
  repeats the deprecated `HealthCheckSucceeded`, the first of the conditions
  of its summary that is a warning
  (`core/reconcilers/machine/machine_controller.go:331-347`).
- The Machine is not deleted: the control plane returns before the deletion
  of a remediation (`kcp/remediation.go:242`).

## The MachineHealthCheck

- `expectedMachines` 1, `currentHealthy` 0
  (`machinehealthcheck_controller.go:269`, `285`), and `remediationsAllowed`
  0, the one unhealthy Machine taken from the most that its default allows, 100
  percent of one (`machinehealthcheck_controller.go:741-753`, `782-794`);
  `RemediationAllowed` stays `True` (`machinehealthcheck_controller.go:386-395`).

## The KubeadmControlPlane

- `status.initialization.controlPlaneInitialized` true, one Machine asked and
  one there. Counters: `replicas` and `upToDateReplicas` 1, `readyReplicas`
  and `availableReplicas` 0 (`kcp/status.go:212-230`).
- `Available`, `CertificatesAvailable`, `EtcdClusterHealthy` and
  `ControlPlaneComponentsHealthy` `True` as on `healthy`: its one member has
  healthy components and its etcd has its quorum (`kcp/status.go:551-767`).
  `Available` has an empty message, since no condition of the member is other
  than `True` (`kcp/status.go:726-767`, `838-865`).
- `MachinesReady` `False` `NotReady`, the `Ready` of the Machine under its name
  (`kcp/status.go:400-438`); `Remediating` `True` `Remediating`, the
  `OwnerRemediated` of the Machine under its name (`kcp/status.go:494-531`).
  No `status.lastRemediation`: no remediation took place
  (`kcp/status.go:809-836`).
- Deprecated `v1beta1` status: `readyReplicas` 1 and `unavailableReplicas` 0,
  which count the Nodes whose `Ready` is `True` (`kcp/status.go:93-107`);
  `MachinesReady` `False`, a warning, the reason of
  the deprecated `Ready` of the Machine with the kind and the name of the
  Machine, `UnhealthyNode @ Machine/...`, and the message "0 of 1 completed":
  an aggregate of the deprecated conditions counts the Machines that are ready
  and never repeats the words of one
  (`kcp/kubeadmcontrolplane_controller.go:482`;
  `util/conditions/deprecated/v1beta1/getter.go:253-273`,
  `util/conditions/deprecated/v1beta1/merge_strategies.go:106-125`, `130-146`);
  `Ready`, a summary with no count of its own, repeats it, reason and message
  (`kcp/kubeadmcontrolplane_controller.go:355-364`).

## The Cluster's own conditions

- `ControlPlaneMachinesReady` `False` `NotReady`, aggregated from the Machine
  as its control plane aggregates it (`cluster_controller_status.go:719-730`);
  `Remediating` `True` `Remediating`, from the `OwnerRemediated` of the Machine
  (`cluster_controller_status.go:842-880`). `Available` stays `True`: its
  conditions are `Deleting`, `RemoteConnectionProbe`, `InfrastructureReady`,
  `ControlPlaneAvailable`, `WorkersAvailable` and `TopologyReconciled`
  (`cluster_controller_status.go:1167-1225`).
- Counters of the control plane: `readyReplicas` and `availableReplicas` 0
  (`cluster_controller_status.go:121-206`).
- Deprecated `v1beta1` status: `ControlPlaneReady`, the deprecated `Ready` of
  the KubeadmControlPlane
  (`core/reconcilers/cluster/cluster_controller_phases.go:305`), which `Ready`
  repeats.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures: the objects of `healthy` ten minutes earlier, the Machine
created 687 seconds before it; the health check marking the Machine 30 seconds
before it, and the control plane writing `CannotBeRemediated` in the same
second, when it sets `MachinesReady` and `Remediating` in one call on the same
Machine (`kcp/status.go:165`, `167`;
`util/collections/machine_filters.go:153-160`), as the Cluster sets
`ControlPlaneMachinesReady` and `Remediating`
(`cluster_controller_status.go:83`, `90`). With no MachineDeployment, the
Cluster has its `WorkersAvailable` and its `WorkerMachinesReady` from its first
status, the time of its `WorkerMachinesUpToDate`, `23:48:29`; its `Available`
turns `True` with the last of its gates, `ControlPlaneAvailable`, at `23:49:30`
(`cluster_controller_status.go:1167-1225`); its `RollingOut` and its
`ScalingDown` are `False` from that first status too, when no part reports
either yet, and its control plane, which does later, has them `False`
(`cluster_controller_status.go:905-927`, `1053-1081`); and its `ScalingUp`
aggregates the control plane alone, `False` with it at `23:48:34`
(`cluster_controller_status.go:962-1000`). On the cluster of the definitions the
API server writes the creation of every object at the apply, so there the
Machine is younger than the 600 seconds of a Machine for the window of a
session, and the views read it Provisioning beside Remediating (SPEC-0003, D3),
as the expectations of the sessions say.

The other changes of a capture are those of `healthy`: what the API server
adds is left out, the kernel and the boot of the Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, with no
swap, the capacity of each machine template is `cpu: "4"` and `memory: 8Gi`,
and what SPEC-0001 A3 forbids showing is not there. A new capture of `healthy`
does not change this set. `pnpm e2e:fixtures:up control-plane-single` applies
it to the cluster of the definitions, and
`pnpm e2e:fixtures:check control-plane-single` applies it, reads it back and
compares it with its files.

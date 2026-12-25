# An initialized control plane that names an external etcd, written by hand

A KubeadmControlPlane of one Machine, initialized, whose kubeadm configuration
names an external etcd, so that the control plane does not manage etcd
(SPEC-0011, P16). This set is written by hand, and is no capture: the scripts
make no etcd outside a workload cluster.

Each status is the one that the controllers of Cluster API `v1.14.4` write
for the state, each condition with its type, status, reason and message as
their code builds them. The lines named below are those of the sources of that
release; `kcp/` is `controlplane/kubeadm/reconcilers/kubeadmcontrolplane/`.

It starts from the set of `healthy`, a Cluster with a managed topology, one
control plane Machine and two workers of a MachineDeployment, at Kubernetes
`v1.37.0`. It keeps the Cluster, its class with the templates of the class,
the DevCluster, the KubeadmControlPlane with the DevMachineTemplate of its
Machines, its Machine with its DevMachine and its KubeadmConfig, and the
MachineHealthCheck of the control plane. It leaves out the MachineDeployment,
its MachineSet, its Machines and their objects, the templates of the
MachineDeployment, its MachineHealthCheck, and the ClusterResourceSet with its
binding. It takes the objects into the namespace
`freelens-capi-control-plane-external-etcd`, with that name in place of
`freelens-capi-healthy` and of the name of the class, `quick-start`, wherever
they were, so that no name is shared with another set, new names for the
DevCluster, the KubeadmControlPlane, its template of the infrastructure
machines and its Machine, and every time ten minutes earlier. It changes the
objects so:

## The Cluster

- No workers, as on `control-plane-single`: the topology names no
  MachineDeployment, the label `cni` is gone, `status.workers` is empty, and
  `WorkersAvailable` is `True` `NoWorkers`, `WorkerMachinesReady` and
  `WorkerMachinesUpToDate` `True` `NoReplicas`
  (`core/reconcilers/cluster/cluster_controller_status.go:208-216`,
  `674-680`, `719-781`). Every other condition is the one of `healthy`, at the
  times that "The times" gives.

## The external etcd

- The KubeadmControlPlaneTemplate of the class, the KubeadmControlPlane and the
  KubeadmConfig of its Machine hold `clusterConfiguration.etcd.external`: three
  endpoints and the paths of three files on the Node, `caFile`, `certFile` and
  `keyFile`, which the type requires
  (`api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:575-606`). They hold no
  content of a file and no secret; the endpoints are addresses of the network
  of the development provider, and no etcd answers there. No view reads them
  (SPEC-0011, P4).
- A control plane manages etcd when its kubeadm configuration names no external
  etcd (`controlplane/kubeadm/pkg/control_plane.go:330-332`).

## The Machine

- It carries the four readiness gates that the control plane always sets,
  `NodeKubeadmLabelsAndTaintsSet`, `APIServerPodHealthy`,
  `ControllerManagerPodHealthy` and `SchedulerPodHealthy`, and not the two of
  etcd, which it adds only when it manages etcd
  (`controlplane/kubeadm/pkg/desiredstate/desired_state.go:63-75`, `180-197`).
- The four conditions behind those gates are `True`, as on the control plane
  Machine of `healthy`. It holds no `EtcdPodHealthy` and no
  `EtcdMemberHealthy`, in its conditions or in its deprecated ones: the control
  plane writes the static Pod of etcd only when it manages etcd
  (`controlplane/kubeadm/pkg/workload_cluster_conditions.go:468-480`,
  `669-671`), and the member of etcd on a Machine only then
  (`kcp/kubeadmcontrolplane_controller.go:1197-1205`). Its `Ready` and
  `Available` are `True`.

## The KubeadmControlPlane

- `ControlPlaneComponentsHealthy` `True`, and `Available` `True` with an empty
  message: the checks of etcd are skipped for a control plane that does not
  manage it, and its one Machine has healthy components (`kcp/status.go:551-767`).
- `EtcdClusterHealthy` is `Unknown` `InspectionFailed`, "Waiting for Cluster
  control plane to be initialized", from the first status of the control plane:
  the controller writes it so, with no test of who manages etcd, before the
  initialization (`kcp/kubeadmcontrolplane_controller.go:1020-1034`,
  `1183-1196`), and, after it, the function that sums the members up runs only
  when the control plane manages etcd, and otherwise writes the deprecated
  condition alone (`controlplane/kubeadm/pkg/workload_cluster_conditions.go:48-64`).
  That nothing of the control plane sets the condition back is an inference of
  SPEC-0011, fact 6, from those lines, and not a line that says so. The
  deprecated `EtcdClusterHealthy` stays `True`
  (`workload_cluster_conditions.go:56-58`).
- Every other condition and counter is the one of `healthy`.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures: the objects of `healthy` ten minutes earlier, and the
`EtcdClusterHealthy` of the control plane from its first full status, the time
of its `RollingOut`, one second after its `Paused`, which a reconcile of its own
writes alone (`util/paused/paused.go:77-89`;
`kcp/kubeadmcontrolplane_controller.go:234-235`, `412-418`, `1020-1034`). With no
MachineDeployment, the Cluster has its `WorkersAvailable` and its
`WorkerMachinesReady` from its first status, the time of its
`WorkerMachinesUpToDate`, `23:48:29`; its `Available` turns `True` with the
last of its gates, `ControlPlaneAvailable`, at `23:49:30`
(`cluster_controller_status.go:1167-1225`); its `RollingOut` and its
`ScalingDown` are `False` from that first status too, when no part reports
either yet, and its control plane, which does later, has them `False`
(`cluster_controller_status.go:905-927`, `1053-1081`); and its `ScalingUp`
aggregates the control plane alone, `False` with it at `23:48:34`
(`cluster_controller_status.go:962-1000`). On the cluster of the definitions
the API server writes the creation of every object at the apply.

The other changes of a capture are those of `healthy`: what the API server
adds is left out, the kernel and the boot of the Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, with no
swap, the capacity of each machine template is `cpu: "4"` and `memory: 8Gi`,
and what SPEC-0001 A3 forbids showing is not there. A new capture of `healthy`
does not change this set. `pnpm e2e:fixtures:up control-plane-external-etcd`
applies it to the cluster of the definitions, and
`pnpm e2e:fixtures:check control-plane-external-etcd` applies it, reads it back
and compares it with its files.

# The states of a Machine that no other set holds, written by hand

Four states of a Machine that the views tell apart and that no capture of the
real project can hold (SPEC-0008, P9), in one Cluster of five Machines: the
certificates of a control plane Machine inside the threshold of its control
plane, and past their date; a worker whose kubelet reports an older version
than the one wanted; a worker whose Node is gone; and a worker whose drain is
in progress. This set is written by hand, and is no capture: the scripts reach
no workload cluster, where a Node is deleted and Pods hold a drain; kubeadm
issues certificates of a year, which a control plane with a threshold rolls as
they come inside it; and no Node of the scripts runs a kubelet older than the
version of its Machine. No single moment of a real project holds the four
together either, and "The times" lists what does not hold together.

Each status is the one that the controllers of Cluster API `v1.14.4` write
for the state, each condition with its type, status, reason and message as
their code builds them, each counter as it counts them. The lines named below
are those of the sources of that release.

It starts from the set of `healthy`, a Cluster with a managed topology, one
control plane Machine and two workers of a MachineDeployment, at Kubernetes
`v1.37.0`. It takes its objects into the namespace
`freelens-capi-machine-states`, with that name in place of
`freelens-capi-healthy` wherever it was, new names for its
KubeadmControlPlane, its MachineDeployment, its MachineSet and their Machines,
and every time ten minutes earlier, so that what follows happened after the
Cluster was healthy. It adds a second control plane Machine and a third
worker, each with its DevMachine and its KubeadmConfig, copies of the first
ones under their own names, addresses and identifiers of a Node, the second
control plane Machine with the configuration of a Machine that joins. It
changes the objects so:

## No MachineHealthCheck

- A MachineHealthCheck would remediate the worker whose Node is gone, so the
  set has none: the topology of the Cluster sets `healthCheck.enabled` to
  `false` for its control plane and for its MachineDeployment, which is how a
  Cluster turns off the health checks of its class
  (`exp/topology/scope/blueprint.go:99-115`, `151-164`). No Machine carries
  `HealthCheckSucceeded`, which `Ready` leaves out when it is missing
  (`core/reconcilers/machine/machine_controller_status.go:773-776`).

## The control plane Machines and their certificates

- The KubeadmControlPlane, and the KubeadmControlPlaneTemplate that the
  topology writes it from, set `spec.rollout.before.certificatesExpiryDays` to
  30. The KubeadmConfig of `...-x7k2p-s2dzf` carries the annotation
  `machine.cluster.x-k8s.io/certificates-expiry` 20 days after the time of the
  set, and the one of `...-x7k2p-x5pdq` 2 days before it; each Machine holds
  the same time in `status.certificatesExpiryDate`, which the Machine
  controller reads from that annotation
  (`core/reconcilers/machine/machine_controller_phases.go:383-420`). The
  control plane writes the annotation once and leaves a KubeadmConfig that has
  it as it is
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:1743-1747`):
  no controller reads the date again. A real member whose certificates expired
  2 days earlier would not stay healthy, since kubeadm issues the certificates
  of its etcd member in the same join: the control plane would fail to connect
  to it, and write its `EtcdMemberHealthy` `Unknown`
  (`controlplane/kubeadm/pkg/workload_cluster_conditions.go:257-263`), then
  its `EtcdClusterHealthy` and the check that holds a scale up. The set keeps
  every etcd condition of `...-x7k2p-x5pdq` `True`, among what a real project
  would not hold ("The times").
- Both dates are inside the 30 days
  (`util/collections/machine_filters.go:231-246`), so both Machines are
  `UpToDate` `False` `NotUpToDate`, "\* Certificates will expire soon"
  (`controlplane/kubeadm/pkg/filters.go:80-84`;
  `kubeadmcontrolplane_controller.go:1114-1137`). Every other condition of
  theirs is the one of the control plane Machine of `healthy`.

## The KubeadmControlPlane

- `spec.replicas` is 3 and it has two Machines: its webhook refuses an even
  number with stacked etcd
  (`controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:274-285`).
  It has had fewer Machines than `spec.replicas` since its creation, so its
  `ScalingUp` is `True` from its first status. Its status is the one of the
  reconcile that finds those two Machines stable, which creates the third one
  in the same reconcile (`scale.go:74-96`); the set leaves that Machine out
  ("The times").
- Counters: `replicas`, `readyReplicas` and `availableReplicas` 2,
  `upToDateReplicas` 0
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:212-230`);
  `versions`, two at `v1.37.0` (`status.go:147-154`).
- `RollingOut` `True` `RollingOut`, "Rolling out 2 not up-to-date replicas"
  and the message of the Machines (`status.go:249-301`); `ScalingUp` `True`
  `ScalingUp`, "Scaling up from 2 to 3 replicas", with no check that holds it
  (`status.go:303-353`); `MachinesUpToDate` `False` `NotUpToDate`, both
  Machines under one message (`status.go:440-485`;
  `util/conditions/merge_strategies.go:391-522`).
- Deprecated `v1beta1` status: `MachinesSpecUpToDate` `False`
  `RollingUpdateInProgress`, "Rolling 2 replicas with outdated spec (0
  replicas up to date)" (`kubeadmcontrolplane_controller.go:544`); `Resized`
  `False` `ScalingUp`, "Scaling up control plane to 3 replicas (actual 2)",
  from the reconcile that first counted the second Machine, since a deprecated
  condition takes a new time when its message changes
  (`util/conditions/deprecated/v1beta1/setter.go:36-77`, `253-262`),
  `updatedReplicas` 0, `readyReplicas` 2 and `unavailableReplicas` 0
  (`status.go:47-108`); `Ready`, the summary, repeats the first of the two
  (`kubeadmcontrolplane_controller.go:355-364`). `MachinesReady`, which
  aggregates the deprecated `Ready` of each Machine
  (`kubeadmcontrolplane_controller.go:482`), `EtcdClusterHealthy` and
  `ControlPlaneComponentsHealthy` take their times from the join of
  `...-x7k2p-x5pdq`, as their `v1beta2` counterparts do.

## The worker whose kubelet reports an older version

- `...-n8vkb-9tqlz` reports `v1.36.4` in `status.nodeInfo.kubeletVersion`,
  `workloadKubernetesUpgradeFrom` of the pins, under `spec.version` `v1.37.0`:
  `UpToDate` `False` `Updating`, "\* Node.status.nodeInfo.kubeletVersion
  v1.36.4, v1.37.0 required"
  (`core/reconcilers/machine/machine_controller_status.go:732-741`), which
  needs only `spec.version`, the version reported and an `Updating` that is not
  `True` (`machine_controller_status.go:718-730`), and no update before it. Its
  kubelet was changed on its Node out of band 50 seconds before the time of the
  set; no update is in progress, so its `Updating` is `False` `NotUpdating`
  from its creation and its phase `Running` from its provisioning, as on the
  other workers (`machine_controller_status.go:634-656`, `941-953`). It stays
  `Ready` and `Available`, since `UpToDate` is no part of `Ready`
  (`machine_controller_status.go:753-760`).

## The worker whose Node is gone

- `...-n8vkb-g4mcx` keeps its `nodeRef` and its `nodeInfo`, which no code
  clears, and its phase `Running`
  (`machine_controller_status.go:936-939`). `NodeHealthy` and `NodeReady` are
  `False` `NodeDeleted`, "Node ... has been deleted while the Machine still
  exists" (`machine_controller_status.go:390-398`); `Ready` is `False`
  `NotReady` with that message under `NodeHealthy`
  (`machine_controller_status.go:750-819`), and `Available` `False` `NotReady`
  (`machine_controller_status.go:891-897`). The deprecated `NodeHealthy` is
  `False` `NodeNotFound`, an error
  (`core/reconcilers/machine/machine_controller_noderef.go:91-95`).

## The worker whose drain is in progress

- `...-n8vkb-d7rjw` carries the annotation `cluster.x-k8s.io/delete-machine`,
  so that the scale down takes it and not the Machine whose Node is gone
  (`core/reconcilers/machineset/machineset_deletion_order.go:101-122`). It is
  deleting, at generation 2, with `status.deletion.nodeDrainStartTime`, the
  phase `Deleting` and `status.lastUpdated` at the start of its deletion
  (`core/reconcilers/machine/machine_controller.go:532-537`;
  `machine_controller_status.go:945-953`).
- `Deleting` is `True` `DrainingNode` (`machine_controller.go:939-942`), its
  message the one of a drain that is not completed
  (`core/reconcilers/machine/drain/drain.go:469-540`): the line "Drain not
  completed yet (started at ...):" with the time of
  `nodeDrainStartTime` (`drain.go:474`), a Pod that has a deletion timestamp
  and is still on the Node (`drain.go:482-483`), and a Pod that a
  PodDisruptionBudget keeps from eviction, with the cause that the answer to
  the eviction gives (`drain.go:370-389`, `501-505`). The two Pods and the
  budget are made up.
- `Ready` is `False` `NotReady`, "\* Deleting: Machine deletion in progress,
  stage: DrainingNode" (`machine_controller_status.go:829-872`), and
  `Available` `False` `NotReady`. Its Node is there, so `NodeHealthy` and
  `NodeReady` stay `True`.
- Deprecated `v1beta1` status: `PreDrainDeleteHookSucceeded` `True`
  (`machine_controller.go:520`), `DrainingSucceeded` `False` `Draining` with
  the message of `Deleting` (`machine_controller.go:939-940`), and `Ready`,
  the summary, which repeats it (`machine_controller.go:331-347`).

## The MachineSet and the MachineDeployment

- Both ask for two replicas of three Machines, after a scale down by one.
- Counters of the MachineSet
  (`core/reconcilers/machineset/machineset_controller_status.go:78-109`):
  `replicas` 3; `readyReplicas` and `availableReplicas` 1, the worker with the
  older kubelet; `upToDateReplicas` 2, the other two; `versions`, three at
  `v1.37.0`. The MachineDeployment sums them
  (`core/reconcilers/machinedeployment/machinedeployment_status.go:82-100`),
  and its phase is `ScalingDown` (`machinedeployment_status.go:113-125`).
- `ScalingDown` `True` `ScalingDown`, "Scaling down from 3 to 2 replicas", on
  both (`machineset_controller_status.go:200-225`;
  `machinedeployment_status.go:326-345`).
- `MachinesReady` `False` `NotReady` on both, the draining Machine and the
  Machine whose Node is gone, each under its own message, in the order of
  their names (`machineset_controller_status.go:236-284`;
  `machinedeployment_status.go:356-393`;
  `util/conditions/merge_strategies.go:524-547`); `MachinesUpToDate` `False`
  `NotUpToDate`, the worker with the older kubelet
  (`machineset_controller_status.go:286-341`;
  `machinedeployment_status.go:395-436`). Each owner aggregates the Machines
  itself.
- The MachineDeployment is `Available` `False` `NotAvailable`, "1 available
  replicas, at least 2 required (spec.strategy.rollout.maxUnavailable is 0,
  spec.replicas is 2)" (`machinedeployment_status.go:163-187`), and
  `RollingOut` `True` `RollingOut`, "Rolling out 1 not up-to-date replicas"
  and the message of that worker, since it counts every Machine whose
  `UpToDate` is `False` (`machinedeployment_status.go:190-242`).
- Deprecated `v1beta1` status of the MachineSet
  (`core/reconcilers/machineset/machineset_controller.go:1475-1575`):
  `fullyLabeledReplicas` 3, and `readyReplicas` and `availableReplicas` 2,
  which count the Nodes that are ready, the draining one among them;
  `Resized` `False` `ScalingDown`, "Scaling down MachineSet to 2 replicas
  (actual 3)", which `Ready` repeats; `MachinesReady` `False`, "2 of 3
  completed", its reason the one of the draining Machine with its name
  (`util/conditions/deprecated/v1beta1/merge_strategies.go:102-146`). Of the
  MachineDeployment
  (`core/reconcilers/machinedeployment/machinedeployment_sync.go:223-279`):
  `updatedReplicas` 3, `readyReplicas` and `availableReplicas` 2,
  `unavailableReplicas` 0, `Available` `True`, and `MachineSetReady`, the
  `Ready` of the MachineSet.

## The Cluster

- Counters (`core/reconcilers/cluster/cluster_controller_status.go:121-309`):
  those of its control plane, 3 desired, and those of its MachineDeployment, 2
  desired.
- `WorkersAvailable` `False` `NotAvailable`, the message of the
  MachineDeployment (`cluster_controller_status.go:660-717`), and `Available`
  `False` `NotAvailable` with it (`cluster_controller_status.go:1167-1225`).
- `RollingOut` `True`, the KubeadmControlPlane and the MachineDeployment
  (`cluster_controller_status.go:891-960`); `ScalingUp` `True`, the
  KubeadmControlPlane (`962-1037`); `ScalingDown` `True`, the
  MachineDeployment (`1039-1114`).
- `WorkerMachinesReady` `False` `NotReady`, `ControlPlaneMachinesUpToDate`
  and `WorkerMachinesUpToDate` `False` `NotUpToDate`, each aggregated from the
  Machines themselves, the same words as their owners write
  (`cluster_controller_status.go:719-840`).
- Deprecated `v1beta1` status: `ControlPlaneReady`, the `Ready` of the
  KubeadmControlPlane
  (`core/reconcilers/cluster/cluster_controller_phases.go:305`), which `Ready`
  repeats.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures: the certificates 20 days after it and 2 days before it;
the control plane scaling up from its first status, 689 seconds before it; the
control plane rolling out from 80 seconds before it; the older kubelet from 50
seconds, the Node gone from 30 seconds, and the scale down and the drain from
12 seconds before it. A shift of the times of the fixtures moves the time
inside the message of the drain with `nodeDrainStartTime`
(`docs/development/TESTING.md`, "The fixtures").

These times keep each state within its threshold at the time of the set, and a
real project would not hold them together:

- The third control plane Machine is left out. With every check of a scale up
  passing, the KubeadmControlPlane creates it in the reconcile that writes this
  status, and its KubeadmConfig and its DevMachine with it, so two Machines of
  three with nothing that holds the scale up last one reconcile, not ten
  minutes.
- The rollout of the control plane starts 80 seconds before the time of the
  set, with no cause at that time. Both dates have been inside the 30 days
  since the KubeadmControlPlane wrote them, once each Machine had its Node
  (`kubeadmcontrolplane_controller.go:1743-1777`), and its threshold test,
  `reconciliationTime + days > expiry`, is one that no event moves
  (`util/collections/machine_filters.go:233-245`), so a real control plane
  would mark each Machine `NotUpToDate` at its next reconcile, about 23:49:10
  for `...-x7k2p-s2dzf` and 23:50:20 for `...-x7k2p-x5pdq`, and would have
  rolled both out.
- The etcd member of `...-x7k2p-x5pdq` is healthy 2 days after its
  certificates expired (see "The control plane Machines and their
  certificates").
- The times of creation are those of `healthy`, ten minutes earlier, which the
  dates of the certificates do not follow: kubeadm issues certificates for a
  year from the join, so Machines with these dates would have been created
  about 345 and 367 days before the time of the set. On the cluster of the
  definitions the API server writes the creation of every object, and the start
  of the deletion of the draining Machine, at the apply.

The other changes of a capture are those of `healthy`: what the API server
adds is left out, the kernel and the boot of each Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, with no
swap, the capacity of each machine template is `cpu: "4"` and `memory: 8Gi`,
and what SPEC-0001 A3 forbids showing is not there. A new capture of `healthy`
does not change this set. `pnpm e2e:fixtures:up machine-states` applies it to
the cluster of the definitions, and `pnpm e2e:fixtures:check machine-states`
applies it, reads it back and compares it with its files.

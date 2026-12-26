# The states of a MachinePool that no other set holds, written by hand

Eight MachinePools of one Cluster, in states that the views tell apart and that
no capture of the real project can hold (SPEC-0010, P12): one that scales up,
one whose replicas something outside Cluster API sets, one that reports two
versions, one of 30 instances, one that is deleting, one that is paused, one
that is provisioning, and one whose provider keeps Machines and has made none.
A capture would have to catch a scale, a deletion and a provisioning in flight,
and the development provider keeps Machines for every pool of its own. This set
is written by hand, as synthetic objects, and is no capture.

Each status is the one that the controllers of Cluster API `v1.15.1` write for
the state, each condition with its type, status, reason and message as their
code builds them, each counter as it counts them, with the feature gate
`RuntimeSDK` off, which is its default. The lines named below are those of the
sources of that release; `mp` stands for `core/reconcilers/machinepool`.

It starts from the set of `machine-pool-without-machines`, a Cluster with a
managed topology, its class and its control plane of one Machine, with no
network add-on, so that the Node of that Machine is not ready. It takes its
objects into the namespace `freelens-capi-pool-states`, with that name in place
of `freelens-capi-pool-without-machines` wherever it was, leaves out its
MachinePool, with its DevMachinePool and its KubeadmConfig, and adds these.

## What the eight share

- Each has a DevMachinePool, which lists the provider IDs that the pool copies
  into `spec.providerIDList`, and the replicas that it copies into
  `status.replicas` (`mp/machinepool_controller_phases.go:406-424`), and a
  KubeadmConfig, but for the one that is provisioning. The provider IDs, the
  names of the Nodes and their identifiers are made up. The lists are in no
  order of their names, so that a view that sorts them shows it.
- `status.infrastructureMachineKind` of the DevMachinePool is set for the last
  pool alone. For the seven others the controller keeps no Machine: Ready and
  Available copy `status.replicas`, Up to date copies `spec.replicas`, and
  `status.versions` counts the kubelets of the Nodes of `status.nodeRefs`
  (`mp/machinepool_controller_status.go:55-64`, `85-111`). The development
  provider sets the field always: these pools stand for another provider.
- The deprecated `readyReplicas` and `availableReplicas` count the Nodes that
  are ready, all of them here, and `unavailableReplicas`, 0 for each, is left
  out (`mp/machinepool_controller_noderef.go:134-142`). The phase compares
  `spec.replicas` with the first (`mp/machinepool_controller_phases.go:76-106`).
- `ReplicasReady` compares `status.replicas`, that count and the number of
  references, and not `spec.replicas`: it is `True` on every pool that lists a
  provider ID, on those that scale too
  (`mp/machinepool_controller_noderef.go:72-96`, `154-162`).
  `InfrastructureReady` takes the reason of `Ready` of the DevMachinePool,
  `BootstrapReady` none, since the deprecated `Ready` of the KubeadmConfig has
  none, and `Ready` sums the three.
- Every pool asks `v1.37.0` and the default of the webhook for
  `nodeDeletionTimeoutSeconds`. The three of the topology carry its labels, and
  their objects the annotations of the templates that they are clones of; the
  five others were made by a user, and the controller gives them the label of
  the Cluster and an owner reference to it, and to their two objects a
  controller reference to the pool (`mp/machinepool_controller.go:246-263`;
  `mp/machinepool_controller_phases.go:142-153`, `192-203`).

## The pools

| MachinePool              | Asked | Current | Phase        | What it is                                                                       |
| ------------------------ | ----- | ------- | ------------ | -------------------------------------------------------------------------------- |
| `...-scaling-up-k7v2m`   | 5     | 3       | ScalingUp    | Its entry of the topology sets `replicas` 5                                      |
| `...-autoscaled`         | 3     | 4       | Scaling      | `cluster.x-k8s.io/replicas-managed-by`, with the bounds 2 and 6 of an autoscaler |
| `...-two-versions-b5n8k` | 2     | 2       | Running      | One kubelet at `v1.36.4`; its entry of the topology leaves `replicas` unset      |
| `...-many`               | 30    | 30      | Running      | More Nodes than a list shows at once                                             |
| `...-removed-w4f6j`      | 2     | 2       | Deleting     | Of the topology, with no entry in it                                             |
| `...-paused`             | 1     | 1       | Running      | Paused by its own annotation                                                     |
| `...-provisioning`       | 1     | none    | Provisioning | Its bootstrap data is a Secret of a user                                         |
| `...-no-machine-yet`     | 2     | 2       | Running      | Its DevMachinePool names the kind `DevMachine`                                   |

- **The one that is deleting.** The controller of the MachinePool asks for the
  deletion of its two objects in one pass
  (`mp/machinepool_controller.go:317-357`). The finalizer of the DevMachinePool
  holds it, so it carries a `deletionTimestamp`, and the pool keeps the
  counters, the versions and the references that it had: the controller writes
  none of them while it deletes (`mp/machinepool_controller_status.go:37-40`;
  `mp/machinepool_controller_noderef.go:60-63`). Its KubeadmConfig has no
  finalizer, so a real one is gone at once. The set keeps it, not deleting: once
  it is gone the topology controller cannot read the pool, and writes
  `TopologyReconciled` `False` `ReconcileFailed` until the pool is gone
  (`core/reconcilers/topology/cluster/current_state.go:358-392`), which is
  another state of the Cluster.
- **The one that is paused.** `Paused` is `True` with the reason and the message
  of `util/paused/paused.go:93-114`, and everything else is as it was before the
  pause.
- **The one that is provisioning.** Its DevMachinePool is not ready: `Ready`
  `False` `NotReady`, and `ReplicasReady`, which `Ready` sums, `False` with the
  same reason, both with the message "Waiting for the instances of the pool".
  That message and that reason of `ReplicasReady` are made up: the development
  provider writes `ReplicasReady` only once it is `True`, and with it
  `status.initialization.provisioned`, which is not there before
  (`test/infrastructure/docker/reconcilers/backends/docker/dockermachinepool_backend.go:131-138`).
  The controller stops there, before it takes the provider IDs and the replicas
  (`mp/machinepool_controller_phases.go:399-404`), so there is no
  `status.replicas`, no `readyReplicas` and no `availableReplicas`, while
  `upToDateReplicas` copies `spec.replicas`. Once it reaches the workload
  cluster, it finds as many replicas as references and ready Nodes, 0 of each:
  it marks the deprecated `ReplicasReady` `True` and counts no Node, so there is
  no deprecated counter (`mp/machinepool_controller_noderef.go:72-96`).
  `BootstrapReady` is `True` for the Secret of a user
  (`mp/machinepool_controller_phases.go:310-316`).
  - `InfrastructureReady` mirrors `Ready` of the DevMachinePool. That one is a
    condition of today and has no severity, and the mirror adds none
    (`util/conditions/deprecated/v1beta1/unstructured.go:45-76`;
    `util/conditions/deprecated/v1beta1/getter.go:209-234`).
  - The deprecated `Ready` of the pool is `True`. The summary orders the
    conditions by status and severity, a `False` with no severity is in none of
    its cases and comes after a `True`, and the first group decides
    (`util/conditions/deprecated/v1beta1/merge.go:66-82`, `209-231`). P12 of
    SPEC-0010 expected `False` there.
- **The one with no Machine yet.** With a kind set, Ready, Available and Up to
  date count its Machines, 0 of each, and there is no version to report
  (`mp/machinepool_controller_status.go:66-82`;
  `internal/util/version/version.go:65-68`). It alone has the condition
  `MachinesUpToDate`, `True` `NoReplicas`: the controller writes it on a pool
  whose provider keeps Machines, and takes it away from any other
  (`mp/machinepool_controller_status.go:113-145`). The development provider
  counts its own machines as the replicas, so it would never report 2 with none:
  this pool too stands for another provider.

## The Cluster

- The counters of the workers are the sums of the eight, a missing one left out:
  46 desired, 44 replicas, 42 ready, 42 available and 44 up to date, one Node at
  `v1.36.4` and 41 at `v1.37.0`
  (`core/reconcilers/cluster/cluster_controller_status.go:208-232`, `301-308`).
- Its conditions leave the MachinePools out, as in
  `machine-pool-without-machines`: the controller gives them an empty list
  (the same file, `61-90`), so `WorkersAvailable` is `True` `NoWorkers` and no
  condition says that a pool scales.
- `TopologyReconciled` is `False` `ClusterUpgrading` and names the pool of two
  versions: a pool of the topology whose Nodes do not all run the version that
  it asks is one that upgrades (`internal/topology/check/upgrade.go:68-89`;
  `exp/topology/desiredstate/desired_state.go:148-178`;
  `core/reconcilers/topology/cluster/status.go:212-233`, `280-284`). The control
  plane and every pool ask the version of the topology, so there is no plan of
  an upgrade (`exp/topology/desiredstate/upgrade_plan.go:106-109`), and no
  annotation of its step (`desired_state.go:778-794`). `Available` stays `True`
  and repeats the message, as in `upgrading`.
- `spec.topology.workers.machinePools` holds two entries, `scaling-up` and
  `two-versions`, both of the class `default-worker`.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every set
of the fixtures. No real Cluster would have 44 Nodes ready within two minutes of
its creation, nor workers ready before the network of its control plane: the
times are those of `machine-pool-without-machines`, and that of
`MachinesUpToDate` the one of `machine-pools`, with the pools of a user 15
seconds after the Cluster, and the pause and the deletion 3 seconds before the
time of the set. The scripts write the status of the pool that is deleting, and
of its DevMachinePool, before they delete them, so on the cluster of the
definitions its deletion is of the moment of the apply.

The other changes of a capture are those of `machine-pool-without-machines`. A
new capture of `machine-pools` does not change this set: it is written from it
again, in the same way, when the definitions of a new release refuse it.
`pnpm e2e:fixtures:up machine-pool-states` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check machine-pool-states` applies it, reads
it back and compares it with its files.

# A managed topology whose MachineDeployments defer their upgrade, written by hand

A Cluster with a managed topology in an upgrade from `v1.36.4` to `v1.37.0`
that waits for its user (SPEC-0012, P15). The control plane and the first of
its three MachineDeployments are at the version asked. The entry of the second
one carries the annotation that holds the sequence of the upgrade, which
defers its own upgrade and the one of the third. The topology has no
MachinePool. This set is written by hand, and is no capture, as each set of
that point of the spec.

Each status is the one that the controllers of Cluster API `v1.14.4` write for
the state, each condition with its type, status, reason and message as their
code builds them, each counter as it counts them, with the feature gate
`RuntimeSDK` off, which is its default (`feature/feature.go:43-46`, `109`).
The lines named below are those of the sources of that release.

It starts from the set of `healthy`, a Cluster with a managed topology, one
control plane Machine and two workers of a MachineDeployment, at Kubernetes
`v1.37.0`. It takes its objects into the namespace
`freelens-capi-topology-deferred`, with that name in place of
`freelens-capi-healthy` wherever it was, `topology-deferred` in place of
`quick-start` in the names of the class and of its templates, new random parts
in every other name, and every time ten minutes earlier: that is the Cluster
at `v1.36.4`, before its upgrade. It leaves out the ClusterResourceSet of
`healthy`, its binding and the label `cni` of the Cluster that it selects,
since no object shares its name with one of another set (SPEC-0012, P15). It
then changes the objects so:

## The topology

- `spec.topology.version` is `v1.37.0`, and `spec.topology.workers` has three
  entries of the class `default-worker`, `md-0`, `md-1` and `md-2`, of one
  replica each. The metadata of `md-1` carries the annotation
  `topology.cluster.x-k8s.io/hold-upgrade-sequence`
  (`api/core/v1beta2/common_types.go:43-52`) with an empty value, since the
  controller looks for the key alone
  (`exp/topology/desiredstate/desired_state.go:1185-1212`). It takes the
  annotation off those that the MachineDeployment gets
  (`desired_state.go:1041-1047`), so no other object of the set carries it.
- The class sets neither `spec.upgrade` nor `spec.kubernetesVersions`, so an
  upgrade takes one minor at a time (`desired_state.go:122-131`;
  `exp/topology/desiredstate/upgrade_plan.go:330-354`), which is all that this
  one needs.

## The control plane

- The KubeadmControlPlane has done its upgrade: `spec.version` is `v1.37.0`,
  and so is the one entry of `status.versions` and `status.version`
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:147-154`).
  It is not upgrading, since no entry of `status.versions` is below
  `spec.version` (`internal/contract/controlplane.go:295-330`).
- Its one Machine, `...-n4wzk-7bvcm`, is the one that the upgrade made, in the
  place of the first. It joined the control plane: its KubeadmConfig has the
  `joinConfiguration` of the new Machine of `upgrading`, and no
  `initConfiguration`. The annotation
  `machine.cluster.x-k8s.io/certificates-expiry` of that KubeadmConfig is
  written once the Machine has its Node
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:1734-1773`),
  and `status.certificatesExpiryDate` of the Machine is the same time
  (`core/reconcilers/machine/machine_controller_phases.go:401-413`).
- The DevMachineTemplate of the control plane, `...-j6xhp`, has the node image
  of `v1.37.0` and the time of the upgrade: a change of the spec of a template
  makes a new one with a new name
  (`core/reconcilers/topology/cluster/reconcile_state.go:1290-1336`), and the
  controller deletes the old one in the same reconcile
  (`reconcile_state.go:431-441`).
- Every condition of the KubeadmControlPlane has the status, the reason and
  the message of the one of `healthy`; "The times" says which of them the
  upgrade moved. Its deprecated `v1beta1` status has one more,
  `MachinesSpecUpToDate` `True`: the controller writes it when a rollout
  starts, and turns it to `True` after a rollout only if it is there
  (`kubeadmcontrolplane_controller.go:544-552`), so a control plane that never
  had a rollout, as the one of `healthy`, has none.

## The MachineDeployments

- `md-0` has done its upgrade: `spec.template.spec.version`, its MachineSet
  and its Machine are at `v1.37.0`. The controller deletes a MachineSet with
  no replica left once the rollout is complete
  (`core/reconcilers/machinedeployment/machinedeployment_rollout_rollingupdate.go:62-66`;
  `core/reconcilers/machinedeployment/machinedeployment_sync.go:311-360`), and
  the deletion of a MachineSet of a topology deletes the templates that
  nothing else uses
  (`core/reconcilers/topology/machineset/machineset_controller.go:165-206`),
  so the MachineSet and the DevMachineTemplate of `v1.36.4` are gone. The
  annotation of the revision stays `"2"` on the MachineDeployment and on its
  MachineSet (`core/reconcilers/machinedeployment/mdutil/util.go:199-243`).
  The KubeadmConfigTemplate is the first one, since nothing of it depends on
  the version (`reconcile_state.go:1284-1288`).
- `md-1` and `md-2` are as they were made, with their templates, their
  MachineSets, their Machines and the kubelets of their Nodes at `v1.36.4` and
  the revision `"1"`. The first is deferred for the annotation of its entry,
  the second for the annotation of an entry that comes before it
  (`desired_state.go:1191-1201`). A MachineDeployment that is deferred is
  marked as pending too (`desired_state.go:1120-1125`), and the controller
  leaves one that is pending as it is (`reconcile_state.go:726-731`).
- No Machine of theirs is out of date: `UpToDate` compares the MachineSet of a
  Machine with its MachineDeployment, and not with the topology
  (`core/reconcilers/machine/machine_controller_status.go:681-697`). So
  `upToDateReplicas` is 1 on each MachineDeployment, and `RollingOut` `False`.
- Each MachineDeployment, and the MachineSet of each, asks for one replica and
  has one, ready, available and up to date
  (`core/reconcilers/machinedeployment/machinedeployment_status.go:82-100`).
  The annotations of each MachineSet hold 1 replica desired and 2 at most,
  with the surge of 1 (`mdutil/util.go:194-195`).
- The number in the label `machine-template-hash` is the hash of the template of
  each MachineDeployment with its names in this set
  (`core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:235-243`;
  `internal/util/hash/hash.go:27-45`).

## The MachineHealthChecks

- One for the control plane and one for each MachineDeployment, with the name
  of what it checks. Each has one target, its Machine, which is healthy:
  `expectedMachines`, `currentHealthy` and `remediationsAllowed` are 1
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:262-285`,
  `745-754`, `782-794`).

## The Cluster

- `TopologyReconciled` is `False` `MachineDeploymentsUpgradeDeferred`. Its
  message is "Cluster is upgrading to v1.37.0" and one line under it,
  "MachineDeployments ..., ... upgrade to version v1.37.0 deferred using
  defer-upgrade or hold-upgrade-sequence annotations", with the names of
  `md-1` and `md-2` (`core/reconcilers/topology/cluster/status.go:226-233`,
  `262-273`, `317-322`), in the order of the names (`status.go:380-390`). Both
  are pending too, and the list of those pending leaves out the deferred ones
  (`status.go:356-364`): so no hook blocks, the control plane neither starts
  nor runs an upgrade, and no MachineDeployment is upgrading or left as
  pending, which is what the reason asks (`status.go:265-272`).
- The message has no line of the control plane: the control plane is at the
  version asked, so its plan is empty (`upgrade_plan.go:345-347`;
  `status.go:245-250`), and `status.controlPlane` has no `upgradePlan`.
  `status.workers.upgradePlan` is `v1.37.0`, the version asked, since the
  lowest version of a MachineDeployment is `v1.36.4`
  (`upgrade_plan.go:74-103`, `203-233`; `status.go:44-72`).
- The annotation `topology.internal.cluster.x-k8s.io/upgrade-step` is
  `v1.37.0`, the version of the control plane, which with the gate off stays
  as long as a plan is not empty (`desired_state.go:768-784`). With the gate
  off no hook of an upgrade is marked as pending (`desired_state.go:586-594`,
  `672-690`, `701-720`), so there is no annotation
  `runtime.cluster.x-k8s.io/pending-hooks`.
- `Available` stays `True` `Available`: a `TopologyReconciled` `False` for a
  reason other than `ReconcileFailed` and `ClusterClassNotReconciled` is no
  issue but information, and the message of `Available` holds it
  (`core/reconcilers/cluster/cluster_controller_status.go:1152-1156`,
  `1167-1225`).
- Counters: those of the control plane are the ones that the
  KubeadmControlPlane reports (`cluster_controller_status.go:121-175`), and
  those of the workers the sums of the three MachineDeployments, 3 each, with
  two replicas at `v1.36.4` and one at `v1.37.0`
  (`cluster_controller_status.go:240-257`, `303-308`).
- The Cluster is at generation 2, for the change of its version, and its
  conditions were written at that generation, but for `ControlPlaneInitialized`,
  which the controller leaves as it is once it is `True`
  (`cluster_controller_status.go:551-557`). A generation is written as its
  distance from those that the status observed, as in every set, so the
  KubeadmControlPlane and `md-0`, which the upgrade changed too, have none:
  each of their conditions was written at their last one.
- Deprecated `v1beta1` status: `TopologyReconciled` is `False` with the same
  reason and the same message, of severity `Info` (`status.go:309-316`).
  `Ready` stays `True`, since it summarizes `ControlPlaneReady` and
  `InfrastructureReady` alone
  (`core/reconcilers/cluster/cluster_controller.go:230-237`).

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures. The Cluster was made 693 seconds before it, and was whole
at `v1.36.4` from 616 seconds before it. The upgrade was asked 480 seconds
before it, the control plane had done its own 390 seconds before it, and the
first MachineDeployment 340 seconds before it: from there on nothing moves
until the annotation is gone. A condition moves its time only when its status
changes (`util/conditions/setter.go:58-64`), and a deprecated one also when
its reason, its severity or its message does
(`util/conditions/deprecated/v1beta1/setter.go:37-62`). So:

- `TopologyReconciled` is `False` from the start of the upgrade, and its
  deprecated counterpart has the time of the last change of the message, when
  the rollout of `md-0` ended.
- The new control plane Machine has the times of the one of `healthy`, from
  its creation one second after the upgrade was asked. The first one was
  deleted once the new one was ready, and gone about 30 seconds later. A control
  plane Machine that is deleting reports its etcd member and its Pods as not
  healthy (`controlplane/kubeadm/pkg/workload_cluster_conditions.go:112-122`,
  `554-580`), so `EtcdClusterHealthy`, `ControlPlaneComponentsHealthy`,
  `MachinesReady` and `MachinesUpToDate` of the KubeadmControlPlane,
  `RollingOut`, `ScalingDown`, and the deprecated ones that follow the
  Machines are of the moment at which it was gone. `Available` needs a quorum
  of the etcd members, two of two while both are there
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:712-729`),
  so it is of the moment at which the member of the first Machine was removed,
  and `Available` and `ControlPlaneAvailable` of the Cluster follow it by a
  second.
- The rollout of `md-0` starts two seconds after the one of the control plane
  ended. Its new Machine takes each step as long after its creation as the
  Machines of `upgrading` and `rolling-out` that joined a running Cluster did.
  `Available` of `md-0`, and so `WorkersAvailable` of the Cluster, did not
  move, since the rollout never goes below one available replica.
- `md-1` and `md-2` have the times of the two workers of `healthy`, one each.

What no code derives is made up: the addresses, the hash of the certificate
of the Cluster and the identifiers of the machines.

The other changes of a capture are those of `healthy`: what the API server
adds is left out, the kernel and the boot of each Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, with no
swap, the capacity of each machine template is `cpu: "4"` and `memory: 8Gi`,
and what SPEC-0001 A3 forbids showing is not there. A new capture of `healthy`
does not change this set. `pnpm e2e:fixtures:up topology-deferred` applies it
to the cluster of the definitions, and
`pnpm e2e:fixtures:check topology-deferred` applies it, reads it back and
compares it with its files.

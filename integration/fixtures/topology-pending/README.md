# A managed topology of five MachineDeployments pending an upgrade, written by hand

A Cluster with a managed topology that has just started an upgrade from
`v1.36.4` to `v1.37.0` (SPEC-0012, P15): its control plane is rolling out the
new version, and its five MachineDeployments wait for it. The message of the
topology names three of them and counts the other two. This set is written by
hand, and is no capture, as each set of that point of the spec.

Each status is the one that the controllers of Cluster API `v1.14.4` write for
the state, each condition with its type, status, reason and message as their
code builds them, each counter as it counts them, with the feature gate
`RuntimeSDK` off, which is its default (`feature/feature.go:43-46`, `109`).
The lines named below are those of the sources of that release.

It starts from the set of `upgrading`, a Cluster with a managed topology at
the same moment of the same upgrade, with the old control plane Machine, the
new one, which has no Node yet, and one worker of a MachineDeployment. It
takes its objects into the namespace `freelens-capi-topology-pending`, with
that name in place of `freelens-capi-upgrading` wherever it was,
`topology-pending` in place of `quick-start` in the names of the class and of
its templates, and new random parts in every other name. It leaves out the
ClusterResourceSet of `upgrading`, its binding and the label `cni` of the
Cluster that it selects, since no object shares its name with one of another
set (SPEC-0012, P15). It then changes the objects so:

## The five MachineDeployments

- `spec.topology.workers` has five entries of the class `default-worker`,
  `md-0` to `md-4`, of one replica each, and no MachinePool. Each entry has
  the objects that the one of `upgrading` has, under names, addresses and
  identifiers of its own: a MachineDeployment, its MachineSet, its Machine with
  the DevMachine and the KubeadmConfig, its KubeadmConfigTemplate, its
  DevMachineTemplate and its MachineHealthCheck.
- Every one of these is at `v1.36.4`: the version of each MachineDeployment,
  of its MachineSet and of its Machine, the kubelet of its Node and the image
  of its DevMachineTemplate. The controller marks a MachineDeployment as
  pending while the control plane is not stable
  (`exp/topology/desiredstate/desired_state.go:1145-1151`), and leaves one
  that is pending as it is
  (`core/reconcilers/topology/cluster/reconcile_state.go:726-731`). So the
  status of each is the one of a MachineDeployment that nothing changes: one
  replica, ready, available and up to date, as the one of `upgrading`
  (`core/reconcilers/machinedeployment/machinedeployment_status.go:82-100`).
- Each MachineHealthCheck of a MachineDeployment has one target, its Machine,
  and `expectedMachines`, `currentHealthy` and `remediationsAllowed` 1.
- The number in the label `machine-template-hash` is the hash of the template of
  each MachineDeployment with its names in this set
  (`core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:235-243`;
  `internal/util/hash/hash.go:27-45`).

## The control plane

- The KubeadmControlPlane asks `v1.37.0` and its `status.versions` has one
  Machine at `v1.36.4`, `...-w9tbc-k2mzt`, and one at `v1.37.0`,
  `...-w9tbc-h7qnf`
  (`controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:147-154`):
  it is upgrading, since the first version is below the one asked
  (`internal/contract/controlplane.go:295-330`). Every status, reason, counter
  and message of it and of its two Machines is the one that `upgrading` holds,
  with the names of this set in the messages.
- `...-w9tbc-k2mzt` is a clone of a DevMachineTemplate that is not in the set,
  `...-s4jvx`, as in `upgrading`: the topology controller makes a new template
  for the new version, `...-l8dkr`, and deletes the old one in the same
  reconcile (`reconcile_state.go:362-383`, `431-441`).
- The MachineHealthCheck of the control plane expects two Machines and has one
  healthy, the old one, so one remediation is allowed
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:745-754`,
  `782-794`). The new one is neither healthy nor marked: it has no Node, and
  the 600 seconds of `nodeStartupTimeoutSeconds` did not pass
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:215-242`).

## The Cluster

- `TopologyReconciled` is `False` `ClusterUpgrading`. Its message is "Cluster
  is upgrading to v1.37.0" and two lines under it
  (`core/reconcilers/topology/cluster/status.go:226-260`):
  "KubeadmControlPlane upgrading to version v1.37.0", and "MachineDeployments
  ..., ..., ..., ... (2 more) pending upgrade to version v1.37.0", with the
  names of the first three in the order of the names, `md-0`, `md-1` and
  `md-2`, since a list of more than three names is cut there and counts the
  rest (`status.go:380-390`).
- The control plane is at the version asked in its `spec.version`, so its plan
  is empty (`exp/topology/desiredstate/upgrade_plan.go:345-347`) and
  `status.controlPlane` has no `upgradePlan`. `status.workers.upgradePlan` is
  `v1.37.0`, the version asked, since the lowest version of a
  MachineDeployment is `v1.36.4` (`upgrade_plan.go:74-103`, `203-233`;
  `status.go:44-72`).
- The annotation `topology.internal.cluster.x-k8s.io/upgrade-step` is
  `v1.37.0`, the version that the control plane asks, which with the gate off
  stays as long as a plan is not empty (`desired_state.go:768-784`). With the
  gate off no hook of an upgrade is marked as pending
  (`desired_state.go:586-594`, `672-690`, `701-720`), so there is no
  annotation `runtime.cluster.x-k8s.io/pending-hooks`.
- `Available` stays `True` `Available`: a `TopologyReconciled` `False` for a
  reason other than `ReconcileFailed` and `ClusterClassNotReconciled` is no
  issue but information, and the message of `Available` holds it under the one
  of the control plane
  (`core/reconcilers/cluster/cluster_controller_status.go:1152-1156`,
  `1167-1225`).
- The counters of the workers are the sums of the five MachineDeployments, 5
  each, all at `v1.36.4` (`cluster_controller_status.go:240-257`, `303-308`).
- The Cluster is at generation 2, for the change of its version, with every
  `observedGeneration` as in `upgrading`.
- Deprecated `v1beta1` status: `TopologyReconciled` is `False` with the same
  reason and the same message, of severity `Info` (`status.go:309-316`). The
  rest is the one of `upgrading`.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures. The times of the upgrade, which starts 20 seconds before
it, are those of `upgrading`. Every time before the upgrade is ten minutes
earlier than there, the expiry of the certificates of the old control plane
Machine with them, so that the Cluster was whole at `v1.36.4` for ten minutes
before its upgrade. The times of the upgrade did not move with them: a control
plane Machine with no Node ten minutes after its infrastructure is ready is
one that its MachineHealthCheck marks as unhealthy
(`machinehealthcheck_targets.go:215-242`), which is another state.

The five MachineDeployments have the same times, those of the one of
`upgrading`, since the controller makes them in one reconcile; the Machines of
a real project would be ready some seconds apart.

What no code derives is made up: the addresses, the hash of the certificate
of the Cluster and the identifiers of the machines.

The other changes of a capture are those of `upgrading`: what the API server
adds is left out, the kernel and the boot of each Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, with no
swap, the capacity of each machine template is `cpu: "4"` and `memory: 8Gi`,
and what SPEC-0001 A3 forbids showing is not there. A new capture of
`upgrading` does not change this set. `pnpm e2e:fixtures:up topology-pending`
applies it to the cluster of the definitions, and
`pnpm e2e:fixtures:check topology-pending` applies it, reads it back and
compares it with its files.

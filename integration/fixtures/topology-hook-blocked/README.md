# A managed topology whose upgrade a hook blocks, written by hand

A Cluster whose topology asks for Kubernetes `v1.37.0` while its control plane
Machine and its worker are at `v1.36.4`: an annotation of the Cluster blocks
`BeforeClusterUpgrade`, the hook that the topology controller calls before an
upgrade, so no part takes the new version (SPEC-0012, P15). The state lasts
until someone removes the annotation. This set is written by hand, and is no
capture: the controller calls that hook when the feature gate `RuntimeSDK` is on
(`exp/topology/desiredstate/desired_state.go:672-682`), as it is in the state of
this set, and the real project of the scripts ran with that gate off, its
default (`feature/feature.go:109`), when the set was written (SPEC-0002, "Notes
and deviations").

Each status is the one that the controllers of Cluster API `v1.14.4` write for
the state, each condition with its type, status, reason and message as their
code builds them, each counter as it counts them. The lines named below are
those of the sources of that release; `topology/` is
`core/reconcilers/topology/cluster/` and `md/` is
`core/reconcilers/machinedeployment/`.

It starts from the set of `healthy`, a Cluster with a managed topology, one
control plane Machine and two workers of a MachineDeployment, at Kubernetes
`v1.37.0`. It takes its objects into the namespace
`freelens-capi-topology-hook-blocked`, with that name in place of
`freelens-capi-healthy` and `topology-hook-blocked` in place of `quick-start`,
the name of the class, wherever they were, new random parts in the names that a
controller generates, and every time ten minutes earlier. It changes the objects
so:

## One worker, and no ClusterResourceSet

- The first of the two workers to be ready is left out, with its DevMachine and
  its KubeadmConfig: the times of the other are the ones that the MachineSet,
  the MachineDeployment and the Cluster have for their workers. The topology,
  the MachineDeployment and the MachineSet ask for one replica, and their
  counters are 1, as are those of `status.workers` of the Cluster. The
  MachineSet carries `machinedeployment.clusters.x-k8s.io/desired-replicas` 1
  and `machinedeployment.clusters.x-k8s.io/max-replicas` 2, its replica and the
  surge of one more (`md/mdutil/util.go:194-195`).
- The MachineHealthCheck of the workers has one target: `expectedMachines` and
  `currentHealthy` are 1
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:269`,
  `285`), and `remediationsAllowed` is 1, the 100 percent of its default with no
  Machine unhealthy (`machinehealthcheck_controller.go:745-753`, `782-794`).
- The number in the label `machine-template-hash` is the hash of the template of
  the MachineDeployment with its names in this set
  (`md/machinedeployment_rollout_planner.go:235-243`;
  `internal/util/hash/hash.go:27-45`).
- The ClusterResourceSet `cni-kindnet`, its binding and the label `cni` of the
  Cluster that it selected are left out, so that no name of an object is shared
  with another set.

## The version

- `spec.topology.version` is `v1.37.0` and `metadata.generation` 2: someone
  changed the version from `v1.36.4`, at which every part still is. The
  KubeadmControlPlane, the MachineDeployment, the MachineSet and the Machines
  ask for it, the kubelet of each Node reports it, the `versions` in the status
  of each of the first three, and the two in that of the Cluster, hold it for
  one replica, and `kindest/node:v1.36.4` is the image of the DevMachines and of
  their templates. The set `upgrading` starts from that version too.
- The webhook takes such a change, of one minor, when the control plane and the
  MachineDeployments are at the version before and in no upgrade
  (`core/webhooks/admission/cluster.go:431-496`, `498-537`, `539-588`).

## The hook

- The Cluster carries the annotation
  `before-upgrade.hook.cluster.cluster.x-k8s.io/maintenance-window`, with an
  empty value. A user sets such an annotation on a Cluster, under that prefix
  (`api/core/v1beta2/common_types.go:214-219`;
  `docs/book/src/reference/api/labels-and-annotations.md:23`); the name after
  the slash is made up. The controller looks at its key alone: that the
  annotation is set is the answer of the hook, given before the controller looks
  for an extension (`exp/topology/desiredstate/lifecycle_hooks.go:42-73`), so
  the set needs no ExtensionConfig, and holds none.
- `runtime.cluster.x-k8s.io/pending-hooks` is not there. The controller tracks
  `AfterClusterUpgrade` once the hook before the upgrade no longer blocks
  (`desired_state.go:684-690`), and it has removed
  `AfterControlPlaneInitialized`, which it tracks from the creation of a
  Cluster, once the control plane was initialized
  (`topology/reconcile_state.go:186-211`; `internal/hooks/tracking.go:95-128`).
- `topology.internal.cluster.x-k8s.io/upgrade-step` is not there either: with
  the gate on, the controller writes it while `AfterClusterUpgrade` is tracked,
  and with the gate off while there is a plan, as on the Cluster of `upgrading`
  (`desired_state.go:768-784`).

## The Cluster

- `status.controlPlane.upgradePlan` and `status.workers.upgradePlan` hold
  `v1.37.0` (`topology/status.go:44-72`). The class lists no versions and names
  no extension that plans an upgrade, so the plan of the control plane is the
  version asked, one minor away (`desired_state.go:121-135`;
  `exp/topology/desiredstate/upgrade_plan.go:330-354`), and that of the workers
  defaults to it (`upgrade_plan.go:213-233`).
- `TopologyReconciled` is `False` `ClusterUpgrading`, with a message of four
  lines (`topology/status.go:212-260`): the version asked; the hook that blocks,
  with its answer (`exp/topology/scope/hookresponsetracker.go:83-106`); the
  KubeadmControlPlane pending its upgrade (`desired_state.go:551-558`); and the
  MachineDeployment pending its own, since a control plane that waits for its
  upgrade is not stable (`desired_state.go:1145-1151`;
  `exp/topology/scope/upgradetracker.go:226-251`). The deprecated
  `TopologyReconciled` is `False` `ClusterUpgrading`, with the severity `Info`
  and the same message (`topology/status.go:309-316`).
- `Available` stays `True`, with that message nested after its type:
  `ClusterUpgrading` counts as information for that summary
  (`core/reconcilers/cluster/cluster_controller_status.go:1152-1156`,
  `1167-1225`), which keeps the message of such a condition while it is `True`
  (`util/conditions/merge_strategies.go:356-388`, `559-596`).
- Each condition of the Cluster has `observedGeneration` 2
  (`util/conditions/setter.go:83-85`), but for `ControlPlaneInitialized`, which
  keeps 1, since the controller does not set it again once it is `True`
  (`cluster_controller_status.go:551-557`). `RollingOut`, `ScalingUp` and
  `ScalingDown` are `False` as on `healthy`: no part has started the upgrade.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every set
of the fixtures: the objects of `healthy` ten minutes earlier, the Cluster
created 693 seconds before it and the last condition of its Machines set 603
seconds before it; the version asked 210 seconds before it, the time of
`TopologyReconciled`, with the annotation there already. `Available` keeps its
time, 616 seconds before, since its status did not change
(`util/conditions/setter.go:58-64`). The answer of the hook asks for another
reconcile after 20 minutes (`lifecycle_hooks.go:55-66`;
`topology/cluster_controller.go:410-414`); while the annotation is there, a
reconcile writes the same again. On the cluster of the definitions the API
server writes the creation of every object at the apply.

The other changes of a capture are those of `healthy`: what the API server adds
is left out, the kernel and the boot of each Node are `6.12.0-test-environment`
and `00000000-0000-4000-8000-000000000000`, with no swap, the capacity of each
machine template is `cpu: "4"` and `memory: 8Gi`, and what SPEC-0001 A3 forbids
showing is not there. A new capture of `healthy` does not change this set.
`pnpm e2e:fixtures:up topology-hook-blocked` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check topology-hook-blocked` applies it,
reads it back and compares it with its files.

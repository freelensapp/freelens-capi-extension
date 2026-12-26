# A managed topology whose ClusterClass is in another namespace, written by hand

One Cluster at rest, at `v1.37.0`, whose `spec.topology.classRef` names the
ClusterClass `topology-full` in the namespace `freelens-capi-topology-states`
(SPEC-0012, P15). With no `classRef.namespace` the class would be one of the
namespace of the Cluster (`api/core/v1beta2/cluster_types.go:1710-1718`;
SPEC-0012, fact 8). The class and the templates that it names are in the set
`topology-states`, and none of them is in this folder, so a view reads the class
where that set is there too. This set is written by hand, and is no capture.

Each status is the one that the controllers of Cluster API `v1.14.4` write for
the state, each condition with its type, status, reason and message as their
code builds them, each counter as it counts them, with the two feature gates on
that the class asks for, as in `topology-states`: `RuntimeSDK` and
`MachineTaintPropagation` (`feature/feature.go:43-46`, `88-91`, `109-111`;
`internal/util/taints/validation.go:33-37`).

The lines named below are those of the sources of that release, with these short
forms: `cluster/` is `core/reconcilers/cluster/`, `desired/` is
`exp/topology/desiredstate/`, `md/` is `core/reconcilers/machinedeployment/`,
`mhc/` is `core/reconcilers/machinehealthcheck/` and `topology/` is
`core/reconcilers/topology/cluster/`.

It starts from the set of `healthy`, a Cluster with a managed topology, one
control plane Machine and two workers of a MachineDeployment. It takes its
objects into the namespace `freelens-capi-topology-shared-class`, with that name
in place of `freelens-capi-healthy`, new random parts in the names that a
controller generates, and every time ten minutes earlier. It changes the objects
so:

## One worker, and no ClusterResourceSet

- The first of the two workers to be ready is left out, with its DevMachine and
  its KubeadmConfig. The topology, the MachineDeployment and the MachineSet ask
  for one replica, and their counters are 1, as are those of `status.workers` of
  the Cluster. The MachineSet carries
  `machinedeployment.clusters.x-k8s.io/desired-replicas` 1 and
  `machinedeployment.clusters.x-k8s.io/max-replicas` 2, its replica and the
  surge of one more (`md/mdutil/util.go:194-195`).
- The number in the label `machine-template-hash` is the hash of the template of
  the MachineDeployment with its names in this set
  (`md/machinedeployment_rollout_planner.go:235-243`;
  `internal/util/hash/hash.go:27-45`).
- The ClusterResourceSet `cni-kindnet`, its binding and the label `cni` of the
  Cluster that it selected are left out, so that no name of an object is shared
  with another set.

## What the class gives

- The topology controller makes the control plane, the infrastructure cluster
  and a copy of each other template in the namespace of the Cluster. Each names
  the template of the class in `cluster.x-k8s.io/cloned-from-name`, and not the
  namespace of that template (`desired/desired_state.go:1556-1598`,
  `1600-1662`): in this set `classRef` alone names the namespace of the class.
- `md-0` is of the class of workers `default-worker`. The class sets labels and
  annotations, readiness gates, taints and timeouts for the control plane and
  for those workers, and for the workers also `minReadySeconds`, a failure
  domain, the order in which Machines are deleted and the strategy. Each is on
  the objects that have a field for it: the KubeadmControlPlane and its Machine,
  the MachineDeployment, its MachineSet and its Machine
  (`desired/desired_state.go:409-425`, `444-519`, `916-1033`, `1041-1064`).
- The topology sets four of the variables of the class, and leaves out the two
  others, `maintenance` and `auditLevel`, which are optional. `nodeBanner` is
  false, so the patch `node-banner`, whose `enabledIf` reads it, writes nothing,
  and no object has `preKubeadmCommands`. The patch `infrastructure` writes the
  port of the endpoint of the DevCluster and the `bootstrapTimeout` of the
  DevMachineTemplate of `md-0`.
- The set holds none of the texts that no view may show (SPEC-0012, "Safety"),
  which are those of the class and of the Cluster of `topology-states`.

## The Cluster

- It has a gate of its own in `spec.availabilityGates`,
  `example.com/NetworkReady`, so `Available` reads that condition and not the
  gate of the class (`cluster/cluster_controller_status.go:1181-1184`). The gate
  of the class is `example.com/BackupsReady`, a condition that this Cluster does
  not have.
- `TopologyReconciled` is `True` `ReconcileSucceeded` since the Cluster was made
  (`topology/status.go:326-336`), and nothing is left to upgrade: `v1.37.0` is
  the last version that the class lists, and the status has no `upgradePlan`
  (`44-72`).

## The MachineHealthChecks

- They are made from the checks of the class, one for the control plane and one
  for `md-0` (`desired/desired_state.go:1079-1089`, `1665-1695`). The first
  allows 1 remediation. The second allows none: its limit is 50%, and half of
  one Machine is rounded down to 0
  (`mhc/machinehealthcheck_controller.go:745-754`, `782-788`).
- `RemediationAllowed` is `True` on both all the same, since it compares the
  Machines that are not healthy with that limit: 0 is not above 0. On that of
  `md-0` it is so from the moment at which its Machine was healthy.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every set
of the fixtures: the objects of `healthy` ten minutes earlier, the Cluster
created 693 seconds before it and the last condition of its Machines set 603
seconds before it. The worker is available 10 seconds after it is ready, for the
`minReadySeconds` of the class, and the MachineDeployment and the Cluster a
second after that. No status has changed in the ten minutes before the time of
the set: a condition keeps its time while its status is the same
(`util/conditions/setter.go:58-64`), a deprecated one while nothing of it
changes (`util/conditions/deprecated/v1beta1/setter.go:37-62`). On the cluster
of the definitions the API server writes the creation of every object at the
apply.

What no code derives is made up: the addresses, the hash of the certificate of
the Cluster, the identifiers of the machines and of the Nodes, and the
conditions of the gates, whose types start with `example.com/`.

The other changes of a capture are those of `healthy`: what the API server adds
is left out, the kernel and the boot of each Node are `6.12.0-test-environment`
and `00000000-0000-4000-8000-000000000000`, with no swap, the capacity of each
machine template is `cpu: "4"` and `memory: 8Gi`, and what SPEC-0001 A3 forbids
showing is not there. A new capture of `healthy` does not change this set.
`pnpm e2e:fixtures:up topology-shared-class` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check topology-shared-class` applies it,
reads it back and compares it with its files.

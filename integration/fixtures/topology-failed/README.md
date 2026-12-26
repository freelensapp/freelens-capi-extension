# A managed topology whose reconcile fails for its ClusterClass, written by hand

A Cluster whose ClusterClass was changed to name a template that does not exist.
The reconcile of the class fails on that template, so its
`status.observedGeneration` stays behind its generation, and the reconcile of
the topology of the Cluster fails on that difference (SPEC-0012, P15), while the
control plane Machine and the worker of the Cluster stay as they were. The state
lasts until someone creates the template or corrects the class. This set is
written by hand, and is no capture.

Each status is the one that the controllers of Cluster API `v1.14.4` write for
the state, each condition with its type, status, reason and message as their
code builds them, each counter as it counts them. The lines named below are
those of the sources of that release; `topology/` is
`core/reconcilers/topology/cluster/` and `md/` is
`core/reconcilers/machinedeployment/`.

It starts from the set of `healthy`, a Cluster with a managed topology, one
control plane Machine and two workers of a MachineDeployment, at Kubernetes
`v1.37.0`. It takes its objects into the namespace
`freelens-capi-topology-failed`, with that name in place of
`freelens-capi-healthy` and `topology-failed` in place of `quick-start`, the
name of the class, wherever they were, new random parts in the names that a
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

## The ClusterClass

- `metadata.generation` is 2: its class of MachineDeployments, `default-worker`,
  names the DevMachineTemplate
  `topology-failed-default-worker-machinetemplate-missing`, which is in no file
  of the set. The webhook compares the group and the kind of the new reference
  with those of the old one, and does not look for the template
  (`core/webhooks/admission/clusterclass.go:139-142`;
  `internal/topology/check/compatibility.go:87-110`, `204-224`).
- `RefVersionsUpToDate` is `Unknown` `InternalError`, "Please check controller
  logs for errors", and so is its deprecated condition, with no severity
  (`core/reconcilers/clusterclass/clusterclass_controller_status.go:36-50`;
  `util/conditions/deprecated/v1beta1/setter.go:166-174`): one of the references
  was not found
  (`core/reconcilers/clusterclass/clusterclass_controller.go:248-254`,
  `269-273`, `448-453`). The error that names the template goes to the logs of
  the controller, and no object carries it.
- `VariablesReady` is `True` as before: the reconcile runs the phase of the
  variables after one that failed too (`clusterclass_controller.go:159-188`).
- `status.observedGeneration` is 1 as before: the controller writes it when no
  phase failed (`clusterclass_controller.go:149-152`). The conditions have
  `observedGeneration` 2, the generation that the controller read when it set
  them (`util/conditions/setter.go:83-85`; `util/paused/paused.go:69-74`).
- The template that the class named before,
  `topology-failed-default-worker-machinetemplate`, is still there, with its
  owner reference to the class: the controller gives that reference to each
  template that the class names, and removes it from none
  (`clusterclass_controller.go:448-475`). The DevMachineTemplate of the
  MachineDeployment, made from it, names it in
  `cluster.x-k8s.io/cloned-from-name`.

## The Cluster

- `TopologyReconciled` is `False` `ReconcileFailed`, "ClusterClass is not
  successfully reconciled: ClusterClass.status.observedGeneration must be 2, but
  is 1". The topology controller tests `VariablesReady` of the class first,
  which is `True`, then its generation, and ends the reconcile with that error
  (`topology/cluster_controller.go:343-353`), the message of the condition
  (`topology/status.go:112-132`). `ClusterClassNotReconciled`, the reason for
  the same difference after a reconcile with no error, is tested later
  (`topology/status.go:157-178`). The deprecated `TopologyReconciled` is `False`
  `TopologyReconcileFailed`, with the severity `Error` and the same message
  (`api/core/v1beta2/v1beta1_condition_consts.go:299-301`).
- `Available` is `False` `NotAvailable`, with the message of
  `TopologyReconciled` after its type: that condition is an issue of the summary
  when it is `False` for `ReconcileFailed` or `ClusterClassNotReconciled`, and
  counts as information when it is `False` for another reason
  (`core/reconcilers/cluster/cluster_controller_status.go:1152-1156`,
  `1167-1225`; `util/conditions/merge_strategies.go:356-388`). The deprecated
  `Ready` stays `True`: it sums up `ControlPlaneReady` and `InfrastructureReady`
  (`core/reconcilers/cluster/cluster_controller.go:230-237`).
- The generation of the Cluster is 1, since nobody changed it, and its status
  has no `upgradePlan`: a reconcile that fails before it computes the plan keeps
  the one that is there (`topology/status.go:44-49`), and there was none.

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every set
of the fixtures: the objects of `healthy` ten minutes earlier, the Cluster
created 693 seconds before it and the last condition of its Machines set 603
seconds before it; the change of the class 160 seconds before it. The set gives
that second to the conditions that the change moves, `RefVersionsUpToDate` of
the class and `TopologyReconciled` and `Available` of the Cluster, since a
change of a class starts a reconcile of each Cluster that names it
(`topology/cluster_controller.go:488-514`). Each reconcile after that fails in
the same way and moves no time: a condition keeps its time while its status is
the same (`util/conditions/setter.go:58-64`), a deprecated one while nothing of
it changes (`util/conditions/deprecated/v1beta1/setter.go:37-62`). On the
cluster of the definitions the API server writes the creation of every object at
the apply.

The other changes of a capture are those of `healthy`: what the API server adds
is left out, the kernel and the boot of each Node are `6.12.0-test-environment`
and `00000000-0000-4000-8000-000000000000`, with no swap, the capacity of each
machine template is `cpu: "4"` and `memory: 8Gi`, and what SPEC-0001 A3 forbids
showing is not there. A new capture of `healthy` does not change this set.
`pnpm e2e:fixtures:up topology-failed` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check topology-failed` applies it, reads it
back and compares it with its files.

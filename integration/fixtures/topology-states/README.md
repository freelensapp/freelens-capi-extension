# The states of a ClusterClass, and a managed topology in an upgrade of two steps, written by hand

Five ClusterClasses, each in a state of its own, and one Cluster of the first of
them in an upgrade of two steps, from `v1.35.2` through `v1.36.4` to `v1.37.0`
(SPEC-0012, P15). Its control plane has taken the first step and waits for the
workers to take it: a MachineDeployment and a MachinePool are taking it, and a
second MachineDeployment defers it. This set is written by hand, and is no
capture: the real project of the test environment runs without the feature
`RuntimeSDK`, and the workers of an upgrade of two minors take the version
between only where an extension plans it for them (SPEC-0012, fact 13).

Each status is the one that the controllers of Cluster API `v1.14.4` write for
the state, each condition with its type, status, reason and message as their
code builds them, each counter as it counts them, with two feature gates on that
are off by default: `RuntimeSDK`, for the handlers that the classes name, and
`MachineTaintPropagation`, without which the webhooks refuse the taints of a
class (`feature/feature.go:43-46`, `88-91`, `109-111`;
`internal/util/taints/validation.go:33-37`). One object is not of that release:
the DevMachinePool, whose status is the one that the development provider of
`v1.15.1` writes, since the definition of that release has no `status.ready`,
which `v1.14.4` writes, and the API server refuses it ("The MachinePool").

The lines named below are those of the sources of that release, with these short
forms: `class/` is `core/reconcilers/clusterclass/`, `cluster/` is
`core/reconcilers/cluster/`, `desired/` is `exp/topology/desiredstate/`,
`docker/` is `test/infrastructure/docker/internal/controllers/backends/docker/`,
`kcp/` is `controlplane/kubeadm/`, `machine/` is `core/reconcilers/machine/`,
`md/` is `core/reconcilers/machinedeployment/`, `mhc/` is
`core/reconcilers/machinehealthcheck/`, `ms/` is `core/reconcilers/machineset/`,
`pool/` is `core/reconcilers/machinepool/` and `topology/` is
`core/reconcilers/topology/cluster/`.

The objects have the shape of those of `healthy`, `rolling-out`, `upgrading`,
`machine-pools` and `machine-states`, in the namespace
`freelens-capi-topology-states`. The ClusterResourceSet of `healthy`, its
binding and the label `cni` of the Cluster that it selects are left out, so that
no name of an object is shared with another set.

## The classes

- The classes name the same templates, `topology-full-...`, which are in the set
  once. A template has one owner reference for each class that names it, none of
  them a controller (`class/clusterclass_controller.go:448-474`). Two templates
  have one class alone: the DevMachinePoolTemplate, of `topology-full`, and the
  KubeadmControlPlaneTemplate `topology-old-reference-control-plane`, of
  `topology-old-reference`.
- `topology-full` sets every row that the details of a class show. It names a
  handler for the plan of an upgrade and lists three versions, of which the
  handler comes first (`desired/desired_state.go:121-131`). Its naming templates
  are the defaults of the release written out (`desired/desired_state.go:244`,
  `342`, `991`, `1348`), so the names of the objects are the usual ones.
- It has three patches: `node-banner`, whose `enabledIf` holds while the
  variable `nodeBanner` is true, `infrastructure`, which has none, and
  `audit-policy`, an external one. The selectors of the first two take the
  control plane, the infrastructure cluster, the classes of MachineDeployments,
  by their names and by `*`, and the class of MachinePools.
- Its class `batch-worker` names a remediation template of a made-up group,
  `remediation.example.com`. No definition of the test environment has that
  kind, so the set has no such object, and the class controller looks for the
  other templates alone (`class/clusterclass_controller.go:210-222`).
- Its status is current. It lists the variables in the order of their names,
  each with one definition, `inline` or the name of the patch that gives it
  (`class/clusterclass_controller.go:279-352`, `370-382`): `auditLevel`, which
  the spec does not define, comes from `audit-policy`.
- `topology-conflict` has `VariablesReady` `False` `VariableDiscoveryFailed`,
  "VariableDiscovery failed: the following variables have conflicting schemas:
  clusterSize,networkMode" (`class/clusterclass_controller.go:354-365`;
  `class/clusterclass_controller_status.go:87-102`). Each of the two has a
  definition of the spec and another of the patch `sizing`, and
  `definitionsConflict` true (`class/clusterclass_controller.go:384-405`). The
  controller writes the variables before it looks for a conflict (`342-352`), so
  the status holds what that discovery found, `storageClass` among them, which
  the patch alone defines. `status.observedGeneration` is 1, the generation of
  the class: its first discovery found no conflict, and the extension has
  answered with other schemas since.
- `topology-call-failed` has the same reason for a call that failed, the one of
  the patch `placement`, whose extension answered with the status code 503
  (`class/clusterclass_controller.go:304-309`, `335-340`;
  `internal/runtime/client/client.go:492`, `705-707`). The controller leaves the
  variables as they are then, so the status keeps those of an earlier discovery:
  `zoneCount`, `rackAffinity`, which the patch defines, and `legacyRegistry`,
  which the spec no longer defines. The generation is 2, for the change that
  took that variable away, and `status.observedGeneration` is 1, since the
  controller moves it when no phase failed
  (`class/clusterclass_controller.go:149-152`), while the conditions have the
  generation that it read, 2.
- On both, the deprecated `VariablesReconciled` is `False` with the same reason
  and the same message, of severity `Error`
  (`class/clusterclass_controller_status.go:89-94`).
- `topology-old-reference` names its KubeadmControlPlaneTemplate at
  `controlplane.cluster.x-k8s.io/v1beta1`. `RefVersionsUpToDate` is `False`
  `RefVersionsNotUpToDate`, with one line for that template, and its deprecated
  condition is `False` `OutdatedRefVersions`, of severity `Warning`
  (`class/clusterclass_controller.go:256-267`;
  `class/clusterclass_controller_status.go:52-75`).
- `topology-older-generation` has the generation 2, and its whole status, the
  conditions too, was written at 1: the moment before the controller reads the
  change of `spec.kubernetesVersions`.

## The texts that no view may show

`topology-full` and the Cluster carry fifteen texts that say where they are,
each `never-shown-` with the name of its place (SPEC-0012, "Safety"). A case of
`test/environment.test.ts` finds each at its place:

- On the variable `registryMirror`: the description of its schema, its default,
  its example, its rule of validation, the message of that rule, and one text in
  its two blocks of metadata, `x-metadata` and `deprecatedV1Beta1Metadata`. On
  `nodeProfile`: an entry of its enum. The status of the class repeats them,
  since the controller copies the schema and the deprecated metadata of each
  variable (`class/clusterclass_controller.go:370-382`).
- On the patch `node-banner`: its description, its `enabledIf`, a value and a
  template. On `audit-policy`: the name of its handlers, and a setting.
- On the Cluster: the value of `registryMirror`, and its override for `md-0`.

What `node-banner` writes is on objects of the topology too: the value in
`preKubeadmCommands` of the KubeadmControlPlane and of the KubeadmConfig of its
Machine, the template in those of the KubeadmConfigTemplates of `md-0` and
`md-1` and of the KubeadmConfigs of their Machines. The KubeadmConfig of the
MachinePool has neither, since no selector of the patch takes its class.

## The control plane

- `spec.version` is `v1.36.4`, and so is the one entry of `status.versions`: the
  KubeadmControlPlane is not upgrading, since `spec.version` is above no entry
  (`internal/contract/controlplane.go:295-330`). It stays at that version while
  the first one of the plan of the workers is its own
  (`desired/desired_state.go:624-636`).
- The rows of the class are on it: labels and annotations, readiness gates,
  taints and timeouts (`desired/desired_state.go:409-425`, `444-519`). They are
  on its Machine too, whose gates of the control plane come before the one of
  the class (`kcp/pkg/desiredstate/desired_state.go:133-197`, `324-340`).
- That Machine, `...-7wq2k-m9tgf`, is the one that the upgrade made in the place
  of the first. It joined the control plane, so its KubeadmConfig has a
  `joinConfiguration` and no `initConfiguration`. It has no feature gate: the
  one that the control plane sets by itself stops at `v1.35`
  (`kcp/pkg/desiredstate/desired_state.go:303-322`).
- The annotation `machine.cluster.x-k8s.io/certificates-expiry` of that
  KubeadmConfig is written once the Machine has its Node
  (`kcp/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:1734-1773`),
  and `status.certificatesExpiryDate` of the Machine is the same time
  (`machine/machine_controller_phases.go:401-413`).
- The deprecated `MachinesSpecUpToDate` is `True`: the controller writes that
  condition when a rollout starts, and turns it to `True` after it where it is
  there
  (`kcp/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:544-552`).
- No template of the set names an image, and no patch of the class depends on
  the version, so the upgrade changes no template, and the controller makes a
  new one for a change alone (`topology/reconcile_state.go:1284-1288`): the
  DevMachineTemplates and the KubeadmConfigTemplates of the topology are those
  of its creation.

## The MachineDeployments

- The rows of the class of each are on it (`desired/desired_state.go:916-1033`,
  `1041-1064`), on its MachineSets
  (`md/machinedeployment_rollout_planner.go:300-334`) and on its Machines
  (`ms/machineset_controller.go:1290-1302`, `1341-1369`). The number in the
  label `machine-template-hash` is the hash of the template with its names in
  this set (`md/machinedeployment_rollout_planner.go:235-243`;
  `internal/util/hash/hash.go:27-45`).
- `md-0`, of the class `default-worker`, takes `v1.36.4`, the first version of
  the plan of the workers (`desired/desired_state.go:1159-1169`). It has one
  replica, a surge of one and none unavailable, so its old MachineSet keeps its
  Machine until the new one is available: `replicas` is 2, `readyReplicas`,
  `availableReplicas` and `upToDateReplicas` are 1, `status.versions` has both
  versions with one replica each (`md/machinedeployment_status.go:82-100`), and
  the phase is `ScalingDown` (`113-125`).
- `RollingOut` is `True`, "Rolling out 1 not up-to-date replicas" and the
  version required (`md/machinedeployment_status.go:190-242`), and `ScalingDown`
  is `True`, "Scaling down from 2 to 1 replicas" (`303-354`). The old Machine is
  `UpToDate` `False`, "\* Version v1.35.2, v1.36.4 required"
  (`machine/machine_controller_status.go:681-716`; `md/mdutil/util.go:369-373`),
  and healthy.
- The new Machine is joining. `Ready` is `False` for `InfrastructureReady`, for
  `NodeHealthy`, which waits for the Node, and for the gate of the class, which
  nobody has reported yet (`util/conditions/summary.go:115-134`). The message of
  `InfrastructureReady` is that of `BootstrapCompleted` of its DevMachine, the
  last of eight operations: three for each of two files, the command of the
  patch and `kubeadm join`
  (`test/infrastructure/docker/internal/provisioning/cloudinit/writefiles.go:161-200`;
  `bootstrap/kubeadm/pkg/cloudinit/node.go:20-36`;
  `docker/taskmanager.go:75-83`). The provider ID comes before the join
  (`docker/dockermachine_backend.go:122-131`), so the phase is `Provisioned`
  (`machine/machine_controller_status.go:931-934`).
- The deprecated status of `md-0` has `Available` `True`, `MachineSetReady`
  `False` `ScalingUp`, which mirrors the new MachineSet
  (`md/machinedeployment_sync.go:229-251`), and counters of its own (`257-279`).
  The deprecated `Resized` of the new MachineSet stays `False` `ScalingUp` until
  its Machine is ready (`ms/machineset_controller.go:1543-1564`).
- `md-1`, of the class `batch-worker`, stays at `v1.35.2`: its entry of the
  topology has the annotation `topology.cluster.x-k8s.io/defer-upgrade`
  (`desired/desired_state.go:1120-1125`, `1185-1189`). The controller takes it
  off the annotations of the MachineDeployment (`1041-1047`), so no other object
  has it. Its Machine is up to date, since `UpToDate` compares it with the
  MachineDeployment and not with the topology
  (`machine/machine_controller_status.go:681-697`).
- The strategy of `md-1` is `OnDelete`, which has no surge, so
  `machinedeployment.clusters.x-k8s.io/max-replicas` of its MachineSet is 1
  (`md/mdutil/util.go:194-195`, `296-299`).

## The MachinePool

- It asks for one replica and has two Machines. The provider makes a container
  for each replica that has none at the version asked
  (`docker/dockermachinepool_backend.go:247-270`, `503-516`), and deletes a
  Machine that is out of date as soon as more are provisioned than asked
  (`345-393`, `412-440`). A new Machine is provisioned before it joins, and
  takes its version from the kubelet of its Node
  (`pool/machinepool_controller_phases.go:482-502`), while a Machine with no
  version is in no entry of `status.versions`
  (`internal/util/version/version.go:91-98`). So by the time that
  `status.versions` holds both versions, the old Machine is deleting: the new
  one, `worker-5tmpgw`, is ready, and the drain of its Node holds the old one,
  `worker-k9djxr`.
- The old Machine has `Deleting` `True` `DrainingNode`, with the start of the
  drain and the one Pod that is still there
  (`machine/machine_controller.go:532-542`, `939-942`;
  `machine/drain/drain.go:469-484`), `Ready` `False` with the stage
  (`machine/machine_controller_status.go:821-872`) and the phase `Deleting`
  (`945-953`). Its `UpToDate`, which the pool writes, was `True` until it was
  deleted, and is `False`, "Machine is being deleted"
  (`pool/machinepool_controller.go:448-484`).
- `status.replicas` is 2, as the provider reports it
  (`pool/machinepool_controller_phases.go:323-329`), and `readyReplicas`,
  `availableReplicas` and `upToDateReplicas` are 1, for the new Machine
  (`pool/machinepool_controller_status.go:51-79`). `Paused` is the one condition
  of a pool that is not deprecated: the controller writes no other at this
  release (`44-48`).
- Of the deprecated counters, `readyReplicas` is 2, `availableReplicas` 1 and
  `unavailableReplicas` 1. They count the Nodes: the reconcile that first saw
  the new one, a second after it was ready, did not count it as available, for
  the 5 seconds of `minReadySeconds`
  (`pool/machinepool_controller_noderef.go:140-142`, `200-231`;
  `controllers/noderefutil/util.go:28-46`), and those after it, with as many
  ready Nodes as replicas, return before they count
  (`pool/machinepool_controller_noderef.go:65-96`). The phase follows the ready
  ones: `ScalingDown` (`pool/machinepool_controller_phases.go:69-99`).
- `ReplicasReady` of the DevMachinePool stays `True`, since nothing turns it to
  `False` (`docker/dockermachinepool_backend.go:130-137`). Its DevMachines have
  the mounts of its spec, and no failure domain (`573-611`).
- The DevMachinePool says that it is provisioned by
  `status.initialization.provisioned`, and has the condition `Paused`, as the
  provider of `v1.15.1` writes them
  (`cluster-api-v1.15.1:test/infrastructure/docker/reconcilers/backends/docker/dockermachinepool_backend.go:132`;
  `cluster-api-v1.15.1:test/infrastructure/docker/reconcilers/devmachinepool_reconciler.go:180-181`).
  That of `v1.14.4` writes `status.ready` and neither of the two. The
  MachinePool stays as `v1.14.4` writes it: the controller of `v1.15.1` would
  add the condition `MachinesUpToDate` to it.
- The rows of the class are on the MachinePool and on its template
  (`desired/desired_state.go:1313-1382`, `1390-1413`). A Machine of a pool takes
  the labels and the annotations of the template, and no other row
  (`pool/machinepool_controller_phases.go:487-528`).

## The MachineHealthChecks

- There are three, made from the checks of the classes, with the names of what
  they check: the control plane and the two MachineDeployments
  (`desired/desired_state.go:1079-1089`, `1665-1695`). A class of MachinePools
  has no health check.
- The one of the control plane has 1 target, healthy, and allows 1 remediation.
  The one of `md-0` has 2 targets, of which the new Machine is not healthy yet,
  and allows none more: half of two, less that one. The one of `md-1` has 1
  target, healthy, and allows 2, the top of its range `[0-2]`
  (`mhc/machinehealthcheck_controller.go:262-285`, `729-794`).
- `RemediationAllowed` is `True` on all three. On that of `md-0` it is so from
  the moment at which its first Machine was healthy: half of one Machine is
  rounded down to 0, so one that was not healthy yet was one too many
  (`mhc/machinehealthcheck_controller.go:782-788`).

## The Cluster

- Three annotations speak of the upgrade. A user sets
  `topology.cluster.x-k8s.io/upgrade-concurrency`, here to 2.
  `topology.internal.cluster.x-k8s.io/upgrade-step` is `v1.36.4`, the version of
  the control plane (`desired/desired_state.go:768-784`).
  `runtime.cluster.x-k8s.io/pending-hooks` holds `AfterClusterUpgrade`, marked
  as the upgrade starts (`684-690`), and `AfterWorkersUpgrade`, marked with two
  more hooks as the control plane takes the step (`711-719`, `735-743`;
  `topology/reconcile_state.go:421-429`). Those two, `AfterControlPlaneUpgrade`
  and `BeforeWorkersUpgrade`, are done, since no extension handles them
  (`desired/lifecycle_hooks.go:195-199`, `259-263`).
- `status.controlPlane.upgradePlan` is `v1.37.0`, and
  `status.workers.upgradePlan` is `v1.36.4`, `v1.37.0`
  (`topology/status.go:44-72`), one plan for both kinds of workers
  (`desired/upgrade_plan.go:123-134`).
- `TopologyReconciled` is `False` `ClusterUpgrading`, with one line for the
  control plane, one for each MachineDeployment and one for the MachinePool
  (`topology/status.go:226-322`, `340-364`). The reason is not
  `MachineDeploymentsUpgradeDeferred`, since `md-0` is upgrading (`265-272`).
  The deprecated condition has the same reason and the same message, of severity
  `Info` (`309-316`).
- `Available` is `True` with that message as information: a `TopologyReconciled`
  `False` is an issue for the reasons `ReconcileFailed` and
  `ClusterClassNotReconciled` alone
  (`cluster/cluster_controller_status.go:1152-1156`, `1167-1225`;
  `util/conditions/merge_strategies.go:356-388`). It reads
  `example.com/BackupsReady`, the gate of the class, since the Cluster sets no
  gate of its own (`cluster/cluster_controller_status.go:1181-1184`).
- `RollingOut`, `ScalingDown`, `WorkerMachinesReady` and
  `WorkerMachinesUpToDate` say what `md-0` and its Machines do, and nothing of
  the MachinePool: the controller leaves the pools and their Machines out of
  them, since a pool writes no such condition
  (`cluster/cluster_controller_status.go:60-70`, `82-91`).
- The counters do count the MachinePool
  (`cluster/cluster_controller_status.go:121-206`, `208-309`): of the workers 3
  are desired and 5 are there, 3 of them ready, 3 available and 3 up to date,
  with three at `v1.35.2` and two at `v1.36.4`.
- The generation is 2, for the change of the version, and the conditions were
  written at it, but for `ControlPlaneInitialized`, which the controller leaves
  as it is once it is `True` (`cluster/cluster_controller_status.go:551-557`). A
  generation is written as its distance from those that the status observed, as
  in every set, so the KubeadmControlPlane, `md-0` and the MachinePool, which
  the upgrade changed too, have none.
- The deprecated `Ready` is `True`, since it sums up `ControlPlaneReady` and
  `InfrastructureReady` alone (`cluster/cluster_controller.go:230-237`).

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every set
of the fixtures. The Cluster was made 693 seconds before it and was whole at
`v1.35.2` 603 seconds before it. The upgrade was asked 118 seconds before it,
the control plane was at `v1.36.4` 47 seconds before it, and the workers were
told to follow 45 seconds before it. A condition moves its time when its status
changes (`util/conditions/setter.go:58-64`), and a deprecated one also when its
reason, its severity or its message does
(`util/conditions/deprecated/v1beta1/setter.go:37-62`). So:

- `TopologyReconciled` is `False` from the start of the upgrade, and the
  deprecated one has the time of its last message, 44 seconds before the time of
  the set.
- The new control plane Machine was made one second after the upgrade was asked,
  and was ready 44 seconds after that. The first one was gone 26 seconds later.
  A control plane Machine that is deleting reports its etcd member and its Pods
  as not healthy (`kcp/pkg/workload_cluster_conditions.go:112-122`, `554-580`),
  so the conditions of the KubeadmControlPlane on them, on its Machines and on
  its rollout are of the moment at which the first one was gone. `Available`
  needs a quorum of the etcd members
  (`kcp/reconcilers/kubeadmcontrolplane/status.go:712-729`), so it is of 9
  seconds before, when the member of the first Machine was removed. The
  conditions of the Cluster on its control plane follow by a second.
- The new Machine of `md-0` takes each step as long after its creation as those
  of `rolling-out`, and is still in the last one, the join. The old one and the
  Machine of `md-1` follow the two workers of `healthy`, ten minutes earlier,
  with `Available` the 10 and the 5 seconds of `minReadySeconds` after `Ready`.
- The new Machine of the MachinePool takes the steps of those of
  `machine-pools`: its container is there 5 seconds after its creation, and its
  Node is ready 28 seconds after it. The old one was deleted 2 seconds after
  that container was there.
- The conflict of `topology-conflict` was found 288 seconds before the time of
  the set, and the call of `topology-call-failed` failed 200 seconds before it.

## What is made up, and what is left out

- What no code derives is made up: the addresses, the hash of the certificate of
  the Cluster, the identifiers of the machines and of the Nodes, the Pod that
  holds the drain, and the conditions of the gates of the class, whose types
  start with `example.com/`.
- The Nodes and the Pods are left out, since they are in the workload cluster.
  An ExtensionConfig for the handlers is left out too: it has no namespace, so
  it would stand beside every set, and no set has one.

The other changes of a capture are those of `healthy`: what the API server adds
is left out, the kernel and the boot of each Node are `6.12.0-test-environment`
and `00000000-0000-4000-8000-000000000000`, with no swap, the capacity of each
machine template is `cpu: "4"` and `memory: 8Gi`, and what SPEC-0001 A3 forbids
showing is not there. A new capture of the sets named above does not change this
one. `pnpm e2e:fixtures:up topology-states` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check topology-states` applies it, reads it
back and compares it with its files.

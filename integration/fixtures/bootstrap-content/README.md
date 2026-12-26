# The states of a KubeadmConfig and their marked texts, written by hand

Four KubeadmConfigs in one Cluster (SPEC-0014, "The fixtures"): one that made
its bootstrap data, one whose files cannot be prepared, one that still waits,
and one of a MachinePool whose failure the pool repeats. Each text of theirs
that no view may show is marked, so that a check finds in a view what must not
be there. This set is written by hand, and is no capture: a capture leaves out
the content of a file, a password and a token, which are the first places that
a mark must stand in, and no single moment of a real project holds the four
together ("The times").

Each status is the one that the controllers of Cluster API `v1.15.1` write
for the state, each condition with its type, status, reason and message as
their code builds them, each counter as it counts them. The lines named below
are those of the sources of that release. What `v1.14.4` would not write is
two conditions, though its definitions have room for them, `MachinesUpToDate`
of the MachinePool and `Paused` of its DevMachinePool, and two fields that its
definitions do not know, `status.version` and
`status.nodeInfo.runningInUserNamespace` of the Machine of the control plane,
the one with a Node, which the controller copies from it
(`core/reconcilers/machine/machine_controller_noderef.go:127-129`). No file
sets `defer`, which `v1.14.4` does not know either.

It starts from the set of `without-topology`, a Cluster with no managed
topology, one control plane Machine and a MachineDeployment, at Kubernetes
`v1.37.0`. It takes its objects into the namespace
`freelens-capi-bootstrap-content`, with that name in place of
`freelens-capi-without-topology` wherever it was, and new names for its
Machines and their MachineSet. It leaves out the ClusterResourceSet, its
binding and the label that selects the Cluster for it, and one of the two
workers. It adds a Machine alone, a MachinePool, and a ClusterClass with its
templates.

## The KubeadmConfigs

Their controller is
`bootstrap/kubeadm/reconcilers/kubeadmconfig/kubeadmconfig_controller.go`,
the file of the lines that name no other.

- `...-control-plane-n4k7d`, of the control plane Machine: its data Secret is
  there, `DataSecretAvailable`, `CertificatesAvailable` and `Ready` are
  `True`. The set holds the name of that Secret, `status.dataSecretName`, and
  no Secret, as every set.
- `...-md-0-x6v2r-q8wzt`, of the Machine of the MachineDeployment: the
  content of its file is a template that names another one, which is not
  defined, so its files are not prepared. `DataSecretAvailable` is `False`
  `NotAvailable`, "Failed to prepare spec.files:" and the error (737-746;
  `template.go:65-84`), and its deprecated condition is `False`
  `DataSecretGenerationFailed`, a warning, with the error alone. The path of
  the file ends with a line break, which the error repeats where it names the
  template, so the message has two lines.
- `...-worker-1`, of the Machine alone: it still waits. `DataSecretAvailable`
  is `False` `NotAvailable`, "Waiting for Cluster control plane to be
  initialized", and its deprecated condition `False`
  `WaitingForControlPlaneAvailable`, an information with no message
  (476-486). `CertificatesAvailable` is `Unknown` `InternalError`, "Please
  check controller logs for errors", and its deprecated condition `False`
  `CertificatesCorrupted`, an error that names the certificate (677-686;
  `util/secret/certificates.go:279`).
- `...-mp-0`, of the MachinePool: the content of its file is in a Secret that
  is not there. `DataSecretAvailable` is `False` `NotAvailable` with that
  error (737-746, 1068-1077), and its deprecated condition `False`
  `DataSecretGenerationFailed`.

`Ready` sums up `DataSecretAvailable` and `CertificatesAvailable`, in that
order, with a bullet for each one that is not `True`, and each line of a
message of more than one a bullet of its own under it (237-256;
`util/conditions/merge_strategies.go:376`, `561-590`). The deprecated `Ready`
repeats the gravest of the two (230-236). The discovery of the second and of
the fourth is given by who wrote them, so the controller has nothing to add
to their `spec` (`reconcileDiscovery`, 1287-1330), and no generation is after
the one that a status observed. All four were observed: the controller
writes `observedGeneration` after a reconcile with no error (272-274), as the
wait of each of them was before its error.

## The marked texts

A mark starts with `never-shown-`, the config that it stands in (`cp`, `md`,
`worker`, `pool`) and its place: `never-shown-cp-file-content` is the content
of a file of the control plane. Each stands at one place alone, so a mark
that a check finds says where it comes from. The four configs set together
the fourteen members of the `spec` of a KubeadmConfig, `diskSetup`, `mounts`,
`ntp` and `ignition` among them. What holds no mark is a closed word of the
definitions, a number or a boolean, but for two texts: the mode `0640` of one
file, and the endpoint of the control plane that the controller writes in the
first config, which the DevCluster and the Cluster hold too. The
KubeadmControlPlaneTemplate of the class holds the arguments of a capture.

- `spec.files[].content`, `spec.users[].passwd` and
  `discovery.bootstrapToken.token` hold a mark in the place of a secret. A
  capture leaves these fields out, whatever they hold (SPEC-0001, A3); the
  scripts keep a text that starts with `never-shown-`, which is none
  (`MARK` in `e2e/scripts/fixtures.mts`). The bootstrap tokens and the
  credentials of a kubeconfig, which go whole, are in no object of this set.
- `never-shown-perm` stands in the `permissions` of a file, short enough for
  the sixteen characters of the field.
- The messages of the second and of the fourth config repeat three marks:
  the path of a file, the name of a template and the name of a Secret. So do
  the conditions that repeat those messages, on the Machine, its MachineSet,
  its MachineDeployment, the MachinePool and the Cluster.

The KubeadmControlPlane holds the texts of the first config, which it makes
from its `kubeadmConfigSpec`, but for the endpoint, and the
`joinConfiguration` that it leaves out of the config of a first Machine. The
KubeadmConfigTemplate holds the `spec` of the second. Both of these have the
format `ignition`, which a real project accepts with the feature gate
`KubeadmBootstrapFormatIgnition` alone
(`bootstrap/kubeadm/webhooks/admission/kubeadmconfig.go:244-256`). That format
refuses `bootCommands`, a file that is compressed and most of `diskSetup`
(`kubeadmconfig.go:273-345`), so these stand in the configs of the format
`cloud-config`.

## The Machines and the MachinePool

- The two Machines of the workers have no bootstrap data, so their DevMachines
  have no container: `ContainerProvisioned` is `False`
  `WaitingForBootstrapData`
  (`test/infrastructure/docker/reconcilers/backends/docker/dockermachine_backend.go:199-205`),
  and `NodeHealthy` and `NodeReady` are `Unknown` `InspectionFailed`,
  "Waiting for DevMachine to report spec.providerID"
  (`core/reconcilers/machine/machine_controller_status.go:393`). Their
  `BootstrapConfigReady` repeats the `Ready` of the config
  (`machine_controller_status.go:77-141`), their `Ready` nests it, and their
  deprecated `BootstrapReady` repeats the deprecated one.
- `...-worker-1` is owned by the Cluster, with no MachineSet. Its controller
  writes no `UpToDate` on such a Machine
  (`machine_controller_status.go:643-662`).
- The MachinePool asks for one replica and has none: the DevMachinePool waits
  for the bootstrap data
  (`.../backends/docker/dockermachinepool_backend.go:81-85`), so it reports
  no `replicas`, and neither does the pool, whose other counters are 0. Its
  deprecated `BootstrapReady` repeats the `Ready` of its config
  (`core/reconcilers/machinepool/machinepool_controller_phases.go:285-289`),
  and its phase is `Pending`. `MachinesUpToDate` is `True` `NoReplicas`
  (`machinepool_controller_status.go:138-145`), and the deprecated
  `ReplicasReady` `True`, since a pool with no replica misses no Node
  (`machinepool_controller_noderef.go:70-96`).

## The Cluster and its class

- `status.workers` counts the MachineDeployment, the MachinePool and the
  Machine alone, which counts as one replica wanted
  (`core/reconcilers/cluster/cluster_controller_status.go:208-309`): 3
  desired, 2 replicas, none ready or available, 1 up to date.
- `WorkersAvailable` is `False` `NotAvailable` for the MachineDeployment
  alone, and `Available` with it: the release leaves the MachinePools out of
  this condition, of `RollingOut`, `ScalingUp` and `ScalingDown`
  (`cluster_controller_status.go:60-89`).
- `WorkerMachinesReady` is `False` `NotReady`, both Machines;
  `WorkerMachinesUpToDate` is `Unknown` `UpToDateUnknown`, "Condition UpToDate
  not yet reported" for the Machine alone
  (`util/conditions/aggregate.go:95-110`).
- The ClusterClass `bootstrap-content` is observed, with `VariablesReady` and
  `RefVersionsUpToDate` `True`, and no Cluster names it. Its worker class and
  the MachineDeployment name one KubeadmConfigTemplate,
  `bootstrap-content-worker`, which the class owns and, as the controller of
  the MachineDeployment adds it, the Cluster
  (`core/reconcilers/machinedeployment/machinedeployment_controller.go:754-766`).

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every
set of the fixtures. They are those of `without-topology`: the Cluster was
created 79 seconds before it, its control plane was initialized 42 seconds
before it, and the errors of the configs came with the next reconcile. So
every wait is within its threshold, and the Cluster within its first
provisioning. A real project would not hold them together:

- The certificates of the third config are corrupted, those of the second and
  of the fourth are not, and all three take them from one Secret. The third
  keeps the words of its wait beside that error, since the error of a
  certificate leaves `DataSecretAvailable` as it was.
- A control plane with the marked arguments, certificate names and directory
  of etcd would not start, and its Machine would have no Node. Here it is
  healthy, and the marks are there for the checks alone.
- On the cluster of the definitions the API server writes the creation of
  every object at the apply.

The other changes of a capture are those of `without-topology`: what the API
server adds is left out, the kernel and the boot of each Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, with no
swap, and the capacity of each machine template is `cpu: "4"` and
`memory: 8Gi`. A new capture of `without-topology` does not change this set.
`pnpm e2e:fixtures:up bootstrap-content` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check bootstrap-content` applies it, reads
it back and compares it with its files.

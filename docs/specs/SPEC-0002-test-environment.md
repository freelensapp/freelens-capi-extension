# SPEC-0002: Test environment

- **Status:** Verified
- **Milestone:** `M1` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md)
- **Approval:** Approved on 2026-11-22 under the maintainer's delegation for
  the work inside M1; it is reviewed with the rest of M1 at its review
- **Review of M1:** the maintainer approved M1 on 2026-12-08, by their word and
  with no session in the application, and with it this spec as it was approved
  under the delegation ([ROADMAP.md](../development/ROADMAP.md), M1)

## Goal

Every later spec tests its views against Cluster API objects in the states
that matter, fast and with the same result at every run, and its actions
against the real project; and the maintainer brings up a demo cluster for the
review of a milestone with one command.

## Upstream reference

- The assets of the release `v1.14.4`: `core-components.yaml`,
  `bootstrap-components.yaml`, `control-plane-components.yaml`,
  `infrastructure-components-development.yaml`,
  `cluster-template-development.yaml`,
  `cluster-template-development-mp.yaml`, `clusterclass-quick-start.yaml`,
  and the `clusterctl` binaries, each pinned by the digest GitHub keeps for
  it.
- The quick start of the book for the development provider: a kind cluster
  that mounts the Docker socket, `CLUSTER_TOPOLOGY=true`, and `clusterctl
  init --infrastructure docker` (`docs/book/src/user/quick-start.md`).
- The network add-on of the tests of the project,
  `test/e2e/data/cni/kindnet/kindnet.yaml`, with the CIDRs of
  `test/e2e/config/docker.yaml`.
- The assets of the Cluster API Operator `v0.30.1`, for its definitions.
- SPEC-0001: the kinds (R1), what each state writes (R2), and what the build
  of the release adds to the definitions (R4.108 to R4.111).

## Scope

Included:

- The two tiers of the kit: the definitions alone, and the real project.
- The commands of the kit: `pnpm e2e:cluster:up`,
  `pnpm e2e:cluster:up:definitions`, `pnpm e2e:cluster:down`,
  `pnpm demo:up` and `pnpm demo:down`.
- One file of pins, which Renovate follows.
- The fixtures of the first tier, and the script that captures them from the
  second.
- The integration tests: the session of the template that installs the
  extension, and a session that loads the definitions and the fixtures and
  checks that the extension activates on them with no error.
- The jobs of CI for both tiers.
- `docs/development/TESTING.md` and the first part of
  `docs/development/TRY-IT.md`: how to bring the demo up and down.

Excluded: the suites of the views, which come with the spec of each view;
the pre-review pass, which has a spec of its own at the end of M1.

## Design

- **No view.** This spec adds no page, panel or menu item.
- **The first tier, the definitions alone.** A kind cluster, with the
  versions of kind and Kubernetes that the template pins, where the scripts
  apply the definitions of Cluster API taken from the assets of the release,
  as they are: with the conversion webhook, whose service does not exist
  there, and with the contract labels of the build (SPEC-0001 S1). Only
  `v1beta2` is requested, as by the extension. The definitions of the
  development provider stand for those of a provider. The definitions of the
  operator and of the inventory of `clusterctl` come from their releases.
- **The fixtures.** Each fixture is a set of objects in one of the states
  that the views tell apart: a Cluster provisioning; provisioned and healthy;
  with a Machine that never got a Node; rolling out; scaling; paused;
  deleting; with a managed topology and without; with MachinePools only,
  where the summary of the project says available and the extension does
  not (SPEC-0001 H1); with a remediation in progress; and objects with no
  status, for Unknown. A fixture carries only what the controller writes in
  that state, so the fixtures are captured from the second tier, at the
  pinned release, by a script that removes what the API server adds, keeps
  every time as an offset from the capture, and names nothing real. The one
  state the development provider cannot show, a MachinePool whose provider
  keeps no Machines for it, is written by hand from SPEC-0001 R2.66 to
  R2.69, and says so in its file. The API server still applies the schema of
  each definition, its CEL rules included, without the controllers
  (SPEC-0001 R4.117): every fixture passes it, and no schema is weakened. The
  scripts apply the fixtures with their status written through the `status`
  subresource, shift the times to the moment of the run, and hold a deleting
  object with a finalizer of their own, which `down` removes.
- **The second tier, the real project.** A kind cluster that mounts the Docker
  socket, with Cluster API installed by the pinned `clusterctl` from the
  assets of the release, `ClusterTopology` on, and workload clusters of the
  development provider, made from the templates of the release, with kindnet
  applied by a ClusterResourceSet. It answers what needs a controller, and it
  is the demo cluster.
- **The pins.** One file holds the versions and digests of Cluster API, of
  `clusterctl`, of the operator, of kind and of Kubernetes, with Renovate
  rules that follow them.
- **The scripts.** They work with a kubeconfig of their own, in a private
  directory, holding one context; they check that its API server is local
  before any request; they never write the kubeconfig of the developer or
  change its current context. `down` deletes the kind cluster and the
  containers of the workload clusters that `up` created, by the labels that
  the development provider puts on them, and nothing else, and it reports a
  cleanup that failed. On Linux they raise the limits of inotify that a
  workload cluster needs, or say they could not.
- **CI.** The integration workflow of the template applies the definitions and
  the fixtures to its kind cluster. A job with the real project runs when the
  scripts of the environment, the pins or the toolchain change, on `main`, and
  every night; as amended on 2026-12-23 and on 2026-12-30, on a workstation
  alone ("Notes and deviations").
- **Safety.** The scripts write only to the kind cluster they created and to
  the containers of its workload clusters. They refuse a context whose API
  server is not local. Downloads are checked against their pinned digests
  before use.

## Tests

- Unit: the parser of the pins file, the check of a local API server, the
  shift of the times of a fixture, the cleaning of a captured object; each
  seen failing on a broken case. In `test/environment.test.ts`, by the groups
  of its cases, for the first pull request:
  - the pins: the pins of the repository are read, and the Kubernetes of the
    kind clusters is inside the range that they declare, which the rule of
    Renovate allows and no other; refused, a digest in capitals or cut short,
    a source without its digest, an asset the scripts do not download, a
    prerelease, a version without its `v`, a Kubernetes of the workload
    clusters that is not a release, a commit cut short, another repository or
    datasource for Renovate, a version before its datasource and depName, a
    project the scripts do not know, a Kubernetes of the kind clusters above
    or below its range, a range that is not of minor versions, another image
    for it, a file that is not JSON; kind is read from the top-level env of a
    workflow, which is refused without kind, with a version that is not one,
    with kind only in the env of a job, and with kind twice;
  - the check of a local API server: loopback addresses accepted, in their
    forms, and any other address or name refused; refused, a server over HTTP
    or with no port, a second context, another current context, a context that
    names another cluster or user, a cluster with no authority, with a proxy or
    that skips the verification of the server, a credential plugin; the node
    that the scripts created accepted, and refused, a node that the state did
    not record, another container of the same name, another name, the label of
    another kind cluster, another role, a node that is not running, another
    port, every address, no socket of Docker for the real project;
  - the local Docker: a Unix socket accepted, a context or a `DOCKER_HOST` over
    TCP or SSH refused;
  - the check of a digest, and the downloads: a download kept with its digest,
    refused and not kept without it, a good copy of the cache used with no
    download, a changed copy removed and downloaded again, a fresh download
    that fails keeping the copy, and every pinned file listed once from the
    official source of its project;
  - the private state: its folder, inside the repository, the repository
    itself, or a symbolic link refused; the lock of a run, taken when free,
    released by its holder only, refused while held, taken over from a run
    that is gone, not while another run takes it over; the kubeconfig of the
    user, and its changes reported;
  - the environment of a command: nothing of the user but what finds the
    tools and Docker, the kubeconfig of the scripts, no kuberc;
  - the containers of a workload cluster, and every one left in place beside a
    container that the development provider did not make; `down`, which
    deletes the cluster of the real project first, nothing when the kind
    clusters cannot be listed, no kind cluster that it did not create, no
    workload container without the record of its cluster, and keeps the state
    when a step fails;
  - the command line, which refuses a name that is not a command, such as
    `constructor`; the limits of inotify and the clusterctl of the system; the
    definitions of a release file, kindnet and its label.

  The shift of the times of a fixture and the cleaning of a captured object
  come with the fixtures, in the second pull request, in the same file:
  - the pins, also refused: a Kubernetes to upgrade the workload clusters from
    that is not a release, or that is not before theirs;
  - the shift of the times of a fixture: a time moved by whole seconds, across
    a day and a year, its fraction kept and an offset written in UTC; refused,
    what is not a time, a date that does not exist and a part of a second;
    every time of an object moved, wherever it is, and nothing else; there and
    back, the file again; a time inside a text found;
  - the cleaning of a captured object: what the API server adds left out, and
    every time kept as its offset from the capture; what A3 of SPEC-0001
    forbids showing left out of a KubeadmConfig, a KubeadmConfigTemplate, a
    KubeadmControlPlane and a KubeadmControlPlaneTemplate, with the paths of
    what it left out; nothing kept that the machine of the capture tells of
    itself, the kernel and the boot of a Node replaced and its swap left out,
    the identifiers of each container and the architecture kept, and the
    capacity of a DevMachineTemplate replaced, none given to a template that
    has none; the finalizers of the project kept, and the one of the scripts
    not; the generation of an object observed at its generation, paused,
    deleting, deleting and observed before, and with no status; refused, a
    status that observed a later generation, and a Secret; a cleaned
    object the same when cleaned again;
  - the apply of a fixture: the owners first; refused, an owner that the set
    does not hold, and owners in a cycle; the times moved to the run, and the
    times and the generation that the API server writes left to it; a deleting
    object held by the finalizer of the scripts; a paused Cluster changed back
    and forth to its generation, and a DevMachine once, deep in its spec;
    refused, a generation that the first tier cannot give a kind; an object
    read back compared with its file, the times of the API server apart; a set
    that fails twice counted once, with every failure said;
  - the kinds that the scripts read in a namespace: none of the Docker kinds,
    and the kind of every object of the fixture sets;
  - the YAML of the fixtures: an object written as kubectl writes it, and read
    back; the values that a plain value cannot be quoted, and those that it can
    written plain; a text of several lines, or one past the width of yamlfmt,
    in a literal block; a text that a literal block cannot hold in double
    quotes, a line that starts with a tab among them; a value that starts as a
    document marker in a literal block; what yamlfmt makes of a long value
    read; refused, a plain value of another type in YAML 1.1, a tab that
    indents, a key twice, and a document that is not a mapping; the objects of
    a file in the order of the code units of their names, with the collation
    of a language where it differs;
  - the states of the fixtures: a name and a namespace of their own, one set
    written by hand; a healthy workload cluster told from one that is not,
    and from one with a MachineHealthCheck that does not report every Machine
    that its selector targets healthy, or that has not counted them yet; the
    Machines that an annotation keeps out of its checks left out, and a
    selector with expressions; the labels that a selector matches; the sets of
    `healthy` and `paused` with every Machine that a MachineHealthCheck targets
    healthy;
  - the providers of the real project: those of the pins that the inventory
    of clusterctl lacks, and those at another release;
  - the fixture sets of the repository: each written as the scripts write it,
    every file as their YAML writes it again, in the namespace of its state,
    with every owner, no Secret or ConfigMap, nothing that a cleaning leaves
    out, no time inside a text and a generation that the first tier can give
    each object; the README of each captured set as the scripts write it; no
    capacity but the one of the fixtures; a set for each state, and nothing
    else;
  - the command line: the states after a command, `all`, and every state when
    none is given; refused, a command without the states it needs, a state
    that does not exist, and the set written by hand for a capture.
- In Freelens, on the definitions and the fixtures: the extension installs
  and activates with no error in either process, and the host lists the
  objects of every fixture.
- With the real project: `pnpm e2e:cluster:up` reaches workload clusters
  whose Cluster reports `Available` `True`, run again it resumes, and
  `pnpm e2e:cluster:down` leaves no container and no cluster behind.
- The fixtures: a test applies each fixture to the first tier, reads every
  object back at `v1beta2`, and compares it with the file:
  `pnpm e2e:fixtures:check`.

## Notes and deviations

Filled during implementation.

The spec is implemented in two pull requests: the first has the scripts, the
pins, their check in CI, the documents and the unit tests; the second the
fixtures, their capture, the session in Freelens on the definitions and the
fixtures, and the jobs of CI of the two tiers.

- Decided while implementing the first part: the kind clusters are
  `freelens-capi-definitions` and `freelens-capi-management`, and the workload
  clusters `freelens-capi-md`, with a MachineDeployment of two workers and
  kindnet, and `freelens-capi-mp`, with a MachinePool of one worker and no
  network add-on, both in `default` ([TESTING.md](../development/TESTING.md)).
  These names are global to the Docker daemon: the scripts record the node of
  each kind cluster they create, and use again, or delete, only the cluster
  whose node they recorded.
- Deviation, decided while implementing: kind is pinned once, by version and
  with no digest, in the env of the integration workflow of the template,
  which the scripts read, and not in the one file of pins that the Design
  names: the template keeps it there for its own integration tests, and
  Renovate follows it there.
- Decided while implementing: the kind clusters do not take the Kubernetes of
  the integration workflow, which Renovate moves for the template whatever
  Cluster API supports. They take `managementKubernetes` of the pins, the tag
  of `kindest/node`, `v1.37.0`, with the minor versions that `v1.14.4`
  supports for a management cluster, `v1.33` to `v1.37`, declared next to it
  (the table of the core provider in `docs/book/src/reference/versions.md` at
  the tag, where `v1.31` and `v1.32` are for workload clusters only). The
  scripts refuse a version outside the declared range; a rule of Renovate
  follows the tag within it, and a unit test checks that the rule allows the
  same range. The range changes with Cluster API. The node image is
  `kindest/node` at that version, by its tag.
- Decided while implementing: the workload clusters take their version of
  Kubernetes from the pins, `v1.37.0`, which the release supports for workload
  clusters (`docs/book/src/reference/versions.md` at the tag), and not from
  the workflow, which Renovate updates whatever Cluster API supports.
- Deviation, decided while implementing: the `Provider` definition of the
  inventory of clusterctl comes from the source of Cluster API at the commit of
  the tag, checked by digest, and not from a release, as the Design says of the
  definitions of the operator and of the inventory: no asset of the release
  carries it, and clusterctl installs it from a copy inside its binary.
- Deviation, decided while implementing: the kind cluster of the real project
  has one IP family, IPv4, where the quick start of the book makes a dual-stack
  one (`networking.ipFamily: dual`); the workload clusters of the scripts are
  IPv4 clusters.
- Deviation, decided while implementing: `up` waits for `freelens-capi-md`
  alone to report `Available` `True`, where the Tests say "workload clusters".
  `freelens-capi-mp` reported `Available` `True` in every run too, with no Node
  ready, but only because the summary of the project leaves MachinePools out
  (SPEC-0001, H1), which a later release can change.
- Decided while implementing: the pins name cert-manager too, at the version
  that the pinned clusterctl installs by default, `v1.21.3`, with the digest
  of its `cert-manager.yaml`, so that clusterctl reads every manifest from a
  local repository of checked files and downloads nothing itself. The digests
  pin the manifests; the images they name are pulled by their tags.
- Decided while implementing: a command, `pnpm e2e:pins:check`, downloads
  every pinned file and checks it, with no cluster, and the workflow
  `e2e-pins-check.yaml` runs it on every change to the pins or the scripts, so
  that a pull request that changes a version without the digests of its
  release fails before the jobs of the two tiers exist.
- Decided while implementing: the scripts raise the limits of inotify to the
  values of the troubleshooting page of the book of Cluster API, 8192
  instances and 1048576 watches.
- Decided while implementing: the definitions of the first tier are the
  documents of the release files whose kind is `CustomResourceDefinition`,
  applied as they are with a server-side apply, which keeps no copy of each
  one in an annotation of its own.
- Seen on 2026-11-22, on a kind cluster with Kubernetes 1.37.0 and the pins of
  this spec: the development provider gives the containers of a workload
  cluster the labels of kind, `io.x-k8s.kind.cluster` with the name of the
  workload cluster and `io.x-k8s.kind.role`, and names them after it, so kind
  lists the workload clusters as clusters of its own; `down` deletes them by
  that label, their name and their role. `freelens-capi-mp` reported
  `Available` `True` with no control plane Machine ready, as SPEC-0001 notes.
  Docker published the API server of the kind node and of each control plane
  Machine on `127.0.0.1`, and the load balancer of each workload cluster on
  `0.0.0.0`, its API server and the statistics of HAProxy, as the Safety
  section of [TESTING.md](../development/TESTING.md) says.
- Decided while implementing the second part: the fixtures are the sets of
  `integration/fixtures/<state>/`, one for each state of the Design, with the
  states and the namespaces of [TESTING.md](../development/TESTING.md): with a
  managed topology is `healthy`, which is also provisioned and healthy,
  `upgrading` adds a Cluster whose topology upgrades, and scaling up is two
  sets, `scaling-up` and `scaling-up-held`. Each set has its own
  namespace, named as its workload cluster, so that every set can be on the
  first tier at once, and a `README.md` that says how its state was reached
  and what the capture left out.
- Deviation, decided while implementing: a set has one file for each kind and
  no `kustomization.yaml`, which the fixtures of the template have:
  `kubectl apply -k` cannot write a status, give an owner reference the
  identifier of its owner or move the times to the run, so only
  `pnpm e2e:fixtures:up` applies a set.
- Deviation, decided while implementing: each capture makes a workload cluster
  of its own, in the namespace of its state, and deletes it, rather than
  bringing the two workload clusters of `up` into each state; the demo stays as
  `up` made it, and a capture needs only the real project up. `down` deletes the
  containers of the clusters of the captures as it deletes those of the demo.
- Decided while implementing: every time of a fixture is written from
  `2026-01-01T00:00:00Z`, the moment of every capture, as its offset from it;
  and every generation as its distance from the generations that the status of
  its object observed, the lowest generation that the first tier can give it, 1,
  or 2 for a deleting object, whose deletion the API server counts as a change,
  raised by that distance. The first tier gives an object a generation above 1
  with changes of one field of its spec, set and unset before its status is
  written: `spec.paused` of a Cluster, `spec.minReadySeconds` of a Machine and
  `spec.backend.docker.bootstrapTimeout` of a DevMachine, the kinds that need
  them in the sets, a paused Cluster, and the Machines and DevMachines whose
  spec their controllers wrote after some of their conditions; the apply
  refuses a set that would need them for another kind.
- Seen while implementing, on the first captures: kubelet reports in the
  `nodeInfo` of a Node, which a Machine copies, the kernel, the boot and the
  swap of the machine it runs on, and a node of the development provider runs
  on the machine of the capture. The development provider writes the
  processors and the memory of its Docker host, the machine of the capture,
  into `status.capacity` of every DevMachineTemplate
  (test/infrastructure/docker/internal/controllers/devmachinetemplate_controller.go:65-88).
  Decided while implementing: a capture replaces the version of the kernel and
  the identifier of the boot, which the schema requires, with values of its
  own, leaves the swap out, and writes the capacity of every such template as
  `cpu: "4"` and `memory: 8Gi`, `HOST_CAPACITY` of the scripts, so that no
  fixture says anything of the machine that captured it; the Design asks that
  the fixtures name nothing real. The architecture of each Node is kept: it
  names only a family of processors.
- Decided while implementing: the files are YAML as kubectl writes it, in the
  format that yamlfmt keeps with `integration/fixtures/.yamlfmt.yaml` and with
  quotes only where yamllint asks for them, so that `trunk check` passes on them
  as they are written. A module of the scripts, `yaml.mts`, writes and reads
  them, so that no library of YAML is a dependency of the extension.
- Decided while implementing: a capture takes the objects of its namespace once
  they hold its state and two readings of them a few seconds apart agree, so
  that the set is one moment of the real project. Two states last too few
  seconds for that on a machine with the images at hand, and the scripts make
  them last, each set saying how: the control plane of `provisioning` runs
  `sleep 150` before kubeadm, a command of its KubeadmControlPlaneTemplate, and
  the Machine of `machine-without-node`, of a MachineSet beside the topology,
  never gets a Node, since the bootstrap template of the MachineSet gives
  kubelet a provider ID of its own, and the development provider sets the
  provider ID of a Node only when the Node has none.
- Decided while implementing: the deletion of `deleting` and of `scaling-down`
  is held by a hook of the scripts on a Machine, a pre-terminate one for the
  Cluster, which skips the pre-drain hooks of its Machines (SPEC-0001 R4.77),
  and a pre-drain one for the Machine that a scale down deletes first; the
  remediation of `remediation` is held by `maxInFlight` 1, through the
  topology: of two Machines that the annotation
  `cluster.x-k8s.io/remediate-machine` marks, the MachineSet deletes one, held
  by a pre-drain hook, and defers the other, whose `OwnerRemediated` is then
  `False` `RemediationDeferred`.
- Seen while implementing, at `v1.14.4`: a MachineSet creates every Machine it
  misses at once, and a MachineSet and a MachineDeployment report `ScalingUp`
  `True` only while they have fewer Machines than their replicas, so their
  `ScalingUp` is `False` while a new Machine starts, unless a preflight check
  holds the scale up (core/reconcilers/machineset/machineset_controller.go:766-1023;
  core/reconcilers/machineset/machineset_controller_status.go:110-170;
  core/reconcilers/machinedeployment/machinedeployment_status.go:244-301). A
  KubeadmControlPlane adds one Machine at a time and reports `ScalingUp` `True`
  while it does, so `scaling-up` scales the control plane and the workers
  together. Of a Cluster with a managed topology, the preflight check
  `ControlPlaneIsStable` of a MachineSet holds a scale up while the version of
  the topology is not that of the control plane, or the control plane
  upgrades, and the MachineSet then says so in the message of its `ScalingUp`
  (core/reconcilers/machineset/machineset_preflight.go:154-193). The topology
  changes no MachineDeployment while its control plane upgrades: in a run that
  moved the version and the replicas of a MachineDeployment of the topology in
  one change, the new replicas reached the MachineDeployment with the new
  version, once the control plane was upgraded, and the MachineSet created its
  Machines at once. So `scaling-up-held`, for a MachineDeployment that reports
  `ScalingUp` `True` with fewer Machines than its replicas, leaves the replicas
  to the MachineDeployment, as an autoscaler does, scales it while the control
  plane upgrades, and makes the upgrade last with the command of
  `provisioning` before kubeadm. In its capture, three checks held the new
  worker: `ControlPlaneIsStable`, `KubeadmVersionSkew` and
  `ControlPlaneVersionSkew`, each a line of the message of `ScalingUp`.
- Decided while implementing: `upgrading` and `scaling-up-held` start their
  workload clusters at `workloadKubernetesUpgradeFrom` of the pins, `v1.36.4`,
  a release that Cluster API supports for workload clusters and the tag of
  `kindest/node` that the development provider runs them on, and upgrade them
  to `workloadKubernetesVersion`; the scripts refuse a version to upgrade from
  that is not before it.
- Deviation, decided while implementing: the objects with no status are taken
  from the API server of the real project in a server-side dry run of their
  creation, which its webhooks default and validate and which nothing stores or
  reconciles, since a controller writes a status, a `Paused` condition at
  least, within a second of the creation of most kinds. No ExtensionConfig is
  among them: the real project runs without the feature RuntimeSDK, as the
  quick start of the book does, and the webhook of ExtensionConfig refuses one
  then (core/webhooks/admission/extensionconfig.go:81-87; amended on 2026-12-28,
  below). The Docker kinds of
  the development provider, which no template of the release uses and no set
  holds, are no kinds of the fixtures (amended on 2026-12-26, below). No kind of
  the Cluster API Operator has a fixture: the real project does not run the
  operator.
- Decided while implementing: `machine-pool-without-machines` is written by
  hand from the set of `machine-pools`, in a namespace of its own, without the
  Machines of the pool and what they own, and with the status that R2.66 to
  R2.69 give a MachinePool whose provider keeps no Machines. Its `README.md`
  says so, and what it changed; its YAML files, written by the writer of the
  scripts as those of every set, carry no comment.
- Deviation, decided while implementing: on the first tier, the time of
  creation of every object and the time of deletion of a deleting one are
  those of the API server, the moment of the run, which a client cannot set;
  the round trip compares every other field. A deleting object is held there
  by its finalizers, those of the project and the one of the scripts, and
  `pnpm e2e:fixtures:down`, the `down` of the fixtures, removes all of them
  before it deletes their namespace, since nothing else would remove those of
  the project there.
- Deviation, decided while implementing: the integration workflow creates its
  kind cluster with the scripts, the cluster of the definitions, in place of the
  action of the template, so that the scripts apply the definitions and the
  fixtures to a cluster of their own, as their safety rules ask; its
  `kubernetes_version`, with no cluster to give it to, is gone. Its session of
  the fixtures opens one state, `healthy`, at each run; `TEST_FIXTURE_STATE`
  names another, and the round trip checks every set against the schemas of the
  first tier.
- Seen while implementing, in Freelens dev `v2.1.0`: the list of the host for a
  custom resource keys its columns by the names of the printer columns of the
  definition, and at `v1beta2` MachineDeployment and KubeadmControlPlane name
  two columns `Available`, their condition and their count of available
  replicas (core/config/crd/bases/cluster.x-k8s.io_machinedeployments.yaml:873-889;
  controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanes.yaml:2878-2894),
  so React logs a repeated key at every render of their lists. Decided while
  implementing: the session of the fixtures decides each such error in the
  handler of its message, on the address that the frame that logged it had
  then, as Playwright reports it in order with the messages, and leaves it out
  only when that address is the list of the host for a custom resource, with
  no details panel open, and the key is a column that the list repeats, as the
  host makes its columns from the definition: the printer columns of the
  version it reads, without those of a priority above 0. The keys of a list
  are read before the session opens it, or, for a list that Freelens restores,
  when its first message arrives. Amended by SPEC-0017: with the details of the
  host for one object open, which key their rows by the same names, the key is
  one that those details repeat (SPEC-0017, "Notes and deviations"). Any other
  repeated key counts, those of the views of the extension included; the error
  is the host's, and says nothing about the extension. The session checks that
  the host imported the renderer of the extension in the frame of the cluster,
  where the host links its stylesheet before it activates it, an error of the
  activation failing its teardown, and finds every object of a set by the cell
  of its name in the list of the host.
- Decided while implementing: the jobs of the two tiers are the workflow
  `test-environment.yaml`, on `ubuntu-24.04`, an amd64 runner, the processor of
  the machine where the scripts ran the captures. A new push to a pull request
  cancels the job of the real project that still runs for it, and those of
  `main` and of the night are never cancelled.
- Seen while implementing, on the first captures: `healthy` was taken seconds
  after the Nodes of its workers became ready, and its MachineHealthCheck of
  the workers counted no Machine healthy yet; `paused` kept that count. Decided
  while implementing: a workload cluster is healthy, for `healthy` and for the
  states that start from it, once every MachineHealthCheck also counts the
  Machines that its selector targets, found as its controller finds them
  (core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:297-362),
  and reports them all healthy, each with `HealthCheckSucceeded` `True`. Both
  sets were captured again so; the other states change their clusters after
  that wait, and their sets were kept.
- Decided while implementing: a capture refuses a real project whose providers
  are not those of the pins, at their release, as `up` does, raises the limits
  of inotify as `up` does, checks that the first tier can give every object
  its generation before it writes a set, and writes the set with the modes of
  a checkout. A value that starts as a document marker, which yamlfmt quotes
  and yamllint then finds quoted for nothing, is written in a literal block,
  and a text with a line that starts with a tab in double quotes.
- Verified on 2026-11-25: both pull requests of the spec and the follow-up
  of the review of their fixes are merged, and every job of CI ran green on
  `main` after them, those of the fixtures and of the real project included.
  The spec has no manual check.
- From the maintainer's decision of 2026-11-26 (SPEC-0001, "Notes and
  deviations"), the sessions in Freelens run on 2.1.0 alone.
- Amended by SPEC-0028, for the captures of a Cluster with a KamajiControlPlane,
  each a departure from this spec that the rule of SPEC-0028 that it names says:
  - a cluster of the captures of its own, `freelens-capi-kamaji`, made by
    `pnpm e2e:cluster:up:kamaji` on Linux on amd64 alone, with the providers of
    the pins and the Kamaji control plane provider at its pin and nothing else,
    whose states `pnpm e2e:fixtures:capture:kamaji` captures one at a time,
    while `pnpm e2e:fixtures:capture all` leaves them out (SPEC-0028, P2, P3,
    P5, P7);
  - on the host of that cluster, `net.netfilter.nf_conntrack_max`, which the
    scripts write and give back at `down`: a second setting of the kernel
    beside the limits of inotify that they raise, and a write beyond the kind
    cluster and the containers of its workload clusters, to which "Safety"
    keeps them ("Design"; SPEC-0028, P2, P3);
  - pins of other projects with no rule of Renovate, each with its digest: the
    provider, MetalLB, helm, the files of the chart of Kamaji, `kamaji-etcd` and
    the Kamaji extension, which change with the spec that reads them again
    ("Design", "The pins"; SPEC-0028, P3, P18);
  - on the first tier, definitions of other projects than Cluster API: those
    of the Kamaji control plane provider, with the label
    `cluster.x-k8s.io/provider` that clusterctl gives them,
    `control-plane-kamaji`, in place of that of its release, and those of the
    TenantControlPlane and of the DataStore, as the chart of Kamaji has them
    ("Design", "The first tier, the definitions alone"; SPEC-0028, P8);
  - the two kinds of Kamaji read on the two clusters that serve them alone
    (SPEC-0028, P6);
  - a field of the spec to set and unset on the first tier for a
    KamajiControlPlane, `spec.dataStoreSchema`, and for a TenantControlPlane,
    `spec.dataStoreOverrides`, beside those of a Cluster, a Machine and a
    DevMachine, which the apply refuses today for another kind ("Notes and
    deviations"; SPEC-0028, P8);
  - three changes of the cleaning, each with its case: the time of the last
    probe that succeeded, in the words that core writes once its probe of a
    workload cluster has failed after a success,
    `Remote connection probe failed, probe last succeeded at` and
    `Last successful probe at`, each matched by its own words, moves as the
    time of a field, and every other time inside a text is still refused; the
    rule on generations reads the `status.observedGeneration` of a
    TenantControlPlane alone, and keeps every other `observedGeneration` of its
    status as captured; and every checksum in the status of a
    TenantControlPlane gets one fixed value (SPEC-0028, P6);
  - the holds of the Kamaji states, objects of the scripts in the namespace of
    each, a ResourceQuota on Pods and the finalizer
    `test-environment.freelens.app/fixture` on a KamajiControlPlane, which the
    capture removes before it deletes the workload cluster, as it removes its
    hooks; and, within the capture of `kamaji-provisioning`, a helper Cluster
    of the scripts in a namespace of its own, which the capture does not read,
    whose tenant takes the one address of the pool, deleted with the Cluster of
    the state (SPEC-0028, P5);
  - the two states whose workload cluster stops answering read past the grace
    of the conditions of the Nodes of their Machines (SPEC-0028, P5);
  - in the README of each Kamaji set, the SHA-256 of each of its files, against
    which a case checks the files, and the six cells of the row of
    `clusterctl describe cluster` (SPEC-0028, P6, P8);
  - a workflow that uploads the folders of the sets, for which TESTING.md
    amends its sentence on what no workflow uploads (SPEC-0028, P7);
  - the session of the fixtures opens two states at each run, `healthy` and
    `kamaji-healthy`, which the integration workflow names in
    `TEST_FIXTURE_STATE`, and finds the kind of each object through the kinds
    that the scripts read on the cluster of the definitions, the two of Kamaji
    among them ("Notes and deviations"; SPEC-0028, "Tests").
- Amended by SPEC-0006: the test environment has a fourth kind cluster,
  `freelens-capi-bare`, with no definition of Cluster API, which `pnpm
  e2e:cluster:up:bare` makes at the version of Kubernetes of the cluster of the
  definitions and `pnpm e2e:cluster:down` deletes with the others; the scripts
  add it to the closed list of their clusters, check its target as they check
  that of each, and the integration workflow makes it for the session of the
  overview, which shows there the state of a cluster without Cluster API
  (SPEC-0006, P18). On the cluster of the definitions, a session makes at run
  time, in a namespace of its own that it deletes at its end, three Deployments
  that pull no image, two that carry the label of a provider, one whose Pod no
  node takes and one scaled to none, and one that carries none, for the
  availability of the controllers on every view; they are no fixture of a state
  (SPEC-0006, P21).
- Amended by SPEC-0008, while implementing P9: a second set written by hand,
  `machine-states`, which a capture of every state leaves out, as it leaves out
  `machine-pool-without-machines` (`HAND_WRITTEN_STATES` of the scripts); and a
  time inside a text accepted and moved with the times of the fields after the
  words of the drain, `Drain not completed yet (started at`
  (`DRAIN_TIME_WORDS`), as after the words of the probes, every other time
  inside a text still refused (SPEC-0008, "Changes to the approved specs").
- Amended by SPEC-0009, while implementing P14: a captured set of its own,
  `rollout-states`, in the namespace `freelens-capi-rollout-states`, the
  Cluster of `without-topology` with three MachineDeployments, the rollouts of
  two asked by `spec.rollout.after`, one under `OnDelete` and one whose
  `spec.paused` a patch set, and the third at rest with percentages and the
  bounds of the autoscaler, with its row in the table of the states of
  TESTING.md, "The fixtures" (SPEC-0009, "Changes to the approved specs").
- Amended by SPEC-0012, while implementing P15: six more sets written by hand,
  `topology-states`, `topology-failed`, `topology-hook-blocked`,
  `topology-deferred`, `topology-pending` and `topology-shared-class`, each of
  one Cluster with a managed topology in a namespace of its own, which a
  capture of every state leaves out (`HAND_WRITTEN_STATES` of the scripts), with
  their rows in the table of the states of TESTING.md, "The fixtures". The first
  holds five ClusterClasses, and the last none, its Cluster naming a class of
  the first in the namespace of that set. And one more kind whose generation the
  first tier raises, a ClusterClass, with a change of `spec.kubernetesVersions`,
  set and unset: three classes of these sets have the generation of a change
  that their controller did not observe (SPEC-0012, "Changes to the approved
  specs" and "Notes and deviations").
- Amended by SPEC-0015, while implementing P15: one more set written by hand,
  `ip-addresses`, of one Cluster in a namespace of its own, with the claims and
  the addresses of an IPAM provider and its pools, which a capture of every
  state leaves out (`HAND_WRITTEN_STATES` of the scripts), with its row in the
  table of the states of TESTING.md, "The fixtures". And two definitions that no
  project publishes, AddressPool and PrefixPool of the group
  `ipam.test-environment.freelens.app`, which the scripts write and the cluster
  of the definitions alone installs: the first tier no longer serves only the
  definitions of the projects. The commands of the fixtures read the two kinds
  on that cluster and on no other, so one made before this change takes them
  when `pnpm e2e:cluster:up:definitions` runs again (SPEC-0015, "Changes to the
  approved specs" and "Notes and deviations").
- Decided by the maintainer on 2026-12-23, amending "CI" above and what later
  specs say of when a suite runs. The hosted runners are shared by every
  repository of the organization, twenty jobs at a time, and the long suites
  started on every push to `main` and on pull requests, those of the bots
  included, and held them for 15 to 40 minutes a run. So:
  - on a pull request and on a push to `main` only short tests run: the unit
    tests, and a short test in Freelens on a kind cluster with the definitions
    and the fixtures, about ten minutes at most;
  - the suites that need the real project, and the long sessions, run at night
    on `main` and when someone starts them by hand: before a release, and on the
    branch of an update of Cluster API before it is merged;
  - the pass before a milestone review runs in its workflow only when it is
    started by hand (SPEC-0007, P4).
- Decided while implementing on 2026-12-23, and not by the maintainer, to apply
  the decision above:
  - `integration-tests.yaml` keeps one file and one required check, "integration
    tests", with two scopes. The short scope, on a pull request and on a push to
    `main`, is every session of `pnpm test:integration` but the walk of the pass
    and the restricted session, then the session of the Machines. The full
    scope, at night and by hand unless the input `scope` asks for the short one,
    is every session, in the order and under the limits that it had. The walk,
    the second apply of the fixtures, the restricted session and the session of
    the large management cluster are what the short scope leaves out, since they
    took 19.3 of the 30.6 minutes of a run: 5.6, 3.6, 7.8 and 2.3;
  - the short scope applies the fixtures once, so its last session reads them
    inside the 25 minutes that their rows hold by the limits of its steps: 180,
    840 and 420 seconds, 1440 of 1500 from the start of the apply. A unit case
    holds the sum (`test/environment.test.ts`);
  - `test-environment.yaml` keeps its job of the fixtures on a push to `main` and
    on the pull requests that its paths select, and runs its job of the real
    project at night and by hand alone, so its concurrency group, which only a
    pull request used, is gone;
  - the entries of the schedules are at 06:47 and at 07:17 UTC, two in each
    workflow, one for Monday and one for the other days. GitHub starts a
    scheduled run later than its entry, by hours on some days, so the hour of an
    entry is when a run is due and not when it starts, and a first job, which
    decides for a run of the schedule whether the rest of the workflow runs,
    reads no clock. A run that the entry of Monday started always runs the rest,
    for what changes outside the repository. A run that the other entry started
    skips the rest only when the run of the schedule of the same workflow just
    before it on the same commit, the one with the highest id below its own, has
    ended in success, which the job asks the Actions API of GitHub. In every
    other case the rest runs: with no such run, with one that failed, was
    cancelled, timed out or ended in any other way, with one that is still going
    or waiting, and when the request to the API fails. So a commit of `main` is
    tried by the first run of the schedule that sees it, whenever that run
    starts. After a run of the schedule that did not succeed, the next one runs
    the rest again, and so on until one succeeds or `main` moves, also after a
    run of the entry of Monday that failed on a commit that had passed. While
    the last run of the schedule on a commit has ended in success, the runs of
    the other entry skip the rest, each short and green, and the entry of Monday
    still runs it. A run that skipped the rest ends in success, and it skipped
    because the run just before it had ended in success. So, as long as nobody
    starts an old run again, a row of successes starts with a run that ran the
    rest. A run that is still going, or waiting for a runner, has not succeeded,
    so a run that starts in the meantime runs the rest. The list that the job
    asks can lack a run created in the last few seconds: a run may then not see
    one created a few seconds before it, and reads the one before that. When the
    request does not return within the limit of the job, 5 minutes, the job is
    stopped: the rest does not run in that run, which does not end in success,
    so the next run of the schedule tries again. Only the runs before a run are
    read, so one that is started again does not read the runs that came after
    it. Only runs of the schedule are read, so a run started by hand, which
    always runs the rest, is not counted either way (TESTING.md, "The long
    suite"). Start again the last run of the schedule, not an older one: a run
    reads only the run just before it. Unit cases run the script of the first
    job with a `gh` of their own (`test/environment.test.ts`);
  - the long suites are due by hand as well on the branch of an update of the
    operator of Cluster API or of a component of the test environment, and
    before the merge of a change to what only they prove (TESTING.md, "The long
    suite");
  - this departs from the kit (`docs/testing.md`, "What runs when"), which runs
    on a pull request the suites that the changed files reach, and every suite on
    `main`: a fault that only the long suites find shows with the first run of
    the schedule after the merge, unless they were started by hand on the
    branch. TESTING.md, "The long suite", says when that is due, and how to run
    them on a workstation.
- Amended by SPEC-0011, while implementing P16: three more sets written by
  hand, `control-plane-remediating`, `control-plane-single` and
  `control-plane-external-etcd`, each of one Cluster in a namespace of its
  own, which a capture of every state leaves out (`HAND_WRITTEN_STATES` of the
  scripts), with what they add to the sessions that read every state
  (SPEC-0011, "Changes to the approved specs"); and one more entry of the times
  inside a text that a shift moves, the time of a remediation after
  `"timestamp":"` in the annotation
  `controlplane.cluster.x-k8s.io/remediation-for` of a Machine
  (`REMEDIATION_TIME_WORDS`), as after the words of the drain, every other time
  inside a text still refused.
- Decided by the maintainer on 2026-12-25, amending "Tests" above, where the
  README of each captured set is the one that the scripts write: each fixture
  set names the release of Cluster API that wrote it, and one written by hand
  the release that it was written from. A move of the pins captures again only
  the sets that the definitions of the new release refuse, and the others stay,
  as proof that the extension still reads what the release before wrote. For
  `v1.15.1` they are two, for `status.ready` of a DevMachinePool, a field that
  its definition no longer has: `machine-pools`, captured again, and
  `machine-pool-without-machines`, written again from it. Today the scripts
  write the versions of the pins in the README of a captured set, and
  `test/environment.test.ts` asks them of it, so that a move of the pins would
  ask for every captured set again; and the README of
  `machine-pool-without-machines` names no release. The scripts, that test,
  which then takes the release from the README of each set and accepts that of
  the pins or an earlier one, and that README change with the pull request of
  the move, and not before it ([ROADMAP.md](../development/ROADMAP.md), "Changes
  of scope").
- Decided while implementing the move to Freelens 2.2 on 2026-12-25, under the
  delegation for M2, for the entry above on the decision of 2026-11-26: the
  sessions in Freelens run on 2.2.0 alone, the one release of the matrix of
  `integration-tests.yaml` and of `test-environment.yaml` and the one of
  `pre-review.yaml`, since `engines.freelens` is `^2.2.0` (SPEC-0001, "Notes and
  deviations"). The required check keeps its name, "integration tests", which
  names no release, and the cluster, the pins, the fixtures and the captures do
  not change.
- Amended on 2026-12-26, decided while implementing, under the delegation for M2,
  for the review of the milestone:
  - the six Docker kinds of the development provider, `dockerclusters`,
    `dockermachines`, `dockermachinepools` and their templates, leave
    `FIXTURE_RESOURCES`, and DockerMachineTemplate leaves the kinds whose
    capacity a capture replaces. No set and no script makes an object of
    theirs, and `v1.15` does not serve them
    (cluster-api-v1.15.1:test/infrastructure/docker/config/crd/bases). The
    scripts read a namespace with the whole list in one `kubectl get`, which
    fails whole when it names a kind that the cluster does not serve, so on that
    release no fixture could be applied, checked or captured. At `v1.14.4` the
    shorter list reads the same objects. The pins do not change;
  - `pnpm e2e:fixtures:check` counted its failures as sets, and could say that 52
    of 26 sets do not read back, when each of the 26 failed both its comparison
    and its removal. It says how many sets of those checked "do not read back
    as their files, or could not be removed", each counted once, and every
    failure under it.
- Amended by SPEC-0010, while implementing P12: one more set written by hand,
  `machine-pool-states`, one Cluster with eight MachinePools in the namespace
  `freelens-capi-pool-states`, which a capture of every state leaves out
  (`HAND_WRITTEN_STATES` of the scripts), with its row in the table of the
  states of TESTING.md, "The fixtures", and its README, which names the release
  that it was written from and the lines of its sources. Its infrastructure
  pools had `status.ready`, so it was a third set to write again at the move to
  `v1.15.1`, beside the two of the entry of 2026-12-25 above; the entry of that
  move, below, says how. The scripts change in nothing else, and the rule of
  `test/fixture-coherence.ts` on the counters of a MachinePool tells a pool that
  lists no provider ID, which has no deprecated counter, from one that lists
  some (SPEC-0010, "Notes and deviations").
- Amended by SPEC-0012, "Manual verification", with its fifth pull request,
  under the delegation for M2: the scripts gain the command
  `pnpm e2e:upgrade <start|defer|ask|resume|end>`, on the real project alone,
  after the checks that a capture makes and with the target checked before every
  request. It makes one workload cluster more, `freelens-capi-upgrade`, in a
  namespace of that name, which stays between its steps and which its last step
  deletes; `down` deletes its containers with those of the other workload
  clusters. It captures nothing and changes no fixture and no pin.
- Decided while implementing the move to Cluster API `v1.15.1` on 2026-12-26,
  under the delegation for M2:
  - The pins name `v1.15.1`, and `managementKubernetes` declares `v1.34` to
    `v1.38`, the minor versions that the release supports for a management
    cluster (cluster-api-v1.15.1:docs/book/src/reference/versions.md:276-289,
    where `v1.32` and `v1.33` are for workload clusters only), amending the
    entry above that has `v1.33` to `v1.37`; the rule of Renovate allows the
    same range. The kind clusters and the workload clusters stay at `v1.37.0`.
  - For the decision of the maintainer of 2026-12-25 above, on the release that
    each set names: the scripts still write the versions of the pins in the
    README of a capture, since those are the versions that write the set at that
    moment. `readmeVersions` and `fixtureRelease` of `e2e/scripts/states.mts`,
    and `kamajiReadmeVersions` of `e2e/scripts/kamaji.mts`, read them back, and
    `test/environment.test.ts` compares the README of each captured set with the
    text that the scripts write for the versions that it names, the Kubernetes
    of the workload cluster included, since that pin can move by itself. The
    test accepts the release of the pins or an earlier one, sets no lower bound,
    and holds the list of the sets by release: `v1.15.1` for `machine-pools`,
    `machine-pool-without-machines`, `machine-pool-states`, `ip-addresses` and
    `bootstrap-content`, `v1.14.4` for every other.
  - `machine-pools` was captured again on the real project at `v1.15.1`, with new
    names, and the tests name the new ones. What that release writes otherwise in
    it: `status.initialization.provisioned` in place of `status.ready` in the
    DevMachinePool, and its condition `Paused`; the condition `MachinesUpToDate`
    on the MachinePool; `status.version` and
    `status.nodeInfo.runningInUserNamespace` on its Machines; and, from the
    ClusterClass of its quick start, `unhealthyExpressions` in place of the
    two lists of unhealthy conditions in the check of the control plane, there
    and in its MachineHealthCheck. The check of the MachineDeployments of that
    class keeps the two lists. The MachineHealthCheck of the control plane
    counts its Machine as healthy while its Node is not ready and the time of
    its check has not passed, so `currentHealthy` and `remediationsAllowed` are 1, where the
    capture before had 0, and the Machine has `HealthCheckSucceeded` `True`
    (cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:412-449;
    SPEC-0012, "Notes and deviations").
  - `machine-pool-without-machines` was written again from that capture by the
    method that its README gives, and its README names the release. Its
    MachinePool has no `MachinesUpToDate`, which the controller removes from a
    pool that has no Machines
    (cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller_status.go:113-119).
  - `machine-pool-states` was written again from that set, by the method that
    its own README gives, with the same eight pools in the same states, and
    every line of the sources that its README names was read again at `v1.15.1`.
    SPEC-0010, "Notes and deviations", says what that release writes otherwise
    in it.
  - The sets that the definitions of `v1.15.1` refuse are four, and not the two
    that the decision of the maintainer above counts: `machine-pool-states`,
    which came after it, and `topology-states` (SPEC-0012, P15), whose
    DevMachinePool had `status.ready` too. `topology-states` is written by hand
    from no capture, and every other object of it fits those definitions, so
    only the status of that DevMachinePool is written again, as the development
    provider of `v1.15.1` writes it: `status.initialization.provisioned` and the
    condition `Paused`. The rest of the set stays as `v1.14.4` writes it, its
    README still names that release and names the one object that is not of it,
    and the list of the sets by release does not change. No real project has
    that pair, a MachinePool of `v1.14.4` with a DevMachinePool of `v1.15.1`.
    The set is not written again whole, since that means to read again every
    line of the sources that its README names, and it would no longer show the
    messages of an upgrade as `v1.14.4` writes them. A unit case holds that no
    DevMachinePool of a set has `status.ready`. It holds that field alone: the
    definitions are not in the repository, and `pnpm e2e:fixtures:check` is what
    asks them of every field.
  - The Kubernetes that the README of a captured set names is that of the text
    itself, so a unit case asks that some object of the set have it in
    `spec.version` or in `status.version`, and the version before an upgrade
    too, where the README names one. It does so for the tenant of a Kamaji set
    as well.
  - The first change of the words of a row of the fixtures, on which step 1 of
    the session of the Clusters rests (SPEC-0004, "Notes and deviations"). By
    the times of the files, the Provisioning of `machine-pools` and of
    `machine-pool-without-machines` now ends about 28 minutes after them, before
    that of `rolling-out` and of `remediation`: the Machine of their control
    plane was created 115 seconds before those times, and 77 in the capture
    before. That of `machine-pool-states` goes on, through its pool with no
    Node. In the session no row changes its words before 30 minutes, not even of
    the sets of SPEC-0008, SPEC-0011 and SPEC-0028 whose Machines are older in
    the files: the model counts a Provisioning from the creation of a Machine,
    which the API server writes at the apply. The window of 25 minutes stays.
  - The six Docker kinds of the development provider, which `v1.15.1` no longer
    has, had left the scripts before this move, as the entry above says. That
    amends "Tests" above too, where the cleaning names `DockerMachineTemplate`,
    and the entry on what the machine of the capture tells of itself; the entry
    on the objects with no status no longer needs to except them.
- Amended by SPEC-0013, while implementing P14: one more set written by hand,
  `health-check-states`, one Cluster with no topology in the namespace
  `freelens-capi-health-check-states`, with nine MachineHealthChecks and four
  MachineDrainRules, which a capture of every state leaves out
  (`HAND_WRITTEN_STATES` of the scripts), with its row in the table of the states
  of TESTING.md, "The fixtures", and what it adds to the sessions that read every
  state (SPEC-0013, "Changes to the approved specs"). Its README names the
  release that it is written from, `v1.14.4`, and what `v1.15.1` would write.
  And one more kind whose generation the first tier raises
  (`GENERATION_TOGGLES`), a MachineHealthCheck, with a change of
  `spec.checks.nodeStartupTimeoutSeconds` to 0 and back: a check of the set that
  is paused has the generation of a change that its controller did not observe
  (SPEC-0013, "Notes and deviations").
- Amended by SPEC-0014, while implementing the first of its pull requests: one
  more set written by hand, `bootstrap-content`, one Cluster in the namespace
  `freelens-capi-bootstrap-content` with the KubeadmConfigs of its Machines and
  of its MachinePool in different states, which a capture of every state leaves
  out (`HAND_WRITTEN_STATES` of the scripts), with its row in the table of the
  states of TESTING.md, "The fixtures". It holds marked texts, which start with
  `never-shown-`, in the free texts of a kubeadm configuration. So what the
  cleaning of an object removes from such a configuration has one exception: the
  content of a file, a password and the token of a discovery stay when their
  value starts with that mark, which no capture holds, and any other value goes
  as before. The bootstrap tokens of an initialization and the credentials of a
  discovery by a kubeconfig file go whatever they hold. The YAML of the scripts
  writes and reads a list inside a list, which it refused, since the `mounts` of
  a KubeadmConfig are one.
- Amended by SPEC-0016, in its fourth pull request, as its "Changes to the approved
  specs" says: the scripts read and remove, on the cluster of the definitions
  alone, the seven kinds of the Cluster API Operator, at `v1alpha2`
  (`OPERATOR_RESOURCES` of the scripts), beside the kinds of the fixtures and
  those of Kamaji and of the pools. The real project, whose scripts install no
  operator, and the captures do not read them. `GENERATION_TOGGLES` gains the
  seven, each with `spec.version`, a string that the definitions bind by no rule
  and give no default, changed and put back, for the objects whose status
  observed an earlier generation. The kinds still have no fixture set: the session of
  the providers makes its objects itself, in `freelens-capi-providers`, and
  removes them at its end (TESTING.md, "The writes of the session of the
  providers").
- Amended by SPEC-0015, P15, with its fourth pull request, as its "Changes to the
  approved specs" says: the fixtures hold ExtensionConfigs, as static objects
  written by hand, in the file `extension-configs.yaml` beside the folders of the
  states, since the kind has no namespace and no set can hold it. It is no state:
  the commands of the fixtures apply it, check it and remove it with the state
  `ip-addresses`, each object by its name, and leave any other ExtensionConfig
  of the cluster. The real project still refuses the kind, as the entry above on
  the objects with no status says, so no capture has one. The texts that start
  with `never-shown-` stay in it as written (SPEC-0015, "Notes and deviations").
  The set `ip-addresses` holds two ClusterClasses more, whose upgrade plans name
  a handler of one of those objects.
- Amended by SPEC-0015, P15, with its fifth pull request: a step of the full scope
  of the integration workflow applies one state alone,
  `pnpm e2e:fixtures:up ip-addresses`, right before the session of the IP
  addresses and of the runtime extensions, beside the three steps that apply
  every state. The command is the one that the scripts had: it deletes the
  namespace of that state and the ExtensionConfigs of the fixtures, creates them
  again, and leaves every other state as it is, with its times (TESTING.md, "The
  session of the IP addresses and of the runtime extensions").
- Amended by SPEC-0015, P16, with its sixth pull request, on 2026-12-28, as its
  "Changes to the approved specs" says:
  - `pnpm e2e:cluster:up` installs, after the four providers, the IPAM provider
    `in-cluster` and the runtime extension `test-extension` of Cluster API, with a
    second `clusterctl init` from the local repository of checked files, as
    SPEC-0028, P3 installs that of Kamaji, and waits for the Deployments of both.
  - The core of the real project runs with the gate `RuntimeSDK` on:
    `EXP_RUNTIME_SDK` is among the variables that the scripts give clusterctl for
    it. `InPlaceUpdates` stays off, and so does `RuntimeSDK` on the cluster of the
    captures of Kamaji. The entry above that says that the real project runs
    without it, and refuses an ExtensionConfig, holds no more; no capture has one
    still, and `no-status` leaves the kind out, since it has no namespace.
  - A real project whose core runs without the gate is refused by `up`, by the
    captures, by the upgrade and by the sessions, which say to take the
    environment down and to bring it up again: `clusterctl init` does not change a
    core that is installed.
  - The pins gain `ipamProvider`, with its release and its two files, which
    Renovate follows, and the manifest of the test extension among the files of
    Cluster API. The check of the inventory asks each provider at its own release,
    and refuses a provider that the pins do not name.
  - The captures run with the gate on. The sets that the repository holds were
    captured with it off, and stay as they are (SPEC-0015, "Notes and
    deviations").
- Decided by the maintainer on 2026-12-30, amending "CI" above and the two
  entries of 2026-12-23: the long suites do not run on the hosted runners, at
  night either. No job of a test has more than 20 minutes there, none runs on a
  schedule, and none brings the controllers of a project up. The scenarios stay
  in this repository, for a workstation. So what this spec and the others say of
  the full scope of the integration workflow and of its steps, of the job of the
  real project of `test-environment.yaml`, and of a suite that runs at night or
  is started by hand there, holds since then of the long suite, `pnpm test:long`
  (TESTING.md, "The long suite"); and what they say of the workflow of the pass,
  of its command (SPEC-0007, "Notes and deviations").
- Decided while implementing on 2026-12-30, and not by the maintainer, to apply
  the decision above:
  - `integration-tests.yaml` has the short scope alone, seven to ten minutes of
    its job, the setup included. To stay there it leaves out, beside the walk
    and the restricted session, the session of the two extensions together, that
    of the controllers, the cluster with no definition of Cluster API, the large
    Cluster of the tree and the trees of all but twelve states. In their place
    the session of the fixtures opens once each page whose own session runs in
    the long suite, with the details of an object of its list. The limits of its
    steps are 180, 600 and 150 seconds;
  - `pnpm test:long definitions` runs the steps of the full scope in their order
    and under their limits, but for the walk, 2520 seconds, and the restricted
    session, 2700, from what they took on 2026-12-28 and 2026-12-29;
    `pnpm test:long real-project` runs those of the job of the real project. The
    command sets the variables of the sessions itself, goes on after a step that
    fails, and ends with the seconds of each. A unit test holds each limit to
    one and a half times the slowest run that TESTING.md gives
    (`test/long-suite.test.ts`);
  - `test-environment.yaml` keeps its job of the fixtures alone, and starts on a
    change to the fixtures, to the scripts that apply them or to the pins, no
    longer on one to a session or to the sources of the extension;
  - `pre-review.yaml` and `kamaji-capture.yaml` are gone: the pass and the
    captures of Kamaji run with their commands (SPEC-0007 and SPEC-0028, "Notes
    and deviations");
  - `test/workflows.test.ts` reads every workflow and holds the decision: the
    limit of each job, no schedule, and the scripts of `package.json` that a
    workflow may run;
  - a fault that only the long suite finds shows when somebody runs it, no
    longer in the night after a merge. So it is due on the branch, before a
    release, an update of Cluster API or of a component of the test environment,
    and a change to what only it proves, and the pull request says which steps
    ran, on which commit and how they ended (TESTING.md, "The long suite"). This
    departs further from the kit, which runs every suite on `main`
    (`docs/testing.md`, "What runs when").
- Decided while implementing on 2026-12-30, and not by the maintainer: the
  commands of the fixtures, `up`, `down` and `check`, work on four states at a
  time, each in a worker of the command, one for each processor of a hosted
  runner. Each state has a namespace of its own, and nearly all the time went in
  waiting for one `kubectl` after another. The files of a state are applied in
  their order, as before. A state that fails does not stop the others, and the
  command ends with every failure under the name of its state.

# SPEC-0008: Machines, list and details

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.0-beta.1`, commit `7c5d60c`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  all Verified on `main`. The model of a Machine that SPEC-0004 gave the status
  model as context (SPEC-0004, P1), the details of a node of the tree that
  SPEC-0005 gives a Machine (SPEC-0005, P17), the read of the providers that
  every view holds (SPEC-0006, P20), and the pass of SPEC-0007, which this view
  joins.
- **Approval:** Approved on 2026-12-07 under the maintainer's delegation for
  the work inside M2, after three independent reviews applied in full; the
  spec as drafted at that date, P1 to P10 included; it is reviewed with the
  rest of M2 at its review

## Goal

An operator sees every Machine of the namespaces they chose, live, with its
health and its activity in the words of the project, the Cluster it belongs to,
the Node it became, the version it runs and the one it should, and how far a
deletion has gone. One click opens the details of a Machine, which explain it
part by part: its Node and the addresses it answers at, its versions, when the
certificates of a control plane Machine expire, each stage of its deletion with
its start and its limit, the objects it names, and its conditions with their
weight. The view only reads.

## Upstream reference

The sources were read at the tag and commit of each. They are a reference for
behavior and for the domain: no code, text or style is copied from them. The
facts come from SPEC-0001, R2.38 to R2.55 and the rules it cites, and the rules
of status from SPEC-0003, which every rule below cites; where a rule needs a
fact that neither holds, it cites the source.

| Source                                   | At                          | Read for                                                                                                                                                                                                                                                   |
| ---------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api`            | `v1.14.4`, `4356c154f4a7`   | The types and the definition of Machine at `v1beta2`; the Machine controller, its phases, its status and its deletion flow; the Node that the controller reads in the workload cluster; the book, "Machine" of the concepts and "Machine deletion process" |
| `kubernetes-sigs/cluster-api`            | `v1.15.0-beta.1`, `7c5d60c` | What the next minor changes in a Machine: `status.deletion.nodeDeletionStartTime` and the default of the gate `MachineTaintPropagation`                                                                                                                    |
| `freelensapp/freelens`                   | `v2.1.0`, `c4700f9`         | The list layout, the drawer, the details of the host, the stores and their subscriptions, the navigation, the themes, as SPEC-0004 read them                                                                                                               |
| `freelensapp/freelens-example-extension` | `5c75d60`                   | The template, which the kit pins                                                                                                                                                                                                                           |

As in SPEC-0004, a path with no prefix is in `kubernetes-sigs/cluster-api` at
`v1.14.4`, and any other path is prefixed with the name of its source and a
colon; `kit` is the Freelens extension kit at `v0.1.9`, and `crd` is
`core/config/crd/bases/cluster.x-k8s.io_machines.yaml`. The documents of this
repository are cited by their name and a section. A statement that SPEC-0001
marks as an inference keeps that mark here. A rule that SPEC-0001, SPEC-0003,
SPEC-0004, SPEC-0005, SPEC-0006 and the kit do not settle is marked "Proposed:"
with its reason and the facts it rests on, and numbered from P1 in the order
in which it was first proposed. A rule of another spec is always cited with
its spec, as "SPEC-0004, P19", so that the series never mix. Every rule
proposed here is listed again under "Notes and deviations", and every rule of
an approved spec that it changes under "Changes to the approved specs".

## Scope

Included:

- The model of Machine at `v1beta2`, with its whole types written from the
  schema of the release (SPEC-0001, A4), listed in `customResources`
  (SPEC-0001, A7), in place of the model that SPEC-0004 gave the status model
  as context (SPEC-0004, P1).
- The page of the Machines and its sidebar entry, the third child of the root
  entry of the extension (P10).
- The list, in the grammar of the kit and of SPEC-0004, with the status of
  SPEC-0003.
- The details: the extension's own, which the list opens (SPEC-0001, A7), the
  same content in the details of the host (SPEC-0004, S5), and the sections of
  a Machine shared with the details of a Machine of the tree of its Cluster
  (SPEC-0005, P17), so that a Machine reads the same everywhere (P1).
- What the details add to what the tree shows of a Machine today: its Node as
  the Machine knows it, the addresses, the versions, the expiry of the
  certificates of a control plane Machine, the stages of its deletion with
  their start and their limit, the objects it names, its readiness gates and
  its taints.
- The reads of the page, through the subscription of the list layout of the
  host (SPEC-0004, P19), with the kinds of the providers that its Machines name
  (P8), and those of the details of a Machine outside the namespaces of the
  page, through stores of its own (SPEC-0004, P31; P7).
- The states that are not the happy one.
- The documents that this view changes, in the same pull request (kit,
  `docs/process.md`, "The loop"): DESIGN.md ("Navigation", the children of the
  root entry, and where the objects of a Cluster other than the Cluster wait
  for a page of their kind, and "Words", the words of this view), AGENTS.md
  ("CRD KubeObject Pattern", the model of Machine, and the field of a
  KubeadmControlPlane that P5 reads),
  ARCHITECTURE.md ("What it reads"), TESTING.md (the fixture set that this
  view adds) and TRY-IT.md (the walk through this view on the demo), the
  README ("Supported APIs", the row of Machine), and the pass of SPEC-0007 (its
  catalog, with the entries of this view).

Excluded, and where it goes:

- MachineSets and MachineDeployments, and the MachineSet that a Machine belongs
  to beyond its name and its link: SPEC-0009.
- MachinePools, and the Machines of a pool beyond what every Machine shows:
  SPEC-0010.
- The control plane that a control plane Machine belongs to, beyond its name,
  its link and the one field that P5 reads, and the health of etcd and of the
  components, which are readiness gates here (SPEC-0001, R2.55): SPEC-0011.
- MachineHealthChecks and MachineDrainRules, beyond the conditions that a
  health check writes on a Machine (SPEC-0001, R2.53, R2.54) and the drain that
  the deletion of a Machine reports: SPEC-0013.
- The Node of the workload cluster itself, its Pods and its conditions read
  there: the view reads nothing in the workload cluster (SPEC-0001, A13);
  from a Machine to its Node, once that cluster is in Freelens, is SPEC-0023.
- The events of a Machine: SPEC-0017.
- Every action on a Machine, deleting one, marking one to go first, forcing or
  skipping a remediation: SPEC-0021.
- A filter of the list by its state with buttons, as the overview has: the
  search on the words of the state columns is the filter by state of this
  list (P3), and the buttons of the overview stay (SPEC-0006, P7).
- The Secret that `spec.bootstrap.dataSecretName` names: never read, as no
  Secret is (SPEC-0001, A3; kit, `docs/safety.md`).

## The host and the project, as read

What a Machine carries, as the facts of SPEC-0001 record it, with the lines of
the sources where this spec needs more than SPEC-0001 holds:

1. **Six kinds, one of them here.** Machine is in `cluster.x-k8s.io`,
   namespaced, served at `v1beta1`, deprecated, and `v1beta2`, the storage
   version; its short name is `ma`; it has the `status` subresource and no
   `scale` (crd:9-19, 46-47, 725-727, 1478-1481;
   api/core/v1beta2/machine_types.go:797-799). Its printer columns at
   `v1beta2` are Cluster, Node Name, Provider ID, Failure domain, Ready,
   Available, Up-to-date, Internal-IP, External-IP, OS-Image, Paused, Phase,
   Age and Version, five of them at priority 10, Provider ID, Internal-IP,
   External-IP, OS-Image and Paused (crd:729-791).
2. **What it names.** `spec.clusterName`, immutable, names the Cluster of its
   namespace (api/core/v1beta2/machine_types.go:417-421;
   core/webhooks/admission/machine.go:111-116);
   `spec.bootstrap.configRef` and `spec.infrastructureRef` are
   `ContractVersionedObjectReference`, `apiGroup`, `kind` and `name` with the
   version from the contract labels of the definition (SPEC-0001, A2;
   api/core/v1beta2/common_types.go:390-417); `spec.bootstrap.dataSecretName`
   names the Secret of the bootstrap data, which the controller writes from the
   bootstrap object (api/core/v1beta2/machine_types.go:789-794;
   core/reconcilers/machine/machine_controller_phases.go:223-234).
3. **Its owner.** A Machine has a controller reference to its MachineSet, its
   MachinePool or its control plane; a stand-alone Machine is owned, not
   controlled, by its Cluster
   (core/reconcilers/machineset/machineset_controller.go:1243-1244;
   core/reconcilers/machinepool/machinepool_controller_phases.go:490-491;
   core/reconcilers/machine/machine_controller.go:450-460, 1087-1111). The
   labels say the rest: `cluster.x-k8s.io/cluster-name` always, set by the
   defaulting webhook from `spec.clusterName` on every Machine
   (api/core/v1beta2/common_types.go:30;
   core/webhooks/admission/machine.go:61); `cluster.x-k8s.io/control-plane`,
   with an empty value, and `cluster.x-k8s.io/control-plane-name` on a control
   plane Machine, set by the
   control plane provider, the second a hash when the name is longer than 63
   characters; `cluster.x-k8s.io/set-name` and `cluster.x-k8s.io/pool-name` on
   the Machines of a MachineSet and of a MachinePool, each a hash under the
   same rule; and `cluster.x-k8s.io/deployment-name`, copied as it is
   (api/core/v1beta2/machine_types.go:30-52;
   core/reconcilers/machineset/machineset_controller.go:1350-1358;
   core/reconcilers/machinepool/machinepool_controller_phases.go:524-526). The
   owner of a Machine is read from its owner references, never from those
   labels (SPEC-0003, "What it takes and returns").
4. **Its Node.** `status.nodeRef` is set once, when a Node of the workload
   cluster has the same `spec.providerID`, and no code clears it;
   `status.nodeInfo` is copied from that Node at each reconcile that finds it
   (SPEC-0001, R2.39). Inference, of SPEC-0001, R2.39: after the Node is
   deleted, `nodeRef` and `nodeInfo` keep their old values; the view shows the
   fields as they come. `status.addresses`, typed `Hostname`, `ExternalIP`,
   `InternalIP`, `ExternalDNS` and `InternalDNS`, and `status.failureDomain`
   are copied from the infrastructure machine once it is provisioned and
   reports a provider ID (SPEC-0001, R2.38;
   api/core/v1beta2/common_types.go:308-319). `nodeInfo` holds what the Node
   reports of itself, the fields of the schema: `architecture`, `bootID`,
   `containerRuntimeVersion`, `kernelVersion`, `kubeProxyVersion`, which the
   schema describes as deprecated (SPEC-0001, A5), `kubeletVersion`,
   `machineID`, `operatingSystem`, `osImage`, `swap.capacity` and `systemUUID`
   (crd:531-589). All of it comes from the workload cluster through the
   controller: the view reads none of it there (SPEC-0001, A13).
5. **What the states leave empty.** Before the Cluster is provisioned and its
   control plane initialized, `NodeReady` and `NodeHealthy` are Unknown
   `InspectionFailed`, "Waiting for Cluster
   status.initialization.infrastructureProvisioned to be true" or "Waiting for
   Cluster control plane to be initialized" (SPEC-0001, R2.50;
   core/reconcilers/machine/machine_controller_status.go:263-276). After that,
   with the infrastructure never provisioned, `spec.providerID`, `nodeRef`,
   `nodeInfo`, `addresses`, `failureDomain` and `infrastructureProvisioned`
   stay empty, the phase is `Pending` or `Provisioning`, and the two are
   Unknown `InspectionFailed`, "Waiting for <InfraKind> to report
   spec.providerID"; provisioned with no Node yet, `nodeRef` and `nodeInfo`
   stay empty, the phase is `Provisioned`, and the two say "Waiting for a Node
   with spec.providerID <id> to exist" (SPEC-0001, R2.42;
   core/reconcilers/machine/machine_controller_status.go:400-412). A Machine
   with only a user `dataSecretName` never reports
   `bootstrapDataSecretCreated` nor the phase `Provisioning` (SPEC-0001, R2.38;
   core/reconcilers/machine/machine_controller_phases.go:153-156).
6. **The phase.** A closed set, `Pending`, `Provisioning`, `Provisioned`,
   `Running`, `Updating`, `Deleting`, `Deleted`, `Failed` and `Unknown`, the
   last three never set by the controller; the rules run in order and the last
   match wins (SPEC-0001, R2.43). Inference, of SPEC-0001, R2.44: a Machine
   never goes back to `Pending` and stays `Running` after its Node is deleted,
   since `nodeRef` is never cleared; `NodeHealthy` False `NodeDeleted` is the
   signal. `status.lastUpdated` moves at each change of phase (SPEC-0001,
   R2.40).
7. **The versions.** `spec.version` is the version wanted, which the webhook
   prefixes with `v` (core/webhooks/admission/machine.go:63-66, 118-125);
   `status.nodeInfo.kubeletVersion` is the one the Node reports (SPEC-0001,
   R2.39). `UpToDate` has three writers (SPEC-0001, R2.52): the Machine
   controller, for the Machines of a MachineSet that a MachineDeployment owns,
   which compares the template of the MachineSet with that of the
   MachineDeployment, not the Machine, and says `Updating` while an in-place
   update runs or the kubelet version differs from `spec.version`
   (core/reconcilers/machine/machine_controller_status.go:658-741); the
   MachinePool controller, for the Machines of a pool, `True` on every one that
   is not deleting, which compares nothing
   (core/reconcilers/machinepool/machinepool_controller.go:448-484); and the
   KubeadmControlPlane for its own Machines. A stand-alone Machine, and one of
   a stand-alone MachineSet, has none.
8. **The certificates.** `status.certificatesExpiryDate` exists only on
   Machines labelled `cluster.x-k8s.io/control-plane`, parsed from the
   annotation `machine.cluster.x-k8s.io/certificates-expiry` on the Machine
   or on its bootstrap object, and reset to nothing when neither has it
   (SPEC-0001, R2.40, and the annotation in its list of annotations). The
   KubeadmControlPlane writes that annotation on the KubeadmConfig of each of
   its Machines that has a Node and is not deleting, once the control plane is
   initialized, from the certificate of the API server read in the workload
   cluster, so that a control plane Machine still provisioning has no date yet
   (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:1722-1772);
   the Machine controller then reads it from the bootstrap object. It rolls a
   Machine when its certificates expire within
   `spec.rollout.before.certificatesExpiryDays` days, a field whose minimum is
   7 and which has no default: unset, the control plane rolls nothing for the
   certificates
   (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:592-597;
   controlplane/kubeadm/pkg/filters.go:80).
9. **The deletion.** Once `deletionTimestamp` is set the controller walks the
   stages in order: the pre-drain hooks, the drain of the Node, the wait for
   the volumes to detach, the pre-terminate hooks, the deletion of the
   infrastructure machine, of the bootstrap object and of the Node, and the
   removal of the finalizer (SPEC-0001, R2.49;
   core/reconcilers/machine/machine_controller.go:471-686). `status.deletion`
   is absent until a stage with a start time starts, and then holds
   `waitForPreDrainHookStartTime`, `nodeDrainStartTime`,
   `waitForNodeVolumeDetachStartTime` and
   `waitForPreTerminateHookStartTime`, each set when its stage starts and
   never cleared (SPEC-0001, R2.41; api/core/v1beta2/machine_types.go:613-616).
   The pre-drain hooks, the drain, the wait for the volumes and the deletion of
   the Node run only when the Node may be deleted, which four causes deny: the
   Machine has no `nodeRef`; its Cluster is deleting; its control plane is
   deleting; or no active control plane Machine of the Cluster is left, active
   being one with no `deletionTimestamp`
   (util/collections/machine_filters.go:137-142), whatever the role of the
   Machine being deleted, a cause that a control plane
   externally managed, `status.externalManagedControlPlane` of the contract,
   lifts, since such a control plane has no Machines (SPEC-0001, R2.41;
   core/reconcilers/machine/machine_controller.go:480-497, 656, 767-856;
   util/util.go:104-105). A fifth cause that the switch of the controller
   names, the last control plane member, is never returned at `v1.14.4`
   (core/reconcilers/machine/machine_controller.go:79, 484).
   Inference, of SPEC-0001, R2.41: a Machine that never had a Node, or that
   goes with its Cluster, shows at most `waitForPreTerminateHookStartTime`. The
   drain is also skipped once the pre-terminate wait started, when the
   infrastructure machine is gone or deleting, once
   `spec.deletion.nodeDrainTimeoutSeconds` has elapsed since the drain started,
   and with the annotation `machine.cluster.x-k8s.io/exclude-node-draining`;
   the wait for the volumes is skipped under the same rules, with
   `nodeVolumeDetachTimeoutSeconds` and
   `machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach`, and when the
   Node is unreachable (core/reconcilers/machine/machine_controller.go:688-728,
   984-990). Past its limit a stage is skipped, and the flow moves on: no stage
   stays in progress beyond its limit. The `Deleting` condition names the stage
   as its reason and, for the drain, says what holds it: "Drain not completed
   yet (started at <time>):" and the Pods, those with a deletion timestamp,
   those that failed eviction, those waited for, with the reason of each
   (core/reconcilers/machine/drain/drain.go:469-540); `Ready` repeats the stage
   and, after 15 minutes, says that it has lasted more than 15 minutes, and
   after 5 minutes of drain what the delay is likely due to (SPEC-0001, R2.47;
   core/reconcilers/machine/machine_controller_status.go:829-856). The limits
   are `nodeDrainTimeoutSeconds` and `nodeVolumeDetachTimeoutSeconds`, unset or
   0 for no limit, and `nodeDeletionTimeoutSeconds`, 10 by default, 0 for
   retrying forever, measured from the `deletionTimestamp` at `v1.14.4`, so
   that after minutes of drain its 10 seconds have passed when the stage
   starts and the controller moves on after its first window of retries, 10
   seconds, one every 2 seconds, and from the new
   `status.deletion.nodeDeletionStartTime` at `v1.15`
   (api/core/v1beta2/machine_types.go:513-531;
   core/webhooks/admission/machine.go:74-78;
   core/reconcilers/machine/machine_controller.go:149-150, 660-677, 730-763;
   cluster-api-v1.15.0-beta.1:api/core/v1beta2/machine_types.go:548, 775-780;
   cluster-api-v1.15.0-beta.1:core/reconcilers/machine/machine_controller.go:663-664).
10. **The readiness gates and the taints.** `spec.readinessGates`, each a
    condition type with a polarity, add to the summary `Ready` (SPEC-0001,
    R2.46); a KubeadmControlPlane sets four on every control plane Machine,
    and six with managed etcd (SPEC-0001, R2.55). `spec.taints`, each `key`,
    `value`, `effect` and `propagation`, `Always` or `OnInitialization`, reach
    the Node only with the gate `MachineTaintPropagation`, off at `v1.14.4` and
    on by default at `v1.15` (api/core/v1beta2/machine_types.go:492-507;
    api/core/v1beta2/common_types.go:436-489;
    core/reconcilers/machine/machine_controller_noderef.go:338-345;
    feature/feature.go:111; cluster-api-v1.15.0-beta.1:pkg/features/features.go:118).
11. **What the host shows of a Machine.** The details of the host show the
    metadata, the printer columns of the definition, the conditions painted by
    their status, which paints `Deleting` at rest, `False`, as an error, and a
    deletion in progress in no color, and the events (SPEC-0001, R7.3 to R7.6);
    their menu holds the actions of the host, which the views of the extension
    never open for an object of Cluster API (SPEC-0001, A7). The tree of a
    Cluster shows each Machine as a node, with its status, its version, its
    provider ID, the name of its Node, and the stage of its deletion, and opens
    its details in the drawer over the tree (SPEC-0005, P17;
    `src/common/views/node-details.ts`). `clusterctl describe cluster` shows
    the Machines of a Cluster as a row each, or grouped when their conditions
    are alike (SPEC-0001, R4.24, R4.25).

## Design

### A list with its details, and why

The task comes first (kit, `docs/design.md`, "Start from the tasks"). An
operator who runs clusters with Cluster API comes to the Machines for three
things:

1. **Notice**, across every Cluster of the namespaces they chose, the Machines
   that are not healthy, that are stuck before their Node, that run a version
   other than the one wanted, or that are deleting for too long: among many,
   at a glance.
2. **Understand** one of them: which Node it became and at which addresses,
   what the Node reports of itself, what the project says is wrong, how far
   its deletion has gone and what holds it, and, for a control plane Machine,
   when its certificates expire.
3. **Find** what carries it: its Cluster, the owner that will replace it, the
   infrastructure machine and the bootstrap object of its providers, and go to
   it.

A list is the shape of the first, as it is for the Clusters (SPEC-0004, "A
list with its details, and why"), and the details are the shape of the second
and the third. The tree of a Cluster already shows its Machines (SPEC-0005),
but one Cluster at a time, and under their owners: the question of the first
task crosses the Clusters, and the tree does not answer it. Both the list and
the details are the components of the host (kit, `docs/design.md`, "Lists",
"Details"), so the view is standard.

What the view shows, point by point, with what the host shows of any custom
resource (SPEC-0001, R7.3 to R7.6) and what `clusterctl describe cluster` shows
of a Machine (SPEC-0001, R4.22 to R4.26):

1. **The health in the words of the project**: `Ready` sums a Machine up, with
   the exceptions of SPEC-0003 (SPEC-0003, the rule of Machine; SPEC-0001,
   R2.46). The host shows the status of `Ready`, `Available` and `Up-to-date`
   as columns (fact 1); `clusterctl describe cluster` shows the `Ready` of a
   Machine, or of a group of Machines, and its reason (SPEC-0001, R4.22,
   R4.24).
2. **What the Machine is doing**: its activities and for how long (SPEC-0003,
   "Activity"), among them a deletion, with its stage.
3. **The tone and the freshness of the health**, as every view of M1 shows them
   (SPEC-0003, D2, "Freshness"), the mark Controller not available among them
   (SPEC-0003, P24).
4. **The Node, as the Machine knows it**: its name, the addresses by type, the
   failure domain, the provider ID, and what the Node reports of itself; and,
   with no Node yet, why, in the words of `NodeReady` and `NodeHealthy` (fact
   5). The host shows the Node name and, at priority 10, the two addresses and
   the OS image (fact 1); `clusterctl describe cluster` shows no Node.
5. **The versions**: the one wanted and the one the kubelet reports, and
   whether the Machine is up to date, in the words of its owner (fact 7). The
   host shows `spec.version` alone (fact 1).
6. **The certificates of a control plane Machine**: when they expire, how long
   is left, and the threshold at which its control plane rolls it, where it
   sets one (fact 8). Neither the host nor `clusterctl describe cluster` shows
   it.
7. **The deletion, stage by stage**: which stages ran, when each started, how
   long it lasted against its limit, which were skipped and why, and what
   holds the drain (fact 9). The host paints a deletion in no color (fact 11);
   `clusterctl describe cluster` shows the reason of `Ready` (SPEC-0001,
   R4.26).
8. **The references as links**: the Cluster and the owner to the views of the
   extension, the bootstrap object and the infrastructure machine to the
   details of the host at the version of their contract, when the view read
   them (SPEC-0001, A2, A6; SPEC-0004, P18; P8).
9. **The readiness gates and the taints**, as the project sets them (fact 10).
10. **The conditions with their weight** (SPEC-0003, H3), and **every refusal
    said as one** (kit, `docs/design.md`, "States that are not the happy one").

A sketch of the details of a worker Machine that runs, with the names of a
fixture and with the messages left out:

```text
Machine: freelens-capi-md-md-0-abcde-fghij                        [copy] [x]
  (the metadata of the host)
Status
  Health          [Healthy] on Ready
  Activities      Idle
  Ready           True  Ready  since 10:04, 3h
  Phase           Running, since 10:04
Place
  Cluster         freelens-capi-md                              (the Clusters)
  Owner           MachineSet freelens-capi-md-md-0-abcde           (the tree)
  Role            Worker
Node
  Name            freelens-capi-md-md-0-abcde-fghij
  Addresses       InternalIP 172.18.0.5
                  Hostname freelens-capi-md-md-0-abcde-fghij
  Failure domain  fd1
  Provider ID     docker:////freelens-capi-md-md-0-abcde-fghij  [copy]
  Reports         kubelet v1.37.0, linux amd64, Ubuntu 22.04.5 LTS,
                  6.8.0-45-generic, containerd://1.7.27
                  More: kube-proxy v1.37.0 (deprecated), machine ID, system
                  UUID, boot ID, swap
Versions
  Wanted          v1.37.0
  Reported        v1.37.0
Bootstrap         KubeadmConfig freelens-capi-md-md-0-abcde-fghij   (the host)
                  data Secret freelens-capi-md-md-0-abcde-fghij, not read
                  Data Secret created: Yes
Infrastructure    DevMachine freelens-capi-md-md-0-abcde-fghij      (the host)
                  Provisioned: Yes
Conditions        [Ok] Ready ... [At rest] Deleting ... [At rest] Paused ...
```

The Deletion section, on a worker Machine whose drain is in progress; the
Status above it then reads the health as N/A, since the model gives a deleting
object none (SPEC-0003, "The rule every kind follows"), the activity Deleting
with its duration, the phase `Deleting`, and `Ready` `False` with its message:

```text
Deletion          started 10:14:02, 4m12s
  Pre-drain hooks  did not run
  Drain            DrainingNode, in progress since 10:14:02, 4m12s, no limit
                   (the lines of the condition, nested)
  Volumes          not yet, no limit
  Pre-terminate    not yet
  Infrastructure   not yet
  Bootstrap        not yet
  Node             not yet, limit 10s from the start of the deletion
```

### What the view reads

| Kind                                                            | Version                                   | Where                                                                                              | For                                                                                                                                                                                              | Facts                     |
| --------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| Machine                                                         | `v1beta2`                                 | The namespaces of the filter (SPEC-0004, P19); the namespace of a Machine opened outside them (P7) | The rows and the details                                                                                                                                                                         | SPEC-0001, R2.38 to R2.55 |
| Cluster                                                         | `v1beta2`                                 | The same                                                                                           | The Cluster of a Machine, its link, and whether it or its control plane is deleting, a cause of the skipped stages of a deletion (fact 9)                                                        | SPEC-0001, A13            |
| MachineSet, MachineDeployment, MachinePool                      | `v1beta2`                                 | The same                                                                                           | The owner of a Machine, as the status model reads them (SPEC-0003, "What it takes and returns"), and its link to the tree                                                                        | fact 3                    |
| KubeadmControlPlane                                             | `v1beta2`                                 | The same                                                                                           | The owner of a control plane Machine, whether it is deleting (fact 9), and the threshold of its certificates (P5)                                                                                | fact 3, fact 8, fact 9    |
| A control plane of another provider                             | The version that its contract label gives | The same                                                                                           | The owner of a control plane Machine of another provider (SPEC-0028), whether it is deleting and whether it is externally managed, `status.externalManagedControlPlane` of the contract (fact 9) | SPEC-0001, A2             |
| MachineHealthCheck                                              | `v1beta2`                                 | The same                                                                                           | The threshold of the tone of a Machine, as the status model reads it (SPEC-0003, D2)                                                                                                             | SPEC-0003, D2             |
| The bootstrap objects and infrastructure machines               | The version that its contract label gives | The same                                                                                           | The targets of the links of the details, so that a link opens an object that is there (SPEC-0004, P18; P8)                                                                                       | SPEC-0001, A2, A6         |
| The Deployments of the providers, and the kinds of the operator | `apps/v1`; `v1alpha2`                     | The whole cluster, then the namespaces of the filter (SPEC-0006, P3)                               | `controllers` of the status model, through the one read of the frame, which the page holds as the page of the Clusters does (SPEC-0006, P20; DESIGN.md, "The controllers of the providers")      | SPEC-0003, P24            |
| CustomResourceDefinition                                        | `apiextensions.k8s.io/v1`                 | One by its name                                                                                    | The contract label of the kind of a bootstrap object, of an infrastructure machine and of a control plane of another provider (SPEC-0004, P3)                                                    | SPEC-0001, R1.16, A2      |

Every kind is read through the stores of the host, watched, as SPEC-0004, P19
says, and through no client of the extension's own (kit, `docs/safety.md`,
"Reading"). The view reads no Secret, nothing in the workload cluster, and no
field of a KubeadmControlPlane but those that SPEC-0003 reads, `spec.replicas`
and `spec.version` as SPEC-0004 reads them, and
`spec.rollout.before.certificatesExpiryDays` (P5; SPEC-0001, A3). It never
requests `v1beta1` (SPEC-0001, A2, A3).

### The model of a Machine

`src/renderer/api/machine/machine-v1beta2.ts` holds the model, as AGENTS.md
asks ("CRD KubeObject Pattern", "Adding an API"), with the `static` metadata of
the Machine of `context-models.ts`, which it replaces (SPEC-0004, P1), listed
in `customResources` of the registration, since the kind now has a page
(SPEC-0001, A7). Its types are the whole `spec` and `status` of the schema of
the release (SPEC-0001, A4): `MachineSpec` with `clusterName`, `bootstrap`,
`infrastructureRef`, `version`, `providerID`, `failureDomain`,
`minReadySeconds`, `readinessGates`, `deletion` and `taints`, with `Bootstrap`,
`MachineReadinessGate`, `MachineDeletionSpec` and `MachineTaint`;
`MachineStatus` with `conditions`, `initialization`, `nodeRef`, `nodeInfo`,
`lastUpdated`, `addresses`, `failureDomain`, `phase`,
`certificatesExpiryDate`, `observedGeneration`, `deletion` and `deprecated`,
with `MachineInitializationStatus`, `MachineDeletionStatus` and the deprecated
block (api/core/v1beta2/machine_types.go:415-531, 555-725, 727-755, 781-795).
The `deprecated` block is typed and never shown but where SPEC-0003 reads its
failure fields (SPEC-0003, "The rule of each kind"). The fields of `nodeInfo`
are the eleven of the schema (fact 4), which the controller copies as they
are (SPEC-0001, R2.39). The status model keeps the plain-data types that it
reads of a Machine (SPEC-0003, "Where it lives"); the model of this view
extends them, as the model of a Cluster extends those of a Cluster (SPEC-0004,
"The model of a Cluster").

**P1.** Proposed: the sections of the details that are the Machine's, Status,
Node, Versions, Certificates, Deletion, Bootstrap and Infrastructure, Readiness
gates, Taints and Conditions, are one content wherever the details of a Machine
open: the details of the extension over the list of this page, the panel of
the extension in the details of the host (SPEC-0004, S5, P16), and the details
of a Machine of the tree of its Cluster (SPEC-0005, P17). The pure functions go
to `src/common/views/machine-details.ts`, as data with the targets of their
links given by the caller, and the component to
`src/renderer/details/machine-details.tsx`, which `object-details.tsx` renders
in the place of the section of the facts of a node when the node is a Machine
(`src/common/views/node-details.ts`, the facts of a kind), and which the drawer
of this page and its panel render after the metadata. What is not shared is
what the tree builds for every node: the metadata of the host, the section
Place with the owners and the way the tree found the node, and the targets of
the links, which go to nodes of the tree there (SPEC-0005, P5) and to the views
of the extension here (SPEC-0004, P6). A Machine that reads differently in the
tree and on its page would make the operator doubt one of the two; one content,
tested once for the shared sections, cannot.

### The page and its sidebar entry

The page, `machines`, is the third child of the root entry of the extension,
"Machines", with the order 30, after "Management Cluster" and "Workload
Clusters" (P10); the root keeps its target. Its id of the list is
`clusterApiMachinesTable` (SPEC-0004, P5), its parameter `details`,
`<namespace>/<name>` of the Machine whose details are open (SPEC-0004, P6). The
page tells apart, before its list, the four cases of SPEC-0004, P20 from the
API of Machines at `v1beta2` that the host registers and from its store of
definitions: the host still checking, Cluster API not installed, Machines
served at an older version alone, and the kind served.

**P10.** Proposed: the entry of the page is the third child of the root entry
"Cluster API", titled "Machines", text only, with the order 30, after
"Management Cluster" at 10 and "Workload Clusters" at 20 (SPEC-0006, P1); the
root keeps the page of the Clusters as its target (SPEC-0004, P4); and each
kind that M2 gives a page takes the next child, by tens, in the order of the
rows of its roadmap. DESIGN.md, "Navigation" settles the first two children and
nothing of a third. One child per kind, in the order in which an operator meets
them, the fleet, then its Machines, then what owns them, is the order of the
roadmap; tens leave room for a page that M2 adds between two without renumbering
the others.

**P2.** Proposed: the page takes a second parameter, `cluster`,
`<namespace>/<name>` of a Cluster, and shows the Machines of that Cluster
alone, as a filter chip in the header of the list that a click, or Enter or
Space on it, removes, which also removes the parameter; the filter adds an
entry to the history of the frame, as the filter of the overview does
(SPEC-0006, P2). The details of a Cluster open the page with it from a row of
their workers and of their control plane, "n Machines", beside the links to the
tree that they keep (SPEC-0005, P5); the tree does not, since it already shows
the Machines of its Cluster. A fleet has Machines by the hundred, and the
Machines of one Cluster are the second most common question after the Machines
in trouble; the search of the layout matches the Cluster column too (P3), so
the chip is the shape of the address, not the only way. A view that opens the
page passes no parameter with an empty value (SPEC-0006, P2). This is the
filter by Cluster that the exit of M2 asks of every list (ROADMAP.md, M2).

### The list

The list is the list layout of the host with the props of the list of the
Clusters (SPEC-0004, "The list"): no selection, no menu, no remove button, an
empty cell of the menu in the header, `onDetails` to the details of the
extension, the adapters of the stores as `store` and `dependentStores`, `items`
and `isReady` as SPEC-0004, P19 reads them, `searchFilters` of P3, the sorting
of P3, `customizeHeader` of SPEC-0004, P25, and `sortByDefault` set to the
Cluster column. The columns, left to right, in the grammar of SPEC-0004, P7,
the columns of the domain first and the three of state after them, with what
each shows, what it sorts by, and what it shows when its value is missing:

| Column    | Shows                                                                                                                                                                                          | Sorts by                                                                                                                                                                 | When missing                                                                                                                                             |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name      | The name, a button that opens the details (SPEC-0004, P13), truncated, whole in its tooltip                                                                                                    | The name                                                                                                                                                                 | Never missing                                                                                                                                            |
| Namespace | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                               | The namespace                                                                                                                                                            | Never missing                                                                                                                                            |
| Cluster   | `spec.clusterName`, a link to the details of the Cluster on the page of the Clusters (SPEC-0004, P6), or text when the view did not read the Cluster, with why in its tooltip (SPEC-0004, P18) | The triple of the Cluster, the Role and the name, which the callback returns as the counters of SPEC-0004, P28 return arrays, so that one column gives the default order | Never missing                                                                                                                                            |
| Role      | "Control plane" when the label `cluster.x-k8s.io/control-plane` is present, else "Worker" (fact 3)                                                                                             | Control plane first                                                                                                                                                      | Never missing                                                                                                                                            |
| Node      | `status.nodeRef.name`; after the Node is deleted, the name with the mark Gone, from `NodeHealthy` `False` `NodeDeleted` (SPEC-0001, R2.44), its message in the tooltip                         | The name of the Node, those with none last                                                                                                                               | N/A, with the reason and the message of `NodeReady` in the tooltip, "Waiting for a Node with spec.providerID ... to exist" (fact 5)                      |
| Version   | `spec.version`; when `status.nodeInfo.kubeletVersion` differs, both, "wanted v1.37.0, reported v1.36.4", with the mark of `UpToDate` of P4                                                     | The version wanted, as versions sort (SPEC-0003, the parser of versions)                                                                                                 | N/A, with "not set" in the tooltip                                                                                                                       |
| Activity  | Each activity in a mark of its tone, with its state when it is not Progressing and its duration, in the order of the closed set of SPEC-0003 (SPEC-0004, P7)                                   | The order of SPEC-0004, P28                                                                                                                                              | Idle, as the Clusters show it                                                                                                                            |
| Condition | The word of the health in its tone, then the word stale when the health has a mark of freshness (SPEC-0004, P12), and the mark Controller not available (SPEC-0003, P24)                       | The order of the healths (SPEC-0004, P28)                                                                                                                                | N/A for a deleting Machine, to which the model gives no health (DESIGN.md, "Words"), with the stage of its deletion in the tooltip, this view's addition |
| Status    | The headline of the message of `Ready` (SPEC-0004, P11), truncated, the whole message nested in its tooltip; for a Machine that the view could not read, the reason (DESIGN.md, "Words")       | Its text, as SPEC-0004, P28 sorts the Clusters                                                                                                                           | N/A, with "not written yet" in the tooltip                                                                                                               |
| Age       | The age component of the host                                                                                                                                                                  | The creation time                                                                                                                                                        | Never missing                                                                                                                                            |

The phase is never a column; the details show it (SPEC-0004, P10): a Machine
stays `Running` after its Node is deleted (fact 6), and the column would say
so. No cell is empty: a missing value says N/A with the reason in its tooltip
(kit, `docs/design.md`, "Lists"; DESIGN.md, "Words"). The default sort is the
Cluster column, which orders by the Cluster, the Role and then the name, so
that the Machines of one Cluster read together, its control plane first, and
the host, which sorts by one column, needs no second (P3).

**P3.** Proposed: the search of the layout matches the name, the namespace, the
Cluster, the Node, the provider ID, the version wanted and the version reported,
and the words that the columns of state show, the health, the activities and
the headline of `Ready`, beside the fields that `getSearchFields()` of the host
gives (SPEC-0004, P14); and the default sort is the Cluster column, whose order
is the Cluster, the Role, then the name. An operator who knows a Node or an
address of a VM from an alert finds its Machine by typing it; the provider ID
is the key that the consoles of the clouds show (ROADMAP.md, "Out of scope");
and the words of the state columns make the search the filter by state of this
list, which the exit of M2 asks (ROADMAP.md, M2): typing "Degraded" or
"Deleting" leaves those Machines, as it does on the page of the Clusters.

**P4.** Proposed: the Version column shows the version wanted, `spec.version`,
and, only when the kubelet reports another, both, "wanted <a>, reported <b>",
with the mark of `UpToDate` when the Machine has it: Updating while its writer
says
so, Not up to date with the first line of its message in the tooltip, and
nothing when it is up to date or has none (fact 7). The two differ during an
upgrade and after a failed one, which is what the column is for; showing both
always would double a column that reads alike nine times out of ten.

### The details

The details open in the `Drawer` of the host over the list, with the title,
the copy of the name, the width, the closing and the focus of the details of a
Cluster (DESIGN.md, "Navigation"; SPEC-0004, P15). Their content, in order,
each section left out when it has nothing to show (SPEC-0005, P17), and each
inside an error boundary of its own:

1. **The metadata of the host**, with the namespace badge and the owners: the
   owner that the view read as a link to its node in the tree of its Cluster
   (SPEC-0005, P5), until SPEC-0009, SPEC-0010 and SPEC-0011 give its kind a
   page, and the others as text (SPEC-0004, P32; SPEC-0005, P17).
2. **Status**, as the details of a Cluster and of a node of the tree show it:
   the health, what it rests on and the source of its tone; the activities;
   the marks of freshness; `Ready` with its message nested; the issues; the
   notes of the model; the phase, with `status.lastUpdated` as the instant it
   last changed (SPEC-0001, R2.40); the deprecated failure fields (SPEC-0004,
   "The details"; SPEC-0005, P17).
3. **Place**: the Cluster, a link to its details; the owner, from the owner
   references, its kind and its name, a link to its node in the tree, and
   "Not read." with why when the view could not read it (DESIGN.md, "Words");
   the role, Control plane or Worker; and, on a control plane Machine, the
   label `cluster.x-k8s.io/control-plane-name` as a label, with the words that
   it may be a hash of the name (fact 3).
4. **Node**: the name of `nodeRef`; the addresses, one per line, each with its
   type as written (fact 4); the failure domain; the provider ID, with a copy
   control beside it, as the roadmap promises (ROADMAP.md, "Out of scope");
   what the Node reports of itself, from `nodeInfo`, under the label
   "Reports", in one line each: the kubelet version, the operating system and
   the architecture, the OS image, the kernel, the container runtime; and
   behind a row "More", a disclosure
   button with its state, the rest: the kube-proxy version with the label
   "deprecated" after it (SPEC-0001, A5), the machine ID, the system UUID, the
   boot ID and the swap capacity, which identify a host and rarely help. When
   the Node is gone, the mark Gone with the message of `NodeHealthy`
   (SPEC-0001, R2.44). With no Node yet, the section shows the reason and the
   message of `NodeReady` in place of the name (fact 5): the state is the
   content, as the kit asks of a state that is not the happy one.
5. **Versions**: Wanted, `spec.version`; Reported, `nodeInfo.kubeletVersion`,
   with the mark of `UpToDate` of P4 and its message nested; N/A where the
   Node reports nothing yet, with why in the tooltip.
6. **Certificates**, on a control plane Machine only: the instant of
   `status.certificatesExpiryDate` in the time of the host and the time left,
   as a duration of the host from now, "in 11 months", "in 6 days", or
   "expired 2d ago", with the tone of P5, and the threshold of its control
   plane, "rolled 7 days before", where it sets one; N/A when the date is not
   set, with why in the tooltip: the annotation is written by the control
   plane provider once the Machine has a Node, so that a Machine still
   provisioning has none yet, and a provider that writes none leaves it empty
   (fact 8).
7. **Deletion**, while `deletionTimestamp` is set: the start of the deletion,
   its duration, and the stages of fact 9 in order, each with its state (P6).
8. **Bootstrap** and **Infrastructure**: the object of each reference, a link
   to the details of the host at the version of its contract when the view
   read it, and text with why otherwise (SPEC-0001, A6; SPEC-0004, P18; P8);
   the name of the data Secret as text, with the words of the kit that the view
   does not read it; and the two flags of `initialization` as two rows,
   "Provisioned" and "Data Secret created", each Yes, No or Unknown (SPEC-0004,
   P27; DESIGN.md, "Words"), No with the tooltip that the flag is never written
   for a Machine whose bootstrap data the user gave (fact 5).
9. **Readiness gates**: each type with its polarity, and the state of the
   condition of that type on the Machine, in the weight of SPEC-0003; the
   gates of a KubeadmControlPlane named as its (SPEC-0001, R2.55).
10. **Taints**: each key, value, effect and propagation as written, and, at
    `v1.14.4`, the words that they reach the Node only with the gate
    `MachineTaintPropagation` (fact 10).
11. **Conditions**, each with its weight, as every view shows them (SPEC-0004,
    "The details").

In the host, the same content is the panel of the extension at priority 250,
without the metadata that the host shows above it (SPEC-0004, P16). In the
tree, the metadata and the section Place are those of the node (SPEC-0005,
P17), and the sections 2 and 4 to 11 are this content (P1).

**P5.** Proposed: the time left of the certificates of a control plane Machine
is marked in the tone of a warning when it is within the
`spec.rollout.before.certificatesExpiryDays` of its KubeadmControlPlane, which
is when the control plane rolls the Machine, and in the tone of an error when
the date has passed, whoever the control plane is; with no such field set, or
with a control plane of another provider, or one that the view could not read,
the time left has no tone before the date, and its tooltip says that the
control plane sets no threshold, or that the view could not read it. The mark
is no issue of the health, which the status model does not derive from dates
(SPEC-0003, "Health"). The project gives the threshold where it has one, and
the view adds none where it sets none, as P6 does of the limits of a deletion.
To read the field, the model of the KubeadmControlPlane gains
`spec.rollout.before.certificatesExpiryDays`, and the sentence of SPEC-0004,
"Safety" that names the fields of its spec that the extension reads gains it;
the check of Safety of the repository, `src/renderer/read-only.test.ts`,
matches the secret-bearing names of SPEC-0001, R3.36 wherever they are read or
declared, and the field is none of them, so the check does not change
(SPEC-0004, P1, "Safety"; "Changes to the approved specs").

**P6.** Proposed: the deletion is shown as its stages in order, pre-drain
hooks, drain, volumes, pre-terminate hooks, infrastructure, bootstrap, Node,
each labelled by the view and each with the reason of `Deleting` as written
beside the label of the stage it names (DESIGN.md, "Words"), in one of five
states: done, when it has a start time and a later stage started or the
reason of `Deleting` has passed it; in progress, the stage of the reason, with
when it started, from its start time, for how long, as a duration of the host,
and its limit from `spec.deletion`, "4m12s, limit 10m" or "4m12s, no limit",
with the message of the condition nested, the drain with its Pods line by line;
not yet, with its limit; skipped, with why when the view can tell it; and did
not run, when a later stage started and the stage has no start time, as the
hooks of a Machine that registers none. The pre-drain hooks, the drain, the
volumes and the Node are skipped together when the Node may not be deleted,
with the cause among the four of fact 9 that the view reads: no `nodeRef`, the
Cluster deleting, the control plane deleting, or no active control plane
Machine of the Cluster left, which the view tells from the control plane
Machines of the Cluster that it read, unless the control plane is externally
managed, which lifts that cause; the drain and the volumes are also skipped by
the annotation that excludes each, once the pre-terminate wait started, when
the infrastructure machine is gone or deleting, and past their limit, and the
volumes when the Node is unreachable. A stage past its limit reads skipped by
its limit, never in progress, since the controller moves
on (fact 9); the view adds no limit where the project sets none. The deletion
of the Node, at `v1.14.4`, is measured from the `deletionTimestamp`, and its
tooltip says so, since a limit of 10 seconds that has passed before the stage
starts reads otherwise as a stage that was never tried; at `v1.15` it is
measured from a start time of its own (fact 9): the view reads the start time
when the status has it and the `deletionTimestamp` otherwise, so that both
releases read right.

### The reads

The page reads through the subscription of the list layout of the host, the
kinds of "What the view reads" as its dependent stores, in the namespaces of
the filter (SPEC-0004, P19); the owners, the Clusters and the health checks
are those that the status model reads of a Cluster already (SPEC-0003), so a
cluster frame that shows the Clusters and the Machines loads each kind once.
The page holds the read of the providers as the page of the Clusters does
(SPEC-0006, P20), for the mark Controller not available of its rows.

**P7.** Proposed: the details of a Machine opened outside the namespaces of the
filter, by their address from the details of a Cluster or a message (SPEC-0004,
P6) or from the details of the host (SPEC-0004, P16), read the Machine, its
Cluster, the control plane of its Cluster, its owner, the control plane
Machines of its Cluster, the health checks of its namespace and the objects of
the providers that it names (P8) through stores of their own, as a view of one
Cluster does (SPEC-0004, P31), hold the read of
the providers, and read nothing else; the page of the Machines reads its rows
through the layout alone. The same rule, for the same reason: the host hands
the panel an object that it follows only while a subscription of the host
covers its namespace.

**P8.** Proposed: the page reads the bootstrap objects and the infrastructure
machines that its Machines name, each kind at the version of its contract,
through the definitions read by name (SPEC-0004, P3), as dependent stores of
the layout, so that the links of the details open an object that is there and
a reference to one that is not stays text with why (SPEC-0004, P18); the tree
reads the same kinds for its Cluster (SPEC-0005, P6), and P7 reads them for
one Machine. A page of hundreds of Machines names one or two kinds, a
`KubeadmConfig` and the infrastructure machine of its provider, each a store
with one list and one watch in the namespaces of the filter, which the tree
already pays for one Cluster; the view reads nothing of these objects but
their names and their presence. This departs from nothing: it is how
SPEC-0004, P3 and SPEC-0005, P6 read the kinds of the providers, extended to
the two kinds that a Machine names.

The definition of the kind of a bootstrap object, of an infrastructure machine
and of a control plane of another provider is read as SPEC-0004, P3 reads it,
for the version of their stores and of their links.

### The states that are not the happy one

- **Loading**: the layout of the host shows its spinner over the list; the
  details show the spinner of the host in the place of a mark until the stores
  of P7 answer (SPEC-0004, "The states that are not the happy one").
- **Empty**: "No Machines in the selected namespaces", and with the filter of
  P2, "No Machines of <cluster> in <namespace>", each with the words of the
  kit; a cluster that does not serve the kind says so, in the four cases of
  SPEC-0004, P20.
- **Restricted**: a refusal of the list is said once, with the permission it
  takes, `get`, `list` and `watch` on `machines` of `cluster.x-k8s.io` in
  those namespaces or over the whole cluster (kit, `docs/design.md`, "States
  that are not the happy one"); a refusal of a kind that the details read is
  said in the section that needs it, "Not read." with the message of the
  answer and the permission (SPEC-0005, P12), and the rows keep what they
  can show: the Cluster column from `spec.clusterName` as text, the Role from
  the label, the Condition Unknown with the note of the model when the owner
  or the health checks could not be read, and the mark Controller not
  available as Not known when the read of the providers was refused
  (SPEC-0006, P20).
- **Failed**: the error of the client of the host, as SPEC-0004 shows it, with
  the reload after a 410 (SPEC-0004, P19, P25).
- **Partial**: the rows keep what they can show, as under Restricted, and a
  section of the details whose kind could not be read says so in its place,
  while the others show (kit, `docs/design.md`, "States that are not the happy
  one").
- **Stale**: the marks of freshness of the health, as every view shows them
  (SPEC-0004, P12, P26), and the list that a failed reload emptied, said as
  SPEC-0004, P25 says it.
- **A Machine that is not there any more** while its details are open: the
  details say so and keep what they showed, as the details of a Cluster do
  (SPEC-0004, "The states that are not the happy one").

### The theme

The marks of health, activity, tone and freshness are those of DESIGN.md
("Tones and their tokens"), in a dark and in a light theme; the time left of
the certificates and the stages of the deletion use the same tokens, a warning
and an error, never a color of their own. The grey marks that the review of
M1 questions in the light theme are decided there, for every view at once.

### Keyboard and focus

As the page of the Clusters: the name a button, the details reachable and
closable from the keyboard, the focus given back to the name that opened them
(SPEC-0004, P13, P15); the chip of P2 a button that Enter and Space remove; the
row "More" of the Node section a disclosure button with its state; the copy
control of the provider ID a button with its label.

### Words

The words that this view adds to DESIGN.md, "Words": the roles Control plane
and Worker; the mark Gone of a Node; Wanted and Reported for the versions, in
the cell as in the details, and the marks Updating and Not up to date of
`UpToDate`; "Reports" as the label of the lines of `nodeInfo` and "More" as
the label of the disclosure row of the Node section; the row "Data Secret
created" of the flags of `initialization`, beside Provisioned,
which DESIGN.md has; the states of a stage of a deletion, done, in progress,
not yet, skipped and did not run; "limit" and "no limit" for the limits of a
deletion; "rolled <n> days before" for the threshold of the certificates, and
the time left as the host writes a duration. The reason of `Deleting`, the
stage, shows as written beside the label of its stage. Every other word is one
of SPEC-0003 or of SPEC-0004.

### Safety

The view reads: the kinds of "What the view reads", through the stores of the
host and, for the objects of the providers, through stores built on the APIs
that the host registers for their kinds (SPEC-0004, P3, P31), one definition
by its name, and the read of the providers that every view holds (SPEC-0006,
P20). It never reads a Secret, nothing in the workload cluster, and no
`v1beta1`. It writes nothing: no action, no annotation, no patch, and it
registers no menu item (SPEC-0001, A7). The tests prove it as those of
SPEC-0004 do: the session on the definitions records every request of the
frame while it walks the view, and asserts that none is a write and none names
a Secret or `v1beta1` (SPEC-0004, "Tests", "Safety"); the restricted identity
of SPEC-0004, P23 holds no permission on Secrets, so a read of one would fail
the session; and the check of Safety of the repository,
`src/renderer/read-only.test.ts`, which matches the secret-bearing names of
SPEC-0001, R3.36 wherever the extension reads or declares them, keeps failing
on any of them in the view of the Machines; the field of P5 is none of them.

## Tests

### Unit

- `src/common/views/machine-details.test.ts`: the Node section from each state
  of fact 5, before the Cluster is provisioned, never provisioned, provisioned
  without a Node, with a Node, with the Node gone; the addresses by type and
  their order; the eleven fields of `nodeInfo`, the six of the first lines and
  the five behind "More", the deprecated label of the kube-proxy version; the
  versions of P4 in their five cases, equal, differing, Updating, Not up to
  date, and with no Node; the certificates of P5 with the threshold of its
  control plane, within it and beyond it, with no threshold, with a control
  plane of another provider, with one not read, expired, and not set on a
  control plane Machine; the stages of P6 from the fixtures of the deletion
  and from made-up statuses: each state of each stage, the limits from
  `spec.deletion`, no limit, a stage past its limit, the two measures of the
  Node stage, each of the four causes that skip the Node stages, with and
  without an externally managed control plane, the annotations and the other
  rules that skip the drain and the volumes, the hooks that did not run, and a
  status with no `deletion` block; the readiness gates with their polarity
  against the conditions, the four and the six of a KubeadmControlPlane; the
  taints; the Place from the owner references and the labels, with an owner
  not read and a hashed label; the flags of `initialization` as Yes, No and
  Unknown.
- `src/common/views/machine-cells.test.ts`: each column of the list from the
  fixtures of every state that holds Machines and from the set of P9, the
  N/A of each column with its tooltip, the mark Gone, the Condition of a
  deleting Machine, the sort orders of the Cluster column, the Role, the Node,
  the Version, the Activity, the Condition and the Status, and the search
  words of P3, the words of the state columns among them.
- `src/renderer/api/machine/machine-v1beta2.test.ts`: the model against the
  schema of the release, every field of the fixtures read back as typed.
- `src/renderer/pages/machines-page-v1beta2.test.tsx`: the page renders the
  rows of the fixtures in the layout of the host, in the default order of P3,
  opens the details from the name, filters by the parameter of P2 and removes
  the chip with the mouse and with the keyboard, says the four cases of
  SPEC-0004, P20, the empty states, the refusal, the error of a load that
  failed and the reload after a 410 as the page of the Clusters tests them
  (SPEC-0004, P19, P25), holds the read of the providers, and gives the focus
  back (SPEC-0004, P13, P15); the links of the Bootstrap and Infrastructure
  sections to the details of the host when the object is in a store of P8, and
  the text with why when it is not (SPEC-0004, P18); the details of a Machine
  whose namespace the page does not read, by their address, through the stores
  of P7, and their end when the Machine is deleted.
- `src/renderer/details/machine-details.test.tsx`: the sections from the
  fixtures, each left out when empty, each inside its error boundary; the
  "More" of the Node section and the copy of the provider ID; the shared
  sections of P1 equal between the page, the panel and the tree for the same
  Machine, and the targets of the links different as P1 says.
- `src/renderer/read-only.test.ts`, the check of Safety, unchanged: no name
  of SPEC-0001, R3.36 appears in the view of the Machines; and the test of the
  model of the KubeadmControlPlane types
  `spec.rollout.before.certificatesExpiryDays` and no other new field of its
  spec.

### In Freelens, on the definitions and the fixtures

The session of the fixtures walks the page on the cluster of the definitions
(TESTING.md, "The fixtures"), with the namespaces of every state selected: the
rows of every fixture set that holds Machines, with their Cluster, Role, Node,
Version, Activity, Condition and Status as the model and the cells say, in the
default order; the details of a Machine of `healthy`, of `machine-without-node`,
of `provisioning`, of `deleting` with its stages, of the set of P9 with its two
versions, its Node gone, its certificates within the threshold and expired, and
its drain in progress; the filter of P2 from the details of a Cluster and back,
removed by the mouse and by the keyboard; the links of the Bootstrap and
Infrastructure sections of a Machine of `healthy`, which open the details of
the host of its KubeadmConfig and of its DevMachine (P8); the panel in the
details of the host; the same Machine from the tree, with the shared sections
equal (P1); the details of a worker Machine of a namespace that the filter does
not select, opened by their address from the details of its Cluster, through
the stores of P7, its Deletion section with the control plane of its Cluster
read, and
what they show once the Machine is deleted through the scripts; the restricted
identity, in cases of its own: the Machines refused in the namespace of
`healthy`, the list said once with the permission; the owners and the health
checks refused, each row with its Cluster as text, its Role, its Condition
Unknown with the note, and the sections Place and Status that say what they
could not read; the definitions refused, the bootstrap object and the
infrastructure machine as text with why (SPEC-0004, S2); the read of the
providers refused, the mark Not known; and the requests of the frame, none a
write, none a Secret, none `v1beta1`.

**P9.** Proposed: a fixture set of its own, `machine-states`, for the states of
a Machine that the sets of SPEC-0002 do not hold, in one Cluster: a worker
Machine whose kubelet reports an older version than `spec.version`, with
`UpToDate` False `Updating`; a worker Machine whose Node is gone, `NodeHealthy`
False `NodeDeleted`, still `Running`; a KubeadmControlPlane that sets
`spec.rollout.before.certificatesExpiryDays` to 30, with two control plane
Machines, one whose `certificatesExpiryDate` is 20 days after the time of the
set and one whose date is 2 days before it, which the shift of the times of the
fixtures keeps relative (TESTING.md, "The fixtures"); and a worker Machine
whose drain is in progress, with `nodeDrainStartTime`, `Deleting` True
`DrainingNode` and the lines of two Pods in its message, beside the worker of
`deleting` that waits for its pre-terminate hook. The set follows the rules of
the fixtures of SPEC-0002, captured or written as the others, with its
expectations in `tree-expectations.ts` and `overview-expectations.ts` where its
Cluster appears, and TESTING.md lists it. Without it, P4, P5, the mark Gone and
the drain of P6 are shown by no fixture and proven by no session.

### With the real project

On the demo cluster of SPEC-0002, with Freelens dev at `v2.1.0` (SPEC-0004,
P33): the Machines of the two workload clusters with their Nodes, addresses and
versions as `kubectl get machines -o wide` shows them, read by the scripts;
the deletion of a worker Machine of the MachineDeployment, watched stage by
stage until the replacement is Running, with the drain of its Pods; and the
certificates of a control plane Machine against the annotation
`machine.cluster.x-k8s.io/certificates-expiry` of its KubeadmConfig, read by
the scripts (fact 8).

### Manual verification

At the review of M2, in the app, on the demo cluster: the three tasks of the
design, each from the sidebar, the details and the filter of P2; the Node
section of a Machine before and after its Node is deleted with `kubectl` in
the workload cluster; the deletion of a Machine with a Pod that a
PodDisruptionBudget holds, and what the Deletion section says of it. Later,
the recorded result: date, role, outcome.

## Pull requests

Three, as the views of M1 came (ROADMAP.md, M1):

1. The model of Machine, the page, its sidebar entry (P10), the list with its
   columns, sorts and search (P3, P4), the reads of the page with the kinds of
   P8 and the read of the providers, the states that are not the happy one,
   with the row of the README, AGENTS.md, ARCHITECTURE.md and DESIGN.md,
   "Navigation", "The sidebar" (P10).
2. The details, the shared sections in the three places (P1), with the Node,
   the versions, the certificates (P5), the deletion (P6), the references, the
   gates and the taints, the stores of P7, the filter of P2 with the rows of
   the details of a Cluster that open it, the field of P5 in the model of the
   KubeadmControlPlane and in SPEC-0004, "Safety", and DESIGN.md, "Words" and
   "An address for the details".
3. The sessions in Freelens, the fixture set of P9, the walk on the real
   project, the pass of SPEC-0007 with the new entries, TESTING.md and
   TRY-IT.md, and the roadmap row Done.

## Changes to the approved specs

- SPEC-0004, P1: the model of Machine of `context-models.ts` is replaced by
  the model of this view; the status model reads the same fields through it.
  The model of the KubeadmControlPlane gains one field of its spec,
  `spec.rollout.before.certificatesExpiryDays`, for P5, beside `spec.replicas`
  and `spec.version`; SPEC-0004, "Safety" names it, and the check of Safety,
  which matches the names of SPEC-0001, R3.36, does not change.
- SPEC-0004, P3, and SPEC-0005, P6: the kinds of the providers that a page
  reads as dependent stores include, for this page, the bootstrap objects and
  the infrastructure machines that its Machines name (P8).
- SPEC-0004, "The details", 2, and P17, and SPEC-0005, P5: the row of the
  control plane and the rows of the workers of the details of a Cluster gain
  the link "n Machines" to this page with the filter of P2, beside the links to
  the tree that they keep; the row of a stand-alone worker Machine opens its
  details on this page, as the next bullet says, and keeps its link to the tree
  beside it.
- SPEC-0005, P5 and P17: the details of a Machine of the tree render the
  shared sections of P1 in the place of the facts of the node; the links from
  them keep the rules of the tree. DESIGN.md, "Navigation", "The sidebar": the
  root entry gains its third child, the Machines (P10). DESIGN.md,
  "Navigation", "An address for the details": the Machines have the page of
  their kind, and the references to a Machine from the details of a Cluster and
  from a message open it at its details, as SPEC-0004, P6 says of any kind with
  a page; the tree keeps its nodes. DESIGN.md, "Words": the words of this view.
- SPEC-0006, P7: the filter by state of this list is its search on the words
  of the state columns (P3); the buttons of the overview stay.
- SPEC-0007: the pass gains the page of the Machines, its details, the filter
  of P2 and the panel in the host, in a dark and in a light theme, on the set
  of P9 among the others, and the restricted session walks them.
- SPEC-0002, "The fixtures" and "Tests", added while implementing P9 under the
  delegation for M2: the set of P9 is a second set written by hand, which a
  capture of every state leaves out (`HAND_WRITTEN_STATES`), where SPEC-0002
  has one; and the sets hold one more time inside a text, after the words of
  the drain, `Drain not completed yet (started at` (`DRAIN_TIME_WORDS`), which a
  shift moves as it moves the times after the words of the probes. The Notes of
  SPEC-0002 record it as amended by this spec.

## Notes and deviations

Filled during implementation. The rules proposed here:

- **P1**: the shared sections of the details of a Machine in the page, the
  host and the tree.
- **P2**: the parameter `cluster` and its chip, the filter by Cluster.
- **P3**: the search words, the state columns among them, and the default sort
  by the Cluster column.
- **P4**: the Version column with both versions when they differ.
- **P5**: the tone of the time left of the certificates, from the threshold of
  the control plane alone.
- **P6**: the deletion as stages, with their states, their skips, their limits
  and the two measures of the Node stage.
- **P7**: the stores of the details of a Machine outside the namespaces of the
  filter.
- **P8**: the bootstrap objects and the infrastructure machines as dependent
  stores of the page.
- **P9**: the fixture set `machine-states`.
- **P10**: the sidebar entry of the page, the third child of the root, and the
  order of the children that M2 adds.

Departures from the kit: none. From AGENTS.md: the `KubeApi` and
`KubeObjectStore` subclasses of the model are never instantiated there, and the
stores of P7, as those of SPEC-0004, P31 and P34, instantiate the
`KubeObjectStore` of the model with the API that the host registered, under
the same rules.

The first pull request: the model of Machine, the page, its sidebar entry
(P10), the list with its columns, sorts and search (P3, P4), the reads of the
page with the kinds of P8 and the read of the providers, the states that are
not the happy one, with the row of the README, AGENTS.md, ARCHITECTURE.md and
DESIGN.md, "Navigation" and the words of the list. Decided while implementing,
and not by the maintainer, under the delegation for M2, each for the review of
the milestone:

- **Where `MachineSpec` lives.** In `src/renderer/api/types.ts`, in the place
  of the partial one that the models of the context typed, and not in
  `machine-v1beta2.ts`, where "The model of a Machine" puts the types: the
  templates of a MachineSet, a MachineDeployment and a MachinePool carry the
  same struct, `MachineTemplateSpec.spec`, so it is a type that several kinds
  share (AGENTS.md, "Adding an API", step 1), and a type-only import from the
  model into `types.ts` would make a cycle. `machine-v1beta2.ts` holds
  `MachineStatus` and its parts, `MachinePhase` and the class, and imports
  `MachineSpec`.
- **What the name of a row opens.** A minimal drawer, as "Pull requests"
  leaves the first pull request free to choose: the `Drawer` of the host
  titled "Machine: <name>", with the metadata of the host, the owners as text
  (SPEC-0004, P32), and the Status section as the details of a Cluster show it,
  from the row of the page alone, so that the parameter `details` (SPEC-0004,
  P6), the button of the name and the focus given back (SPEC-0004, P13, P15)
  come with the page that they belong to, and the second pull request replaces
  the body with the sections of P1 without touching the shell. The page takes
  `details` alone; P2 comes with the second pull request.
- **The dependent stores of the first pull request.** The Clusters, for the
  Cluster column and the context of the status model, the MachineHealthChecks,
  for the threshold of the tone, the bootstrap objects and the infrastructure
  machines that the listed Machines name (P8), and the read of the providers
  (SPEC-0006, P20). The owners of a Machine, the MachineSets, the
  MachineDeployments, the MachinePools, the KubeadmControlPlanes and the
  control planes of other providers, which "What the view reads" lists, join
  in the second pull request with the sections that read them: a dependent
  store whose objects no cell reads would cost a list and a watch per
  namespace, and the notice of its refusal would describe a section that does
  not exist yet. The status model takes of a Machine its Cluster, the health
  checks of its namespace and the controllers (SPEC-0003, "What it takes and
  returns"), so no mark of the list waits for an owner.
- **A Machine outside the namespaces of the filter.** Its details say that its
  namespace is not selected in the namespace filter, so the page has not read
  it, and read nothing for it, until the stores of P7 come with the second
  pull request, which removes that state.
- **The words of the Empty state.** "No Machines in the selected namespaces"
  is given to the layout of the host as its `noItems` only once the list is
  ready with no row and no notice stands in the place of the rows (SPEC-0004,
  P25): before, the host shows its spinner, and for a search that matches no
  row it keeps its own words, with the reset of its filters, which the page of
  the Clusters leaves to the host in every case.
- **The tone of the mark Gone.** The tone of an error, the token of Unhealthy,
  since `NodeHealthy` `False` `NodeDeleted` makes the Machine Unhealthy
  (SPEC-0003; SPEC-0001, R2.44), and the view authors no color of its own
  ("The theme"). The marks Updating and Not up to date of P4 take the tones of
  progress and of a warning. The status model of SPEC-0003 has no rule for
  these three marks, which the cells and the page read from the conditions
  `NodeHealthy` and `UpToDate` as the Node column and P4 write them, so their
  tones are decided here and written with the marks in DESIGN.md, "Words", and
  nowhere else, until the review of M2 settles whether the marks belong to the
  result of the rule of Machine of SPEC-0003, which the cells would then read
  as they read the health.
- **The marks as search words.** Gone, Updating and Not up to date are words
  of the search, beyond the letter of P3, which names the words of the state
  columns: its rationale, the search as the filter by state of the list, holds
  for them too, so typing one leaves the Machines that carry it.
- **The words of the tooltips that the spec gives the content of.** A Machine
  with no Node: "No Node: NodeReady is <status>, <reason>." then the message of
  the condition, and "No Node: the Machine reports no NodeReady condition."
  when it has none; the Node gone: "Gone: NodeHealthy is False, NodeDeleted."
  then its message; the Version: "Wanted: <a>", or "Wanted: not set", then
  "Reported: <b>", or "Reported: N/A, the Node has reported no kubelet
  version", then the mark with the first line of its message, "Updating: ..."
  or "Not up to date: ..."; the Condition of a deleting Machine: "No health:
  the Machine is deleting, at the stage <reason>"; the Status of a Machine with
  no `Ready`: "Ready is not written yet". The Cluster column is said above.
- **The link of the Cluster column.** A button of the page, as the name of a
  row is (SPEC-0004, P13), in the color of the links of the host, which opens
  the details of the Cluster on the page of the Clusters through its parameter
  (SPEC-0004, P6) and stops the click at it; text with why in its tooltip when
  the view did not read the Cluster: its Clusters still loading, held back
  (SPEC-0004, P25), not read since its namespace is not selected, no Cluster of
  that name in its namespace, which was read, or no Cluster served by the
  cluster.
- **A Machine that is not there any more.** The drawer keeps the last row and
  object that it showed for its address, with a line that says so, until the
  details close or the address changes; a Machine of a namespace held back
  after a read that failed is said so with the words of SPEC-0004, P25.
- **The catalog of the pass of SPEC-0007.** The page of the Machines and its
  entry of the sidebar are listed as pending in the catalog of the walk
  (`PENDING_VIEWS`), with the third pull request as what brings their entries
  and their sessions, so that the unit cases of the registrations accept them
  with no entry (SPEC-0007, P5).
- **The context of the frame.** The page builds the one store of the frame for
  it with the API of Clusters when the host registered it, as the page of the
  Clusters does, and with the API of Machines otherwise, of which that store
  reads nothing but its `context` (SPEC-0004, P34).

Of the rules proposed above, the first pull request implements P3, P4 and P8
(`src/common/views/machine-cells.ts`, `src/renderer/pages/machines-page-v1beta2.tsx`,
`src/renderer/reads/page-stores.ts`) and P10 (`src/renderer/index.tsx`); P1,
P2, P5, P6, P7 and P9 come with the next two.

The fixture set of P9, the first part of the third pull request:
`integration/fixtures/machine-states/` with its README, its registration in the
scripts (`e2e/scripts/states.mts`, `e2e/scripts/fixtures.mts`), its
expectations where its Cluster appears (`tree-expectations.ts`,
`overview-expectations.ts`, the row of `clusters.tests.ts`), what the list of
the Machines shows of it (`integration/__tests__/machine-expectations.ts`), the
unit cases that read it (`src/common/status/fixtures.test.ts`,
`src/common/views/machine-cells.test.ts`, `test/machine-expectations.test.ts`,
`test/environment.test.ts`) and TESTING.md, "The fixtures". Decided while
implementing, and not by the maintainer, under the delegation for M2, each for
the review of the milestone:

- **The third pull request in two parts.** "Pull requests" lists three; the
  third comes as two. The first part is the set of P9 alone: it adds a Cluster
  to every session that reads every state, the overview, the Clusters, the tree
  and the walk of the pass, whose numbers it moves, so it is reviewed and proven
  on its own, and it needs nothing of the details of a Machine. The second part
  is the sessions in Freelens, the walk on the real project, the pass of
  SPEC-0007 with the new entries, TESTING.md and TRY-IT.md, and the roadmap row.
- **Written by hand, the four states.** P9 leaves the set "captured or written
  as the others". No state of it can be captured: the scripts reach no workload
  cluster, where a Node is deleted and Pods hold a drain; kubeadm issues
  certificates of a year, which a control plane with a threshold rolls as they
  come inside it; and no Node of the scripts runs a kubelet older than the
  `spec.version` of its Machine, which the controller reports, with `Updating`
  not `True`, whether or not an update came before: a kubelet changed on the
  Node, or one from an image that differs from `spec.version`. A capture of some states beside a hand for the
  others would make one Cluster of two origins. The set is written as
  `machine-pool-without-machines` is, from the set of `healthy`, each status
  from the lines of the controllers at `v1.14.4` that write it, which its README
  names for each condition and each counter. `HAND_WRITTEN_STATES` of the
  scripts lists both sets, and a capture of every state leaves both out.
- **What the owners report.** A status that the project could write, not the
  Machines alone. The KubeadmControlPlane asks for three replicas and has two
  Machines, since its webhook refuses an even number with stacked etcd; both
  are inside its threshold, so it reports `RollingOut` and `ScalingUp`, and both
  Machines carry `UpToDate` `False` `NotUpToDate`, the mark Not up to date of
  P4, which no other set shows. The MachineDeployment asks for two replicas of
  three, the draining Machine carrying `cluster.x-k8s.io/delete-machine` so
  that the scale down takes it; the worker with the older kubelet makes it
  report `RollingOut` too, since its controller counts every Machine whose
  `UpToDate` is `False`, and with one worker available of two it is `Available`
  `False`, and so is the Cluster, through `WorkersAvailable`. The set has no
  MachineHealthCheck, which would remediate the worker whose Node is gone: the
  topology of its Cluster turns the health checks of its class off, and no
  Machine carries `HealthCheckSucceeded`. The threshold of the certificates is
  in the KubeadmControlPlaneTemplate of the set too, from which the topology
  writes the control plane.
- **The times of the set.** Every time is an offset from the time of the set,
  as in every set: the certificates 20 days after it and 2 days before it, which
  the shift of the apply keeps relative with no window. The times of `healthy`
  are moved ten minutes earlier, so that the four states begin after its
  Cluster was healthy. The times of creation are not those of Machines whose
  certificates are a year old, and the README says so: on the cluster of the
  definitions the API server writes the creation of every object, and the start
  of the deletion of the draining Machine, at the apply, so that
  `nodeDrainStartTime`, 12 seconds before the time of the set, precedes the
  deletion there. The message of the drain holds that time inside its text,
  after "Drain not completed yet (started at": a shift moves it with the field,
  through `DRAIN_TIME_WORDS` of `e2e/scripts/fixtures.mts`, as SPEC-0028, P6
  moved the times of the probes, and every other time inside a text is still
  refused.
- **What the status model gives the set**, by the rules of SPEC-0003, which the
  expectations write by hand and `src/common/status/fixtures.test.ts` proves:
  the three Machines whose `UpToDate` is `False` Healthy and Idle, with the note
  of SPEC-0003, P4; the KubeadmControlPlane Healthy, Rolling out and Scaling up;
  the draining Machine with no health, Deleting; the Machine whose Node is gone
  Unhealthy, from `NodeHealthy` and `NodeReady`; the MachineSet Unhealthy, one
  Machine available of two, Scaling down; the MachineDeployment Unhealthy,
  Rolling out and Scaling down; and the Cluster Unhealthy, Rolling out, Scaling
  up and Scaling down. Seen while implementing, for the review of M2: the
  Machine whose Node is gone reads Provisioning as well while it is within its
  threshold, as every Machine that is not available does (SPEC-0003, D3), and
  its owners and its Cluster through it: 600 s from its creation, or the first
  30 minutes of its Cluster, the floor of the threshold, while they last. On the
  cluster of the definitions the apply creates the Cluster too, and its first 30
  minutes, not the 600 s of the Machine, make this last the whole window of a
  session, and the expectations say so; on a real cluster such a Machine is
  older than its threshold when its Node goes. The mark Gone of its Node does
  not depend on it.
- **The stories of the set, after the review of the set against the
  controllers.** Decided while implementing, under the delegation for M2. The
  worker with the older kubelet tells no update in place, which its `Ready`,
  `Available`, `UpToDate` and the revision 1 of its owners would contradict: its
  kubelet was changed on its Node out of band 50 seconds before the time of the
  set, with `Updating` `False` since its creation, so that every other time of
  the set stays. The `ScalingUp` of the KubeadmControlPlane is `True` from its
  first status, since its `spec.replicas` is 3 from its creation, and its
  deprecated `Resized` from the reconcile that first counted the second Machine,
  since a deprecated condition takes a new time when its message changes. The
  README lists what a real project would not hold together, and the set keeps
  it so that the views show each state within its threshold at the time of the
  set: the third control plane Machine, which the KubeadmControlPlane creates
  in the reconcile that finds the two stable, left out; the rollout of the
  control plane from 80 seconds before the time of the set, where a real
  KubeadmControlPlane marks each Machine as soon as the Machine holds its date,
  about 23:49:10 and 23:50:20, and would have rolled both out; the etcd member
  of the Machine whose certificates expired 2 days before, healthy, which a real
  member would not stay; and the times of creation, about a year later than
  those of Machines that hold these certificates. Moving the rollout to the
  dates, or
  blocking the scale up on the unhealthy etcd member, would change what P9 and
  the views show of the set; either is left to the review of M2.
- **The first line of the message of `UpToDate`.** Seen while implementing: the
  controllers write each reason of `UpToDate` as an item of a list, so that the
  tooltip of the Version column, which shows the first line as written (P4),
  reads "Not up to date: \* Certificates will expire soon" and "Updating: \*
  Node.status.nodeInfo.kubeletVersion v1.36.4, v1.37.0 required". The unit cases
  on the set pin the cells as the first pull request wrote them; whether the
  mark of the list goes is left to the part that brings the details, which show
  the same message nested.
- **The expectations of the list alone.** `machine-expectations.ts` holds the
  names of the set, the rows of the sets that the session opens and the default
  order of the 51 Machines of the fixtures, each proven against the model and
  the cells on the files, at the capture and within the 25 minutes after an
  apply. What the details show of the set, the stages of the deletion, the tone
  of the time left of the certificates and the sections, joins it with the unit
  cases of the details, after the second pull request.

The set passes the unit cases of the scripts on every set of the repository:
written as the scripts write it, in its namespace, with every owner, nothing
that a capture leaves out, no time inside a text but the one of the drain, and
a generation that the first tier can give each object. The round trip on the
cluster of the definitions, `pnpm e2e:fixtures:check machine-states`, where the
API server applies the schema and the rules of each definition to every object
and to its status, is the proof of its form, and the sessions of the overview,
of the Clusters and of the tree on the new numbers the proof of its
expectations; both run before the merge of this part.

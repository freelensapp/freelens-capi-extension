# SPEC-0008: Machines, list and details

- **Status:** Verified
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.0-beta.1`, commit `7c5d60c`, and `v1.15.1`, commit
  `b56eefa`, for the amendment of 2026-12-26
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
| `kubernetes-sigs/cluster-api`            | `v1.15.1`, `b56eefa`        | The same two, in the release, for the amendment of 2026-12-26                                                                                                                                                                                              |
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
  Amended by SPEC-0023: a click on the name of the Node, in the details, reads
  that one Node there and opens it.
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
   cluster-api-v1.15.0-beta.1:core/reconcilers/machine/machine_controller.go:663-664;
   cluster-api-v1.15.1:api/core/v1beta2/machine_types.go:547-552, 783-787;
   cluster-api-v1.15.1:core/reconcilers/machine/machine_controller.go:659-677, 776-793).
10. **The readiness gates and the taints.** `spec.readinessGates`, each a
    condition type with a polarity, add to the summary `Ready` (SPEC-0001,
    R2.46); a KubeadmControlPlane sets four on every control plane Machine,
    and six with managed etcd (SPEC-0001, R2.55). `spec.taints`, each `key`,
    `value`, `effect` and `propagation`, `Always` or `OnInitialization`, reach
    the Node only with the gate `MachineTaintPropagation`, off at `v1.14.4` and
    on by default at `v1.15` (api/core/v1beta2/machine_types.go:492-507;
    api/core/v1beta2/common_types.go:436-489;
    core/reconcilers/machine/machine_controller_noderef.go:338-345;
    feature/feature.go:111; cluster-api-v1.15.0-beta.1:pkg/features/features.go:118;
    cluster-api-v1.15.1:pkg/features/features.go:118).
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
   them (SPEC-0001, A2, A6; SPEC-0004, P18; P8), and a KubeadmConfig to its
   node in the tree of its Cluster, with no read of it, as the maintainer
   decided on 2026-12-08 ("Notes and deviations").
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
Bootstrap         KubeadmConfig freelens-capi-md-md-0-abcde-fghij   (the tree)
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
  Node             not yet, limit 10s
```

### What the view reads

| Kind                                                                      | Version                                   | Where                                                                                              | For                                                                                                                                                                                                | Facts                     |
| ------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Machine                                                                   | `v1beta2`                                 | The namespaces of the filter (SPEC-0004, P19); the namespace of a Machine opened outside them (P7) | The rows and the details                                                                                                                                                                           | SPEC-0001, R2.38 to R2.55 |
| Cluster                                                                   | `v1beta2`                                 | The same                                                                                           | The Cluster of a Machine, its link, and whether it or its control plane is deleting, a cause of the skipped stages of a deletion (fact 9)                                                          | SPEC-0001, A13            |
| MachineSet, MachineDeployment, MachinePool                                | `v1beta2`                                 | The same                                                                                           | The owner of a Machine, as the status model reads them (SPEC-0003, "What it takes and returns"), and its link to the tree                                                                          | fact 3                    |
| KubeadmControlPlane                                                       | `v1beta2`                                 | The same                                                                                           | The owner of a control plane Machine, whether it is deleting (fact 9), and the threshold of its certificates (P5)                                                                                  | fact 3, fact 8, fact 9    |
| A control plane of another provider                                       | The version that its contract label gives | The same                                                                                           | The owner of a control plane Machine of another provider (SPEC-0028), whether it is deleting and whether it is externally managed, `status.externalManagedControlPlane` of the contract (fact 9)   | SPEC-0001, A2             |
| MachineHealthCheck                                                        | `v1beta2`                                 | The same                                                                                           | The threshold of the tone of a Machine, as the status model reads it (SPEC-0003, D2)                                                                                                               | SPEC-0003, D2             |
| The bootstrap objects and infrastructure machines, but the KubeadmConfigs | The version that its contract label gives | The same                                                                                           | The targets of the links of the details, so that a link opens an object that is there (SPEC-0004, P18; P8); a KubeadmConfig opens its node in the tree with no read of it ("Notes and deviations") | SPEC-0001, A2, A6         |
| The Deployments of the providers, and the kinds of the operator           | `apps/v1`; `v1alpha2`                     | The whole cluster, then the namespaces of the filter (SPEC-0006, P3)                               | `controllers` of the status model, through the one read of the frame, which the page holds as the page of the Clusters does (SPEC-0006, P20; DESIGN.md, "The controllers of the providers")        | SPEC-0003, P24            |
| CustomResourceDefinition                                                  | `apiextensions.k8s.io/v1`                 | One by its name                                                                                    | The contract label of the kind of a bootstrap object, of an infrastructure machine and of a control plane of another provider (SPEC-0004, P3)                                                      | SPEC-0001, R1.16, A2      |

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

Amended on 2026-12-28, after the approval of the milestone, under the delegation
for M2: the entries are in groups. By the order of the roadmap the root entry
came to fourteen children, one for each page, and the kit asks for a few groups
past a handful (kit, `docs/design.md`, "Navigation"). The tree of the entries,
each with its order under its parent, takes the place of the orders 30 to 140
that P10 and the specs after this one gave (SPEC-0009, "The pages and their
sidebar entries"; SPEC-0010, P10; SPEC-0011, P6; SPEC-0012, P3; SPEC-0013, P1;
SPEC-0014, P1; SPEC-0015, "Two pages"; SPEC-0016, P12):

- Management Cluster, 10; Workload Clusters, 20; Machines, 30; Control Planes,
  40: the pages that an operator opens every day, one click away;
- Workers, 50, a group: Machine Deployments, 10; Machine Sets, 20; Machine
  Pools, 30. Cluster API calls workers what is not the control plane
  (`spec.topology.workers`);
- Machine Rules, 60, a group: Machine Health Checks, 10; Machine Drain Rules,
  20. Both are rules on the Machines of any role;
- Platform, 70, a group: Cluster Classes, 10; Cluster Resource Sets, 20; IP
  Addresses, 30; Runtime Extensions, 40; Providers, 50. They are what one team
  keeps for all the Clusters.

The ids of the pages, their titles and so their addresses do not change; a group
has an id of its own, `workers`, `machine-rules` and `platform`, which is that
of no page, and no icon, as every entry under the root. What the host does with
a group, at v2.2.0:

- an entry with children expands and collapses at a click, opens nothing, is
  collapsed at first, and its state is kept for each cluster
  (freelens:packages/core/src/renderer/components/layout/sidebar-item.tsx:36-117);
  it is active while one of its children is
  (freelens:packages/cluster-sidebar/src/sidebar-items.injectable.ts:78-88);
- the tabs over a page are the children of the active root entry alone
  (freelens:packages/core/src/renderer/routes/sibling-tabs.injectable.ts:18-23),
  so a group is one tab, active while one of its pages is open, and the pages of
  a group are not among the tabs: they are in the sidebar, under their group;
- the host draws the tabs over a page when the first entry registered with that
  page as its target stands under another
  (freelens:packages/core/src/renderer/routes/extension-route-registrator.injectable.tsx:91-106).
  The page of the Clusters is the target of two entries, its own and the root
  one, so the root entry is registered last: before that, the page of the
  Clusters was the only one with no tabs;
- a click on a tab opens the target of its entry
  (freelens:packages/core/src/renderer/components/layout/extension-sidebar-item-registrator.injectable.tsx:80-86),
  and does nothing when the entry has none. So the target of each group is the
  page of its first child.

One table makes the entries, `SIDEBAR_ENTRIES` of
`src/renderer/pages/page-ids.ts`: the registrations come from it, a unit case
reads the whole tree and fails when a page has no entry, and the sessions read
the entries against it. The sessions and the walks of SPEC-0007 expand the group
of an entry before they read it or click it, and the walks expand every group at
their start, as they did the root entry alone, so that a screenshot shows the
entry of its page (SPEC-0007, P12): `showEntries` of `pre-review-walk.ts`, in
the place of the `expandRootEntry` that the notes of SPEC-0007 name. The catalog
of the walks has an entry more on the demo cluster for each group (SPEC-0007,
P5).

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
Amended on 2026-12-28: the link of the control plane opens the page by the owner
of its Machines ("Notes and deviations", "The rows of the details of a
Cluster").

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
   a KubeadmConfig, a button that opens its node in the tree of the Cluster of
   the Machine, with no read of it, as the maintainer decided on 2026-12-08,
   and text with why while the view does not know that Cluster, decided while
   implementing under the delegation for M2 ("Notes and deviations");
   the name of the data Secret as text, with the words of the kit that the view
   does not read it; and the two flags of `initialization` as two rows,
   "Provisioned" and "Data Secret created", each Yes, No or Unknown (SPEC-0004,
   P27; DESIGN.md, "Words"), No with the tooltip that the flag is never written
   for a Machine whose bootstrap data the user gave (fact 5).
9. **Readiness gates**: each type with its polarity, and the state of the
   condition of that type on the Machine, in the weight of SPEC-0003; the
   gates of a KubeadmControlPlane named as its (SPEC-0001, R2.55).
10. **Taints**: each key, value, effect and propagation as written, and the
    words that they reach the Node only while the feature gate
    `MachineTaintPropagation` is on, which name no default, since it is not the
    same in the two releases (fact 10).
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
of the Node is measured from the `deletionTimestamp` at `v1.14` and from a
start time of its own at `v1.15` (fact 9): the view reads the start time when
the status has it and the `deletionTimestamp` otherwise. While the status has
none, the words beside the limit say no more than the limit, and its tooltip
says what each release counts it from, so that both releases read right: before
the stage starts nothing in the object tells the release, and a stage in
progress with no start time, which `v1.14` alone gives, keeps the same words, so
that the limit has one form.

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
one Machine. A page of hundreds of Machines names one or two kinds, the
infrastructure machine of its provider and a bootstrap object of a provider
(the proposal named the `KubeadmConfig`, which the decision below leaves out),
each a store with one list and one watch in the namespaces of the filter, which
the tree already pays for one Cluster; the view reads nothing of these objects but
their names and their presence. This departs from nothing: it is how
SPEC-0004, P3 and SPEC-0005, P6 read the kinds of the providers, extended to
the two kinds that a Machine names. The maintainer decided on 2026-12-08 that
the KubeadmConfig is none of these kinds: the page and P7 read no
KubeadmConfig, and the details open it at its node in the tree ("Notes and
deviations").

The definition of the kind of a bootstrap object, of an infrastructure machine
and of a control plane of another provider is read as SPEC-0004, P3 reads it,
for the version of their stores and of their links; no definition of the
KubeadmConfigs, which the page and P7 do not read (decided by the maintainer on
2026-12-08).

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
`v1beta1`; and no KubeadmConfig, whose list returns the join tokens and the
content of the files of its spec in clear (SPEC-0001, R3.36), and which it
opens at its node in the tree, never at the details of the host, which hold
its edit, its delete and that content (decided by the maintainer on
2026-12-08). It writes nothing: no action, no annotation, no patch, and it
registers no menu item (SPEC-0001, A7). The tests prove it as those of
SPEC-0004 do: the session on the definitions records every request of the
frame while it walks the view, and asserts that none is a write and none names
a Secret or `v1beta1` (SPEC-0004, "Tests", "Safety"); the restricted identity
of SPEC-0004, P23 holds no permission on Secrets, so a read of one would fail
the session; and the check of Safety of the repository,
`src/renderer/read-only.test.ts`, which matches the secret-bearing names of
SPEC-0001, R3.36 wherever the extension reads or declares them, keeps failing
on any of them in the view of the Machines; the field of P5 is none of them.
That check also reads the code of the parts of the page of the Machines and of
the read of one Machine that it names, the module of the page, the view of one
Machine, `machinePageKinds`, `machineObjectKinds`, `providerKinds`,
`MACHINE_VIEW_KINDS` and the references of the read of one Machine, and fails
when one of them names a KubeadmConfig kind for a list or takes the references
of a Machine through a function that names the KubeadmConfig too; a check
decided while implementing, under the delegation for M2. It reads no other code:
the reads themselves are proved by behaviour, by the cases of
`src/renderer/reads/page-stores.test.ts`,
`src/renderer/reads/cluster-namespace-read.test.tsx` and
`src/renderer/pages/machines-page-v1beta2.test.tsx` that give a Machine that
names a KubeadmConfig and expect no store, list or watch of the kind.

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
  the text with why when it is not (SPEC-0004, P18), and the KubeadmConfig a
  button to its node in the tree, with no store of KubeadmConfigs among those
  of the page and of P7; the details of a Machine
  whose namespace the page does not read, by their address, through the stores
  of P7, and their end when the Machine is deleted.
- `src/renderer/details/machine-details.test.tsx`: the sections from the
  fixtures, each left out when empty, each inside its error boundary; the
  "More" of the Node section and the copy of the provider ID; the shared
  sections of P1 equal between the page, the panel and the tree for the same
  Machine, and the targets of the links different as P1 says.
- `src/renderer/read-only.test.ts`, the check of Safety: no name of
  SPEC-0001, R3.36 appears in the view of the Machines, and, after the
  decision of the maintainer of 2026-12-08, the parts of the page of the
  Machines and of the read of one Machine that "Safety" names name no
  KubeadmConfig kind for a list, while the cases of the reads named there
  prove that no such read lists the kind; and the test of the model of the
  KubeadmControlPlane types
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
removed by the mouse and by the keyboard; the references of the Bootstrap and
Infrastructure sections of a Machine of `healthy`, the KubeadmConfig, which
opens the tree of its Cluster at its node, and the DevMachine, which opens the
details of the host (P8; "Notes and deviations"); the panel in the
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
could not read; the definitions refused, the infrastructure machine as text
with why (SPEC-0004, S2), and the KubeadmConfig still a button to its node,
which needs no definition; the KubeadmConfigs refused in the namespace of
`healthy`, on the page of the tree, where an address of a KubeadmConfig that
no Machine names opens details that say Not read, with the reason and the
notice of the kind, the notice over the tree still once, with its own test
id, and the screenshot of those details in the check of the themes, a case
that comes with the third pull request as the others do ("Notes and
deviations", the follow-up of the review); the read of the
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
  the infrastructure machines that its Machines name (P8), the KubeadmConfigs
  left out, which the tree alone lists (decided by the maintainer on
  2026-12-08).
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
- SPEC-0005, P19, and the words that its "Notes and deviations" give the
  details of a node that the tree does not hold: for a kind that the tree
  could not read in the namespace where it reads it, the details say that the
  object is not read, with the reason of P12 and the notice of the kind, and
  no longer that no such object is in the tree, which was read.
  SPEC-0007, R13 and P10: that state has the test id
  `capi-tree-details-unread`, which the walk of the pass counts among the
  states of an object that is not found or not read (`NOT_FOUND_STATES` of
  `e2e/scripts/pre-review-checks.mts`). Both decided while implementing the
  follow-up of the review of the KubeadmConfigs, under the delegation for M2
  ("Notes and deviations").
- SPEC-0007, P12, and its "Notes and deviations" on the frames before a
  screenshot: a frame that shows and does not answer within the bound of its
  read, a second, no longer fails a screenshot once the three seconds of
  `settle` have passed. While every problem that the reads give is such a
  frame, `settle` reads on until 20 seconds have passed since it began, a
  problem of what the screenshot keeps in view not ending that wait, since
  that frame may hold the element; once the frames answer, what still does
  not hold, a tooltip open, a scroller not at its top, a focus that shows,
  something that still moves or the element kept in view, has what is left of
  the three seconds, or one second if less is left; and a frame that has not
  answered when the 20 seconds have passed is the problem that it was, in the
  same words, `the frame https://... did not answer within 1000 ms`, which the
  walk takes as a failure of its environment and a session as a failure of
  its case. The bound of one read stays a second, a frame whose element does
  not show is still not read, and "What does not hold after three seconds" of
  P12 holds for every other problem. A screenshot whose frames do not answer
  now waits about 22 seconds at most, where it waited about four. Decided
  while implementing, under the delegation for M2 ("Notes and deviations").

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
  stores of the page, but the KubeadmConfigs (decided by the maintainer on
  2026-12-08, "Notes and deviations").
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
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: they do not. They stay marks of a fact, with their tones in
  DESIGN.md, "Words", and weigh on no health, so the status model has no rule
  for them.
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

The second pull request: the details, the shared sections in the three places
(P1), with the Node, the versions, the certificates (P5), the deletion (P6),
the references, the gates and the taints, the stores of P7, the filter of P2
with the rows of the details of a Cluster that open it, the field of P5 in the
model of the KubeadmControlPlane and in SPEC-0004, "Safety", and DESIGN.md,
"Words" and "An address for the details"; and, left to it by the first, the
owners of a Machine and the control planes among the dependent stores of the
page, the widths of the list, and the close of the three drawers in one
module, with AGENTS.md, ARCHITECTURE.md and README.md, "Permissions", which
gains what the page of the Machines and the details of a Machine read, with
the field read of the spec of a KubeadmControlPlane. The state of a Machine
outside the namespaces of the
filter, which the first pull request said in words and read nothing for, is
gone: the stores of P7 read such a Machine. Decided while implementing, and
not by the maintainer, under the delegation for M2, each for the review of the
milestone:

- **Data, and the targets from the caller (P1).** The functions of
  `src/common/views/machine-details.ts` return each section as data with the
  identities of what it names, the namespace and the name of the Cluster, the
  address of the node of the owner, the `selfLink` of an object of a provider,
  and never a target; the component takes the targets from its caller. The
  page and the panel open the details of the Cluster and the tree at the node
  of the owner, and link a bootstrap object of a provider and the
  infrastructure machine to the details of the host ("The details", 8;
  SPEC-0001, A6); the tree selects its own nodes, for the Cluster and the
  owner and, where it holds them, for those two objects, whose nodes carry the
  link to the details of the host, but that of a KubeadmConfig, which never
  carried it (SPEC-0005, P5; "Changes to the approved specs"). The Status
  section is no part of that data: it is built from the status that the caller
  computed for the Machine, the row of the page or the node of the tree, so
  that the marks of the details are those of the row that opened them. Since
  the decision of the maintainer of 2026-12-08, a KubeadmConfig is no object of
  a provider here: its data are the address of its node and whether the view
  knows the Cluster of the section Place, whose tree holds it, and the page and
  the panel open the tree of that Cluster at that node. The
  time left of the certificates and the durations of the stages are instants
  in the data, which the component writes as durations of the host, so that
  every duration of the details is written in one place.
- **The Node section.** A Machine with no Node keeps its addresses, its
  failure domain and its provider ID where it has them, as a Machine
  provisioned with no Node does (fact 5), and the reason and the message of
  `NodeReady` stand in the place of the name alone. "Reports" is five lines for
  six fields of `nodeInfo`, the operating system and the architecture on one,
  and "More" five; a field that the Node does not report reads N/A, and the
  row, with the button "More" that it holds, is left out with no `nodeInfo`.
  The swap capacity reads in binary units, so that no cell holds a bare run of
  digits (SPEC-0007, P10).
- **The certificates (P5).** The tone of a warning holds strictly inside the
  threshold, the time left less than the days of the field, which is how the
  control plane compares the two (util/collections/machine_filters.go:243); at
  the threshold to the instant there is none. A control plane Machine that no
  control plane controls has no threshold, and so no tone before the date.
  Where the time left has no tone before the date, its tooltip says why in one
  of four sentences, two more than P5 words: that the control plane sets no
  threshold, that the view could not read it, that it is of another provider,
  for which the view knows no threshold, or that it is still loading.
- **The stages of a deletion (P6).** Where P6 is silent:
  - A stage that the project gives no start time, the infrastructure, the
    bootstrap and, at `v1.14.4`, the Node, reads done once the reason of
    `Deleting` has passed it, since the controller returns until the object of
    each is deleted (core/reconcilers/machine/machine_controller.go:471-686);
    in progress, it shows no start and no duration, since the project wrote
    none (DESIGN.md, "Time and duration"; SPEC-0003, P34), and the tooltip of
    the limit of the Node stage says what each release counts it from. The
    bootstrap stage did not run for a Machine that names no bootstrap object.
  - A stage behind, with a start time, reads skipped by its limit when it
    lasted its limit, told from the start of the stage after it, and done when
    it ended before; its end is shown only where no stage without a start time
    lies between the two.
  - The cause that denies the deletion of the Node skips the stages of the Node
    that have no start time and are not the stage of the reason, in the order
    in which the controller tests the causes: the Cluster deleting, no Node,
    the control plane deleting, no active control plane Machine, the last
    lifted by `status.externalManagedControlPlane`. Where the view did not read
    the Cluster, its control plane or its Machines, those stages say that the
    view cannot tell whether the controller may delete the Node, and none
    reads skipped by a cause.
  - The drain and the volumes with no start time read skipped once the
    pre-terminate wait has started, also when they lie behind it, and by an
    infrastructure machine gone or deleting only before the deletion reaches
    the infrastructure stage, where its deletion is the stage itself. The
    volumes with a start time read skipped when the Machine reports its Node
    unreachable, `NodeReady` `Unknown` with the reason `NodeReadyUnknown`,
    since the controller starts that wait and ends it at once.
  - With no reason of `Deleting` that names a stage, the stage whose start time
    is the latest reads in progress, with the words that the stages are told
    from their start times alone. A reason outside the seven that name a
    stage, `InternalError`, `Deleting` and `DeletionCompleted` among them,
    shows as written in a line of the section, beside no stage.
  - The limit of the Node stage reads "no limit" for a Machine whose
    `spec.deletion.nodeDeletionTimeoutSeconds` is not set, as for 0: the
    controller keeps retrying the deletion of the Node for either
    (core/reconcilers/machine/machine_controller.go:672), and the 10 seconds
    of the field are what the webhook writes into the object
    (core/webhooks/admission/machine.go:73-77), which then holds them, as
    every Machine of the fixtures does. The view adds no limit that the object
    does not hold.
  - A Node stage that has not started has no start time at either release, and
    the view cannot tell the release before then. The question that this left
    for the review of M2, a limit that read as counted from the start of the
    deletion also at `v1.15`, is answered by the amendment of 2026-12-26, at
    the end of these notes.
- **The gates, the owner and the references.** A gate is named as of its
  KubeadmControlPlane only when the Machine is controlled by one and its type
  is one of the six that such a control plane sets
  (controlplane/kubeadm/pkg/desiredstate/desired_state.go:63-75). The owner is
  the controller owner reference, else the Cluster that owns a stand-alone
  Machine (fact 3), found by its name among the objects read in the namespace
  of the Machine, never by a label. A Machine whose bootstrap data the user gave
  names a data Secret and no bootstrap object: its Bootstrap section shows the
  name of the Secret, as text, and the flag No with its tooltip, with no
  object.
- **What the details read of a bootstrap object and of an infrastructure
  machine.** Their names and their presence, as P8 says: a reference carries
  the kind, the name and the group of its object, how the view read it and,
  when it did, its `selfLink`, in a shape of its own and not in the one that
  the details of a Cluster and of a node share for a reference (SPEC-0004,
  P18), which holds a status. The view evaluates no status of those objects,
  which no section would show.
- **The words that the sections add** to those of "Words": the note that the
  label of the name of the control plane holds a hash of the name when the
  name is longer than 63 characters; "data Secret" and "not read: this
  extension never reads a Secret"; the note of what the limit of the Node stage
  counts from at `v1.14` and at `v1.15`; the note of the
  taints; and the labels of the seven stages, all in
  `src/common/views/words.ts` and in DESIGN.md, "Words". The component writes
  a few more beside them, which DESIGN.md, "Words" lists too: "copy" and
  "copied" on the button labelled "Copy the provider ID"; "since", "started"
  and "lasted" of a stage; "polarity", "of its KubeadmControlPlane" and "not
  written yet" of a gate; "value", "effect" and "propagation" of a taint; and
  the labels of its rows.
- **The read of one Machine (P7).** The read of a view of one Cluster
  (SPEC-0004, P31) with a third set of kinds: it is named after the Machine,
  finds its Cluster from `spec.clusterName` once the Machines of the namespace
  are read, and only then reads the control plane that the Cluster names and
  the bootstrap object and the infrastructure machine that this Machine alone
  names, each at the version of its contract, through its definition as the
  page reads it (P8), the KubeadmConfig included until the decision of the
  maintainer of 2026-12-08, which leaves it out. It reads no ClusterClass,
  no infrastructure cluster and no TenantControlPlane, which "What the view
  reads" does not list. Of the owner, which P7 names in one word, it reads the
  three kinds of that table, the MachineSets, the MachineDeployments and the
  MachinePools, as the page does; no section of a Machine reads a
  MachineDeployment, whose list and watch per namespace is a question for the
  review of M2, which left it open (ROADMAP.md, "Review of M2"). Until it is
  answered the notice of that kind held back says the permission and names no
  section, where the notice of a MachineSet or of a MachinePool names the
  section Place (`src/common/views/read-state.ts`). The
  stores of what the Machine and its Cluster name count
  among the first loads of the read, as those of the tree do. When the Machine
  is deleted, the read stops and forgets the stores of the kinds that it named,
  while the namespace stays read, which is how a view tells a Machine that is
  not there any more from one not read; the details keep what they showed.
- **The owners and the control planes of the page.** The three kinds that own
  a Machine are dependent stores of the list, and so are the control planes
  that the Clusters read name, through the control plane reference of each
  Cluster and at the version of its contract, as the page of the Clusters
  reads them (SPEC-0004, P3), with no store of the KubeadmControlPlanes apart:
  their notice therefore names them as the objects of a kind of a provider.
  No model of a Machine takes either, so a notice of one held back says which
  sections of the details read it: Place for an owner; Place, the tone of the
  time left of the certificates and what Deletion cannot tell for a control
  plane (`src/common/views/read-state.ts`). The context of the page holds its
  Machines too, beyond what the status model takes of a Machine, since the
  Deletion section reads the control plane Machines of the Cluster that are
  left (P6).
- **The field of P5 in the model.** `spec.rollout.before` of the
  KubeadmControlPlane is typed through two interfaces named after their Go
  structs, with `certificatesExpiryDays` alone (AGENTS.md, "Adding an API",
  step 1), and the plain-data type of the status model gains the same field,
  optional, so that the pure functions read it with no model.
- **The chip of the filter (P2).** A native button in the header of the list,
  after the namespace filter of the host, with the words "Cluster <name>" and
  the label "Remove the filter by Cluster <name>": Enter and Space remove it
  as they press any button, with no key handler of the page. The header counts
  the rows shown, and the filter changes no store of the layout. After the
  removal, the focus that the chip held goes to the search of the layout, which
  the page finds by its placeholder, since that input of the host has no role
  of its own and the namespace filter holds an input too. The click on the chip
  is not stopped, so that it reaches the window, where the `Drawer` of the host
  closes on a click outside. A value of `cluster` that is not
  `<namespace>/<name>` shows the chip with the value as written, no row, and
  the words that the address names no Cluster. Under the filter the page
  evaluates the Machines that it shows alone, and the details of a Machine
  evaluate their own, whatever the filter shows.
- **The Empty words with the filter.** "No Machines of <cluster> in
  <namespace>" only when the page read that namespace. A namespace that the
  namespace filter does not select says that it is not selected, so the page
  has not read its Machines, and one held back after a read that failed says
  that its Machines are held back until a load of them ends well (SPEC-0004,
  P25): on these two the spec is silent, and the words of an empty Cluster
  would be untrue of both.
- **The rows of the details of a Cluster.** The link is the row "List" of the
  Control plane and of the Workers, after their counters, since the counters
  are the row "Machines" already: "1 Machine", "<n> Machines", or "Machines"
  with no count while the Machines load or were not read. The count is of the
  Machines of the Cluster that the view read, the control plane by its label
  and every other as a worker. A Machine among the parts opens its details on
  the page of the Machines from its name and keeps a button "tree" to its node
  beside it; so does, but for that button, a Machine named in a message, which
  "Changes to the approved specs" asks and no rule of "The details" places. In
  the details of the root of the tree none of this shows: its Machines and the
  names in its messages keep opening their nodes (P2; SPEC-0005, P5). Both
  links open the same list, the Machines of the Cluster, since P2 filters by
  Cluster alone: the link of a part counts the Machines of its part, fewer
  than the list that it opens holds. Whether both should count the Machines of
  the Cluster, or the page should take the role with the Cluster, is a
  question for the review of M2.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: neither. The link of the control plane opens the Machines of the
  object that the Cluster names, through the parameter `owner` of the page,
  which takes the control plane of any provider (SPEC-0011, P11), and says
  `owner:<address>` in `data-capi-opens`; its list then holds the Machines that
  the link counts. It opens those of the whole Cluster, as before, where that
  list would hold others: for a Cluster that names no control plane, for one
  that names an object that is not there, of which the page shows no row, or an
  object of the group `cluster.x-k8s.io`, which the page takes for no control
  plane, and while a Machine is of the control plane by its label and not by its
  controller, or the reverse. For a control plane with no Machine, as one of
  Kamaji, "0 Machines" opens a list with no row, where it opened the workers.
  The link of the workers keeps its count and its list, since several objects
  control the workers. The tooltip of each says what opens: "Open the Machines
  of <Kind> <name>", or "Open the Machines of Cluster <name>, those of its
  control plane included", and "those of its workers included" for the link of
  the control plane that opens the Cluster. The accessible name of each is the
  words that the link shows and then its tooltip, as "3 Machines: Open the
  Machines of ...", so that the count is in the name too.
- **What those buttons say that they open.** The attribute `data-capi-opens`
  of a button of the details (SPEC-0007, P10) gains two words beside
  `cluster`, `node`, `tree` and `page`, which SPEC-0007 lists and "Changes to
  the approved specs" does not: `machine:<namespace>/<name>`, the details of
  that Machine on the page of the Machines, and `machines:<namespace>/<name>`,
  that page with the filter by that Cluster. The walk of the pass, which
  follows every reference of the details of a Cluster, judges them as it
  judges `cluster`: for `machine`, the page of the Machines with its parameter
  `details` at the address named and its details titled "Machine: <name>";
  for `machines`, that page with its parameter `cluster` at the address named
  and no details over its list (`e2e/scripts/pre-review-checks.mts`,
  `integration/__tests__/pre-review-walk.ts`). The sentences of SPEC-0007 that
  list the words are left as they are, for the review of M2, and its "Notes
  and deviations" point here.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: they stay so (SPEC-0007, "Notes and deviations").
- **The ways to the page from every view.** A view of one Cluster is given
  the two ways, to the details of a Machine and to the Machines of a Cluster,
  wherever it opens: the page of the Machines sets its own parameters, and the
  page of the Clusters, the overview, the tree and the panel in the details of
  the host navigate to it with one parameter and no empty value (SPEC-0006,
  P2).
- **The reads that the page publishes.** The page of the Machines publishes
  its reads while it is mounted, with its Machines and the objects of P8, for a
  view of one Machine. A view of one Cluster takes the reads of a mounted page
  only when they are those of a list of Clusters, and otherwise reads through
  stores of its own, since the context of the page of the Machines holds no
  ClusterClass and no infrastructure cluster.
- **The marks before the text of their cell.** Gone, Updating and Not up to
  date stand before the text of the Node and of the Version cells, the text as
  the note of the cell, beyond the letter of "The list": a cell of marks cuts
  from the first part that does not fit, and a mark after a name of a Node of
  forty characters was cut at every usable width.
- **The widths of the list**, measured in Freelens 2.1.0 on the fixtures of
  every state, at windows from 1016 to 1920 px wide. With columns of state
  that never shrink, as SPEC-0004, P7 gives them, the ten columns scroll
  sideways in any window narrower than about 1215 px, the Status and the Age
  out of view. So on this list every column but the Age shrinks: the columns
  of state less than those of the domain, the Activity by a half, the
  Condition by a quarter and the Status as the name does, down to a minimum
  that keeps the first word of their first mark, and nothing scrolls sideways
  down to about 1010 px. The domain gives its room in an order of its own,
  where SPEC-0004, P7 has the class and the version first and the name last:
  the namespace first, then the Node, then the name, the Cluster and the role
  together, and the version last, since a version says nothing once cut and
  its column is the narrowest of the domain; the name is not the last to give,
  since the Cluster and the Node repeat its start. Every cell stays one line,
  cut with an ellipsis and whole in its tooltip. A departure from SPEC-0004,
  P7 as applied to this list, for the review of M2
  (`src/renderer/pages/machines-page.module.scss`; DESIGN.md, "The status model
  in lists and details"). Amended on 2026-12-28: the Activity is wider, so that
  "Provisioning" is whole at 1280 px, its room from the Namespace, from the Node
  and from the Name, and it shrinks three quarters as fast as the name
  (SPEC-0004, "Notes and deviations").
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it stays, and the list of the Clusters departs from that order too
  since that day, the namespace first and the version never cut (SPEC-0004, P7).
- **The close of the three drawers.** The drawers of the Clusters, of the tree
  and of the Machines share one module for how they close and when they give
  the focus back, which the first pull request left to this one, since it
  touches the Clusters for the rows of P2 anyway
  (`src/renderer/details/drawer-focus.ts`); the rule of SPEC-0004, P15 does
  not change, the cases of the close and of the focus of the three drawers
  stay as they were, and the module has cases of its own beside them.
- **The keys of the chip in the unit tests.** The unit environment runs no
  default action of a key, so the cases of Enter and Space check that the keys
  reach a native button of type `button`, with no default prevented and no
  handler of the page that removes it, and then make the press that the
  browser makes of them; the keys themselves are for the sessions of the third
  pull request ("Tests", "In Freelens, on the definitions and the fixtures").
- **The Status section of a Machine.** One section in the three places, the
  Status of a node of the tree (`src/renderer/details/node-status.tsx`), so
  that the tree loses nothing as the shared section takes the place of its
  own: what the health rests on, the activities with their start, the stage of
  a deletion and the form of a pause, the freshness, the condition `Ready`
  with its message in the row "Summary", the issues, the notes with the lines
  of the read of the providers (SPEC-0006, P20), the phase and the failure
  fields. What the health rests on is said as the details of a Cluster say it,
  the condition and its status, "Ready: True"; `Ready` shows also for a
  deleting Machine, to which the model gives no health; and the phase carries
  `status.lastUpdated`. The row "Ready" that the drawer of the first pull
  request showed is that row "Summary" now, as every node of the tree has it.
- **The row of a Machine in the tree.** Built from what the tree computed for
  the node, its status and its conditions, with the root of the tree as its
  Cluster, and not from the index of the tree as the page builds its rows: the
  read of the tree gives the context no Clusters, so a row built that way
  would have no Cluster, and marks other than those of its row in the tree.
  The drawer of the tree gives the details of the node the index of its read
  and the kinds of P8 that it read, its kinds of a provider, so that a
  bootstrap object of a provider with no node in the tree is a link to the
  details of the host, or text with why, and never a load that does not end.
  It gave the KubeadmConfigs too, which the tree reads through a model and not
  among those kinds (SPEC-0005, P6), until the decision of the maintainer of
  2026-12-08: a KubeadmConfig opens its node, whatever the tree read of it. The
  details of a node that is a Machine no longer show the facts that the tree
  gave a Machine, its version, its provider ID, its Node and its objects, which
  the shared sections show (`src/common/views/node-details.ts`).
- **One way into the details.** The drawer of the page takes the reads of the
  page and gives them to the view of one Machine, which takes them when the
  page reads the namespace of the Machine and follows every kind that it reads,
  its Machines and its Clusters alone until the budget of the watches of a page
  of 2026-12-25 (SPEC-0004, "Notes and deviations"), and reads through stores of
  its own otherwise, a watch of its namespace for each kind (P7), as the drawer
  of a Cluster does. That view says its states by the rule and in the words of
  a view of one Cluster, with the kind of the view (SPEC-0004, P25; DESIGN.md,
  "Words"): the spinner while the Machines load; a namespace that the user may
  not list, as a refusal; one held back after a load or a refresh that failed,
  a refresh with its time; each with the message of each answer and the
  permission on `machines`; a Machine that its namespace does not hold; and a
  Machine that is not there any more, of which it keeps the sections that it
  showed, computed before, since the read lets go of the kinds that the
  Machine named. The view is keyed by the address of its Machine, and the
  sections of a node of the tree by the node, so that nothing that a view
  holds of one Machine, "copied" or an open "More", passes to the Machine that
  the same drawer shows next.
- **What the sections show beyond the letter of "The details".** A name in a
  message of a Machine is text on the page and in the panel, since the view
  reads no object by a name that a message gives; in the tree it opens its
  node, where the tree holds one, as in the details of any node.
  Of the owners of the metadata, the one that the view read is the link to its
  node, as in the section Place. "More" is a button inside the row "Reports",
  whose lines are drawn only while it is open. The copy control writes the
  provider ID to the clipboard and, where the frame has none or refuses it,
  selects the text beside it; it reads "copied" for three seconds after a
  copy. A stage says its limit while it runs, before it
  starts, and once it was skipped; a stage behind says when it started and,
  where the data hold its end, the start of the stage after it, for how long
  it lasted; no state of a stage has a tone. A flag that reads Unknown says in
  its tooltip that the Machine has no status yet. A Cluster that its
  namespace, which was read, does not hold says so alone in the section Place,
  with no "Not read." before it.
- **What the sections say of a kind that the view could not read**, less in
  two sections than "The states that are not the happy one" asks, which wants
  it said in the section that needs it, with the message of the answer and the
  permission. The sections Place, Bootstrap and Infrastructure say it whole: a
  Cluster held back, an owner whose kind is held back, a MachineSet, a
  MachinePool, the Cluster of a stand-alone Machine or a control plane, and a
  bootstrap object or an infrastructure machine whose kind is held back, each
  with the message of each answer and, after a refusal, the permission on its
  resource, the plural of a kind of a provider from its definition; a
  definition that was refused says the permission of its own in its words.
  The sections Deletion and Certificates say only that the view cannot tell,
  or could not read the control plane: the answer and the permission are in
  the section Place of the same details and in the notice over the list. For
  the review of M2.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it stays, since the section Place and the notice say the rest
  once.
- **The clock of the details.** The view of one Machine renders again at the
  time that the result of the model names, at the instant at which a stage in
  progress reaches its limit, when it reads skipped, and on a tick of its own,
  every half minute, so that the time left of the certificates follows the
  time; the durations of the stages are those of the host, which follow it
  themselves. The timer of a time to come is set only once that time is within
  a day, which a tick finds, since a timer of the browser takes no longer
  wait. A Machine that is not there any more runs no clock: the time left of
  its certificates and the durations of its deletion and of its stage in
  progress are said at the instant at which its tones and its states were
  last computed, and stay; the durations of its Status section, which count
  from an instant that the project wrote, keep following the time.
- **What the unit cases rest on until P9.** The fixtures hold no drain in
  progress, no Node gone, no taint, no `certificatesExpiryDays`, no externally
  managed KubeadmControlPlane, no `nodeDeletionStartTime` and no unreachable
  Node: the cases of those run on statuses made up for them, each citing the
  line of the controller that it imitates, and are the only proof of those
  sections until the fixture set of P9 comes with the third pull request. Of
  the fixtures that are there: the worker of `provisioning` waits for the
  control plane of its Cluster, so a Machine never provisioned is made up;
  `machine-without-node` holds the Machine provisioned with no Node; the
  Kamaji sets hold no control plane Machine, so the certificates against a
  control plane of another provider use an owner reference made up for them;
  and the fixtures hold ten of the eleven fields of `nodeInfo`, with an empty
  kube-proxy version and no swap. The unit environment has no clipboard and
  draws no layout, so the copy control is proven on a clipboard made for the
  cases, and the widths by the measure alone; the sessions in Freelens come
  with the third pull request ("Pull requests").
- **The panel in the catalog of the pass of SPEC-0007.** The panel of the
  Machines in the details of the host is listed as pending (`PENDING_VIEWS`),
  with the page and its entry of the sidebar, until the third pull request
  brings their entries and their sessions.
- **The documents beside the spec.** README.md, "Permissions" lists what the
  page of the Machines and the details of a Machine read, with the list of
  `kubeadmconfigs` named for those views as for the tree, beyond the one
  sentence on the fields of a KubeadmControlPlane; since the decision of the
  maintainer of 2026-12-08 it names that list for the tree alone. It names too
  the exception of a Cluster whose own reference names a KubeadmConfig, which
  the decision does not name: a fact of the code, kept as a question for the
  review of the milestone (the notes on that decision below). The sentence of
  SPEC-0004, "Tests" on what the model of a KubeadmControlPlane types names the
  field of P5 too, as its "Safety" does, beyond the one sentence that "Changes
  to the approved specs" lists.

Of the rules proposed above, the first pull request implements P3, P4 and P8
(`src/common/views/machine-cells.ts`, `src/renderer/pages/machines-page-v1beta2.tsx`,
`src/renderer/reads/page-stores.ts`) and P10 (`src/renderer/index.tsx`). The
second implements P1 (`src/common/views/machine-details.ts` and
`src/renderer/details/machine-details.tsx`, which the drawer of the page, the
panel that `src/renderer/index.tsx` registers and
`src/renderer/details/object-details.tsx`, for a node that is a Machine,
render, with the Status section of `src/common/views/node-details.ts` and
`src/renderer/details/node-status.tsx`), P2 (`src/renderer/pages/machines-page-v1beta2.tsx`, with
`src/common/views/cluster-details.ts` and
`src/renderer/details/cluster-details-v1beta2.tsx` for the rows that open it),
P5 and P6 (`src/common/views/machine-details.ts`, with the field of P5 in
`src/renderer/api/context/context-models.ts` and `src/common/status/types.ts`),
P7 (`src/renderer/reads/cluster-namespace-read.ts`), and, of P8, the links of
the sections Bootstrap and Infrastructure, with the owners and the control
planes of "What the view reads" among the dependent stores of the page
(`src/renderer/reads/page-stores.ts`). P9 comes with the third, in two parts: its
fixture set first (`integration/fixtures/machine-states/`, with
`integration/__tests__/machine-expectations.ts`), then the sessions in Freelens
that read it (`integration/__tests__/machines.tests.ts`, the entries of the
Machines in `e2e/scripts/pre-review-catalog.mts`), with the sessions of
"Tests": on the definitions and the fixtures, `machines.tests.ts` and cases 16
to 19 of `integration/__tests__/clusters-restricted.tests.ts`; with the real
project, `integration/__tests__/machines-real.tests.ts`. With them every rule
proposed above, P1 to P10, is implemented.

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
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it stays, for the reason that SPEC-0003, "Notes and deviations"
  gives for a Machine that was available once.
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
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: neither is done. The set exists to show each state within its
  threshold at one time, and its README says what a real project would not hold
  together.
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

Decided by the maintainer on 2026-12-08, after the second pull request:

- **A KubeadmConfig opens its node in the tree of its Cluster.** The
  KubeadmConfig, the bootstrap object of a Machine or of a MachinePool, opens
  its node in the tree of its Cluster from every view, and never the details of
  the host, and SPEC-0014 gives the kind no page (SPEC-0014, P9); by this
  decision the page
  of the Machines and the details of a Machine no longer list the
  KubeadmConfigs, and the link is shown with no read of its target. The reason:
  the details of the host of a KubeadmConfig hold its edit, its delete and its
  whole content, the join tokens among it, and the list of the kind returns
  those in clear; the tree is the one view that lists the kind, as it did since
  M1 (SPEC-0005, P5, P6; SPEC-0001, A7, R3.36). A bootstrap object of another
  provider and every infrastructure object keep the rule that they had: a link
  to the details of the host when the view read its kind through its
  definition, and text with why when it did not (P8; SPEC-0004, P18).

The change after the second pull request that applies it. Decided while
implementing, and not by the maintainer, under the delegation for M2, each for
the review of the milestone:

- **What it changes after the second pull request.** The section Bootstrap of a
  Machine whose bootstrap reference names a KubeadmConfig, of
  `bootstrap.cluster.x-k8s.io`, is a button with the words of its kind and its
  name: from the page and the panel it opens the page of the tree of the
  Cluster of the Machine at the node of the KubeadmConfig, as the owner does,
  and from the tree that node in the same drawer, whether or not the tree holds
  a node for it. The reference gives the kind and the name, the Machine its
  namespace and its Cluster, so nothing of the KubeadmConfig is read. While the
  view does not know the Cluster of the Machine, the reference is text, with
  "It opens in the tree of its Cluster, which the view does not know." and the
  words of the Cluster of the section Place, with the message of each answer
  and the permission after a refusal, and the spinner while the Clusters load.
  The page of the Machines (`machinePageKinds`) and the read of one Machine
  (`MACHINE_VIEW_KINDS`) no longer take the kind among those of P8: no list, no
  watch and no definition of it; they find the references of a Machine through
  `machineObjectReferencesOf` of `src/common/views/references.ts`, which
  leaves the KubeadmConfig out, while the tree keeps `machineReferencesOf` and
  reads its KubeadmConfigs through its model, as before. The function that gave
  the details of the node of a Machine the KubeadmConfigs of the tree,
  `treeMachineKinds`, is gone, since nothing needs them now. The rows "Data
  Secret" and "Data Secret created" do not change. The button says that it
  opens `node:<group>/<Kind>/<name>`, a word of SPEC-0007, P10 that the walk of
  the pass already judges, by the page of the tree, its parameter `details` and
  the row that it makes active, so the walk gains unit cases and no word; its
  rule for a node now fails too when the details of the host stay open over
  the node, as a button of the panel in those details would leave them. The
  check of Safety, `src/renderer/read-only.test.ts`, gains the rule that the
  parts that "Safety" names, of the page of the Machines and of the read of
  one Machine, name no KubeadmConfig kind for a list and take the references
  of a Machine through `machineObjectReferencesOf` alone; the cases of the
  reads, a Machine that names a KubeadmConfig and one that names a bootstrap
  object of another provider, prove what they read. A reference that a Cluster
  names, its control plane or its infrastructure cluster, is not filtered:
  Cluster API writes no KubeadmConfig there, and a view given no kind for such
  a reference would wait for it without end, so it stays a question for the
  review of the milestone.
  Answered on 2026-12-27 by SPEC-0004, "Notes and deviations": no reference of a
  Cluster to such a kind is followed, and the view keeps its name.
  DESIGN.md, "Navigation" and "Links to the objects of providers", README.md,
  "Permissions", ARCHITECTURE.md, "What it reads", and the sentences of this
  spec that said that the KubeadmConfig of a Machine is read or linked to the
  details of the host say so. No sentence of SPEC-0004, SPEC-0005 or SPEC-0007
  becomes untrue: SPEC-0005, P5 has no view of the extension open the details
  of the host for an object of Cluster API, which the KubeadmConfig is
  (SPEC-0001, R1), and the details of a Machine now keep that rule too.
- **What the follow-up of the review changes.** The tree said of an address
  whose node it does not hold, in the namespace where it reads the kind of the
  address, that no such object is in the tree, "which was read", also when it
  could not read that kind. The tree holds a node, not read, for the
  KubeadmConfig of each Machine that it holds, so for an identity that may not
  list the KubeadmConfigs it was the button of the section Bootstrap of a
  Machine that is gone from the tree, or an address given by hand, that opened
  a drawer saying that the object was not there. `addressKindRead` of
  `src/common/views/cluster-tree.ts` now answers `unread` for a kind that the
  tree tried there and could not read, for every kind and every reason: its
  read refused or failed, or held back after a refresh that failed, its
  definition not read, or naming no version of the contract that the
  extension knows, or the kind not served, at all or at the version that its
  definition names. It gives the reason that the node of a reference to an
  object of that kind gives, through one function that both share. The drawer then says "Not read in the tree of the Cluster
  `<namespace>/<name>`: `<Kind> <name>`." with the words of that reason
  (SPEC-0005, P12), and the notice of the kind that the page shows over the
  tree, with the message of each answer and the permission, or the message of
  each answer when the page shows no notice of the kind, as for a kind whose
  definition could not be read, which holds no read back; it says so for an
  object that was there and went with a refresh that failed too, never that
  it is gone. The notice in the drawer is a copy, with a test id of its own
  and without the role of a status, which the notice over the tree keeps, so
  that a change of what both say is announced once. The session that shows
  this state in Freelens, with its screenshot in the check of the themes,
  comes with the third pull request ("Tests", "In Freelens, on the definitions
  and the fixtures"). A kind that the tree read there and that holds no such
  object still says that it is not in the tree, and a kind that the reads
  never tried as well. The page of the Machines and the panel open the tree at the address
  of the node, so the three ways in follow one rule. README.md, "Permissions",
  ARCHITECTURE.md and DESIGN.md, which said that the tree alone lists the
  kind, now name the exception of the references of a Cluster that the note
  above keeps for the review of the milestone: a Cluster whose own reference
  names a KubeadmConfig, which Cluster API never writes, has the kind read as
  its control plane or its infrastructure cluster. The paragraph of the README
  on the page of the Machines and the details of a Machine names the control
  plane alone, the one reference of a Cluster that those two follow. Since
  2026-12-27 the exception is gone, from the code and from the four documents:
  no reference makes a view list the kind (SPEC-0004, "Notes and deviations").

The sessions in Freelens, the second part of the third pull request: the
session of the Machines on the definitions and the fixtures
(`integration/__tests__/machines.tests.ts`), with its readers, its checks and
their unit cases (`machines-page.ts`, `machines-checks.ts`,
`test/machines-checks.test.ts`), the checks of the requests at `v1beta1` and
for the KubeadmConfigs (`request-checks.ts`), and its step of the integration
workflow (`vitest.integration-machines.config.ts`, the script
`test:integration:machines`, `.github/workflows/integration-tests.yaml`); what
the details show of the set of P9, in `machine-expectations.ts`, with the unit
cases of the details on the set (`src/common/views/machine-details.test.ts`,
`src/renderer/details/machine-details.test.tsx`,
`src/renderer/pages/machines-page-v1beta2.test.tsx`,
`test/machine-expectations.test.ts`); cases 16 to 19 of the restricted session
(`clusters-restricted.tests.ts`, `restricted-access.ts`,
`test/restricted-access.test.ts`); the session on the real project
(`machines-real.tests.ts`, `real-project-checks.ts`, the watches that a change
of the network aborts in `expected-refusals.ts` and `extension-helpers.ts`,
`.github/workflows/test-environment.yaml`); and the entries of the pass of
SPEC-0007 (`e2e/scripts/pre-review-catalog.mts`,
`integration/__tests__/pre-review-walk.ts`, the limits of both walks,
`e2e/scripts/pre-review-report.mts`, `src/renderer/index.test.tsx`), with
TRY-IT.md, TESTING.md, AGENTS.md and the roadmap row. Decided while
implementing, and not by the maintainer, under the delegation for M2, each for
the review of the milestone:

- **The roadmap row.** "Pull requests", 3 ends with "the roadmap row Done".
  This pull request writes "In PR, the third of three": the rows of SPEC-0002
  to SPEC-0007 and of SPEC-0028 each read "In PR" when the last pull request of
  its spec landed, and Done with its closure, and the closure after the merge
  of this one moves the row to Done with the spec Verified, since a pull
  request can only say "In PR" about itself (kit, `docs/process.md`, "Closure
  after the merge").
- **A step of its own for the session.** `machines.tests.ts` is left out of
  `pnpm test:integration` (`MACHINES_SESSIONS` of
  `vitest.integration.config.ts`) and runs in a step of its own of the
  integration workflow, after the step of the tests and a second apply of the
  fixtures of every state. The step of the tests took 931 of its 1500 seconds
  before this view (SPEC-0007, "Notes and deviations"), and that limit is also
  the window of the marks of the fixtures: a step of its own, after an apply of
  its own, gives the session a new window, the Machine that its case of P7
  deletes harms no session after it, and its failure does not cost the report
  of the others. Its limit, 900 seconds, was set from an estimate of three and a
  half minutes, and the step took 36 to 65 seconds in the runs of December 2026;
  the cases of the restricted identity and the entries of the walk stay in the
  step of the tests, whose first run in CI says whether another session must
  leave it.
- **What the first case compares.** The order of the 51 Machines of the
  fixtures, and the Cluster and the Role of every row against the Machines read
  back through the scripts; the Node with its mark Gone, the Version with its
  mark, the activities, the word of the Condition and the Status against
  expectations written by hand, the Status in a table of its own
  (`EXPECTED_STATUSES`), on the fifteen rows of the five sets whose
  Machines the session opens, `healthy`, `machine-without-node`,
  `provisioning`, `deleting` and `machine-states`; and the same cells of every
  row of every set that holds Machines, 51 of 23, against what the model and
  the cells give the objects that the session reads back through the scripts,
  at either of the two moments around the read of the rows (`modelRows` of
  `machines-checks.ts`). So every row has the seven columns of the sentence of
  "Tests" compared, those of 36 rows with the code of the model and of the
  cells as the reference, which `src/common/views/machine-cells.test.ts` and
  `test/machine-expectations.test.ts` prove on the files: there the session
  proves that the page draws what the cells give.
- **Expectations written by hand, sections from the files.** The words that a
  defect of the view would get wrong are written by hand in
  `machine-expectations.ts` and proven against the model by unit cases: the
  Role, the marks, the word of the Condition, the activities, the state of each
  stage of a deletion, the tone of the time left of the certificates. The time
  left is written as the page reads within the window of a session, "in 19d"
  for the certificates 20 days after the time of the set, which read 20 days
  at the capture itself, and the lines of the Pods of the drain are counted as
  the bullets of the message of its stage, two, since the message lists them
  after its head and does not nest them. The sections that the details of a
  Machine must show are read from the file of the Machine by the rules of "The
  details", never from the code under test. With the set, the unit cases of
  the Node gone, of Updating and Not up to date, of the certificates within
  the threshold and expired and of the drain in progress read it in the place
  of the statuses made up for them; those that no set holds stay made up, each
  with the line of the controller that it imitates: the taints, an externally
  managed control plane, the annotations that exclude the drain and the
  volumes, a stage past its limit, `nodeDeletionStartTime` of `v1.15`, a
  control plane of another provider or not read, an expiry with no threshold
  and the boundary of the threshold.
- **How the case of P7 deletes and gives back.** The Machine is the worker of
  `deleting`, which already waits for its pre-terminate hook; the draining
  Machine of `machine-states` is opened before it, with its namespace out of
  the filter too, since its stage of the Node is "not yet" only when the
  KubeadmControlPlane of its Cluster is read, where the stages of the worker
  of `deleting` do not depend on it. The details of each open from the button
  `machine:<namespace>/<name>` of the details of its Cluster, and the case
  fails when they give none; the stores of P7 are proven by a list and a watch
  of the Machines and of the KubeadmControlPlanes of that namespace among the
  requests of the frame after the click, counted from a mark that the session
  takes once the view of the Cluster has sent its own. The scripts give a
  session no function that
  applies a state, since `applyObjects` refuses the namespace of a state, so
  the case removes the finalizers of the Machine with kubectl of its session
  of the scripts and, at its end, also when a check failed, closes that
  session, which holds the lock of the state folder, runs the command of the
  scripts, `fixtures-up deleting`, opens the session again and records the
  versions of that namespace as writes of its own.
- **Back, and the close of the details of the host.** One Back from the tree
  to the details of a Machine is checked by the address of the frame, and
  whether the drawer shows again is logged and not asserted, after the
  precedent of the session of the Clusters, where the details of a Cluster did
  not show again after such a Back on Freelens 2.1.0. The details of the host
  opened by their address over the list of the host do not close on Escape:
  the search of that list takes the focus as it mounts and stops the key, as
  the first run of the session showed, so the session closes them by their
  close icon, as the sessions of the Clusters and of the tree do.
- **Two checks of the requests beyond the three of "Tests".** "Tests" names a
  write, a Secret and `v1beta1`. The check of `v1beta1` counts a list, a get or
  a watch under `/apis/<group>/v1beta1/` for `cluster.x-k8s.io` and the groups
  that end with it, and not the discovery of a group version, which the host
  sends of itself; it and the check of the Secrets read the requests from the
  moment at which the frame first showed the page of the Machines. Since a
  KubeadmConfig opens its node in the tree and the page reads none (the
  decision recorded above), the session also fails on a request for the
  KubeadmConfigs, or for their definition, sent while the frame shows the page
  of the Machines, the details of a Machine or the panel of a Machine in the
  details of the host, in windows that it opens before the frame navigates to
  each, so that the reads of a mount are in them, and closes before it takes
  the frame to another page, since the tree reads them; so does case 18 of the
  restricted session. Each has its planted run: `TEST_PLANT_WRITE`,
  `TEST_PLANT_SECRET_READ`, `TEST_PLANT_V1BETA1_READ` and
  `TEST_PLANT_KUBEADM_CONFIG_READ`.
- **The restricted cases against the letter of "Tests".** Four departures,
  each where the code of the views differs from the sentence, for the review
  of M2. The Condition of a row whose owners and health checks were refused is
  not Unknown with the note, as "The states that are not the happy one" and
  "Tests" say: the model of a Machine takes no owner, and takes of the health
  checks the threshold of a Machine that is not available alone (SPEC-0003),
  so the Machines of `healthy` keep their Condition, and case 17 checks that
  they do; the note of the model, "Not read, so not given to the status model:
  its Cluster.", shows in the Status section once the Clusters are refused too,
  the second step of the case, where the Cluster column is text. So the
  clause "the Condition Unknown with the note of the model when the owner or
  the health checks could not be read" of "The states that are not the happy
  one", and "its Condition Unknown with the note" of "Tests", are corrected
  here, decided while implementing under the delegation for M2: a row keeps
  the Condition that the model gives the Machine from its own conditions,
  whatever of its owners and of the health checks was read, and the note of
  the model comes when its Cluster is not read, the Condition still kept. Two
  unit cases of `test/restricted-access.test.ts` prove it on the model, with
  the Machines of `healthy` and those kinds not read. A Condition Unknown there
  would be a change of the status model, which SPEC-0003 owns, and of the
  view, outside this pull request: it is for the review of M2 to ask. Answered
  on 2026-12-28, after the approval of the milestone, under the delegation: it
  does not ask it, since the conditions of the Machine tell its Condition and the
  views say apart what they did not read. The read of
  the providers refused leaves the rows with no mark and the list with no
  notice, as it leaves the page of the Clusters (SPEC-0006, P20), and the
  details say the refusal once, with the note that the availability of the
  controller of `cluster-api` is not known: the "mark Not known" of "Tests" is
  that note, which case 19 reads. Case 18 refuses the definition of the
  DevMachines alone, and the KubeadmConfigs of `healthy` with it: since that
  decision the page reads no definition of the bootstrap object,
  whose button needs no grant. And the cases have a planted run that the plan
  did not give them, `TEST_PLANT_MACHINES_GRANTED`, under which each takes its
  access with nothing refused and its first check fails with its words. The
  session walks the filter of P2 and the panel in the details of the host too,
  as "Changes to the approved specs" says of SPEC-0007: case 17 opens the page
  with its parameter `cluster` naming the Cluster of `healthy` under its
  refusals, the chip shown, the rows and the notice of the MachineSets kept,
  and case 19 the panel of the Machine in the details of the host, with the
  line of the refusal once, each with its screenshot, seven for the four
  cases; `TEST_PLANT_MACHINES_WALK` opens the page with no filter and the
  details of the host of a Cluster, and both checks fail with their words.
  Cases
  16 and 17 run before case 10, case 18 in the frame that may not list the
  definitions, between cases 9 and 11, and case 19 after case 15, before the
  cases that stay last; the kinds of the page for the grants,
  `MACHINES_PAGE_KINDS`, leave out the ClusterClasses, which the page does not
  read, and name the KamajiControlPlanes that the Kamaji Clusters name.
- **The real project against kubectl.** The scripts read
  `machines.v1beta2.cluster.x-k8s.io`, so that the columns printed are those of
  the definition at the version that the views read; a cell that is empty,
  `<none>` or `<nil>` reads as none, and the failure domain is compared beside
  what "With the real project" names. The certificates are compared on the
  control plane Machine of both Clusters: the annotation must be there on that
  of `freelens-capi-md`, and N/A agrees with a KubeadmConfig that holds none
  yet, as that of `freelens-capi-mp` may. Seen in its first run: both control
  planes carried the same expiry, to the second, so that run could not tell a
  row that showed the certificates of the other Cluster; the case logs whether
  the two annotations differ, and the unit cases of `certificatesDifference`
  stay the proof of the comparison. The session also opens the page with its
  parameter `cluster` naming `freelens-capi-md`, which must list the Machines
  that kubectl prints of that Cluster and none of `freelens-capi-mp`: the two
  share a namespace, where every fixture set holds one Cluster in its own, so
  no session on the fixtures tells the filter by Cluster from a filter by
  namespace (`TEST_PLANT_NO_CLUSTER_FILTER` is its planted run).
- **The deletion on the real project, held by the hooks of the scripts.** The
  session gives the worker the two hooks of the scripts before it deletes it,
  and removes each once it has read its stage, so that no reading depends on
  how fast a Node of kind drains; "with the drain of its Pods" is read as the
  drain done with its start, since nothing holds it, and the drain that a
  PodDisruptionBudget holds stays with "Manual verification". The worker is
  the first by name of the two Running workers of the MachineDeployment, and
  the session fails at once when it does not find two. "As before" is the
  status of `Available` of the Cluster and the available of the desired
  replicas of each of its MachineDeployments, read through the scripts. A
  reading has a minute, the Machine three to go once its last hook is removed,
  since the controllers then delete its infrastructure machine, its bootstrap
  object and its Node with no hook to hold them, the replacement and the
  Cluster as before ten from the deletion, and the case fifteen. Its first run
  measured 2.0, 4.1, 10.7 and 48.8 seconds from the deletion to the four
  readings, in a session of 64 seconds, and so did the run that passed whole,
  so the limits stay. The start of the drain that its stage shows is compared
  with `status.deletion.nodeDrainStartTime`, as instants. The session leaves
  the real project with a worker of a new name; the step of the sessions of
  the real tier keeps its limit, and the session and its readers join the
  paths that start `test-environment.yaml`. Two things keep the deletion from
  the other sessions of the tier, which "With the real project" does not say:
  the configuration of the tier runs this session last, by a sequencer, since
  Vitest with no result of an earlier run would run it first, as the largest
  file (`test/session-order.test.ts`); and a case that fails once the deletion
  is sent removes the hooks and waits at its end, within the ten minutes of
  the replacement, until the workers are Running and the Cluster reports what
  it reported before (`TEST_PLANT_FAILED_STAGE` is its planted run).
- **The watches that a change of the network aborts.** That first run failed
  on 22 errors of one kind and on nothing else: the development provider makes
  each Machine a container of the machine that runs the session, so the
  deletion and the replacement change its network interfaces, and Chromium
  aborts the watches that the frame has in flight, `net::ERR_NETWORK_CHANGED`,
  which the client of the host connects again. The session leaves those out,
  and those alone: a request of the frame of that cluster that was a GET, of
  the API of a cluster, with `watch=1`, logged by Chromium from the deletion
  to the reading of the replacement Running with the Cluster as before
  (`isExpectedNetworkChange` of `expected-refusals.ts`, a pure function with
  its unit cases; `expectNetworkChange` of the session of the app). It logs
  how many it left out and asserts no number, none where the network does not
  change, and reads the list and the details of the replacement after the
  window, a reading that the case did not make before. A list or a get that
  fails so, a watch of another frame or of the root window, and one outside
  the window still fail the session. The first run with this change failed
  before its first case, on loads of the modules of the frame that Chromium
  aborted with the same error as the frame opened, which are no watch and are
  not left out, for a cause that is not known; the next, alone, on a real
  project of its own, passed whole, in 64 seconds, with 22 watches left out
  and no error.
- **The entries of the pass.** Two places, the page of the Machines and the
  details of a Machine, eighteen entries on the cluster of the definitions and
  seven on the demo cluster, 29 names of screenshots more for a theme, which
  bring the catalog to 142 entries and 210 names; `PENDING_VIEWS` is empty, and
  the page is among the places opened on every state. The panel of a Machine is
  an entry of the place of the panel in the details of the host, told from the
  panel of a Cluster by the part of its screenshot and by its way, the list of
  the host for the Machines. The names of the Machines that the walk opens are
  repeated in the catalog (`WALKED_MACHINES`), since no module of the scripts
  reads the expectations of the sessions, and a unit case finds each in the
  files of its set and in `MACHINE_STATES`. On the demo a Machine is found by
  its Cluster and its role among the rows of the page (the step `machineOf`),
  since its name is new in every demo. The draining Machine of `machine-states`
  is opened as a node of the tree by the address of the tree, and counts among
  the selected nodes that a screenshot keeps in view. The page with no Machine
  shows the words of the page, not those of the host, so its entry finds them
  as a part and has no rule of the empty state, which reads the words of the
  host. The keyboard path reads the name buttons and the links of the Cluster
  on the page, and the buttons that open something, More and the copy on the
  details. The places share 15 minutes on the cluster of the definitions,
  where they shared 13, and 17 on the demo cluster, where they shared 14, so
  that each place of M1 keeps about the limit that it had, and the session of
  the walk of the demo leaves five minutes of the step of the real tier to the
  other sessions. On the cluster of the definitions those 900 seconds leave
  the other sessions of the step of the tests 600 of its 1500, which is the
  window of the marks and cannot grow, and they took 725 in CI before this
  pull request: the restricted session, the longest of them, 311 seconds of a
  step of 890 on a workstation with its cases 16 to 19, runs in a step of its
  own of the integration workflow, after the session of the Machines, under a
  limit of 900 seconds; the step of the tests leaves it out with the flag
  `--exclude` of Vitest, and the configuration still holds it, so that
  `pnpm test:integration` whole and the command of the pass run it as before.
  The job has 120 minutes for the 90 of its four limits. Decided while
  implementing under the delegation for M2, from the run of the whole step on
  a workstation; a run in CI measures the two steps. Two files that the plan of
  this pull request did not list
  change with them: `e2e/scripts/pre-review-report.mts`, for the titles of the
  two places, and `src/renderer/index.test.tsx`, whose cases pin the pending
  views and the entries of the sidebar. The notes of SPEC-0007 point here.
- **A frame that does not answer before a screenshot.** Decided while
  implementing under the delegation for M2. The run 48083852017 of the
  workflow of the pass on this pull request ended its walk
  `high-contrast-light` on the cluster of the definitions in the place
  `machines`, which this pull request adds to the catalog, at the entry
  `machines every-state`, the page of the Machines with the namespaces of
  every state, 51 Machines of 25 namespaces, opened right after the entry of
  one namespace: `settle` gave, after its three seconds, that the root frame,
  `https://renderer.freelens.app:.../cluster/<id>`, did not answer within
  1000 ms, and the same of the frame of the cluster, which the walk takes as
  a failure of its environment, so the walk ended there. The screenshot
  written right after, `machines-every-state.png`, shows the page whole: "51
  items" in its header and every row of its window drawn. The walk
  `high-contrast-dark` of the same run passed the same entry, 4.4 seconds from
  the selection of the namespaces to the screenshot, against 4.8 in the walk
  that failed, and the four walks on the demo cluster passed. What kept the
  frames from answering was measured after the fix, as the next note says.
  `settle` now waits for such
  frames up to 20 seconds, as "Changes to the approved specs" says of
  SPEC-0007, P12; the cases of `test/pre-review-settle.test.ts` hold the wait,
  and the case of a frame that never answers now expects its problem at 20
  seconds and not at three.
- **The frames that do not answer, measured.** Measured on 2026-12-08 on
  `79f4dce`, in Freelens dev at v2.1.0 on a Linux machine, on the cluster of
  the definitions with the fixtures of every state: a throwaway session
  recorded the long tasks of the frame of the cluster and the gaps between two
  animation frames for 25 seconds after the namespace filter went from one
  namespace to the 25 of the fixtures, on the page of the Machines and on the
  page of the Clusters, with the CPU slowed through the debugging protocol. At
  the speed of the machine the frame was busy for 1.9 seconds on the page of
  the Machines and for 1.4 on the page of the Clusters, its last long task
  ending at 2.5 and at 2.2 seconds; four times slower, for 11.1 and for 9.2
  seconds, with gaps of up to 1.9 and 1.5 seconds between two frames; six
  times slower, for 22.2 and for 20.3 seconds, with gaps of up to 3.2 and 2.6.
  The host sent 425 and 475 lists, one for each kind of the page in each
  namespace, and worked through their answers in about 13 long tasks. So the
  change of the filter is what keeps the frames busy, on both pages, the page
  of the Machines for 10% to 35% longer; the place `machines` is the first of
  the walk that photographs a list with rows right after the filter goes from
  one namespace to those of every state; and the runner of the walk that
  failed was about twice as slow as that machine, 4.4 and 4.8 seconds on the
  entry against 2.5, so that the 20 seconds leave room. The measure shows no
  defect of the page of the Machines. Left to the review of M2: whether the
  session of the large management cluster (SPEC-0006, P17) should measure the
  page of the Machines as it measures the page of the Clusters.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it does, in a step of its own, the 2,200 Machines of its set and
  then those of one Cluster by the filter of P2, with the limit that it has for
  the page of the Clusters until its first run in CI gives another (TESTING.md,
  "The large management cluster of the session of the overview").
- **The planted runs, and two that fail more cases than they plant for.** The
  four planted runs of the check of Safety of the session of the Machines,
  `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`, `TEST_PLANT_V1BETA1_READ` and
  `TEST_PLANT_KUBEADM_CONFIG_READ`, ran before the merge of this part, on
  `727f061`, and each failed with its own words. The eleven that the reviews
  of this part added ran after the merge, on `main` at `473fb1a`, on
  2026-12-08, and each failed with its own words, in the cases that it plants
  for: of the session of the Machines, `TEST_PLANT_MODEL_ROW`,
  `TEST_PLANT_FILTER_CROSSED`, `TEST_PLANT_P7_MARK`,
  `TEST_PLANT_DETAILS_FILE`, in the two cases of the details, and
  `TEST_PLANT_LINK_TARGET`; of the cases of the restricted identity,
  `TEST_PLANT_MACHINES_GRANTED`, in cases 16 to 19 and in no other,
  `TEST_PLANT_KUBEADM_CONFIG_READ` and `TEST_PLANT_MACHINES_WALK`; of the
  session on the real project, `TEST_PLANT_WRITE`,
  `TEST_PLANT_NO_CLUSTER_FILTER` and `TEST_PLANT_FAILED_STAGE`. Two of them
  fail more cases than they plant for: `TEST_PLANT_KUBEADM_CONFIG_READ` fails
  case 18 with its words and the seven cases after it on the 403 of the
  planted request, which stays among the errors of the session, and
  `TEST_PLANT_MACHINES_WALK` fails cases 17 and 19 with their words and ten
  cases more on the refusals of the owners of `healthy`, which the page that
  its case opened with no filter went on sending after the case had failed.
  So a case of the restricted session that fails before its end can fail the
  cases after it too, and the first failure of a run is the one to read. Not
  changed here: recorded, while closing under the delegation for M2, for the
  pull request that next changes that session.
  Changed on 2026-12-25, decided while implementing under the delegation for M2:
  each case of the restricted session ends on the errors that no case before it
  reported, and the end of the session on those that no case had (`newErrors` of
  the session, `ReportedOnce` of `integration/__tests__/reported-errors.ts`,
  with its unit cases), so an error fails one case, or the end, and the first
  failure of a run is no longer the first of a list. A case that fails before
  its check leaves its errors to the next check. The two planted runs named
  above were not run again after the change.

Each new or changed unit case of this part was seen failing once, under a
mutation of the code that it tests, restored after. A check of a session
cannot be seen failing without Freelens: each has a planted run, named above.
The four of the check of Safety ran before the merge of this part, with the
sessions themselves, the round trip of the fixtures and the walk in a dark and
in a light theme; the others ran after it ("The planted runs", above).

- Verified on 2026-12-08: the pull requests of the spec, the model, the page
  and the list (#65), the details of a Machine with the filter by Cluster and
  the widths of the list as measured (#67), the fixture set `machine-states`
  (#69), the KubeadmConfig that opens its node in the tree, by the decision of
  the maintainer (#70), the object of a kind that the tree could not read
  (#72), and the sessions in Freelens with the cases of the restricted
  identity, the session on the real project and the entries of the pass
  (#73), are merged, and every job of CI ran green on `main` after them, at
  `37340c5`, the sessions in Freelens 2.1.0 included: the session of the
  Machines on the fixtures of every state, the cases 16 to 19 of the
  restricted identity, the walk with the entries of the Machines, and the
  session of the Machines on the real project. The check of the themes, in the
  freelens and the High Contrast themes of 2.1.0, dark and light, is the pass
  before a milestone review, which ran in full on the last head of #73,
  `79f4dce`, its eight walks and its report green (48094552004), with the
  screenshots of #67. Each planted run failed where it should, the four of the
  check of Safety on `727f061` and the eleven others on `main` at `473fb1a`.
  The manual checks of "Tests", "At the review of M2", stay with that review.
  The spec has no other manual check.
- Amended on 2026-12-23 (SPEC-0002, "Notes and deviations", which keeps the
  decision of the maintainer apart from what was decided while implementing it):
  the session of the Machines keeps its step of its own in both scopes of the
  integration workflow. The second apply of the fixtures before it is in the full
  scope alone. In the short scope, on a pull request and on a push to `main`,
  the session reads the one apply, whose rows hold for the same 25 minutes: the
  apply has a limit of 180 seconds there, the step of the tests, without the
  walk, 840, and this session 420, 1440 of the 1500 from the start of the apply.
  The session is expected to need no apply of its own for what it reads, since
  the sessions before it undo what they write on the fixtures; no run had shown
  it when this was written. A step of the tests that its limit cuts may leave
  them as it changed them, and the session may then fail as well, in a run that
  is red already. In five runs of December 2026 its step took 36 to 65 seconds
  in CI, the measure that the note on its step awaited, and the restricted
  session 326 to 477. The restricted session, its cases 16 to 19 among them, and
  the entries of the Machines in the walk run in the full scope alone, and
  `machines-real.tests.ts` in the job of the real project at night and by hand.
- Decided while implementing the move to Freelens 2.2 on 2026-12-25, under the
  delegation for M2. The citations of the host in this entry are at `v2.2.0`:
  - a reload of the watch of the Machines that fails keeps what the store
    holds, and the store tries it again until one succeeds
    (freelens:kube-object.store.ts:749-756, 813-847; SPEC-0004, "Notes and
    deviations"), where at `v2.1.0` it emptied the namespace. So the list keeps
    its rows, under the words of a refresh that failed, where "Stale" has a list
    that the reload emptied. A view of one Machine ("One way into the details")
    still finds its Machine and shows it as it was last read, and the row
    Freshness of its Status says that the Machines could not be read again, when
    and why, until the reload works or a load of them ends, as the details of a
    Cluster say it of the Clusters (SPEC-0004, P25, P26). The kinds of the
    context of the Machine stay said in the sections that need them, and the
    tree says a kind held back in its notices;
  - a Machine that a view showed, and whose namespace then could not be read, is
    said in the words of SPEC-0004, P25, as "A Machine that is not there any
    more", above, decides. The view had said of it that it was not there any
    more, which only a namespace that was read can tell;
  - the boundaries of the details and of their sections are the one of the host
    (SPEC-0001, "Notes and deviations"). That of the drawer keeps the address of
    the Machine as its key; those of the view and of its sections, keyed by the
    Machine until now, take its version, a string;
  - the session with the real project runs on 2.2.0, the one release of its
    workflow (SPEC-0002, "Notes and deviations").
- Amended on 2026-12-26, so that the details say nothing false on a management
  cluster at `v1.15`: one sentence that is true on both releases takes the place
  of two that were true at `v1.14.4` alone. The pinned release does not change,
  and the view never asks which one it reads. Decided while implementing, under
  the delegation for M2, for the review of the milestone:
  - the limit of the Node stage (P6) reads `limit 10s` alone while the status has
    no start of that stage, and its tooltip reads "Cluster API v1.14 counts it
    from the start of the deletion, v1.15 from the start of this stage". The
    words "from the start of the deletion" beside the limit go. A stage in
    progress with no start time, which `v1.14` alone gives, since `v1.15` writes
    the start before it tries, has the same words and the same tooltip, and
    reads skipped by its limit as before, counted from the deletion;
  - the tooltip no longer says that the limit can have passed before the stage
    starts and that the controller then tries for one window of retries: that is
    true at `v1.14` alone, and fact 9 keeps it;
  - the words of the taints ("The details", 10) read "Reach the Node only while
    the feature gate MachineTaintPropagation is on", in one constant that the
    template of a MachineDeployment and of a MachineSet takes too
    (SPEC-0010, P2). They named the default of `v1.14.4`, off, and at `v1.15` it
    is on.
- Amended by SPEC-0017, in its first pull request, as its "Changes to the
  approved specs" says:
  - for "The details", those of a Machine that the extension opens, over the
    list of the page and at its node in the tree, end with the section Events,
    after the conditions, and start with a line that names the newest Warning,
    when the events of the Machine hold one (SPEC-0017, P1, P4). The panel in
    the details of the host has neither (SPEC-0017, P7). The sections that P1
    names stay one content in the three places, and the events are not one of
    them;
  - for a Machine that is not there any more, the line of the newest Warning
    stands above the one that says so, and the section stays live, since the
    events outlive their object (SPEC-0017, P6). For P7, the read of the events
    is no part of the stores of the view: one list and one watch of its own, in
    the namespace of the Machine and by its `uid`, while its details are open
    (SPEC-0017, P2);
  - for the restricted identity of "Tests", which may now read the events in the
    namespaces of the fixtures, case 19 expects no list of the events refused
    (SPEC-0004, "Notes and deviations").
- Decided while implementing the third pull request of SPEC-0010, under the
  delegation for M2: what the readers of the page of the Machines share with
  those of the page of the MachinePools, the opening of the page, the search of
  a row, the scroll of the virtual list, the wait for the details and the texts
  of their sections, moved from `integration/__tests__/machines-page.ts` to
  `list-page.ts`, which takes the kind of the list. `machines-page.ts` keeps its
  names, and its readers take one parameter more, `owner`, the filter of the
  list by the pool that owns the Machines (SPEC-0010, P3). The set
  `machine-pool-states` holds one Machine, that of its control plane, so the
  session of the Machines expects 86 Machines of 34 sets. In the job of the real
  project the session of the Machines still runs last, and that of the
  MachinePools before it.
- Amended by SPEC-0012, with its fifth pull request, under the delegation for
  M2: in the full scope of the integration workflow the walk no longer runs in
  the step of the tests but between that step and the session of the Machines,
  after an apply of its own, so the apply before that session is the third of
  the job and no longer the second. The sessions of the MachinePools and of the
  ClusterClasses run after it, on the same apply. The session itself does not
  change. The restricted session keeps its step of its own for another reason
  than the one above: it took 638 seconds in CI with its cases 20 to 24, more
  than the 467 of all the other sessions of the step of the tests in that run,
  and with it that step would have less than one and a half times what it takes
  (TESTING.md, "Continuous integration").
- Decided while implementing the move to Cluster API `v1.15.1` on 2026-12-26,
  under the delegation for M2: the types of a Machine declare two optional
  fields that `v1.15` adds, `status.version`, the version that the Machine runs
  (cluster-api-v1.15.1:api/core/v1beta2/machine_types.go:604-609), and
  `status.nodeInfo.runningInUserNamespace`, beside the eleven of fact 4
  (cluster-api-v1.15.1:core/config/crd/bases/cluster.x-k8s.io_machines.yaml:1437-1439),
  since the Machines of `machine-pools`, captured again at that release, have
  them and the types are checked against every fixture. No view shows either:
  the reported version is still `status.nodeInfo.kubeletVersion`.
- Amended by SPEC-0015, in its second pull request, as its "Changes to the
  approved specs" says, for P10: the page of the IP addresses, "IP Addresses",
  is a child more of the root entry, with the order 120, after the orders that
  the kinds of the rows before it in the roadmap take. The runtime extensions
  take 130 with the fourth pull request of SPEC-0015.
- Amended by SPEC-0016, P12, with its second pull request, for P10: the page of
  the providers takes the order 140, after those that P10 and the later specs
  leave to the other pages of M2, and is the last child of the root entry. It
  lists the providers and not the objects of a kind, so it is the one child that
  stands for no kind, beside the overview.
- Amended by SPEC-0017, in its third pull request, decided while implementing on
  2026-12-26, under the delegation for M2, and not by the maintainer:
  - after the case that deletes a worker, the session of the Machines on the
    real project reads, in the details of the node of the MachineSet that owns
    the replacement, the event `SuccessfulCreate` that names it, from
    `machineset-controller`. That case writes nothing, and the check of "Safety"
    stays the last (SPEC-0017, "With the real project").
- Amended by SPEC-0013, in its second pull request, as its "Changes to the
  approved specs" says, for P10: the page of the health checks, "Machine Health
  Checks", is a child more of the root entry, with the order 90, between the
  ClusterClasses and the IP addresses. The drain rules take 100 with the fourth
  pull request of SPEC-0013.
- Amended by SPEC-0014, P1, with its second pull request, for P10: the page of
  the ClusterResourceSets, "Cluster Resource Sets", is a child more of the root
  entry, with the order 110, after the two that the pages of SPEC-0013 take, 90
  and 100, and before the page of the IP addresses. For "Safety", the check of
  `src/renderer/read-only.test.ts` reads the modules of that page too, and fails
  on one that names a KubeadmConfig kind for a list or follows every reference
  of a Machine or of a MachinePool, and also on a store or an API of a Secret or
  of a ConfigMap and on the hash of a binding (SPEC-0014, "Safety"); the parts
  of the details of a set come under it with the third pull request.
- Amended by SPEC-0013, in its third pull request, as its "Changes to the
  approved specs" says:
  - for P2, the page takes the parameter `health-check`, `<namespace>/<name>` of
    a MachineHealthCheck, and then lists the targets of that check, with a chip
    of its own, together with the filters by Cluster and by owner (SPEC-0013,
    P8). The page reads the health checks already, and reads nothing more for
    it;
  - for "The details", 3, the section Place has the row Health checks: each
    check whose `status.targets` names the Machine, a button that opens its
    details, or "None watches this Machine", or "Not read." with why. The row is
    on the page and in the panel; in the tree the section Place is that of the
    node, which has no such row (SPEC-0013, P12, "Notes and deviations");
  - the parameter `drain-rule` and the row Drain rules come with the fourth pull
    request of SPEC-0013.
- Amended by SPEC-0016, P14, with its third pull request, as its "Changes to the
  approved specs" says, for P1: in the Status section of a Machine, wherever its
  details open, the cause Controller not available has a link beside it, "Open
  the provider", which opens the details of that provider on the page of the
  providers.
- Amended by SPEC-0013, in its fourth pull request, as its "Changes to the
  approved specs" says:
  - for P2, the page takes the parameter `drain-rule`, `<namespace>/<name>` of a
    MachineDrainRule, and then lists the Machines that the rule applies to, with
    a chip of its own, together with the filters by Cluster, by owner and by
    health check (SPEC-0013, P8, P10);
  - for "The details", 3, the section Place has the row Drain rules after Health
    checks, on the page and in the panel: each rule that applies to the Machine,
    by name, a button that opens its details, or "None: every Pod that its drain
    evicts has the order 0", or "This Machine is not drained" with the annotation
    that says so, or "Not read." with why; and that the drain fails, with the
    rules whose selector is not valid (SPEC-0013, P12, "Notes and deviations");
  - for "The reads", the page reads the MachineDrainRules, a dependent store
    whatever its filters, and for P7 the details of a Machine outside the filter
    read those of its namespace (SPEC-0013, P13). No rule of the model of a
    Machine takes one, so a refusal of the kind changes no Condition;
  - for P10, the page of the drain rules, "Machine Drain Rules", is a child more
    of the root entry, with the order 100.
- Amended by SPEC-0015, in its fourth pull request, as its "Changes to the
  approved specs" says, for P10: the page of the runtime extensions, "Runtime
  Extensions", is a child more of the root entry, with the order 130, between
  the IP addresses and the providers.
- Amended by SPEC-0011, with its ninth pull request, under the delegation for
  M2: in the full scope of the integration workflow the session of the control
  planes runs after that of the MachinePools and before that of the
  ClusterClasses, on the apply made for the session of the Machines, which does
  not change. The restricted session has the cases 39 to 43 too, in its step and
  under its limit.
- Amended by SPEC-0014, in its third pull request, for "Safety": the parts of the
  details of a ClusterResourceSet, and the section Add-ons of the details of a
  Cluster, come under the check of `src/renderer/read-only.test.ts` too, with
  the same refusals as the modules of the page (SPEC-0014, "Safety", 1).
- Amended by SPEC-0014, in its fourth pull request, as its "Changes to the
  approved specs" says: the node of a KubeadmConfig in the tree, to which the
  bootstrap object of a Machine leads, says whether its bootstrap data were
  made, why not, and what its kubeadm configuration sets (SPEC-0014, P10, P11);
  the kind gets no page, and the words "until SPEC-0014" above go. The message
  of `BootstrapConfigReady` that repeats the error of a file is cut by the
  model, in the list, in the details and in the search (P12). For "Safety",
  check 2 gains the names of SPEC-0014, "Safety", 2, and one module alone,
  `src/common/views/kubeadm-config-summary.ts`, may name them.
- Amended by SPEC-0021, in its first pull request, for "Safety", P1 and P6:
  - the words "It writes nothing" stay true of what this spec specifies. The
    drawer of a Machine has now the icon Delete in its toolbar, which asks for a
    confirmation and sends one DELETE, and the check of "Safety" allows it in
    `src/renderer/writes/cluster-writes.ts` alone (SPEC-0021, P1, P3). The panel
    in the details of the host has no icon;
  - the stage Pre-terminate hooks says, while it is in progress and the hook of
    the kubeadm control plane is the only one left, why that control plane holds
    the deletion, in the drawer, in the panel and in the tree (SPEC-0021, P7);
  - the rule on whether the controller may delete the Node (fact 9) is one
    function, `nodeCauseOf`, for the stages and for the confirmation of a
    deletion, which asks it with the Machine itself counted as deleting.

Amended by SPEC-0022, for "Words": beside the name of the data Secret the note
reads "not read: this extension never reads the Secret of the bootstrap data".
The extension reads one Secret now, that of the kubeconfig of a Cluster, after a
confirmation (SPEC-0022, P3).

Amended by SPEC-0023, as its "Changes to the approved specs" says, for "Scope"
and "The details", 4: in the section Node the name is a button that opens the
Node in the workload cluster, in the page, in the panel and in the tree, with a
line under it when nothing opens. It stays text with the mark Gone, and in the
list. Drawing the section still reads nothing in the workload cluster: the one
GET is sent at the click, by `src/renderer/reads/other-cluster-read.ts`.

Amended by SPEC-0021, in its second pull request, for the marks:

- "The details", 3: the section Place has the row Marks after the row Health
  checks, with a line for each mark that is set and none without a mark, in the
  drawer, in the panel and, at the end of the section Place of the node, in the
  tree. It has no control.
- "Safety", P1: the toolbar of the drawer has the menu "More actions" beside the
  icon Delete. Each of its items asks for a confirmation and sends one PATCH of one
  annotation, through `src/renderer/writes/cluster-writes.ts` alone. The panel has
  no menu.

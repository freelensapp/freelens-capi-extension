# SPEC-0008: Machines, list and details

- **Status:** Draft
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.0-beta.1`, commit `7c5d60c`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), all Verified on `main`. The model of a
  Machine that SPEC-0004 gave the status model as context (SPEC-0004, P1), the
  details of a node of the tree that SPEC-0005 gives a Machine (SPEC-0005, P17),
  and the pass of SPEC-0007, which this view joins.
- **Approval:** Pending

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
facts come from SPEC-0001, R2.38 to R2.55, and from the reconnaissance notes of
the kinds of Machines that they summarize, and the rules of status from
SPEC-0003, which every rule below cites; where a rule needs a fact that neither
holds, it cites the source.

| Source                                   | At                          | Read for                                                                                                                                                                                                                                                   |
| ---------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api`            | `v1.14.4`, `4356c154f4a7`   | The types and the definition of Machine at `v1beta2`; the Machine controller, its phases, its status and its deletion flow; the Node that the controller reads in the workload cluster; the book, "Machine" of the concepts and "Machine deletion process" |
| `kubernetes-sigs/cluster-api`            | `v1.15.0-beta.1`, `7c5d60c` | What the next minor changes in a Machine: `status.deletion.nodeDeletionStartTime` and the reasons of `Updating`                                                                                                                                            |
| `freelensapp/freelens`                   | `v2.1.0`, `c4700f9`         | The list layout, the drawer, the details of the host, the stores and their subscriptions, the navigation, the themes, as SPEC-0004 read them                                                                                                               |
| `freelensapp/freelens-example-extension` | `5468a110`                  | The template, which the kit pins                                                                                                                                                                                                                           |

As in SPEC-0004, a path with no prefix is in `kubernetes-sigs/cluster-api` at
`v1.14.4`, and any other path is prefixed with the name of its source and a
colon; `kit` is the Freelens extension kit at `v0.1.9`, and `crd` is
`core/config/crd/bases/cluster.x-k8s.io_machines.yaml`. The documents of this
repository are cited by their name and a section. A rule that SPEC-0001,
SPEC-0003, SPEC-0004, SPEC-0005 and the kit do not settle is marked "Proposed:"
with its reason and the facts it rests on, and numbered from P1 in the order in
which it was first proposed. A rule of another spec is always cited with its
spec, as "SPEC-0004, P19", so that the series never mix. Every rule proposed
here is listed again under "Notes and deviations".

## Scope

Included:

- The model of Machine at `v1beta2`, with its whole types written from the
  schema of the release (SPEC-0001, A4), listed in `customResources`
  (SPEC-0001, A7), in place of the model that SPEC-0004 gave the status model
  as context (SPEC-0004, P1).
- The page of the Machines and its sidebar entry, the third child of the root
  entry of the extension (DESIGN.md, "Navigation").
- The list, in the grammar of the kit, with the status of SPEC-0003.
- The details: the extension's own, which the list opens (SPEC-0001, A7), the
  same content in the details of the host (SPEC-0004, S5), and the same content
  in the details of a Machine of the tree of its Cluster, which SPEC-0005 gives
  it today (SPEC-0005, P17), so that a Machine reads the same everywhere (P1).
- What the details add to what the tree shows of a Machine today: its Node as
  the Machine knows it, the addresses, the versions, the expiry of the
  certificates of a control plane Machine, the stages of its deletion with
  their start and their limit, the objects it names, its readiness gates and
  its taints.
- The reads of the page, through the subscription of the list layout of the
  host (SPEC-0004, P19), and those of the details of a Machine outside the
  namespaces of the page, through stores of its own (SPEC-0004, P31).
- The states that are not the happy one.
- The documents that this view changes, in the same pull request (kit,
  `docs/process.md`, "The loop"): DESIGN.md ("Navigation", where the objects
  of a Cluster other than the Cluster wait for a page of their kind), AGENTS.md
  ("CRD KubeObject Pattern", the model of Machine), ARCHITECTURE.md ("What it
  reads"), TESTING.md and TRY-IT.md (the walk through this view on the demo),
  the README ("Supported APIs", the row of Machine), and the pass of SPEC-0007
  (its list of views, PENDING_VIEWS).

Excluded, and where it goes:

- MachineSets and MachineDeployments, and the MachineSet that a Machine belongs
  to beyond its name and its link: SPEC-0009.
- MachinePools, and the Machines of a pool beyond what every Machine shows:
  SPEC-0010.
- The control plane that a control plane Machine belongs to, beyond its name
  and its link, and the health of etcd and of the components, which are
  readiness gates here (SPEC-0001, R2.55): SPEC-0011.
- MachineHealthChecks and MachineDrainRules, beyond the conditions that a
  health check writes on a Machine (SPEC-0001, R2.53, R2.54) and the drain that
  the deletion of a Machine reports: SPEC-0013.
- The Node of the workload cluster itself, its Pods and its conditions read
  there: the view reads nothing in the workload cluster (SPEC-0001, A13);
  from a Machine to its Node, once that cluster is in Freelens, is SPEC-0023.
- The events of a Machine: SPEC-0017.
- Every action on a Machine, deleting one, marking one to go first, forcing or
  skipping a remediation: SPEC-0021.
- The Secret that `spec.bootstrap.dataSecretName` names: never read, as no
  Secret is (SPEC-0001, A3; kit, `docs/safety.md`).

## The host and the project, as read

What a Machine carries, as the facts of SPEC-0001 and of the reconnaissance
notes of the kinds of Machines record it:

1. **Six kinds, one of them here.** Machine is in `cluster.x-k8s.io`,
   namespaced, served at `v1beta1`, deprecated, and `v1beta2`, the storage
   version; its short name is `ma`; it has the `status` subresource and no
   `scale` (crd:9-19, 46-47, 725-726, 1478-1481;
   api/core/v1beta2/machine_types.go:798-799). Its printer columns at
   `v1beta2` are Cluster, Node Name, Provider ID, Failure domain, Ready,
   Available, Up-to-date, Internal-IP, External-IP, OS-Image, Paused, Phase,
   Age and Version, four of them at priority 10 (crd:729-791).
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
   labels say the rest: `cluster.x-k8s.io/cluster-name` always,
   `cluster.x-k8s.io/control-plane` and `cluster.x-k8s.io/control-plane-name`
   on a control plane Machine, set by the control plane provider,
   `cluster.x-k8s.io/set-name`, `cluster.x-k8s.io/deployment-name` and
   `cluster.x-k8s.io/pool-name` on the Machines of a MachineSet, a
   MachineDeployment and a MachinePool, each value a hash when the name is
   longer than 63 characters (api/core/v1beta2/machine_types.go:30-52;
   core/reconcilers/machineset/machineset_controller.go:1350-1358;
   core/reconcilers/machinepool/machinepool_controller_phases.go:524-526).
4. **Its Node.** `status.nodeRef` is set once, when a Node of the workload
   cluster has the same `spec.providerID`, and never cleared;
   `status.nodeInfo` is copied from that Node at each reconcile that finds it,
   and keeps its last value after the Node is gone (SPEC-0001, R2.39).
   `status.addresses`, typed `Hostname`, `ExternalIP`, `InternalIP`,
   `ExternalDNS` and `InternalDNS`, and `status.failureDomain` are copied from
   the infrastructure machine once it is provisioned and reports a provider ID
   (SPEC-0001, R2.38; api/core/v1beta2/common_types.go:308-319). The Node and
   what it knows of itself, `kubeletVersion`, `osImage`, `kernelVersion`,
   `containerRuntimeVersion`, `architecture` and the rest of `nodeInfo`, come
   from the workload cluster through the controller: the view reads none of it
   there (SPEC-0001, A13).
5. **What the states leave empty.** With the infrastructure never provisioned,
   `spec.providerID`, `nodeRef`, `nodeInfo`, `addresses`, `failureDomain` and
   `infrastructureProvisioned` stay empty, the phase is `Pending` or
   `Provisioning`, and `NodeReady` and `NodeHealthy` are Unknown
   `InspectionFailed`, "Waiting for <InfraKind> to report spec.providerID";
   provisioned with no Node yet, `nodeRef` and `nodeInfo` stay empty, the
   phase is `Provisioned`, and the two say "Waiting for a Node with
   spec.providerID <id> to exist" (SPEC-0001, R2.42;
   core/reconcilers/machine/machine_controller_status.go:400-412). A Machine
   with only a user `dataSecretName` never reports
   `bootstrapDataSecretCreated` nor the phase `Provisioning` (SPEC-0001, R2.38;
   core/reconcilers/machine/machine_controller_phases.go:153-156).
6. **The phase.** A closed set, `Pending`, `Provisioning`, `Provisioned`,
   `Running`, `Updating`, `Deleting`, `Deleted`, `Failed` and `Unknown`, the
   last three never set by the controller; the rules run in order and the last
   match wins, so a Machine stays `Running` after its Node is deleted, and
   `NodeHealthy` False `NodeDeleted` is the signal (SPEC-0001, R2.43, R2.44).
   `status.lastUpdated` moves at each change of phase (SPEC-0001, R2.40).
7. **The versions.** `spec.version` is the version wanted, which the webhook
   prefixes with `v` (core/webhooks/admission/machine.go:63-66, 118-125);
   `status.nodeInfo.kubeletVersion` is the one the Node reports (SPEC-0001,
   R2.39). `UpToDate` is written by the owner for the Machines of a
   MachineDeployment, of a MachinePool and of a KubeadmControlPlane, and no
   stand-alone Machine has it; it compares templates, not the Machine, and
   says `Updating` while the kubelet version differs from `spec.version`
   (SPEC-0001, R2.52;
   core/reconcilers/machine/machine_controller_status.go:718-741).
8. **The certificates.** `status.certificatesExpiryDate` exists only on
   Machines labelled `cluster.x-k8s.io/control-plane`, parsed from the
   annotation `machine.cluster.x-k8s.io/certificates-expiry` on the Machine
   or on its bootstrap object, and reset to nothing when neither has it
   (SPEC-0001, R2.40). The KubeadmControlPlane writes that annotation from the
   certificate of the API server, and rolls a Machine when its certificates
   expire within `spec.rollout.before.certificatesExpiryDays` days, a field
   whose minimum is 7 (reconnaissance notes of the control plane, C;
   api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:592-597).
9. **The deletion.** Once `deletionTimestamp` is set the controller walks the
   stages in order: the pre-drain hooks, the drain of the Node, the wait for
   the volumes to detach, the pre-terminate hooks, the deletion of the
   infrastructure machine, of the bootstrap object and of the Node, and the
   removal of the finalizer (SPEC-0001, R2.49;
   core/reconcilers/machine/machine_controller.go:471-686). `status.deletion`
   holds `waitForPreDrainHookStartTime`, `nodeDrainStartTime`,
   `waitForNodeVolumeDetachStartTime` and
   `waitForPreTerminateHookStartTime`, each set when its stage starts and
   never cleared; the first three run only when the Node may be deleted, so a
   Machine that never had a Node, or that goes with its Cluster, shows at most
   the last (SPEC-0001, R2.41). The `Deleting` condition names the stage as
   its reason and, for the drain, says what holds it: "Drain not completed yet
   (started at <time>):" and the Pods, those with a deletion timestamp, those
   that failed eviction, those waited for, with the reason of each
   (core/reconcilers/machine/drain/drain.go:469-540); `Ready` repeats the stage
   and, after 15 minutes, says since when, and after 5 minutes of drain what
   the delay is likely due to (SPEC-0001, R2.47;
   core/reconcilers/machine/machine_controller_status.go:829-856). The limits
   are `spec.deletion.nodeDrainTimeoutSeconds` and
   `nodeVolumeDetachTimeoutSeconds`, unset or 0 for no limit, and
   `nodeDeletionTimeoutSeconds`, 10 by default, measured from the
   `deletionTimestamp` at `v1.14.4` and from the new
   `status.deletion.nodeDeletionStartTime` at `v1.15`
   (api/core/v1beta2/machine_types.go:513-531;
   core/webhooks/admission/machine.go:74-78;
   core/reconcilers/machine/machine_controller.go:672, 730-763;
   cluster-api-v1.15.0-beta.1:api/core/v1beta2/machine_types.go:548, 775-780).
   The drain is skipped with the annotation
   `machine.cluster.x-k8s.io/exclude-node-draining`, and the wait for the
   volumes with `machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach`
   (core/reconcilers/machine/machine_controller.go:688-728).
10. **The readiness gates and the taints.** `spec.readinessGates`, each a
    condition type with a polarity, add to the summary `Ready` (SPEC-0001,
    R2.46); a KubeadmControlPlane sets its six on every control plane Machine
    (SPEC-0001, R2.55). `spec.taints`, each `key`, `value`, `effect` and
    `propagation`, `Always` or `OnInitialization`, reach the Node only with the
    gate `MachineTaintPropagation`, off at `v1.14.4` and on by default at
    `v1.15` (api/core/v1beta2/machine_types.go:492-507;
    api/core/v1beta2/common_types.go:436-489;
    core/reconcilers/machine/machine_controller_noderef.go:338-345;
    cluster-api-v1.15.0-beta.1:pkg/features/features.go:118).
11. **What the host shows of a Machine.** The details of the host show the
    metadata, the printer columns of the definition, the conditions painted by
    their status, and the events (SPEC-0001, R7.3 to R7.6); their menu holds
    the actions of the host, which the views of the extension never open for
    an object of Cluster API (SPEC-0001, A7). The tree of a Cluster shows each
    Machine as a node, with its status, its version, its provider ID, the name
    of its Node, and the stage of its deletion, and opens its details in the
    drawer over the tree (SPEC-0005, P17; `src/common/views/node-details.ts`).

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
of a Machine (SPEC-0001, R4.1 to R4.35):

1. **The health in the words of the project**: `Ready` sums a Machine up, with
   the exceptions of SPEC-0003 (SPEC-0003, the rule of Machine; SPEC-0001,
   R2.46). The host shows the status of `Ready`, `Available` and `Up-to-date`
   as columns (fact 1); `clusterctl describe cluster` shows one row per
   Machine with its `Ready` and its reason (SPEC-0001, R4.22).
2. **What the Machine is doing**: its activities and for how long (SPEC-0003,
   "Activity"), among them a deletion, with its stage.
3. **The tone and the freshness of the health**, as every view of M1 shows them
   (SPEC-0003, D2, "Freshness").
4. **The Node, as the Machine knows it**: its name, the addresses by type, the
   failure domain, the provider ID, and what the Node reports of itself; and,
   with no Node yet, why, in the words of `NodeReady` and `NodeHealthy` (fact
   5). The host shows the Node name and, at priority 10, the two addresses and
   the OS image (fact 1); `clusterctl describe cluster` shows no Node.
5. **The versions**: the one wanted and the one the kubelet reports, and
   whether the Machine is up to date, in the words of its owner (fact 7). The
   host shows `spec.version` alone (fact 1).
6. **The certificates of a control plane Machine**: when they expire, how long
   is left, and the threshold at which its control plane rolls it (fact 8).
   Neither the host nor `clusterctl describe cluster` shows it.
7. **The deletion, stage by stage**: which stages ran, when each started, how
   long it has lasted against its limit, which were skipped and why, and what
   holds the drain (fact 9). The host paints `Deleting` as an error (SPEC-0001,
   R7.6); `clusterctl describe cluster` shows the reason of `Ready` (SPEC-0001,
   R4.26).
8. **The references as links**: the Cluster and the owner to the views of the
   extension, the bootstrap object and the infrastructure machine to the
   details of the host at the version of their contract (SPEC-0001, A2, A6;
   SPEC-0004, P18).
9. **The readiness gates and the taints**, as the project sets them (fact 10).
10. **The conditions with their weight** (SPEC-0003, H3), and **every refusal
    said as one** (kit, `docs/design.md`, "States that are not the happy one").

A sketch of the details, with the names of a fixture and with the messages
left out:

```text
Machine: freelens-capi-md-md-0-abcde-fghij                        [copy] [x]
  (the metadata of the host)
Status
  Health          [Healthy] on Ready
  Activities      [Deleting 4m12s: draining the Node]
  Ready           True  Ready  since 10:04, 3h
  Phase           Running
Place
  Cluster         freelens-capi-md                              (the Clusters)
  Owner           MachineSet freelens-capi-md-md-0-abcde           (the tree)
  Role            Worker
Node
  Name            freelens-capi-md-md-0-abcde-fghij
  Addresses       InternalIP 172.18.0.5, Hostname freelens-capi-md-...
  Failure domain  fd1
  Provider ID     docker:////freelens-capi-md-md-0-abcde-fghij
  Reports         kubelet v1.37.0, Ubuntu 22.04.5 LTS, 6.8.0-45-generic,
                  containerd://1.7.27, amd64
Versions
  Wanted          v1.37.0
  Reported        v1.37.0, up to date
Deletion                                          (only while it deletes)
  Pre-drain hooks  none
  Drain            started 10:14:02, 4m12s of no limit, in progress:
                   (the lines of the condition, nested)
  Volumes          not yet
  Pre-terminate    not yet
  Node             not yet, 10s after the deletion starts
Bootstrap         KubeadmConfig freelens-capi-md-md-0-abcde-fghij   (the host)
                  data Secret freelens-capi-md-md-0-abcde-fghij
Infrastructure    DevMachine freelens-capi-md-md-0-abcde-fghij      (the host)
Readiness gates   none
Taints            none
Conditions        [Ok] Ready ... [Activity] Deleting ... [At rest] Paused ...
```

### What the view reads

| Kind                                       | Version                                   | Where                                                                                              | For                                                                                                                                    | Facts                     |
| ------------------------------------------ | ----------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Machine                                    | `v1beta2`                                 | The namespaces of the filter (SPEC-0004, P19); the namespace of a Machine opened outside them (P7) | The rows and the details                                                                                                               | SPEC-0001, R2.38 to R2.55 |
| Cluster                                    | `v1beta2`                                 | The same                                                                                           | The Cluster of a Machine, its link, and whether it or its control plane is deleting, which the stages of a deletion depend on (fact 9) | SPEC-0001, A13            |
| MachineSet, MachineDeployment, MachinePool | `v1beta2`                                 | The same                                                                                           | The owner of a Machine, as the status model reads them (SPEC-0003, "What it takes and returns"), and its link to the tree              | fact 3                    |
| KubeadmControlPlane                        | `v1beta2`                                 | The same                                                                                           | The owner of a control plane Machine, and the threshold of its certificates (P5)                                                       | fact 3, fact 8            |
| A control plane of another provider        | The version that its contract label gives | The same                                                                                           | The owner of a control plane Machine of another provider (SPEC-0028)                                                                   | SPEC-0001, A2             |
| MachineHealthCheck                         | `v1beta2`                                 | The same                                                                                           | The threshold of the tone of a Machine, as the status model reads it (SPEC-0003, D2)                                                   | SPEC-0003, D2             |
| CustomResourceDefinition                   | `apiextensions.k8s.io/v1`                 | One by its name                                                                                    | The contract label of the kind of the bootstrap object and of the infrastructure machine, for their links (SPEC-0004, P3)              | SPEC-0001, R1.16, A2      |

Every kind is read through the stores of the host, watched, as SPEC-0004, P19
says, and through no client of the extension's own (kit, `docs/safety.md`,
"Reading"). The view reads no Secret, nothing in the workload cluster, and no
field of a control plane but what SPEC-0003 reads and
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
`minReadySeconds`, `readinessGates`, `deletion` and `taints`; `MachineStatus`
with `conditions`, `initialization`, `nodeRef`, `nodeInfo`, `lastUpdated`,
`addresses`, `failureDomain`, `phase`, `certificatesExpiryDate`,
`observedGeneration`, `deletion` and `deprecated` (api/core/v1beta2/machine_types.go:415-531,
555-680). The `deprecated` block is typed and never shown but where SPEC-0003
reads its failure fields (SPEC-0003, "The rule of each kind"). The fields of
`nodeInfo` are those of `NodeSystemInfo` of Kubernetes, which the controller
copies as they are (SPEC-0001, R2.39). The status model keeps the plain-data
types that it reads of a Machine (SPEC-0003, "Where it lives"); the model of
this view extends them, as the model of a Cluster extends those of a Cluster
(SPEC-0004, "The model of a Cluster").

**P1.** Proposed: one content for the details of a Machine, wherever they open:
the details of the extension over the list of this page, the panel of the
extension in the details of the host (SPEC-0004, S5, P16), and the details of a
Machine of the tree of its Cluster (SPEC-0005, P17). The pure functions move to
`src/common/views/machine-details.ts`, built on `node-details.ts`, which keeps
the sections that every node of the tree shares, and the component to
`src/renderer/details/machine-details.tsx`, rendered by `object-details.tsx`
for a Machine of the tree and by the drawer of this page. In the tree, the
links of the details go to nodes of the tree, as SPEC-0005, P5 says; over the
list and in the host, to the views of the extension, as P6 says. A Machine
that reads differently in the tree and on its page would make the operator
doubt one of the two; one content, tested once, cannot.

### The page and its sidebar entry

The page, `machines`, is the third child of the root entry of the extension,
"Machines", with the order 30, after "Management Cluster" and "Workload
Clusters" (DESIGN.md, "Navigation"); the root keeps its target. Its id of the
list is `clusterApiMachinesTable` (SPEC-0004, P5), its parameter `details`,
`<namespace>/<name>` of the Machine whose details are open (SPEC-0004, P6). The
page shows on every cluster, and says why a cluster has nothing to show, as the
page of the Clusters does (SPEC-0004, P4).

**P2.** Proposed: the page takes a second parameter, `cluster`,
`<namespace>/<name>` of a Cluster, and shows the Machines of that Cluster
alone, as a filter chip in the header of the list that a click removes, which
also removes the parameter; the filter adds an entry to the history of the
frame, as the filter of the overview does (SPEC-0006, P2). The details of a
Cluster open the page with it from a row of their workers and of their control
plane, "n Machines", beside the links to the tree that they keep (SPEC-0005,
P5); the tree does not, since it already shows the Machines of its Cluster. A
fleet has Machines by the hundred, and the Machines of one Cluster are the
second most common question after the Machines in trouble; the search of the
layout matches the Cluster column too (P3), so the chip is the shape of the
address, not the only way. A view that opens the page passes no parameter with
an empty value (SPEC-0006, P2).

### The list

The columns, left to right, with what each shows and what it sorts by:

| Column    | Shows                                                                                                                                                                                                                        | Sorts by                                                                 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Name      | The name, a button that opens the details (SPEC-0004, P13)                                                                                                                                                                   | The name                                                                 |
| Namespace | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                                                             | The namespace                                                            |
| Cluster   | `spec.clusterName`, a link to the details of the Cluster on the page of the Clusters (SPEC-0004, P6), or text with why when the view did not read it                                                                         | The name of the Cluster                                                  |
| Role      | "Control plane" when the label `cluster.x-k8s.io/control-plane` is present, else "Worker" (fact 3)                                                                                                                           | Control plane first                                                      |
| Health    | The health of SPEC-0003, in its tone, as the Clusters show it (SPEC-0004, "The list")                                                                                                                                        | The order of the healths (SPEC-0004, P8)                                 |
| Activity  | The activities of SPEC-0003 with their duration, as the Clusters show them                                                                                                                                                   | The longest activity first (SPEC-0004, P8)                               |
| Node      | `status.nodeRef.name`, or a dash and, in its tooltip, why there is no Node yet, from `NodeReady` (fact 5); after the Node is deleted, the name with the mark Gone, from `NodeHealthy` False `NodeDeleted` (SPEC-0001, R2.44) | The name of the Node                                                     |
| Version   | `spec.version`; when `status.nodeInfo.kubeletVersion` differs, both, "wanted v1.37.0, runs v1.36.4" (P4)                                                                                                                     | The version wanted, as versions sort (SPEC-0003, the parser of versions) |
| Phase     | `status.phase` as written, with the words of SPEC-0004 for a value outside the closed set (SPEC-0001, R2.43)                                                                                                                 | The order of the phases of fact 6                                        |
| Age       | The age of the host                                                                                                                                                                                                          | The creation time                                                        |

The grammar is that of the kit and of the Clusters: no selection, no menu, no
remove button, an empty cell of the menu, the name a button with its focus
(DESIGN.md, "Navigation"). The default sort is the Cluster, then the Role, then
the name, so that the Machines of one Cluster read together, its control plane
first (P3). The empty cell of a value is a dash, and a cell that cannot be read
says so in the words of the model (SPEC-0004, "The list").

**P3.** Proposed: the search of the layout matches the name, the namespace, the
Cluster, the Node, the provider ID, the version wanted and the version reported,
and the phase, beside the fields that `getSearchFields()` of the host gives
(SPEC-0004, P14); and the default sort is the Cluster, the Role, then the name.
An operator who knows a Node or an address of a VM from an alert finds its
Machine by typing it; the provider ID is the key that the cloud consoles show
(ROADMAP.md, "Out of scope", the provider ID of a Machine).

**P4.** Proposed: the Version column shows the version wanted, `spec.version`,
and, only when the kubelet reports another, both, "wanted <a>, runs <b>", with
the mark of `UpToDate` when the Machine has it: Updating while the owner says
so, Not up to date with the first line of its message in the tooltip, and
nothing when it is up to date or has none (fact 7). The two differ during an
upgrade and after a failed one, which is what the column is for; showing both
always would double a column that reads alike nine times out of ten.

### The details

The details open in the `Drawer` of the host over the list, with the title,
the copy of the name, the width, the closing and the focus of the details of a
Cluster (DESIGN.md, "Navigation"; SPEC-0004, P15). Their content, in order,
each section left out when it has nothing to show (SPEC-0005, P17):

1. **The metadata of the host**, with the namespace badge and the owners: the
   owner that the view read as a link to its node in the tree of its Cluster
   (SPEC-0005, P5), until SPEC-0009, SPEC-0010 and SPEC-0011 give its kind a
   page, and the others as text (SPEC-0004, P32; SPEC-0005, P17).
2. **Status**, as the details of a Cluster and of a node of the tree show it:
   the health, what it rests on and the source of its tone; the activities;
   the marks of freshness; `Ready` with its message nested; the issues; the
   notes of the model; the phase; the deprecated failure fields (SPEC-0004,
   "The details"; SPEC-0005, P17).
3. **Place**: the Cluster, a link to its details; the owner, its kind and its
   name, a link to its node in the tree; the role, Control plane or Worker,
   and for a control plane Machine the name of its control plane from the
   label `cluster.x-k8s.io/control-plane-name` when the owner could not be
   read (fact 3).
4. **Node**: the name of `nodeRef`; the addresses, one per line, each with its
   type as written (fact 4); the failure domain and the provider ID; what the
   Node reports of itself, from `nodeInfo`: the kubelet version, the OS image,
   the kernel, the container runtime, the architecture, in one line each, and
   the rest of `nodeInfo` behind a row "More" that unfolds, since the machine
   ID, the system UUID and the boot ID identify a host and rarely help; and,
   when the Node is gone, the mark Gone with the message of `NodeHealthy`
   (SPEC-0001, R2.44). With no Node yet, the section shows the reason and the
   message of `NodeReady`, "Waiting for a Node with spec.providerID ... to
   exist", in place of the name (fact 5): the state is the content, as the
   kit asks of a state that is not the happy one.
5. **Versions**: Wanted, `spec.version`; Reported, `nodeInfo.kubeletVersion`,
   with the mark of `UpToDate` of P4 and its message nested; a dash where the
   Node reports nothing yet.
6. **Certificates**, on a control plane Machine only: the instant of
   `status.certificatesExpiryDate` in the time of the host and the time left,
   "in 11 months", "in 6 days", "expired 2d ago", with the tone of P5, and
   the threshold of its control plane, "rolled 7 days before"; a dash when the
   Machine is a control plane one and the date is not set, with why in the
   tooltip: the annotation is written by the control plane provider, and a
   provider that writes none leaves it empty (fact 8).
7. **Deletion**, while `deletionTimestamp` is set: the stages of fact 9 in
   order, each with its state (P6).
8. **Bootstrap** and **Infrastructure**: the object of each reference, a link
   to the details of the host at the version of its contract (SPEC-0001, A6;
   SPEC-0004, P18), and the name of the data Secret as text, with the words of
   the kit that the view does not read it; the two flags of `initialization`
   as the marks Provisioned and Data Secret created (SPEC-0001, R2.38).
9. **Readiness gates**: each type with its polarity, and the state of the
   condition of that type on the Machine, in the weight of SPEC-0003; the
   six of a KubeadmControlPlane are named as its (SPEC-0001, R2.55).
10. **Taints**: each key, value, effect and propagation as written, and, at
    `v1.14.4`, the words that they reach the Node only with the gate
    `MachineTaintPropagation` (fact 10).
11. **Conditions**, each with its weight, as every view shows them (SPEC-0004,
    "The details").

In the host, the same content is the panel of the extension at priority 250,
without the metadata that the host shows above it (SPEC-0004, P16). In the
tree, the sections Place and the owner are those of the node (SPEC-0005, P17),
and the rest is this content (P1).

**P5.** Proposed: the time left of the certificates of a control plane Machine
is marked in the tone of a warning when it is within the
`spec.rollout.before.certificatesExpiryDays` of its KubeadmControlPlane, which
is when the control plane rolls the Machine, and in the tone of an error when
the date has passed; with no such field set, or with a control plane of
another provider, within 30 days, the default that `kubeadm certs
check-expiration` warns at, named as the default in the tooltip; the mark is
no issue of the health, which the status model does not derive from dates
(SPEC-0003, "Health"). An operator wants to see an expiry coming before the
control plane acts, and the project gives the threshold where it has one; a
threshold of the view alone would contradict it.

**P6.** Proposed: the deletion is shown as its stages in order, pre-drain
hooks, drain, volumes, pre-terminate hooks, infrastructure, bootstrap, Node,
each in one of four states: done, when a later stage started or the `Deleting`
reason has passed it; in progress, the stage of the `Deleting` reason, with
when it started, from its start time, for how long, against its limit from
`spec.deletion`, "4m12s of 10m" or "4m12s of no limit", and the message of
the condition nested, the drain with its Pods line by line; not yet, with its
limit; and skipped, with why, when the Machine never had a Node or its Cluster
or its control plane is deleting, which leaves the first three stages out
(SPEC-0001, R2.41), or when the annotation of fact 9 excludes it. A stage that
has lasted longer than its limit is marked in the tone of a warning, the
project's own limit being the measure; the view adds no limit where the
project sets none. The deletion of the Node, at `v1.14.4`, is measured from
the `deletionTimestamp`, and at `v1.15` from a start time of its own (fact
9): the view reads the start time when the status has it and the
`deletionTimestamp` otherwise, so that both releases read right.

### The reads

The page reads through the subscription of the list layout of the host, the
kinds of "What the view reads" as its dependent stores, in the namespaces of
the filter (SPEC-0004, P19); the owners, the Clusters and the health checks
are those that the status model reads of a Cluster already (SPEC-0003), so a
cluster frame that shows the Clusters and the Machines loads each kind once.

**P7.** Proposed: the details of a Machine opened outside the namespaces of the
filter, from the details of the host (SPEC-0004, P16), read the Machine, its
Cluster, its owner and the health checks of its namespace through stores of
their own, as a view of one Cluster does (SPEC-0004, P31), and read nothing
else; the page of the Machines reads its rows through the layout alone. The
same rule, for the same reason: the host hands the panel an object that it
follows only while a subscription of the host covers its namespace.

The definition of the kind of a bootstrap object and of an infrastructure
machine is read as SPEC-0004, P3 reads it, for the version of their links.

### The states that are not the happy one

- **Loading**: the layout of the host shows its spinner; the details show
  "Loading" in the words of the kit until the stores of P7 answer.
- **Empty**: "No Machines in the selected namespaces", and with the filter of
  P2, "No Machines of <cluster> in <namespace>", each with the words of the
  kit; a cluster that does not serve the kind says so, as the page of the
  Clusters does (SPEC-0004, P4).
- **Restricted**: a refusal of the list is said once, with the permission it
  takes, `get`, `list` and `watch` on `machines` of `cluster.x-k8s.io` in
  those namespaces or over the whole cluster (kit, `docs/design.md`, "States
  that are not the happy one"); a refusal of a kind that the details read is
  said in the section that needs it, "The owner could not be read: ..." with
  the message of the answer (SPEC-0005, P12), and the rows keep what they
  can show: the Cluster column from `spec.clusterName`, the Role from the
  label, the health Unknown with the note of the model.
- **Failed**: the error of the client of the host, as SPEC-0004 shows it, with
  the reload after a 410 (SPEC-0004, P26).
- **A Machine that is not there any more** while its details are open: the
  details say so and keep what they showed, as the details of a Cluster do
  (SPEC-0004, "The states that are not the happy one").

### The theme

The marks of health, activity, tone and freshness are those of DESIGN.md
("Tones and their tokens"), in a dark and in a light theme; the time left of
the certificates and the stages of the deletion use the same tokens, a warning
and an error, never a color of their own. The grey marks that the review of
M1 questions in the light theme are decided there, for every view at once
(`notes/capi-recon/m1-review-points.md`, point 4).

### Keyboard and focus

As the page of the Clusters: the name a button, the details reachable and
closable from the keyboard, the focus given back to the name that opened them
(SPEC-0004, P13, P15); the chip of P2 a button that the keyboard removes; the
row "More" of the Node section a disclosure button with its state.

### Safety

The view reads: the kinds of "What the view reads", through the stores of the
host, and one definition by its name. It never reads a Secret, nothing in the
workload cluster, and no `v1beta1`. It writes nothing: no action, no
annotation, no patch, and it registers no menu item (SPEC-0001, A7). The tests
prove it as those of SPEC-0004 do: the session on the definitions records every
request of the frame while it walks the view, and asserts that none is a write
and none names a Secret or `v1beta1` (SPEC-0004, "Tests", "Safety"); the
restricted identity of SPEC-0004, P23 holds no permission on Secrets, so a read
of one would fail the session.

## Tests

### Unit

- `src/common/views/machine-details.test.ts`: the Node section from each state
  of fact 5, never provisioned, provisioned without a Node, with a Node, with
  the Node gone; the addresses by type and their order; the rest of `nodeInfo`
  behind "More"; the versions of P4 in their four cases, equal, differing,
  Updating, Not up to date, and with no Node; the certificates of P5 with the
  threshold of its control plane, with none, with another provider, expired,
  and not set on a control plane Machine; the stages of P6 from the fixtures of
  the deletion and from made-up statuses: each state of each stage, the limits
  from `spec.deletion`, the two measures of the Node stage, the skipped stages
  and their reasons, the annotations that exclude a stage; the readiness
  gates with their polarity against the conditions; the taints; the Place
  from the owner references and the labels, with an owner not read.
- `src/common/views/machine-cells.test.ts`: each column of the list from the
  fixtures of every state, the sort orders of the Health, the Activity, the
  Role, the Version and the Phase, and the search words of P3.
- `src/renderer/api/machine/machine-v1beta2.test.ts`: the model against the
  schema of the release, every field of the fixtures read back as typed.
- `src/renderer/pages/machines-page-v1beta2.test.tsx`: the page renders the
  rows of the fixtures in the layout of the host, opens the details from the
  name, filters by the parameter of P2 and removes the chip, says the empty
  states and the refusal, and gives the focus back (SPEC-0004, P13, P15).
- `src/renderer/details/machine-details.test.tsx`: the sections from the
  fixtures, each left out when empty, each inside its error boundary; the
  links of the tree against those of the page (P1).

### In Freelens, on the definitions and the fixtures

The session of the fixtures walks the page on the cluster of the definitions
(TESTING.md, "The fixtures"): the rows of every fixture set that holds
Machines, with their Health, Activity, Node, Version and Phase as the model
says; the details of a Machine of `healthy`, of `machine-without-node`, of
`provisioning`, of `deleting` with its stages, of `upgrading` with its two
versions, of a control plane Machine with its certificates; the filter of P2
from the details of a Cluster and back; the panel in the details of the host;
the same Machine from the tree, with the same content (P1); the restricted
identity, with the refusal of the list said once and the sections that say
what they could not read; the requests of the frame, none a write, none a
Secret, none `v1beta1`. The fixtures gain, in the set `deleting`, a worker
Machine in each stage that the set does not hold, with the start times and the
limits, and in the set `healthy`, a control plane Machine with the annotation
of the certificates, written as the KubeadmControlPlane writes it (fact 8).

### With the real project

On the demo cluster of SPEC-0002, with Freelens dev at `v2.1.0` (SPEC-0004,
P33): the Machines of the two workload clusters with their Nodes, addresses
and versions as `kubectl get machines -o wide` shows them; the deletion of a
worker Machine of the MachineDeployment, watched stage by stage until the
replacement is Running, with the drain of its Pods; the certificates of a
control plane Machine against `kubeadm certs check-expiration` in the
workload cluster, read by the session outside Freelens for the comparison
alone.

### Manual verification

At the review of M2, in the app, on the demo cluster: the three tasks of the
design, each from the sidebar, the details and the filter of P2; the Node
section of a Machine before and after its Node is deleted with `kubectl` in
the workload cluster; the deletion of a Machine with a Pod that a
PodDisruptionBudget holds, and what the Deletion section says of it. Later,
the recorded result: date, role, outcome.

## Pull requests

Three, as the views of M1 came (ROADMAP.md, M1):

1. The model of Machine, the page, its sidebar entry, the list with its
   columns, sorts and search (P3, P4), the reads of the page, the states that
   are not the happy one, with the row of the README, AGENTS.md and
   ARCHITECTURE.md.
2. The details, one content in the three places (P1), with the Node, the
   versions, the certificates (P5), the deletion (P6), the references, the
   gates and the taints, the stores of P7, the filter of P2 with the rows of
   the details of a Cluster that open it, and DESIGN.md.
3. The sessions in Freelens, the fixtures that they add, the walk on the real
   project, the pass of SPEC-0007 with the new views, TESTING.md and TRY-IT.md,
   and the roadmap row Done.

## Changes to the approved specs

- SPEC-0004, P1: the model of Machine of `context-models.ts` is replaced by
  the model of this view; the status model reads the same fields through it.
- SPEC-0005, P5 and P17: the details of a Machine of the tree are the content
  of P1; the links from them keep the rules of the tree. DESIGN.md,
  "Navigation", "An address for the details": the Machines have the page of
  their kind, and the references to a Machine from the details of a Cluster
  and from a message open it at its details, as SPEC-0004, P6 says of any
  kind with a page; the tree keeps its nodes.
- SPEC-0007: the pass gains the page of the Machines, its details, the filter
  of P2 and the panel in the host, in a dark and in a light theme, and the
  restricted session walks them.

## Notes and deviations

Filled during implementation. The rules proposed here:

- **P1**: one content for the details of a Machine in the page, the host and
  the tree.
- **P2**: the parameter `cluster` and its chip.
- **P3**: the search words and the default sort.
- **P4**: the Version column with both versions when they differ.
- **P5**: the tone of the time left of the certificates, from the threshold of
  the control plane.
- **P6**: the deletion as stages, with their states, their limits and the two
  measures of the Node stage.
- **P7**: the stores of the details of a Machine outside the namespaces of the
  filter.

Departures from the kit: none. From AGENTS.md: the `KubeApi` and
`KubeObjectStore` subclasses of the model are not instantiated, as SPEC-0004,
P31 and P34 already say of every model of the extension.

# SPEC-0010: MachinePools, list and details

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.0-beta.1`, commit `7c5d60c`, and `v1.15.1`, commit
  `b56eefa`, for the amendment of 2026-12-26
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  all Verified on `main`, and [SPEC-0008](SPEC-0008-machines.md), Approved,
  whose rules for a view of M2 this spec applies: the grammar of its list, its
  search and its default sort (SPEC-0008, P3), the filter by Cluster with its
  chip (SPEC-0008, P2), the shared sections of the details (SPEC-0008, P1), the
  stores of a view outside the namespaces of the filter (SPEC-0008, P7), the
  objects of the providers as dependent stores (SPEC-0008, P8) and the order of
  the children of the root entry (SPEC-0008, P10); its second pull request is on
  `main`, and SPEC-0008 is cited as it stands there, with its "Notes and
  deviations". [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md),
  the view of the MachineDeployments and of the MachineSets. SPEC-0009 and
  SPEC-0010 are approved together and land on `main` in one pull request,
  since each cites the other and neither holds alone. This spec applies to a
  pool the rules of SPEC-0009 for a view of a kind with replicas: the
  parameter `owner` of the page of the Machines with the words of
  `data-capi-opens` (SPEC-0009, P10; P3), the words of who sets the replicas
  and of the bounds of an autoscaler (SPEC-0009, P8; P7), the doors of the
  details of a Cluster (SPEC-0009, P5), the rows of Place that are the
  object's own (SPEC-0009, P7; P1) and where a reference to a kind with a page
  goes (SPEC-0009, P11; P14); SPEC-0009 takes the module of P2, with the
  format of the rows of the template, and the order of the versions reported
  (P5) for its own details and lists (SPEC-0009, P3, P7). The
  model of a MachinePool that SPEC-0004 gave the status model as context
  (SPEC-0004, P1),
  the node of a MachinePool in the tree and its details (SPEC-0005, P7, P17),
  the read of the providers that every view holds (SPEC-0006, P20), and the pass
  of SPEC-0007, which this view joins.
- **Approval:** Approved on 2026-12-08 under the maintainer's delegation for
  the work inside M2, together with SPEC-0009, after four independent reviews
  applied in full and a pass over the two specs side by side; the spec as
  drafted at that date, P1 to P17 included; the exception of P6 to what the
  extension reads of the objects of a provider as the maintainer decided on
  2026-12-08, and P11 by the decision of the maintainer of the same day on
  where a KubeadmConfig opens; it is reviewed with the rest of M2 at its
  review

## Goal

An operator sees every MachinePool of the namespaces they chose, live, with
the Cluster it belongs to, how many replicas it has of those asked, how many
Nodes its instances became, the version asked and the versions reported, and
its health and its activity as the status model reads them, which say Unknown
where the project does not tell. One click opens the details of a MachinePool,
which explain it part by part: who sets its replicas, each counter and what it
counts, its Nodes, the Machines of the pool when its provider keeps them and
why there are none when it does not, the template with its bootstrap config
and its infrastructure pool, and its conditions with their weight. The view
only reads.

## Upstream reference

The sources were read at the tag and commit of each. They are a reference for
behavior and for the domain: no code, text or style is copied from them. The
facts come from SPEC-0001, R1.26, R2.66 to R2.69 and the rules it cites, and
the rules of status from SPEC-0003, which every rule below cites; where a rule
needs a fact that neither holds, it cites the source.

| Source                        | At                          | Read for                                                                                                                                                                                                                                                                                                                                |
| ----------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api` | `v1.14.4`, `4356c154f4a7`   | The types and the definition of MachinePool at `v1beta2`; its controller, its phases, its counters, its node references, the Machines of a pool and its deletion; its webhook; its feature gate; the infrastructure pool of the development provider; the book, the page of the MachinePools and the contract of an infrastructure pool |
| `kubernetes-sigs/cluster-api` | `v1.15.0-beta.1`, `7c5d60c` | What the next minor changes in a MachinePool: the condition `MachinesUpToDate`, and `status.initialization.infrastructureProvisioned`, which no longer goes back                                                                                                                                                                        |
| `kubernetes-sigs/cluster-api` | `v1.15.1`, `b56eefa`        | The condition `MachinesUpToDate` and the taints of a MachinePool, in the release, for the amendment of 2026-12-26                                                                                                                                                                                                                       |
| `freelensapp/freelens`        | `v2.1.0`, `c4700f9`         | The list layout, the drawer, the details of the host, the stores and their subscriptions, the navigation, the themes, as SPEC-0004 read them                                                                                                                                                                                            |

As in SPEC-0008, a path with no prefix is in `kubernetes-sigs/cluster-api` at
`v1.14.4`, and any other path is prefixed with the name of its source and a
colon; `kit` is the Freelens extension kit at `v0.1.9`, `types` is
`api/core/v1beta2/machinepool_types.go`, and `crd` is
`core/config/crd/bases/cluster.x-k8s.io_machinepools.yaml`. A path that starts
with `src/` or `integration/` is in this repository. The documents of this
repository are cited by their name and a section. A statement that SPEC-0001
marks as an inference keeps that mark here, and one that this spec infers is
marked "Inference:". A rule that the approved specs and the kit do not settle
is marked "Proposed:" with its reason and the facts it rests on, and numbered
from P1 in the order in which it was first proposed. A rule of another spec is
always cited with its spec, as "SPEC-0008, P2", so that the series never mix.
Every rule proposed here is listed again under "Notes and deviations", and
every rule of an approved spec that it changes under "Changes to the approved
specs".

## Scope

Included:

- The model of MachinePool at `v1beta2`, with its whole types written from the
  schema of the release (SPEC-0001, A4), listed in `customResources`
  (SPEC-0001, A7), in place of the model that SPEC-0004 gave the status model
  as context (SPEC-0004, P1).
- The page of the MachinePools and its sidebar entry, a child of the root
  entry of the extension (P10).
- The list, in the grammar of the kit, of SPEC-0004 and of SPEC-0008, with the
  status of SPEC-0003, and its filter by Cluster (SPEC-0008, P2).
- The details: the extension's own, which the list opens (SPEC-0001, A7), the
  same content in the details of the host (SPEC-0004, S5, P16), and the
  sections of a MachinePool shared with the details of its node in the tree of
  its Cluster (SPEC-0005, P17), so that a pool reads the same everywhere (P1).
- What the details add to what the tree shows of a MachinePool today: who sets
  its replicas, what each counter counts, its Nodes, its provider IDs, whether
  its provider keeps Machines for it, the way to those Machines on the page of
  the Machines (P3), the versions reported, the template whole, and the
  deprecated readiness that stands as evidence where the project writes no
  health (SPEC-0003, P10).
- The reads of the page, through the subscription of the list layout of the
  host (SPEC-0004, P19), with the kinds of the providers that its pools name
  (SPEC-0008, P8), and those of the details of a MachinePool outside the
  namespaces of the page, through stores of its own (SPEC-0004, P31;
  SPEC-0008, P7).
- The states that are not the happy one.
- The documents that this view changes, in the same pull request (kit,
  `docs/process.md`, "The loop"): DESIGN.md ("Navigation", the child of the
  root entry and the address of a MachinePool, and "Words", the words of this
  view), ARCHITECTURE.md ("The models", the model of MachinePool),
  ARCHITECTURE.md ("What it reads"), TESTING.md (the fixture set that this
  view adds) and TRY-IT.md (the walk through this view on the demo), the
  README ("Supported APIs", the row of MachinePool, and "Permissions", what
  this page lists: the bootstrap configs of a provider that its pools name
  among it, and no KubeadmConfig, which the tree alone lists (P11; SPEC-0001,
  A12; SPEC-0005, "What the tree reads")), and the pass of SPEC-0007 (its
  catalog, with the entries of this view).

Excluded, and where it goes:

- Scaling a MachinePool, and every other action on it: SPEC-0018, the first
  action of M3, through the topology when it owns the replicas (ROADMAP.md,
  M3; SPEC-0001, A11). The view says who sets the replicas, and changes
  nothing.
- MachineDeployments and MachineSets: SPEC-0009. The pieces that a view of a
  kind with replicas shares with this one are named in P2.
- The Machines of a pool beyond their list and their link: each is a Machine,
  and its details are those of SPEC-0008.
- The control planes: SPEC-0011.
- MachineHealthChecks, and what a health check does of a Machine of a pool,
  beyond the conditions that the details of that Machine show (SPEC-0008):
  SPEC-0013.
- The bootstrap config of a pool beyond its name, its link and whether its
  data Secret was created: SPEC-0014, which never shows the secrets that a
  KubeadmConfig holds (ROADMAP.md, M2; SPEC-0001, R3.36).
- The infrastructure pool of a provider beyond its link, its state and the
  one field of its contract that P6 reads: its own fields, such as the
  instances that a provider may list in its status
  (docs/book/src/developer/providers/contracts/infra-machinepool.md:208-212),
  are in the details of the host, which the link opens (SPEC-0001, A6).
- The Nodes of the workload cluster themselves: the view reads nothing in the
  workload cluster, whose state reaches the management cluster through what
  the controllers write (SPEC-0001, A2, A3). From a Machine of a pool to its
  Node in that cluster, once it is in Freelens, is SPEC-0023, as for any
  Machine (SPEC-0008, "Scope"; ROADMAP.md, M3); the roadmap names no spec for
  the Node of a pool whose provider keeps no Machines, and this view gives it
  none.
- The events of a MachinePool: SPEC-0017.
- A filter of the list by its state with buttons, as the overview has: the
  search on the words of the state columns is the filter by state of this
  list, as it is of the list of the Machines (SPEC-0008, P3; SPEC-0006, P7).
- The door of the card "MachinePools" of the overview. SPEC-0006 says that
  the numbers of the overview will open the lists of the kinds once they
  exist, and that until then they open the Clusters that hold the objects
  that they count (SPEC-0006, "Scope", "Excluded"; SPEC-0006, P4). This spec
  gives the list and does not move the card: it keeps opening the Clusters
  that hold a MachinePool that needs a look, `show` `holds:MachinePool`
  (SPEC-0006, P2, P7). The page of a kind has no filter for what needs a
  look, which the door of a card opens, so moving the cards is one change to
  SPEC-0006, P4 and P7, for every kind at once; no row of the roadmap holds
  it yet, and it was left to the review of M2, since this spec changes nothing
  on the card: answered on 2026-12-28, the cards stay ("Notes and deviations").
- The Secret that `spec.template.spec.bootstrap.dataSecretName` names: never
  read, as no Secret is (SPEC-0001, A3; kit, `docs/safety.md`).

## The host and the project, as read

What a MachinePool carries, as the facts of SPEC-0001 record it, with the
lines of the sources where this spec needs more than SPEC-0001 holds:

1. **The kind.** MachinePool is in `cluster.x-k8s.io`, namespaced, served at
   `v1beta1`, deprecated, and `v1beta2`, the storage version; its short name
   is `mp`; it has the `status` subresource and a `scale` subresource with no
   selector (crd:9-19, 48-49, 710-716, 1451-1457; types:329-332; SPEC-0001,
   R4.41). Its printer columns at `v1beta2` are Cluster, Desired, Current,
   Ready, Available, Up-to-date, Paused, Phase, Age and Version, one of them
   at priority 10, Paused (crd:717-759).
2. **The gate.** The kind is behind the feature gate `MachinePool`, on by
   default and in beta at `v1.14.4` and at `v1.15.0-beta.1`
   (feature/feature.go:32-36, 103;
   cluster-api-v1.15.0-beta.1:pkg/features/features.go:116); the book says
   that it is on by default since `v1.7` and that some implementations are
   still experimental
   (docs/book/src/tasks/experimental-features/machine-pools.md:1-5, 93, 97).
   With the gate off the webhook refuses the creation and the update of a
   MachinePool and its controller does not run, while a deletion is admitted
   and a pool that holds its finalizer stays terminating (SPEC-0001, R1.26;
   core/webhooks/admission/machinepool.go:51-52, 121-130). The definition is
   among the core definitions whatever the gate
   (core/config/crd/kustomization.yaml:11), and no API exposes the gates
   (SPEC-0001, A10). Inference: with the gate off the cluster serves the kind
   and lists no MachinePool, or lists those made before the gate was turned
   off, whose status no controller writes any more.
3. **What it names.** `spec.clusterName`, immutable, names the Cluster of its
   namespace, and the template repeats it (types:69-73;
   core/webhooks/admission/machinepool.go:142-160). The webhook and the
   controller set the label `cluster.x-k8s.io/cluster-name`, and the
   controller makes the Cluster an owner of the pool, not its controller
   (core/webhooks/admission/machinepool.go:83;
   core/reconcilers/machinepool/machinepool_controller.go:239-256).
   `spec.template` is the template of a Machine, its metadata and the whole
   spec of a Machine (types:80-82; api/core/v1beta2/machineset_types.go:259-270),
   of which the pool must set `bootstrap.configRef` or
   `bootstrap.dataSecretName`
   (core/webhooks/admission/machinepool.go:132-140) and sets
   `infrastructureRef`, both references of the contract, `apiGroup`, `kind`
   and `name` with the version from the contract labels of the definition
   (SPEC-0001, A2). Under a managed topology the pool carries
   `topology.cluster.x-k8s.io/owned` and
   `topology.cluster.x-k8s.io/pool-name`, the name of its item of
   `spec.topology.workers.machinePools` (SPEC-0001, R3.9, R3.10;
   api/core/v1beta2/common_types.go:32-33, 67-69).
4. **What the controller reads of the template.** In
   `core/reconcilers/machinepool/` the fields of `spec.template.spec` that are
   read are five: `bootstrap.configRef`, `bootstrap.dataSecretName`, which the
   controller also writes from the bootstrap object, `infrastructureRef`,
   `minReadySeconds`, which counts the deprecated available replicas alone,
   and `deletion.nodeDeletionTimeoutSeconds`, which the webhook defaults to 10
   (core/reconcilers/machinepool/machinepool_controller_phases.go:186-187,
   234, 240, 256;
   core/reconcilers/machinepool/machinepool_controller_noderef.go:123;
   core/reconcilers/machinepool/machinepool_controller.go:300-308, 313-316;
   core/webhooks/admission/machinepool.go:92-95;
   core/webhooks/admission/machine.go:37). The webhook prefixes
   `spec.template.spec.version` with `v`, checks that it is a semantic
   version, and refuses any `taints` in the template
   (core/webhooks/admission/machinepool.go:97-101, 162-176; SPEC-0001, R1.27).
   Neither the controller nor the webhook reads `spec.failureDomains`, the
   failure domains that the pool should be attached to (types:93-99).
   Inference: at `v1.14.4` the version, the failure domains, the readiness
   gates and the two other limits of the deletion, `nodeDrainTimeoutSeconds`
   and `nodeVolumeDetachTimeoutSeconds`, have the effect that the providers of
   the pool give them, and none in the core controller of the pool, and a
   Machine of the pool receives none of them (fact 8). At `v1.15.0-beta.1`
   the controller copies `spec.template.spec.deletion`, the three limits, to
   each Machine of the pool
   (cluster-api-v1.15.0-beta.1:core/reconcilers/machinepool/machinepool_controller_phases.go:604-605),
   and the webhook still refuses the taints
   (cluster-api-v1.15.0-beta.1:core/webhooks/admission/machinepool.go:192-203).
   So the view shows these fields as written and says of none who applies
   it.
5. **Who sets the replicas.** `spec.replicas` is the number asked. The webhook
   keeps a value that is set; unset, it takes it from the two annotations of
   the bounds of an autoscaler,
   `cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size` and
   `cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size`, when both
   are there, and otherwise sets 1
   (core/webhooks/admission/machinepool.go:85-90, 187-257;
   api/core/v1beta2/common_types.go:187-205). The infrastructure provider
   resizes the pool (SPEC-0001, R4.49). The annotation
   `cluster.x-k8s.io/replicas-managed-by`, with any value other than `false`,
   says that something outside Cluster API sets the count, so that
   `spec.replicas` follows what is observed and is not the target
   (api/core/v1beta2/common_types.go:181-185;
   util/annotations/helpers.go:68-71, 133-143). In the core, the phase is the
   one reader of the annotation, and nothing else changes with it
   (core/reconcilers/machinepool/machinepool_controller_phases.go:82, 93;
   util/annotations/helpers.go:68-71). A managed topology writes the
   `replicas` of the item of the pool into the pool when that field is set,
   with or without the annotation, and leaves the replicas alone when it is
   not (SPEC-0001, R4.50 to R4.52, A11;
   exp/topology/desiredstate/desired_state.go:1415-1416).
6. **The counters.** `status.replicas` is copied from `status.replicas` of
   the infrastructure pool once that pool is provisioned
   (core/reconcilers/machinepool/machinepool_controller_phases.go:323-329;
   docs/book/src/developer/providers/contracts/infra-machinepool.md:399-414).
   What the three other counters count follows one field of the
   infrastructure pool, `status.infrastructureMachineKind` (fact 8), and not
   the number of Machines
   (core/reconcilers/machinepool/machinepool_controller_status.go:39-44;
   core/reconcilers/machinepool/machinepool_controller_scope.go:51-62). When
   the field is not set, or is empty, `readyReplicas` and `availableReplicas`
   copy `status.replicas`, whatever the readiness of the Nodes, and
   `upToDateReplicas` copies `spec.replicas`; when it names a kind, the three
   count the Machines of the pool whose `Ready`, `Available` and `UpToDate`
   are `True`, so that they are 0, 0 and 0 while the provider has made no
   Machine yet, whatever `status.replicas` says (SPEC-0001, R2.67;
   core/reconcilers/machinepool/machinepool_controller_status.go:51-79).
   `status.versions` holds each version with its count, by the same field:
   without it, the kubelet versions of the Nodes of `status.nodeRefs`; with
   it, the version of each Machine of the pool, the kubelet version that its
   status reports and, without one, the version of its spec, and nothing
   while the pool has no Machine
   (core/reconcilers/machinepool/machinepool_controller_status.go:57, 78,
   81-107; internal/util/version/version.go:65-68, 91-98;
   api/core/v1beta2/common_types.go:271-282). A version reported may carry
   build metadata, which the project expects there
   (internal/util/version/version.go:63-64). The counters and the versions
   are not written while the infrastructure pool is not loaded, which is
   always the case during a deletion (SPEC-0001, R2.66;
   core/reconcilers/machinepool/machinepool_controller_status.go:35-38).
7. **The Nodes.** `spec.providerIDList` is copied from the infrastructure
   pool, up to 10,000 entries
   (core/reconcilers/machinepool/machinepool_controller_phases.go:317-320,
   336-337; types:84-91;
   docs/book/src/developer/providers/contracts/infra-machinepool.md:292-294).
   `status.nodeRefs`, up to 10,000, lists a reference for each provider ID of
   that list that a Node of the workload cluster carries, in the order of the
   list, each with `apiVersion` `v1`, `kind` `Node`, `name` and `uid`
   (types:119-123;
   core/reconcilers/machinepool/machinepool_controller_noderef.go:200-231;
   SPEC-0001, R1.18, R3.38). With the references, and whether the provider
   keeps Machines or not, the controller writes the three deprecated counters
   of `status.deprecated.v1beta1` from the Nodes that they name:
   `readyReplicas`, the Nodes that are ready, `availableReplicas`, those ready
   for at least `minReadySeconds`, and `unavailableReplicas`,
   `status.replicas` less the available; each is an integer that the
   serialization leaves out at 0
   (core/reconcilers/machinepool/machinepool_controller_noderef.go:123,
   140-142, 200-231; types:217-240). Neither the references nor those
   counters are rewritten while the pool is deleting, while the pool lists no
   provider ID and is not asked 0 replicas, while no Node matches any listed
   provider ID, nor while the number of references, the deprecated count of
   ready replicas and `status.replicas` are equal and those Nodes exist with
   the same name and UID, ready or not (SPEC-0001, R2.66, R2.69;
   core/reconcilers/machinepool/machinepool_controller_noderef.go:60-107,
   124-129). The controller deletes the Node of a reference whose provider ID
   left the list
   (core/reconcilers/machinepool/machinepool_controller_noderef.go:114,
   165-198). All of it comes from the workload cluster through the
   controller: the view reads none of it there (SPEC-0001, A2, A3).
8. **The Machines of a pool.** A pool has Machines only when its
   infrastructure pool sets `status.infrastructureMachineKind`, the kind of
   the infrastructure machines that the provider keeps for the instances of
   the pool, which a provider may or may not do
   (core/reconcilers/machinepool/machinepool_controller_phases.go:359-371;
   core/reconcilers/machinepool/machinepool_controller_scope.go:51-62;
   docs/book/src/developer/providers/contracts/infra-machinepool.md:247-253;
   SPEC-0001, R2.67, R4.49). The controller then keeps one Machine for each
   infrastructure machine of that kind that carries the labels
   `cluster.x-k8s.io/pool-name` and `cluster.x-k8s.io/cluster-name` in the
   namespace: named after its infrastructure machine, with a controller
   reference to the pool, the two labels, the first a hash when the name of
   the pool is longer than 63 characters, the labels and the annotations of
   the template, a bootstrap with an empty `dataSecretName` and no
   `configRef`, the infrastructure machine as its `infrastructureRef`, and,
   as its `spec.version`, the kubelet version that its Node reports, empty
   until it has one
   (core/reconcilers/machinepool/machinepool_controller_phases.go:373-388,
   416-471, 475-529; SPEC-0001, R3.4, R3.6, R3.8). The Machines that the
   counters count are those with the two labels that no other object controls
   (core/reconcilers/machinepool/machinepool_controller.go:418-446, 517-523).
   The controller writes `UpToDate` `True` on each of them that is not
   deleting, which compares nothing (SPEC-0001, R2.52;
   core/reconcilers/machinepool/machinepool_controller.go:448-484). A Machine
   with the label of a pool is never adopted by its Cluster as a stand-alone
   Machine (core/reconcilers/machine/machine_controller.go:1101-1104).
   Whether a single Machine of a pool can be deleted depends on the provider
   (docs/book/src/tasks/experimental-features/machine-pools.md:117-125). The
   development provider of the project keeps Machines for its pools
   (test/infrastructure/docker/api/v1beta2/devmachinepool_types.go:138-140;
   `integration/fixtures/machine-pools/devmachinepool.yaml`).
9. **The conditions.** At `v1beta2` the controller of `v1.14.4` writes one
   condition, `Paused`: the constants of the others are commented out as not
   implemented, though the description of the field lists ten known types
   (types:31-65, 105-112;
   core/reconcilers/machinepool/machinepool_controller.go:203-205; SPEC-0001,
   R2.69). The deprecated `v1beta1` conditions are `Ready`, a summary of
   `BootstrapReady`, `InfrastructureReady` and `ReplicasReady`
   (core/reconcilers/machinepool/machinepool_controller.go:185-202), and
   `ReplicasReady` does not follow a Node that turns not ready after joining
   (SPEC-0001, R2.69, with its inference). At `v1.15.0-beta.1` the controller
   also writes `MachinesUpToDate`, an aggregate of the `UpToDate` of the
   Machines of the pool, `True` with the reason `NoReplicas` when there is
   none yet, and removes it from a pool whose provider keeps no Machines
   (cluster-api-v1.15.0-beta.1:api/core/v1beta2/machinepool_types.go:62-84;
   cluster-api-v1.15.0-beta.1:core/reconcilers/machinepool/machinepool_controller_status.go:114-172;
   cluster-api-v1.15.0-beta.1:core/reconcilers/machinepool/machinepool_controller.go:210-213;
   SPEC-0001, R1.31).
10. **The flags of the initialization.**
    `status.initialization.bootstrapDataSecretCreated` follows the bootstrap
    object through its contract, and is `true` at once for a pool whose
    bootstrap data the user gave
    (core/reconcilers/machinepool/machinepool_controller_phases.go:181-248).
    `status.initialization.infrastructureProvisioned`, at `v1.14.4`, is copied
    at each reconcile from `status.ready` of the infrastructure pool and can
    go back to `false`, where the description of the field says that it is
    never updated once the provisioning is completed (SPEC-0001, R2.66;
    core/reconcilers/machinepool/machinepool_controller_phases.go:284-289;
    controllers/external/util.go:270-278; types:168-172); at `v1.15.0-beta.1`
    it is read through the contract and never goes back (SPEC-0001, R1.33;
    cluster-api-v1.15.0-beta.1:core/reconcilers/machinepool/machinepool_controller_phases.go:360-375).
11. **The phase.** A closed set, `Pending`, `Provisioning`, `Provisioned`,
    `Running`, `ScalingUp`, `ScalingDown`, `Scaling`, `Deleting`, `Failed`,
    deprecated and never set, and `Unknown`, never written; the type says
    that no software should take it as a reliable state (SPEC-0001, R2.68;
    types:151, 243-301;
    core/reconcilers/machinepool/machinepool_controller_phases.go:53-105).
    `Running`, `ScalingUp` and `ScalingDown` compare `spec.replicas` with the
    deprecated count of ready replicas, so that a Node that is not ready reads
    as a scale, and under the annotation of fact 5 `Scaling` takes the place
    of `ScalingUp` and of `ScalingDown` alone, `Running` staying as it is
    (core/reconcilers/machinepool/machinepool_controller_phases.go:69-99;
    SPEC-0003, P20): the pool of the set `machine-pools`, whose one instance
    exists and whose Node is not ready, is `ScalingUp` with `status.replicas`
    equal to `spec.replicas`
    (`integration/fixtures/machine-pools/machinepool.yaml`).
12. **The deletion.** Once `deletionTimestamp` is set, the controller asks for
    the deletion of the bootstrap config and of the infrastructure pool, waits
    until neither exists, then, unless `nodeDeletionTimeoutSeconds` has passed
    since the `deletionTimestamp`, 0 meaning no limit, asks for the deletion
    of the Nodes of `status.nodeRefs` whose provider ID is not in
    `spec.providerIDList`, and removes its finalizer
    (core/reconcilers/machinepool/machinepool_controller.go:219-226, 258-345;
    core/reconcilers/machinepool/machinepool_controller_noderef.go:165-198).
    It drains nothing, writes no `Deleting` condition and no stage; the phase
    reads `Deleting`
    (core/reconcilers/machinepool/machinepool_controller_phases.go:53-105),
    and the counters, the versions and the node references keep the values
    that they had (facts 6 and 7). The book says that the resources of a
    provider may not drain the Nodes of a pool
    (docs/book/src/tasks/experimental-features/machine-pools.md:77).
13. **The pause.** The controller writes `Paused` from `spec.paused` of the
    Cluster and from the annotation `cluster.x-k8s.io/paused` of the pool, and
    reconciles nothing else while it is `True`, a deletion included: the check
    comes before the branch of the deletion
    (core/reconcilers/machinepool/machinepool_controller.go:167-169, 219-226;
    util/paused/paused.go:45-123; api/core/v1beta2/common_types.go:108-113;
    SPEC-0003, the rule of MachinePool).
14. **What the host and the tool of the project show.** The details of the
    host show the metadata, the printer columns of the definition, the one
    condition, `Paused`, which they paint as an error at rest, `False`, and
    the events (SPEC-0001, R7.3 to R7.6); their menu holds the actions of the
    host, which the views of the extension never open for an object of Cluster
    API (SPEC-0001, A7). `clusterctl describe cluster` puts each MachinePool
    under `Workers`, with its bootstrap config, its infrastructure pool and
    its Machines, hides those two objects when their `Ready` is `True`, and
    shows of the pool its name and its version alone, with no condition and no
    counter (SPEC-0001, R4.11, R4.18, R4.33).
15. **What the extension shows of it today.** The tree of a Cluster shows each
    MachinePool as a node under Workers, with its bootstrap config, its
    infrastructure pool and its Machines under it, and, in the details of the
    node, its status, its counters, its version and its templates (SPEC-0005,
    P7, P17; `src/common/views/cluster-tree.ts`;
    `src/common/views/node-details.ts`). The page of the Clusters counts the
    replicas of the pools among the workers of a Cluster and notes how many
    of its pools are of unknown health, and the details of a Cluster give each
    pool a row (SPEC-0004, P12, P17). The model of the kind,
    `src/renderer/api/context/context-models.ts`, types the fields that the
    status model reads and the template.

## Design

### A list with its details, and why

The task comes first (kit, `docs/design.md`, "Start from the tasks"). An
operator who runs clusters with Cluster API comes to the MachinePools with
these questions:

1. **Notice**, across every Cluster of the namespaces they chose, the pools
   that have fewer replicas than asked, that are scaling, paused or deleting,
   that report another version than the one asked, or whose health the
   project does not tell: among many, at a glance.
2. **Understand** one of them: how many replicas it has of those asked and
   why not all, what each counter counts, which Nodes its instances became,
   whether it has Machines of its own and which, and who sets its replicas,
   the user, the topology of its Cluster or something outside Cluster API.
3. **Find** what carries it: its Cluster, its infrastructure pool and its
   bootstrap config, whether each is ready, and its Machines, and go to them.

A list is the shape of the first, as it is for the Clusters and for the
Machines (SPEC-0004, "A list with its details, and why"; SPEC-0008, "A list
with its details, and why"), and the details are the shape of the second and
the third. The tree of a Cluster already shows its pools (SPEC-0005), one
Cluster at a time: the question of the first task crosses the Clusters. Both
the list and the details are the components of the host (kit,
`docs/design.md`, "Lists", "Details"), so the view is standard.

What the view shows, point by point, with what the host shows of any custom
resource and what `clusterctl describe cluster` shows of a MachinePool
(fact 14):

1. **The health, where there is one to read.** A MachinePool writes no
   condition of health at `v1beta2` (fact 9), so the status model reads its
   Machines when it has them and says Unknown, with why, when it has none and
   is asked to run some (SPEC-0003, P10). The view says that Unknown as it
   is, with the deprecated `Ready` beside it as the evidence that it is. The
   host shows five numbers and a phase; `clusterctl describe cluster` shows
   neither.
2. **What the pool is doing**: Provisioning, Scaling up, Scaling down,
   Replacing, Paused, Deleting, each for how long where the project wrote a
   start (SPEC-0003, "Activity", P17, P20, P34), and Unknown beside them for
   what a pool does not write (SPEC-0003, "The closed sets").
3. **The replicas, and what each number counts**: the available of the
   desired, and in the details each counter with the word of what it counts,
   Machines for a pool whose provider keeps them, also while it has made
   none, and replicas for one whose counters copy the count of its provider
   (fact 6; P4), and, for that one, how many of its Nodes were ready when the
   controller last counted them, from the deprecated counters that the
   controller writes from the Nodes (fact 7; P16).
4. **Who sets the replicas** (fact 5; P7). Neither the host nor `clusterctl
   describe cluster` says it.
5. **The Nodes**, as the pool knows them: how many, and their names (fact 7;
   P8).
6. **The Machines of the pool**, or why there are none (fact 8; P9).
7. **The versions**: the one asked and those reported, with their counts
   (fact 6; P5). The host shows the one asked alone.
8. **The references as links**: the Cluster to the view of the extension, the
   infrastructure pool to the details of the host at the version of its
   contract, the bootstrap config where P11 says (SPEC-0001, A2, A6, A7;
   SPEC-0004, P18; SPEC-0008, P8).
9. **The template**, as written, and **the conditions with their weight**
   (SPEC-0001, H3; SPEC-0003, "The weight of a condition"), and **every
   refusal said as one** (kit, `docs/design.md`, "States that are not the
   happy one").
10. **Why not all the replicas asked**, also where no Machine stands for the
    missing instances: the issues of its infrastructure pool and of its
    bootstrap config, as the status model reads them, the deprecated
    conditions that the pool itself writes of them (P15), and, where its
    provider keeps no Machines, the count of its Nodes that were ready when
    the controller last counted them (P16). The host shows the conditions of
    the infrastructure pool with no weight, in its own details.

A sketch of the details of the pool of the set `machine-pools`, whose provider
keeps Machines, with the names of that fixture and with the messages left out:

```text
MachinePool: freelens-capi-machine-pools-mp-0-th24z               [copy] [x]
  (the metadata of the host)
Status
  Health          [Unhealthy] on 0 of 1 Machines available
  Activities      Provisioning 1m18s, Unknown
  Issues          Machine worker-bpnyd0: Ready False ...
  ReplicasReady   False, WaitingForReplicasReady                    deprecated
  Phase           ScalingUp
Place
  Cluster         freelens-capi-machine-pools                   (the Clusters)
  Topology        mp-0, managed by the topology of its Cluster
Replicas
  Desired         1 Machine, set by the topology of its Cluster
  Current         1 Machine
  Ready           0 Machines
  Available       0 Machines
  Up to date      1 Machine
Nodes             1
                  freelens-capi-machine-pools-worker-bpnyd0           [copy]
Machines          [1 Machine: 1 Unhealthy]          (the Machines, filtered)
                  kept by its provider as DevMachine
Versions
  Wanted          v1.37.0
  Reported        v1.37.0: 1 Machine
Bootstrap         KubeadmConfig freelens-capi-machine-pools-mp-0-p8zd8 (the tree)
                  data Secret freelens-capi-machine-pools-mp-0-p8zd8, not read
                  Data Secret created: Yes
Infrastructure    DevMachinePool freelens-capi-machine-pools-mp-0-j85p6
                  Provisioned: Yes                                  (the host)
Template
  Node deletion   limit 10s
Provider IDs      1  [Show]
Conditions        [At rest] Paused ...
```

The same pool in the set `machine-pool-without-machines`, whose provider keeps
none, reads differently in four places: the health Unknown, with the note of
the model and the deprecated `Ready`, which the conditions that it sums and
that are `False` follow, as they follow the issues of the first pool; the
counters in replicas, with the row Ready Nodes of P16 after them; the
Machines section, which says that the provider keeps none; and the versions,
counted in replicas from its Nodes:

```text
Status
  Health          [Unknown] This MachinePool has no Machines: its counters
                  count the instances of its provider, whatever the readiness
                  of their Nodes.
                  Ready (deprecated): False, WaitingForReplicasReady
                  ReplicasReady (deprecated): False, WaitingForReplicasReady
Replicas
  Desired         1 replica
  ...
  Ready Nodes     0 of 1                                       deprecated
Machines          None: its provider keeps no Machines for this pool.
```

A third pool reads differently again, one whose provider keeps Machines and
has made none yet, which the set of P12 holds: its health is Unknown as well,
its counters stay in Machines, Ready, Available and Up to date at 0 beside a
Current that is the count of its provider, and its Machines section says "None
yet" (P4, P9).

### What the view reads

| Kind                                                                                          | Version                                   | Where                                                                                                      | For                                                                                                                                                                                             | Facts                     |
| --------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| MachinePool                                                                                   | `v1beta2`                                 | The namespaces of the filter (SPEC-0004, P19); the namespace of a pool opened outside them (SPEC-0008, P7) | The rows and the details                                                                                                                                                                        | SPEC-0001, R2.66 to R2.69 |
| Cluster                                                                                       | `v1beta2`                                 | The same                                                                                                   | The Cluster of a pool, its link, its pause, as the status model reads it, and the item of its topology that sets the replicas of the pool (P7)                                                  | facts 3, 5, 13            |
| Machine                                                                                       | `v1beta2`                                 | The same                                                                                                   | The Machines that the pool controls, which stand for its health and give its Provisioning and its Replacing (SPEC-0003, P10, D3), and their counts in the details                               | fact 8                    |
| MachineHealthCheck                                                                            | `v1beta2`                                 | The same                                                                                                   | The threshold of the tone of the Machines of a pool, as the status model reads it (SPEC-0003, D2)                                                                                               | SPEC-0003, D2             |
| The infrastructure pools and the bootstrap configs of a provider, never a KubeadmConfig (P11) | The version that its contract label gives | The same                                                                                                   | The targets of the links of the details, their own status and its issues, as the status model reads an object of a provider (SPEC-0003, P15; P15), and whether the provider keeps Machines (P6) | SPEC-0001, A2, A6; fact 8 |
| The Deployments of the providers, and the kinds of the operator                               | `apps/v1`; `v1alpha2`                     | The whole cluster, then the namespaces of the filter (SPEC-0006, P3)                                       | `controllers` of the status model, through the one read of the frame, which the page holds as the page of the Clusters does (SPEC-0006, P20; DESIGN.md, "The controllers of the providers")     | SPEC-0003, P24            |
| CustomResourceDefinition                                                                      | `apiextensions.k8s.io/v1`                 | One by its name                                                                                            | The contract label of the kind of an infrastructure pool and of a bootstrap config of a provider (SPEC-0004, P3)                                                                                | SPEC-0001, R1.16, A2      |

Every kind is read through the stores of the host, watched, as SPEC-0004, P19
says, and through no client of the extension's own (kit, `docs/safety.md`,
"Reading"). The view reads no Secret, nothing in the workload cluster, no
KubeadmConfig (P11), and, of an infrastructure pool, the fields that the
status model reads of any object of a provider and
`status.infrastructureMachineKind`, the one field more that the maintainer
decided on 2026-12-08 (P6). It never requests `v1beta1` (SPEC-0001, A2, A3).

### The model of a MachinePool

`src/renderer/api/machine-pool/machine-pool-v1beta2.ts` holds the model, as
AGENTS.md asks ("CRD KubeObject Pattern", "Adding an API"), with the `static`
metadata of the MachinePool of `context-models.ts`, which it replaces
(SPEC-0004, P1), listed in `customResources` of the registration, since the
kind now has a page (SPEC-0001, A7). Its types are the whole `spec` and
`status` of the schema of the release (SPEC-0001, A4): `MachinePoolSpec` with
`clusterName`, `replicas`, `template`, `providerIDList` and `failureDomains`;
`MachinePoolStatus` with `conditions`, `initialization`, `nodeRefs`,
`replicas`, `readyReplicas`, `availableReplicas`, `upToDateReplicas`,
`versions`, `phase`, `observedGeneration` and `deprecated`, with
`MachinePoolInitializationStatus`, `MachinePoolPhase` and the deprecated
block, its `conditions`, its failure reason and message, and its three
counters (types:67-100, 102-241, 253-301). A node reference is typed with the
four fields that the controller writes, `apiVersion`, `kind`, `name` and
`uid`, all optional as the schema has them (fact 7). The `deprecated` block is
typed and never shown but where SPEC-0003 reads it, the `Ready` of P10 and
the failure fields (SPEC-0003, P10, "The rule of each kind"; SPEC-0001, A5),
and where P15 and P16 show the conditions that `Ready` sums and the counters
of the readiness of the Nodes.

Three of its types are shared, and live in `src/renderer/api/types.ts`
(AGENTS.md, "Adding an API", step 1): `MachineSpec`, which the template
carries whole, there since SPEC-0008; `StatusVersion`, a version with its
count, there already (api/core/v1beta2/common_types.go:271-282); and
`MachineTemplateSpec`, which gains the `metadata` of the template, its labels
and its annotations, that it lacks today
(api/core/v1beta2/machineset_types.go:259-270;
api/core/v1beta2/common_types.go:361-375), for the MachineSets and the
MachineDeployments too, whose templates are of the same type. The status
model keeps the plain-data types that it reads of a MachinePool (SPEC-0003,
"Where it lives"); the model of this view extends them, as the model of a
Machine extends those of a Machine (SPEC-0008, "The model of a Machine").

**P1.** Proposed: the sections of the details that are the pool's, Status,
Replicas, Nodes, Machines, Versions, Bootstrap, Infrastructure, Template,
Provider IDs and Conditions, and the row of Place that is the pool's own,
Topology, are one content wherever the details of a
MachinePool open, as SPEC-0008, P1 makes those of a Machine: the details of
the extension over the list of this page, the panel of the extension in the
details of the host (SPEC-0004, S5, P16), and the details of the node of a
MachinePool in the tree of its Cluster (SPEC-0005, P17). The pure functions go
to `src/common/views/machine-pool-details.ts`, as data with the targets of
their links given by the caller, and the component to
`src/renderer/details/machine-pool-details.tsx`, which `object-details.tsx`
renders in the place of the section of the facts of a node when the node is a
MachinePool, and which the drawer of this page and its panel render after the
metadata. What is not shared is what the tree builds for every node: the
metadata of the host, the row Cluster of the section Place, and the targets
of the links, which go to nodes of the tree there (SPEC-0005, P5) and to the
views of the extension here (SPEC-0004, P6). Whether a topology owns the pool
is the row Topology of Place, after the Cluster, as SPEC-0009, P7 places the
rows of Place that are the object's own of a MachineDeployment and of a
MachineSet: it says where the pool stands, as the Cluster does, and the same
row with the same words stands in the same section for every kind with
replicas; it is shared, and in the tree it follows the rows of the node, so
that the tree says it too. The reason is that of SPEC-0008, P1: a pool that
reads differently in the tree and on its page would make the operator doubt
one of the two.

**P2.** Proposed: what the details of a kind with replicas share is one module,
`src/common/views/replica-sections.ts`, with its component in
`src/renderer/details/replica-sections.tsx`, which gives four groups of rows as
data, each placed by the details that call it: the rows of the counters, each
with the word of what it counts and its tooltip, which the caller gives (for a
pool, those of P4; DESIGN.md, "Words"); the row of who sets the replicas, with
the answers that the caller gives it (for a pool, those of P7); the rows of the
versions, Wanted and Reported (P5); and the rows of the template of the
Machines, its metadata and the fields of its spec that are not a section of
their own. The rows of the template have one format for every kind, which the
function writes once, each row hidden while its field is unset, the limit of the
Node deletion alone excepted (kit, `docs/design.md`, "Details"): Failure domain,
`failureDomain` of the template as written; Min ready, `minReadySeconds`, the
seconds of the object as a duration, in the format of the limits below, as
"30s", and "0s" for 0; the three limits of the deletion, Node drain, Volume
detach and Node deletion, each "limit" with its duration, as "limit 10s", or "no
limit" for 0, in the words of SPEC-0008 (SPEC-0008, "The details", 7; "Words"),
the limit of the Node deletion showing also when unset, with the words of its
kind below, since a hidden row would hide what holds then; Readiness gates, each
type with its polarity, as SPEC-0008 words those of a Machine, with no state,
since a template has no conditions (SPEC-0008, "The details", 9); Taints, each
key, value, effect and propagation as written (SPEC-0008, "The details", 10),
with the words of its kind below; and Labels and Annotations, the metadata of
the template, each as `key=value` on a line, a long value truncated with the
whole in its tooltip. Where the kinds differ, the module takes the kind of its
object and says so itself, so that no caller words these rows: the limit of the
Node deletion unset reads, on a MachineDeployment and on a MachineSet, "not set:
a Machine takes 10s when it is created", since their webhooks leave it unset and
the webhook of the Machine sets that default on each Machine
(core/webhooks/admission/machinedeployment.go:69-136;
core/webhooks/admission/machineset.go:71-121;
core/webhooks/admission/machine.go:68-78; SPEC-0001, R2.97), and, on a
MachinePool, "not set: no limit for this MachinePool, whose webhook sets 10s
when it admits it", since the webhook of a pool sets it on its template and its
controller waits with no limit on one that is not set (fact 4;
core/webhooks/admission/machinepool.go:92-95;
core/reconcilers/machinepool/machinepool_controller.go:300-308); the taints, on
a MachineDeployment and on a MachineSet, carry the words of SPEC-0008 that
they reach the Node only while the gate `MachineTaintPropagation` is on
(SPEC-0008, "The details", 10), and, on a MachinePool, whose webhook refuses
them in the reviewed releases whether the gate is on or off, no words, the row
showing only on an object that carries them all the same (fact 4;
cluster-api-v1.15.1:core/webhooks/admission/machinepool.go:192-204).
The rows of the object's own spec that the section
Template shows come from the caller, which places them after the rows of the
template: Machine names, `spec.machineNaming.template`, and Deletion order,
`spec.deletion.order`, each as written, of a MachineDeployment and of a
MachineSet, which a MachinePool lacks, and Failure domains,
`spec.failureDomains` of a MachinePool as written, which the other two lack; so
do the references to the bootstrap and to the infrastructure, which each spec
places in its own sections. SPEC-0009 cites these formats and states none of
them again (SPEC-0009, "The details", 7). The layout is one: the counters and
who sets them in a section Replicas, the version wanted and the versions
reported together in a section Versions, as SPEC-0008 keeps the two of a Machine
together (SPEC-0008, "The details", 5), and the rest of the template in a
section Template. A MachineSet, a MachineDeployment and a MachinePool carry the
same template and the same four counters (types:82, 125-139;
`src/common/status/types.ts`, `ReplicaCounters`), and the tree already words the
counters of the three alike (`src/common/views/tree-cells.ts`,
`replicaCounters`). SPEC-0009 takes the module and its layout for the details of
the MachineDeployments and of the MachineSets, and gives it their words and
their answers as this spec gives it those of a pool (SPEC-0009, P7). The module
comes with the second pull request of this spec, and the fourth of SPEC-0009,
which follows it, calls it, so that its functions are written once ("Pull
requests"); it takes the kind of its object as a parameter and holds nothing
that is of a pool alone but the words of P2 that the kind selects, and its unit
test gives it a MachineSet and a MachineDeployment of the fixtures too.

### The page and its sidebar entry

The page, `machine-pools`, is a child of the root entry of the extension,
"Machine Pools" (P10); the root keeps its target. Its id of the list is
`clusterApiMachinePoolsTable` (SPEC-0004, P5), and it takes the two parameters
of the page of the Machines: `details`, `<namespace>/<name>` of the pool whose
details are open (SPEC-0004, P6), and `cluster`, `<namespace>/<name>` of a
Cluster, which shows the pools of that Cluster alone, as a chip in the header
of the list that a click, or Enter or Space on it, removes, with an entry in
the history of the frame (SPEC-0008, P2), with the words of the chip, "Cluster
<name>", what an object of a Cluster is, the states of a value that names no
Cluster and of a namespace that the page did not read, that SPEC-0009, P5 and
P15 give the same parameter of its two pages. The details of a Cluster open
the page with `cluster` from a door "n MachinePools" in the row "List" of
their Workers, after the doors of SPEC-0009, P5, worded as they are, "1
MachinePool" or "<n> MachinePools", a button, left out at 0 once the kind was
read, since it would open an empty list, and "MachinePools" with no number
while the kind is pending or was not read (SPEC-0009, P5; SPEC-0008, "Notes
and deviations", the rows of the details of a Cluster); the rows of the
workers keep their links to the tree (SPEC-0005, P5). This is the filter by
Cluster that the exit of M2 asks of every list (ROADMAP.md, M2).

The page tells apart, before its list, the four cases of SPEC-0004, P20 from
the API of MachinePools at `v1beta2` that the host registers and from its
store of definitions: the host still checking, Cluster API not installed,
MachinePools served at an older version alone, and the kind served. It reads
no feature gate, since no API exposes one (SPEC-0001, A10): a cluster whose
gate is off serves the kind (fact 2), so the page shows its list, empty or
with the pools that were made before. The empty state of the page with no
MachinePool at all, with no filter by Cluster and no search, says, after its
words, that MachinePools need the feature gate `MachinePool` of Cluster API,
which is on by default; an empty list under the filter by Cluster or under a
search says nothing of the gate, since a Cluster with no pool is no sign of
it, and the views never assume that MachinePools are in use (SPEC-0001,
A10). The view cannot tell a pool whose controller does not run for the gate
from any other: it shows what the object holds, with the mark Older
generation once its spec is ahead of its status (SPEC-0003, "Freshness").

**P10.** Proposed: the entry of the page is a child of the root entry "Cluster
API", titled "Machine Pools", text only, with the order 60. SPEC-0008, P10 gives
each kind that M2 gives a page the next child, by tens, in the order of the rows
of its roadmap: the Machines have 30, the row of SPEC-0009 holds two kinds
(ROADMAP.md, M2), the MachineDeployments at 40 and the MachineSets at 50
(SPEC-0009, "The pages and their sidebar entries"), and the MachinePools, the
next row, take 60. The title is the kind in two words, in Title Case (kit,
`docs/design.md`, "Navigation"); it collides with no title of the host, and the
details keep the kind as the host writes it, "MachinePool: <name>" (DESIGN.md,
"Words").

### The list

The list is the list layout of the host with the props of the list of the
Machines (SPEC-0008, "The list"; SPEC-0004, "The list"): no selection, no
menu, no remove button, an empty cell of the menu in the header, `onDetails`
to the details of the extension, the adapters of the stores as `store` and
`dependentStores`, `items` and `isReady` as SPEC-0004, P19 reads them,
`searchFilters` and the sorting of P13, `customizeHeader` of SPEC-0004, P25,
and `sortByDefault` set to the Cluster column. The columns, left to right, in
the grammar of SPEC-0004, P7, the columns of the domain first and the three
of state after them, with what each shows, what it sorts by, and what it
shows when its value is missing:

| Column    | Shows                                                                                                                                                                                                                                                                                                                                                                          | Sorts by                                                                                            | When missing                                                                                                                                                                                                                                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name      | The name, a button that opens the details (SPEC-0004, P13), truncated, whole in its tooltip                                                                                                                                                                                                                                                                                    | The name                                                                                            | Never missing                                                                                                                                                                                                                                                                                                                      |
| Namespace | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                                                                                                                                                                                                               | The namespace                                                                                       | Never missing                                                                                                                                                                                                                                                                                                                      |
| Cluster   | `spec.clusterName`, a link to the details of the Cluster on the page of the Clusters (SPEC-0004, P6), or text when the view did not read the Cluster, with why in its tooltip, as the same column of the Machines (SPEC-0008)                                                                                                                                                  | The pair of the Cluster and the name, which the callback returns as an array, as SPEC-0008, P3 does | Never missing                                                                                                                                                                                                                                                                                                                      |
| Replicas  | The available of the desired, as `2/3` (SPEC-0004, P8), with every counter in its tooltip, each with the word of what it counts, Machines or replicas, and the line of what the counters of this pool count, both from the infrastructure pool (P4), and, where it names no kind, the row of the ready Nodes (P16)                                                             | The available, then the desired, as the counters of SPEC-0004, P28 sort                             | N/A in the place of a number that is not written, with "not written yet" in the tooltip, as the counters of the Clusters show one (SPEC-0004, "The list")                                                                                                                                                                          |
| Nodes     | The number of the references of `status.nodeRefs`, with the first names in its tooltip (P4)                                                                                                                                                                                                                                                                                    | The number, the pools with no status last                                                           | 0 for a pool with a status and no reference; N/A for a pool with no status, with "not written yet" in the tooltip                                                                                                                                                                                                                  |
| Version   | `spec.template.spec.version`; when `status.versions` holds another version, both, "wanted v1.37.0, reported v1.36.4" (P5)                                                                                                                                                                                                                                                      | The version wanted, as versions sort (SPEC-0003, the parser of versions)                            | N/A, with "not set" in the tooltip                                                                                                                                                                                                                                                                                                 |
| Activity  | Each activity in a mark of its tone, with its state when it is not Progressing and its duration when the project wrote a start, in the order of the closed set of SPEC-0003 (SPEC-0004, P7)                                                                                                                                                                                    | The order of SPEC-0004, P28                                                                         | Never Idle: Unknown, alone or after the others, since a pool writes neither `RollingOut` nor `Remediating`, with that reason in the tooltip (SPEC-0003, "Activity"); but for a deleting pool, which shows Deleting alone, as every deleting object does (`src/common/status/activity.ts:14-15`; SPEC-0003, "Notes and deviations") |
| Condition | The word of the health in its tone, then the word stale when the health has a mark of freshness (SPEC-0004, P12), and the mark Controller not available (SPEC-0003, P24)                                                                                                                                                                                                       | The order of the healths (SPEC-0004, P28)                                                           | N/A for a deleting pool, to which the model gives no health (DESIGN.md, "Words"), with "No health: the MachinePool is deleting" in the tooltip (P17)                                                                                                                                                                               |
| Status    | What the health rests on: the available of the desired in the word of P4, "0 of 1 Machines available" or "0 of 0 replicas available", the spinner of the host in the place of the word while its read is pending, or, for a pool with no Machine that is asked replicas, the note of the model in the words of P4, with the deprecated `Ready` in the tooltip (SPEC-0003, P10) | Its text, as SPEC-0004, P28 sorts the Clusters                                                      | N/A, with "not written yet" in the tooltip, for a pool with no status; N/A for a deleting pool, with the tooltip of its Condition cell (P17); for a pool that the view could not read, the reason (DESIGN.md, "Words")                                                                                                             |
| Age       | The age component of the host                                                                                                                                                                                                                                                                                                                                                  | The creation time                                                                                   | Never missing                                                                                                                                                                                                                                                                                                                      |

The ten columns start from the widths that SPEC-0008 measured for the ten
columns of the list of the Machines, which scroll sideways below about 1215 px
while the columns of state never shrink: there every column but the Age
shrinks, the columns of state less than those of the domain, so that nothing
scrolls sideways down to about 1010 px (SPEC-0008, "Notes and deviations", the
widths of the list); the first pull request measures those of this list in
Freelens 2.1.0 on the fixtures and records them in "Notes and deviations", the
widths of the list.

The phase is never a column; the details show it (SPEC-0004, P10): the phase
of a pool reads `ScalingUp` for a Node that is not ready (fact 11), and the
column would say so. No cell is empty: a missing value says N/A with the
reason in its tooltip (kit, `docs/design.md`, "Lists"; DESIGN.md, "Words").
The Condition of a pool with no Machine and replicas asked is Unknown, in the
tone of Unknown, and its tooltip says the note of the model, that the pool has
no Machines, in the words of P4; the view never turns that Unknown into a
health from the counters or from the phase (SPEC-0003, P10; SPEC-0001, H1). A
pool whose Machines the view did not read is Unknown with the note that they
were not read, a pool at 0 replicas with no Machine is Healthy, with no note,
and a pool with no status is Unknown, with no note of its Machines
(SPEC-0003, P10; `src/common/status/machines.ts:134-144`). The list has no
column of its own for who sets the replicas: the tooltip of the Replicas cell
says it after the desired (P7), and the details show it.

**P4.** Proposed: the Replicas cell shows the available of the desired with
every counter in its tooltip, as SPEC-0004, P8 words the counters, and the
counters of a pool carry the word of what they count, which follows the field
that the controller follows, `status.infrastructureMachineKind` of the
infrastructure pool (fact 6; P6), and never the number of Machines that the
view read, nor a note of the model:

- **The view read the infrastructure pool, and it names a kind**: Machines,
  also at zero and also while the pool has no Machine. The tooltip says that
  Ready, Available and Up to date count the Machines of the pool whose
  `Ready`, `Available` and `UpToDate` is `True`, and that Current is the
  count that its infrastructure pool reports.
- **The view read it, and it names no kind**: replicas. The tooltip says that
  the provider keeps no Machines for the pool, that Ready and Available copy
  Current, whatever the readiness of the Nodes, that Up to date copies
  Desired, and that Current is the count that its infrastructure pool
  reports.
- **The view does not know it**: the infrastructure pool refused, not found,
  or its definition refused, or the field of a type that is not text (P6):
  replicas, and the tooltip says "Not read." with why, or, for the field, "The
  field status.infrastructureMachineKind holds a value of the wrong type, read
  as unknown.", the words that the details give a field of the model that
  holds a value of the wrong type
  (`src/common/views/cluster-details.ts:312-313`), and that the
  infrastructure pool tells what these counters count; it says nothing of
  what they copy.
- **The read is pending**, while the store of the kind of the infrastructure
  pool or its definition has not answered yet (P6): the spinner of the host
  stands in the place of the word of the counters, in the Status cell, in the
  tooltip of the Replicas cell and in the Replicas section, and in the place
  of the line of what they count, never "Not read.", which is an answer, as a
  control plane of another kind shows the spinner while its own object still
  loads (DESIGN.md, "Words", the counters; SPEC-0028, P10; "The states that
  are not the happy one", Loading). The numbers, which the pool holds, show.

The word is that of the pool in every state: a pool at 0 replicas with no
Machine, to which the model gives Healthy and no note, and a pool with no
status, whose counters read N/A, take it from the same four cases (fact 6;
`src/common/status/machines.ts:137-139`). A cell that said "3 Machines
available" of a pool whose provider keeps none would claim a readiness that
nobody checked, and one that said "replicas" with "Ready copies Current" of a
pool whose provider keeps Machines and has made none yet would be false, its
Ready being 0 beside a Current of 3. It is the rule that DESIGN.md, "Words"
has for the counters of a control plane, whose word is replicas where the
view cannot say Machines (SPEC-0028, P10).

The same word holds in each place that says what the health of a pool rests
on, `<available> of <replicas> <word> available`, for a pool with Machines and
for one with none at 0 replicas: the Status cell of the list, the Status
section of the details, which is shared, and the Status cell of the node of a
pool in the tree, which reads the infrastructure pool as a node; Machines or
replicas by the four cases above, so that a pool with Machines whose field the
view does not know reads replicas, and the spinner of the host in the place of
the word while the read is pending. Where DESIGN.md, "The status model in
lists and details" and SPEC-0005, P10 say Machines for every such pool, and
the tree writes it so today (`src/common/views/tree-cells.ts`), they change
("Changes to the approved specs"). For a pool with no Machine that is asked
replicas, the cell of the list and the Status section say the sentence of the
note below, and the Status cell of the tree keeps the one sentence that it has,
which was left to the review of M2: it stays (answered on 2026-12-28, "Notes
and deviations").

The note of the model that a pool asked to run replicas has no Machine
(SPEC-0003, P10) is said, in this view, by the same cases, so that it never
says of the counters what the field denies: "This MachinePool has no
Machines: its counters count the instances of its provider, whatever the
readiness of their Nodes.", the sentence that the details of a Cluster and
the tree say today (`src/common/views/cluster-details.ts:318-319`), where the
infrastructure pool names no kind; "This MachinePool has no Machines yet:
its provider keeps Machines for it, as <Kind>, and has made none.", where it
names one; and "This MachinePool has no Machines.", with "Not read." and why,
or the words of the field of the wrong type, where the view does not know
it; while the read is pending, the spinner of the host in the place of the
sentence. The health stays the Unknown of the model in each.

The Nodes column shows the number of node references alone, not a fraction,
so that the row holds one fraction: beside the count of the provider in the
Replicas cell, it is the one number of the row that the controller read in
the workload cluster (fact 7). Its tooltip names the first five Nodes and how
many more there are. The tree words the counters of the node of a MachinePool
in Machines today (`src/common/views/node-details.ts`), and follows this rule
through the shared sections (P1; "Changes to the approved specs").

**P5.** Proposed: the Version column shows the version wanted,
`spec.template.spec.version`, and, only when `status.versions` holds a
version other than it, both, "wanted <a>, reported <b>", the versions
reported joined by commas in the order of `status.versions`, with the count
of each in the tooltip in the word of P4; it carries no mark of `UpToDate`.
Every writer of `status.versions` of a MachineSet, of a MachineDeployment and
of a MachinePool ends in one sort, the lowest version first: two versions that
both parse as lenient semantic versions by their precedence and then by their
build metadata, one that parses before one that does not, two that do not by
their text, and the order in which each was first met, the Machines oldest
first or the Node references in their order, only between two that the rest
cannot tell apart (internal/util/version/version.go:117-160;
core/reconcilers/machineset/machineset_controller_status.go:108;
core/reconcilers/machinedeployment/machinedeployment_status.go:87, 90-100;
core/reconcilers/machinepool/machinepool_controller_status.go:57, 78, 81-107).
This rule holds for the Version column and for the row Reported of the
details of every kind with replicas, which SPEC-0009, P3 cites: the view
shows the versions reported in the order of the status, as written, and
never sorts them again, so that it shows the order that the project computed
and no other; it compares two versions only to tell whether one reported
differs from the one wanted, by their text, as written, as the Version column
of the Machines compares them (SPEC-0008, P4;
`src/common/views/machine-cells.ts:172`), so that a version that does not
parse is never ranked against another and a version reported with build
metadata, which the project expects there (fact 6), always shows both; and
the column sorts the rows by the version wanted alone, by the parser of
versions of SPEC-0003, a version that it does not parse sorted last
(SPEC-0003, P28). It is SPEC-0008, P4 applied to a pool, with one
difference that the facts ask: the `upToDateReplicas` of a pool compares nothing,
counting every Machine that is not deleting or copying `spec.replicas`
(fact 6; fact 8), so the versions that the Nodes or the Machines report are
the only sign of a pool that runs another version than the one asked, and
the view shows them without calling the pool up to date or not. The
condition `MachinesUpToDate`, which a pool with Machines writes from
`v1.15.0-beta.1` on (fact 9), changes nothing in this cell; its weight among
the conditions is said under "The details", 12.

**P13.** Proposed: the search of the layout matches the name, the namespace,
the Cluster, the version wanted and the versions reported, the names of the
Nodes of `status.nodeRefs`, the provider IDs of `spec.providerIDList`, the
words that the columns of state show, the health, the activities and the text
of the Status cell, the words of who sets the replicas (P7), and, for a pool
whose infrastructure pool names no kind, the words of the row of P16, "Ready
Nodes: <n> of <m>", beside the fields that `getSearchFields()` of the host
gives (SPEC-0004, P14); and the default sort is the Cluster column, whose
order is the Cluster, then the name. It is SPEC-0008, P3 applied to this
list: an operator who knows a Node or a provider ID from an alert finds its
pool by typing it, as they find a Machine; a pool with no Machines has no
other row that holds the name of its Nodes. The words of the state columns
make the search the filter by state of this list, which the exit of M2 asks
(ROADMAP.md, M2): typing "Unknown", "Scaling up" or "Deleting" leaves those
pools. The words of P16 give the one sign in the list of a pool whose
provider keeps no Machines and some of whose Nodes are not ready, whose
Replicas cell counts every instance available whatever the readiness of its
Nodes and whose Condition is Unknown, as for every such pool asked replicas
(fact 6; P16): typing "Ready Nodes: 0" leaves the pools of which the
controller last counted no ready Node, with the caveat of P16 that the
controller does not count them again while its count equals Current and the
references, so the search finds what the controller last counted, and no
more. A pool can hold 10,000 names of Nodes and as many provider IDs
(fact 7), and the layout calls the search filters of a page for every item
each time it filters by a search
(freelens:packages/core/src/renderer/components/item-object-list/list-layout.tsx:264-276;
SPEC-0004, P14), so the two lists of a pool are joined into their search
texts once for each version of the pool, under its `uid` and its
`resourceVersion`, which change with them. The words of the state columns,
the words of who sets the replicas and those of P16 are not kept that way:
the first change with the Machines of the pool, with its Cluster, with the
health checks and with the controllers, the second with the topology of its
Cluster, and the third with the field of P6 of its infrastructure pool, while
the pool keeps its version, so all three come at each call, the first from
the result of the row, which the page keeps under the key of the status
model, the version of the object and of every object of its context
(`src/common/views/context.ts:559-566`; AGENTS.md, "Rules That Fail
Silently", the memo over the items of a store), the second from the pool and
the Cluster that the row reads (P7), and the third from the pool and the
answer of P6 that the row reads (P16).

**P17.** Proposed: a MachinePool that is deleting, to which the model gives no
health, shows N/A in its cells Condition and Status, in the list with the
tooltip "No health: the MachinePool is deleting", and on its node in the tree
with the first sentence that the tree gives every object that is deleting,
"No health: it is deleting.", without the second, "The stage of its deletion
is in its details." (`src/common/views/tree-cells.ts:81, 497, 566-568`;
SPEC-0005, "Notes and deviations", the cells of an object that is deleting;
DESIGN.md, "Words"). The project writes no stage for a pool (fact 12), so its
details show none, and say instead that the counters, the versions and the
Nodes are as they were when the deletion started ("The details", 4): the
second sentence would send the operator to a stage that is not there. The
cells of every other kind keep both sentences, and a Machine keeps the stage
of its deletion in the tooltip of its Condition cell (SPEC-0008, "The list").

### The details

The details open in the `Drawer` of the host over the list, with the title,
"MachinePool: <name>", the copy of the name, the width, the closing and the
focus of the details of a Cluster (DESIGN.md, "Navigation"; SPEC-0004, P15).
Their content, in the order in which an operator reads it, each section left
out when it has nothing to show (SPEC-0005, P17), and each inside an error
boundary of its own:

1. **The metadata of the host**, with the namespace badge and the owners: the
   Cluster, a link to its details on the page of the Clusters (SPEC-0004, P6),
   and any other owner as text (SPEC-0004, P32).
2. **Status**, as the details of a Cluster, of a node of the tree and of a
   Machine show it, in the order of DESIGN.md (DESIGN.md, "The status model
   in lists and details"; SPEC-0008, "The details", 2): the health, what it
   rests on, in the word of P4, and the source of its tone; the activities; the marks of
   freshness; the issues, each Machine of the pool that is not `Ready` named,
   a link to its details on the page of the Machines (SPEC-0003, P10;
   SPEC-0004, P6); the notes of the model, among them that the pool has no
   Machines, in the words of P4, with the deprecated `Ready` after it, its
   status and its reason as written and the label "deprecated" (SPEC-0003,
   P10; SPEC-0001, A5); the deprecated conditions that `Ready` sums and that
   are `False`, on every pool, after the deprecated `Ready` when it shows and
   after the notes otherwise (P15); the phase, with the words that the
   project tells no software to decide on it (SPEC-0005, P17;
   types:248-252); the deprecated failure fields (SPEC-0004, "The details").
   A pool has no summary condition at `v1beta2` (fact 9), so the row of the
   summary that DESIGN.md places before the issues has nothing to show.
3. **Place**: the Cluster, a link to its details; then the row that is the
   pool's own, which every place shows (P1): Topology, the name of the label
   `topology.cluster.x-k8s.io/pool-name` as written with the words "managed by
   the topology of its Cluster" when the pool carries
   `topology.cluster.x-k8s.io/owned`, and "Not managed by a topology"
   otherwise (fact 3), the words of the row Topology of a MachineDeployment
   (SPEC-0009, "The details", 3).
4. **Replicas**: the five counters, one row
   each, Desired, `spec.replicas`, with who sets it and the bounds of an
   autoscaler (P7), Current, `status.replicas`, Ready, Available and Up to
   date, each with the word of what it counts and, in its tooltip, what the
   project counts in it for this pool, both by the cases of P4: where the
   infrastructure pool names a kind, the Machines whose `Ready`, `Available`
   or `UpToDate` is `True`, the last being every Machine that is not
   deleting; where it names none, that Ready and Available copy Current and
   that Up to date copies Desired; where the view does not know it, "Not
   read." and why, or the words of the field of the wrong type, and nothing
   of what they copy; while the read is pending, the spinner of the host in
   the place of the word and of the tooltip; and, of Current, in the first
   two, that it is the count that the infrastructure pool reports (fact 6).
   Where the infrastructure pool names no kind, a last row, Ready Nodes
   (P16). A counter that is not written reads N/A, with "not written yet".
   While the pool is deleting, a line says that the counters, the versions
   and the Nodes are as they were when the deletion started, since the
   controller writes none of them then (fact 12).
5. **Nodes** (P8): the number of the references of `status.nodeRefs` and
   their names, as text.
6. **Machines** (P9): how many Machines the pool has, counted by their
   health, or why there are none, and, on the page and in the panel, the way
   to the page of the Machines filtered by this pool (P3).
7. **Versions**: Wanted, `spec.template.spec.version`; Reported, each version
   of `status.versions` with its count in the word of P4, in the order of the
   status (P5);
   N/A where a value is not written, with why in the tooltip.
8. **Bootstrap**: the bootstrap config, a link or text as P11 says, with the
   mark of its own status when the view read it (SPEC-0003, P15) and, after the
   mark, its issues (P15): a KubeadmConfig, which the page and the panel do not
   read (P11), shows them in the tree alone, which reads it, and on the page and
   in the panel its link to its node, where they are; the name of the data
   Secret as text, with the words of the kit that the view does not read it; and
   "Data Secret created", Yes, No or Unknown, from
   `status.initialization.bootstrapDataSecretCreated`, which the controller
   writes as true and as false (fact 10; SPEC-0004, P27; DESIGN.md, "Words"). A
   pool whose bootstrap data the user gave has no bootstrap config: the section
   says so in the place of the reference.
9. **Infrastructure**: the infrastructure pool, a link to the details of the
   host at the version of its contract when the view read it, and text with
   why otherwise (SPEC-0001, A6; SPEC-0004, P18; SPEC-0008, P8), with the mark
   of its own status when the view read it (SPEC-0003, P15) and, after the
   mark, its issues (P15); and "Provisioned", Yes, No or Unknown, from
   `status.initialization.infrastructureProvisioned`, whose tooltip says, on
   No, that the flag may follow the readiness of the infrastructure pool at
   each reconcile, so that a No may come after a Yes. It names no release:
   the view does not read which one runs, and the two reviewed differ
   (fact 10).
10. **Template**: what the template holds beyond the version and the two
    references, the rows of the template of the module of P2, in its formats
    and with the words that it gives a pool, the unset limit of the Node
    deletion and the taints among them; the labels and the annotations of the
    template are those that the Machines of the pool receive (fact 8); and,
    from this spec, the row of the pool's own spec, Failure domains,
    `spec.failureDomains` as written (P2). The section says of no field who
    applies it (fact 4).
11. **Provider IDs** (P8): how many `spec.providerIDList` holds, beside the
    number of Nodes, and the list behind a disclosure.
12. **Conditions**, each with its weight, as every view shows them (SPEC-0004,
    "The details"): at `v1.14.4` the one that a pool writes, `Paused`, and
    any that another release or a third party writes. The view weighs none
    itself. `MachinesUpToDate`, which a pool with Machines writes from
    `v1.15.0-beta.1` on (fact 9), weighs Activity when it is `False`, as on
    the other kinds with replicas (SPEC-0003, P4, as amended on 2026-12-26).
    The health of a pool takes nothing from it, since the model reads the
    health of a pool from its Machines alone (SPEC-0003, P10), and no note
    says that the Machines differ from the spec: at `v1.15.1` the condition
    is `False` while a Machine of the pool is deleting, whose `UpToDate` the
    controller sets to `False`, as at each scale down of a pool with Machines
    (cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller.go:461-483;
    cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller_status.go:113-172).
    `v1.14.4` never writes it.

In the host, the same content is the panel of the extension at priority 250,
without the metadata that the host shows above it (SPEC-0004, P16). In the
tree, the metadata and the rows of Place are those of the node (SPEC-0005,
P17), the row Topology following them, and the sections 2 and 4 to 12 are
this content (P1).

**P6.** Decided by the maintainer on 2026-12-08, on the exception to what the
extension reads of the objects of a provider that the first draft of this spec
proposed in this rule, as the one decided for the TenantControlPlanes of
SPEC-0028, P16: of the infrastructure pool of a provider that a MachinePool
names, the view reads one field more than the status model reads of any object
of a provider, `status.infrastructureMachineKind`, a field of the contract of
an infrastructure pool, and that field alone, to tell whether the provider
keeps Machines for the pool. Nothing wider: no other field of an
infrastructure pool, and no field of another object of a provider.

Proposed, as what the decision asks of the view: the field is read as the
controller reads it, set and not empty (fact 8). One pure function of
`src/common/views/machine-pool-cells.ts`, which the sections of the details call
too, reads it from the plain data of the object, and no model types the status
of an object of a provider. It answers one of four: a kind; no kind; pending,
while the store of the kind of the infrastructure pool, or its definition read
by name, has not answered yet, when the spinner of the host stands in the place
of what follows from the field (P4, P9); or not known, either not read, when the
read of the infrastructure pool or of its definition was refused or the object
is not there, said "Not read." with why (SPEC-0004, P18), or of a type that is
not text, said "The field status.infrastructureMachineKind holds a value of the
wrong type, read as unknown.", the words that the details give a field of the
model that holds a value of the wrong type
(`src/common/views/cluster-details.ts:312-313`). Pending is no answer of the
project, so the view says nothing of the counters until the read answers ("The
states that are not the happy one", Loading). With it the view words the
counters of the pool as the controller counts them (fact 6; P4), and the
Machines section tells a pool whose provider keeps no Machines from one whose
provider keeps them and has made none yet, which the number of Machines cannot
tell and which the health, Unknown in both while replicas are asked (SPEC-0003,
P10), leaves to the view to explain. The field holds the name of a kind, is none
of the secret-bearing names of SPEC-0001, R3.36, and the check of Safety does
not change. The health stays the model's: the view derives none from this field.

**P7.** Proposed: the row Desired says, after the number, who sets
`spec.replicas`, in the words that SPEC-0009, P8 gives a MachineDeployment, in
the answers below, the first of which only a pool has; when the pool carries
both the annotation of the first and the labels of a topology of the second, the
row gives both, that of the topology first, as "set by the topology of its
Cluster, set outside Cluster API": the topology writes `spec.replicas` whatever
the annotation, and in the core the annotation changes the phase alone (fact 5),
so the tooltip then says that the topology writes the number into the pool, and
that the annotation marks the scaling of its instances as made outside Cluster
API, which the phase reads:

- "set outside Cluster API", when the pool carries the annotation
  `cluster.x-k8s.io/replicas-managed-by` with any value other than `false`,
  an empty one included, as the project reads it (fact 5), followed by the
  value as written when it is not empty. The status model reads the same
  annotation, and gives such a pool no Scaling up and no Scaling down
  (SPEC-0003, P20). Alone, its tooltip says that the number asked then
  follows what is observed and is not a target.
- "set by the topology of its Cluster", a link to the details of the Cluster,
  when the pool carries `topology.cluster.x-k8s.io/owned` and the item of
  `spec.topology.workers.machinePools` of its Cluster whose `name` is its
  label `topology.cluster.x-k8s.io/pool-name` sets `replicas`; "not set by
  the topology", when that item leaves them unset (fact 5; SPEC-0001, R4.50
  to R4.52, A11); and "no entry of the topology found", with which of the
  three holds in its tooltip, when the Cluster that the view read has no
  topology, the pool carries no label `topology.cluster.x-k8s.io/pool-name`,
  or no item has the name of the label: the view then says neither of the
  two. When the view did not read the Cluster it says "Not read." and why
  (DESIGN.md, "Words"), never another answer (SPEC-0009, P8).
- Nothing after the number otherwise: the pool holds what was written on it,
  or what the webhook defaulted.

After it, when the pool carries either annotation of the bounds of an
autoscaler, the row shows "Autoscaler bounds: <min> to <max>", each value as
written, N/A for the one that is missing, with a tooltip that says that the
bounds are those that the annotations give to an autoscaler, and that the
view does not read whether one runs. The row says who sets the number
today, and nothing of who may change it, which belongs to the action of
SPEC-0018 (SPEC-0001, A11). An operator who sees three replicas where they
asked five needs this before anything else: under the annotation the number
asked is not the target, and under a topology a change made on the pool is
put back (SPEC-0001, C17). The answers and the bounds come from one pure
function of `src/common/views/machine-pool-cells.ts`, as the field of P6
does, which the tooltip of the Replicas cell and the search of P13 call from
the first pull request, and the row Desired of the details from the second,
through the module of P2, which takes them from the caller ("Pull
requests"). The words of the topology and of the bounds, and their tooltips,
are those of SPEC-0009, P8; "set outside Cluster API", and the two answers
together, are this spec's own, since only a pool has the annotation.

**P8.** Proposed: the Nodes section shows the number of the references and
the names of the first 20, in the order of the status, which is that of the
provider IDs (fact 7), each as text with a copy control, as the provider ID of
a Machine has one (SPEC-0008, "The details", 4); with more than 20, a
disclosure button, "Show <n> more", adds up to 500 names at each press, where
<n> is the number of names that the press adds, 500, or those left when
fewer are, so that a pool of 10,000 Nodes never draws 10,000 rows at once
(types:119-123; kit, `docs/design.md`, "Interaction and performance"). A
name is never a link: the Node is an object of the workload cluster, which
the view does not read (SPEC-0001, A2, A3), and the way to that cluster,
from a Machine of a pool to its Node, is SPEC-0023 ("Scope").
Amended by SPEC-0023: each name is now the button that opens the Node in its
cluster, and its copy control stays; the provider IDs stay text. With no
reference, the section says so in one of four ways, from the fields of the
pool alone, the first that holds:

- "No Node references: none was written before the deletion started.", for a
  pool that is deleting, whose references the controller does not rewrite
  (fact 7);
- "No Node references: this MachinePool is asked 0 replicas.", when
  `spec.replicas` is 0;
- "No Node references yet. This MachinePool lists no provider ID.", when
  `spec.providerIDList` is empty;
- "No Node references yet. None of its <n> provider IDs has a Node
  reference.", otherwise.

It names no cause that the fields do not hold: the list read is that of the
MachinePool, which the controller copies from the infrastructure pool only
once that pool reports ready, and not while the list there is empty and
`status.replicas` is above 0, so the view says nothing of what the
infrastructure pool lists
(core/reconcilers/machinepool/machinepool_controller_phases.go:312-320,
331-334). The Provider IDs section is the same list for
`spec.providerIDList`, closed at first, since a provider ID serves to find an
instance in the console of a provider and is the search of P13 more often
than a thing to read; it shows the number of provider IDs and the number of
Node references side by side, and derives nothing from their difference,
since the references are not rewritten in the cases of fact 7.

**P9.** Proposed: the Machines section shows how many Machines the pool has,
counted by the results of the model as a node of the tree counts the objects
under it, worst first, as `3 Machines: 1 Unhealthy, 2 Healthy`, the spinner
of the host in the place of the counts while one of them waits for an input
(DESIGN.md, "The status model in lists and details"; SPEC-0005, P11), and,
on the page and in the panel in the details of the host, one button, the
count, which opens the page of the Machines filtered by this pool (P3),
setting `owner` alone, with no `cluster` and no `details`, so that the list
shows the one chip of the pool: the controller makes the Machines of a pool
in its namespace and for its Cluster
(core/reconcilers/machinepool/machinepool_controller_phases.go:492-497), so
a second chip would filter nothing more. In the tree the count is text: the
Machines of the pool are the nodes under its
node there, and the tree gives no door to the page of the Machines, as
SPEC-0008, P2 gives it no "n Machines" since it already shows the Machines of
its Cluster (P1). The Machines of a pool are those whose controller owner
reference names it (SPEC-0003, P10; SPEC-0001, R3.4), never those that only
carry its label, which is a hash for a long name (fact 8). The controller
counts, beside them, a Machine that carries the two labels of the pool and
has no controller at all (fact 8;
core/reconcilers/machinepool/machinepool_controller.go:517-523): the count of
this section and the counters of the Replicas section may then differ by such
a Machine, and the tooltip of the count says that it counts the Machines that
the pool controls. The details hold no list of the Machines, and the reason
is this spec's own: it would be a second list of a kind that has its page,
with its columns, its search and its states, to keep alike in two places, and
the Machines that are not `Ready` are already named among the issues of the
Status section, each a link to its details. This is "the Machines of each
pool" of the roadmap (ROADMAP.md, M2). With no Machine the section shows no
button, and says why, in one of three ways, by the answer of P6, and, while
that answer is pending, shows the spinner of the host in the place of the
sentence, never one of the three:

- "None: its provider keeps no Machines for this pool.", when the view read
  the infrastructure pool and it sets no `status.infrastructureMachineKind`
  (P6). The tooltip says what follows from it: its ready and available
  counters copy the count of its provider, whatever the readiness of its
  Nodes, and, while the pool is asked replicas, the model cannot read its
  health from Machines and says Unknown (SPEC-0003, P10;
  `src/common/status/machines.ts:137-142`; fact 6).
- "None yet: its provider keeps Machines for this pool, as <Kind>.", when the
  field names a kind. The tooltip says what follows from it: its Ready, its
  Available and its Up to date count its Machines, none yet, and read 0
  whatever its Current, which is the count of its provider (fact 6).
- "None found. Whether its provider keeps Machines is not known.", with "Not
  read." and why, or the words of the field of the wrong type, when the view
  does not know it (P6).

With Machines, a line after the count says "kept by its provider as <Kind>"
when the field names the kind. When the view could not read the Machines, the
section says "Not read." with the message of the answer and the permission
(SPEC-0005, P12), and the health of the pool is Unknown with the note of the
model that they were not read (SPEC-0003, P10). The set `machine-pools` holds
a pool with a Machine, `machine-pool-without-machines` one whose
infrastructure pool names no kind, the first sentence, and the set of P12
one whose infrastructure pool names a kind and that has no Machine, the
second (TESTING.md, "The fixtures"). The section counts and opens the
Machines of a pool as SPEC-0009, P10 counts and opens those of a
MachineDeployment and of a MachineSet.

**P11.** Proposed: the bootstrap config of a pool is a link by the kind of its
target. A KubeadmConfig opens its node in the tree of the Cluster of the pool,
with its details there (SPEC-0005, P5, P7), from every view, and never the
details of the host, and SPEC-0014 gives the kind no page (SPEC-0014, P9); this
page lists no KubeadmConfig, and the link is shown with no read of its target,
whether or not the object exists, the tree saying there when it is not found
(SPEC-0005, P12). The reference gives the kind and the name, the pool its
namespace and its Cluster, so nothing of the KubeadmConfig is read; while the
view does not know the Cluster of the pool, pending, refused or not found,
the reference is text, with "It opens in the tree of its Cluster, which the
view does not know." and the words of the Cluster of the section Place, with
the message of each answer and the permission after a refusal, and the
spinner of the host while the Clusters load, as the correction of SPEC-0008
below has it for a Machine (SPEC-0008, "Notes and deviations", "What it
changes after the second pull request", in the pull request that corrects
it). One of a kind of a provider opens the details of
the host at the version of its contract when the view read it, and is text with why
otherwise (SPEC-0001, A6; SPEC-0004, P18; SPEC-0008, P8). It is what the
maintainer decided on 2026-12-08 for the KubeadmConfig, the bootstrap object
of a Machine or of a MachinePool: the details of the host of a KubeadmConfig
hold its edit, its delete and its whole content, the join tokens among it, and
the list of the kind returns those in clear, so the tree, which reads the kind
in the namespace of one Cluster and types no field of its spec, is the one
view that lists it, as it has since M1 (SPEC-0005, P5, P6; SPEC-0001, A7,
R3.36). SPEC-0008, "The details", 8, and P8 send the KubeadmConfig of a
Machine to the details of the host and list the kind among the dependent
stores of the page of the Machines: a pull request of its own corrects
SPEC-0008 by that decision, so that the KubeadmConfig of a Machine and that of
a pool open the same way.

**P15.** Proposed: the details say why a pool has fewer replicas than asked
also where no Machine stands for the missing instances, with words that the
project wrote and that the view already holds, and derive no health from
them:

- In the Infrastructure and in the Bootstrap section, after the mark of the
  object, the issues of the result that the status model gives that object
  (SPEC-0003, P15, and the rule of a KubeadmConfig), each with its message
  nested, as the details of its node in the tree show them (SPEC-0005, P17);
  those of a KubeadmConfig in the tree alone, since the page and the panel do
  not read it (P11).
  The provider resizes the pool (fact 5), so an instance that it has not made
  has no Machine to name among the issues of the pool, and a pool with no
  Machines names none: the cause is in the infrastructure pool, whose
  conditions the details of the host, which the link opens, paint with no
  weight (fact 14).
- In the Status section of every pool, with Machines or without, the
  deprecated conditions that the deprecated `Ready` sums, `BootstrapReady`,
  `InfrastructureReady` and `ReplicasReady` (fact 9), each only when it is
  `False`, with its status, its reason and its message as written and the
  label "deprecated" (SPEC-0001, A5): after the deprecated `Ready` when it
  shows, which is with the note of a pool with no Machines, and after the
  notes of the model otherwise. A pool with Machines needs them as much: the
  model counts its health from its Machines, Unhealthy while fewer are
  available than asked, with the issues of the Machines that are not `Ready`
  and none for an instance that the provider has not made
  (`src/common/status/machines.ts:96-101, 146-148`), so a pool whose Machines
  are all `Ready` and too few is Unhealthy with no issue, and its
  `InfrastructureReady` `False` is the word of the project on why; the pool of
  `machine-pools`, which has a Machine, writes `ReplicasReady` `False`
  (`integration/fixtures/machine-pools/machinepool.yaml:73-77`).
  `InfrastructureReady` mirrors the readiness of the infrastructure pool with
  its message, and `ReplicasReady` is set `False` `WaitingForReplicasReady`
  when the controller counts the Nodes and `status.replicas`, the deprecated
  count of ready replicas and the number of node references are not equal;
  while the pool is deleting, lists no provider ID and is not asked 0
  replicas, or has no Node that matches one, the controller does not count,
  and leaves the condition as it was (fact 7;
  core/reconcilers/machinepool/machinepool_controller_phases.go:292-295;
  core/reconcilers/machinepool/machinepool_controller_noderef.go:61-63,
  104-107, 125-128, 154-157). SPEC-0001, A2 lets the views read, of
  `status.deprecated`, the readiness of
  a MachinePool, which SPEC-0003, P10 shows as its `Ready`; these three are
  the inputs of that `Ready`, shown as the evidence that it is and weighed
  by nothing ("Changes to the approved specs").

The second task of the design asks why not all the replicas asked are there,
and without these two the details answer it only for a pool whose missing
replicas are Machines that are not `Ready`.

**P16.** Proposed: for a pool whose infrastructure pool names no kind, the
second case of P4, the Replicas section and the tooltip of the Replicas cell,
in the list and on the node of the pool in the tree, which reads its
infrastructure pool as a node ("Changes to the approved specs", SPEC-0005,
P17), end with a row "Ready Nodes: <n> of <m>", with the label "deprecated",
where <n> is `status.deprecated.v1beta1.readyReplicas` and <m> is
`status.replicas`, and its tooltip gives the deprecated `availableReplicas`,
the Nodes ready for at least `minReadySeconds`, and `unavailableReplicas`,
and says that the controller counted them from the Nodes of the provider IDs
of the pool when it last wrote the Node references, and does not count again
while its count of ready Nodes equals Current and the number of references
and those Nodes still exist, so that a Node that turned not ready since still
counts as ready (fact 7;
core/reconcilers/machinepool/machinepool_controller_noderef.go:68-96). The
row says what the controller last counted, and never that the Nodes are
ready now. A counter of the block that is missing while the block is there
reads 0, since the serialization leaves out a 0 (types:217-240);
with no deprecated block, or no `status.replicas`, the row reads N/A, with
"not written yet". The row shows for no other case of P4: where the provider
keeps Machines, Ready and Available count them already, and where the view
does not know the field or its read is pending, it cannot say which case
holds. The row derives no health and no activity: the health stays the
model's, Unknown while replicas are asked (SPEC-0003, P10), and the row is
evidence beside that Unknown, as the deprecated `Ready` is. Where the
provider keeps no Machines, Ready
and Available copy Current whatever the readiness of the Nodes (fact 6), so
the list reads `1/1` for the pool of `machine-pool-without-machines`, whose
one Node is not ready
(`integration/fixtures/machine-pool-without-machines/machinepool.yaml`), and
`ReplicasReady` `False` of P15 says that a count differs without saying
which: the deprecated count of ready replicas is the one number that the
project writes of the readiness of those Nodes, and the one that the phase
compares with `spec.replicas` (fact 11). SPEC-0001, A2 lets the views read,
of `status.deprecated`, the readiness of a MachinePool, and does not say
whether these counters are part of it, so the change is listed with that of
P15 ("Changes to the approved specs"). The row comes from one pure function
of `src/common/views/machine-pool-cells.ts`, which the tooltip of the
Replicas cell and the search of P13 call from the first pull request, and
the Replicas section of the details and the node of the tree from the second
("Pull requests").

**P3.** Proposed: the page of the Machines shows the Machines of a MachinePool
by its parameter `owner`, as SPEC-0009, P10 gives it, whose kinds this spec
joins with `MachinePool` of `cluster.x-k8s.io`, as that rule leaves it to do:
its form `<group>/<Kind>/<namespace>/<name>`, its chip, its entry of the
history, its empty state, and its states of a value that names no object, of
a namespace that the page did not read and of a value of another form are
those of SPEC-0009, P10 and P15. For a pool they read:

- **The value.** `cluster.x-k8s.io/MachinePool/<namespace>/<name>`.
- **What it lists.** The Machines of that namespace whose controller owner
  reference names the kind `MachinePool`, in the group `cluster.x-k8s.io`,
  and that name. They are matched by their owner references, as the status
  model and the tree match them (SPEC-0003, "What it takes and returns";
  SPEC-0001, R4.11), never by the label `cluster.x-k8s.io/pool-name`, a hash
  beyond 63 characters (SPEC-0001, R3.6).
- **The chip.** "MachinePool <name>", with the label "Remove the filter by
  MachinePool <name>".
- **Empty.** "No Machines of MachinePool <name> in <namespace>".
- **A namespace that the page did not read.** "The namespace <namespace> of
  the MachinePool <name> is not selected in the namespace filter, so the page
  has not read its Machines.", which happens when the details that hold the
  door were opened outside it ("The reads").

To tell the Machines of a pool the page of the Machines needs no kind that it
does not read: the owner references are on the Machines, and the MachinePools
are among the owners that it reads as dependent stores of its list
(SPEC-0008, "Notes and deviations", the owners and the control planes of the
page). The parameter comes with the second pull request of this spec, with
the kind `MachinePool`, its chip, its states and the word `owner` of
`data-capi-opens`, and the sixth of SPEC-0009, which follows it, adds the two
kinds of that spec (SPEC-0009, P10; "Pull requests").

**P14.** Proposed: now that the kind has a page, a reference to a MachinePool
opens, from a page of a kind, the details of that pool on this page, through
its parameter `details` (SPEC-0004, P6; DESIGN.md, "Navigation", "An address
for the details"): the owner of a Machine of a pool, in the metadata and in
the Place of the details of that Machine on the page of the Machines, which
SPEC-0008 sent to the tree until this spec gave the kind a page (SPEC-0008,
"The details", 1 and 3), and a name in a message on this page. Inside a view
of one Cluster nothing changes: in the details of a Cluster the references to
its MachinePools keep opening the tree at their node, as the maintainer
decided on 2026-11-26, and inside the tree a link selects its node
(SPEC-0005, P5; DESIGN.md, "Navigation", "Between the objects of a
Cluster"). The details of that node now hold the shared sections (P1), so the
two ways show the same pool. It is SPEC-0009, P11 applied to a MachinePool.

### The reads

The page reads through the subscription of the list layout of the host, the
kinds of "What the view reads" as its dependent stores, in the namespaces of the
filter (SPEC-0004, P19): the Clusters, the Machines and the health checks are
those that the pages of the Clusters and of the Machines read already, so a
cluster frame that shows them loads each kind once. The infrastructure pools and
the bootstrap configs of a provider that its pools name are read as SPEC-0008,
P8 reads the objects of a provider that the Machines name: each kind at the
version of its contract, through the definitions read by name (SPEC-0004, P3),
as dependent stores of the layout, so that a link opens an object that is there
and a reference to one that is not stays text with why (SPEC-0004, P18). Of
these objects the page reads more than SPEC-0008, P8 reads of the objects of
a Machine, their names and their presence alone: their status, as the status
model reads an object of a provider (SPEC-0003, P15), for their mark and their
issues in the details (P15), and, of an infrastructure pool, the field of P6
("Changes to the approved specs"). A page of pools names one or two such
kinds, each a store with one list and one watch.
No KubeadmConfig is read: its link opens its node in the tree with no read of
its target (P11). The page holds the read of the providers as the page of the
Clusters does (SPEC-0006, P20), for the mark Controller not available of its
rows.

The details of a MachinePool opened outside the namespaces of the filter, by
their address from the details of a Cluster, from a message or from the details
of a Machine (SPEC-0004, P6), or from the details of the host (SPEC-0004, P16),
read as SPEC-0008, P7 has the details of a Machine read: the pool, its Cluster,
the Machines and the health checks of its namespace, and the infrastructure pool
and the bootstrap config of a provider that it names, never a KubeadmConfig
(P11), through stores of their own, as a view of one Cluster does (SPEC-0004,
P31); they hold the read of the providers, and read nothing else. This applies
an approved rule and proposes none.

### The states that are not the happy one

- **Loading**: the layout of the host shows its spinner over the list; the
  details show the spinner of the host in the place of a mark until their
  stores answer (SPEC-0004, "The states that are not the happy one"). A pool
  whose Machines still load shows the spinner in its cells of state, never
  Unknown, which is an answer; one whose infrastructure pool, or its
  definition, still loads shows it in the place of the word of its counters,
  of the line of what they count, of the sentence of the note and of the
  sentence of the Machines section, never "Not read.", which is an answer
  too (P4, P6, P9).
- **Empty**: "No MachinePools in the selected namespaces", followed by the
  sentence on the feature gate of "The page and its sidebar entry", for the
  page with no MachinePool at all, no filter by Cluster and no search; with
  the filter by Cluster, "No MachinePools of <cluster> in <namespace>", with
  no word of the gate; for a search that matches no row, the words of the
  host, with the reset of its filters (SPEC-0008, "Notes and deviations",
  "The words of the Empty state"); under the filter by Cluster, for a
  namespace that is not selected or that is held back, the words that
  SPEC-0009, P15 takes from the page of the Machines; a cluster that does not
  serve the kind says so, in the four cases of SPEC-0004, P20.
- **Restricted**: a refusal of the list is said once, with the permission it
  takes, `get`, `list` and `watch` on `machinepools` of `cluster.x-k8s.io` in
  those namespaces or over the whole cluster (kit, `docs/design.md`, "States
  that are not the happy one"). A refusal of a kind that the rows read is
  said in the notice of the page, and the rows keep what they can show: with
  the Machines refused, the Condition and the Activity Unknown with the note
  of the model that the Machines were not read, the counters in the word
  that the infrastructure pool gives them, which the view still reads (P4),
  and the Machines section "Not read."; with the Clusters refused, the
  Cluster column as text, the row Desired "Not read." where it needs the
  topology (P7), and the reference to a KubeadmConfig as text with the words
  of P11; with the definitions or the objects of a provider refused,
  the infrastructure pool and the bootstrap config of a provider as text
  with why, the
  counters in replicas with "Not read." in their tooltip, the third case of
  P4, and, on a pool with no Machine, the third sentence of P9 (SPEC-0004,
  S2); with the read of the
  providers refused, the mark Controller not available as Not known
  (SPEC-0006, P20).
- **Failed**: the error of the client of the host, as SPEC-0004 shows it, with
  the reload after a 410 (SPEC-0004, P19, P25).
- **Partial**: the rows keep what they can show, as under Restricted, and a
  section of the details whose kind could not be read says so in its place,
  while the others show.
- **Stale**: the marks of freshness of the health, as every view shows them
  (SPEC-0004, P12, P26), and the list that a failed reload emptied, said as
  SPEC-0004, P25 says it.
- **A pool that is deleting**: its Condition and its Status are N/A, with
  "No health: the MachinePool is deleting" in their tooltip, and its node in
  the tree says no stage either (P17); its activity is Deleting alone, with
  its duration, and its details say that the counters, the versions and the
  Nodes are as they were (fact 12). The view shows no stages: the project
  writes none for a pool.
- **A pool that is not there any more** while its details are open: the
  details say so and keep what they showed, as the details of a Cluster do
  (SPEC-0004, "The states that are not the happy one").

### The theme

The marks of health, activity, tone and freshness are those of DESIGN.md
("Tones and their tokens"), in a dark and in a light theme. The view adds no
mark and no color of its own: the versions of P5 carry no mark, who sets the
replicas, "Provisioned" and "Data Secret created" are words, and the counts
of the Machines section are the marks of the counts of a node of the tree
(SPEC-0005, P11).

### Keyboard and focus

As the page of the Machines: the name a button, the details reachable and
closable from the keyboard, the focus given back to the name that opened them
(SPEC-0004, P13, P15); the chip of the Cluster a button that Enter and Space
remove (SPEC-0008, P2); the disclosures of the Nodes and of the provider IDs
buttons with their state, which keep the focus when they add rows; each copy
control a button with its label; the count of the Machines section, on the
page and in the panel, a button that Enter and Space press, with a label that
says what it opens, "Open the 3 Machines of MachinePool <name>", as the doors
of SPEC-0009 have ("Keyboard and focus"); the door "n MachinePools" of the
details of a Cluster a button with the label "Open the 2 MachinePools of
Cluster <name>", and "Open the MachinePools of Cluster <name>" while it shows
no number; the links of the
Cluster, of the issues and of the two references reached by Tab, in the
order of the sections.

### Words

The words that this view adds to DESIGN.md, "Words": the title "Machine
Pools"; the column Nodes; for the counters of a pool, Machines where its
infrastructure pool names the kind of the Machines that its provider keeps,
and replicas where it names none or the view does not know it, the spinner
of the host in the place of the word while that read is pending, with the
three sentences of the note of a pool with no Machines (P4); "set outside
Cluster API", and the two answers joined by a comma (P7); the three
sentences of a pool with no Machine and "kept by its provider as <Kind>"
(P9); the four sentences of a pool with no Node reference, and "Show <n>
more" (P8); "Ready Nodes:
<n> of <m>" (P16); "No health: the MachinePool is deleting", and on its node
in the tree "No health: it is deleting." alone (P17); the words that the
module of P2 gives each kind with replicas for an unset limit of the Node
deletion and after the taints, those of a MachineDeployment and of a
MachineSet among them (P2); and the label "deprecated" on the three
conditions of P15 and on the row of P16. Wanted
and Reported, "wanted <a>, reported <b>",
"limit" and "no limit", Provisioned and "Data Secret created" are those of
SPEC-0008. The words of the row Topology, of the topology on the row Desired,
"set by the topology of its Cluster", "not set by the topology" and "no entry
of the topology found", and of the bounds, "Autoscaler bounds: <min> to
<max>", are those of SPEC-0009 (P7), and so are the chip of the page of the
Machines, "MachinePool <name>", with the lines of its states (P3), and the
door "n MachinePools" of the details of a Cluster. The phase, the reasons and
the annotation values show as written. Every other word is one of SPEC-0003,
of SPEC-0004, of SPEC-0008 or of SPEC-0009.

### Safety

The view reads: the kinds of "What the view reads", through the stores of the
host and, for the objects of the providers, through stores built on the APIs
that the host registers for their kinds (SPEC-0004, P3, P31), one definition by
its name, and the read of the providers that every view holds (SPEC-0006, P20).
It never reads a Secret: the data Secret of the bootstrap is a name shown as
text. It reads nothing in the workload cluster, no `v1beta1`, and no
KubeadmConfig, whose list returns in clear the fields of SPEC-0001, R3.36 and
whose link opens its node in the tree with no read of its target, as the
maintainer decided on 2026-12-08 (P11): of a bootstrap config of a provider it
reads the name, the presence and the status that the status model reads of an
object of a provider. Of an infrastructure pool it reads, beside what the status
model reads, `status.infrastructureMachineKind` alone, within the terms that the
maintainer decided on 2026-12-08 (P6). It writes nothing: no action, no scale,
no annotation, no patch, and it registers no menu item (SPEC-0001, A7); the
`scale` subresource of the kind (fact 1) is never requested. The tests prove it
as those of SPEC-0004 and SPEC-0008 do: the session on the definitions records
every request of the frame while it walks the view, and asserts that none is a
write and none names a Secret, `v1beta1` or the `scale` subresource, and that
none, of any verb, a list, a watch or a GET by name, which returns the join
tokens as a list does, is for `kubeadmconfigs` while the frame shows this page
or the details of the host of a MachinePool, judged by the address of the
frame when the request was sent, as SPEC-0009 judges its requests for the
KubeadmConfigTemplates (SPEC-0009, "Tests"). The page of the Machines, which
the session opens under the chip of a pool, stays out of that window until the
correction of SPEC-0008 by the same decision is on `main`: until then that
page lists the KubeadmConfigs as SPEC-0008, P8 has it, and the pull request
that brings the correction adds it to the window. The session wires these
checks anew, so each of its five assertions is seen failing once, in a planted
run of the session, each a branch inside the case that it plants for, so that
a run with none of them registers no planted case (SPEC-0007, P8), as
SPEC-0009 plants its own (SPEC-0009, "Safety"): with `TEST_PLANT_WRITE` a
patch of a label of the MachinePool of `machine-pools` from the frame, which
the end of the session removes, also when a check failed; with
`TEST_PLANT_SECRET_READ` a list of the Secrets of the namespace of
`machine-pools` from the frame; with `TEST_PLANT_SCALE_READ` a GET of the
`scale` subresource of that MachinePool from the frame; with
`TEST_PLANT_V1BETA1_READ` a list of the MachinePools at `v1beta1`; and with
`TEST_PLANT_CONFIG_READ` a GET of the KubeadmConfig of that MachinePool by its
name from the frame while it shows this page. The restricted identity of
SPEC-0004, P23 holds no permission on Secrets, so a read of one would fail the
session; and the check of Safety of the repository,
`src/renderer/read-only.test.ts`, which matches the secret-bearing names of
SPEC-0001, R3.36 wherever the extension reads or declares them, keeps failing
on any of them in the view of the MachinePools; the field of P6 is none of
them. From the second pull request, which brings the bootstrap configs of a
provider among the dependent stores, that check also fails when the module of
the page of the MachinePools, its kinds in `src/renderer/reads/page-stores.ts`
or the kinds and the references of the read of one MachinePool name a
KubeadmConfig kind for a list, the rule that the correction of SPEC-0008 gives
the page of the Machines and the read of one Machine, brought by whichever of
the two is merged first.

## Tests

### Unit

The unit cases of the first two pull requests read the pools of the three
sets that the repository holds, `machine-pools`,
`machine-pool-without-machines` and `no-status`, and objects made in the test
for every state that those sets lack, the states of the set of P12 among
them; the third pull request, which brings that set, adds to the two files of
the views the cases that read its pools from its files, and to
`src/common/status/fixtures.test.ts` its rows.

- `src/common/views/machine-pool-details.test.ts`, with the second pull
  request: the sections from the pools of the three sets and from made-up
  objects. The row Topology of Place, owned and not (P1). The Replicas
  section: the five counters in the cases of P4, a kind named with Machines
  and with none, no
  kind, the infrastructure pool not read, refused and not found, the field of
  a type that is not text, and the read pending, with the tooltip of each
  counter in each case, the tooltip of a field not known saying nothing of
  what the counters copy, and the spinner in the place of the word and of
  the tooltip while the read is pending, never "Not read."; the word of a
  pool at 0 replicas with no Machine and of a pool with no status, in each
  case; N/A for each counter that is not written; and the line of a deleting
  pool. The row Desired with the answer of P7 after the number, and the row
  Ready Nodes of P16 last, on the pool of `machine-pool-without-machines`,
  "0 of 1", the two rows taken from the functions of the first pull request
  whose cases `machine-pool-cells.test.ts` holds. The order of the Status
  section, that of DESIGN.md: the activities and the marks of freshness
  before the issues. What the health rests on in the word of P4, Machines
  and replicas, a pool with Machines whose field is not known in replicas,
  and the spinner while the read is pending. The note of a pool with no
  Machines in its three sentences, and the spinner in its place while the
  read is pending (P4).
  The deprecated conditions of P15: the three `True`, none shown;
  `InfrastructureReady` `False` with its message; `ReplicasReady` `False`; a
  pool with no deprecated block; on a pool with no Machine, after the
  deprecated `Ready`; and on a pool with Machines, which shows no deprecated
  `Ready`, after the notes of the model, the pool of `machine-pools` with its
  `ReplicasReady` `False`, and a made-up pool whose Machines are all `Ready`
  and fewer than asked, Unhealthy with no issue and its `InfrastructureReady`
  `False`. The issues of the infrastructure pool and of the bootstrap config
  after their mark, with a message nested, and none for an object with no
  issue (P15). The Nodes section of P8: no reference, in each of its four
  sentences, a deleting pool, a pool asked 0
  replicas, a pool with no provider ID and a pool with some; one; 20; 21,
  the button "Show 1 more"; 600, the button "Show 500 more", then "Show 80
  more" for the rest; the order of the status kept; a reference with no name.
  The Machines section of P9: the counts worst first; each of the three
  sentences of a pool with no Machine, with the tooltip of the first two, the
  first at 0 replicas saying nothing of an Unknown health, and the third for
  the field of a type that is not text; the spinner in the place of the
  sentence while the read of the infrastructure pool is pending; the count a
  button on the page and in the panel and text in the tree; the kind named
  after the count; the Machines not read; a Machine that carries the label
  of the pool and another controller, left out; a Machine that carries the
  two labels of the pool and no controller at all, left out of the count of
  the section while the
  counters of the pool, as written, count it, the two then differing; a pool
  whose name is longer than 63 characters, its Machines found by their owner
  references. The versions of P5: equal, differing, several reported, none
  reported, none wanted, a version reported with build metadata, which shows
  both, and versions reported out of the order of the project, shown as
  written. The Bootstrap section with a KubeadmConfig, a link to its node
  with no mark on the page and in the panel and with its mark and its issues
  in the tree (P11), and as text with the words of P11 while the Clusters
  are pending, with the spinner, refused, with the message and the
  permission, and when the Cluster of the pool is not found; with a config of
  a provider read and not read, and with
  a user data Secret alone; the flag as Yes, No and
  Unknown. The Infrastructure section the same way, with the tooltip of No,
  which names no release. The Template section with every field set and with
  none, in the formats of P2: Min ready as a duration, each limit and "no
  limit", the limit of the Node deletion with its words when unset, the
  labels and the annotations as `key=value`, a long value truncated, and the
  taints on an object that carries them. The Provider IDs section
  closed and open.
- `src/common/views/machine-pool-cells.test.ts`, with the first pull request:
  each column of the list from the same sets and from made-up objects, the
  N/A of each column with its tooltip, the Replicas cell with its word and
  its line in the cases of P4, the spinner in their place while the read of
  the infrastructure pool is pending, the answer of P7 after the desired and
  the row of P16 in its tooltip, the 0 of the Nodes column and its tooltip
  of the first five names, the Activity never Idle and, for a deleting pool,
  Deleting alone, the Condition Unknown with the note of a pool with no
  Machines, in its three sentences, and of one whose Machines were not read,
  Healthy at 0 replicas, Unknown with no status, the Condition and the
  Status N/A when deleting, with the tooltip of P17, the Status in the word
  of P4, a pool with Machines whose field is not known in replicas, and the
  spinner in the place of the word while the read is pending, the sort orders of the Cluster column, the Replicas, the Nodes, the
  Version, the Activity, the Condition and the Status, and the search words
  of P13: a Node name and a provider ID
  among them, joined once for each version of the pool, and the words of
  state following a Machine of the pool that changes while the pool keeps its
  version, a search by "Unknown" losing the pool once its Machine is read,
  the words of P7 following an item of the topology of its Cluster that
  changes while the pool keeps its version, and those of P16 following the
  field of P6 of its infrastructure pool that changes while the pool keeps
  its version, "Ready Nodes: 0" finding the pool of
  `machine-pool-without-machines` and no pool whose provider keeps Machines.
  The answers of P7: the annotation with a value, with an empty value and
  with `false`; the topology with its item setting the replicas, leaving
  them unset, "no entry of the topology found" in each of its three cases,
  and with the Cluster not read; the annotation and the
  topology together, both answers, the topology first, with the tooltip of
  both; neither; the bounds with both annotations, with one and with none.
  The row Ready Nodes of P16, on a pool whose infrastructure pool names no
  kind: with the three counters of the deprecated block; with a block that
  leaves out `readyReplicas`, read as 0, as the pool of
  `machine-pool-without-machines`, "0 of 1"; with no deprecated block, and
  with no `status.replicas`, N/A each; its tooltip saying that the
  controller counted the Nodes when it last wrote the references and does
  not count again while its count equals Current and the references, so
  that a Node that turned not ready since still counts, never that the
  Nodes are ready now; and the row on no pool of another case of P4. The
  field of P6 set, empty, missing, of a type that is not text, with the
  infrastructure pool not read, and pending, each with its answer.
- `src/common/views/replica-sections.test.ts`, with the second pull request,
  which brings the module (P2): the four groups of rows of P2 for a pool, and
  the same functions given a MachineSet and a MachineDeployment of the
  fixtures, the kinds that SPEC-0009 gives it; the format of each row of the
  template, set and unset, Min ready at 0 among them, a long value of a label
  truncated; and the words of each kind, the unset limit of the Node deletion
  and the taints, on a MachineDeployment, a MachineSet and a pool.
- `src/common/views/tree-cells.test.ts`, added cases, with the second pull
  request: the node of a deleting pool, its Condition and its Status N/A
  with "No health: it is deleting." alone, and a deleting node of another
  kind keeping both sentences (P17); the tooltip of the cell Replicas of the
  node of a pool in the word of P4, with the row of P16 where its
  infrastructure pool names no kind, and its cell Status, `<available> of
  <replicas>` in the word of P4 for a pool with Machines and for one with none
  at 0 replicas, the spinner in the place of the word while its
  infrastructure pool loads ("Changes to the approved specs").
- `src/renderer/api/machine-pool/machine-pool-v1beta2.test.ts`, with the
  first: the model against the schema of the release, every field of the
  fixtures read back as typed, the metadata of the template among them.
- `src/renderer/pages/machine-pools-page-v1beta2.test.tsx`. With the first
  pull request: the page renders the rows of the fixtures in the layout of
  the host, in the default order of P13, opens the drawer of the first pull
  request from the name ("Pull requests"), says the four cases of SPEC-0004,
  P20, the empty state with the sentence on the feature gate and, under a
  search, without it, the refusal, the error of a load that failed and the
  reload after a 410 (SPEC-0004, P19, P25), holds the read of the providers,
  and gives the focus back (SPEC-0004, P13, P15); the dependent stores of
  the page, the infrastructure pools that its pools name among them, each
  store once; and the details of a pool outside the namespaces of the
  filter, which say that its namespace is not selected. With the second:
  the filter by the parameter `cluster`, its empty state with no word of the
  gate, and its chip removed with the mouse and with the keyboard; the
  bootstrap configs of a provider among the dependent stores, and no store of
  the KubeadmConfigs (P11); the details of a pool whose
  namespace the page does not read, by their address, through stores of their
  own, and their end when the pool is deleted.
- `src/renderer/details/machine-pool-details.test.tsx`, with the second: the
  sections from the fixtures, each left out when empty, each inside its
  error boundary; the disclosures with their state and the copy controls;
  the link of the infrastructure pool to the details of the host and that of
  a KubeadmConfig to its node in the tree, never to the details of the host,
  with no read of the KubeadmConfig and no mark of it on the page and in the
  panel (P11); the count of the Machines as a button
  that opens the page of the Machines with `owner` alone, on the page and in
  the panel, and as text in the tree (P9); the shared sections of
  P1 equal between the page, the panel and the tree for the same pool, the
  row Topology among them, and the targets of the links different as P1
  says.
- `src/renderer/pages/machines-page-v1beta2.test.tsx`, added cases, with the
  second: the parameter `owner` with the kind `MachinePool`, its rows, its chip
  beside that of the Cluster, the two filters together, its removal and the
  entries of the history, its empty state, a namespace that the page did not
  read, a value that names no pool, a value of another form, the chip as written
  with no row, as SPEC-0009, P10 has it, and the owner of a Machine of a pool as
  a link to the details of that pool on its page (P3, P14).
- `src/renderer/read-only.test.ts`, the check of Safety: no name of
  SPEC-0001, R3.36 appears in the view of the MachinePools; and, with the
  second pull request, the module of the page of the MachinePools, its kinds
  in `src/renderer/reads/page-stores.ts` and the kinds and the references of
  the read of one MachinePool name no KubeadmConfig kind for a list
  ("Safety"), seen failing once on a kind added for the case.
- `test/pre-review-*.test.ts`: the catalog of the pass ties its new entries
  to the registrations of the page, of its sidebar entry and of the panel in
  the details of the host (SPEC-0007, P5). With the first pull request, which
  registers the page and its entry with no entry of the pass, the two
  registrations are among `PENDING_VIEWS` of
  `e2e/scripts/pre-review-catalog.mts`, as those of the Machines are; with the
  second, which registers the panel, `kubeObjectDetailItems MachinePool
  cluster.x-k8s.io/v1beta2` joins them, as the panel of the Machines is
  listed there (SPEC-0008, "Notes and deviations"); and the cases that list
  the pending registrations, in `test/pre-review-catalog.test.ts` and
  `src/renderer/index.test.tsx`, name them, so that the unit cases of the
  registrations hold on `main` after each pull request. The third pull
  request brings their entries and takes all three out of the list. With
  the second, `test/pre-review-checks.test.ts` gains the cases of the three
  words of `data-capi-opens` that the count of the Machines section (P9),
  the door of the details of a Cluster and the owner of a Machine of a pool
  say ("The pass of SPEC-0007"), each judged right on what it opens and
  wrong on another page, another parameter or other details.

### In Freelens, on the definitions and the fixtures

A session of its own walks the page on the cluster of the definitions
(TESTING.md, "The fixtures"), with the namespaces of every state selected: the
rows of every fixture set that holds a MachinePool, with their Cluster,
Replicas, Nodes, Version, Activity, Condition and Status as the model and the
cells say, in the default order; the search by a Node name, by a provider ID
and by "Unknown"; the filter by Cluster from the details of a Cluster and
back, removed by the mouse and by the keyboard; the details of the pool of
`machine-pools`, with its counters in Machines, the count of its Machines and
the page of the Machines that the count opens, filtered, with its chip, and
back; those of the pool of `machine-pool-without-machines`, with its health
Unknown, its note, the deprecated `Ready`, its counters in replicas, the row
Ready Nodes "0 of 1" with the label "deprecated" (P16) and the sentence of a
provider that keeps no Machines; those of the pool of
`no-status`; those of each pool of the set of P12, among them the pool whose
provider keeps Machines and has made none, with its counters in Machines, at
0 beside its Current, and "None yet", and the answers of the topology on the
row Desired, "not set by the topology" and "no entry of the topology
found"; the issues of an
infrastructure pool that is not ready, after its mark, on the pool that is
provisioning (P15); the link of the infrastructure pool, which opens the
details of the host of its DevMachinePool over those of the extension, and
the link of the KubeadmConfig, which opens its node in the tree (P11); the
panel in the details of the host; the same pool
from the tree, with the shared sections equal (P1); and the details of a pool
of a namespace that the filter does not select, opened by their address, and
what they show once that pool is deleted. That pool is none of the fixtures:
their pools carry the finalizer of the controller
(`integration/fixtures/machine-pools/machinepool.yaml:5-6`), which nothing
removes on a cluster that runs no controller, so a delete would leave one
terminating, and every session fails when an object of the fixtures has
another version after it than before (TESTING.md, "What each session checks").
The session makes it through the scripts, a MachinePool with no finalizer in a
namespace of its own that the filter does not select, as the session of the tree
makes its Machine, deletes it through the scripts, checks that it is gone, and
deletes the namespace at its end, also when a check failed. The session
fails at its start, saying so, when the fixtures were applied more than 25
minutes before it, and accepts each tone that a mark may take within that
window (P12).

The restricted identity, in cases of its own: the MachinePools refused in the
namespace of `machine-pools`, the list said once with the permission; the
Machines refused, each row Unknown with the note that they were not read, its
counters in the word that its infrastructure pool gives them, and the
Machines section "Not read."; the Clusters refused, the Cluster column as
text, the row Desired "Not read." and, in the details of the pool of
`machine-pools`, the reference to its KubeadmConfig as text with the words of
P11, the message of the answer and the permission; the definition of the
DevMachinePools refused, the infrastructure pool as text with why, the
counters in replicas with "Not read." in their tooltip and, on the pool of
`machine-pool-without-machines`, which has no Machine, the third sentence of
P9 (SPEC-0004, S2); the read of the providers refused, the mark Not known.
And the requests of the frame, by the assertions of "Safety": none a write,
none a Secret, none `v1beta1`, none the `scale` subresource, and none of any
verb for `kubeadmconfigs` while the frame shows this page or the details of
the host of a MachinePool, with the five planted runs of "Safety", each seen
failing on its own assertion.

**P12.** Proposed: a fixture set of its own, `machine-pool-states`, written
by hand as `machine-pool-without-machines` is (TESTING.md, "The fixtures"),
for the states of a MachinePool that no set holds. It starts, as that set
does, from the set of `machine-pools`, a Cluster with a managed topology, its
class and its control plane, in the namespace `freelens-capi-pool-states`,
with its Cluster `freelens-capi-pool-states`, as that set has
`freelens-capi-pool-without-machines` for both
(`integration/fixtures/machine-pool-without-machines/cluster.yaml`), without
the pool of that set and its Machine, and holds eight pools, each with its
infrastructure pool and, where it names one, its bootstrap config. For each
pool the list says whether its infrastructure pool sets
`status.infrastructureMachineKind`, which seven do not and one does, the
deprecated count of ready replicas, which the phase compares with
`spec.replicas` (fact 11), and the phase that follows. Every pool but the
one that is provisioning has `status.initialization.bootstrapDataSecretCreated`
and `infrastructureProvisioned` `true`, without which no phase but `Pending`,
`Provisioning`, `Provisioned` and `Deleting` is written
(core/reconcilers/machinepool/machinepool_controller_phases.go:53-99), and
its infrastructure pool `status.ready` `true` with `Ready` `True`, as the
DevMachinePool of `machine-pools` has them
(`integration/fixtures/machine-pools/devmachinepool.yaml`). The first and the
third pool carry the labels of a topology and have an item each in
`spec.topology.workers.machinePools` of their Cluster, which holds no other
item; the deleting pool carries the labels and has no item; the five others
carry no label of a topology, so their row Topology says "Not managed by a
topology":

- one that scales up, owned by the topology, whose item sets `replicas` to
  5, "set by the topology of its Cluster": no kind; `spec.replicas` 5,
  `status.replicas` 3, three provider IDs and three node references; the
  deprecated count 3, so the phase `ScalingUp`; Ready and Available 3 and Up
  to date 5, the copies of fact 6;
- one whose replicas are set outside Cluster API: no kind; the annotation
  `cluster.x-k8s.io/replicas-managed-by` with a value, both annotations of
  the bounds, `spec.replicas` 3, `status.replicas` 4, four provider IDs and
  four node references; the deprecated count 4, so the phase `Scaling`;
  Ready and Available 4 and Up to date 3, the copies of fact 6
  (core/reconcilers/machinepool/machinepool_controller_status.go:52-56);
- one that reports two versions, owned by the topology, whose item leaves
  `replicas` unset, "not set by the topology": no kind; 2 of 2, the
  deprecated count 2, the phase `Running`; Ready, Available and Up to date
  2, the copies of fact 6; `status.versions` with one
  replica at a version older than the one wanted and one at it;
- one with 30 instances, 30 provider IDs and 30 node references, for the
  disclosures of P8: no kind; `spec.replicas` 30 and `status.replicas` 30;
  the deprecated count 30, so the phase `Running`, which needs
  `spec.replicas` equal to it
  (core/reconcilers/machinepool/machinepool_controller_phases.go:75-77);
  Ready, Available and Up to date 30, the copies of fact 6;
- one that is deleting, which carries the labels of a topology whose item is
  no longer among those of its Cluster, "no entry of the topology found": no
  kind; a deletion
  timestamp, the counters, the versions and the node references that it had,
  2 of 2, Ready, Available and Up to date 2, the copies of fact 6, and the
  phase `Deleting`;
- one that is paused by its own annotation, `Paused` `True`: no kind; 1 of
  1, the deprecated count 1, the phase `Running`, as it was before the pause;
  Ready, Available and Up to date 1, the copies of fact 6;
- one that is provisioning, with a user data Secret and no bootstrap config:
  `spec.replicas` 1, above 0 as the activity Provisioning of a pool with no
  Machines asks (`src/common/status/activity.ts:990-1003`); its
  infrastructure pool not ready, `status.ready` `false` and `Ready` `False`
  with the reason `NotReady` of the development provider
  (test/infrastructure/docker/api/v1beta2/devmachinepool_types.go:44-45) and
  the message "Waiting for the instances of the pool", written for the set,
  and no kind; no provider ID, no node reference, no `status.replicas`, and
  the counters as the controller writes them once it has loaded the
  infrastructure pool, `upToDateReplicas` 1, the copy of `spec.replicas`, and
  no `readyReplicas` and no `availableReplicas`, the copies of the missing
  `status.replicas`
  (core/reconcilers/machinepool/machinepool_controller_phases.go:277-278;
  core/reconcilers/machinepool/machinepool_controller_status.go:35-38,
  52-56); `status.initialization.bootstrapDataSecretCreated` `true` and
  `infrastructureProvisioned` `false`, so the phase `Provisioning`; its
  deprecated `InfrastructureReady` `False` with the reason and the message of
  that `Ready`, which the controller mirrors
  (core/reconcilers/machinepool/machinepool_controller_phases.go:292-295;
  P15); its deprecated `Ready` `False` with the same reason and message,
  the summary that the controller writes at each reconcile of
  `BootstrapReady`, `True` for a user data Secret, `InfrastructureReady` and
  `ReplicasReady`, not written yet, which takes the reason and the message of
  the first condition that is `False`
  (core/reconcilers/machinepool/machinepool_controller.go:185-192;
  core/reconcilers/machinepool/machinepool_controller_phases.go:242;
  util/conditions/deprecated/v1beta1/merge.go:66-82); and no deprecated
  counter, since the controller writes none while the pool lists no provider
  ID (fact 7);
- one whose provider keeps Machines and has made none: its infrastructure
  pool sets `status.infrastructureMachineKind` to `DevMachine`, and the set
  holds no Machine and no DevMachine of it; `spec.replicas` 2,
  `status.replicas` 2, Ready, Available and Up to date 0, no
  `status.versions`, two provider IDs and two node references; the
  deprecated count 2, so the phase `Running`, where nothing says its health
  (fact 6; P4; the second sentence of P9).

The counters of the workers of its Cluster sum those of its pools, as the
project sums them (SPEC-0001, R2.13). The pool that is deleting is applied as
the deleting objects of the other sets are: the scripts apply it, write its
status, then delete it, the finalizer of the project and that of the scripts
hold it, and the API server writes the time of its deletion at the moment of
the run (TESTING.md, "On the first tier").

The set is applied with every state, `pnpm e2e:fixtures:up all`, so it
changes more than this view, and the third pull request brings all of it
together: the row of its Cluster in the session of the Clusters; the tree of
its Cluster in `tree-expectations.ts`; the numbers of the overview, its
Clusters that need a look and what is changing in `overview-expectations.ts`,
which gain one Cluster, one control plane with its Machine, one ClusterClass
and eight MachinePools; the rows of the set in the table of SPEC-0003, "The
fixtures of SPEC-0002 give these results", with
`src/common/status/fixtures.test.ts`; the namespaces of the walk of the pass
and the entries of its catalog (`e2e/scripts/pre-review-catalog.mts`); the
table of the sets of TESTING.md; and `pnpm e2e:fixtures:check`, which applies
the set and reads it back. Its deletion is of the moment of the apply, as
that of `deleting` is, while the Scaling up and the Provisioning of its pools
have no start, which the model counts as past their threshold, so that they
read in the tone of a warning at any time (`src/common/status/activity.ts:82-84,
990-1003, 1028-1030`). So the tones that the sessions expect of its pools hold
within the windows that the sessions already keep: 10 minutes after the apply
for the overview, which a sequencer of its own runs first
(`vitest.integration.config.ts:21-29`), and 25 for the Clusters and the tree,
which accept each tone within and past each threshold
(`integration/__tests__/tree-expectations.ts:642-643, 657, 664-675`;
SPEC-0003, P31). The session of this view keeps the window of the Clusters
and of the tree, not that of the overview: Vitest runs it, as every file but
the overview, in no set order (AGENTS.md, "Workflows"), in a step of the
tests of 25 minutes, the window of the marks of the fixtures (TESTING.md,
"Continuous integration"), so a window of 10 minutes would fail it at random
in CI. Its expectations accept each tone that a mark of its pools may take
within 25 minutes of the apply, an activity in flight in the tone of progress
or of a warning and Deleting terminated or a warning, from the same
functions of `tree-expectations.ts`, and it fails at its start, saying so,
when the fixtures were applied more than 25 minutes before it.

The sets of SPEC-0002 hold three pools: one with a Machine that is not ready,
one with no Machines and its counters equal, and one with no status
(`integration/fixtures/machine-pools/machinepool.yaml`;
`integration/fixtures/machine-pool-without-machines/machinepool.yaml`;
`integration/fixtures/no-status/machinepool.yaml`). SPEC-0003 left a pool
that scales and one that is provisioning out of the sets as not needed by the
views of M1 (SPEC-0003, "Notes and deviations"); this view shows both. The
development provider keeps Machines for its pools (fact 8), so no capture
gives a pool without them, and a scale, a deletion and a provisioning are
states that a capture would have to catch in flight: the set is written by
hand, from facts 5 to 13, as synthetic objects (AGENTS.md, "Safety rules").
It follows the rules of the fixtures of SPEC-0002. Without it P5, two
answers of P7, the disclosures of P8, the second sentence of P9 with the
counters of P4 that go with it, the issues of P15 and the states Scaling up,
Paused, Deleting and Provisioning of a pool are shown by no fixture and
proven by no session.

### With the real project

On the demo cluster of SPEC-0002, with Freelens dev at `v2.1.0` (SPEC-0004,
P33), whose workload cluster `freelens-capi-mp` has one MachinePool of one
replica, with a Machine, since the development provider keeps them, and a
Node that never becomes ready (TESTING.md, "The real project"), a session of
the real tier, which writes nothing until its last step:

- the row of the pool against what the scripts read of it with `kubectl get
  machinepools` and a jsonpath: `spec.replicas`, the four counters of the
  status, `spec.template.spec.version` and the names of `status.nodeRefs`,
  each side read again until they agree, five minutes at most;
- the Machines section against `clusterctl describe cluster
  freelens-capi-mp`, run by the scripts with the pinned clusterctl and the
  flags that give every object a row (`TREE_FLAGS` of
  `real-project-checks.ts`): the Machines under the row of the pool are those
  that the count of the section counts and that the page of the Machines
  lists under the chip (SPEC-0001, R4.11); and the kind after the count
  against `status.infrastructureMachineKind` of the DevMachinePool, read by
  the scripts with `kubectl get` and a jsonpath;
- the health of the pool, Unhealthy with the issue of its Machine, as the
  status model reads the same objects (SPEC-0003, "The fixtures of SPEC-0002
  give these results");
- last, a scale through the scripts, which set the replicas of the pool in
  the topology of the Cluster to 2. The step asserts what stays, not what
  passes: the view, with no reload, and the scripts, with `kubectl get` and a
  jsonpath, each read `spec.replicas`, `status.replicas`, the names of
  `status.nodeRefs` and the Machines of the pool again until both say 2, 2,
  two node references and two Machines and agree on their names, five
  minutes at most; the row Desired says "set by the topology of its Cluster"
  with the new number. Scaling up is a state of seconds on the development
  provider, so the step does not wait for it, and does not compare it with a
  read of the scripts, since the view reads through the watched stores of the
  host (SPEC-0004, P19) and may hold the pool from before or after a read of
  `kubectl get`. Current shows only in the tooltip of the Replicas cell, which
  needs a hover, so at each of its reads of the row the step hovers that
  cell first, then reads the text of the Activity cell and the open tooltip
  in one call in the page, which runs as one task, so that no answer of a
  watch changes the page between the two reads; it checks Scaling up when,
  and only when, Current is below Desired in that tooltip, as the model reads
  the object that the view holds (SPEC-0003, P20;
  `src/common/status/activity.ts:1005-1031`), and records whether it met a
  read with Current below Desired. At its end, also
  when a check failed, the step sets the replicas back to 1 and waits, ten
  minutes at most, until both sides read one replica, one Machine that is
  not deleting and one node reference, and no Machine and no DevMachine of
  the pool is left deleting. The scripts write to the kind cluster of the
  test environment alone (AGENTS.md, "Safety rules"), and this write to
  `freelens-capi-mp` makes two texts untrue that the third pull request
  corrects: the comment of the step of the sessions of the real tier, which
  says that they write only a label on `freelens-capi-md` and the
  definitions of Sveltos (`.github/workflows/test-environment.yaml:470-472`),
  and the bullets of TESTING.md, "What each session checks", that say what the
  sessions of the real tier write. The step waits 15
  minutes at most, 5 for the scale and 10 for the way back, inside the step
  of the sessions of the real tier, which runs under a limit of 40 minutes
  (`.github/workflows/test-environment.yaml:477`; TESTING.md, "Continuous
  integration"); the whole job of the real project, its setup and the build
  of Freelens dev included, took 22 minutes when its sessions waited their
  polls (TESTING.md, "Continuous integration"). The same step holds the
  session of the rollout of SPEC-0009, whose wait that spec sets from a
  measure made before its pull request, raising the limit when the session
  does not fit (SPEC-0009, "With the real project"), so the limit is held
  against the worst case of both: the third pull request records in
  TESTING.md the duration of the sessions of the real tier with this step in
  CI, and with the session of SPEC-0009 when it is on `main`, and raises the
  limit there, with its reason, when they come within 5 minutes of it once
  the 15 minutes of this step and the wait of that session are counted at
  their worst.

No other session of the real tier is disturbed by the step. Vitest runs the
files one at a time, so none reads the project while the step writes; the
step ends only once the pool is back at one replica, one Machine and one
node reference; and each of the others compares what it shows with what the
tools of the project say at the moment of its own read, under no name fixed
in advance: the scale may leave another Machine and another Node than those
that it found, with the same health, since no Node of that Cluster becomes
ready (TESTING.md, "The real project" and "What each session checks"). A run
that is killed inside the step leaves the pool at 2 replicas, a state that those
sessions read and compare as they do any other.

### Manual verification

At the review of M2, in the app, on the demo cluster: the three tasks of the
design, each from the sidebar, the details and the filter by Cluster; from the
details of the pool to its Machines on their page and back; a scale of the
pool made with `kubectl` on the topology, and what the list and the details
say while it runs; the same pool from the tree. Later, the recorded result:
date, role, outcome.

### The pass of SPEC-0007

The catalog of the walk (SPEC-0007, P5) gains, on the cluster of the
definitions: the sidebar entry "Machine Pools"; the page with the namespaces
of every state, and with the filter by Cluster; the details of the pools of
`machine-pools`, of `machine-pool-without-machines`, of `no-status` and of
each pool of the set of P12, the Nodes section open on the pool of 30; the
panel in the details of the host of one pool; the node of a pool in the tree
with its shared sections; and the page of the Machines under the chip of a
pool. On the demo cluster: the page in `default` and the details of the pool
of `freelens-capi-mp`. Each in a dark and in a light theme, with the rules of
the walk that a list and the details of a kind take (SPEC-0007, P5 to P11).
Until the third pull request brings them, the page, its sidebar entry and,
from the second pull request, the panel in the details of the host are
listed as pending in the catalog, as SPEC-0008 listed those of the Machines
(SPEC-0008, "Notes and deviations").

The walk follows every reference of the details, on `healthy` and `deleting`
and on the demo, where `freelens-capi-mp` holds a MachinePool, and fails on a
button whose attribute `data-capi-opens` (SPEC-0007, P10) says a word that it
does not know (`e2e/scripts/pre-review-checks.mts`). The buttons that this
view adds say three words of the one grammar of SPEC-0009, P10, which states
each word, its value and what the walk expects after the click:
`machine-pool`, the owner of a Machine of a pool and a name in a message
(P14); `machine-pools`, the door "n MachinePools" of the details of a
Cluster; and `owner`, the count of the Machines section (P9), with the value
of P3. The second pull request, which brings the three buttons, teaches the
walk the three words, with their unit cases, as that rule asks; the doors of
SPEC-0009 say `owner` too, from its sixth pull request, which follows this
spec's second ("Pull requests"). The words grow the list of SPEC-0007, P10
("Changes to the approved specs").

The set of P12 is a state of its own, so the places of the walk that open
every state, the details and the tree of the Cluster of each state
(`e2e/scripts/pre-review-catalog.mts`), gain its Cluster, and the walk gains
the entries above, inside the 13 minutes that its places share and the 25 of
the step of the tests (TESTING.md, "The walk of the pass before a milestone
review", "Continuous integration"). The third pull request, which brings both,
reads the time of each place in the run of its integration tests and, when a
place no longer fits its share, raises the 13 minutes and the limit of the
step, `timeout 1500`, together, and TESTING.md records the measure and both
limits, as SPEC-0009 does for its set (SPEC-0009, P14). The page of
the Machines is itself pending in the catalog until the third pull request
of SPEC-0008, and the cases of the registrations fail on an entry of a
pending registration (`e2e/scripts/pre-review-catalog.mts:1044-1059`), so the
entry of the page of the Machines under the chip of a pool comes with
whichever of the two third pull requests is merged second: with this spec's
third when the third of SPEC-0008 is on `main` before it, and otherwise with
the third of SPEC-0008, which then adds it. Neither waits for the other.

## Pull requests

Three, as the views of M1 and the Machines came (ROADMAP.md, M1, M2). With
the seven of SPEC-0009, which land beside them (SPEC-0009, "Pull requests"):
the first of this spec gives `MachineTemplateSpec` its metadata, and the
second brings the module of P2 and the parameter `owner` of the page of the
Machines (SPEC-0009, P10; P3); the second of SPEC-0009 follows the first of
this spec, and the fourth and the sixth of SPEC-0009 follow the second; no
pull request of this spec follows one of SPEC-0009, and the others of the two
specs land in any order. Each pull request of the two specs adds and takes
out its own registrations of `PENDING_VIEWS` alone, and teaches the walk the
words of `data-capi-opens` of the buttons that it adds (SPEC-0009, P10). The
third of this spec and the first and the seventh of SPEC-0009 each measure
the step of the integration tests on `main` as it stands when they are
merged, and raise the limit that they find there, never a lower one.

1. The model of MachinePool with the shared types, the metadata of
   `MachineTemplateSpec` among them, which the second of SPEC-0009 then finds,
   the page with its
   parameter `details` alone, its sidebar entry (P10), the list with its
   columns, sorts and search (P4, P5, P13), the field of P6, which the cells
   read, the answers of P7 and the row of P16, which the tooltip of the
   Replicas cell and the search show, each from its function of
   `machine-pool-cells.ts`, the N/A of a deleting pool in the list (P17), the
   reads of the page, the Clusters, the Machines, the health checks, the
   infrastructure pools that its pools name and the read of the providers,
   the states that are not the happy one, with the row of the README,
   "Supported APIs", its "Permissions" for what this pull request reads,
   AGENTS.md, ARCHITECTURE.md and DESIGN.md, "Navigation", the words of
   the list and "The status model in lists and details", for the word of P4
   in the Status cell, and the page and its sidebar entry among the pending
   registrations of `PENDING_VIEWS` of `e2e/scripts/pre-review-catalog.mts`,
   since they have no entry of the pass yet, with the cases that list them
   (`e2e/scripts/pre-review-catalog.mts:1044-1059`; "The pass of
   SPEC-0007"). The name of a row opens the drawer that the first pull
   request of the Machines opened (SPEC-0008, "Notes and deviations", "What
   the name of a row opens"): the `Drawer` of the host titled "MachinePool:
   <name>", with the metadata of the host, the owners as text and the Status
   section from the row of the page alone, so that the parameter, the button
   of the name and the focus given back come with the page, and the second
   pull request replaces the body and not the shell; the details of a pool
   outside the namespaces of the filter say that its namespace is not
   selected, until the second brings their stores. It waits for nothing: the
   first and the second pull requests of SPEC-0008, on which it builds, are
   on `main`.
2. The details, the shared sections in the three places (P1) and the module of
   P2, which the fourth pull request of SPEC-0009 then calls, with the Replicas,
   the Nodes, the Machines, the versions, the two references, the template and
   the provider IDs (P8, P9, P11, P15), the rows of P7 and of P16 in the
   Replicas section, from the functions of the first, the node of a pool in the
   tree with the word of P4 in its cell Status and in the tooltip of its cell
   Replicas, the row of P16 there and the N/A of P17, the bootstrap configs of a
   provider among the dependent stores, and no KubeadmConfig, with their row of
   the README, "Permissions" ("Scope"), and the rule of the check of Safety that
   the modules of the page and of the read of one pool name no KubeadmConfig
   kind for a list, unless the correction of SPEC-0008 brought the rule before
   ("Safety"), the panel in the details of the host among the pending
   registrations of `PENDING_VIEWS`, with the cases that list them, the three
   words of `data-capi-opens` that its buttons say and the walk that judges
   them, with their unit cases ("The pass of SPEC-0007"), the parameter
   `cluster` with its chip and the door "n MachinePools" of the details of a
   Cluster that opens it, the stores of the details outside the filter, the
   parameter `owner` of the page of the Machines with its kind `MachinePool`,
   its chip and its states of SPEC-0009, P10 and P15 (P3), to which the sixth of
   SPEC-0009 then adds its two kinds, where a reference to a pool goes (P14),
   and DESIGN.md, "Words" and "An address for the details", the parameter
   `owner` among them. It builds on the second pull request of SPEC-0008, on
   `main`, which brought what it applies: the shared sections of a Machine and
   the place where `object-details.tsx` renders them, the parameter `cluster`
   with its chip in the header of a list, the stores of a view outside the
   filter, and the owners of a Machine, the MachinePools among them, as
   dependent stores of the page of the Machines (SPEC-0008, "Notes and
   deviations"). It follows no pull request of SPEC-0009.
3. The sessions in Freelens, the fixture set of P12 with everything that it
   changes, the cases of the unit tests that read it, the session on the real
   project, the pass of SPEC-0007 with the new entries, which take the page,
   its sidebar entry and the panel out of `PENDING_VIEWS`, TESTING.md and
   TRY-IT.md, the comment of the step of the sessions of the real tier in
   `.github/workflows/test-environment.yaml` and TESTING.md, "What each session
   writes", for the write of the step of the scale ("With the real project"),
   and the
   roadmap row Done. It follows the second, and not the third of SPEC-0008:
   the entry of the page of the Machines under the chip of a pool comes with
   the one of the two that is merged second ("The pass of SPEC-0007"). The
   limit of the step of the sessions of the real tier is held against the
   worst case of the scale and of the rollout of SPEC-0009, whichever of this
   pull request and the seventh of SPEC-0009 lands second measuring both
   ("With the real project").

## Changes to the approved specs

- SPEC-0004, P1: the model of MachinePool of `context-models.ts` is replaced
  by the model of this view; the status model reads the same fields through
  it. `MachineTemplateSpec` of `src/renderer/api/types.ts` gains the metadata
  of the template, with the first pull request, for SPEC-0009 too.
- SPEC-0004, P3, SPEC-0005, P6, and SPEC-0008, P8: the kinds of the providers
  that a page reads as dependent stores include, for this page, the
  infrastructure pools and the bootstrap configs of a provider that its pools
  name, and no KubeadmConfig (P11); of these objects the page reads, beyond
  their names and their presence, which is all that SPEC-0008, P8 reads of
  the objects of a provider that the Machines name, their status as the
  status model reads an object of a provider (SPEC-0003, P15), for their mark
  and their issues in the details (P15); and of an infrastructure pool the
  view reads one field more than the status model does,
  `status.infrastructureMachineKind`, as the maintainer decided on 2026-12-08
  (P6).
- SPEC-0004, P18: a reference to a KubeadmConfig from this page and its
  panel is a link to its node in the tree whether or not the view read its
  target, since neither reads the kind, as the maintainer decided on
  2026-12-08 (P11), as SPEC-0009, P12 has it for a KubeadmConfigTemplate;
  DESIGN.md, "Departures from the kit" and "Links to the objects of
  providers" record it, from the second pull request.
- SPEC-0004, "The details", 3, and P17, as SPEC-0008 and SPEC-0009 changed
  them, and SPEC-0005, P5: the row "List" of the Workers of the details of a
  Cluster gains the door "n MachinePools" to this page with the filter by
  Cluster, after the doors of SPEC-0009, P5 and by their rule; the rows of the
  workers keep their links to the tree.
- SPEC-0005, P17: the details of the node of a MachinePool render the shared
  sections of P1 in the place of the facts of the node, so that they gain
  what those sections add, and the row Topology after the rows of Place of
  the node (P1); and the counters of
  the node of a pool, in those details and in the tooltip of its cell
  Replicas, take the word of P4 from the infrastructure pool of the pool,
  which the tree reads as a node, where the tree words them in Machines
  today whatever the pool. In those details the note of a pool with no
  Machines takes the three sentences of P4, and the count of the Machines
  section is text (P9); the counters of a pool whose infrastructure pool
  names no kind gain the row of P16, there and in the tooltip of its cell
  Replicas, as the list cell does (P16). The Status section,
  which is shared, keeps the order of DESIGN.md there and gains the
  deprecated conditions of P15 on every pool. The Status cell of the node in
  the tree, the remark of the page of the Clusters, the details of a Cluster and
  the "Why" of the overview keep the one sentence that they have
  (`src/common/views/cluster-details.ts:318-319`;
  `src/common/views/cluster-cells.ts:139`;
  `src/common/views/overview-reasons.ts:133-137`), which says of the
  counters of a pool whose provider keeps Machines and has made none what
  the field denies: whether they take the three sentences too was left to the
  review of M2, and they do not (answered on 2026-12-28, "Notes and
  deviations"). The counters of the workers of a
  Cluster, on the page of the Clusters and in its details, do not change:
  they sum Machines and pools as the project sums them (SPEC-0001, R2.13),
  and keep the note of the pools of unknown health (SPEC-0004, P12).
- SPEC-0005, P10, the row of a MachinePool in the table of the cell Status,
  `<available> of <replicas> Machines available` for a pool with Machines or
  with none at 0 replicas: the word is that of P4, Machines or replicas by
  the field of P6 of its infrastructure pool, which the tree reads as a node,
  and the spinner of the host in its place while that read is pending; the
  sentence of a pool with no Machine that is asked replicas does not change
  (P4).
- SPEC-0005, P10 and its "Notes and deviations", the cells Condition and
  Status of an object that is deleting, and DESIGN.md, "Words", an object
  that is deleting "with the stage of its deletion in its details": for a
  MachinePool, which has no stage, the tree says "No health: it is
  deleting." alone, and the list "No health: the MachinePool is deleting"
  (P17). Every other kind keeps the sentence of the stage.
- SPEC-0008, "The page and its sidebar entry", SPEC-0008, P2, which gave the
  page one filter, and DESIGN.md, "Navigation", "An address for the details":
  the page of the Machines gains the parameter `owner` that SPEC-0009, P10
  gives it, with the kind `MachinePool` (P3), the change of SPEC-0008, P2 that
  SPEC-0009 lists, which the second pull request of this spec brings to
  `main`, and to which the sixth of SPEC-0009 adds its two kinds ("Pull
  requests"). SPEC-0008,
  "The details", 1 and 3: the owner of a Machine that is a MachinePool opens the
  details of that pool on this page, from the page of the Machines and its
  panel; in the tree it keeps its node (P14).
- SPEC-0008, "The details", 8, P8 and its session, for the KubeadmConfig of a
  Machine: not changed by this spec.
  They send the KubeadmConfig of a Machine to the details of the host and
  list the kind among the dependent stores of the page of the Machines; a pull
  request of its own corrects them by the decision of the maintainer of
  2026-12-08 that P11 applies to a pool.
- SPEC-0008, P10: applied, with no change: the root entry gains the child at 60,
  after those of SPEC-0009 at 40 and 50. DESIGN.md, "Navigation", "The sidebar"
  and "An address for the details": the MachinePools have the page of their
  kind. DESIGN.md, "Words": the words of this view, and the counters of a pool,
  Machines or replicas by the field of P6 and the spinner while its read is
  pending (P4, P6), beside those of a control plane.
- DESIGN.md, "The status model in lists and details": the Status cell of a
  MachinePool with Machines, or with none at 0 replicas, in the list and in
  the tree, and the Status section of its details, say `<available> of
  <replicas>` in the word of P4, Machines where its infrastructure pool names
  a kind and replicas where it names none or the view does not know it, so
  that a pool with Machines whose field the view does not know reads
  replicas, with the spinner of the host in the place of the word while that
  read is pending, where that section says Machines for every such pool
  (P4); from the first pull request, for the list.
- SPEC-0001, A2 and A5, and SPEC-0003, P10: of `status.deprecated` of a
  MachinePool the views show, beside the `Ready` that P10 shows and the
  failure fields, the three conditions that it sums, when they are `False`
  (P15), and, for a pool whose infrastructure pool names no kind, its three
  counters of the readiness of its Nodes (P16), each with the label
  "deprecated". No rule of the model reads them.
- SPEC-0006, P7: the filter by state of this list is its search on the words
  of the state columns (P13); the buttons of the overview stay. SPEC-0006,
  "Scope" and P4: not changed. The card "MachinePools" of the overview keeps
  its door to the Clusters that hold a pool that needs a look, though the
  list that SPEC-0006 waited for now exists ("Scope"); where the cards go was
  left to the review of M2, and they stay, each with a second door to that list
  (answered on 2026-12-28, "Notes and deviations"). The numbers of the
  overview and its expectations gain the set of P12.
- SPEC-0007: the pass gains the entries of "The pass of SPEC-0007", and the
  restricted session walks the view. SPEC-0007, P10: the list of the words
  of the attribute `data-capi-opens` of a button of the details grows by
  three, `machine-pool`, `machine-pools` and `owner`, in the grammar of
  SPEC-0009, P10, which SPEC-0009 lists with its own words under its
  "Changes to the approved specs", and which the walk judges from the second
  pull request ("The pass of SPEC-0007").
- SPEC-0003: no rule changes. The view reads the health, the activity, the
  tone and the freshness of a pool from the model alone, and the field of P6
  explains an Unknown that the model gives; it gives no health of its own.
  Its table "The fixtures of SPEC-0002 give these results" gains the rows of
  the set of P12, with `src/common/status/fixtures.test.ts`. SPEC-0003, P4 is
  not changed by this spec: the weight of `MachinesUpToDate` on a MachinePool
  came with the amendment of SPEC-0003 of 2026-12-26 ("The details", 12).
- SPEC-0002 and TESTING.md, "The fixtures": the set of P12, a second set
  written by hand, with what it changes in the sessions (P12).

## Notes and deviations

Filled during implementation. The rules proposed here:

- **P1**: the shared sections of the details of a MachinePool in the page,
  the host and the tree, and its row Topology in Place, as SPEC-0009, P7
  places the rows of Place that are the object's own.
- **P2**: one module for what the details of a kind with replicas share, four
  groups of rows, one format of the rows of the template with the words of
  each kind where the kinds differ, and one layout, Replicas, Versions and
  Template, which SPEC-0009 takes, brought by the second pull request.
- **P3**: the parameter `owner` of SPEC-0009, P10 with the kind
  `MachinePool`: its value, what it lists, its chip and its words, brought
  to the page of the Machines by the second pull request, with the word
  `owner` of `data-capi-opens`.
- **P4**: the Replicas cell, the word and the tooltip of the counters of a
  pool, Machines or replicas, from the field of its infrastructure pool and
  never from the Machines read, the spinner while that read is pending, the
  three sentences of the note of a pool with no Machines, and the Nodes
  column.
- **P5**: the Version column with the versions reported, and no mark of
  `UpToDate`; for every kind with replicas, which SPEC-0009, P3 cites, the
  versions reported in the order of the status, which the project computes
  the lowest first, never sorted again, two versions compared by their text,
  and the rows sorted by the version wanted.
- **P6**: the one field of the contract of an infrastructure pool that the
  view reads, `status.infrastructureMachineKind`, as the maintainer decided on
  2026-12-08, and its four answers, a kind, no kind, pending and not known.
- **P7**: who sets the replicas, on the row Desired, in the words of
  SPEC-0009, P8 and the answer of a pool alone, both with the topology first
  when the pool carries the annotation and the labels of a topology, and the
  bounds of an autoscaler.
- **P8**: the Nodes and the provider IDs, 20 at first and up to 500 more at
  each press, "Show <n> more" with the number that the press adds, as text,
  and the four sentences of a pool with no Node reference.
- **P9**: the Machines section, its counts, its door on the page and in the
  panel, which sets `owner` alone, text in the tree, and the three sentences
  of a pool with no Machine.
- **P10**: the sidebar entry "Machine Pools", a child of the root at 60.
- **P11**: where the bootstrap config of a pool opens, a KubeadmConfig in the
  tree and never in the details of the host, with no read of it, as the
  maintainer decided on 2026-12-08, and text, with why, while the view does
  not know the Cluster of the pool.
- **P12**: the fixture set `machine-pool-states`, written by hand, eight
  pools in `freelens-capi-pool-states`, with what it changes in the other
  sessions, and the window of 25 minutes of the session of this view.
- **P13**: the search words, the Nodes and the provider IDs among them, those
  of state, of who sets the replicas and of the row of P16 made at each
  call, and the default sort by the Cluster column.
- **P14**: where a reference to a MachinePool goes, the details of the pool
  on this page, by SPEC-0009, P11.
- **P15**: why not all the replicas asked: the issues of the infrastructure
  pool and of the bootstrap config in their sections, and the deprecated
  conditions that `Ready` sums, when `False`, on every pool.
- **P16**: the row Ready Nodes, from the deprecated counters of the readiness
  of the Nodes, for a pool whose infrastructure pool names no kind, in the
  details and in the tooltip of the Replicas cell of the list and of the
  tree, with the words that the controller does not count again while its
  count equals Current and the references.
- **P17**: the N/A of the cells Condition and Status of a deleting pool, with
  no sentence of a stage, in the list and in the tree.

Decided by the maintainer on 2026-12-08, on the exception that the first
draft proposed in P6: the view reads, of the infrastructure pool of a provider
that a MachinePool names, `status.infrastructureMachineKind`, and that field
alone, to tell whether the provider keeps Machines for the pool, an exception
to what the extension reads of the objects of a provider, as the one decided
for the TenantControlPlanes of SPEC-0028, P16; nothing wider.

Decided by the maintainer on 2026-12-08: a KubeadmConfig, the bootstrap object
of a Machine or of a MachinePool, opens its node in the tree of its Cluster
from every view, and never the details of the host, and SPEC-0014 gives the kind
no page (SPEC-0014, P9); the page of the Machines and the details of a Machine
no longer list the KubeadmConfigs, and the link is shown with no read of its
target. P11 applies it to a pool, and a pull request of its own corrects
SPEC-0008 by it.

Departures from the kit: one, the link of a KubeadmConfig, whose target the page
and the panel do not read (kit, `docs/design.md`, "Details"), as the maintainer
decided on 2026-12-08 (P11), which stays, since SPEC-0014 gives the kind no page
(SPEC-0014, P9). From AGENTS.md: the `KubeApi` and `KubeObjectStore` subclasses
of the model are never instantiated there, and the stores of the details outside
the filter, as those of SPEC-0004, P31 and of SPEC-0008, P7, instantiate the
`KubeObjectStore` of the model with the API that the host registered, under the
same rules.

For a later spec or the review of M2:

- For the review of M2: the door of the card "MachinePools" of the overview,
  which this spec leaves on the Clusters and does not change: whether the
  cards move to the lists of the kinds one by one, with the spec of each
  kind, or together, and with which spec ("Scope").
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: together, and no card moves. Each keeps its door to the Clusters,
  and gains under it a second one, "Open the list", which opens the page of the
  kind with no filter; that list can hold pools that the panel does not count,
  those of no Cluster read (SPEC-0006, "Notes and deviations", "The doors of the
  cards").

- Answered on 2026-12-26, before the move to `v1.15`: a MachinePool joins the
  kinds of SPEC-0003, P4, so that its `MachinesUpToDate` weighs Activity when
  `False`, as it does on the other kinds with replicas ("The details", 12).
- For the review of M2: whether the Status cell of a pool in the tree, the
  remark of the page of the Clusters, the details of a Cluster and the "Why"
  of the overview take the three sentences of P4 for the note of a pool with
  no Machines.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: they do not, and keep the short sentence. The list and the details
  of the pool say which of the three cases it is.

SPEC-0009 owns the rules that it proposed first for a view of a kind with
replicas, the parameter `owner` of the page of the Machines with the grammar
of the words of `data-capi-opens`, the words of who sets the replicas and of
the bounds of an autoscaler, the doors of the details of a Cluster, the rows
of Place that are the object's own and where a reference to a kind with a
page goes, which P1, P3, P7, P9, P14, "The page and its sidebar entry" and
"The pass of SPEC-0007" apply to a pool and cite by their numbers; this spec
owns the module of P2, with the format of the rows of the template and the
words of each kind, which SPEC-0009 takes, the order of the versions reported
and how two versions compare (P5), which SPEC-0009, P3 cites, and what is of
a pool alone. Of the pull requests of the two specs, the second of this spec
brings the module and the parameter `owner`, and the fourth and the sixth of
SPEC-0009 follow it ("Pull requests").

The first pull request: the model of MachinePool, with the metadata of
`MachineTemplateSpec`, the page, its sidebar entry (P10), the list with its
columns, sorts and search (P4, P5, P13, and P16 and P17 where they are of the
list), the field of P6 and the answers of P7, the reads of the page and the
read of the providers, the states that are not the happy one, with the row of
the README and its "Permissions", AGENTS.md, ARCHITECTURE.md and DESIGN.md,
"Navigation", the words of the list and "The status model in lists and
details", and the page and its sidebar entry among the pending registrations
of `PENDING_VIEWS`. Decided while implementing, and not by the maintainer,
under the delegation for M2, each for the review of the milestone:

- **The parameter `cluster` in the first pull request.** "Pull requests", 1
  gives the page its parameter `details` alone, and leaves `cluster` with its
  chip to the second. The first brings both: the page of the Machines on
  `main` carries the parameter, its chip, its states and the words of
  SPEC-0009, P15 already, the two pages take them from one module (below), and
  the second pull request, the largest of the three, is the smaller for it.
  The cases of "Tests", "Unit" that list the filter by the parameter, its
  Empty state, a value that names no Cluster, a namespace that the page did
  not read, and the chip with its keys, "with the second", come with the first.
  The door "n MachinePools" of the details of a Cluster, which opens the page
  with the parameter, stays with the second, so until then the filter is
  reached by its address alone.
- **The bootstrap configs of a provider stay with the second pull request.**
  "Pull requests" lists them with the second, with their row of the README,
  and the first follows it: no cell, tooltip, search word or row of the drawer
  of this pull request reads a bootstrap config, so the page follows the
  infrastructure reference of a pool alone, and lists and watches no bootstrap
  config, of kubeadm or of another provider, the cost for which SPEC-0008 kept
  out of its own first pull request the stores whose objects no cell read
  (SPEC-0008, "Notes and deviations", the dependent stores of the first pull
  request). The rule of the check of Safety on the KubeadmConfigs lands with
  this pull request all the same, with the code that the second extends: the
  module of the page, that of its drawer and its kinds in
  `src/renderer/reads/page-stores.ts` may name no KubeadmConfig kind for a
  list from this pull request on (`src/renderer/read-only.test.ts`), and the
  unit cases hold that a pool whose bootstrap config is of another provider
  gets no kind, no store and no GET of a definition for it. The cases "with
  the second" on a bootstrap config of a provider among the dependent stores
  come with the second.
- **What the name of a row opens.** The drawer of "Pull requests", 1, as the
  first pull request of the Machines opened one: the `Drawer` of the host
  titled "MachinePool: <name>", with the metadata of the host, the owners as
  text (SPEC-0004, P32) and the Status section from the row of the page alone.
  The page publishes no reads: they serve a view of one object outside the
  page, and the panel in the details of the host, the first such view of a
  pool, comes with the second pull request.
- **The dependent stores of the first pull request.** The Clusters, for the
  Cluster column, the pause and who sets the replicas (P7), the Machines that
  a pool controls and the MachineHealthChecks, for the status model
  (SPEC-0003, P10), the kinds of infrastructure pool that the pools read name,
  for the field of P6, and the read of the providers (SPEC-0006, P20), with
  no bootstrap config (above). No MachineSet, MachineDeployment,
  control plane or ClusterClass: no cell and no rule of the model of a pool
  reads them, so the context of the page gives them as not served, as the
  page of the Machines gives the ClusterClasses. The kinds of the providers
  are those that every pool that the page read names, whatever the filter by
  Cluster shows, so that the filter changes no store (SPEC-0008, P2).
- **The references of a pool that the page reads.** By their field, and not
  by the name of their kind: `spec.template.spec.infrastructureRef`, whatever
  its kind is named, since the controller reads the object of that field and
  P6 reads its one field. `spec.template.spec.bootstrap.configRef` is not
  followed until the second pull request (above), and never for a
  KubeadmConfig (P11). A kind whose name ends in `Template` is not left out,
  where the tree keeps its own rule for the references of a template
  (SPEC-0005, P7).
- **The status of a pool on its page.** One function of
  `src/common/views/context.ts` gives the status model the context of a pool
  of the list, the Machines that the pool controls, its Cluster, the health
  checks of its namespace and the controllers, through the lookups that the
  row of a Cluster uses for its parts, so that a pool reads on its page as it
  reads in the row of its Cluster whenever the page read that Cluster; a unit
  case compares the two on the three sets of the fixtures that hold a pool.
  Its result is kept in the memo under the key of the context with the inputs
  of the pool appended, as the row of a Machine of its list is keyed.
- **The widths of the list**, measured on 2026-12-08 in Freelens 2.1.0 on the
  fixtures of every state, the MachinePools of `machine-pools`, of
  `machine-pool-without-machines` and of `no-status`, at windows 1016, 1024,
  1152, 1280, 1440 and 1920 px wide, as "The list" asks of this pull request.
  The numbers first computed from the measure of the list of the Machines
  (SPEC-0008, "Notes and deviations", the widths of the list), bases of 64.5em
  and minimums of 44.5em, scrolled sideways at no size, but cut the titles
  "Replicas" and "Nodes" at 1280 px, in 56 px and 49 px. While the list is not
  sorted by them, "Replicas" is whole from 69 px and "Nodes" from 57 px, where
  their values, such as `N/A/1` and `N/A`, need 51 px and 28 px; so the two
  columns have the bases of their titles and give their room first after the
  namespace, with a shrink of 1.5, otherwise the Condition falls to 84 px at
  1024 px and cuts "Unknown": they are at their minimums there, and the
  Condition keeps 91 px. Their room comes from the Status, whose sentences are
  cut at any width of the window and whole in their tooltip, 12 characters at
  1280 px in the place of 17, from the name and from the Cluster. The ten
  columns, `flex` and `min-width`: name `3 1 8.5em` and `5em`, namespace
  `1 2 4.5em` and `2.75em`, Cluster `2 1 9.5em` and `4.75em`, Replicas
  `0.5 1.5 5.75em` and `3.5em`, Nodes `0.5 1.5 4.25em` and `3em`, Version
  `0.5 0.25 5em` and `4.75em`, Activity `1 0.5 7.25em` and `5.25em`, Condition
  `1 0.25 7.25em` and `6em`, Status `3 1 6.75em` and `5em`, Age `0 0 4.5em` and
  `4.5em`. The bases add up to 63.25em, what the ten columns have at 1280 px
  in a list that scrolls, 886 px, each at its basis, and a little over in a
  list with no scrollbar, as the three rows of the measure left it, 902 px;
  the minimums add up to 44.5em, 623 px, 7 px under what a row has at 1024 px; nothing scrolls sideways from 1016 px up,
  and every cell stays one line, cut with an ellipsis and whole in its
  tooltip. Decided while implementing, under the delegation for M2; no rule of
  this spec changes (`src/renderer/pages/machine-pools-page.module.scss`;
  DESIGN.md, "The status model in lists and details"). Amended on 2026-12-28, so
  that "Provisioning" is whole at 1280 px: the Activity is `1 0.75 8.5em`, the
  namespace `1 2 3.5em` and the Status `3 1 6.5em`, and no minimum and neither sum
  changes (SPEC-0004, "Notes and deviations").
- **One module for what the lists of two kinds share.** The four cases before
  the list (SPEC-0004, P20), the head of a column, the chip of the filter by
  Cluster and the words of an empty filter (SPEC-0008, P2; SPEC-0009, P15)
  move from the page of the Machines to `src/renderer/pages/kind-list.tsx`,
  given the kind, its noun and the prefix of its test ids, and both pages take
  them from there; the page of the Machines changes no behavior, no word and
  no test id, and its unit file stays as it was. The two pages of SPEC-0009
  take the same module. The first pull request of this spec left the page of
  the MachinePools with a copy of what the module did not hold yet: the filter
  of the list by `spec.clusterName`, the view of the Cluster column and the
  customizer of the header with the chip; they moved to shared modules with
  the first page of SPEC-0009, the third list that would have copied them.
- **The sentence of the feature gate.** "The page and its sidebar entry" says
  what the Empty state adds and does not word it: "MachinePools need the
  feature gate MachinePool of Cluster API, which is on by default.", after "No
  MachinePools in the selected namespaces", with no filter by Cluster and no
  search (`src/common/views/words.ts`; DESIGN.md, "Words").
- **The Empty words under a search, with no MachinePool read.** "The page and
  its sidebar entry" gives the sentence of the feature gate to a list with no
  filter by Cluster and no search. The page does not read the search of the
  host, and gives the layout its own words whenever it has no item to show:
  with no MachinePool read in the selected namespaces they stand whatever the
  search holds, the sentence of the gate with them, both true there, since no
  search could keep a row. With a pool as a row the page gives the host no
  words, and a search that matches none shows those of the host, with no word
  of the gate.
- **The words of SPEC-0009 that the list shows first.** The answers of the
  topology and the bounds of an autoscaler, which P7 takes from SPEC-0009, P8,
  reach the tooltip of the Replicas cell and the search with this pull
  request, before any pull request of SPEC-0009 brings them: they are in
  `src/common/views/words.ts` apart from the words of a pool, for the views of
  SPEC-0009 to take, and in DESIGN.md, "Words", under the Replicas cell of a
  MachinePool.
- **The child of the root entry.** At 60, as P10 says; the children at 40 and
  50 come with SPEC-0009, so the entry is the fourth child, and the last,
  where this pull request lands before them. The cases and the session that
  list the children of the root entry, and those that list the pending
  registrations of `PENDING_VIEWS`, compare each list whole, so whichever of
  the pull requests of the two specs lands second changes them by hand.
- **The documents beside the spec.** README.md, "Permissions" lists what the
  page reads in this pull request, with the one field of P6 and the list of
  the kind of an infrastructure pool, which returns each object whole;
  "What it reads" and "The page of the MachinePools" of ARCHITECTURE.md say the
  same of the reads; DESIGN.md, "The
  status model in lists and details" keeps Machines for the Status cell of
  the node of a pool in the tree, which the second pull request changes, and
  "An address for the details" says that the references to a MachinePool keep
  opening its node in the tree until then (P14).
- **What a kind that the rows read says in the notice of the page.**
  "The states that are not the happy one", Restricted says what the rows keep
  and does not word the notice. Three values of what a kind feeds, each with
  its sentence (`src/common/views/read-state.ts`): for the Clusters, "Until
  they can be read, the MachinePools of those namespaces are evaluated without
  them, which the status model notes: their pause is not read, the Cluster
  column is text, and who sets their replicas reads Not read where it needs
  the topology."; for the Machines, the same opening and "their Condition and
  their Activity read Unknown, with the note that their Machines were not
  read."; for a kind of a provider that the pools name, "Until they can be
  read, the counters of the MachinePools of those namespaces whose
  infrastructure pool is of this kind read in replicas, with Not read in their
  tooltip.". The MachineHealthChecks keep the sentence that the other lists
  give them.
- **Why an infrastructure pool was not read.** The tooltip of the Replicas
  cell says "Not read." and the words that the views give a reference that
  they could not read (SPEC-0004, P18), "Its kind could not be read in the
  namespace of the Cluster." or "No such object is in the namespace of the
  Cluster." among them, followed by the message of each answer that holds the
  kind back, as the cluster wrote it. A pool with no infrastructure reference,
  which the schema does not allow, reads "The MachinePool names no
  infrastructure pool.".
- **The Status cell while an input of the model loads.** It shows the spinner
  of the host, as the Activity and the Condition do, since it says what the
  health rests on; the page of the Machines keeps its Status cell meanwhile,
  which is the headline of a condition. While the read of the field of P6 is
  pending, the tooltip of the Replicas cell shows the spinner after each
  number that is written, and one more in the place of the line of what the
  counters count; the tooltip of the Version cell shows it after the versions
  reported. In the Status cell and its tooltip, and in the row "Rests on" of
  the details, the spinner stands in the place of the word, between the two
  numbers and "available", as "The list" and P4 put it; the cell then sorts
  and is searched by the two numbers with no word, "0 of 1 available". How
  the spinner sits inside a line that the cell cuts is seen in Freelens alone;
  the measure of the widths did not see it, since no read was pending when the
  list drew, so it is left to the session of the third pull request, which can
  hold a read back, and listed for the review of M2.
- **The minimal details.** Beside the health, the tone, the activities, the
  issues, the notes and the failure fields, the Status section shows a row
  "Rests on", the text of the Status cell of the row, with its spinner, and
  the condition `Available` with its message, as the details of a Cluster show
  theirs. The note of a pool with no Machines is said there in the words of
  the list (P4), never in the one sentence of the other views. A pool that the
  filter by Cluster leaves out of the list opens all the same, from the
  MachinePools that the page read. A pool that is not there any more keeps
  what it showed, with a line that says so. While the note of a pool with no
  Machines waits for the field of P6, a row "Machines" holds the spinner of
  the host in the place of its sentence; no unit case holds that row, and the
  second pull request replaces the body of the drawer.
- **The search by a word of state.** P13 gives "Unknown" as the filter of the
  pools of unknown health, and "The list", Activity gives every pool that is
  not deleting the activity Unknown: were the search to match every word that
  the columns show, "Unknown" would leave every such pool. The Unknown of the
  Activity column is therefore no word of the search, since it tells no pool
  from another; every other activity is, with its state, and "Unknown" leaves
  the pools of unknown health alone, which the case of "Tests", a search by
  "Unknown" losing the pool once its Machine is read, holds.
- **Who sets the replicas, while the Clusters load.** P7 defines no pending
  answer. A pool that a topology owns says nothing of the topology while its
  Clusters load, and the tooltip of the Replicas cell shows the spinner of the
  host in that place, never "Not read.", as P4 has it for the field of P6. The
  value of the annotation follows "set outside Cluster API" after a colon. A
  Cluster that was not read, not served or not found answers "Not read.", with
  why; beside the annotation the two answers read "Not read, set outside
  Cluster API", the full stop left out before the comma that joins them.
- **The row of the ready Nodes with a number not written.** Each number reads
  N/A on its own, "Ready Nodes: N/A of 1" with no deprecated block and "0 of
  N/A" with no `status.replicas`, with "not written yet" in the tooltip.
- **The Status of a pool whose Machines the view did not read.** The cell
  shows the reason as its text, "Not read, so not given to the status model:
  its Machines.", the sentence that the details give that note ("The list",
  Status, "for a pool that the view could not read, the reason").
- **The node references of the model.** `MachinePoolNodeReference` types the
  four fields that "The model of a MachinePool" names and the fixtures carry,
  `apiVersion`, `kind`,
  `name` and `uid`, all optional; the schema of an object reference holds
  three more, which no view reads.
- **The parts of the shared module.** Beside the kind, its noun and the prefix
  of its test ids, each part of `src/renderer/pages/kind-list.tsx` takes the
  class names of the stylesheet of its page, which keeps the rules, and the
  words of the four cases before the list come from one function of that
  module, given the kind and its plural.
- **What the unit cases cannot show.** The stub of the layout runs no search:
  that a search with no match shows the words of the host, with no word of the
  feature gate, is held by the page giving the host no words of its own while
  a pool is a row. The bootstrap config of another provider of the cases,
  which they show the page not to follow, is a kind made for the tests. The sessions that this pull request changes, the
  four children of the root entry and the Custom Resources tree with no entry
  for the MachinePools, were type-checked and not run before the pull request:
  CI runs them. Four cases hold a rule that is a type, the two that read the
  fixtures as typed, the fit of the model with the input of SPEC-0003 and the
  template of the three kinds with replicas: each was seen failing in the type
  check of the tests, never at run time. No fixture holds annotations in the
  metadata of a template, `failureDomains`, a failure field, a deleting pool,
  a pool at 0 replicas, several versions reported, the annotation of P7 or
  the bounds of an autoscaler: the cases of those states use objects made in
  the tests, until the set of P12 comes with the third pull request. The case
  of the stores gives the definition and a store of the KubeadmConfigs to the
  stub, so that the kind would resolve and the case can fail.
- **The sentences that the spec describes and does not word.** They are in
  `MACHINE_POOL_WORDS` and `REPLICA_WORDS` of `src/common/views/words.ts`,
  for the details of the second pull request and the views of SPEC-0009 to
  take: the lines of what the counters count (P4), for Machines "Ready,
  Available and Up to date count the Machines of the pool whose Ready,
  Available and UpToDate is True." and "Current is the count that its
  infrastructure pool reports.", and for replicas "Its provider keeps no
  Machines for the pool.", "Ready and Available copy Current, whatever the
  readiness of the Nodes.", "Up to date copies Desired." and the same line of
  Current; under "set outside Cluster API" (P7), "The number asked then
  follows what is observed, and is not a target.", or, beside a topology that
  sets the number, "The topology writes the number into the MachinePool. The
  annotation marks the scaling of its instances as made outside Cluster API,
  which the phase reads."; under "no entry of the topology found", which of
  the three holds, "Its Cluster has no topology.", "The MachinePool carries no
  label topology.cluster.x-k8s.io/pool-name." or "No item of
  spec.topology.workers.machinePools of its Cluster is named <name>."; under
  the bounds, "The bounds are those that the annotations of the object give to
  an autoscaler. The view does not read whether one runs."; under the row of
  P16, "Available (deprecated), the Nodes ready for at least minReadySeconds:
  <count>", "Unavailable (deprecated): <count>" and two sentences on when the
  controller counted and when it does not count again (P16); in the
  tooltip of the Activity cell, "A MachinePool writes neither RollingOut nor
  Remediating, so whether it rolls out or remediates cannot be read."; in the
  tooltip of the Status cell of a pool with no Machines, "Ready (deprecated):
  <status>, <reason>" or "Ready (deprecated): not written"; and, for a pool to
  which the model gives no count, "The status model gives this MachinePool no
  count to rest on.". Three more are worded in the cells and the page, outside
  those two lists: in the tooltip of the Nodes cell, "and <n> more" after the
  first five names; the two lines of the tooltip of the Version cell, "Wanted:
  <a>" and "Reported: <b>"; and "No health", the tooltip of a Condition that
  carries no mark and is not that of a deleting pool.
- **The cells of the list.** The Nodes cell counts a reference with no name
  and shows N/A for it in the tooltip, and its tooltip at 0 references is the
  number itself. A counter of the deprecated block of a type that is not a
  number reads N/A, and 0 only when the block leaves it out. The counters of a
  pool are read in `src/common/views/machine-pool-cells.ts` itself, not
  through the function of the cells of the tree, which the second pull request
  makes import that module. The search texts of the Nodes and of the provider
  IDs (P13) are kept under the `uid` of the pool, or its namespace and name
  for an object with none, and the page forgets those of the pools that it no
  longer read at each render.
- **The object of the field of P6, found by its name.** The page finds the
  infrastructure pool of a MachinePool in the store of its kind by its
  namespace and its name, and hands it on as plain data; one function of the
  cells reads `status.infrastructureMachineKind` of it, and nothing else of
  the object is read or shown (P6; `docs/permissions.md`, "Machine Pools").
- **The list mounts again when its stores change.** The stores of the kinds
  of a provider join the layout only once the MachinePools are read, since
  their references name those kinds, as the control planes of another
  provider join the list of the Machines: the layout, keyed by the set of its
  stores, mounts a second time on a first open. What that costs is seen in
  Freelens alone, with the sessions of the third pull request.
- **The timer of the page and a pool that the filter by Cluster hides.** The
  page evaluates the model again at the earliest time that a row of the list
  names. A pool that the filter leaves out and whose details are open, which
  the address alone reaches until the door of the details of a Cluster comes,
  is evaluated at each render and sets no timer: its marks in the drawer wait
  for the next render of the page. The details of the second pull request
  evaluate their own pool, as those of a Machine do.
- **The documents, read again against the code.** DESIGN.md, "Words" says the
  search by "Unknown" as the list has it (above), each number of the row of
  the ready Nodes N/A on its own, the colon before the value of the
  annotation, the spinner while the Clusters load, the reason of a pool whose
  Machines were not read and why the activity of a pool reads Unknown.
  TESTING.md, "What each session checks" says the four children that the session
  of the overview expects, and the three kinds that the session of the Clusters
  expects out of the Custom Resources tree. README.md, "Supported APIs" says
  "a page with their list and details" of the MachinePools as of the Machines,
  though the details are the drawer of this pull request until the second.
  README.md, "Overview" names the four children of the root entry, and
  describes neither the page of the Machines nor that of the MachinePools
  yet: the walk of each view is written with its third pull request, with
  TRY-IT.md ("Pull requests", 3).
- **What `main` holds of the step of the tests since the third pull request
  of SPEC-0008.** "In Freelens, on the definitions and the fixtures" and "The
  pass of SPEC-0007" were written while the places of the walk shared 13
  minutes of the step of the tests and every session ran in that step: they
  give the session of this view a place in that step, in no set order, and the
  third pull request the raise of the 13 minutes and of `timeout 1500`
  together, when a place no longer fits its share. On `main` now the places of
  the walk, eight with the two of the Machines, share 15 minutes of the 25 of
  the step; the limit of the step is the window of the marks of the fixtures
  and cannot grow; and the session of the Machines runs in a step of its own,
  after a second `pnpm e2e:fixtures:up all`, as the restricted session runs in
  another, so that the places keep their 15 minutes (TESTING.md, "The walk of
  the pass before a milestone review", "Continuous integration"). The page of
  the Machines is no longer pending in the catalog, since its entries came
  with that pull request, so the two registrations of this page are the only
  ones in `PENDING_VIEWS`, where "Unit" lists them beside those of the
  Machines, the entry of the page of the Machines under the chip of a pool
  comes with the third pull request of this spec, and the lines
  of the catalog that "The pass of SPEC-0007" cites are now
  `e2e/scripts/pre-review-catalog.mts:1408-1424`. The third pull request reads
  its places and its session against what holds then. Recorded while
  implementing, under the delegation for M2, as `main` was merged into the
  first pull request; the sentences of "Tests" stay as approved.

Amended on 2026-12-23 (SPEC-0002, "Notes and deviations", which keeps the
decision of the maintainer apart from what was decided while implementing it), as
SPEC-0009 is: a pull request of this spec that reads the time of the walk, of
the restricted session or of the step of the tests with the walk reads it in a
run of the full scope of `integration-tests.yaml` started by hand on its
branch, and what it runs on the real project in a run of
`test-environment.yaml` started the same way. A new session goes to the short
scope only if that scope stays within about ten minutes with it, and inside the
window of its one apply; else it goes to the full scope (TESTING.md, "What a
pull request runs"). The other sentences of this spec stay as approved.

Decided while implementing the move to Freelens 2.2 on 2026-12-25, under the
delegation for M2: a reload of the watch of the MachinePools that fails keeps
what the store holds, and the store tries it again until one succeeds
(freelens:kube-object.store.ts:749-756, 813-847 at `v2.2.0`; SPEC-0004, "Notes
and deviations"). So the list keeps its rows, under the words of a refresh that
failed, where "Stale" has a list that the reload emptied, and the drawer of the
first pull request shows a pool as it was last read. The drawer says nothing of
the reload itself: it opens over the page alone and shows no pool outside the
namespaces of the filter, which the notice of the page covers. A view of one
MachinePool with stores of its own, which the second pull request brings, has no
such notice over it, and is expected to say it in the row Freshness of its
Status, as the view of one Machine does (SPEC-0008, "Notes and deviations"). The
error boundary of a section is the one of the host, with a string as its key,
and the session with the real project runs on 2.2.0 (SPEC-0001 and SPEC-0002,
"Notes and deviations").

The second pull request: the details of a MachinePool, the shared sections in
the three places (P1) and the module of P2, with the Replicas (P7, P16), the
Nodes and the provider IDs (P8), the Machines (P9), the versions (P5), the two
references (P11, P15), the template and the conditions; the word of P4, the row
of P16 and the N/A of P17 on the node of a pool in the tree; the panel in the
details of the host; the bootstrap configs of a provider among the dependent
stores of the page, and the stores of the details outside the namespaces of the
filter ("The reads"); the parameter `owner` of the page of the Machines (P3),
the door "n MachinePools" of the details of a Cluster and where a reference to
a pool goes (P14); the three words of `data-capi-opens` with the walk that
judges them, and the panel among the pending registrations of `PENDING_VIEWS`;
with README.md, "Permissions", AGENTS.md, ARCHITECTURE.md and DESIGN.md.
Decided while implementing, and not by the maintainer, under the delegation for
M2, each for the review of the milestone:

- **What a Machine and a MachinePool share, in modules of its own.** What the
  sections Bootstrap and Infrastructure say of the object that a reference
  names, why one opens nothing, the message and the permission of a refusal,
  the flag of each, the copy control, the disclosure and the clock of a view of
  one object move out of the details of a Machine to
  `src/common/views/reference-sections.ts` and
  `src/renderer/details/reference-sections.tsx`, which take from their caller
  the prefix of the test ids, the words of an object with no status and the
  rows that follow the object, which in the details of a pool are its mark and
  its issues (P15). The details of a Machine change no word, no test id and no
  behavior but where their owner goes (P14): the details of a MachinePool, and,
  in the metadata, no link for an owner of another group that has the kind and
  the name of the one that the view read. The unit file of their functions,
  `src/common/views/machine-details.test.ts`, stays as it was. Whether a
  mounted page covers the namespace of an object is one function for the views
  of a Cluster, of a Machine and of a MachinePool, `readsNamespace` of
  `src/renderer/reads/cluster-source.ts`, by one rule: the page reads that
  namespace, and follows every kind that it reads.
- **What the tree gives the sections of a pool (P1).** The row of the pool, as
  its page builds one, with what the tree computed for its node; how the tree
  read its infrastructure pool; the nodes of the two objects that it names; and
  the results of the nodes, for the counts of its Machines and for the mark and
  the issues of those two. The sections are then those of the page, in the place
  of the facts that the details of that node had.
- **The module of P2 takes data, and no object of a kind.**
  `src/common/views/replica-sections.ts` is given the counters with their
  tooltips, the versions and the fields of a template, and its component the
  answers of P7. One
  function of it reads those fields from the metadata and the spec of a
  template, whatever the place that holds the two: `spec.template` of the three
  kinds of P2, `spec.machineTemplate` of a KubeadmControlPlane (SPEC-0011), and
  a class of a ClusterClass, whose fields stand beside its metadata, so that
  its caller gives the class itself as the spec (SPEC-0012). The annotation
  that the extension never shows is then held back in one place. The words that
  differ by kind are a record on the kind, so that a kind that joins it fails
  the type check until its words are there. An answer of P7 names what it
  opens, the Cluster whose topology sets the number or the controller of the
  object, for the MachineSets of SPEC-0009. The reason of an N/A among the
  versions reported came from the caller, "not written yet" for every pool: it
  is now the one of the cells, by the current count (SPEC-0009, "Notes and
  deviations"; "One set of rules", below). The row
  Topology of Place is of the module too, since every kind with replicas has it
  (P1; SPEC-0009, P7).
- **What the component of P2 draws for the specs that follow.** The rows of a
  template are a component of their own, `TemplateRowsView`, with no title and
  with the test ids of the caller, which the section Template wraps, since
  SPEC-0012 places them in its section Control plane and in one group for each
  class (SPEC-0012, "The details", 6 and 7). Two things are left to the pull
  requests that need them, each of which changes the module and its cases: a
  link on the name alone in "set by its MachineDeployment" (SPEC-0009, P8),
  where the module makes the whole answer the link, as for the Cluster of a
  topology; and the words that follow the readiness gates of a
  KubeadmControlPlane (SPEC-0011, "The details", 10), for which the record by
  kind has no place yet. The cases of what no view draws yet are in
  `src/renderer/details/replica-sections.test.tsx`, a file that "Tests" does
  not list.
- **Who sets the replicas, in the cases of the module of P2.** "Tests" gives the
  functions of the module a MachineSet and a MachineDeployment of the fixtures
  too, and `src/common/views/replica-sections.test.ts` does so for the counters,
  the versions and the template. The answers to who sets the replicas are those
  of a pool, through `replicasSetBy` of `src/common/views/machine-pool-cells.ts`,
  and of a MachineDeployment, through `replicasSetByTopology` of
  `src/common/views/replica-cells.ts`; those of a MachineSet get their cases
  with the function that its page brings (SPEC-0009, P8).
- **The sentences that the spec describes and does not word.** They are in
  `REPLICA_DETAIL_WORDS` and `MACHINE_POOL_DETAIL_WORDS` of
  `src/common/views/words.ts`. For a pool that is deleting, in the section
  Replicas: "This MachinePool is deleting: its counters, its versions and its
  Nodes are as they were when the deletion started.". In the tooltip of a
  "Provisioned" that reads No: "The flag may follow the readiness of the
  infrastructure pool: No can also mean that it is not ready now.", which names
  no release, since the view reads none and those reviewed differ (fact 10).
  For bootstrap data that the user gave, in the place of the object: "No
  bootstrap config: its bootstrap data are in the Secret <name>, which the view
  does not read.". For a flag that reads Unknown: "This MachinePool has no
  status yet.". For the row Topology of a pool that a topology owns and that
  carries no name: "N/A, managed by the topology of its Cluster", with "It
  carries no label topology.cluster.x-k8s.io/pool-name, which holds its name in
  the topology.". The tooltip of a counter says in one line what the project
  counts in it, by what the infrastructure pool says; where the view does not
  know that, it says why, and that the infrastructure pool tells what the
  counters count, and that of Desired keeps its own line before the two. The
  tooltip of the count of the Machines says which it counts and which it leaves
  out (P9). The number of the Nodes, of the Machines and of the provider IDs
  stands in a row Count, the last beside that of the Node references, "3
  provider IDs, 2 Node references"; the names of the Nodes in a row Names; and
  the mark and the issues of the object that a reference names in the rows
  Health and Issues (P15). The labels of the copy controls are "Copy the name of
  the Node <name>" and "Copy the provider ID <id>", and the button of the
  provider IDs is "Show the provider IDs".
- **What a section leaves out or cuts.** The section Provider IDs is left out
  for a pool with no provider ID and no Node reference, of which the section
  Nodes says so already. A value of a label or of an annotation of the template
  beyond 40 characters is cut, and whole in its tooltip, and the annotation
  `kubectl.kubernetes.io/last-applied-configuration` of a template is said to
  be there and not shown, as that of an object (DESIGN.md, "What the details
  never show"). The Machines of a namespace that the filter does not select
  have a sentence of their own, "Not read. The Machines of this namespace are
  not read: it is not selected in the namespace filter.", which no view meets
  now, since each reads the namespace of its pool.
- **The note of a pool with no Machines, in its details.** It comes first among
  the notes, in the sentence that the field of P6 selects, with the deprecated
  `Ready` after it, and the other notes of the model follow; while the read of
  the field is pending the spinner of the host stands in its place, in the one
  row of the notes, which the lines of the read of the providers end. The cell
  Status of the tree keeps the first of the three sentences for every such
  pool, a question that the notes above leave to the review of M2.
  It keeps it, as they answer.
- **The deprecated conditions of P15 with no weight.** Those of the three that
  are `False` show in the section Status, after the notes, each with its
  status, its reason, its message and the label "deprecated". The section
  Conditions gives each condition its weight; these have none, since no rule of
  SPEC-0003 weighs a condition of the deprecated status.
- **The Machines of a pool, counted by one function in the three places (P9).**
  Their results are those of the rows of the page of the Machines, or, in the
  tree, those that the tree computed for their nodes, and the counts are made
  by the function that counts the objects under a node of the tree, given the
  noun of what it counts. A pool with Machines evaluates each of them as its
  details render, and the memo of the view holds what did not change; what that
  costs with hundreds of Machines was not measured.
- **A pool with no Machine that awaits none (P9).** P9 words a pool with no
  Machine by the answer of P6 alone, and "None yet", with the tooltip that its
  counters read 0, is false for two of them. The first is a pool that is
  deleting: its provider may delete the Machines that it keeps before its
  infrastructure pool goes, as that of the fixtures does
  (test/infrastructure/docker/internal/controllers/backends/docker/dockermachinepool_backend.go:143-176),
  and the counters stay as they were when the deletion started (fact 12). It
  says "None: this MachinePool is deleting.", also where the view does not know
  whether the provider keeps Machines, since a pool that is deleting stays
  until its infrastructure pool is gone
  (core/reconcilers/machinepool/machinepool_controller.go:259-269, 343-344),
  and an infrastructure pool that is not there is then no fault to report. The
  second is a pool that is asked 0 replicas, whose provider keeps Machines: it
  says "None: this MachinePool is asked 0 replicas.", as P8 says it of its
  Nodes. Neither has a tooltip. The first sentence of P9 holds whatever the
  pool does and stays for both, with no tooltip on a pool that is deleting,
  since nothing copies a count into its counters any more; and the third stays
  at 0 replicas, with why, as "The states that are not the happy one" has it
  for a refusal.
- **The word of P4 on the node of the tree.** While the read of the
  infrastructure pool is pending, the line of the cell and that of its tooltip
  carry what stands before the word and after it, and the tree draws the
  spinner of the host between the two: no third form of a cell. The tooltip of
  the cell Replicas gains the word and the row of P16, and not the line of what
  the counters count, which the section Replicas of the node has. Where the
  tree did not read an infrastructure pool, the reason is that of its node,
  followed by the message of each answer, so that a pool gives one reason on
  its page and in the tree (P1).
- **The bootstrap configs in the reads.** A KubeadmConfig is left out of the
  kinds that a pool names whichever of its two references names it, and a kind
  that the pools name by both is read once, as an infrastructure pool, whose
  field gives the counters their word. A pool whose reference to its
  infrastructure names a KubeadmConfig, which Cluster API never writes, has its
  counters in replicas on the page and in the panel, with "Not read." and "The
  MachinePool names a KubeadmConfig in the place of its infrastructure pool,
  which only the tree reads.", and never the spinner of a read that no view
  sends. The notice of a kind of bootstrap config that could not be read has a
  sentence of its own: "Until they can be read, the details of the MachinePools
  of those namespaces show a bootstrap config of this kind as text, with the
  reason." (`src/common/views/read-state.ts`).
- **The read of one MachinePool.** The read of a view of one Cluster
  (SPEC-0004, P31) with a fourth set of kinds, named after the pool, as
  SPEC-0008, P7 has the read of one Machine: it finds the Cluster from
  `spec.clusterName` once the MachinePools of the namespace are read, and reads
  then the two kinds of a provider that this pool names. When the pool is
  deleted, the stores of the kinds that it named stop and are forgotten, and
  the view keeps what it showed.
- **The details of a pool on Freelens 2.2.** The view of one MachinePool, on the
  page and in the panel, says in the row Freshness of its Status that the
  MachinePools could not be read again, when and why, until the reload works or
  a load of them ends, as the entry on the move, above, expects of it and as the
  details of a Machine do (SPEC-0008, "Notes and deviations"). On the page it
  says it beside the notice over the list, as they do. A reload that fails for a
  kind of its context is said in the sections that need the kind, and the tree
  says a kind held back in its notices. A pool that the view showed, and whose
  namespace then could not be read, is said in the words of SPEC-0004, P25, and
  not as one that is not there any more. The error boundaries are the one of the
  host: that of the drawer has the address of the pool as its key, and those of
  the view, of each section and of the row Topology in the tree the version of
  the pool. Decided as the move was merged into this pull request.
- **Whose reads a mounted page publishes.** The page of the MachinePools
  publishes its own while it is mounted, for the panel in the details of the
  host. A view knows them by their member `machinePools`; they have none named
  `machines`, by which a view of one Machine knows those of the page of the
  Machines, and a view of one Cluster takes neither. A view of one MachinePool
  reads through stores of its own where the page does not read the namespace of
  the pool, and where one of the kinds that it reads is not followed: a list
  over the whole cluster that the host does not follow (SPEC-0004, P34), or a
  kind read once past the budget of the watches of a page of 2026-12-25
  (SPEC-0004, P19, "Notes and deviations"), until which the MachinePools, the
  Clusters and the Machines alone counted.
- **The parameter `owner` (P3), where SPEC-0009, P10 and P15 leave a case
  open.** A value of the right form that names a kind outside the closed list
  of the page shows no row, and says "The address names no owner that this page
  takes: the value of owner is "<value>", and it takes MachinePool of
  cluster.x-k8s.io.". The chip of a value that names no owner is the value as
  written, labelled "Remove the filter by owner <value>". With the filter by
  Cluster beside it and no row, the list says "No Machines of <cluster> in
  <namespace> are of MachinePool <name> in <namespace>", and a value of
  `cluster` that names no Cluster, or a Cluster whose namespace the page did
  not read, keeps the words of its own filter. The page says that no such pool
  is there only where it read the MachinePools of the namespace, and then shows
  no row, also when a Machine still names the pool; where they are not served,
  not read or still loading, it lists the Machines by their owner references,
  or says that there are none. The words of a namespace held back, and the
  spinner while it loads, are those of the filter by Cluster.
- **The doors to a pool, to the pools of a Cluster and to the Machines of a
  pool.** They are required members of what a view is given to open the
  others, made by one function, `viewDoors` of
  `src/renderer/pages/view-doors.ts`, so that a view that does not give them
  fails the type check. The one to the pools of a Cluster is the one to the list
  of any kind, `openList`, which SPEC-0009 brought (SPEC-0009, P5). Each opens
  its page with the one parameter that it
  names, so the count of P9 clears a filter by Cluster and the details that
  were open on the page of the Machines; the page of the MachinePools opens the
  details of a pool with its own parameter, and keeps its filter.
- **The door "n MachinePools" of the details of a Cluster.** It stands in the
  row List of the Workers, after the link to the Machines and the door to the
  MachineDeployments, on the same line, after a comma, as SPEC-0009 has that
  door, and its number is that of the rows that it opens, the pools of the
  namespace whose `spec.clusterName` names the Cluster. The label of one is
  "Open the 1 MachinePool of Cluster <name>". A cluster that does not serve the
  kind has no door, since the page has no list to open, and the section Workers
  stays for the door alone when a pool that names the Cluster carries no label
  of it, and so is none of its parts.
- **The lists of the names, and the focus (P8).** The button "Show <n> more"
  keeps the focus while names are left. The press that shows the last of them
  takes the button away, and the focus goes to the copy control of the first
  name that it added, where the keyboard goes on ("Keyboard and focus"). A Node
  reference that holds no name counts, as in the list, and reads N/A, with "The
  reference holds no name." in its tooltip and no copy control.
- **A name in a message, in the details of a pool (P14).** On the page and in
  the panel, the name of a MachinePool opens the details of that pool on the
  page of the MachinePools, where the view read it in the namespace of the pool
  whose details are open (SPEC-0004, P18), and any other name is text, as in the
  details of a Machine, since P14 speaks of a MachinePool alone. At `v1.14.4`
  the controller of the pools writes no condition that aggregates those of other
  objects by their names (core/reconcilers/machinepool/), as the one of the
  Clusters does for its pools, so that such a name shows only in what a provider
  or a third party writes; at `v1.15.0-beta.1` it writes one,
  `MachinesUpToDate` (fact 9), whose message names Machines, which stay text.
  In the tree a name in a message of a pool opens its node, where the tree holds
  it, as in every message there.
- **The check of Safety.** Beside the parts that "Safety" names, the module of
  the page, its kinds, and the kinds and the references of the read of one
  MachinePool, the check of `src/renderer/read-only.test.ts` reads the modules
  of the details, the drawer, the view of one pool with its sections and what
  they show as data, as it reads the view of one Machine: none of them names a
  KubeadmConfig kind for a list. The parts that take the references of a pool
  take them from the one function that leaves the KubeadmConfig out.
- **A row of DESIGN.md, "Departures from the kit".** A link to a target that
  the view does not read, and that may not exist, departs from the kit, which
  links a target that exists: the button of a KubeadmConfig (P11), which the
  page of the Machines has had since the decision of the maintainer of
  2026-12-08. Its row comes with this pull request.
- **The documents beside the spec.** README.md, "Permissions" says what the
  page and the details read of each of the two objects that a pool names, in
  the place of the sentence of the first pull request on the infrastructure
  pool alone. DESIGN.md, "Words" gives, with the words of the template of a
  pool, those of a MachineDeployment and of a MachineSet, which the module of
  P2 holds already. README.md, "Overview" describes neither the page of the
  Machines nor that of the MachinePools yet, as the first pull request left it,
  and TRY-IT.md gains the walk of this view with the third ("Pull requests",
  3).
- **What the unit cases cannot show.** The code and its cases were written with
  no run in Freelens. The walk of the pass, which follows the three new words
  and counts the chip of the owner among the controls of the keyboard, was
  type-checked, and unit cases hold how it judges each word. It follows the
  references on `healthy`, on `deleting` and on the demo cluster, and of these
  the demo alone holds a pool, that of `freelens-capi-mp`, which it opens at
  night or in a run started by hand (TESTING.md, "The long suite"). How the
  spinner sits inside a line that a cell cuts, how the longest names and
  provider IDs wrap in the width of the drawer, and what a pool with hundreds
  of Machines or with thousands of Nodes costs show in Freelens alone: they are
  left to the session of the third pull request, and listed for the review of
  M2. No fixture holds a pool that is deleting, one at 0 replicas, the
  annotations of P7, several versions reported, `failureDomains` or a bootstrap
  config of another provider: the cases of those states use objects made in the
  tests, until the set of P12 comes with the third pull request.

Decided while joining this pull request with the second one of SPEC-0009, which
was written at the same time from the same page of the MachinePools, and not by
the maintainer, under the delegation for M2, each for the review of the
milestone:

- **One set of rules for the replicas and the versions.** Who sets the
  replicas, with the bounds of an autoscaler, the counters with the word of
  what they count, "not written yet", the versions reported and why there is
  none are functions of `src/common/views/replica-cells.ts`, for the cells of
  the lists and for the sections of the details of every kind with replicas;
  `src/common/views/replica-sections.ts` keeps the rows of the sections. An
  answer names what it opens, as P7 asks, in the cells too, which open nothing.
  The row Reported of the details of a MachinePool says why no version is
  reported as the tooltip of its cell does, by `status.replicas`: "not written
  yet" while that count is not written, "no Machine reports a version", or "no
  replica reports a version", at 0, and "status.versions is not written" past 0
  (SPEC-0009, "Notes and deviations"). It said "not written yet" for each.
- **One way to the list of a kind.** The doors of the details of a Cluster to
  the Machines, to the MachineDeployments and to the MachinePools take one way,
  `openList` of `ViewHost`, with the id of the page, and one table,
  `DOOR_KINDS` of `src/common/views/cluster-details.ts`, says for each kind its
  noun and the objects that its door counts, by the rule by which the page
  filters its rows (`src/common/views/cluster-filter.ts`). The doors stand on
  one line, after a comma, as SPEC-0009 had its own, and no longer each on a
  line of its own, as this spec had it; a cluster that does not serve a kind
  has no door to it, as this spec had it, and no longer a door with no number,
  as SPEC-0009 had it, since the page has no list to open; and the section
  Workers stays for a door alone, whichever kind it counts.
- **One frame for the drawers.** `src/renderer/details/details-drawer.tsx` holds
  the title, the error boundary, the words of a value that names no object and
  the focus given back, for the drawer of the MachinePools and for the shell of
  the kinds whose whole details are not there yet
  (`src/renderer/details/kind-details-drawer.tsx`), and takes the address of the
  object as its page writes it, whatever its form. The metadata of the host are
  one component, `MetadataView` of `src/renderer/details/reference-sections.tsx`,
  for a Machine, for a MachinePool and for that shell. The drawers of a Cluster
  and of a Machine keep the frame that they had on `main`.
- **One model for the pages.** The page of the MachinePools takes from
  `src/renderer/pages/kind-list.tsx` the model of its list, the effects of its
  reads and the header of the list, as the page of the Machines does, whose two
  chips stand in that header as one. When a view evaluates the model again is
  one function, `nextChangeOf` of `src/common/views/next-change.ts`, for those
  pages and for the details of a pool.
- **Amended on 2026-12-26**, decided while implementing, under the delegation for
  M2, for the review of the milestone, so that the views of this spec say
  nothing false on a management cluster at `v1.15`: `MachinesUpToDate` of a pool
  weighs Activity ("The details", 12; SPEC-0003, "Notes and deviations"), and the
  words of the taints name no release and no default (SPEC-0008, "Notes and
  deviations"). A MachinePool still has no words on its taints: both releases
  refuse them there whatever the gate says, so the words, true of the other
  kinds, would be false of it.

Amended by SPEC-0017, in its first pull request, as its "Changes to the approved
specs" says: the details of a MachinePool that the extension opens, over the
list of the page and at its node in the tree, end with the section Events, after
the conditions, and start with a line that names the newest Warning, when the
events of the pool hold one. On the page both stay for a pool that is not there
any more, the line above the one that says so and the section still live, since
the events outlive their object (SPEC-0017, P1, P4, P6). The panel in the
details of the host has neither (SPEC-0017, P7), and the events are not one of
the sections that P1 makes one content. Their read is no part of the stores of
the view: one list and one watch of its own, in the namespace of the pool and by
its `uid`, while its details are open (SPEC-0017, P2).

Decided while implementing the third pull request, and not by the maintainer,
under the delegation for M2, each for the review of the milestone:

- **The session has a step of its own, in the full scope alone.** "In Freelens,
  on the definitions and the fixtures" has it in the step of the tests, in no
  set order. It has a configuration,
  `vitest.integration-machine-pools.config.ts`, and a script,
  `pnpm test:integration:machine-pools`, and runs after the session of the Machines on
  the second apply of the fixtures, under a limit of 600 seconds. The limits of
  the steps of the short scope already fill the window of its one apply, so no
  pull request runs it (TESTING.md, "What a pull request runs").
- **The session on the real project runs last but one.** It writes, as that of
  the Machines does, and that one, which deletes a worker, stays the last
  (`vitest.integration-real-project.config.ts`). It opens the window of the
  watches that a change of the network aborts around its scale, as that session
  does around its deletion, and has one planted run more than its write,
  `TEST_PLANT_FAILED_SCALE`, which fails a check once the scale is sent and
  shows that the pool goes back to 1.
- **One module for what the sessions read of a list.** The readers that the page
  of the Machines and that of the MachinePools share are in
  `integration/__tests__/list-page.ts`, and the callers of `machines-page.ts` do
  not change.
- **The deprecated `Ready` of the pool that is provisioning is `True`.** P12
  expected `False`, with the reason and the message of `InfrastructureReady`.
  That condition mirrors the `Ready` of the infrastructure pool, a condition
  with no severity, and the mirror adds none
  (util/conditions/deprecated/v1beta1/unstructured.go:45-76;
  util/conditions/deprecated/v1beta1/getter.go:222-247); the summary puts a
  `False` with no severity after a `True`, and takes the first group
  (util/conditions/deprecated/v1beta1/merge.go:66-82, 209-231). So the details
  of that pool show `InfrastructureReady` `False` beside a deprecated `Ready`
  `True`, as the project writes them.
- **The infrastructure pool that is not ready has a second condition.** P12
  gives it `Ready` `False` alone, which is the summary, and the model never
  takes a summary for an issue, so the issues of P15 would have none to show. It
  has `ReplicasReady` `False` too, with the same reason and message, which are
  made up: the development provider writes that condition only once it is `True`
  (test/infrastructure/docker/internal/controllers/backends/docker/dockermachinepool_backend.go:130-137).
- **The objects of the pool that is deleting.** Its infrastructure pool is
  deleting with it, since the controller asks for both deletions and a finalizer
  holds that one. Its KubeadmConfig has no finalizer, so a real one is gone in
  seconds; the set keeps it, not deleting, as P12 has it, since once it is gone
  the controller of the topology cannot read the pool and writes
  `TopologyReconciled` `False` `ReconcileFailed`, another state of the Cluster
  (core/reconcilers/topology/cluster/current_state.go:358-392).
- **The Cluster of the set is Upgrading.** The older version of the pool that
  reports two is v1.36.4. A pool of the topology whose Nodes do not all run the
  version that it asks is one that upgrades
  (internal/topology/check/upgrade.go:68-89), so `TopologyReconciled` of the
  Cluster is `False` `ClusterUpgrading` and names it. P12 does not say so. The
  counters of its workers sum the eight pools, one Node at v1.36.4 and 41 at
  v1.37.0, and its other conditions leave the pools out
  (core/reconcilers/cluster/cluster_controller_status.go:61-90, 208-232).
- **The rule of the sets on the counters of a pool.** `poolProblems` of
  `test/fixture-coherence.ts` asked every pool for the deprecated counters. A
  pool that lists no provider ID must have none, and every other the counts that
  differ from 0, as the controller writes them (fact 7). A pool that is not
  provisioned takes no replicas from its infrastructure pool, whatever that one
  says, and the rule now holds `status.phase` of every pool too, by the
  comparison of fact 11. No other rule is loosened.
- **The set and the next minor of Cluster API.** Its infrastructure pools
  carried `status.ready`, as those of `machine-pools` did, which the definitions
  of `v1.15.1` refuse (SPEC-0002, "Notes and deviations"). So the move to that
  release wrote this set again too, a third beside the two that the roadmap
  counted on 2026-12-25, before it came; what was decided at the move, below,
  says how.
- **Twelve pools, not eleven.** The list with every state holds a pool that this
  spec does not count, that of `topology-states`, which came after it with
  SPEC-0012.
- **The page of the Machines under the chip of a pool, in the window of the
  KubeadmConfigs.** "Safety" leaves it out until the correction of SPEC-0008 is
  on `main`. It is, and the session of the Machines asserts it of its page, so
  the window of this session holds that page too. The entry of the walk under
  that chip comes with this pull request, the second merged of the two that
  could bring it.
- **The cases of the restricted identity**, 20 to 24, stand in the restricted
  session where the frame allows them: 20 to 22, which refuse no definition,
  before the frame that may not list the definitions starts, 23 in that frame,
  beside the cases that refuse one, and 24, of the read of the providers, after
  that of the Machines. Case 21 refuses the Machines in both namespaces, so that
  it reads the counters in Machines on one pool and in replicas on the other.
- **The pool that the session deletes.** It is a copy of the pool of the set
  whose replicas are set outside Cluster API, with copies of its Cluster, of its
  infrastructure pool and of its KubeadmConfig, none with a finalizer, in the
  namespace `freelens-capi-own-pool`. The copies do not name the pool as their
  owner: the garbage collector would delete the infrastructure pool after it,
  and the details could lose its mark before they read that the pool is gone.
  A delete with `--cascade=orphan` would avoid that too, but it keeps the pool
  for a moment with a deletion timestamp, and the details could keep the words
  of a pool being deleted. Decided while implementing, under the delegation for
  M2.
- **The mark of the KubeadmConfig in the tree.** The shared sections are equal
  on the page, in the panel and in the tree but for that mark, which the tree
  alone shows, since it alone reads the KubeadmConfigs (P11). The session
  asserts that it is in the tree and not in the panel, and leaves it out of the
  comparison.
- **The write of the scale.** A JSON patch of the one entry of the topology,
  whose first operation tests the name of that entry, so that it never scales
  another. The end of the session sets the replicas back too, when the end of
  the case could not send that write.
- **The entry of the sidebar in the walk.** "The pass of SPEC-0007" names it on
  the cluster of the definitions. The walk opens the sidebar on the demo cluster
  alone (SPEC-0007, P7), so the entry is there.
- **The wait of the walk after a search that matches nothing.** On the page of
  the Machines the walk counted the rows of the tree, of which that page has
  none, so it never waited. It counts the rows of the list now, there and on the
  page of the MachinePools.
- **The limits of the walk.** "The pass of SPEC-0007" raises the time of the
  places and the limit of the step together, when a place no longer fits. The
  limit of the step is the window of the fixtures and cannot grow, so the ten
  places share the same 15 minutes. They share them by the seconds that their
  entries take, and no longer by their number: with a share by the number, the
  page of the Machines, five entries of about 12 seconds in the slower run in
  CI, would have opened no entry after 40 seconds, before its last. The first
  run of the full scope failed on two places, the details of a Cluster and the
  panel in the details of the host, which did not open their last entry, while
  the ten took 489 seconds of the 900. So a place no longer has a limit of its
  own: it ends at a second of the walk, after the shares of the places before
  it, and has what they left (SPEC-0007, "Notes and deviations").
- **The limit of the job of the full scope.** The step of this session adds 15
  minutes to the limits of the steps, 105 in all, so the job has 135 minutes and
  no longer 120: it keeps the 30 that it had beside them for its setup, the
  start of Freelens dev and the two applies.
- **The readers of this session in the unit tests.** The session runs in the
  full scope alone, so a pull request that changes a test id of the page or of
  the details would not see it. The tests of both run its readers over what they
  render, through a locator of the elements of the test (`test/dom-locator.ts`).
- **What the first runs showed.** The first full run of
  `integration-tests.yaml` with these sessions, on 2026-12-26, passed every case
  but the two of the walk above: 47 seconds for this session, whose limit is 600
  now, and 638 for the restricted one, whose limit is 1200 and was 900. The
  first run of `test-environment.yaml` passed: 506 seconds for the sessions of
  the real tier, of their 40 minutes, whose worst case the scale raises by 20:
  the 15 of "With the real project" and the 5 of the comparison of the row after
  the way back, which that section does not count. The row and kubectl read the
  two replicas 13 seconds after the scale. TESTING.md records the durations.
  The session of the rollout of SPEC-0009 is not on `main`, so its pull request
  holds that limit against both.

Amended by SPEC-0012, with its fifth pull request, whose "Notes and deviations"
say why: the walk left the step of the tests for a step of its own, after an
apply of its own, where its places, twelve now, share 1100 seconds in the same
way; so the apply on which the session of the MachinePools runs, that of the
session of the Machines, is the third of the job, and the session of the
ClusterClasses follows on it; and the job of the full scope has 176 minutes.

Decided while implementing the move to Cluster API `v1.15.1` on 2026-12-26,
under the delegation for M2. The set `machine-pools` was captured again at that
release, and the sketch of the details of its pool has the new names. Its
DevMachinePool says `status.initialization.provisioned` `true`, and no longer
`status.ready`, which the definition of that release does not have. The set
`machine-pool-states` (P12) was written again from the new one: the same eight
pools, with the same states and counters. What it says otherwise than P12:

- **An infrastructure pool that is ready** has
  `status.initialization.provisioned` `true` in the place of `status.ready`
  `true`. That of the pool that is provisioning has neither field, where P12
  says `false`: the development provider writes the new one only once it is
  `true`
  (cluster-api-v1.15.1:test/infrastructure/docker/reconcilers/backends/docker/dockermachinepool_backend.go:131-138).
  Each of the eight has the condition `Paused` too, as that release writes it.
- **The pool whose provider has made no Machine yet** has the condition
  `MachinesUpToDate`, `True` `NoReplicas`, and no other pool of the set has it:
  the controller writes it on a pool whose provider keeps Machines, also while
  there is none, and removes it from any other
  (cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller_status.go:113-145).
  It weighs Activity, and `True` it gives none ("The details", 12).
- **The deprecated `ReplicasReady` of the pool that is provisioning** is `True`,
  where P12 has none: once the controller reaches the workload cluster it finds
  as many replicas as references and ready Nodes, 0 of each
  (cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller_noderef.go:72-96).
  `v1.14.4` does the same, so this corrects the set and is no change of the
  release. The deprecated `Ready` of that pool stays `True`.
- **The message of the upgrade of its Cluster** has a colon after the version,
  "Cluster is upgrading to v1.37.0:"
  (cluster-api-v1.15.1:core/reconcilers/topology/cluster/status.go:228).

Amended by SPEC-0011, with its ninth pull request, whose "Notes and deviations"
say why: the session of the control planes follows that of the MachinePools on
the same apply, before that of the ClusterClasses; the places of the walk,
sixteen now, share 1160 seconds; and the job of the full scope has 212 minutes.

Amended by SPEC-0014, in its fourth pull request, as its "Changes to the
approved specs" says: for P11, the words "until SPEC-0014" go, since that spec
gives the KubeadmConfig no page; and for P15, the message of the deprecated
`BootstrapReady` of a pool is no longer as written when its reason is
`DataSecretGenerationFailed`: "(not shown: it can quote a file)" stands in its
place, on the page, in the details and in the tree (SPEC-0014, P12).

Decided while implementing, under the delegation for M2, after the runs of the
whole milestone in Freelens 2.2.0:

- **An infrastructure pool with no status** (P4, P6, P9, P16) answers "not
  known", and no longer "none": its provider has not said anything yet, and one
  that does keep Machines was told wrong for the first seconds, as "None: its
  provider keeps no Machines for this pool.". Why it is not known is "The field
  status.infrastructureMachineKind is not written yet.", in the tooltip of the
  Replicas, in the note of the Condition and under the sentence of the section
  Machines, in the list, in the details and in the tree; the counters say
  replicas, and the row of the ready Nodes does not show. A status without the
  field is still "none" (fact 8). The pool of the set `no-status` shows it.
- **The title of the column that is sorted** leaves the arrow of the sort its
  room, in every list of the extension: the host draws the arrow over the last
  31 px of the cell (freelens:table-cell.scss:80-90 and icon.scss:8 at
  v2.2.0), and it covered the last letters of a title that just fitted. The
  title keeps 23 px less, the 31 px without the padding of the cell, and its
  badge cuts it with its ellipsis before the arrow; no width of a column
  changes, and the title of any other column keeps the whole of its own. One
  rule, `src/renderer/pages/column-head.module.scss`, and one function, `head`
  of `src/renderer/pages/kind-list.tsx`, for the overview and for every page
  with a list. "Replicas" and "Nodes" at 1280 px are whole while the list is not
  sorted by them, and cut when it is.

Amended by SPEC-0018, in its second pull request, for "Goal" and P7: that the
view only reads stays true of what this spec specifies. The row Desired of the
section Replicas, in the page, in the panel and in the tree, ends with the button
Scale when the topology of the Cluster does not set the number (SPEC-0018, P2,
P4), a pool that is set outside Cluster API included: its confirmation says that
what sets it can write the number again. The words of the row do not change. The
scale subresource is still never requested.

Amended by SPEC-0023, as its "Changes to the approved specs" says, for "Scope"
and the section Nodes: each name of a Node is a button that opens that Node in
the workload cluster, proved by its name and its `uid` in `status.nodeRefs`, in
the page, in the panel and in the tree. A name that is no DNS name stays text.
Drawing the section still reads nothing there.

Amended by SPEC-0018, with the scaling of the workers of a topology, for P7: the
button Scale is there also for a MachinePool whose number the topology of its
Cluster sets, and writes the number of its entry in the topology. While the entry
and the pool hold two numbers, the row Desired goes on with ", which asks for 5",
and its tooltip has one line more (SPEC-0018, P9). The words of the list and of its
search do not change, and the scale subresource is still never requested.

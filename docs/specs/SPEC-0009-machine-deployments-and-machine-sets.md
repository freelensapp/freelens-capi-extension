# SPEC-0009: MachineDeployments and MachineSets, lists and details

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.0-beta.1`, commit `7c5d60c`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  the last four Verified on `main`, and [SPEC-0008](SPEC-0008-machines.md),
  Approved, the model of a view of M2 that this spec builds on: the grammar of
  its list, its filter by Cluster (SPEC-0008, P2), its shared sections
  (SPEC-0008, P1), its stores outside the filter (SPEC-0008, P7), the kinds of
  the providers as dependent stores (SPEC-0008, P8) and the order of the sidebar
  (SPEC-0008, P10). The models that SPEC-0004 gave a MachineDeployment and a
  MachineSet as context (SPEC-0004, P1), the details of a node of the tree that
  SPEC-0005 gives them (SPEC-0005, P17), the read of the providers that every
  view holds (SPEC-0006, P20), and the pass of SPEC-0007, which this view joins.
  The second pull request of SPEC-0008, which brought the rules P1, P2 and P7
  that the pull requests of this spec apply, is on `main`, and SPEC-0008 is
  cited as it stands there, with its "Notes and deviations".
  [SPEC-0010](SPEC-0010-machine-pools.md), the view of the MachinePools.
  SPEC-0009 and SPEC-0010 are approved together and land on `main` in one
  pull request, since each cites the other and neither holds alone. SPEC-0010
  applies to a pool the rules that this spec states for a view of a kind with
  replicas, the parameter `owner` of the page of the Machines with the words of
  `data-capi-opens` (P10), the words of who sets the replicas (P8), the doors
  of the details of a Cluster (P5), the rows of Place that are the object's
  own (P7) and where a reference to a kind with a page goes (P11), and states
  the module of the sections of a kind with replicas, with the format of the
  rows of the template, and the order of the versions reported, which this
  spec takes (SPEC-0010, P2, P5; P3, P7).
- **Approval:** Approved on 2026-12-08 under the maintainer's delegation for
  the work inside M2, together with SPEC-0010, after four independent reviews
  applied in full and a pass over the two specs side by side; the spec as
  drafted at that date, P1 to P15 included; where a KubeadmConfigTemplate
  opens, by the decision of the maintainer of 2026-12-08 on the
  KubeadmConfigs (P11, P12); it is reviewed with the rest of M2 at its review

## Goal

An operator sees every MachineDeployment and every MachineSet of the namespaces
they chose, live, with its health and its activity in the words of the project,
the Cluster it belongs to, the Machines it has against those asked of it, how
many of them are up to date, and the version it wants; and, for a MachineSet,
the MachineDeployment that controls it and whether it is the current one of a
rollout. One click opens the details, which explain the object part by part: who
sets its replicas and within which bounds, how its rollout is set and how far it
has gone, its MachineSets by revision with the Machines of each, what the
project says holds it, the template of its Machines, and how it remediates. The
Machines of each are one more click away, in the list of the Machines. The view
only reads.

## Upstream reference

The sources were read at the tag and commit of each. They are a reference for
behavior and for the domain: no code, text or style is copied from them. The
facts come from SPEC-0001, R2.56 to R2.65, R2.97 to R2.102, R3.2 to R3.9, R3.21,
R3.22, R4.40 to R4.46 and R4.62 to R4.68, and the rules of status from
SPEC-0003, which every rule below cites; where a rule needs a fact that neither
holds, it cites the source.

| Source                                   | At                          | Read for                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api`            | `v1.14.4`, `4356c154f4a7`   | The types and the definitions of MachineDeployment and MachineSet at `v1beta2`; their controllers, the status and each condition, the rollout and its planner, the revisions, the remediation of a MachineSet, the deletion, what a pause covers; their webhooks; the book, "MachineDeployment" and "MachineSet" of the controllers, the two concepts, and the page of the autoscaler |
| `kubernetes-sigs/cluster-api`            | `v1.15.0-beta.1`, `7c5d60c` | What the next minor changes in the two kinds: two reasons of `RollingOut`, a line of its message, and the finalizers of the topology                                                                                                                                                                                                                                                  |
| `freelensapp/freelens`                   | `v2.1.0`, `c4700f9`         | The list layout, the drawer, the details of the host, the stores and their subscriptions, the navigation, the themes, as SPEC-0004 and SPEC-0005 read them                                                                                                                                                                                                                            |
| `freelensapp/freelens-example-extension` | `5c75d60`                   | The template, which the kit pins                                                                                                                                                                                                                                                                                                                                                      |

As in SPEC-0004, a path with no prefix is in `kubernetes-sigs/cluster-api` at
`v1.14.4`, and any other path is prefixed with the name of its source and a
colon; `kit` is the Freelens extension kit at `v0.1.9`, `crd-md` is
`core/config/crd/bases/cluster.x-k8s.io_machinedeployments.yaml` and `crd-ms` is
`core/config/crd/bases/cluster.x-k8s.io_machinesets.yaml`. The documents of this
repository are cited by their name and a section. A statement that SPEC-0001
marks as an inference keeps that mark here, and an inference of this spec is
marked as one. A rule that SPEC-0001, SPEC-0003 to SPEC-0006, SPEC-0008 and the
kit do not settle is marked "Proposed:" with its reason and the facts it rests
on, and numbered from P1 in the order in which it was first proposed. A rule of
another spec is always cited with its spec, as "SPEC-0008, P2", so that the
series never mix. Every rule proposed here is listed again under "Notes and
deviations", and every rule of an approved spec that it changes under "Changes
to the approved specs".

## Scope

Included:

- The models of MachineDeployment and of MachineSet at `v1beta2`, each with its
  whole types written from the schema of the release (SPEC-0001, A4), listed in
  `customResources` (SPEC-0001, A7), in place of the models that SPEC-0004 gave
  the status model as context (SPEC-0004, P1).
- The page of the MachineDeployments and the page of the MachineSets (P1), with
  their sidebar entries, the fourth and the fifth child of the root entry of the
  extension (SPEC-0008, P10).
- The two lists, in the grammar of the kit, of SPEC-0004 and of SPEC-0008, with
  the status of SPEC-0003, each with its filter by Cluster (SPEC-0008, P2) and
  its filter by state (P6).
- The details of each kind: the extension's own, which the list opens
  (SPEC-0001, A7), the same content in the details of the host (SPEC-0004, S5),
  and the sections and rows shared with the details of the node of the same
  object in the tree of its Cluster (SPEC-0005, P17), so that a
  MachineDeployment and a MachineSet read the same everywhere (P7).
- What the details add to what the tree shows of the two kinds today: who sets
  the replicas and the bounds of the autoscaler, the strategy of the rollout
  with its numbers, the MachineSets of a MachineDeployment by revision, the
  template of the Machines, the settings of the remediation, and the way to the
  Machines of each.
- The Machines of each: a filter of the page of the Machines by their owner,
  beside its filter by Cluster (P10).
- The reads of the two pages, through the subscription of the list layout of the
  host (SPEC-0004, P19), with the templates of the providers that their objects
  name (P12), and those of the details of an object outside the namespaces of
  its page, through stores of their own (SPEC-0004, P31; P13).
- The states that are not the happy one.
- The documents that this view changes, in the same pull request (kit,
  `docs/process.md`, "The loop"): DESIGN.md ("Navigation", the children of the
  root entry and where the references to the two kinds go, and "Words", the
  words of this view), ARCHITECTURE.md ("The models", the two models),
  ARCHITECTURE.md ("What it reads"), TESTING.md (the fixture set that this view
  adds, the writes of its sessions, and the durations and the limits of its
  sessions and of the walk with its entries) and TRY-IT.md (the walk through
  this view on the demo), the README ("Supported APIs", the rows of the two
  kinds, and "Permissions", what the two pages and the details of the two kinds
  read: their kinds and their dependent stores, the templates of the providers
  that their objects name with their definitions read by name, and no
  KubeadmConfigTemplate, which the tree alone lists (P12; SPEC-0005, "What the
  tree reads")), and the pass of SPEC-0007 (its catalog, with the entries of
  this view).

Excluded, and where it goes:

- Every action on the two kinds: scaling one, SPEC-0018; restarting a rollout,
  SPEC-0020; pausing and resuming one of them, or the rollouts of a
  MachineDeployment, which no row of the roadmap names yet, since the row of
  SPEC-0019 names a Cluster alone (ROADMAP.md, M3): a point for the review of M2
  ("Notes and deviations"). The scale subresource of the two kinds (fact 1) is
  never requested.
- MachinePools: SPEC-0010. Control planes, their rollouts and their own filter
  of the Machines: SPEC-0011.
- The topology that manages a MachineDeployment, beyond the name that it gives
  it and whether it sets its replicas (P8), and the ClusterClass behind it:
  SPEC-0012.
- MachineHealthChecks, their targets and their remediations, beyond the settings
  of a MachineDeployment and the conditions that a remediation writes on the two
  kinds: SPEC-0013.
- KubeadmConfigTemplates and their content: SPEC-0014. This view names one and
  reads none (P12).
- The events of the two kinds: SPEC-0017.
- The Machines of each beyond the way to their list: SPEC-0008, whose page lists
  them.
- Whether an autoscaler runs, and what it decided: the autoscaler is no part of
  the release, whose book points to the documents of that project
  (docs/book/src/tasks/automated-machine-management/autoscaling.md:3-11); the
  view shows the bounds that the annotations of the object give (fact 4).
- A history of the rollouts, or the way back to an older template: the release
  keeps no template of a rollout beyond the MachineSets that still exist (fact
  5), and `clusterctl alpha rollout` has the commands `pause`, `resume` and
  `restart` alone (SPEC-0001, R4.62).
- A filter of the lists by their state with buttons: the search on the words of
  the state columns is the filter by state of each list (P6), as SPEC-0008, P3
  settled for the Machines.
- The Secret that `spec.template.spec.bootstrap.dataSecretName` names: never
  read, as no Secret is (SPEC-0001, A3; kit, `docs/safety.md`).

## The host and the project, as read

What the two kinds carry, as the facts of SPEC-0001 record it, with the lines of
the sources where this spec needs more than SPEC-0001 holds:

1. **Two kinds.** MachineDeployment and MachineSet are in `cluster.x-k8s.io`,
   namespaced, each served at `v1beta1`, deprecated, and `v1beta2`, the storage
   version; their short names are `md` and `ms`; each has the `status`
   subresource and the `scale` subresource, on `spec.replicas`,
   `status.replicas` and `status.selector` (crd-md:9-19, 60-61, 858-865, 912,
   1723-1730; crd-ms:9-19, 51-52, 750-757, 796, 1517-1524; SPEC-0001, R4.41).
   The printer columns of a MachineDeployment at `v1beta2` are Cluster,
   Available, the condition, Desired, Current, Ready, Available, the counter,
   Up-to-date, Paused, Phase, Age and Version, and those of a MachineSet are
   Cluster, Desired, Current, Ready, Available, Up-to-date, Paused, Age and
   Version, Paused at priority 10 in both (SPEC-0001, R1.10; crd-md:866-911;
   crd-ms:758-795). A MachineSet has no phase and no `Available`
   (api/core/v1beta2/machineset_types.go:300-351).
2. **What they name.** `spec.clusterName` names the Cluster of their namespace,
   immutable, and the template of a MachineDeployment must name the same Cluster
   (SPEC-0001, R3.2; api/core/v1beta2/machinedeployment_types.go:237-241;
   core/webhooks/admission/machinedeployment.go:205-224). `spec.template` is a
   `MachineTemplateSpec`, labels and annotations and the whole spec of a Machine
   (api/core/v1beta2/machineset_types.go:259-270;
   api/core/v1beta2/machine_types.go:416-531): the references to the bootstrap
   template and to the infrastructure machine template,
   `ContractVersionedObjectReference` with the version from the contract labels
   of the definition (SPEC-0001, A2), or `bootstrap.dataSecretName` in the place
   of the first; the version, which the webhooks prefix with `v`
   (core/webhooks/admission/machinedeployment.go:130-134;
   core/webhooks/admission/machineset.go:115-118); the failure domain,
   `minReadySeconds`, the readiness gates, the three limits of the deletion and
   the taints, as SPEC-0008 reads them of a Machine (SPEC-0008, facts 9 and 10).
   The controllers take a reference for a template when its kind ends in
   `Template`, and give each template an owner reference to the Cluster
   (core/reconcilers/machinedeployment/machinedeployment_controller.go:632-684;
   SPEC-0001, R3.3). `spec.selector` selects the Machines, and `status.selector`
   is the same selector as a string
   (api/core/v1beta2/machinedeployment_types.go:269-273, 438-444).
3. **Who owns whom.** A MachineDeployment is owned, not controlled, by its
   Cluster, and carries the label `cluster.x-k8s.io/cluster-name`
   (core/reconcilers/machinedeployment/machinedeployment_controller.go:281-289;
   core/webhooks/admission/machinedeployment.go:87-90). It controls its
   MachineSets: it creates each with a controller reference, adopts a MachineSet
   with no controller that its selector matches, and gives each the label
   `cluster.x-k8s.io/deployment-name`
   (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:278-279,
   300-313;
   core/reconcilers/machinedeployment/machinedeployment_controller.go:311-327,
   505-558; SPEC-0001, R3.4 to R3.6). A MachineSet that no MachineDeployment
   controls and that carries no such label is stand-alone: its controller makes
   the Cluster its owner, not its controller
   (core/reconcilers/machineset/machineset_controller.go:512-530, 1446-1471). A
   MachineSet controls its Machines: those that its selector matches and that
   nothing else controls, the deleting ones included, an orphan among them
   adopted (core/reconcilers/machineset/machineset_controller.go:602-650,
   1372-1378). Under a managed topology the two kinds carry the label
   `topology.cluster.x-k8s.io/owned`, and a MachineDeployment the label
   `topology.cluster.x-k8s.io/deployment-name` with its name in the topology
   (SPEC-0001, R3.9; api/core/v1beta2/common_types.go:32-37); its MachineSets
   carry that label too, with the labels of the template of their
   MachineDeployment, which the controller gives each of them
   (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:301-309;
   `integration/fixtures/machine-without-node/machineset.yaml`, line 17). The
   owner of an object is read from its owner references, never from those labels
   (SPEC-0003, "What it takes and returns").
4. **The replicas, and who sets them.** `spec.replicas` is always set: the
   webhook of each kind defaults an unset one, to 1, or, when the object carries
   both annotations
   `cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size` and
   `-max-size`, to the minimum for a new object and to the old value brought
   into those bounds otherwise (SPEC-0001, R2.98;
   core/webhooks/admission/machinedeployment.go:360-430;
   core/webhooks/admission/machineset.go:95-99, 307-401;
   api/core/v1beta2/common_types.go:187-205). The annotations are the
   autoscaler's, set on a MachineDeployment or a MachineSet, and the project
   reads them for that default and in the webhook of the Cluster, which refuses
   a topology that sets the replicas of a MachineDeployment while that entry of
   the topology, or its class, carries one of them
   (api/core/v1beta2/common_types.go:187-205;
   docs/book/src/tasks/automated-machine-management/autoscaling.md:13-28;
   core/webhooks/admission/cluster.go:1046-1100). Under a managed topology the
   topology controller writes the replicas of a MachineDeployment from the
   Cluster when the topology sets them, and leaves the field to someone else
   when it does not (SPEC-0001, R2.102, A11). A MachineDeployment sets the
   replicas of its MachineSets (SPEC-0001, R4.43), and a scale of a MachineSet
   that a MachineDeployment controls is undone, an inference of SPEC-0001
   (R4.46). The counters of a MachineSet are `status.replicas`, the Machines
   that it controls, the deleting ones included, and `readyReplicas`,
   `availableReplicas` and `upToDateReplicas`, the Machines whose condition of
   that name is `True`, those in an in-place update left out; a
   MachineDeployment sums the counters and the versions of its MachineSets, and
   each counter is unset while no MachineSet reports it (SPEC-0001, R2.56,
   R2.60; core/reconcilers/machineset/machineset_controller_status.go:78-109;
   core/reconcilers/machinedeployment/machinedeployment_status.go:76-88).
   `status.versions` counts each Machine at the version that its kubelet
   reports, and at that of its spec while it reports none
   (internal/util/version/version.go:63-93).
5. **The rollout.** `spec.rollout.strategy.type` is `RollingUpdate`, the
   default, or `OnDelete`; a rolling update has `maxSurge`, 1 by default, and
   `maxUnavailable`, 0 by default, each a number or a percentage of the desired
   Machines, the first rounded up and the second down. The webhook refuses the
   two only when both are the number 0, so that two percentages of 0 pass; when
   both resolve to 0 the controller takes an unavailable of 1, and it never
   takes an unavailable above `spec.replicas`
   (api/core/v1beta2/machinedeployment_types.go:34-44, 314-362;
   core/webhooks/admission/machinedeployment.go:102-118, 253-285;
   core/reconcilers/machinedeployment/mdutil/util.go:282-293, 729-748). The
   controller finds, among the MachineSets that the MachineDeployment controls,
   the one whose template matches its own, whatever the fields that it
   propagates in place: that is the new MachineSet, and every other one is old;
   the comparison reads the version, the bootstrap, the infrastructure reference
   and the failure domain, and `spec.rollout.after`, once passed, asks for a
   MachineSet created after it
   (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:109-113;
   core/reconcilers/machinedeployment/mdutil/util.go:359-410, 448-537;
   SPEC-0001, R4.67). With no such MachineSet it creates one, then scales the
   new one up and the old ones down within the two numbers; under `OnDelete` an
   old MachineSet creates no Machine, its annotation
   `cluster.x-k8s.io/disable-machine-create` set to `true`, and loses one when
   the user deletes it, or when a scale down of the MachineDeployment takes it,
   the oldest MachineSet first
   (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:141-158,
   203-211;
   core/reconcilers/machinedeployment/machinedeployment_rollout_rollingupdate.go:72-107;
   core/reconcilers/machinedeployment/machinedeployment_rollout_ondelete.go:33-149;
   api/core/v1beta2/machinedeployment_types.go:43-44). The annotation
   `machinedeployment.clusters.x-k8s.io/revision` numbers the rollouts: the new
   MachineSet takes the highest number among the others plus one, never a lower
   one than it has; an old one keeps its own; and the MachineDeployment carries
   the number of its new MachineSet
   (core/reconcilers/machinedeployment/mdutil/util.go:105-132, 199-255;
   core/reconcilers/machinedeployment/machinedeployment_controller.go:455-461;
   SPEC-0001, R3.22). The MachineSet controller itself tells the current
   MachineSet of a MachineDeployment by the equality of the two annotations
   (core/reconcilers/machineset/machineset_controller.go:1452-1458). Inference,
   of this spec, from the code and not from a run: while the rollouts are paused
   and no MachineSet is the new one, none whose template matches or, once
   `spec.rollout.after` has passed, none created after it
   (core/reconcilers/machinedeployment/mdutil/util.go:518-535), the planner
   computes no revision and
   the controller writes the annotation of the MachineDeployment empty, so that
   no MachineSet that carries a revision is the current one then
   (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:141-144,
   160-184;
   core/reconcilers/machinedeployment/machinedeployment_controller.go:455-461).
   Once a rollout is complete, every desired Machine up to date and available
   and no other left, the controller deletes the old MachineSets that have no
   Machine and want none
   (core/reconcilers/machinedeployment/machinedeployment_rollout_rollingupdate.go:39-69;
   core/reconcilers/machinedeployment/machinedeployment_sync.go:311-360;
   core/reconcilers/machinedeployment/mdutil/util.go:648-658): no template of an
   earlier rollout is kept beyond the MachineSets that exist, and a deprecated
   annotation of a MachineSet,
   `machinedeployment.clusters.x-k8s.io/revision-history`, keeps the numbers
   that it had before and nothing else
   (core/reconcilers/machinedeployment/mdutil/util.go:176-179, 223-238). Some
   fields of a MachineDeployment reach its MachineSets with no rollout: its
   annotations, the two of the autoscaler among them (fact 4), but those that
   the controllers keep for themselves, and, beside them, two that the
   controller writes on every MachineSet,
   `machinedeployment.clusters.x-k8s.io/desired-replicas`, `spec.replicas` of
   the MachineDeployment, and `machinedeployment.clusters.x-k8s.io/max-replicas`,
   `spec.replicas` plus the surge as the controller resolved it, which is 0
   under `OnDelete`
   (core/reconcilers/machinedeployment/mdutil/util.go:134-147, 183-197, 295-303;
   api/core/v1beta2/machinedeployment_types.go:49-57), the labels and the
   annotations of the template, the deletion order, the naming of the Machines,
   `minReadySeconds`, the readiness gates, the three limits of the deletion and
   the taints
   (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:296-334;
   docs/book/src/developer/core/controllers/machine-deployment.md:15-26;
   SPEC-0001, R2.101). A Machine can also move from an old MachineSet to the new
   one and be updated in place, which the controllers track with annotations of
   their own under `in-place-updates.internal.cluster.x-k8s.io`, behind the gate
   `InPlaceUpdates`, off at `v1.14.4`
   (api/core/v1beta2/machineset_types.go:37-58;
   api/core/v1beta2/machine_types.go:91-100; feature/feature.go:84-86, 110); the
   views read no gate (SPEC-0001, A10), and such a Machine reads Updating, as
   the model has it (SPEC-0003, "Activity").
6. **The conditions of a MachineDeployment**, a closed set (SPEC-0001, R2.62).
   `Available` sums it up, computed and not merged: `True` when the available
   Machines are at least `spec.replicas` less `maxUnavailable`, `False`
   `NotAvailable` otherwise, with the two numbers in its message, and "Deletion
   in progress" on a deleting one (SPEC-0001, R2.63;
   core/reconcilers/machinedeployment/machinedeployment_status.go:128-188).
   `RollingOut` is `True` while a Machine that its selector matches has
   `UpToDate` `False`; its message counts those Machines and lists why they are
   not up to date, the version first (SPEC-0001, R2.64;
   core/reconcilers/machinedeployment/machinedeployment_status.go:190-242).
   `ScalingUp` and `ScalingDown` compare `spec.replicas`, 0 for a deleting
   object, with the sum of `status.replicas` of the MachineSets; the first says
   when a template that the object names does not exist, and the second names
   the Machines that have been deleting for more than 15 minutes and what the
   delay is likely due to
   (core/reconcilers/machinedeployment/machinedeployment_status.go:244-354,
   528-611; core/reconcilers/machinedeployment/mdutil/util.go:550-559).
   `MachinesReady` and `MachinesUpToDate` aggregate `Ready` and `UpToDate` over
   the Machines that the selector matches, the second leaving out a Machine
   younger than 10 seconds that has no `UpToDate` yet
   (core/reconcilers/machinedeployment/machinedeployment_controller.go:187-196;
   core/reconcilers/machinedeployment/machinedeployment_status.go:356-439).
   `Remediating` aggregates `OwnerRemediated` over the Machines to remediate,
   and at rest names the Machines that are not healthy and will not be
   remediated
   (core/reconcilers/machinedeployment/machinedeployment_status.go:441-478,
   613-639). The phase is `ScalingUp`, `ScalingDown`, `Running`, the deprecated
   `Failed`, or `Unknown`, from the replicas alone, and `ScalingDown` for a
   deleting object (SPEC-0001, R2.61;
   core/reconcilers/machinedeployment/machinedeployment_status.go:102-126);
   inference, of SPEC-0001, R2.61: a rollout with a surge reads `ScalingDown`,
   and `Running` says nothing of readiness.
7. **The conditions of a MachineSet**, a closed set with no summary (SPEC-0001,
   R2.57, R2.58). `ScalingUp` carries, in its message, what holds a scale up:
   each preflight check that did not pass, and a template that does not exist
   (SPEC-0001, R2.59;
   core/reconcilers/machineset/machineset_controller_status.go:111-175). A
   MachineDeployment says in its own `ScalingUp` that a template is missing, and
   never what the preflight checks say
   (core/reconcilers/machinedeployment/machinedeployment_status.go:273-300):
   what holds a rollout is often written on its new MachineSet alone.
   `ScalingDown` counts the Machines but those that an old MachineSet moved to
   it and whose move is not acknowledged yet, and `Deleting` counts the Machines
   left (core/reconcilers/machineset/machineset_controller_status.go:177-234,
   392-434; api/core/v1beta2/machine_types.go:91-96). The deprecated block keeps
   a failure reason and a failure message, which a MachineDeployment has not
   (api/core/v1beta2/machineset_types.go:361-430;
   api/core/v1beta2/machinedeployment_types.go:489-532).
8. **The remediation.** A MachineSet deletes its Machines that a health check
   found unhealthy and that wait for their owner (SPEC-0001, R2.54;
   core/reconcilers/machineset/machineset_controller.go:1615-1670, 1795-1827).
   Under a MachineDeployment only the current MachineSet does: on any other the
   Machines get `OwnerRemediated` `False` `CannotBeRemediated`, since the
   rollout removes them
   (core/reconcilers/machineset/machineset_controller.go:1676-1695). The
   MachineSet controller finds that MachineDeployment by the label
   `cluster.x-k8s.io/deployment-name` of the MachineSet, read as a name in its
   namespace, and not by an owner reference; with the label and no object of
   that name, it skips the test of the revision and the bound, and remediates
   every such Machine at once
   (core/reconcilers/machineset/machineset_controller.go:245-251, 1324-1338,
   1446-1450, 1676-1680). `spec.remediation.maxInFlight` of the
   MachineDeployment, a number or a percentage of `spec.replicas`, bounds the
   remediations in flight, each a
   deleting Machine whose `OwnerRemediated` says `MachineDeleting`; past it the
   others wait, `RemediationDeferred`, with the bound in their message; unset,
   every such Machine is remediated at once
   (api/core/v1beta2/machinedeployment_types.go:364-384;
   core/reconcilers/machineset/machineset_controller.go:1672-1674, 1697-1757).
   The preflight checks of the MachineSet hold a remediation as they hold a
   scale up (core/reconcilers/machineset/machineset_controller.go:1759-1793).
9. **The pause, in two forms.** An object of either kind is paused when its
   Cluster has `spec.paused` or the object carries the annotation
   `cluster.x-k8s.io/paused`: its controller then writes `Paused` `True`, whose
   message says which of the two holds, or both, and returns before it computes
   anything else, so that every other field keeps its last value (SPEC-0001,
   R2.2; util/paused/paused.go:94-123;
   core/reconcilers/machinedeployment/machinedeployment_controller.go:178-180;
   core/reconcilers/machineset/machineset_controller.go:211-213). `spec.paused`
   of a MachineDeployment is another thing: it stops the rollouts, no new
   MachineSet being created, while the object still writes its status and still
   scales, but for a number that waits under `OnDelete` (SPEC-0018, F13), and the
   `Paused` condition does not follow it (SPEC-0001, R2.65, R4.44;
   core/reconcilers/machinedeployment/machinedeployment_controller.go:331-333;
   core/reconcilers/machinedeployment/machinedeployment_sync.go:40-81). The
   types of the two kinds have no field that says who set a pause
   (api/core/v1beta2/machinedeployment_types.go:235-295, 422-479;
   api/core/v1beta2/machineset_types.go:61-110, 300-351).
10. **The deletion.** A deleting MachineDeployment deletes its MachineSets and
    waits for them, and a deleting MachineSet its Machines; each keeps its
    finalizer until none is left, and says in `Deleting`, `True` with the reason
    `Deleting`, how many Machines are left and which have been deleting for more
    than 15 minutes
    (core/reconcilers/machinedeployment/machinedeployment_controller.go:475-502;
    core/reconcilers/machineset/machineset_controller.go:573-600;
    core/reconcilers/machinedeployment/machinedeployment_status.go:480-526;
    core/reconcilers/machineset/machineset_controller_status.go:392-434;
    SPEC-0001, R3.23). The condition has no stages, unlike that of a Machine:
    its reasons are `Deleting`, `NotDeleting` and `InternalError`
    (api/core/v1beta2/machinedeployment_types.go:218-233;
    api/core/v1beta2/machineset_types.go:242-257; SPEC-0008, fact 9).
11. **What the next minor changes.** At `v1.15.0-beta.1` the types of the two
    kinds keep their fields. `RollingOut` of a MachineDeployment gains the
    reasons `WaitingForRolloutDecision` and `RolloutBlocked`, and its message a
    line, after the one that counts the replicas, that says that the rollout is
    blocked because `spec.paused` is set (SPEC-0001, R1.31;
    cluster-api-v1.15.0-beta.1:api/core/v1beta2/machinedeployment_types.go:163-169;
    cluster-api-v1.15.0-beta.1:core/reconcilers/machinedeployment/machinedeployment_status.go:230-247).
    The finalizers of the topology on the two kinds are deprecated and no longer
    set
    (cluster-api-v1.15.0-beta.1:api/core/v1beta2/machinedeployment_types.go:25-31;
    cluster-api-v1.15.0-beta.1:api/core/v1beta2/machineset_types.go:29-35). The
    view shows a reason as written, and the status model reads the two, which
    this release never writes: `WaitingForRolloutDecision` as progress and
    `RolloutBlocked` as Blocked (SPEC-0003, P1, P18, as amended on 2026-12-26).
12. **What the host and the tool show of them.** The list of the host for either
    kind shows the printer columns of fact 1 without Paused, and for a
    MachineDeployment two columns titled Available, one for the condition and
    one for the counter (SPEC-0001, R7.3, R7.4); the details of the host show
    the metadata, the printer columns, the conditions painted by their status,
    which paints a negative condition at rest, `False`, as an error, and the
    events (SPEC-0001, R7.5, R7.6); their menu holds the actions of the host,
    which the views of the extension never open for an object of Cluster API
    (SPEC-0001, A7). The tree of a Cluster shows each MachineDeployment under
    Workers and each MachineSet under its MachineDeployment, with their status,
    the available Machines of the desired and the version, and their details
    with every counter, the versions and the templates that they name
    (SPEC-0005, P7, P17; `src/common/views/node-details.ts`). `clusterctl
    describe cluster` shows a MachineDeployment with its `Available`, its
    replicas and its counters, and a MachineSet, with no status, only with
    `--show-machinesets` (SPEC-0001, R4.11, R4.20, R4.22).

## Design

### Two lists with their details, and why

The task comes first (kit, `docs/design.md`, "Start from the tasks"). An
operator who runs clusters with Cluster API comes to the MachineDeployments and
the MachineSets with these questions:

1. **Notice**, across every Cluster of the namespaces they chose, the groups of
   workers that have fewer Machines than asked, that roll out, scale or
   remediate, for how long, that are held or paused, or whose Machines are not
   up to date: among many, at a glance.
2. **Understand** one of them: are the replicas what I asked, and who sets them;
   what may the autoscaler do; is a rollout going, how far, and what holds it;
   which MachineSets it has, the old and the new, and how many Machines each;
   which version it wants and which its Machines report; is it paused, and by
   which form of pause; how it remediates.
3. **Find** what it is made of and go there: its Cluster, its MachineSets, the
   Machines of each, the templates that its Machines are made from.

A list is the shape of the first, as it is for the Clusters and for the Machines
(SPEC-0004, "A list with its details, and why"; SPEC-0008, "A list with its
details, and why"), and the details are the shape of the second and the third.
The tree of a Cluster already shows the two kinds (SPEC-0005), but one Cluster
at a time: the first question crosses the Clusters. Both the lists and the
details are the components of the host (kit, `docs/design.md`, "Lists",
"Details"), so the view is standard.

**P1.** Proposed: each of the two kinds has a page of its own, with its list,
its details and its sidebar entry, titled "Machine Deployments" and "Machine
Sets", and neither is only a part of the other. The kit asks one entry for each
resource and forbids a page of resources with no details (kit, `docs/design.md`,
"Navigation", "Forbidden"), and the exit of M2 asks a view of every kind that a
management cluster holds (ROADMAP.md, M2). A MachineSet is not always a part of
a MachineDeployment: a stand-alone one is owned by its Cluster alone (fact 3),
and the fixtures hold two that no MachineDeployment controls, one owned by its
Cluster and one with no owner yet (TESTING.md, "The fixtures",
`machine-without-node`, `no-status`); and during a rollout the question "which
MachineSet still holds the old Machines" crosses the MachineDeployments, which a
list of the MachineSets sorted by their owner and their revision answers (P4).
The page of the MachineDeployments carries the task of every day, and the
MachineSets of one of them show inside its details (P9), so an operator opens
the page of the MachineSets only for what that table does not hold. The titles
are humanized, in Title Case, as the kit asks of a title of the sidebar (kit,
`docs/design.md`, "Navigation"), where DESIGN.md, "Words" keeps the words of the
project as it writes them: the kind stays as written wherever it is named as a
kind, in the title of the details, in a column and in a message, and the two
titles alone are humanized, as "Workload Clusters" is (SPEC-0004, P4).

What the view shows, point by point, with what the host shows of any custom
resource and what `clusterctl describe cluster` shows of the two kinds (fact
12):

1. **The health in the words of the project**: `Available` sums a
   MachineDeployment up, and the available Machines against those asked stand
   for the summary that a MachineSet lacks (SPEC-0003, the rules of MachineSet
   and MachineDeployment, P9). The host shows the status of `Available` of a
   MachineDeployment as a column and no health of a MachineSet; the tool shows
   `Available` and its reason on the row of a MachineDeployment and nothing on
   that of a MachineSet (SPEC-0001, R4.22).
2. **What the object is doing**: its activities and for how long, Rolling out,
   Rollout paused, Scaling up, Scaling down, Remediating, Provisioning,
   Replacing, Paused and Deleting (SPEC-0003, "Activity"). The host shows the
   phase of a MachineDeployment, which reads `ScalingDown` during a rollout with
   a surge (fact 6).
3. **The tone and the freshness of the health**, as every view shows them
   (SPEC-0003, D2, "Freshness"), the mark Controller not available among them
   (SPEC-0006, P20).
4. **The replicas**: the available Machines of those asked in the list, every
   counter in the details, and who sets the number asked: the topology of the
   Cluster, the MachineDeployment of a MachineSet, or the object itself, within
   the bounds that the annotations of the autoscaler give (fact 4). The host and
   the tool show the counters; neither says who sets them.
5. **The rollout**: how many Machines are up to date, the strategy with its two
   numbers, the revision, the MachineSets of the MachineDeployment with the
   current one marked, and what the project says of a rollout that does not
   move, on the MachineDeployment and on its current MachineSet (facts 5 to 7).
   The host shows the counter Up-to-date; the tool shows the MachineSets only
   with a flag, and with no status.
6. **The version**: the one that the template wants, and those that the Machines
   report when they differ (fact 2, fact 4).
7. **The pause, in its two forms**, said apart: the pause of the object, with
   what set it, and the pause of the rollouts of a MachineDeployment, which
   leaves it scaling but in one case (fact 9). The host shows the `Paused`
   condition alone.
8. **The template of the Machines**: the references as links, the limits of the
   deletion, the readiness gates and the taints (fact 2).
9. **The remediation**: the bound of the remediations in flight, and that only
   the current MachineSet remediates (fact 8).
10. **The Machines of each**, one click away, in the list of the Machines (P10),
    the references as links (P11), **the conditions with their weight**
    (SPEC-0003, H3), and **every refusal said as one** (kit, `docs/design.md`,
    "States that are not the happy one").

A sketch of the details of a MachineDeployment that rolls out, with the names of
the set `rolling-out` shortened and with the messages left out:

```text
MachineDeployment: freelens-capi-rolling-out-md-0-t96dp          [copy] [x]
  (the metadata of the host)
Status
  Health          [Degraded] on Available, in the tone of progress
  Activities      [Provisioning 1m40s] [Rolling out 2m10s]
                  (the lines of RollingOut, nested)
  Available       True  Available  since 10:04, 3h
  Issues          MachinesReady  False  NotReady
  Phase           ScalingDown
Place
  Cluster         freelens-capi-rolling-out                     (the Clusters)
  Topology        md-0, managed by the topology of its Cluster
  Selector        cluster.x-k8s.io/cluster-name=freelens-capi-rolling-out,...
Replicas
  Desired         2 Machines, set by the topology of its Cluster
  Current         3 Machines
  Ready           2 Machines
  Available       2 Machines
  Up to date      1 Machine
Versions
  Wanted          v1.37.0
  Reported        v1.37.0: 3 Machines
Rollout
  Strategy        RollingUpdate, max surge 1, max unavailable 0
                  no Machine created past 3 during a rollout
  Rollout after   10:01:50, passed
  Revision        2
  MachineSets     Revision   Name       Replicas Version Activity     Condition
                  2 Current  ...-k525t  0/1      v1.37.0 Provisioning Unhealthy
                  1 Old      ...-xkg62  2/2      v1.37.0 Idle         Healthy
                  (each row ends with its door: 1 Machine, 2 Machines)
Machines          3 Machines: 1 Unhealthy, 2 Healthy             (the Machines)
Template
  Bootstrap       KubeadmConfigTemplate ...-md-0-zq7j4              (the tree)
  Infrastructure  DevMachineTemplate ...-md-0-hcxz5                 (the host)
  Node deletion   not set: a Machine takes 10s when it is created
Remediation       No bound
Conditions        [Ok] Available ... [Activity] RollingOut ... [At rest] Paused
```

### What the view reads

| Kind                                                                            | Version                                   | Where                                                                                               | For                                                                                                                                                                                                                                    | Facts                                  |
| ------------------------------------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| MachineDeployment                                                               | `v1beta2`                                 | The namespaces of the filter (SPEC-0004, P19); the namespace of an object opened outside them (P13) | The rows and the details of its page; on the page of the MachineSets, the owner of a MachineSet, its revision, its topology and its bound of the remediations                                                                          | facts 3, 5, 8                          |
| MachineSet                                                                      | `v1beta2`                                 | The same                                                                                            | The rows and the details of its page; on the page of the MachineDeployments, the MachineSets of each, for its Rollout section and for the way to its Machines, as the status model reads them (SPEC-0003, "What it takes and returns") | facts 3, 5                             |
| Machine                                                                         | `v1beta2`                                 | The same                                                                                            | `machines` of the model of each object, and the counts of its section Machines (P10)                                                                                                                                                   | SPEC-0003, "What it takes and returns" |
| Cluster                                                                         | `v1beta2`                                 | The same                                                                                            | The Cluster of an object, its link, its pause, and whether its topology sets the replicas of a MachineDeployment (P8)                                                                                                                  | fact 4; SPEC-0001, A13                 |
| MachineHealthCheck                                                              | `v1beta2`                                 | The same                                                                                            | The threshold of the tone of the Machines, as the status model reads it (SPEC-0003, D2)                                                                                                                                                | SPEC-0003, D2                          |
| The infrastructure machine templates, and the bootstrap templates of a provider | The version that its contract label gives | The same                                                                                            | The targets of the links of the Template section, so that a link opens an object that is there (SPEC-0004, P18; P12)                                                                                                                   | SPEC-0001, A2, A6                      |
| The Deployments of the providers, and the kinds of the operator                 | `apps/v1`; `v1alpha2`                     | The whole cluster, then the namespaces of the filter (SPEC-0006, P3)                                | `controllers` of the status model, through the one read of the frame, which each page holds as the page of the Clusters does (SPEC-0006, P20; DESIGN.md, "The controllers of the providers")                                           | SPEC-0006, P20                         |
| CustomResourceDefinition                                                        | `apiextensions.k8s.io/v1`                 | One by its name                                                                                     | The contract label of the kind of a template of a provider (SPEC-0004, P3)                                                                                                                                                             | SPEC-0001, R1.16, A2                   |

Every kind is read through the stores of the host, watched, as SPEC-0004, P19
says, and through no client of the extension's own (kit, `docs/safety.md`,
"Reading"). The view reads no Secret, nothing in the workload cluster, no
KubeadmConfigTemplate (P12) and no `scale` subresource, and it never requests
`v1beta1` (SPEC-0001, A2, A3).

### The models of the two kinds

`src/renderer/api/machine-deployment/machine-deployment-v1beta2.ts` and
`src/renderer/api/machine-set/machine-set-v1beta2.ts` hold the models, as
AGENTS.md asks ("CRD KubeObject Pattern", "Adding an API"), each with the
`static` metadata of its class of `context-models.ts`, which it replaces
(SPEC-0004, P1), and a `crd` with its title (P1); both are listed in
`customResources` of the registration, since each kind now has a page
(SPEC-0001, A7). Their types are the whole `spec` and `status` of the schema of
the release (SPEC-0001, A4):

- `MachineDeploymentSpec` with `clusterName`, `replicas`, `rollout`, `selector`,
  `template`, `machineNaming`, `remediation`, `deletion` and `paused`, with
  `MachineDeploymentRolloutSpec`, `MachineDeploymentRolloutStrategy`,
  `MachineDeploymentRolloutStrategyRollingUpdate`,
  `MachineDeploymentRemediationSpec` and `MachineDeploymentDeletionSpec`;
  `MachineDeploymentStatus` with `conditions`, `observedGeneration`, `selector`,
  the four counters, `versions`, `phase` and `deprecated`, with the deprecated
  block (api/core/v1beta2/machinedeployment_types.go:235-420, 422-532).
- `MachineSetSpec` with `clusterName`, `replicas`, `selector`, `template`,
  `machineNaming` and `deletion`, with `MachineSetDeletionSpec`;
  `MachineSetStatus` with `conditions`, `selector`, the four counters,
  `versions`, `observedGeneration` and `deprecated`, with the deprecated block
  and its failure reason and message
  (api/core/v1beta2/machineset_types.go:61-119, 300-430).

Two interfaces go to `src/renderer/api/types.ts`, since several kinds carry them
(AGENTS.md, "Adding an API", step 1): `MachineTemplateSpec`, which is there with
its `spec` and gains its `metadata`, the labels and the annotations of the
template (api/core/v1beta2/machineset_types.go:259-270), and which a MachinePool
carries too; and `MachineNamingSpec`, which both kinds carry
(api/core/v1beta2/machinedeployment_types.go:386-411;
api/core/v1beta2/machineset_types.go:102-105). `MachineSetDeletionOrder`,
`MachineDeploymentRolloutStrategyType`, `LabelSelector`, `IntOrString` and
`StatusVersion` are there already; every other interface stays in the model of
its kind. The `deprecated` blocks are typed and never shown but where SPEC-0003
reads them: the failure reason and message of a MachineSet, with the label
"deprecated" (SPEC-0001, A5; SPEC-0003, P6). The status model keeps the
plain-data types that it reads of the two kinds (SPEC-0003, "Where it lives");
each model extends them, and a type test says that the model fits the input of
its rule, as SPEC-0003 asks of a spec that adds a model.

### The pages and their sidebar entries

The pages are `machine-deployments` and `machine-sets`, the fourth and the fifth
child of the root entry of the extension, with the orders 40 and 50, after
"Machines" at 30: SPEC-0008, P10 gives each kind that M2 gives a page the next
child, by tens, in the order of the rows of the roadmap, and the row of this
spec names the MachineDeployments first (ROADMAP.md, M2). Their titles are
"Machine Deployments" and "Machine Sets", text only (P1); the details are titled
`MachineDeployment: <name>` and `MachineSet: <name>`, as the host writes them
(DESIGN.md, "Words"). The ids of the lists are
`clusterApiMachineDeploymentsTable` and `clusterApiMachineSetsTable` (SPEC-0004,
P5). Each page has the parameter `details`, `<namespace>/<name>` of the object
whose details are open (SPEC-0004, P6), and the parameter `cluster` of P5. Each
tells apart, before its list, the four cases of SPEC-0004, P20 from the API of
its kind at `v1beta2` that the host registers and from its store of definitions:
the host still checking, Cluster API not installed, the kind served at an older
version alone, and the kind served.

### The lists

Each list is the list layout of the host with the props of the list of the
Machines (SPEC-0008, "The list"; SPEC-0004, "The list"): no selection, no menu,
no remove button, an empty cell of the menu in the header, `onDetails` to the
details of the extension, the adapters of the stores as `store` and
`dependentStores`, `items` and `isReady` as SPEC-0004, P19 reads them,
`searchFilters` and the sorting of P6, `customizeHeader` of SPEC-0004, P25, and
`sortByDefault` set to the Cluster column. The columns follow the grammar of
SPEC-0004, P7, the columns of the domain first and the three of state after
them. Their widths start from those that SPEC-0008 measured for the ten columns
of the list of the Machines, which scroll sideways below about 1215 px while the
columns of state never shrink: there every column but the Age shrinks, the
columns of state less than those of the domain, so that nothing scrolls sideways
down to about 1010 px (SPEC-0008, "Notes and deviations", the widths of the
list); the pull request that brings each list measures its own, ten columns for
the MachineDeployments and eleven for the MachineSets, in Freelens 2.1.0 on the
fixtures, and records them there. No cell is empty: a missing value says N/A
with the reason in its tooltip (kit, `docs/design.md`, "Lists"; DESIGN.md,
"Words"). The phase of a MachineDeployment is never a column; its details show
it (SPEC-0004, P10): it reads `ScalingDown` during a rollout with a surge, and
`Running` says nothing of readiness (fact 6).

The columns of the MachineDeployments, left to right, with what each shows, what
it sorts by, and what it shows when its value is missing:

| Column     | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Sorts by                                                                                                                                                     | When missing                                                                                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name       | The name, a button that opens the details (SPEC-0004, P13), truncated, whole in its tooltip                                                                                                                                                                                                                                                                                                                                                                             | The name                                                                                                                                                     | Never missing                                                                                                                                                     |
| Namespace  | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                                                                                                                                                                                                                                                                                                        | The namespace                                                                                                                                                | Never missing                                                                                                                                                     |
| Cluster    | `spec.clusterName`, a link to the details of the Cluster on the page of the Clusters (SPEC-0004, P6), or text when the view did not read the Cluster, with why in its tooltip (SPEC-0004, P18), as the list of the Machines shows it (SPEC-0008, "The list")                                                                                                                                                                                                            | The pair of the Cluster and the name, which the callback returns as the counters of SPEC-0004, P28 return arrays, so that one column gives the default order | Never missing                                                                                                                                                     |
| Replicas   | The available Machines of the desired, `status.availableReplicas` of `spec.replicas`, as `2/3` (SPEC-0004, P8); in its tooltip every counter with its unit, the desired, current, ready, available and up-to-date Machines (DESIGN.md, "Words"), who sets the desired (P8), and the bounds of the autoscaler when the object carries them (P8)                                                                                                                          | The available Machines, then the desired (SPEC-0004, P28)                                                                                                    | N/A in the place of a counter that is not written, with "not written yet" in the tooltip (fact 4)                                                                 |
| Up to date | The up-to-date Machines of the desired, `status.upToDateReplicas` of `spec.replicas`, as `1/3` (P2); in its tooltip what the status model returns of the Machines that are not up to date, the activity Rolling out with the message that it carries and that of the Scaling up of its current MachineSet, Rollout paused with the lines of that message after the first, or the note of SPEC-0003, P4, and never the message of `RollingOut` read from the object (P2) | The up-to-date Machines, then the desired                                                                                                                    | N/A in the place of a counter that is not written, with "not written yet" in the tooltip                                                                          |
| Version    | `spec.template.spec.version`, and the versions that the Machines report when one differs (P3)                                                                                                                                                                                                                                                                                                                                                                           | The version wanted, as versions sort (SPEC-0003, the parser of versions)                                                                                     | N/A, with "not set" in the tooltip                                                                                                                                |
| Activity   | Each activity in a mark of its tone, with its state when it is not Progressing and its duration, in the order of the closed set of SPEC-0003 (SPEC-0004, P7)                                                                                                                                                                                                                                                                                                            | The order of SPEC-0004, P28                                                                                                                                  | Idle, as the Clusters show it                                                                                                                                     |
| Condition  | The word of the health in its tone, then the word stale when the health has a mark of freshness (SPEC-0004, P12), and the mark Controller not available (SPEC-0006, P20)                                                                                                                                                                                                                                                                                                | The order of the healths (SPEC-0004, P28)                                                                                                                    | N/A for a deleting object, to which the model gives no health (DESIGN.md, "Words"), with the first line of the message of its `Deleting` in the tooltip (fact 10) |
| Status     | The headline of the message of `Available`, its reason when the message is empty (SPEC-0004, P11), truncated, the whole message nested in its tooltip; for an object that the view could not read, the reason (DESIGN.md, "Words")                                                                                                                                                                                                                                      | Its text, as SPEC-0004, P28 sorts the Clusters                                                                                                               | N/A, with "not written yet" in the tooltip                                                                                                                        |
| Age        | The age component of the host                                                                                                                                                                                                                                                                                                                                                                                                                                           | The creation time                                                                                                                                            | Never missing                                                                                                                                                     |

The columns of the MachineSets:

| Column            | Shows                                                                                                                                                                                                                                                                                                                                                 | Sorts by                                                                                                                                                   | When missing                                                                                                                                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name              | The name, a button that opens the details (SPEC-0004, P13), truncated, whole in its tooltip                                                                                                                                                                                                                                                           | The name                                                                                                                                                   | Never missing                                                                                                                                                                                                         |
| Namespace         | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                                                                                                                                                                                      | The namespace                                                                                                                                              | Never missing                                                                                                                                                                                                         |
| Cluster           | As the list of the MachineDeployments                                                                                                                                                                                                                                                                                                                 | The Cluster, the MachineDeployment, the revision, the highest first, then the name, returned as one array, so that one column gives the default order (P6) | Never missing                                                                                                                                                                                                         |
| MachineDeployment | The name of the MachineDeployment that controls it, from its owner references, a link to its details on the page of the MachineDeployments (P11), or text when the view did not read it, with why in its tooltip; the word Stand-alone when none controls it (P4)                                                                                     | The name of the MachineDeployment, Stand-alone last                                                                                                        | Never missing: Stand-alone is a value                                                                                                                                                                                 |
| Revision          | The number of its annotation `machinedeployment.clusters.x-k8s.io/revision`, followed by the word Current or Old, in the cases of the table of P4                                                                                                                                                                                                     | The number, the highest first, N/A last                                                                                                                    | N/A in the place of the number, with "not written yet" in the tooltip, and the word after it as P4 says; on a Stand-alone MachineSet, the number or N/A alone, with the tooltip that no MachineDeployment controls it |
| Replicas          | As the list of the MachineDeployments, with the bounds of the autoscaler only on a MachineSet that no MachineDeployment controls (P8)                                                                                                                                                                                                                 | The available Machines, then the desired                                                                                                                   | As the list of the MachineDeployments                                                                                                                                                                                 |
| Version           | As the list of the MachineDeployments (P3)                                                                                                                                                                                                                                                                                                            | The version wanted                                                                                                                                         | N/A, with "not set" in the tooltip                                                                                                                                                                                    |
| Activity          | As the list of the MachineDeployments                                                                                                                                                                                                                                                                                                                 | The order of SPEC-0004, P28                                                                                                                                | Idle                                                                                                                                                                                                                  |
| Condition         | As the list of the MachineDeployments                                                                                                                                                                                                                                                                                                                 | The order of the healths (SPEC-0004, P28)                                                                                                                  | N/A for a deleting object, with the first line of the message of its `Deleting` in the tooltip                                                                                                                        |
| Status            | What the health rests on, as the model returns it, `<available> of <replicas> Machines available`, and the message of `MachinesReady` in its tooltip, the cell of a MachineSet in the tree (DESIGN.md, "The status model in lists and details"; SPEC-0005, P10; `src/common/views/tree-cells.ts:593-596`), since a MachineSet has no summary (fact 7) | Its text                                                                                                                                                   | N/A in the place of a count that is not written, in the text, as the tree writes it (SPEC-0005, P10)                                                                                                                  |
| Age               | The age component of the host                                                                                                                                                                                                                                                                                                                         | The creation time                                                                                                                                          | Never missing                                                                                                                                                                                                         |

**P2.** Proposed: the list of the MachineDeployments has a column Up to date,
the up-to-date Machines of the desired, beside Replicas, the available of the
desired (SPEC-0004, P8), and the list of the MachineSets has none. How far a
rollout has gone is a question of the second task that an operator asks of many
objects at once, and no column of state answers it: the activity Rolling out
says that a rollout runs and for how long, not how far; and under `OnDelete`, or
with the rollouts paused, no rollout runs and the column alone shows, in the
list, that Machines wait for one (SPEC-0003, P4). The project's own columns show
Up-to-date beside Available (fact 1). On a MachineSet the answer follows from
its place in the rollout, which its column Revision says (P4), since `UpToDate`
of its Machines compares the template of the MachineSet with that of its
MachineDeployment (SPEC-0008, fact 7); the tooltip of its Replicas keeps the
counter. The tooltip of the cell says why the Machines are not up to date in
what the status model returns, and never in the message of `RollingOut` read
from the object: that message opens with the words that a rollout runs whenever
a Machine is not up to date
(core/reconcilers/machinedeployment/machinedeployment_status.go:221), also
under `OnDelete` and with the rollouts paused, where the model reads no Rolling
out (SPEC-0003, P4), and the row would then say in a tooltip what its Activity
denies. So the tooltip shows the activity under its own word, with the message
that it carries when it carries one (`src/common/status/activity.ts`, the
condition of an `Activity`), as the Status of the details nests it: under
Rolling out the whole message, whose first line agrees with the activity; under
Rollout paused, which the model builds from that same condition, `RollingOut`
`True` with `spec.paused` true (`src/common/status/activity.ts:767, 795-797`),
only the lines after the first, which say why the Machines are not up to date,
since the first is the line that a rollout runs
(core/reconcilers/machinedeployment/machinedeployment_status.go:221-235); when
neither activity holds, the note of SPEC-0003, P4 that the Machines differ from
the spec; and no tooltip when the model returns none of the three. Leaving out
the first line is a cut of a text that the view shows, as the headline of
SPEC-0004, P11 is, and decides nothing (SPEC-0003, D4). Under Rolling out the
tooltip also shows, while the status model gives the first MachineSet of the
MachineDeployment that reads Current, in the order of the table of P9, the
activity Scaling up, the message that this activity carries, under the words
"Current MachineSet", as the Rollout section shows it (P9). The preflight checks
that hold a rollout are written in the `ScalingUp` of that MachineSet alone,
with its reason `ScalingUp`, and the MachineDeployment writes none of them
(fact 7; core/reconcilers/machineset/machineset_controller_status.go:157-174),
so the model reads that rollout as one that moves, Progressing until its
threshold, and without the message the list would show a held rollout as a
moving one until then. The view takes the result of the model for that
MachineSet, reads no text of the message to decide anything (SPEC-0003, D4),
and adds no mark: a mark at a glance would be the model's ("Notes and
deviations").

**P3.** Proposed: the Version column shows the version wanted,
`spec.template.spec.version`, and, only when `status.versions` holds a version
other than it, both, "wanted <a>, reported <b>", every version reported, joined
by commas, with the number of Machines at each version in the tooltip. The
order of the versions reported, how two versions compare and how the column
sorts are the rule of SPEC-0010, P5 for every kind with replicas, with the fact
of the source that it rests on, and this spec cites it and states none of it
again.
`status.versions`
counts each Machine at the version that its kubelet reports, and at that of
its spec while it reports none (fact 4), and differs from the version wanted
during an upgrade and after one that did not end, which is what the column is
for; SPEC-0008, P4 words the cell of a Machine the same way, Wanted and
Reported.

**P4.** Proposed: the list of the MachineSets has two columns for the rollout
that a MachineSet is part of. MachineDeployment names the MachineDeployment that
controls it, read from its owner references (fact 3), or says Stand-alone, a
word of this view, when none does; the tooltip of Stand-alone says that its
Cluster owns it, or that it has no owner yet, and, when the MachineSet carries
the label `cluster.x-k8s.io/deployment-name` with no such controller, that the
label names a MachineDeployment that has not adopted it (fact 3), which its
controller still follows when it remediates (fact 8; "The details"). Revision
shows two things, each by a rule of its own. The number is the annotation of the
MachineSet as written: N/A for a missing or an empty one, and a value that is no
number as written, sorted last. The word after it is Current when the annotation
of the MachineSet equals that of the MachineDeployment that controls it, a
missing one counting as an empty one, and Old when it does not: the test by
which the MachineSet controller itself tells the current MachineSet, which
compares the two values and so takes two missing ones for equal (fact 5;
core/reconcilers/machineset/machineset_controller.go:1452-1458). The cases:

| The annotation of the MachineSet | That of its MachineDeployment | Cell          | Tooltip                                                                                        |
| -------------------------------- | ----------------------------- | ------------- | ---------------------------------------------------------------------------------------------- |
| A value                          | The same value                | `<n> Current` | That its MachineDeployment is at this revision                                                 |
| A value                          | Another value                 | `<n> Old`     | The revision of its MachineDeployment                                                          |
| Missing or empty                 | A value                       | `N/A Old`     | "not written yet", and the revision of its MachineDeployment                                   |
| A value                          | Missing or empty              | `<n> Old`     | That its MachineDeployment carries no revision, so that this MachineSet is not the current one |
| Missing or empty                 | Missing or empty              | `N/A Current` | "not written yet" on both, which that test takes for equal                                     |

With the MachineDeployment not read, the cell is the number or N/A alone, with
why in the tooltip, and on a Stand-alone MachineSet the same, with the tooltip
that no MachineDeployment controls it. While the rollouts of a MachineDeployment
are paused with a change pending, every MachineSet of it may read Old, the
fourth case, by the inference of fact 5: the view says what the two annotations
say, and the Rollout section says that no MachineSet is the current one (P9).
Current and Old are words, not marks: they carry no tone, since neither is a
state of health or an activity, and the status of the row stands in its three
columns of state (DESIGN.md, "Tones and their tokens"). The project calls the two the new and the old MachineSets in its
planner, and the current one where it tells which MachineSet may remediate (fact
5, fact 8); "current" still says it after the rollout has ended, when nothing is
new.

**P5.** Proposed: each page takes the parameter `cluster`, `<namespace>/<name>`
of a Cluster, and shows the objects of that Cluster alone, with the chip in the
header of the list and the entry of the history that SPEC-0008, P2 gives the
page of the Machines; this is the filter by Cluster that the exit of M2 asks of
every list (ROADMAP.md, M2). The chip reads "Cluster <name>", with the label
"Remove the filter by Cluster <name>", as the chip of the page of the Machines
reads (SPEC-0008, "Notes and deviations", the chip of the filter). An object is
of a Cluster when its `spec.clusterName` is the name of the Cluster and its
namespace is that of the Cluster (fact 2), for the rows under the chip and for
the number of a door alike, so that the two never differ. A value that names no
Cluster has two cases, which the page of the Machines has for its own `cluster`
(the same note; SPEC-0008, "Notes and deviations", the Empty words with the
filter): a value of another form than `<namespace>/<name>`
shows the chip with the value as written, no row, and the words that the
address names no Cluster; a value of that form whose Cluster the page did not
find shows the objects that name it by the rule above, and, with none, the
words of the Empty state under the filter ("The states that are not the happy
one"), since an object is of a Cluster by its own two fields. A value whose
namespace the page did not read is the state of P15. The parameter `owner` of
the page of the Machines takes a value of another form the same way (P10). The
details of a Cluster open each page with it from their section Workers, whose
row "List" holds the door of SPEC-0008, P2 to the Machines of the Cluster, "1
Machine", "<n> Machines", or "Machines" with no count while the Machines load or
were not read (SPEC-0008, "Notes and deviations", the rows of the details of a
Cluster), and gains after it the doors "n MachineDeployments" and "n
MachineSets", worded as that door is, "1 MachineDeployment" or "<n>
MachineDeployments", each a button with the number of the objects of the
Cluster that the view read: left out at 0 once the kind was read, since it
would open an empty list, and the name of the kind with no number while the
kind is pending or was not read, since the view shows no count that it did not
make. SPEC-0010 adds the door "n MachinePools" by this rule (SPEC-0010, "The
page and its sidebar entry"). A count that opens the list that it counts is
the door that the kit asks of a count (kit, `docs/design.md`, "Ad hoc views");
the rows of the workers keep their links to the tree (P11). A door from the details of a Cluster whose
namespace the filter does not select opens the page in the state of P15.

**P6.** Proposed: the search of each list matches the name, the namespace, the
Cluster, the version wanted and the versions reported, the words that the
columns of state show, the health, the activities and the text of the Status
cell, and, on the list of the MachineSets, the MachineDeployment and the words
Stand-alone, Current and Old, beside the fields that `getSearchFields()` of the
host gives (SPEC-0004, P14), the labels among them, so that
`topology.cluster.x-k8s.io/owned` finds the objects that a topology manages. On
the list of the MachineDeployments it also matches the words "paused by
spec.paused" while `spec.paused` of the object is true, a search field that no
column shows, as the labels are (SPEC-0004, P14), and no mark: a
MachineDeployment whose rollouts are paused with no change pending reads Idle
and Healthy, since the model reads Rollout paused only while `RollingOut` is
`True` (`src/common/status/activity.ts:767`), and the next change of its
template will not roll out (fact 9); the first task asks to notice what is
paused, and without the words only its details would say it (P9). The default
sort is the Cluster column: on the list of the MachineDeployments its
order is the Cluster, then the name; on the list of the MachineSets, the
Cluster, the MachineDeployment, Stand-alone last, the revision, the highest
first, then the name, so that the MachineSets of one MachineDeployment read
together, the highest revision first, which is usually the current one: the new
MachineSet takes the highest number among the others plus one (fact 5), and
the current one comes later only when it carries no number, as in the case
`N/A Current` of P4, or a value that is no number, which the controller skips
when it looks for the highest (core/reconcilers/machinedeployment/mdutil/util.go:105-119)
and the view sorts last (P4). The words of the state columns make the search
the filter by state of each list, which the exit of M2 asks (ROADMAP.md, M2), as
SPEC-0008, P3 settled for the Machines: typing "Rolling out", "Degraded" or
"Old" leaves those rows.

### The details

The details open in the `Drawer` of the host over the list, with the title, the
copy of the name, the width, the closing and the focus of the details of a
Cluster (DESIGN.md, "Navigation"; SPEC-0004, P15). Their content, in the order
in which an operator reads it, each section left out when it has nothing to show
(SPEC-0005, P17), and each inside an error boundary of its own. For a
MachineDeployment:

1. **The metadata of the host**, with the namespace badge and the owners: the
   Cluster as a link to its details, and any other owner as text (SPEC-0004,
   P32; SPEC-0008, "The details", 1).
2. **Status**, as the details of a Cluster, of a Machine and of a node of the
   tree show it (SPEC-0004, "The details"; SPEC-0005, P17): the health, what it
   rests on, `Available`, and the source of its tone; the activities, each with
   its state, its start, its duration and what the project writes of it, the
   message of its condition nested, which for Rolling out counts the Machines
   and lists why they are not up to date, for Scaling up says when a template
   does not exist, and for Scaling down and Deleting names the Machines that
   have been deleting for more than 15 minutes (fact 6, fact 10); for Paused,
   the form that pauses the object, in the message of `Paused` as written, the
   `spec.paused` of its Cluster, the annotation on the object, or both, with the
   words that nothing of the object is reconciled meanwhile (fact 9); for
   Rollout paused, `spec.paused` of the MachineDeployment, with the words that
   the rollouts stop and the object still scales (fact 9; SPEC-0003,
   "Activity"), and, nested, the lines of the message of `RollingOut` after the
   first, as the cell Up to date shows them (P2); the marks of freshness;
   `Available` with its message nested; the issues; the notes of the model, the
   one that its Machines differ from its spec while nothing rolls them out,
   under `OnDelete`, among them (SPEC-0003, P4); the phase as written, with no remark, since its type gives none
   (SPEC-0005, P17), and `Failed` with the label "deprecated" (SPEC-0003, P6).
3. **Place**: the Cluster, a link to its details, which says where the object
   stands, as the tree says it its own way (P7); then the rows that are the
   object's own, which every place shows: Topology, the name of the label
   `topology.cluster.x-k8s.io/deployment-name` with the words "managed by the
   topology of its Cluster" when the object carries
   `topology.cluster.x-k8s.io/owned`, and "Not managed by a topology" otherwise
   (fact 3); and the selector, `status.selector` as written, hidden while unset
   (fact 2).
4. **Replicas** and **Versions**, two sections of the module of SPEC-0010, P2,
   which lays them out alike for every kind with replicas (P7): Replicas,
   Desired, `spec.replicas`, with who sets it and the bounds of the autoscaler
   (P8), then Current, Ready, Available and Up to date, the four counters of the
   status, each with its unit, N/A for one not written (fact 4); and Versions,
   Wanted, `spec.template.spec.version`, and Reported, each version of
   `status.versions` with its number of Machines, in the order of SPEC-0010,
   P5 (P3).
5. **Rollout** (P9): the strategy with its numbers; `spec.rollout.after`; the
   pause of the rollouts; the revision; and the MachineSets of the
   MachineDeployment, the highest revision first, which is usually the current
   one (P6).
6. **Machines** (P10): how many Machines the object has, counted by their
   health, and the way to their list.
7. **Template**, the rows of the template of the module of SPEC-0010, P2, in
   the formats and with the words that it gives a MachineDeployment and a
   MachineSet, which this spec states none of again (P7): those of the
   template, its failure domain, Min ready, the three limits of the deletion
   of a Machine, the unset limit of the Node deletion and the taints among
   them, the readiness gates, and its labels and annotations; and the two rows
   of the object's own spec that the module leaves to its caller, Machine
   names and Deletion order (SPEC-0010, P2). This spec places with them what
   is of the two kinds alone: Bootstrap, the reference to the bootstrap
   template, kind and name, as a link or as text (P11, P12), or, with
   `bootstrap.dataSecretName` in its place, the name of that Secret as text,
   with the words of the kit that the view does not read it; and
   Infrastructure, the reference to the infrastructure machine template, the
   same way. On a MachineDeployment the section says
   once that a change of the version, of a reference or of the failure domain
   rolls the Machines out, and a change of any other row reaches them in place
   (fact 5); what it says on a MachineSet is below.
8. **Remediation**: `spec.remediation.maxInFlight` as written, "at most <n>
   remediations at once", a percentage with the words "of the desired Machines",
   or "No bound" when unset, and the words that only the current MachineSet
   remediates (fact 8). When the MachineDeployment has MachineSets and no row of
   its table reads Current (P4, P9), the section says, in the place of those
   words, that no MachineSet is the current one and so none remediates, which is
   what the controller does on a MachineSet whose revision is not that of its
   MachineDeployment (fact 8); while `spec.paused` is true it adds "until the
   rollouts resume", words that rest on the inference of fact 5 and that the
   capture of P14 confirms or removes. The health checks behind a remediation
   belong to SPEC-0013.
9. **Conditions**, each with its weight, as every view shows them (SPEC-0004,
   "The details").

For a MachineSet, the same sections with what its kind holds: its metadata name
as links the owners that have a page of their kind, the MachineDeployment that
controls it (P11) and the Cluster that owns a stand-alone one (fact 3), and any
other owner as text (SPEC-0004, P32); Status rests on
the available Machines against those asked (SPEC-0003, P9), has no `Available`,
no phase and no Rollout paused, and shows the failure reason and message of its
deprecated block with the label "deprecated" (fact 7; SPEC-0001, A5); Place
adds, beside the Cluster, the MachineDeployment that controls it, a link to its
details (P11), or Stand-alone with its words (P4), and, among the rows of its
own, Revision, its revision with Current or Old, in the cases and with the
tooltips of P4; Replicas says that its MachineDeployment sets the desired, when
one controls it, and then leaves the bounds of the autoscaler to the details of that MachineDeployment
(fact 4; P8); it has no Rollout section, and its message of `ScalingUp`, which
carries the preflight checks, shows under its activity in Status (fact 7).
Template shows `spec.machineNaming` and `spec.deletion.order` of the MachineSet
itself, which a MachineDeployment writes on the MachineSets that it controls
(fact 5), and says, in the place of the sentence on the rollout, what holds for
a MachineSet, which rolls no Machine out: on one that a MachineDeployment
controls, that its MachineDeployment writes this template, with the link to its
details (fact 5); on any other, that a change of a row that reaches the Machines
in place reaches its own, and that any other change holds for the Machines that
it creates after it, an inference from its controller, which propagates the
in-place fields alone
(core/reconcilers/machineset/machineset_controller.go:652-653).

Remediation of a MachineSet follows the label
`cluster.x-k8s.io/deployment-name`, as its controller does, and not the owner
references, which give the link alone (fact 8):

- With the label, and a MachineDeployment of that name read in its namespace: it
  says whether the revision of the MachineSet is that of that MachineDeployment,
  by the test of P4, and so whether it remediates, with the bound of that
  MachineDeployment.
- With the label, the MachineDeployments of its namespace read and none of that
  name: that it remediates with no bound, as the controller does when it finds
  none.
- With the label, and the MachineDeployments of its namespace not read: "Not
  read." and why, and neither is said.
- With no label: that it is stand-alone and remediates with no bound.

In the host, the same content is the panel of the extension at priority 250,
without the metadata that the host shows above it (SPEC-0004, P16). In the tree,
the metadata and the first rows of Place are those of the node (SPEC-0005, P17),
the rows of Place that are the object's own follow them, and the other sections
are this content (P7).

**P7.** Proposed: the sections of the details that are the object's, Status,
Replicas, Versions, Rollout, Machines, Template, Remediation and Conditions, and
the rows of Place that are the object's own, Topology, Selector and, for a
MachineSet, Revision with Current or Old, are one content wherever the details
of a MachineDeployment or of a MachineSet open, as SPEC-0008, P1 settled for a
Machine: the details of the extension over the list of its page, the panel of
the extension in the details of the host (SPEC-0004, S5, P16), and the details
of its node in the tree of its Cluster (SPEC-0005, P17). The pure functions go
to `src/common/views/machine-deployment-details.ts` and
`src/common/views/machine-set-details.ts`, as data with the targets of their
links given by the caller, and the components to
`src/renderer/details/machine-deployment-details.tsx` and
`src/renderer/details/machine-set-details.tsx`, which `object-details.tsx`
renders in the place of the facts of a node when the node is of either kind
(`src/common/views/node-details.ts`, the facts of a kind), and which the drawer
of each page and its panel render after the metadata. The rows that the two
kinds share with a MachinePool, the counters with their words and their
tooltips, the row Desired with who sets the replicas, the versions and the rows
of the template, come from the module of SPEC-0010, P2,
`src/common/views/replica-sections.ts` with its component, in its layout of the
sections Replicas, Versions and Template, in the words and the formats that
SPEC-0010 gives its rows, the words of an unset limit of the deletion of the
Node and of the taints of the two kinds among them (SPEC-0010, P2): the
functions of this spec give it the words of the counters, Machines, the answers
and the bounds of P8, and the references and the rows of the object's own spec
that its Template section holds ("The details", 7), and write none of its rows
again. The module comes with the second pull request of SPEC-0010, and the
fourth of this spec, which follows it, calls it ("Pull requests"). What is not
shared is what the tree builds for every
node: the metadata of the host, the rows of Place that say where the object
stands, which the tree says as its role, the node above it and the field by
which it found it (SPEC-0005, P17, 2), where the pages say its Cluster and, for
a MachineSet, the MachineDeployment that controls it or Stand-alone, and the
targets of the links, which go to nodes of the tree there (SPEC-0005, P5) and to
the pages of the kinds here (P11). The rows of Place that are the object's own
are shared, and in the tree they follow the rows of the node: without them, the
details of a MachineSet in the tree would not say its revision, which its
Remediation section reads to say whether it is the current one ("The details").
The doors to the list of the Machines are of the pages and of the panel alone:
in the details of a node of the tree, the count of the section Machines and the
Machines of each row of the MachineSets are the same words with no button, since
the tree does not open the page of the Machines, whose rows it already shows
under those nodes (SPEC-0008, P2; SPEC-0005, P7). The facts that the tree shows
of the two kinds today, every counter, the versions and the templates as links
to their rows (SPEC-0005, P17), are all in the shared sections.

**P8.** Proposed: the row Desired says who sets `spec.replicas`, from what the
view read and nothing else. On a MachineDeployment that carries
`topology.cluster.x-k8s.io/owned`: "set by the topology of its Cluster", a link
to the details of the Cluster, when the entry of
`spec.topology.workers.machineDeployments` of the Cluster whose `name` is that
of its label `topology.cluster.x-k8s.io/deployment-name` sets `replicas`; "not
set by the topology", when that entry leaves them unset, which leaves the field
to someone else (fact 4; SPEC-0001, R2.102, A11); and "no entry of the topology
found", with which of the three holds in its tooltip, when the Cluster that the
view read has no topology, the object carries no label of that name, or no
entry has the name of the label: the view then says neither of the two. With
the Cluster not read, it says "Not read." and why (DESIGN.md, "Words"). On a
MachineSet whose controller reference names a MachineDeployment: "set by its
MachineDeployment" (fact 4), from the reference alone, the name a link when the
view read that MachineDeployment and text with why when it did not. On any
other object, nothing after the number. After it, when the object carries either
annotation of the autoscaler, the row shows "Autoscaler bounds: <min> to <max>",
each value as written, N/A for the one that is missing, with the tooltip that
the bounds are those that the annotations of the object give to an autoscaler,
and that the view does not read whether one runs (fact 4). A MachineSet that a
MachineDeployment controls never shows them, in its details or in the tooltip of
its Replicas: it carries the annotations of its MachineDeployment as a copy
(fact 5), so the bounds are those of the MachineDeployment, whose details show
them. An operator who scales by hand an object that a topology manages sees the
number put back (SPEC-0001, R2.102, an inference there), and one who reads a
number that they did not ask needs the owner of the number first; the bounds are
what the object itself says of an autoscaler. SPEC-0010, P7 gives a MachinePool
these words, with one answer more that only a pool has.

**P9.** Proposed: the Rollout section of a MachineDeployment shows, in this
order:

- **Strategy**: `spec.rollout.strategy.type` as written; for `RollingUpdate`,
  "max surge <a>, max unavailable <b>", each as written, a number or a
  percentage, with the tooltip that the controller resolves a percentage against
  the desired Machines, the surge rounded up and the unavailable down, takes an
  unavailable of 1 when both resolve to 0, and never one above the desired
  Machines (fact 5); for `OnDelete`, the words that a Machine is replaced only
  once it is deleted (fact 5). The view computes no number from a percentage:
  the rounding is the controller's. Under `RollingUpdate`, after the two, the
  row shows "no Machine created past <n> during a rollout", where `<n>` is the
  annotation `machinedeployment.clusters.x-k8s.io/max-replicas` of the first row
  of the table that reads Current, as written: the desired Machines plus the
  surge as the controller resolved it (fact 5). It is hidden when no row reads
  Current, or when the annotation is missing or is no number. It is the one
  number in force that an object says, so that an operator who wrote a
  percentage reads its outcome with no arithmetic of the view. The row says what
  the controller does and not a ceiling of the Machines: it creates none while
  its MachineSets hold, by the greater of `spec.replicas` and `status.replicas`
  of each, the deleting Machines included, `<n>` or more, and it writes `<n>`
  again from the desired Machines of the moment, so that after a scale down
  Machines that are still deleting may stand above it
  (fact 4; core/reconcilers/machinedeployment/mdutil/util.go:194-195, 561-575,
  669-679;
  core/reconcilers/machinedeployment/machinedeployment_rollout_rollingupdate.go:196);
  its tooltip says so.
- **Rollout after**: the instant of `spec.rollout.after` in the time of the
  host, with the word "passed" once it is in the past, hidden when unset (fact
  5; SPEC-0001, R4.67).
- **Rollouts**: "paused by spec.paused", shown only while `spec.paused` is true,
  with the words that the object still scales or, under `OnDelete`, that it may
  not (fact 9; SPEC-0019, F12); it shows also while no rollout is pending, when
  the model reads no Rollout paused (SPEC-0003, "Activity"), and the same words
  find the object in the search of its list (P6).
- **Revision**: the number of the annotation of the MachineDeployment, hidden
  when it has none or an empty one.
- **MachineSets**: a nested table of the host, one row for each MachineSet that
  the MachineDeployment controls, by its owner references (fact 3), the highest
  revision first: the revision with Current or Old (P4); the name, a link to the
  details of the MachineSet (P11); Replicas, the available of the desired with
  every counter in its tooltip; the version of its template; Activity and
  Condition, as the model gives them of that MachineSet; and Machines, the
  number of the Machines that it controls, a door to their list (P10). Under the
  table, while the status model gives the first row that reads Current the
  activity Scaling up, the message that the activity carries, nested, under the
  words "Current MachineSet" (`src/common/status/activity.ts`, the condition of
  an `Activity`): the preflight checks that hold a rollout are written there and
  not on the MachineDeployment (fact 7), and "what holds it" is the third
  question of the second task. The view takes the result of the model for that
  MachineSet, and never reads its `ScalingUp` itself. When the MachineDeployment
  has MachineSets and no row reads Current, the words "No MachineSet is the
  current one" stand there, and the Remediation section says what follows of it
  ("The details", 8). A row shows what the model computes for that MachineSet
  (SPEC-0003, "How a view uses it"): the view adds no mark of its own over the
  rows, and reads no text of a message to decide anything (SPEC-0003, D4). The
  table is the nested table that the kit gives the repeated parts of an object
  (kit, `docs/design.md`, "Details"), and not a second list of the kind, as a
  list of the Machines there would be (P10): a MachineDeployment has a handful
  of MachineSets where it has Machines by the hundred, since the old ones are
  deleted at the end of a rollout (fact 5), and, an inference, under `OnDelete`
  one more for each change of the template until the rollout completes. The
  table shows every row, in the order above, and the page of the MachineSets,
  whose search matches the MachineDeployment (P6), is where an operator sorts
  and searches them.

The messages of the conditions of the MachineDeployment itself are in its Status
and in its Conditions, and the section repeats none. No template of an earlier
rollout is kept beyond the MachineSets that exist (fact 5): the section shows no
history beyond them.

### The Machines of each

**P10.** Proposed: the section Machines of the details shows how many Machines
the object has, counted by the results of the model as a node of the tree counts
the objects under it, worst first, as `3 Machines: 1 Unhealthy, 2 Healthy`, the
spinner of the host in the place of the counts while one of them waits for an
input (DESIGN.md, "The status model in lists and details", the counts of a row;
SPEC-0005, P11), and one button, the count, which opens the page of the Machines
filtered by that owner; in the tree the count is words with no button (P7). The
Machines of a MachineSet are those that it controls, and those of a
MachineDeployment are the Machines of the MachineSets that it controls, each
found by the owner references, never by a label or a selector, as the status
model finds them (SPEC-0003, "What it takes and returns"; fact 3).
The row Machines of each MachineSet of the Rollout section is the same door for
one MachineSet (P9).

The filter is a third parameter of the page of the Machines, `owner`,
`<group>/<Kind>/<namespace>/<name>`, the form that SPEC-0005, P2 gives the
address of a node named with its namespace, where the group is
`cluster.x-k8s.io` and the kind `MachineDeployment` or `MachineSet`; SPEC-0010
adds `MachinePool` (SPEC-0010, P3), and SPEC-0011 the control planes, those of
the providers among them, which a kind with no group would not name, when it
gives those kinds their views. The page then lists the Machines of that owner
alone, with a chip in the header of the list, beside the chip of the Cluster,
that reads the kind and the name, as `MachineSet <name>`, with the label "Remove
the filter by MachineSet <name>", in the words of the chip of the Cluster,
"Cluster <name>" (SPEC-0008, "Notes and deviations", the chip of the filter),
and that a click, or Enter or Space on it, removes, which also removes the
parameter; the filter adds an entry to the history of the frame, and a view that
opens the page passes no parameter with an empty value, as SPEC-0008, P2 says of
`cluster`. With both parameters, both filters hold and both chips show; a view
of this spec passes `owner` alone, since an owner belongs to one Cluster. A
value that names no object that the page read shows no row, under the words
"The address names no owner that the page read: no <Kind> <name> in the
namespace <namespace>, which it read."; a value whose namespace the page did
not read is the state of P15, and not this one; a value of another form shows
the chip with the value as written, no row, and the words "The address names
no owner: the value of owner is "<value>", which is not
<group>/<Kind>/<namespace>/<name>.", in the form of the words of a value of
`cluster` of another form, "The address names no Cluster: the value of cluster
is "<value>", which is not <namespace>/<name>."
(`src/renderer/pages/machines-page-v1beta2.tsx:370`), so that the two
filters of the page treat a malformed value alike (P5). The empty state under
the filter reads "No Machines of <Kind> <name> in <namespace>". To tell the
Machines of a MachineDeployment, the page of the Machines reads the
MachineSets, which it reads already as owners of
its Machines, among the dependent stores of its list (SPEC-0008, "Notes and
deviations", the owners and the control planes of the page). The parameter comes
with the second pull request of SPEC-0010, with its kind `MachinePool`, and the
sixth of this spec, which follows it, adds the two kinds of this spec to it
("Pull requests").

Each button that this spec and SPEC-0010 add to the details says what it opens
in its attribute `data-capi-opens` (SPEC-0007, P10), which the walk of the pass
follows and judges (`e2e/scripts/pre-review-checks.mts`, `openedProblems`), in
one grammar for both specs, `<word>:<value>`, which `cluster` of SPEC-0007 and
`machine` and `machines` of SPEC-0008 follow already, beside `tree`, `node`
and `page` of SPEC-0007, which open the page of the tree and the page of the
Clusters: the word is the id of the page that the button opens, in the
singular for the details of one object over the list of that page and as it
is for that page with its filter by Cluster, or `owner` for the page of the
Machines with its filter by owner; the value is the value of the parameter
that the click sets. The walk judges each by the page that the frame shows
after the click, that parameter at the value, and no other parameter of the
page set:

| Word                  | Value                               | The buttons that say it                                                                                                                                                                                 | What the walk expects after the click                                                                       |
| --------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `machine-deployment`  | `<namespace>/<name>`                | A reference to a MachineDeployment from a page of a kind (P11)                                                                                                                                          | The page `machine-deployments`, its parameter `details` at the value, the title "MachineDeployment: <name>" |
| `machine-set`         | `<namespace>/<name>`                | A reference to a MachineSet from a page of a kind, the rows of the MachineSets of the Rollout section among them (P9, P11)                                                                              | The page `machine-sets`, its parameter `details` at the value, the title "MachineSet: <name>"               |
| `machine-pool`        | `<namespace>/<name>`                | A reference to a MachinePool from a page of a kind (SPEC-0010, P14)                                                                                                                                     | The page `machine-pools`, its parameter `details` at the value, the title "MachinePool: <name>"             |
| `machine-deployments` | `<namespace>/<name>` of the Cluster | The door "n MachineDeployments" of the details of a Cluster (P5)                                                                                                                                        | The page `machine-deployments`, its parameter `cluster` at the value, no details over its list              |
| `machine-sets`        | `<namespace>/<name>` of the Cluster | The door "n MachineSets" of the details of a Cluster (P5)                                                                                                                                               | The page `machine-sets`, its parameter `cluster` at the value, no details over its list                     |
| `machine-pools`       | `<namespace>/<name>` of the Cluster | The door "n MachinePools" of the details of a Cluster (SPEC-0010, "The page and its sidebar entry")                                                                                                     | The page `machine-pools`, its parameter `cluster` at the value, no details over its list                    |
| `owner`               | `<group>/<Kind>/<namespace>/<name>` | The count of the section Machines and the row Machines of each MachineSet of the Rollout section, on the pages and in the panels (P10, P9); the count of the section Machines of a pool (SPEC-0010, P9) | The page `machines`, its parameter `owner` at the value, no `cluster` and no details over its list          |

The pull request that adds a button teaches the walk its word, with the unit
cases of `test/pre-review-checks.test.ts` that judge it right on what it opens
and wrong on another page, another parameter or other details, before the walk
can meet the button: the walk follows every reference of the details on
`healthy`, on `deleting` and on the demo, and fails on a word that it does not
know ("which is nothing that a button of the details opens"), so a door of the
details of a Cluster with no word of the walk would turn `main` red. Which pull
request brings each word is in "Pull requests"; the words grow the list of
SPEC-0007, P10 ("Changes to the approved specs"). In the tree no button says
any of these words: its links select their nodes, as they say with `node`
(P7; SPEC-0005, P5).

A list of the Machines inside the details would be a second list of the same
kind, a custom table where the list of the host fits (kit, `docs/design.md`,
"Forbidden"), and a MachineDeployment can have Machines by the hundred; the page
of the Machines has their columns, their search and their filter by state
already. This is "the Machines of each" of the roadmap (ROADMAP.md, M2), and it
changes SPEC-0008, P2, which gave the page one filter ("Changes to the approved
specs").

### Where a reference goes

**P11.** Proposed: now that the two kinds have a page of their own, a reference
to a MachineDeployment or to a MachineSet opens, from a page of a kind, the
details of that object on the page of its kind, through its parameter `details`
(SPEC-0004, P6; DESIGN.md, "Navigation", "An address for the details"): the
MachineDeployment column of the list of the MachineSets, the rows of the
MachineSets of the Rollout section, the owner in the metadata and in the Place
of a MachineSet, the owner of a Machine on the page of the Machines, which
SPEC-0008 sent to the tree "until SPEC-0009" gave the kind a page (SPEC-0008,
"The details", 1 and 3), and a name in a message on any of these pages. Inside a
view of one Cluster nothing changes: in the details of a Cluster, the references
to its MachineDeployments keep opening the tree at their node, as the maintainer
decided on 2026-11-26, and so do those to its MachineSets and the names in its
messages, as SPEC-0005 proposed (SPEC-0005, P5); and inside the tree a link
selects its node. The details of those nodes now hold the shared sections (P7),
which is how that decision said that the views of M2 would enrich them. The
overview is none of these places, and nothing changes there: the part of its
column Through keeps opening the tree of its Cluster at its node, with its
details (SPEC-0006, P9; SPEC-0005, P2). SPEC-0010, P14 applies this rule to a
MachinePool.

The references of the Template section follow the rule of the kind of their
target (SPEC-0005, P5). An infrastructure machine template, and a bootstrap
template of a provider, is an object of a provider: its link opens the details
of the host at the version of its contract, over the details of the extension,
when the view read it (SPEC-0001, A6; SPEC-0004, P18; P12), and it is text with
why otherwise. A KubeadmConfigTemplate is of Cluster API, and never gets the
link to the details of the host (SPEC-0001, A7; SPEC-0005, P5): its link opens
its node in the tree of its Cluster, where the tree places the templates that a
MachineDeployment and a MachineSet name (SPEC-0005, P7), by an address that
takes the Cluster, and the group, the kind and the name of the node,
`<group>/<Kind>/<name>` (SPEC-0005, P2); SPEC-0014 gives the kind no page
(SPEC-0014, P9). While the view does not know the Cluster of the object,
the reference is text, with "It opens in the tree of its Cluster, which the
view does not know." and the words of the Cluster of the section Place, with
the message of each answer and the permission after a refusal, and the
spinner of the host in its place while the Clusters load, as SPEC-0008 makes
the KubeadmConfig of a Machine in its correction under the decision below
(SPEC-0008, "Notes and deviations", "What it changes after the second pull
request", in the pull request that corrects it; "Notes and deviations" here).
This spec
proposes the rule for the template, following the rule that the maintainer
decided on 2026-12-08 for the bootstrap object of a Machine or of a
MachinePool: a KubeadmConfig opens its node in the tree of its Cluster from
every view, and never the details of the host, since those details hold its
edit, its delete and its whole content, the join tokens among it (SPEC-0005, P5;
SPEC-0001, A7, R3.36), and SPEC-0014 gives the kind no page (SPEC-0014, P9). In
the tree, both are links to their rows, as today (SPEC-0005, P17). A link opens
something only when the view read its target (SPEC-0004, P18), with the one
exception of P12.

### The reads

Each page reads through the subscription of the list layout of the host, the
kinds of "What the view reads" as its dependent stores, in the namespaces of the
filter (SPEC-0004, P19): the page of the MachineDeployments its own kind as the
store of the layout, and the MachineSets, the Machines, the Clusters, the
MachineHealthChecks and the templates of P12 as dependent stores; the page of
the MachineSets its own kind, and the MachineDeployments, the Machines, the
Clusters, the MachineHealthChecks and the templates. They are the stores that
the page of the Clusters and the page of the Machines read already (SPEC-0004,
P19; SPEC-0008, "The reads"), so a cluster frame that shows several of these
pages loads each kind once. A MachineSet or a Machine in a namespace that the
page has not loaded is not given to the model, which notes it (SPEC-0003, "What
it takes and returns"). Each page holds the read of the providers as the page of
the Clusters does (SPEC-0006, P20), for the mark Controller not available of its
rows.

**P12.** Proposed: each page reads the templates of the providers that its
objects name, an infrastructure machine template and a bootstrap template whose
kind is not of Cluster API, each kind at the version of its contract, through
the definitions read by name (SPEC-0004, P3), as dependent stores of the layout,
so that the links of the Template section open an object that is there and a
reference to one that is not stays text with why (SPEC-0004, P18): SPEC-0008, P8
applied to the two references of a template. Inference: a page of many
MachineDeployments names few such kinds, one for each infrastructure provider
and each bootstrap provider in use; each is a store with one list and one watch
in the namespaces of the filter, and the view reads nothing of these objects but
their names and their presence. A KubeadmConfigTemplate is read by neither page:
the list of its kind returns, in clear, the content of the files and the other
fields that SPEC-0001, R3.36 names, and a page that crosses every namespace of
the filter would ask for all of them to draw one link. So its reference is a
link to its node in the tree of its Cluster (P11) whether or not the object
exists, once the view knows that Cluster, and text with why while it does not
(P11): the tree, which reads the kind in the namespace of one Cluster and types
no field of its spec (SPEC-0005, "What the tree reads"), says there when it is
not found (SPEC-0005, P12), and the `ScalingUp` of the object says when the
project found no such template (fact 6). It follows the rule that the
maintainer decided on 2026-12-08 for the KubeadmConfig, for the same reason: no
page lists the kind, the link is shown with no read of its target, and the tree
is the one view that lists it, as it has since M1 (SPEC-0005, P5, P6;
SPEC-0001, A7, R3.36). The link needs no definition of the kind either, so a
refusal of the definitions leaves it a link. It departs from SPEC-0004, P18,
which shows a link only when the view read its target, for this one kind of
this spec, as that decision does for the KubeadmConfig, and DESIGN.md records
it; SPEC-0014 gives the kind no page (SPEC-0014, P9), and leaves the rule as it
is.

The definition of the kind of a template of a provider is read as SPEC-0004, P3
reads it, for the version of its store and of its link.

**P13.** Proposed: the details of a MachineDeployment or of a MachineSet opened
outside the namespaces of the filter, by their address from another view
(SPEC-0004, P6) or from the details of the host (SPEC-0004, P16), read through
stores of their own, as SPEC-0008, P7 settled for a Machine and as a view of one
Cluster does (SPEC-0004, P31): in the namespace of the object alone, the
MachineDeployments, the MachineSets, the Machines, the Clusters and the
MachineHealthChecks, and the templates of the providers that the object names
(P12); they hold the read of the providers, and read nothing else. Each page
reads its rows through the layout alone, which is why a door of these details
can open a page that has not read their namespace (P15). The same rule, for the
same reason: the host hands the panel an object that it follows only while a
subscription of the host covers its namespace.

**P15.** Proposed: a filter that names an object of a namespace that the page
did not read says so, and never that the object is not there. The details of
P13, and those of a Cluster read outside the filter (SPEC-0004, P31), count and
open what the pages, which read the namespaces of the filter alone (SPEC-0004,
P19), have not read: without this rule the door "3 Machines" would open a page
that finds no such owner. So, when the namespace of the value of `cluster`, on
the two pages of this spec, or of `owner`, on the page of the Machines, is not
among the namespaces of the filter, the page keeps the chip and shows, in the
place of its rows, of the words of an empty filter and of those of an owner not
found, the words that the page of the Machines gives its own `cluster` in that
case (SPEC-0008, "Notes and deviations", the Empty words with the filter): "The
namespace <namespace> of the Cluster <name> is not selected in the namespace
filter, so the page has not read its MachineDeployments.", or its MachineSets,
and, for `owner`, "The namespace <namespace> of the <Kind> <name> is not
selected in the namespace filter, so the page has not read its Machines."; a
namespace held back after a read that failed says, in the words of the same
note, that its objects are held back until a load of them ends well (SPEC-0004,
P25). The door stays a button, since a count is a way in (kit, `docs/design.md`,
"Ad hoc views"), and the page that it opens is where the namespace filter of the
host is. Both values carry their namespace, so the page decides this from the
address and from the namespaces of the filter, which it reads already for its
stores (SPEC-0004, P19). The parameter `cluster` of the page of the Machines has
the same case, which SPEC-0008 settles in those words (the same note).

### The states that are not the happy one

- **Loading**: the layout of the host shows its spinner over the list; the
  details show the spinner of the host in the place of a mark until their inputs
  answer, the counts of the section Machines and of the rows of the
  MachineSets show it while one of their Machines waits for an input (SPEC-0004,
  "The states that are not the happy one"; SPEC-0005, P11), and a
  KubeadmConfigTemplate of the Template section shows it while the Clusters
  load (P11).
- **Empty**: "No MachineDeployments in the selected namespaces" and "No
  MachineSets in the selected namespaces", and with the filter of P5, "No
  MachineDeployments of <cluster> in <namespace>" and the same for the
  MachineSets, each given to the layout as SPEC-0008 gives its own (SPEC-0008,
  "Notes and deviations", the words of the Empty state), and, under the filter,
  for a namespace that is not selected or that is held back, the words of P15;
  a MachineDeployment
  with no MachineSet says "No MachineSets yet" in the place of its table, and an
  object with no Machine reads "0 Machines", with no door; a cluster that does
  not serve the kind says so, in the four cases of SPEC-0004, P20.
- **Restricted**: a refusal of the list is said once, with the permission it
  takes, `get`, `list` and `watch` on `machinedeployments`, or on `machinesets`,
  of `cluster.x-k8s.io` in those namespaces or over the whole cluster (kit,
  `docs/design.md`, "States that are not the happy one"). A refusal of a kind of
  the context is said in the section that needs it, "Not read." with the message
  of the answer and the permission (SPEC-0005, P12), and the rows keep what they
  can show: with the MachineSets or the Machines refused, a MachineDeployment
  keeps its counters and its `Available`, which its own status holds, its
  activity reads Unknown beside those that its conditions give, never Idle, with
  the note of the model that its Machines were not read (SPEC-0003, P1), and its
  sections Rollout and Machines say what they could not read; with the
  MachineDeployments refused, a MachineSet shows the name of its owner as text,
  from its owner reference, and its revision with no word after it; with the
  Clusters refused, the Cluster column is text, the row Desired of a
  MachineDeployment that carries `topology.cluster.x-k8s.io/owned` says "Not
  read." (P8), and a KubeadmConfigTemplate is text with the words of P11; with
  the definitions refused, a template of a provider is text with why
  (SPEC-0004, S2), and a KubeadmConfigTemplate stays a link to its node, which
  needs no definition (P12); and the mark Controller not available reads Not
  known when the read of the providers was refused (SPEC-0006, P20).
- **Failed**: the error of the client of the host, as SPEC-0004 shows it, with
  the reload after a 410 (SPEC-0004, P19, P25).
- **Partial**: the rows keep what they can show, as under Restricted, and a
  section of the details whose kind could not be read says so in its place,
  while the others show (kit, `docs/design.md`, "States that are not the happy
  one").
- **Stale**: the marks of freshness of the health, as every view shows them
  (SPEC-0004, P12, P26), the cause Paused among them, since a paused object
  keeps the last value of every field (fact 9), and the list that a failed
  reload emptied, said as SPEC-0004, P25 says it.
- **Not followed**: above the layout, with rows or without, as an event of the
  past with its time, that the host read the list once over the whole cluster
  and does not follow it, why, and that a selection that leaves out a namespace
  is read and watched namespace by namespace (SPEC-0004, P34; DESIGN.md, "The
  states that are not the happy one"), with the read of the providers that is
  not followed in one notice with it (SPEC-0006, P20). Each page tells it from
  the context of the frame, through the one store that the frame builds for it
  (`src/renderer/reads/frame-context.ts`), as the page of the Machines does:
  with the API of Clusters when the host registered it, and else with the API
  of its own kind, of which that store reads nothing but its `context`
  (SPEC-0008, "Notes and deviations", the context of the frame;
  `src/renderer/pages/machines-page-v1beta2.tsx:239-248`).
- **An object that is not there any more** while its details are open: the
  details say so and keep what they showed, as the details of a Machine do
  (SPEC-0008, "Notes and deviations"); an old MachineSet goes this way at the
  end of every rollout (fact 5).
- **An address that names no object**: the state of an address with no object,
  which reads nothing (DESIGN.md, "Navigation", "An address for the details");
  the filter by Cluster of the two pages and the filter by owner of the page of
  the Machines have their own, the chip as written over no row for a value of
  another form (P5, P10).
- **A filter whose namespace the page did not read**: said under the chip, in
  the place of the rows, with the namespace (P15).

### The theme

The marks of health, activity, tone and freshness are those of DESIGN.md ("Tones
and their tokens"), in a dark and in a light theme, in the lists, in the details
and in the rows of the MachineSets. The view adds no mark and no tone:
Stand-alone, Current and Old are words in the color of the text (P4), and the
counts of the Machines are the words of the counts of the tree (P10). The grey
marks that the review of M1 questions in the light theme are decided there, for
every view at once.

### Keyboard and focus

As the page of the Machines: the name a button, the details reachable and
closable from the keyboard, the focus given back to the name that opened them
(SPEC-0004, P13, P15); the chip of P5, and the chip of the owner on the page of
the Machines (P10), each a button that Enter and Space remove; the doors of the
details, the count of the Machines, the row Machines of a MachineSet and the two
doors that this spec adds to the Workers of a Cluster, each a button with a
label that says what it opens, as "Open the 3 Machines of MachineSet <name>"
and, for a door of the Workers, "Open the 2 MachineDeployments of Cluster
<name>", or "Open the MachineDeployments of Cluster <name>" while it shows no
number, which SPEC-0010 gives its door to the MachinePools, the first two
words with no button in the tree (P7); the names of the
MachineSets in the nested table buttons, in the order of the rows. The view adds
no key binding.

### Words

The words that this view adds to DESIGN.md, "Words": the titles "Machine
Deployments" and "Machine Sets", of the sidebar and of the pages, beside the
kinds as the project writes them everywhere else; the column titles Replicas, Up
to date, MachineDeployment and Revision; Stand-alone, for a MachineSet that no
MachineDeployment controls, and Current and Old after a revision; "managed by
the topology of its Cluster" and "Not managed by a topology"; "set by the
topology of its Cluster", "not set by the topology", "no entry of the topology
found" and "set by its MachineDeployment", after the desired replicas;
"Autoscaler bounds: <min> to <max>"; "max surge" and "max unavailable"; "no
Machine created past <n> during a rollout"; "passed", after the instant of a
rollout asked; "paused by spec.paused", for the rollouts in the details and in
the search of the list of the MachineDeployments (P6); "Current MachineSet",
over the message of its scale up, and "No MachineSet is the current one"; "No
bound" and "at most <n> remediations at once", and "until the rollouts resume";
"No MachineSets yet"; the chip of an owner, `<Kind> <name>`, with the label
"Remove the filter by <Kind> <name>", in the words of the chip of a Cluster;
the words of an owner that names nothing (P10); the words of a filter
whose namespace is not selected (P15); and the counts of the Machines, in the
words of the counts of a tree. The rows of the module of SPEC-0010, P2 are in
its words, those of SPEC-0008: the limits of a deletion read "limit" and "no
limit", and Wanted and Reported name the versions, and the module gives the two
kinds the words of an unset limit of the deletion of the Node and of their
taints (SPEC-0010, P2). This view adds the rows Machine names and Deletion
order, which label fields as written ("The details", 7). A reason, a message, a strategy, an order, a
phase and a selector show as the project writes them. Every other word is one of
SPEC-0003, of SPEC-0004 or of SPEC-0008.

### Safety

The view reads: the kinds of "What the view reads", through the stores of the
host and, for the templates of the providers, through stores built on the APIs
that the host registers for their kinds (SPEC-0004, P3, P31), one definition by
its name, and the read of the providers that every view holds (SPEC-0006, P20).
It never reads a Secret, nothing in the workload cluster, no `v1beta1`, no
`scale` subresource and no KubeadmConfigTemplate (P12);
`bootstrap.dataSecretName` of a template is a name that it shows as text. The
spec of the two kinds holds none of the fields of SPEC-0001, R3.36, which are
those of a KubeadmConfig, of a KubeadmControlPlane and of their templates, so no
field of the two models is left untyped or unshown for that rule; the view shows
the annotations of the two kinds as the host shows them, since the rule of
SPEC-0005, P20 names neither kind. It writes nothing: no action, no annotation,
no patch, no scale, and it registers no menu item (SPEC-0001, A7). The tests
prove it as those of SPEC-0004 and SPEC-0008 do: the session on the definitions
records every request of the frame while it walks the two pages, their details
and the filter by owner, and asserts that none is a write and none names a
Secret, `v1beta1`, a `scale` subresource or the KubeadmConfigTemplates
(SPEC-0004, "Tests", "Safety"). The session wires these checks anew, so each of
its five assertions is seen failing once, in a planted run of the session, as
the checks of the sessions of SPEC-0004 and of SPEC-0005 are (TESTING.md, "What
each session checks"): the two that every session holds, with `TEST_PLANT_WRITE`
set a patch of a label of the MachineDeployment of `healthy` from the frame,
which the end of the session removes, also when a check failed, and with
`TEST_PLANT_SECRET_READ` a list of the Secrets of the namespace of `healthy`
from the frame, as the sessions of the Clusters and of the tree plant theirs
(`integration/__tests__/clusters.tests.ts:1767, 1806`;
`integration/__tests__/cluster-tree.tests.ts:1594, 1638`); and the three that
this view adds, with `TEST_PLANT_SCALE_READ` a GET of the `scale` subresource of
a MachineDeployment from the frame, with `TEST_PLANT_V1BETA1_READ` a list of the
MachineDeployments at `v1beta1`, and with `TEST_PLANT_TEMPLATE_READ` a list of
the KubeadmConfigTemplates of a namespace while the frame shows a page of this
spec. Each is a branch inside the case that it plants for, so that a run with
none of them registers no planted case (SPEC-0007, P8), where those two sessions
register theirs as cases of their own. The restricted identity of SPEC-0004, P23
holds no permission on Secrets, so a read of one would fail the session; and the
check of Safety of the repository, `src/renderer/read-only.test.ts`, which
matches the secret-bearing names of SPEC-0001, R3.36 wherever the extension
reads or declares them, keeps failing on any of them in the views of the two
kinds, and fails too when the modules of the two pages, of their kinds or of the
stores of P13 name a KubeadmConfigTemplate kind for a list (P12), as it does for
the KubeadmConfig in the view of the Machines once SPEC-0008 is corrected by the
decision of 2026-12-08.

## Tests

### Unit

- `src/common/views/machine-deployment-cells.test.ts` and
  `src/common/views/machine-set-cells.test.ts`: each column of each list from
  the fixtures of every state that holds the two kinds and from the set of P14;
  the N/A of each column with its tooltip; the counters with one not written;
  the cell Up to date under a rolling update, under `OnDelete` and with the
  rollouts paused, with its tooltip in each, the activity Rolling out with its
  whole message, with the message of the Scaling up of its current MachineSet
  under "Current MachineSet" while the model gives that MachineSet the activity,
  and without it while the model does not, Rollout paused with the lines of the
  message after the first, on the set of P14 the one line of its passed
  `spec.rollout.after` (P14), and the first line absent, and the note of the
  model, and with no
  tooltip when every Machine is up to date (P2); the objects of a Cluster under
  the filter of P5, one of another namespace that names the same Cluster left
  out, a value of another form and a value that names no Cluster read, each with
  its words; the Status of a MachineSet as the tree draws
  it, with a count not written as N/A in its text and the message of
  `MachinesReady` in its tooltip, equal to its cell in the tree for the same
  object (SPEC-0005, P10); the Version cell in its three cases, equal,
  differing and not set, the versions reported in the order of
  `status.versions`, with a list that is not sorted kept as written, a version
  reported that differs from the one wanted by its build metadata alone shown
  as differing, and a version wanted that the parser does not know sorted last
  (P3); the MachineDeployment column with a
  controller, with one not read, Stand-alone with the Cluster as owner, with no
  owner, and with the label of a MachineDeployment that has not adopted it; the
  Revision in each of the five cases of the table of P4, with its tooltip, with
  the MachineDeployment not read, on a Stand-alone MachineSet and with a value
  that is no number (P4); the tooltip of Replicas of a MachineSet that carries
  the annotations of the autoscaler, with the bounds on a stand-alone one and
  without them on one that a MachineDeployment controls (P8); the Condition of a
  deleting object; the sort orders of every column, the two default orders among
  them; and the search words of P6, "paused by spec.paused" on a
  MachineDeployment with `spec.paused` true and no rollout pending, and on none
  with it false.
- `src/common/views/machine-deployment-details.test.ts`: the Place with and
  without a topology; the row Desired in each case of P8, set by the topology,
  not set by it, the three cases of no entry found, a Cluster with no topology,
  no label of the name and no entry of that name, the Cluster not read, and the
  bounds of the autoscaler with both annotations, with one and with a value that
  is no number; the Rollout section of P9 from the sets `rolling-out`,
  `scaling-up-held`, `remediation` and of P14: the strategy as a number and as a
  percentage, the line "no Machine created past <n>" from the annotation of the
  current MachineSet, with its tooltip, hidden when it is missing, when it is no
  number, when no row is Current and under `OnDelete`, the instant of a rollout
  asked before and after it passed, the pause of the rollouts with and without a rollout pending,
  the rows of the MachineSets in their order with Current and Old, the message
  of the current MachineSet shown only while the model gives it the activity
  Scaling up, and not shown on a `ScalingUp` that the model reads otherwise, the
  words of no current MachineSet, a MachineDeployment with no MachineSet, and
  the MachineSets not read; the counts of the Machines of P10, with a Machine
  that waits for an input and with the Machines not read; the Template with
  what this spec gives the module of SPEC-0010, P2, whose own cases hold the
  format of its rows: a KubeadmConfigTemplate with its Cluster read, a link to
  its node, with the Clusters pending, the spinner, and with its Cluster not
  read and not found, text with the words of P11 and those of the Cluster; a
  bootstrap template of a provider read and not read; a `dataSecretName`;
  Machine names and Deletion order set and unset; and the kind given to the
  module, so that the Template shows the words that the module gives a
  MachineDeployment after the taints and for an unset limit of the deletion of
  the Node, the two other limits hidden while unset;
  the Remediation with a number, a percentage and none, and with no MachineSet
  current, with and without `spec.paused`; and the two forms of pause in the
  Status, each with its words, Rollout paused with the lines of the message of
  `RollingOut` after the first nested and the first line absent (P2).
- `src/common/views/machine-set-details.test.ts`: the Place with a controller,
  Stand-alone and a controller not read, and its row Revision in the cases of
  P4; the row Desired of a MachineSet that a
  MachineDeployment controls, read and not read, with no bounds of the
  autoscaler, and the bounds on a stand-alone one (P8); the Remediation by the
  label, in its four cases: the current MachineSet and an old one of the
  MachineDeployment that the label names, the label with no MachineDeployment of
  that name, the label with the MachineDeployments not read, and no label, and a
  MachineSet whose label names one MachineDeployment while no owner reference
  does; the sentence of the Template on a MachineSet that a MachineDeployment
  controls and on a stand-alone one, and its KubeadmConfigTemplate in the cases
  of the details of a MachineDeployment; the message of `ScalingUp` with its
  preflight checks under its activity; the deprecated failure fields with their
  label.
- `src/common/views/machine-cells.test.ts`, of SPEC-0008, gains the filter by
  owner of P10: the Machines of a MachineSet and of a MachineDeployment by their
  owner references, a Machine whose label names the owner and whose controller
  does not, an owner that the page did not read, an owner whose namespace the
  page did not read (P15), a value of another form, which keeps no row as a
  value of `cluster` of another form does (P5), and both filters together.
- `src/renderer/api/machine-deployment/machine-deployment-v1beta2.test.ts` and
  `src/renderer/api/machine-set/machine-set-v1beta2.test.ts`: each model against
  the schema of the release, every field of the fixtures read back as typed, and
  the type test that the model fits the input of its rule of the status model.
- `src/renderer/pages/machine-deployments-page-v1beta2.test.tsx` and
  `src/renderer/pages/machine-sets-page-v1beta2.test.tsx`: each page renders the
  rows of the fixtures in the layout of the host, in its default order, opens
  the details from the name, filters by the parameter of P5 with the chip
  "Cluster <name>" and its label, and removes the chip with the mouse and with
  the keyboard, shows the chip as written, no row and its words for a value of
  another form, and the words of the Empty state under the filter for a Cluster
  that it did not find, says under the chip that the namespace of a Cluster
  outside the filter is not selected, in the place of its empty state (P15),
  says the four cases of SPEC-0004, P20, the empty states, the refusal, the
  error of a load that failed and the reload after a 410 as the page of the
  Clusters tests them (SPEC-0004, P19, P25), says over its list, with rows and
  without, that the list was read once and is not followed when the context of
  the frame says so, from the one store of the frame (SPEC-0004, P34; "The
  states that are not the happy one"), holds the read of the providers, and
  gives the focus back (SPEC-0004, P13, P15); the links of the Template section to the details of the host when the
  template is in a store of P12, the text with why when it is not, and the link
  to the tree for a KubeadmConfigTemplate, with no store of that kind among
  those of the page and of P13, text with the words of P11 while the Cluster is
  not read; the details of an object whose namespace the page does not
  read, by their address, through the stores of P13, and their end when the
  object is deleted.
- `src/renderer/pages/machines-page-v1beta2.test.tsx`, of SPEC-0008, gains the
  parameter `owner`: the rows, the chip `<Kind> <name>` with its label beside
  that of the Cluster, its removal with the mouse and with the keyboard, the
  empty state, the two states of a value that names nothing, the chip as
  written with no row for a value of another form, and the state of an owner
  whose namespace the filter does not select (P15).
- `src/renderer/details/machine-deployment-details.test.tsx` and
  `src/renderer/details/machine-set-details.test.tsx`: the sections from the
  fixtures, each left out when empty, each inside its error boundary; the
  sections Replicas, Versions and Template drawn by the module of SPEC-0010, P2,
  whose own cases `src/common/views/replica-sections.test.ts` holds; the nested
  table of the MachineSets and its doors; the shared sections of P7 equal
  between the page, the panel and the tree for the same object, the rows of
  Place that are the object's own among them, after the rows of the node in the
  tree; the count of the section Machines and the Machines of each row of the
  MachineSets buttons on the page and in the panel and words with no button in the tree (P7), and the
  targets of the links different as P11 says; the owners in the metadata, the
  Cluster of a MachineDeployment and of a stand-alone MachineSet and the
  MachineDeployment of a MachineSet links to their pages, any other owner text
  (SPEC-0004, P32).
- `src/renderer/details/cluster-details-v1beta2.test.tsx`, of SPEC-0004, gains
  the two doors of this spec in the row "List" of the Workers, after the door
  of the Machines (P5), each left out at 0 and with no number while its kind
  is pending or not read.
- `src/renderer/read-only.test.ts`, the check of Safety: no name of
  SPEC-0001, R3.36 appears in the views of the two kinds, and, as SPEC-0008
  gains it for the KubeadmConfig by its correction, the rule that the modules
  of the two pages, of their kinds and of the stores of P13 name no
  KubeadmConfigTemplate kind for a list, by its model, its store, its key among
  the kinds of a view or its plural, with a line written for it on which the
  pattern is seen to match (P12; "Safety"); and
  `src/renderer/index.test.tsx` checks the two pages, their entries and their
  panels against the catalog of the pass (SPEC-0007, P5), each listed in
  `PENDING_VIEWS` from the pull request that registers it until the seventh
  brings its entries ("Pull requests").
- `test/pre-review-checks.test.ts`: the four words of `data-capi-opens` that
  the buttons of this spec say (P10), `machine-deployments`, `machine-sets`,
  `machine-set` and `machine-deployment`, each judged right on what it opens
  and wrong on another page, another parameter or other details, each with
  the pull request that adds its first button ("Pull requests").

### In Freelens, on the definitions and the fixtures

A session of its own, `integration/__tests__/machine-deployments.tests.ts`,
named by its file as every session is (AGENTS.md, "Workflows"), walks the two
pages on the cluster of the definitions (TESTING.md, "The fixtures"), with the
namespaces of every state selected: the rows of every fixture set that holds the
two kinds, with their Cluster, Replicas, Up to date, Version, MachineDeployment,
Revision, Activity, Condition and Status as the model and the cells say, in the
default order of each list; the details of the MachineDeployment of `healthy`,
of `rolling-out` with its two MachineSets and their revisions, of
`scaling-up-held` with the message of its current MachineSet, of `scaling-down`,
of `remediation` with its bound, of `paused`, of `deleting`, of
`without-topology`, which no topology manages, and of the set of P14 with
`OnDelete`, the rollouts paused, the percentages and the bounds of the
autoscaler; the details of the stand-alone MachineSet of `machine-without-node`
and of the MachineSet of `no-status`, which has no owner and no status; the
filter of P5 from the two doors of this spec in the details of a Cluster and
back, removed by the mouse and by the keyboard; the door of the Machines from
the details of a MachineDeployment and from a row of its MachineSets, the list
of the Machines under each filter against the owner references that the scripts
read, and the chip removed both ways (P10); the links of the Template section of
the MachineDeployment of `healthy`, which open the details of the host of its
DevMachineTemplate and the tree at the node of its KubeadmConfigTemplate (P11,
P12); the references of P11 from the list of the MachineSets and from the
details of a Machine; the panel in the details of the host of each kind; the
same objects from the tree, with the shared sections equal, the revision of a
MachineSet with its word in its Place, and the counts of the Machines words with
no button (P7); the details of a MachineDeployment of a namespace that the
filter does not select, opened by their address, through the stores of P13, the
door of its Machines, which opens the page of the Machines saying under the chip
that the namespace is not selected, and the rows once the session selects it
(P15), the same from a door of the Workers of a Cluster of that namespace, and
what the details show once the scripts delete the MachineDeployment; a label
that the scripts set with a merge patch, which reaches a row and its details
with no reload; the restricted identity, in cases of its own, which join
`integration/__tests__/clusters-restricted.tests.ts`, where the restricted cases
of SPEC-0004, SPEC-0005, SPEC-0006 and SPEC-0028 are (TESTING.md, "What each
session checks"): the MachineDeployments refused in the namespace of `healthy`,
the list said once with the permission; the MachineSets and the Machines
refused, each row with its counters, its activity Unknown beside those of its
conditions, and the sections Rollout and Machines that say what they could not
read; the MachineDeployments refused on the page of the MachineSets, the owner
as text and the revision with no word; the Clusters refused, the Cluster column
as text, the row Desired of the MachineDeployment of `healthy`, which a topology
manages, "Not read." (P8), and its KubeadmConfigTemplate text with the words of
P11; the definitions refused, the infrastructure machine template as text with
why (SPEC-0004, S2), and the KubeadmConfigTemplate still a link to its node,
which needs no definition (P12); the read of the providers refused, the mark Not
known; and, as case 4 of that session does on the page of the Clusters, every
kind of the two pages granted over the whole cluster with no watch of every
resource of the core group, every namespace selected: over each page, with its
rows, the notice that the list was read once, at its time, over the whole
cluster, and is not followed (SPEC-0004, P34; "The states that are not the happy
one"). The session of the two pages records the requests of the frame: none a
write, none a Secret, none `v1beta1`, none a `scale` subresource and none for
the KubeadmConfigTemplates while no tree is open, with the five planted runs of
"Safety", each seen failing on its own assertion. A request for the
KubeadmConfigTemplates is judged by the address of the frame when it was sent,
as Playwright last saw it when it reported the request, as the sessions decide
the repeated keys of the lists of the host on the address of the frame that
logged them (TESTING.md, "The keys that the host repeats"): it counts unless
that address is the page
of the tree; a watch that the tree started counts as sent with the tree open,
whenever it ends, and any request sent once the frame has left the tree counts.
So `TEST_PLANT_TEMPLATE_READ`, sent while the frame shows a page of this spec
("Safety"), fails the check by the address and not by a window of time.

**P14.** Proposed: a fixture set of its own, `rollout-states`, for the states of
a MachineDeployment that the sets of SPEC-0002 do not hold, in one Cluster with
no topology, `freelens-capi-rollout-states`, in the namespace of the same name,
as every set has its objects in a namespace of its own named as the workload
cluster of its state (TESTING.md, "The fixtures"): a MachineDeployment of 2
replicas under `OnDelete` whose `spec.rollout.after` has passed, with an old
MachineSet that carries `cluster.x-k8s.io/disable-machine-create` `true` and
holds the Machines, a current one, created after that instant, with none,
`RollingOut` `True` and no rollout running; a MachineDeployment of 1 replica
with `spec.paused` true whose `spec.rollout.after` has passed, `RollingOut`
`True` and no new MachineSet, which the model reads Rollout paused; and a
MachineDeployment of 2 replicas whose strategy holds percentages, `maxSurge`
25% and `maxUnavailable` 25%, which carries both annotations of the
autoscaler, 1 and 5, and `spec.remediation.maxInFlight` 20%. In the first two
the template does not change: a passed `spec.rollout.after` makes old every
MachineSet created before it (fact 5;
core/reconcilers/machinedeployment/mdutil/util.go:472-476, 518-535), and the
Machine controller gives each Machine of such a MachineSet `UpToDate` `False`
with the one line `* MachineDeployment spec.rolloutAfter expired`
(core/reconcilers/machine/machine_controller_status.go:699-713), which
`RollingOut` lists after the line that counts the Machines
(core/reconcilers/machinedeployment/machinedeployment_status.go:190-242). So
the cases of P2 expect that line, and no line of a version or of a reference,
as the line after the first under Rollout paused, in the tooltip of the cell
Up to date and nested in the Status of the details. No set of SPEC-0002
holds `OnDelete`, a `spec.paused` of a MachineDeployment, a percentage or an
annotation of the autoscaler (TESTING.md, "The fixtures"): without the set, the
note of SPEC-0003, P4, the activity Rollout paused, P8 and the percentages of P9
are shown by no fixture and proven by no session.

The set is captured from the real project, as the captured sets of SPEC-0002 are
(TESTING.md, "The fixtures"), and never written by hand: the cluster of the
definitions runs no controller, so a set written by hand would hold the revision
that its author expects, and prove the inference of fact 5 by itself. The
scripts make the Cluster as they make that of `without-topology`, written from
the schemas of the release, with a DevCluster, a KubeadmControlPlane of one
Machine and kindnet applied by a ClusterResourceSet (TESTING.md, "The
fixtures"; `clusterWithoutTopology` of `e2e/scripts/manifests.mts`), with the
three MachineDeployments in the place of its MachineDeployment of two workers;
they add nothing to the Cluster of another state, whose objects the other
sessions expect as they are. They bring each state with a command and capture
it once it holds: for the first, a MachineDeployment that they create with
`OnDelete`, then `clusterctl alpha rollout restart`, which sets
`spec.rollout.after` to the present and so asks for a new MachineSet (fact 5;
SPEC-0001, R4.66, R4.67; cmd/clusterctl/client/alpha/rollout_restarter.go:45-47),
as the capture of `rolling-out` starts its own; for the second, `spec.paused`
set to true with a patch, then `spec.rollout.after` set to the present with a
patch, the field that the restart writes, since the tool refuses to restart a
paused MachineDeployment (cmd/clusterctl/client/alpha/rollout_restarter.go:39-47);
for the third, a MachineDeployment that they create with the percentages, the
annotations and the bound, captured at rest. Inference, to be seen at the
capture: that the second state shows `RollingOut` `True` on the real project,
the Machines taking `UpToDate` `False` while the rollouts are paused, since the
Machine controller reads no pause of the MachineDeployment when it writes that
condition (core/reconcilers/machine/machine_controller_status.go:658-713) and
the MachineDeployment still writes its status (fact 9); if it does not, the
state is brought by a change of the template that does, and TESTING.md says
which, with the line of the version or of the reference that the cases of P2
then expect in the place of the line above. The
capture records, in "Notes and deviations", the annotation
`machinedeployment.clusters.x-k8s.io/revision` that the paused MachineDeployment
carries: an empty one confirms the inference of fact 5; a number refutes it, and
then the fourth case of the table of P4, the words of no current MachineSet of
P9 and "until the rollouts resume" of the Remediation are corrected in this
spec before the pull request that brings each. So the set comes first, in a
pull request of its own ("Pull requests"), and the unit tests of every other
pull request read it; a case that no fixture holds runs on an object made in
the test, which cites the line of the controller that it imitates. The set
follows the other rules of the fixtures of SPEC-0002, with its expectations in
`tree-expectations.ts` and `overview-expectations.ts` where its Cluster appears,
which count, once the set holds as above, one Cluster, three
MachineDeployments, four MachineSets, two of the first and one of each other,
and six Machines, the one of the control plane and the five workers that the
replicas ask; and TESTING.md lists it. A new set also enters what reads every
state, and the first pull request gives it its place in each: the cases of the
model on every folder of the fixtures, in the form of the table of SPEC-0003
("The fixtures of SPEC-0002 give these results";
`src/common/status/fixtures.test.ts:160-196`), for its Cluster, its three
MachineDeployments, their MachineSets and their Machines, at the capture and
past the threshold, as SPEC-0028 gave its sets theirs (SPEC-0028, "Tests");
the row of its Cluster among the expected rows of the session of the Clusters,
which that table gives (`integration/__tests__/clusters.tests.ts:114-161`);
and the walk of SPEC-0007, which opens the details and the tree of the Cluster
of every state (`e2e/scripts/pre-review-catalog.mts:568, 586`), two entries
more for the places that share 13 minutes of the step of the tests
(`integration/__tests__/pre-review.tests.ts:75-79`; TESTING.md, "The walk of
the pass before a milestone review"). The pull request reads the time of each
place in the run of its integration tests and, when a place no longer fits its
share, raises the 13 minutes and the limit of the step, `timeout 1500`,
together, and TESTING.md records the measure and both limits ("Continuous
integration"), as the session of the real project does for its own ("With the
real project"). The other states are held already: two
revisions in `rolling-out`, a scale up held by the preflight checks in `scaling-up-held`, a
bound of the remediations in `remediation`, a stand-alone MachineSet in
`machine-without-node`, and objects with no status and no owner in `no-status`.

### With the real project

A session of the real tier,
`integration/__tests__/machine-deployments-real.tests.ts`, checks on the demo
cluster of SPEC-0002, with Freelens dev at `v2.1.0` (SPEC-0004, P33): the
MachineDeployment and the MachineSets of `freelens-capi-md` with their
counters and their versions as `kubectl get machinedeployments -o wide` and
`kubectl get machinesets -o wide` show them, read by the scripts, each side read
again until they agree; the rows of the MachineSets of the Rollout section
against the rows that `clusterctl describe cluster --show-machinesets` prints
under the MachineDeployment (SPEC-0001, R4.20, R4.22); and a rollout that the
scripts start with `clusterctl alpha rollout restart` of the MachineDeployment
(SPEC-0001, R4.66), as the capture of `rolling-out` starts it (TESTING.md, "The
fixtures"), watched with the page and the details open and no reload until it
ends: the activity Rolling out with its duration, the new MachineSet with the
next revision and the word Current, the one before it turned Old, the column Up
to date and the counters moving, the Machines of each MachineSet through the
filter by owner, the old MachineSet gone from the table and from its page once
the rollout is complete (fact 5), and the MachineDeployment Idle with every
Machine up to date, each step against the revisions and the counters that the
scripts read with `kubectl`. The scripts write to the demo cluster alone, a kind
cluster of their own (AGENTS.md, "Safety rules").

The rollout replaces the worker Machines and the MachineSet of
`freelens-capi-md`, which the other sessions of the real tier read, in no set
order and with no session depending on another (AGENTS.md, "Workflows"). So the
session leaves the Cluster as it found it: its end, also when a check failed,
waits until the rollout is complete, the MachineDeployment with no `RollingOut`
`True`, every Machine up to date and available and one MachineSet left, and the
Cluster Healthy in its row, with a limit of its own, and fails saying so when
the limit passes, so that a session after it never reads a rollout that this one
left running. The duration of the rollout is measured once, on the runner of the
job, before the pull request that brings the session: the limit of the wait is
set from it, the limit of the step of the sessions of the real project, `timeout
2400` today (TESTING.md, "The limits of the steps"), is raised if the session
does not fit, and
TESTING.md records the measure and both limits ("Continuous integration").

### Manual verification

At the review of M2, in the app, on the demo cluster: the three tasks of the
design, each from the sidebar, from the details and through the filters of P5
and P10; a rollout started with `clusterctl alpha rollout restart` and followed
in the details of the MachineDeployment, in the list of the MachineSets and in
the list of the Machines under the filter by owner; a scale of the
MachineDeployment through the topology of its Cluster, and what the row Desired
and the activity say of it; `spec.paused` of the MachineDeployment set with
`kubectl` during a rollout, and what the Status and the Rollout section say.
Later, the recorded result: date, role, outcome.

## Pull requests

Seven, each one slice small enough to test on its own (AGENTS.md, "Development
process"), all after the second pull request of SPEC-0008, which is on `main`.
The details are three
pull requests and not one: one kind and one filter were the second pull request
of SPEC-0008 (SPEC-0008, "Pull requests"), and the details of this spec are two
kinds, a new filter of a third page and the stores of two views.

Each document changes in the pull request that first implements what it
records (kit, `docs/process.md`, "The loop"), and each pull request that
registers a page, an entry of the sidebar or a panel lists it in
`PENDING_VIEWS` of the catalog of the pass, with the seventh as what brings its
entries, so that the unit cases of the registrations accept it with no entry,
as the first pull request of SPEC-0008 did for the page of the Machines
(`e2e/scripts/pre-review-catalog.mts:1044-1059`; SPEC-0008, "Notes and
deviations", the catalog of the pass of SPEC-0007); each pull request of this
spec and of SPEC-0010 adds and takes out its own registrations alone, so that
the keys of `PENDING_VIEWS` that `src/renderer/index.test.tsx` expects hold
after each, in whichever order the two specs land. The one entry of the
seventh that opens a page of another spec, the page of the Machines under the
chip of an owner, comes with whichever of the seventh and the third of
SPEC-0008 is merged second (7). Each pull request that adds a button of the
details teaches the walk its word of P10, with its unit cases.

With the pull requests of SPEC-0010, which land beside these (SPEC-0010, "Pull
requests"): the first of SPEC-0010 gives `MachineTemplateSpec` its metadata,
and the second brings the module of SPEC-0010, P2 and the parameter `owner` of
the page of the Machines (P10), with its kind `MachinePool`, its chip, its
states and the word `owner`. So the second pull request of this spec follows
the first of SPEC-0010, and the fourth and the sixth follow the second of
SPEC-0010; no pull request of SPEC-0010 follows one of this spec, and the
others of the two specs land in any order. The first, the seventh and the
third of SPEC-0010 each measure the step of the integration tests, under
`timeout 1500`, whose places share 13 minutes, on `main` as it stands when
they are merged, with whatever the other spec added to it, and raise the limit
that they find there, never a lower one, so that the last to land holds them
all.

1. The fixture set `rollout-states` (P14): its capture in the scripts, its
   files, its expectations where its Cluster appears in the sessions that exist,
   its cases of the model with their rows in the table of SPEC-0003, the row of
   its Cluster in the session of the Clusters, its entries in the walk of
   SPEC-0007 with the time of its places, its row in the table of the states of
   SPEC-0002 and of TESTING.md, "The fixtures", and the revision of the paused
   MachineDeployment recorded in
   "Notes and deviations", with the correction of this spec when it refutes the
   inference of fact 5.
2. The model of MachineDeployment, with `MachineNamingSpec` in `types.ts` and
   the metadata of `MachineTemplateSpec` that the first pull request of
   SPEC-0010 brought, which it follows, its page, its sidebar entry, its list
   with its columns, sorts and search (P2, P3, P6), the filter by Cluster with
   its door from the details of a Cluster, which says `machine-deployments`,
   with the word taught to the walk (P10), and its state of P15 (P5), the reads
   of the page with the templates of P12 and the read of the providers, the
   states that are not the happy one, and a minimal drawer, as the first pull
   request of SPEC-0008 had, with the rule of the check of Safety that its
   modules name no KubeadmConfigTemplate kind for a list (P12); with the row of
   the README and its "Permissions", what the page reads (P12), AGENTS.md,
   ARCHITECTURE.md and DESIGN.md, "Navigation", "The sidebar", "An address for
   the details", the page of the MachineDeployments with its parameters, and the
   words of the list; the page and its entry in `PENDING_VIEWS`.
3. The model of MachineSet, its page, its sidebar entry and its list, with the
   columns of P4, the same way, its column MachineDeployment a link to the
   details of that MachineDeployment on its page from the start (P11), and its
   door from the details of a Cluster, which says `machine-sets`, with the
   word taught to the walk (P10); with README, "Permissions", what the page
   reads, and DESIGN.md, "An address for the details", the page of the
   MachineSets and where a reference to a MachineDeployment goes from it (P11);
   the page and its entry in `PENDING_VIEWS`.
4. The details of a MachineDeployment, its shared sections in the three places
   (P7), with the replicas (P8) and the rollout (P9), the sections Replicas,
   Versions and Template through the module of SPEC-0010, P2, which the second
   pull request of SPEC-0010 brought and this one follows (P7), the words
   `machine-set` of the rows of its MachineSets taught to the walk (P10), the
   count of its Machines
   as words, its stores of P13, its panel in the details of the host, and its
   words in DESIGN.md, "Words". Its references are those of P11 and P12 from
   the start, and its unit tests check each: the Cluster in its metadata and in
   its Place; the rows of the MachineSets of its Rollout section and the names
   of a MachineSet in its messages, which open the details of that MachineSet on
   its page, the minimal drawer of the third pull request until the fifth; and
   its templates, through the stores of the second (P12). With them, DESIGN.md,
   "An address for the details", where the references of its details go (P11),
   "Links to the objects of providers", the templates of its Template section,
   and "Departures from the kit", the departure of P12, which its link to the
   node of a KubeadmConfigTemplate brings; README, "Permissions", what the
   stores of P13 read in the namespace of the object, and that the tree alone
   lists the KubeadmConfigTemplates (P12), with the rule of the check of Safety
   on the stores of P13; its panel in `PENDING_VIEWS`.
5. The details of a MachineSet, the same way, with its panel and its
   references as P11 and P12 say: the MachineDeployment that controls it, and
   the Cluster that owns a stand-alone one, in its metadata, the
   MachineDeployment in its Place, the link of the sentence of its Template, its
   templates and the names in its messages, which say `machine-deployment`,
   with the word taught to the walk (P10); its panel in `PENDING_VIEWS`.
6. The two kinds of this spec added to the parameter `owner` of the page of the
   Machines, which the second pull request of SPEC-0010 brought with its chip,
   its states, those of P15 among them, and the word `owner`, and which this
   one follows (P10), the doors of P10 in the details of both kinds, which turn
   their counts into buttons on the pages and in the panels, and the owner of
   a Machine as a link (P11); with DESIGN.md, "An address for the details",
   the kinds of the parameter `owner` and where the owner of a Machine goes,
   and "Words", the chip of an owner of these kinds, the words of one that
   names nothing (P10) and those of P15 for it.
7. The sessions in Freelens with their planted runs,
   `machine-deployments.tests.ts` and the cases of
   `clusters-restricted.tests.ts`, the walk on the real project,
   `machine-deployments-real.tests.ts`, with the measure of its rollout, the
   pass of SPEC-0007 with the entries of the new views, which leave
   `PENDING_VIEWS`, TESTING.md and TRY-IT.md, and the roadmap row Done. The
   session and the new entries of the walk join the step of the integration
   tests, under `timeout 1500`, whose places share 13 minutes
   (`integration/__tests__/pre-review.tests.ts:75-79`), so this pull request
   reads the time of the session and of each place of the walk in the run of
   its integration tests and, when they no longer fit, raises the 13 minutes
   and the limit of the step together, as the first pull request does (P14),
   and TESTING.md, "Continuous integration" records the measure and both
   limits; the limit of the step of the sessions of the real tier is held the
   same way against the worst case of its rollout and of the scale of
   SPEC-0010, whichever of the two third and seventh pull requests lands
   second measuring both (SPEC-0010, "With the real project"). TESTING.md,
   "Safety" gains a section for the writes of the sessions
   of this view: the label, the deletion and the planted write of the session
   on the definitions, through the scripts, and the rollout that the session of
   the real tier starts on the demo cluster and waits out, as "The writes of
   the session of the tree" and "The writes of the sessions of the overview"
   say theirs. The entry of the page of the Machines under the chip of an owner
   opens a page that stays pending in the catalog until the third pull request
   of SPEC-0008, and the cases of the registrations fail on an entry of a
   pending registration (`e2e/scripts/pre-review-catalog.mts:1044-1059`), so
   that entry comes with whichever of the two is merged second: with this one
   when the third of SPEC-0008 is on `main` before it, and otherwise with the
   third of SPEC-0008, which then adds it, as SPEC-0010 does for the entry
   under the chip of a pool (SPEC-0010, "The pass of SPEC-0007"). Neither
   waits for the other.

## Changes to the approved specs

- SPEC-0004, P1: the models of MachineDeployment and of MachineSet of
  `context-models.ts` are replaced by the models of this view; the status model
  reads the same fields through them. `MachineTemplateSpec` of `types.ts` gains
  its `metadata`, with the first pull request of SPEC-0010, as SPEC-0010 lists
  it.
- SPEC-0004, P3, SPEC-0005, P6 and SPEC-0008, P8: the kinds of the providers
  that a page reads as dependent stores include, for these two pages, the
  infrastructure machine templates and the bootstrap templates of a provider
  that their objects name (P12).
- SPEC-0004, P18: a reference to a KubeadmConfigTemplate from the two pages is a
  link to its node in the tree whether or not the view read its target, since
  neither page reads the kind (P12), by this spec, following the decision of
  the maintainer of 2026-12-08 on the KubeadmConfig; DESIGN.md, "Departures
  from the kit" and
  "Links to the objects of providers" record it, from the fourth pull request.
- SPEC-0004, P32: in the details of the two kinds over their pages, an owner
  that has a page of its kind, the Cluster of a MachineDeployment, the
  MachineDeployment that controls a MachineSet and the Cluster that owns a
  stand-alone MachineSet (fact 3), is a link to its details there (P11), as
  SPEC-0008 made the owner of a Machine a link; any other owner stays text.
- SPEC-0004, "The details", 3, and P17, as SPEC-0008 changed them: the row
  "List" of the Workers of the details of a Cluster gains the doors "n
  MachineDeployments" and "n MachineSets" to the two pages with the filter of
  P5, after the door of the Machines, each left out at 0 and with no number
  while its kind is pending or not read; the rows of the workers keep their
  links to the tree.
- SPEC-0005, P5: from a page of a kind, a reference to a MachineDeployment or to
  a MachineSet opens the details on the page of its kind (P11); inside the
  details of a Cluster and inside the tree the rule stands as it is, the
  decision of the maintainer of 2026-11-26 on the MachineDeployments with it.
  SPEC-0005, P17: the details of the node of a MachineDeployment and of a
  MachineSet render the shared sections of P7 in the place of the facts of the
  node, and their section Place, section 2 of that rule, gains after its own
  rows the rows of P7 that are the object's own, Topology, Selector and, for a
  MachineSet, Revision with Current or Old.
- SPEC-0008, P2: the page of the Machines gains a third parameter, `owner`, in
  the form `<group>/<Kind>/<namespace>/<name>`, with its chip, `<Kind> <name>`
  in the words of the chip of the Cluster, its empty state, its states of a
  value that names nothing, a value of another form taken as a value of
  `cluster` of another form is (P10), and its state of an owner whose
  namespace the filter does not select (P15), which the second pull request of
  SPEC-0010 brings to `main` with the kind `MachinePool` and the sixth of this
  spec gives its two kinds ("Pull requests"). The tree still opens no page of
  the Machines: the doors of P10 are words there (P7). SPEC-0008, "The details",
  1 and 3: the owner of a Machine that is a MachineSet opens the details of that
  MachineSet on its page, from the page of the Machines and its panel; in the
  tree it keeps its node (P11).
- SPEC-0008, P10: applied, with no change: the root entry gains its fourth and
  fifth child, at 40 and 50, before the MachinePools of SPEC-0010 at 60
  (SPEC-0010, P10). DESIGN.md, "Navigation", "The sidebar" and "An
  address for the details": the two kinds have the page of their kind, where
  their references go (P11), and the page of the Machines its parameter
  `owner` (P10), each in the pull request that brings it ("Pull requests").
  DESIGN.md, "Words": the words of this view, and the
  two titles, which humanize a kind where that section keeps the kinds as the
  project writes them (P1).
- SPEC-0006, P7: the filter by state of the two lists is their search on the
  words of the state columns (P6); the buttons of the overview stay, and its
  card of the MachineDeployments keeps filtering the list of the Clusters.
- SPEC-0007: the pass gains the two pages, their details, the filter of P5, the
  filter by owner of the page of the Machines and the two panels in the host, in
  a dark and in a light theme, on the set of P14 among the others, and the
  restricted session walks them; until the seventh pull request brings their
  entries, the catalog lists the new views as pending, as SPEC-0008 did
  (SPEC-0008, "Notes and deviations", the catalog of the pass). From the first
  pull request the walk opens the Cluster of the set of P14 in the places that
  open every state, within the 13 minutes that its places share or with that
  time and the limit of the step raised together (P14), and the seventh measures
  them again with its own entries. The entry of the page of the Machines under
  the chip of an owner comes with whichever of the seventh pull request and the
  third of SPEC-0008 is merged second ("Pull requests", 7). SPEC-0007, P10:
  the words of the attribute `data-capi-opens` of a button of the details,
  `cluster`, `node`, `tree` and `page`, with `machine` and `machines` of
  SPEC-0008, grow by the grammar of P10, `<word>:<value>`, the word the id of
  the page that the button opens, in the singular for its details: this spec
  adds `machine-deployment`, `machine-deployments`, `machine-set` and
  `machine-sets`, and SPEC-0010 adds `machine-pool`, `machine-pools` and
  `owner` (SPEC-0010, "Changes to the approved specs"), each judged by the walk
  from the pull request that adds its first button ("Pull requests").
- SPEC-0003: no rule changes. The rules of the two kinds, their notes and their
  activities are read as they are; a mark that this view would need and the
  model lacks is asked of the model, never added here. Its table "The fixtures
  of SPEC-0002 give these results" gains the rows of the set of P14, its
  Cluster, its three MachineDeployments, their MachineSets and their Machines,
  with `src/common/status/fixtures.test.ts`, from the first pull request.
- SPEC-0002 and TESTING.md, "The fixtures": the captured set `rollout-states`
  of P14, a row of the table of the states with its namespace and how the real
  project was brought into it, from the first pull request.

## Notes and deviations

Filled during implementation. The rules proposed here:

- **P1**: a page, a list, details and a sidebar entry for each of the two kinds.
- **P2**: the column Up to date of the MachineDeployments, with its tooltip
  from the model, the first line of the message left out under Rollout paused,
  and under Rolling out the message of the Scaling up of the current
  MachineSet.
- **P3**: the Version column with the versions reported when one differs
  from the version wanted, in the order and by the comparison of SPEC-0010,
  P5.
- **P4**: the columns MachineDeployment and Revision of the MachineSets, with
  the words Stand-alone, Current and Old, and the cases of the Revision cell.
- **P5**: the parameter `cluster` of the two pages, with its chip and its
  values that name no Cluster, what an object of a Cluster is, and their doors
  from the Workers of a Cluster.
- **P6**: the search words, the state columns and "paused by spec.paused" among
  them, and the default sorts.
- **P7**: the shared sections of the details in the page, the host and the tree,
  the rows of Place that are the object's own among them, the doors to the
  Machines words with no button in the tree, and the sections Replicas,
  Versions and Template from the module of SPEC-0010, P2, in its words and
  formats and its words for the two kinds, which the second pull request of
  SPEC-0010 brings.
- **P8**: who sets the desired replicas, and the bounds of the autoscaler, on a
  MachineDeployment and on a MachineSet that none controls.
- **P9**: the Rollout section, with the number past which the controller
  creates no Machine during a rollout, the
  MachineSets by revision, the message of the current one, and the words of no
  current one.
- **P10**: the section Machines, and the filter of the page of the Machines by
  owner, with the group in its address, its chip in the words of that of the
  Cluster, and a value that names nothing in words of the form of those of
  `cluster`, which the second pull request of SPEC-0010 brings to the page;
  and the one grammar of the words of `data-capi-opens` of the buttons of
  this spec and of SPEC-0010, with what the walk expects after each click.
- **P11**: where a reference to the two kinds and to their templates goes, a
  KubeadmConfigTemplate to its node in the tree, and text with why while the
  view does not know its Cluster, by this spec, following the decision of the
  maintainer of 2026-12-08 on the KubeadmConfig.
- **P12**: the templates of the providers as dependent stores, and no read of a
  KubeadmConfigTemplate, by this spec, following the same decision.
- **P13**: the stores of the details outside the namespaces of the filter.
- **P14**: the fixture set `rollout-states`, captured from the real project, in
  a Cluster and a namespace of its own, its rollouts asked by
  `spec.rollout.after`, with its place in what reads every state, in the first
  pull request.
- **P15**: a filter whose namespace the page did not read says so.

The Remediation of a MachineSet follows the label
`cluster.x-k8s.io/deployment-name`, as its controller does ("The details"), and
is the one place where this view reads a relation from a label: the owner of an
object, for every link, every count and the status model, stays the owner
reference (SPEC-0003, "What it takes and returns").

Decided by the maintainer on 2026-12-08: a KubeadmConfig, the bootstrap object
of a Machine or of a MachinePool, opens its node in the tree of its Cluster from
every view, and never the details of the host, and SPEC-0014 gives the kind no
page (SPEC-0014, P9); the page of the Machines and the details of a Machine no
longer list the KubeadmConfigs, and the link is shown with no read of its
target. The details of the host of a KubeadmConfig hold its edit, its delete and
its whole content, the join tokens among it, and the list of the kind returns
those in clear; the tree is the one view that lists the kind, as it has since
M1 (SPEC-0005, P5, P6; SPEC-0001, A7, R3.36). P11 and P12 propose the same
for the KubeadmConfigTemplate, under the delegation for M2. A pull request of
its own corrects SPEC-0008 by that decision: before it, SPEC-0008, "The
details", 8, and P8 send the KubeadmConfig of a Machine to the details of the
host and list the kind among the dependent stores of the page of the Machines;
after it, the KubeadmConfig opens its node, is text with why while the view
does not know its Cluster, and the check of Safety finds no KubeadmConfig kind
for a list in the view of the Machines. This spec changes nothing of SPEC-0008,
takes from that correction the rule of P11 for a Cluster that the view does
not know and the rule of the check of Safety, and is read again against
SPEC-0008 as it stands on `main` before its approval.

Departures from the kit: one, of P12, a link whose target the view did not read
(kit, `docs/design.md`, "Details"), for a KubeadmConfigTemplate alone among the
kinds of this spec, proposed by this spec following the decision of the
maintainer of 2026-12-08 on the KubeadmConfig, which stays, since SPEC-0014
gives the kind no page (SPEC-0014, P9). From AGENTS.md: the `KubeApi` and
`KubeObjectStore` subclasses of a model are never instantiated there, and the
stores of P13, as those of SPEC-0004, P31 and of SPEC-0008, P7, instantiate the
`KubeObjectStore` of the model with the API that the host registered, under the
same rules.

Decided while implementing the capture of P14, under the delegation for M2,
before its run on the real project:

- The state `rollout-states` is in `FIXTURE_STATES` of
  `e2e/scripts/states.mts` with its capture before its set is in the
  repository, and in `PENDING_SETS` of `e2e/scripts/sets.mts`, which
  `SET_STATES` leaves out: `pnpm e2e:fixtures:capture rollout-states` takes it,
  and the commands that apply or check the sets, the sessions and the walk do
  not look for its folder, a command that names it saying that it has no set
  yet and how to capture it. The pull request that brings its files takes it
  out of the list, which a unit case holds to: it fails while a pending state
  has a folder. `down` deletes the containers of its workload cluster, as of
  every capture.
- Its three MachineDeployments are named after the Cluster,
  `freelens-capi-rollout-states-on-delete`, `-paused` and `-percentages`, each
  with a DevMachineTemplate and a KubeadmConfigTemplate of its own named as it,
  written by the function that writes the workers of `without-topology`
  (`workerDeployment` of `e2e/scripts/manifests.mts`), whose objects stay as
  they were, key for key.
- The third sets `spec.replicas` to 2 itself: with both annotations of the
  autoscaler and no replicas, the webhook would give a new object the minimum,
  1 (core/webhooks/admission/machinedeployment.go:360-365, 381-387).
- The steps wait for the workload cluster to be healthy, every condition of
  every object at its normal value and every Machine with a Node, as
  `without-topology` is captured, within its 20 minutes, so that each
  MachineDeployment has its MachineSet and its Machines before any instant is
  set. Before each instant the capture checks, on a reading, that every
  MachineSet of that MachineDeployment was created before the instant,
  strictly, since the controller takes a MachineSet created at the instant for
  one created after it, and so for the new one, with no rollout
  (core/reconcilers/machinedeployment/mdutil/util.go:478-484, 518-522), as the
  set of `rolling-out` shows, whose new MachineSet was created in the second of
  its `spec.rollout.after`
  (`integration/fixtures/rolling-out/machineset.yaml`), and that
  `spec.paused` is as the step wants it: false for the restart, which the tool
  refuses on a paused object (cmd/clusterctl/client/alpha/rollout_restarter.go:39-41),
  true for the second, read back after its patch. The instant of the second
  follows the patch of the pause with no wait for the controller: every version
  of the object after that patch holds the pause, so no reconcile reads the
  instant without it. It is written as the restart writes it, a merge patch of
  `spec.rollout.after` at the present second
  (cmd/clusterctl/client/alpha/machinedeployment.go:51-53).
- The capture holds the state when, read twice with the same version of every
  object, the first MachineDeployment has one MachineSet created before its
  `spec.rollout.after`, with `cluster.x-k8s.io/disable-machine-create` `true`
  and both Machines, and one created after it, with `spec.replicas` 0 and the
  revision that the MachineDeployment carries; the second has `spec.paused`
  true and its one MachineSet, created before the instant; every Machine of the
  two reads `UpToDate` `False` with the line
  `* MachineDeployment spec.rolloutAfter expired` and each of the two
  `RollingOut` `True` with that line; and the third has one MachineSet and its
  two Machines, each with a Node, every condition of the three kinds at its
  normal value. It waits 5 minutes at most, and stops at once when a worker
  deletes, when the new MachineSet of the first asks for a Machine, or when the
  second or the third has a second MachineSet, the second saying that the
  pause did not hold the rollout. It reads no revision of the second as a
  condition of the state, and writes in its log the annotation
  `machinedeployment.clusters.x-k8s.io/revision` of the second, empty or not,
  which this section records with the files of the set (P14).
- When the state is not reached, the wait ending at its deadline or stopped as
  above, the capture reads the namespace once more before the command removes
  the workload cluster, and writes in its log the same annotation, `RollingOut`
  of the second and `UpToDate` of its Machine, each with its reason and its
  message, then fails as before: that is the run in which P14 brings the state
  by a change of the template, and the record of both inferences of fact 5 is
  wanted most. A reading made outside the wait, the one after the pause and
  that record, is made again after an error, 2 seconds apart, three times at
  most; the patches and the restart are sent once, as in the other captures.

Seen at the first run of the capture of P14 on the real project, on
2026-12-08, which wrote 37 objects in 12 files in about two and a half minutes,
and recorded with the files of the set (`integration/fixtures/rollout-states`):

- The revision of the paused MachineDeployment, as the capture printed it:
  `freelens-capi-rollout-states: MachineDeployment freelens-capi-rollout-states-paused carries machinedeployment.clusters.x-k8s.io/revision "": empty, the inference of fact 5 of SPEC-0009 holds`.
  The file carries the annotation with an empty value, and its one MachineSet
  the revision "1": the fourth case of the table of P4, the words of no current
  MachineSet of P9 and "until the rollouts resume" of the Remediation stand as
  written.
- Fact 5, confirmed. "`spec.rollout.after`, once passed, asks for a MachineSet
  created after it": the new MachineSet under `OnDelete` was created one second
  after the instant of its MachineDeployment, the old one before it. "Under
  `OnDelete` an old MachineSet creates no Machine, its annotation
  `cluster.x-k8s.io/disable-machine-create` set to `true`": the old one carries
  it `true` and the new one `false`. "The new MachineSet takes the highest
  number among the others plus one", "an old one keeps its own" and "the
  MachineDeployment carries the number of its new MachineSet": "2" on the new
  one and on the MachineDeployment, "1" on the old one. The inference, "the
  controller writes the annotation of the MachineDeployment empty, so that no
  MachineSet that carries a revision is the current one then": the paused
  MachineDeployment carries it empty beside a MachineSet at "1", and its
  deprecated `v1beta1` condition `MachineSetReady` reads `False`
  `WaitingForMachineSet`, "MachineSet not found"
  (`machinedeployment.yaml:251-256` of the set), the controller finding no new
  MachineSet: the sync of a paused MachineDeployment asks the planner for none
  (core/reconcilers/machinedeployment/machinedeployment_sync.go:48;
  core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:142-144),
  and with none it writes those words
  (core/reconcilers/machinedeployment/machinedeployment_sync.go:243-251).
  `machinedeployment.clusters.x-k8s.io/max-replicas`, "`spec.replicas`
  plus the surge as the controller resolved it, which is 0 under `OnDelete`":
  "2" on both MachineSets under `OnDelete`, 2 and no surge; "2" on that of the
  paused one, 1 and the default surge of 1; "3" on that of the percentages, 2
  and 25% of 2 rounded up, as "the first rounded up" says. "Its annotations, the
  two of the autoscaler among them" reach the MachineSet of the percentages
  with no rollout.
- Fact 5, refined: "With no such MachineSet it creates one, then scales the new
  one up and the old ones down within the two numbers" is the rolling update;
  under `OnDelete` the files show the new MachineSet created at `spec.replicas`
  0 and the old one holding both Machines, none moved, as the clause on
  `OnDelete` that follows says. What the set does not show: the deletion of the
  old MachineSets at the end of a rollout, the deprecated
  `machinedeployment.clusters.x-k8s.io/revision-history`, which no MachineSet of
  the set carries, and the updates in place; of fact 5 also `maxUnavailable`
  rounded down, the unavailable of 1 when both numbers resolve to 0 and the
  bound by `spec.replicas`, since no field of the files carries the unavailable
  as the controller resolved it, the surge alone showing, in `max-replicas`;
  the Machine that `OnDelete` creates in the place of one that the user
  deletes, and the oldest MachineSet first on a scale down, since no Machine of
  the set is deleting and no scale is asked (`machine.yaml`); and of fact 8 a
  remediation refused on an old MachineSet, since no Machine carries
  `OwnerRemediated`. "Refuted" below speaks of the sentences that the files
  show, and these stay unseen.
- Fact 4, refined: "a MachineDeployment sums the counters and the versions of
  its MachineSets" holds, 2 and 0 of its replicas and 0 and 0 of those up to
  date under `OnDelete` (`machinedeployment.yaml:122-130`;
  `machineset.yaml:113-117, 233-240` of the set), but "each counter is unset
  while no MachineSet reports it" says nothing of a MachineSet that reports
  with no Machine: the new MachineSet under `OnDelete` writes every counter, 0,
  and no `status.versions` (`machineset.yaml:50-51, 113-117`), since the
  controller computes no version from no Machine and the field is `omitempty`,
  with one item at least
  (core/reconcilers/machineset/machineset_controller_status.go:108;
  internal/util/version/version.go:65-68;
  api/core/v1beta2/machineset_types.go:335-341). Decided while implementing,
  under the delegation for M2, for the rows Versions of the module of
  SPEC-0010, P2: the row Reported of a MachineSet with no Machine whose status
  is written says that no Machine reports a version, with why, and not "not
  written yet", which would misstate it (SPEC-0010, "The details", 7, N/A
  "with why in the tooltip"); and the cases of the rows Versions take this
  MachineSet, `freelens-capi-rollout-states-on-delete-9tgkt`, as their case of
  a status written with no versions, beside its counters at 0 in the rows
  Replicas.
- P14, confirmed: the counts, one Cluster, three MachineDeployments, four
  MachineSets, two of the first and one of each other, and six Machines, the
  one of the control plane and the five workers; each of the three Machines of
  the two old MachineSets `UpToDate` `False` `NotUpToDate` with the one line
  `* MachineDeployment spec.rolloutAfter expired`, "which `RollingOut` lists
  after the line that counts the Machines": `Rolling out 2 not up-to-date
  replicas` and `Rolling out 1 not up-to-date replicas`, each followed by that
  line, which `MachinesUpToDate` nests under one line that names the Machines
  that share it, `* Machines <a>, <b>:`, or `* Machine <a>:` for one
  (`machinedeployment.yaml:87-89, 222-224`; `cluster.yaml:119-121`); "a
  current one, created after that instant, with none, `RollingOut` `True` and no
  rollout running"; the third with `maxSurge` and `maxUnavailable` `25%`, the
  annotations 1 and 5, `spec.remediation.maxInFlight` `20%` and 2 replicas, at
  rest, `RollingOut` `False` `NotRollingOut`. The inference "that the second
  state shows `RollingOut` `True` on the real project, the Machines taking
  `UpToDate` `False` while the rollouts are paused": confirmed, so no change of
  a template brings the state and TESTING.md names none.
- P14, refined: "the MachineDeployment still writes its status (fact 9)": it
  does, its `RollingOut` turned `True` at 23:59:54, after the instant of
  23:59:52 that the capture set once the pause was read back
  (`machinedeployment.yaml:150, 153, 189-196`), and its condition `Paused`
  reads `False` `NotPaused` while `spec.paused`
  is true, since that condition says the pause of its reconcile and not that of
  its rollouts; the model reads Rollout paused with no mark of freshness, and no
  object above it reads that activity: the Cluster, whose `RollingOut` is `True`
  through its parts, is Idle with the note that its Machines differ from the
  spec, none of its parts rolling out (SPEC-0003, P4).
- Refuted: no sentence of P14 or of fact 5.
- On the cluster of the definitions the API server writes the time of the apply
  as the creation of every object of the set, so its old and new MachineSets
  are no longer ordered around `spec.rollout.after` there: the cases of the
  model and the expectations of the sessions tell them apart by their
  revisions, as P4 does, and never by their creation.

Decided while implementing the files of P14, under the delegation for M2:

- `PENDING_SETS` of `e2e/scripts/sets.mts` is empty and stays, the place of a
  set whose capture comes before its files; its case holds that no pending
  state has a folder and that every command takes `rollout-states`. `statesOf`
  takes the list of the pending states as a parameter, `PENDING_SETS` by
  default, so that a case of its own gives it `rollout-states` and sees the
  refusal of a pending state, with how to capture it, and the capture take it,
  while no set is pending (`test/environment.test.ts`).
- The walk of SPEC-0007 opens the details and the tree of the Cluster of the
  set, two entries more, 97 on the cluster of the definitions: the limits of
  its places become 72, 181, 81, 202, 98, 77, 77 and 107 seconds, each still
  more than one and a half times what its place took in the last run measured,
  which had 95 entries, with the time of one entry more where the place gains
  one, so the minutes that the places share and `timeout 1500` hold as they are
  (`integration/__tests__/pre-review.tests.ts`). The limits rest on that run
  with 95 entries until a run with the 97 is measured: the run of the
  integration tests of this pull request reads the seconds of each place, which
  this note and the comment of `PLACES_SECONDS` then record, and a place that
  no longer fits its limit raises it together with the minutes that the places
  share and `timeout 1500` (Tests, "In Freelens, on the definitions and the
  fixtures"). Those minutes are 15 since SPEC-0008, `PLACES_SECONDS` of that
  file, where Tests, "In Freelens, on the definitions and the fixtures", "Pull
  requests" and "Changes to the approved specs" say 13. The three sets of
  SPEC-0011, P16 bring the walk to 103 entries, with the limits that
  SPEC-0011, "Notes and deviations" gives and the two runs that measured the
  103 there, in the place of a run with the 97, and the six of SPEC-0012, P15
  to 115, with those that SPEC-0012, "Notes and deviations" gives.
- The session of the Machines expects the rows of the set, its six Machines, the
  three of the two old MachineSets with the mark Not up to date at the version
  wanted (`EXPECTED_MACHINES` of `integration/__tests__/machine-expectations.ts`),
  and the tree draws the new MachineSet under `OnDelete` before the old one, by
  their names.

The second pull request: the model of MachineDeployment, with
`MachineNamingSpec` in `types.ts`, its page, its sidebar entry, its list with
its columns, sorts and search (P2, P3, P6), the filter by Cluster with its door
from the details of a Cluster (P5) and its state of P15, the reads of the page
with the templates of P12 and the read of the providers, the states that are not
the happy one, and the minimal drawer, with the row of the README and its
"Permissions", AGENTS.md, ARCHITECTURE.md and DESIGN.md, and the page and its
entry in `PENDING_VIEWS`. Decided while implementing, and not by the maintainer,
under the delegation for M2, each for the review of the milestone:

- **One module for the cells of the kinds with replicas.** The counters, the
  text of one of them and the desired, as `2/3`, who sets the replicas from the
  topology with the bounds of an autoscaler (P8), the version wanted with those
  reported (P3) and the Cluster are in `src/common/views/replica-cells.ts`, for
  the lists of the MachineDeployments and of the MachinePools, and for that of
  the MachineSets with the third pull request. They move there from
  `src/common/views/machine-pool-cells.ts`, which keeps what a pool alone has.
  The cases
  of P3 and of P8 for a MachineDeployment are in `replica-cells.test.ts`, which
  "Tests", "Unit" does not name. The module of SPEC-0010, P2,
  `src/common/views/replica-sections.ts`, holds the rows of the sections of the
  details, and takes these rules from here (SPEC-0010, "Notes and deviations",
  "One set of rules for the replicas and the versions").
  "Not read.", "not written yet" and "not set" are in `REPLICA_WORDS`, since the
  cells of both kinds say them.
- **One shell for the minimal details.**
  `src/renderer/details/kind-details-drawer.tsx` holds what the details of a
  kind show from the row of its list alone, until its whole details come: the
  words of each state of the address, the metadata of the host with the owners
  as text, and the object kept once it is not there any more. Each
  kind gives it its sections. It stands in the frame that the drawer of the
  MachinePools, whose details are whole with the second pull request of
  SPEC-0010, takes too, `src/renderer/details/details-drawer.tsx`: the title,
  the error boundary and the focus given back.
  The Status section of a MachineDeployment is the one of a
  node of the tree and of a Machine (`src/renderer/details/node-status.tsx`),
  with `Available` as the condition that stands for a MachineDeployment that is
  deleting, to which the model gives no health. Until the fourth pull request
  the page publishes no reads, and the details of a MachineDeployment outside
  the namespaces of the filter read nothing and say that its namespace is not
  selected. The states of the shell and their words are cases of the pages, and
  the one of its error boundary, which keeps in the details an error of the
  sections of a kind, is in `kind-details-drawer.test.tsx`, which "Tests",
  "Unit" does not name either.
- **What else the lists and their rows share.** SPEC-0010, "Notes and
  deviations", leaves to this pull request the filter of a list by
  `spec.clusterName`, the view of the Cluster column and the customizer of the
  header. `src/renderer/pages/kind-list.tsx` also takes what a third and a
  fourth list would copy: the model that a page keeps of its reads for its mount
  (`KindListModel`), what the page does with them from its effects
  (`useKindListReads`), and the views of the activities and of the health. In
  `src/common/views/context.ts` one function gives the row of a Machine, of a
  MachineDeployment and of a MachinePool its context, and one finds the
  MachineSets that a MachineDeployment controls and their Machines, for its row
  and for the parts of its Cluster. The pages of the Machines and of the
  MachinePools change no behavior, no test id and no word but those of a pool
  that reports no version ("Why no version is reported", below), and their unit
  files stay as they were; in the tooltip of the activities of a pool each line
  has one `div` around it, no longer two. Three effects of those reads had no
  case in those two files, the namespace filter that the page follows, what a
  store that leaves the layout loaded, and the render at the time that a result
  names: they are cases of `kind-list.test.tsx`, which "Tests", "Unit" does not
  name.
- **The cells that the list of the MachineSets draws alike.** The views of the
  Replicas, of the Version and of the Condition, and the nested lines of a
  message, are exported from
  `src/renderer/pages/machine-deployments-page-v1beta2.tsx` and take the prefix
  of the test ids and the class names of their page, as the parts of
  `src/renderer/pages/kind-list.tsx` do. The third pull request takes them from
  there, or moves them to that module.
- **The filter by Cluster, a module of its own.** The rule of P5 is in
  `src/common/views/cluster-filter.ts`, for the rows under the chip and for the
  number of the door, so its cases are in `cluster-filter.test.ts`, and those of
  its words in the unit file of the page, where "Tests", "Unit" gives them all
  to `machine-deployment-cells.test.ts`.
- **The door from the details of a Cluster.** It follows the link to the
  Machines on the same line, after a comma, and opens the page with the
  parameter `cluster` alone, through the navigation of the extension. A cluster
  that does not serve the kind has no door, since the page has no list to open
  (SPEC-0010, "Notes and deviations", "One way to the list of a kind").
  For one MachineDeployment it reads "1 MachineDeployment", with
  the label "Open the 1 MachineDeployment of Cluster <name>".
- **The templates of the providers, read and not shown yet.** Their stores are
  dependent stores of the list from this pull request, as "Pull requests", 2
  asks, and the links that need them come with the fourth. So the notice of a
  kind of them that could not be read says the message of the answer and, for a
  refusal, the permission, and nothing that the list leaves out, since no cell
  shows a template.
- **The tooltip of Up to date.** A counter of the cell that is not written comes
  first, by its name, as "Up to date: N/A, not written yet", then what the model
  says. While an input of the row still loads, the cell keeps its counters and
  the tooltip those words, which are facts of the object, and nothing of the
  model. An activity that carries no message shows its word alone, and "Current
  MachineSet" shows only when the Scaling up of that MachineSet carries one.
- **Why no version is reported.** P3 gives the tooltip of the Version the number
  of Machines at each version, and does not say what it shows with none; "Fact
  4, refined", above, decides it for the row Reported of the details of a
  MachineSet with no Machine. The list agrees with it and tells the case by
  the current count, `status.replicas`, which a MachineDeployment takes from the
  same MachineSets as its versions
  (core/reconcilers/machinedeployment/machinedeployment_status.go:82-88):
  "Reported: N/A, not written yet" while that count is not written, whether the
  rest of the status is there or not; at 0, as when it is scaled to 0, "N/A, no
  Machine reports a version"; and past 0 "N/A, status.versions is not written",
  never that no Machine reports one, since the field came with Cluster API v1.14
  (docs/book/src/developer/providers/migrations/v1.13-to-v1.14.md:55-65) and the
  extension reads `v1beta2` from v1.11 on (README.md, "Requirements"). The cell
  is also that of the MachinePools, whose tooltip changes with it: at 0, "no
  replica reports a version" where their counters count replicas, and "no version
  is reported" while the read of the field of SPEC-0010, P6 is pending. The words
  are in `REPLICA_WORDS`, for the rows Versions of the module of SPEC-0010, P2
  too.
- **The current MachineSet, evaluated under Rolling out alone.** The row asks
  the model for the first MachineSet that reads Current (P2) only while the
  model gives its MachineDeployment that activity, the one case in which the
  list shows it. MachineSets of one revision, whose order P9 does not give,
  stand by their names, as "The lists" orders their list
  (`src/common/views/revisions.ts`).
- **The messages of the activities, not in the minimal details.** "The details",
  2 nests under an activity the message of its condition. The Status section
  that a MachineDeployment shares with a node of the tree and with a Machine has
  a place for that of a deletion alone, its stage: the fourth pull request
  brings the others with the sections of the details. Until then the message of
  a rollout is in the tooltip of the cell Up to date, and the details show each
  activity with its state and its start, and `Available` with its message.
- **The clock of the open details.** The page evaluates the model again at the
  earliest time that a result names (SPEC-0003, "What it takes and returns"),
  among those of its rows and that of the MachineDeployment whose details are
  open, which the filter by Cluster may keep out of the rows. The minimal drawer
  has no clock of its own, as the details of a Cluster and of a Machine have,
  and would otherwise keep the tone of a threshold that passed until the page
  renders for another reason.
- **Where the check of P12 looks.** Beside the page, its drawer, the shell of
  the drawers and `machineDeploymentPageKinds`, `src/renderer/read-only.test.ts`
  reads `src/renderer/pages/kind-list.tsx`, and `providerKinds` of
  `src/renderer/reads/page-stores.ts`, which makes the stores of the templates;
  it refuses there a KubeadmConfig kind as it refuses a KubeadmConfigTemplate.
- **What the search of the list leaves out.** Who sets the replicas and the
  bounds of the autoscaler, which P6 does not name, and which SPEC-0010, P13
  matches for a MachinePool; and, while an input of a row still loads, the words
  of its three columns of state.
- **The words of the notices.** Without the Clusters the notice says what that
  of the page of the MachinePools says: "their pause is not read, the Cluster
  column is text, and who sets their replicas reads Not read where it needs the
  topology". Without the MachineSets it says "their activities read Unknown
  where their Machines count, never Idle, since their Machines are found through
  their MachineSets". Without the Machines and without the MachineHealthChecks
  it has the words of the page of the Clusters
  (`src/common/views/read-state.ts`).
- **A deleting MachineDeployment whose `Deleting` has no message.** "The lists"
  gives the tooltip of its Condition the first line of that message; with none
  it says "No health: the MachineDeployment is deleting".
- **The order of the registrations.** The page, its entry, `customResources` and
  `PENDING_VIEWS` follow the order of the sidebar, the MachineDeployments before
  the MachinePools, and the root entry has five children until the page of the
  control planes of SPEC-0011 and that of the ClusterClasses of SPEC-0012, the
  sixth and the seventh to come, and then the third pull request, the eighth.
- **The ids that the sessions read.** The test ids that the page gives start
  with `capi-machine-deployments`, those of the cells of a row with
  `capi-machine-deployment`, and those of the drawer with
  `capi-machine-deployment-details`; the parts of the drawer have the ids of the
  other details, as `capi-details-section-status`. The column Up to date has the
  id `up-to-date` and sorts by `upToDate`.
- **The widths of the list.** Written by the method of the lists of the Machines
  and of the MachinePools (SPEC-0008 and SPEC-0010, "Notes and deviations", the
  widths of the list), then measured on 2026-12-25 in Freelens 2.1.0, as "The
  lists" asks of this pull request, on the 24 MachineDeployments of the
  fixtures: in both themes at windows 1280 and 1024 px wide, sorted by Cluster,
  the default, and in the dark one at 1600 px, sorted by Version. The measure
  changed no width, and nothing scrolls sideways in the three windows. The bases
  add up to 63.25em, what a row has at 1280 px, where each column is at its
  basis; the minimums add up to 44.5em, 7 px under what a row has at 1024 px,
  where each column is at its minimum but the Activity and the Condition, a
  little over theirs. At 1280 px every title is whole but Namespace, and so are
  the counters, the versions, the ages, the word of each health, and "Available"
  in the Status. At 1024 px the titles Namespace, Replicas and Up to date are
  cut, and of the counters only those of the MachineDeployment with no status,
  `N/A/2`; the versions, the ages, Healthy and Unknown are still whole, and
  Unhealthy, Degraded and "Available" lose their last letters. Of the marks of
  the Activity, Idle is whole at both, and Unknown at 1280 px. The names, the
  namespaces and the names of the Clusters are cut at both, whole in their
  tooltip, as the titles are. The host draws the arrow of the sort over the
  title of its column, from 31 px before the end of the cell
  (freelens:table-cell.scss:80-90 and icon.scss:8, the same at `v2.1.0` and at
  `v2.2.0`), and it covered the end of a title with less room than that beside
  it: such a title is now cut before the arrow (SPEC-0010, "Notes and
  deviations"), "Cluster" at 1024 px, "Replicas" and "Up to date" at 1280 px,
  and "Version" also at 1600 px, when the list is sorted by them. Up to date is
  the column that no other list has
  (`src/renderer/pages/machine-deployments-page.module.scss`). Amended on
  2026-12-28: the Activity is wider, so that "Provisioning" is whole at 1280 px,
  its room from the Namespace and from the Name (SPEC-0004, "Notes and
  deviations").
- **What the unit cases cannot show.** No fixture set holds a rollout with a
  Scaling up of the current MachineSet: in `scaling-up-held` the MachineSet has
  `ScalingUp` `True` and its MachineDeployment `RollingOut` `False`, and no
  other MachineSet of the sets has `ScalingUp` `True`. So the message under
  "Current MachineSet" (P2) is proved on objects that the test completes, and
  the seventh pull request decides how a session in Freelens shows it. The case
  that reads the MachineDeployments of the fixtures back as typed runs over the
  sets that hold one alone, so that none passes with nothing read. The sessions
  that this pull request changes, the five children of the root entry and the
  Custom Resources tree with no entry for the MachineDeployments, are
  type-checked and not run before it: CI runs them. The walk of SPEC-0007, which
  now follows the door to the MachineDeployments from the details of the
  Clusters of `healthy` and of `deleting`, over their page and in the host, runs
  in the full scope alone, at night or started by hand (TESTING.md, "The long
  suite").
- **The documents.** The table "Supported APIs" of the README says "a page with
  their list and details", the details being the minimal drawer until the fourth
  pull request. Its "Permissions" says that the page never lists the
  KubeadmConfigTemplates, and leaves to that pull request, as "Pull requests", 4
  does, that the tree alone lists them.
- **Freelens 2.2, which came while this pull request was open.** The note on the
  move, at the end of this section, is for the views that this spec had still to
  build, and the page of the MachineDeployments, the first of them, follows it.
  Its list keeps its rows, under the words of a refresh that failed, until the
  MachineDeployments are read again, and its drawer shows one as it was last
  read and says nothing of the reload itself, which the notice of the page
  covers, as that of the MachinePools does (SPEC-0010, "Notes and deviations").
  The error boundary of the frame of the two drawers is the one of the host,
  with the address of the object as its key, which a case of each of the two
  pages holds. The move took the extension out of what a view of a Cluster gets
  from the place that shows it, `ViewHost` of
  `src/renderer/details/cluster-details-v1beta2.tsx`, where the door to the
  MachineDeployments had its navigation: that place now gives the view a way to
  open the page of a kind, that of the Machines too, with the filter by a
  Cluster, `openList`.

The third pull request: the model of MachineSet, its page, its sidebar entry,
its list with its columns, sorts and search (P3, P4, P6), the filter by Cluster
with its door from the details of a Cluster (P5), which says `machine-sets`,
with the word taught to the walk (P10), and its state of P15, the reads of the
page with the templates of P12 and the read of the providers, the states that
are not the happy one, and the minimal drawer, with the row of the README and
its "Permissions", AGENTS.md, ARCHITECTURE.md and DESIGN.md, and the page and
its entry in `PENDING_VIEWS`. Decided while implementing, and not by the
maintainer, under the delegation for M2, each for the review of the milestone:

- **One body for the lists of the two kinds.** The second pull request left to
  this one where the views that the two lists draw alike go. They go to
  `src/renderer/pages/replica-list.tsx`, with the whole page: the component
  `ReplicaPage`, which says why there is no list or shows it, and `ReplicaList`,
  the body of the list, with the model of the reads, the filter by Cluster, the
  notices, the rows and their cells, the header, the layout of the host and the
  drawer. Each of the two pages gives it one object with what is its own: its
  kind and its words, its columns, its reads, its rows with their cells, and
  its drawer. That object is a constant of the module of the page, since a
  drawer made inside a render is another component at each render, and would
  mount again; the layout, which the set of its stores keys, would not.
  `src/renderer/pages/kind-list.tsx` stays the module of what the lists of the
  kinds of a Cluster share, and the page of the MachinePools keeps a body of its
  own. The unit file of the page of the MachineDeployments stays as it was: it
  proves that its list did not change.
- **The cells that the two kinds share.** The Replicas and the Condition of a
  MachineDeployment move from `src/common/views/machine-deployment-cells.ts` to
  `src/common/views/replica-cells.ts`, with the words of a deleting object by
  its kind and those that the search matches in both lists (P6). The unit file
  of the first loses one line, the words of the deleting object in the case of
  the words of the view, which are now the shared ones, and its other cases stay
  as they were. The search leaves out the number of the revision, which P6 does
  not name, beside what that of the MachineDeployments leaves out.
- **The cells that the lists of other kinds draw alike.** The page of the
  control planes (SPEC-0011) and that of the ClusterClasses (SPEC-0012) landed
  before this one, with two views that the lists of this spec draw too. Both are
  in `src/renderer/pages/kind-list.tsx`, once: `LinesCellView`, a text, or a
  link in its place, with the lines of its tooltip, the Version of the two kinds
  here, the Revision of a MachineSet, the Kind, the Version and Initialized of a
  control plane, and the Clusters, the Infrastructure, the Control plane and the
  Workers of a ClusterClass; and `HeadlineCellView`, the headline of the Status
  with its nested lines. The Condition of a control plane that is deleting takes
  its words from those of the two kinds, by its kind.
- **One function for the Status of a MachineSet.** The cell of the list, that of
  the tree and what the section Status of the details says that the health rests
  on are `replicasStatusCell` of `src/common/views/replica-cells.ts`, so that
  the three are equal by construction ("The lists"; SPEC-0005, P10), as a case
  says of the list and of the tree for every MachineSet of the fixtures. A
  MachineSet that is deleting has no health: its Status is then N/A with the
  words of the tree, "No health: it is deleting. The stage of its deletion is in
  its details.", and its Condition N/A with the first line of the message of its
  `Deleting`, or, with no message, "No health: the MachineSet is deleting". One
  whose health rests on nothing, since a field of it is of the wrong type, reads
  N/A with the notes of the model, as its node does.
- **The door to the MachineSets.** It is a line of the table of the doors,
  `DOOR_KINDS` of `src/common/views/cluster-details.ts`, between the
  MachineDeployments and the MachinePools, the order of the sidebar, so it
  follows the rules of the other two: no number while the view cannot count
  them, and no door at 0 or on a cluster that does not serve the kind
  (SPEC-0010, "Notes and deviations", "One way to the list of a kind").
- **Who sets the replicas of a MachineSet.** The answer "set by its
  MachineDeployment" names what it opens, the controller of the object, as the
  answers of the other kinds do, for the link of the details (P8); the cell of
  the list opens nothing.
- **The MachineDeployment is no input of the row.** The status model reads no
  MachineDeployment for a MachineSet, so a row does not wait for them: while
  they load, or when they were not read, the name is text with why in its
  tooltip, the revision carries no word (P4), and the three columns of state
  show what the model gives. In `src/common/views/context.ts` one function,
  `machineSetRowOf`, gives a MachineSet its Machines and its result, for its own
  row and, as the current one, for that of its MachineDeployment.
- **Stand-alone, with other owners.** P4 says Stand-alone when no
  MachineDeployment controls the MachineSet, and gives its tooltip two reasons,
  its Cluster and no owner yet. A MachineSet that an object of another kind
  controls reads Stand-alone too, and its tooltip names that object, with its
  API group when that is not `cluster.x-k8s.io`, since a kind of another group
  may be called MachineDeployment too; one that nothing controls, and whose
  owners do not include its Cluster, says "No MachineDeployment controls it."
  and no more, since it does have an owner. Its Cluster is the owner that
  `spec.clusterName` names: another Cluster among the owners is not it.
- **The words of the tooltips of P4.** P4 says what each tooltip says and leaves
  its text to this pull request: they are `MACHINE_SET_WORDS` of
  `src/common/views/words.ts`, as "No MachineDeployment controls it: its Cluster
  owns it.", "Its MachineDeployment is at revision <n>." and, with both
  annotations missing, "not written yet, neither here nor on its
  MachineDeployment: the project takes the two for equal." A MachineDeployment
  that the view did not read says why, in the tooltips of both columns, in the
  words that the lists give a Cluster that they did not read (`referenceWords`
  of `src/common/views/machine-cells.ts`).
- **How the revision sorts.** The column sorts by the number negated, so that
  the ascending order of the host puts the highest first, as the default order
  of P6 asks, and one that is missing or is no number last; a click that
  reverses the column puts these first, as every column of the lists does with
  its missing values. The list of P9 and the column read the number alike
  (`src/common/views/revisions.ts`).
- **The words of the notices.** Without the Clusters the notice says "their
  pause is not read, and the Cluster column is text", with nothing on who sets
  the replicas, which a MachineSet says by its owner reference alone (P8).
  Without the MachineDeployments it says "the MachineDeployment column is text,
  and their revision carries no word". Without the Machines and without the
  MachineHealthChecks it has the words of the page of the Clusters, and for a
  template of a provider those of the page of the MachineDeployments
  (`src/common/views/read-state.ts`).
- **The minimal details.** Until the fifth pull request the details of a
  MachineSet are what those of a MachineDeployment are until the fourth: the
  metadata of the host, with the owners as text, and the Status section of the
  row, after the line of the newest Warning and before the section Events, which
  the shell of the two drawers draws for both (SPEC-0017, P1, P4, P6); the page
  publishes no reads, and the details of a MachineSet outside the namespaces of
  the filter read nothing and say that its namespace is not selected. The Status
  section from the row of a page is one component of that shell, `RowStatusView`
  of `src/renderer/details/kind-details-drawer.tsx`, for the two drawers, for
  that of the ClusterClasses (SPEC-0012), which takes the shell too, and for a
  control plane of another provider (SPEC-0011), whose drawer does not: the last
  two had a copy of it each, and of the links of a message that open nothing
  yet, `NO_LINKS` of the same module.
- **The budget of the watches of the page.** The page keeps to the 200 watches
  as every page whose stores `PageReads` reads (SPEC-0004, "Notes and
  deviations"): the MachineSets first, which are its rows, then the Clusters,
  the MachineDeployments, the Machines, the MachineHealthChecks, and last the
  kinds of the templates, which no cell shows. With one kind of template it
  follows them all in 33 namespaces chosen one by one. Past them, over the whole
  cluster, the rows, what they take of the other kinds, the kinds of the
  templates and the details come from the namespaces of the filter alone, though
  the stores hold those of every other. The page of the MachineDeployments, on
  the same body, does the same.
- **The way to the details of a MachineDeployment.** The link of the column
  MachineDeployment opens them through a member of `ViewHost` that `viewDoors`
  makes, `openMachineDeployment`, as every way from a view to another; the
  buttons that say `machine-deployment` in the fifth pull request take it too.
- **A read that failed, then a watch.** The host watches a namespace after a
  list that failed there, so a MachineSet can come with the failure still held.
  The notice of the read then leaves the place of the rows, as in the other
  lists (SPEC-0004, P25), also when the filter by Cluster keeps none of them:
  the words are those of the filter, that the namespace is held back.
- **No word on the links of a list.** P10 gives the buttons of the details the
  word of what they open. The link of the column MachineDeployment carries none,
  as that of the column Cluster, since the walk follows the references of the
  details: the word `machine-deployment` comes with the first button that needs
  it, in the fifth pull request.
- **What proves the group in the Custom Resources tree.** The session of the
  Clusters told that the tree of the host held the group `cluster.x-k8s.io` by
  the entry of the MachineSets, which leave the tree with their page. The entry
  of the MachineHealthChecks tells it now, a kind with no page before SPEC-0013.
  Since the second pull request of SPEC-0013 gives that kind its page, the entry
  of the MachineDrainRules tells it, a kind with no page before the fourth.
- **The order of the registrations.** The page, its entry, `customResources` and
  `PENDING_VIEWS` follow the order of the sidebar, the MachineSets between the
  MachineDeployments and the MachinePools, and the root entry has eight
  children, the page of the ClusterClasses of SPEC-0012 the last of them.
- **The ids that the sessions read.** The test ids that the page gives start
  with `capi-machine-sets`, those of the cells of a row with `capi-machine-set`,
  and those of the drawer with `capi-machine-set-details`; the name of a row
  says its object in `data-capi-machine-set`. The column MachineDeployment has
  the id `machine-deployment` and sorts by `machineDeployment`.
- **The widths of the list of the MachineSets.** Written by the method of the
  list of the MachineDeployments, then measured on 2026-12-26 in Freelens 2.2.0
  on the 41 MachineSets of the fixtures: in both themes at windows 1280 and
  1024 px wide, and in the dark one at 1600 px. The measure changed no width,
  and nothing scrolls sideways in the three windows. In the order of the columns
  they are 88, 57, 87, 122, 74, 71, 71, 92, 103, 74 and 63 px at 1280 px, and
  56, 35, 53, 69, 46, 42, 67, 73, 91, 53 and 63 px at 1024 px. They add up to
  the 902 px and, but for their rounding, to the 646 px of a list with no
  scrollbar; beside one a row has 16 px less, 63.3em and 45em, which the bases,
  63em, and the minimums, 44.25em, hold too. At 1280 px every title is whole but
  Namespace and MachineDeployment, and so are the revisions, as `1 Current`, the
  replicas, the versions, the ages, and the words Idle, Healthy, Unhealthy and
  Unknown. At 1024 px the titles Namespace, Cluster, MachineDeployment,
  Revision, Replicas and Status are cut; the versions, the ages and every
  replicas but `N/A/1` are still whole, and so are Idle, and Healthy and Unknown
  in the Condition, where Unhealthy loses its last letters. Degraded, which
  needs 90.5 px, was in no row in view at that width
  (`src/renderer/pages/machine-sets-page.module.scss`). Amended on 2026-12-28: the
  Activity is wider, so that "Provisioning" is whole at 1280 px, its room from
  the Namespace, from the Name and from the MachineDeployment, and the bases add
  up to 63.25em (SPEC-0004, "Notes and deviations").
- **What the unit cases cannot show.** The 41 MachineSets of the fixtures, in 28
  sets, read `<n> Current`, `<n> Old`, or N/A on the two stand-alone ones. None
  reads `N/A Old` or `N/A Current`, none has a revision that is no number, the
  label of a MachineDeployment that has not adopted it, or a controller of
  another kind, and no stand-alone one has the annotations of the autoscaler.
  Those cases of P4 and of P8 are proved on objects that the tests complete, by
  the lines of the controller that P4 and fact 5 cite, and none is captured. The
  sessions that this pull request changes, the eight children of the root entry
  and the Custom Resources tree, are type-checked and not run before it: CI runs
  them. The walk of SPEC-0007 follows one button more in the details of the
  Clusters of `healthy` and of `deleting`, the door to the MachineSets, in the
  full scope alone, and so does the walk of the demo, in the session of the real
  tier, in those of `freelens-capi-md`, the one of its two Clusters that has
  MachineSets; the seventh pull request reads the time of its places.
- **A new MachineSet that reads Old for a moment.** The view follows the
  MachineDeployments and the MachineSets by two watches, so as a rollout starts
  the new MachineSet may arrive before the revision of its MachineDeployment
  that it equals, and reads Old until the next event. The test stays the one of
  the controller (P4).
- **The helpers of the tests of the two models.** The shape of an interface,
  against which a test reads the objects of the fixtures, is in
  `test/type-shapes.ts` for the models of the two kinds. The tests of the models
  of a Cluster, of a Machine and of a MachinePool keep helpers of their own,
  whose text differs. The test of the page of the MachineSets has helpers of its
  own too, since the one of the page of the MachineDeployments does not change.
- **The documents.** The table "Supported APIs" of the README says "a page with
  their list and details", the details being the minimal drawer until the fifth
  pull request. TESTING.md and TRY-IT.md name the page with the seventh.

The fourth pull request: the details of a MachineDeployment, its shared sections
in the three places (P7), with the replicas (P8), the rollout (P9), the
Machines, their count as words (P10), the template with its two references (P11,
P12) and the remediation; the stores of the details outside the namespaces of
the filter (P13); the panel in the details of the host, with its registration in
`PENDING_VIEWS`; the word `machine-set` taught to the walk (P10); with
README.md, "Permissions", AGENTS.md, ARCHITECTURE.md and DESIGN.md. Decided
while implementing, and not by the maintainer, under the delegation for M2, each
for the review of the milestone:

- **What the details of three kinds share, moved and not copied.** The Cluster
  of the section Place, which the details of a Machine and of a MachinePool each
  had, and the name of the Cluster among the owners in the metadata, which those
  of a MachinePool had, are in the modules `reference-sections` of
  `src/common/views/` and of `src/renderer/details/`. The details of a Machine
  keep a function of their own for the owner, which is there the one of the
  section Place, of any kind.
  The Machines counted by their health, which the details of a MachinePool had,
  are in `src/common/views/machine-counts.ts`, for those of a
  KubeadmControlPlane too (SPEC-0011, P10), and, with the row Topology, in
  `src/renderer/details/replica-sections.tsx`. The details of the two kinds
  change no word and no test id for it.
- **What a name in a message opens.** On the page and in the panel, a MachineSet
  that the view read opens its details, as P11 says; every other name is text,
  the Machines that a deletion names among them, as in the messages of a
  MachinePool (SPEC-0010, P14, "Notes and deviations"). The health of a
  MachineDeployment has the issues of its own conditions alone
  (`src/common/status/machines.ts`), so no issue names a Machine to open.
- **The counts, words in the three places.** "Pull requests", 4 asks them as
  words. So the section Machines and each row of the table of the MachineSets
  say no `data-capi-opens` for them, and the doors come with the sixth pull
  request, with the kinds of the parameter `owner`. A MachineDeployment with no
  Machine reads "0 Machines".
- **The clock of the details and `spec.rollout.after`.** The view evaluates the
  model again at the earliest time that a result names, of the
  MachineDeployment, of its MachineSets and of their Machines. The instant of
  `spec.rollout.after`, while it is ahead, is one of those times, so that
  "passed" shows with no other change of the object. Whether it has passed is
  what `rolloutAfterOf` of `src/common/views/replica-sections.ts` says, for this
  kind and for a KubeadmControlPlane, which has the same field (SPEC-0011, P12).
- **The messages of the activities, for a MachineDeployment and for a
  KubeadmControlPlane alone.** "The details", 2 nests under each activity the
  message of its condition. The Status section is shared with every kind of the
  tree, with a Machine and with a MachinePool, whose specs ask for no such
  message: they keep theirs, with the stage of a deletion. The message of
  Rolling out, Scaling up, Scaling down, Remediating, Paused and Rollout paused
  shows on a MachineDeployment by the function that already gave a
  KubeadmControlPlane its own (SPEC-0011, "The details of a
  KubeadmControlPlane", 2), `activityWords` of
  `src/common/views/node-details.ts`, which takes the words of a pause from each
  kind. Its Deleting keeps the stage that it had, and its Provisioning, which
  comes from one of its Machines, has no message nested.
- **What waits, and what was not read, in the table of the MachineSets.** While
  an input of the model of the current MachineSet is not loaded, the message
  under "Current MachineSet" does not show, as the marks of that row show the
  spinner. The Machines of a row that were not read are N/A, with why and the
  answers of the cluster in the tooltip: the section Machines, under the table,
  says "Not read." with the permission.
- **The KubeadmConfigTemplate, by the rule of the KubeadmConfig.** The function
  that tells that a reference opens the node of its object in the tree of the
  Cluster takes both kinds of `bootstrap.cluster.x-k8s.io` (`opensInTree` of
  `src/common/views/references.ts`), and no store of the page or of the details
  reads either (P12). The exception that SPEC-0008, "Notes and deviations" keeps
  for the review holds for the template too: the kind that a Cluster names as
  its control plane or as its infrastructure cluster is read as such, also when
  it is one of the two, which Cluster API never writes.
- **What a change of the template does, corrected.** "The details", 7 gives two
  outcomes, a rollout for the version, a reference or the failure domain, and a
  change in place for any other row, which fact 5 contradicts for three rows of
  the section. The comparison reads the whole bootstrap, so that another
  `bootstrap.dataSecretName`, which is no reference, rolls the Machines out too
  (core/reconcilers/machinedeployment/mdutil/util.go:375-390). The naming of the
  Machines and the deletion order are written on the MachineSets and on no
  Machine
  (core/reconcilers/machinedeployment/machinedeployment_rollout_planner.go:327-328):
  a Machine that exists keeps its name
  (core/reconcilers/machineset/machineset_controller.go:1268-1269), and the
  order is read at a scale down. So the section says three outcomes. The words
  that the same section asks for a MachineSet, "any other change holds for the
  Machines that it creates after it", are not true of its deletion order either,
  which holds for its next scale down: the fifth pull request writes them so.
- **"until the rollouts resume" stays.** P14 left the words to what the capture
  of `rollout-states` would show, and it confirmed the inference of fact 5
  (above, "Fact 5, confirmed").
- **No MachinePool among the reads.** P13 lists none, so the set of kinds of a
  view of one MachineDeployment leaves them out, as that of a ClusterClass does
  (`ViewKinds` of `src/renderer/reads/cluster-namespace-read.ts`; SPEC-0012,
  P14).
- **The marks of a MachineSet in the tree.** In the tree, the Activity and the
  Condition of a row of the table, and the health of the Machines counted, are
  those that the tree computed for their nodes, so that the details never say
  another thing than the rows beside them. On the page and in the panel the
  model computes them from the reads of the view.
- **The order of the panels.** The panel of the MachineDeployments is
  registered after that of the Machines and before that of the MachinePools, the
  order of the sidebar. Each is of one kind, so no object shows two.
- **A bound of the remediations in percent.** It reads "at most 20% remediations
  at once, of the desired Machines", the two phrases of "The details", 8, one
  after the other, with the percentage as written. The view resolves none, as
  for the surge (P9).
- **The remediation with no MachineSet yet.** "The details", 8 asks for the
  words that none remediates when the MachineDeployment has MachineSets and no
  row reads Current. With no MachineSet at all the section says that only the
  current one remediates, which is the rule of the controller, and with the
  MachineSets not read it says the bound alone.
- **The facts of the node of a MachineDeployment.** The sections of the details
  hold what the tree said of it as facts, so its node has no facts any more, as
  those of a Machine, of a MachinePool and of a KubeadmControlPlane. The node of
  a MachineSet keeps its own until the fifth pull request.
- **What the page of the second pull request kept for this one.** Its minimal
  drawer gives way to the sections of the details, and an address outside the
  namespaces of the filter reads its MachineDeployment through stores of its own
  (P13), where the drawer said that the namespace is not selected. The templates
  of the providers, which the page already read, are what the links of the
  section Template open. A load that failed or was refused says so in the words
  of a view of one object, no longer in those of the minimal drawer.
- **The shell of the minimal details, of the MachineSets alone.** The drawer of
  the MachineDeployments no longer takes `kind-details-drawer.tsx`, which the
  minimal details of the MachineSets keep until the fifth pull request (3). The
  check on the KubeadmConfigTemplates still reads the module for the two pages,
  among what their lists share (`src/renderer/read-only.test.ts`,
  `REPLICA_LIST_READS`). The buttons of a MachineSet open the page of the third
  pull request, which this one follows.
- **Where a drawer of the two lists takes its object from.** The body that the
  two lists share (3) found the object of the address in the reads of the page,
  with its row, for every drawer. The details of a MachineDeployment take the
  reads whole, those of the page or stores of their own (P13), and find it
  themselves. So the object that a page gives to that body says which of the two
  its drawer is: `row`, as that of the MachineSets until the fifth pull request,
  or `reads`, for which the list looks for no object of the address, evaluates
  none, and counts no instant of it in its own clock. What the page of the
  MachineDeployments hands to its details is what it publishes for the panel,
  `MachineDeploymentPageSource` of
  `src/renderer/pages/machine-deployments-page-v1beta2.tsx`, with the kinds that
  the page reads: a view takes it only while the page reads its namespace and
  follows every one of those kinds (SPEC-0004, P19, P34).
- **The revision of a MachineSet, as its list says it.** The cell Revision of
  the table is the one of the list of the MachineSets (3), `revisionCell` of
  `src/common/views/machine-set-cells.ts`, with the MachineDeployment as the
  owner that was read: its number, its word and its tooltip are equal in the two
  places by construction.
- **An error in the section Rollout.** The error boundary of a section starts
  again at a new version of the MachineDeployment. The section Rollout draws its
  MachineSets too, which change, or go, while the MachineDeployment does not:
  its boundary starts again at a change of theirs as well, as that of the
  Members of a KubeadmControlPlane at a change of its Machines (SPEC-0011,
  "Notes and deviations").
- **The events, in the details and not in the panel.** The view keeps its
  sections inside `ObjectEvents` where it shows the metadata of the host, as
  that of a MachinePool does, so the details over the list have the section
  Events, the last, and the line of the newest Warning, the first, and so have
  those of the node in the tree, which draw them for every node; the panel has
  neither (SPEC-0017, P1, P4, P7).
- **The words of the strategy, on the lines that they need.** The host cuts a
  text with a tooltip at the end of its line, and the numbers of the strategy
  stand before the one in force, "no Machine created past <n> during a rollout",
  which a narrow drawer would cut: the value takes more lines, as the class of
  the section Topology of a Cluster does (`.whole` of
  `src/renderer/details/cluster-details.module.scss`).
- **The table of the MachineSets, in a box of its own and in the small font.**
  P9 does not say how the table narrows, and the tables of marks of the details
  have a rule (DESIGN.md, "The status model in lists and details"; SPEC-0011,
  P10; SPEC-0012, P16): none scrolls as the drawer opens, no activity is cut,
  and in a narrower drawer the table alone scrolls sideways. In the font of the
  drawer the seven columns would have cut an activity with its time as the
  details open. So the table is in the small font of the host, 12 px, its marks
  with it, with the padding that the cells of the Members of a control plane
  have. The Activity and the Condition hold the widest of their marks, an
  activity of an unknown state with its time and "Unhealthy", and the revision,
  the name, the version and the counts of the Machines take the lines that they
  need. The widths of its columns add up to its floor, 618 px, under the 661 px
  of its box in the drawer as it opens, and what the box has left goes to the
  name and to the Machines. Under the floor it scrolls inside the box that the
  tables of a ClusterClass have, `TableBox` of
  `src/renderer/details/table-box.tsx`, a stop of Tab. The numbers come from the
  widths measured of the words and of the marks in that font (SPEC-0011, "Notes
  and deviations"). Measured on 2026-12-26 in Freelens 2.2.0 in the drawer as it
  opens, they are 66, 125, 57, 57, 189, 78 and 89 px in the order of the
  columns: on six MachineDeployments of the fixtures in the dark theme at a
  window 1280 px wide, and, for that of `rolling-out`, in the light one, at 1024
  px, in the panel and on the node in the tree. No title and no cell is cut
  there, and nothing scrolls sideways. A row is written where the rows are
  mapped: the table of the host draws nothing of a component around one
  (AGENTS.md, "Rules That Fail Silently").
- **A repeated key in the details of the host.** The details of the host for a
  custom resource key a row for each printer column of the definition by the
  name of the column (freelens:custom-resources/details.tsx:89 at `v2.2.0`), and
  that of a MachineDeployment has two columns `Available`, its condition and its
  count of available replicas (api/core/v1beta2/machinedeployment_types.go:585,
  589). So Freelens dev writes `Encountered two children with the same key`
  three times for each MachineDeployment that they open, whatever the extension
  registers. The sessions left a repeated key out on a list of the host alone.
  Since the session of the events (SPEC-0017), the first that opens this panel,
  they leave it out in the details of the host too, for a key that the
  definition repeats in the version of the object (TESTING.md, "The keys that
  the host repeats"), so
  the session of the seventh pull request has nothing to add for it.
- **What is not measured.** The table of the MachineSets in a drawer that is
  narrowed, where it scrolls in its box under its floor; and the widest of its
  marks, an activity of an unknown state with its time, which none of the
  MachineSets measured has. No fixture set holds a current MachineSet that is
  Scaling up while its MachineDeployment is Rolling out: the unit cases of the
  words "Current MachineSet" complete an object of the fixtures.

The fifth pull request: the details of a MachineSet, the same sections in the
three places (P7), with the MachineDeployment that controls it in its metadata,
in its Place and in its Template (P11), its revision (P4), its replicas (P8),
its Machines, their count as words (P10), its two templates (P12) and its
remediation; its stores outside the namespaces of the filter (P13); the panel in
the details of the host, with its registration in `PENDING_VIEWS`; the word
`machine-deployment` taught to the walk (P10); with README.md, "Permissions",
AGENTS.md, ARCHITECTURE.md, DESIGN.md and SPEC-0017, whose notes name the shell
that these details leave. Decided while implementing, and not by the maintainer,
under the delegation for M2, each for the review of the milestone:

- **What the two kinds share, moved and not copied.** The fourth pull request
  wrote the selector, the counters, the Machines counted, the template, the
  bound of the remediations and the view of one object for a MachineDeployment
  alone. They are now functions and components that take the kind, in
  `src/common/views/replica-details.ts`, in
  `src/renderer/details/replica-details.tsx` and, for the drawer, in
  `replica-details-drawer.tsx` beside it, as `replica-list.tsx` holds what the
  two lists share; the reads that the two pages publish have one base there too.
  The details of a MachineDeployment change no word and no test id for it.
- **The bound, on the current MachineSet alone.** "The details" asks, for a
  label that names a MachineDeployment that was read, whether the MachineSet
  remediates, with the bound of that MachineDeployment. The row "In flight"
  shows that bound on the current MachineSet. An old one has no such row, and
  its section says alone that it remediates none
  (core/reconcilers/machineset/machineset_controller.go:1680-1695): a bound over
  those words, as "No bound", would read as their denial. The section does not
  say what becomes of the Machines of an old one, which its label does not tell:
  a rolling update removes them, a rollout `OnDelete` leaves them to the user
  and to a scale down (fact 5), and no rollout runs while `spec.paused` of the
  MachineDeployment is true
  (core/reconcilers/machinedeployment/machinedeployment_controller.go:331-333).
- **What the label gives, and not the moment.** The section says the rule that
  the label gives to a MachineSet that its controller reconciles. The controller
  remediates nothing on one that is deleting
  (core/reconcilers/machineset/machineset_controller.go:261-276) or paused
  (:211), which "The details" does not name for this section, and the sentence
  stays the same there: the Status section says the deletion and the pause.
- **A bound in percent, and one of 1.** The first reads "of the desired Machines
  of its MachineDeployment", as the controller resolves it on the replicas of
  the MachineDeployment and not on those of the MachineSet
  (core/reconcilers/machineset/machineset_controller.go:1697-1704). The view
  resolves none (P9). A bound of 1 is in the singular, "at most 1 remediation at
  once", on a MachineDeployment too.
- **A label with no value.** "The details" has no such case. The controller
  takes a MachineSet that has the label, also an empty one, for one of a
  MachineDeployment, finds no name to read, returns an error and ends the
  reconcile there (core/reconcilers/machineset/machineset_controller.go:245-251,
  1324-1328). So the section has no row "In flight", and says that the
  controller stops there and remediates none.
- **What a change of the template does, on a stand-alone one.** The sentence
  names the rows that reach the Machines in place, the labels, the annotations,
  Min ready, the readiness gates, the limits of the deletion and the taints
  (core/reconcilers/machineset/machineset_controller.go:652-690), then the
  deletion order, which holds from the next scale down, as the notes of the
  fourth pull request said, and any other row, which holds for the Machines
  created after it.
- **The owner for the template, the label for the remediation.** "Its
  MachineDeployment <name> writes this template." follows the controller
  reference, and the remediation the label, as "The details" says: where the two
  name different MachineDeployments, the two sections do too.
- **A MachineSet that an object of another kind controls.** Its Template has the
  sentence of a stand-alone one, since no MachineDeployment writes it, and its
  Place reads Stand-alone and names that object in the tooltip, as the list does
  (the third pull request, "Stand-alone, with other owners").
- **Why the MachineDeployment is not read, in three places.** In Place it is the
  tooltip of the name, as in the list, with the answer of the cluster and the
  permission under it; in Replicas, the tooltip of "set by its
  MachineDeployment", which the tooltip of the list does not repeat; and in the
  Template a line of its own under the sentence, since the host draws a text
  with a tooltip as a block cut to one line, which cannot stand inside a
  sentence. In the tree, which draws no row MachineDeployment, the last two are
  where it is said.
- **The rows of its own in the tree.** After the rows of the node come Topology,
  Selector and Revision, in this order. The row MachineDeployment is not among
  them, as the Cluster is not: the place of the node has the node over it.
- **The facts of the node of a MachineSet.** The sections of the details hold
  what the tree said of it as facts, so its node has none any more, as that of a
  MachineDeployment. The message of its Scaling up, and of its other activities,
  nests in its Status by the function that the MachineDeployments and the
  KubeadmControlPlanes have, which the notes of the fourth pull request gave to
  those two alone.
- **When an error in a section starts again.** The sections draw the
  MachineDeployment that controls the MachineSet too, which changes, or goes,
  while the MachineSet does not: their boundaries start again at a change of it
  as well, as that of the section Rollout does at a change of its MachineSets.
  The Remediation follows the label, which may name another MachineDeployment,
  so that its boundary starts again also when what the section says changes. The
  boundary of the metadata, as for a MachineDeployment, takes the version of the
  object alone.
- **The shell of the minimal details, with no page of this spec.** The drawer of
  the MachineSets no longer takes `KindDetailsDrawer` of
  `src/renderer/details/kind-details-drawer.tsx`, and an address outside the
  namespaces of the filter reads its MachineSet through stores of its own (P13).
  The module stays, for a kind whose whole details are not there yet: the page
  of the IP addresses takes it for an IPAddressClaim (SPEC-0015, "Pull
  requests", 2, 3). The form `row` of what a page gives to the body of
  `replica-list.tsx` (the fourth pull request, "Where a drawer of the two lists
  takes its object from") has no user any more, and is gone: both pages give
  their reads whole.
- **Where the check of P12 looks, for the two kinds.** The modules that both
  kinds go through, the three shared ones of these details, `machine-counts.ts`
  and the part of `cluster-namespace-read.ts` that reads the templates of a
  provider for either among them, are one list, which the check takes for each
  of the two pages. The shell of the minimal details has left it.
- **What the sessions read of the node of a MachineSet.** Nothing that moves:
  the facts that they read are of a KamajiControlPlane and of a DevMachine, so
  only the walk changes, which learns `machine-deployment` and waits for the
  details that it opens.
- **The order of the panels.** The panel of the MachineSets is registered after
  that of the MachineDeployments and before that of the MachinePools, the order
  of the sidebar.
- **What is not checked.** Whether the details of the host for a MachineSet
  repeat a key of a printer column, as those of a MachineDeployment do (above,
  "A repeated key in the details of the host"), is for the session that opens
  the panel, in the seventh pull request.

The sixth pull request: the MachineDeployment and the MachineSet in the
parameter `owner` of the page of the Machines, with their chip, their empty
state and the states of P10 and P15; the counts of the Machines in the details
of both kinds as buttons, on the pages and in the panels (P9, P10); and the
MachineSet that owns a Machine as a link to its details (P11); with README.md,
"Permissions", ARCHITECTURE.md, DESIGN.md, TESTING.md and TRY-IT.md. Decided
while implementing, and not by the maintainer, under the delegation for M2, each
for the review of the milestone:

- **The Machines of a MachineDeployment, through the MachineSets read.** No
  Machine names its MachineDeployment in its owner references (fact 3), so the
  page looks for the MachineSets that the MachineDeployment controls, and then
  for the Machines that those control, as the counts of the details do. P10 says
  only that the page reads the MachineSets already. While they load, the list
  shows the spinner of the host and no count, never "No Machines" before the
  answer.
- **MachineSets that could not be read.** The page then does not know which
  Machines are those of the MachineDeployment, and says so in the place of its
  rows: "The MachineSets of the namespace <namespace>, which tell the Machines
  of the MachineDeployment <name>, could not be read, and are held back until a
  load of them ends well.", and its header says that the Machines are not
  counted, never 0. Where the page still holds MachineSets of that namespace, as
  after a refresh that failed, the rows that they give stay, as every list keeps
  its rows (SPEC-0004, P25, P26), while the count in the details says "Not
  read.". The notice over the list says then that the MachineSets could not be
  read again, and when, and its line names the section Place alone: that line is
  of the kind, the same under every filter, and gains no sentence for this one.
  A filter by a MachineSet needs none of this: its Machines name it.
- **A MachineDeployment that is not there.** The page says it before it has read
  the MachineSets, or without them, and counts 0 Machines: it read the
  MachineDeployments of the namespace, and holds no such object.
- **MachineSets that the cluster does not serve.** There are none, as the status
  model takes them, so the page says "No Machines of MachineDeployment <name> in
  <namespace>".
- **A name in a message of a Machine.** P11 gives the link to "a name in a
  message on any of these pages", so the MachineSet that owns the Machine opens
  its details from there too, when the view read it. Any other name stays text,
  but for the control plane that owns the Machine (SPEC-0011, P11); a
  MachinePool is among those that stay text, since SPEC-0010, P14 speaks of its
  own page alone.
- **The order of the kinds that the page takes.** The words of a value whose
  kind the page does not take list the MachineDeployment, the MachineSet, the
  MachinePool and the KubeadmControlPlane, those of the group `cluster.x-k8s.io`
  first.
- **The owner of a stand-alone Machine.** It is its Cluster, which keeps its
  node in the tree: P11 names the two kinds of this spec alone, and the row
  Cluster of the same section opens the details of the Cluster.
- **Where the cases of the filter by owner are.** "Tests" gives them to
  `src/common/views/machine-cells.test.ts`, which has none. Those of the rule,
  whose Machines an owner has, by their owner references and never by a label,
  the form of the value and the words, are in
  `src/common/views/owner-address.test.ts`, beside the module that holds it.
  Those of an owner that is not there or not read, of a namespace that is not
  selected and of both filters together are in
  `src/renderer/pages/machines-page-v1beta2.test.tsx`.
- **What is not checked.** No session of this pull request opens the page of the
  Machines from a count of the two kinds, nor under the chip of an owner of
  them: the sessions and the entries of the pass for both come with the seventh
  pull request. The walk of the pass follows the owner of a worker Machine,
  which now opens the page of the MachineSets in the place of the tree, and
  knows the word `machine-set` already.

The seventh pull request brings the sessions in Freelens, the cases of the
restricted identity, the session on the real project, the entries of the pass,
TESTING.md with its section of "Safety", TRY-IT.md and the roadmap row Done.
Decided while implementing, and not by the maintainer, under the delegation for
M2, each for the review of the milestone:

- **One place for the rows.** The rows of every MachineDeployment and of every
  MachineSet of the fixtures were written by hand in the unit cases of the cells
  of each kind. They are now in
  `integration/__tests__/machine-deployment-expectations.ts`, which those cases
  and the session both read, as those of the MachinePools are.
- **One session and one module of readers for the two kinds**,
  `machine-deployments.tests.ts` and `machine-deployments-page.ts`, each reader
  taking the list that it reads, since the two pages share one body.
- **A step of its own.** "Pull requests", 7 puts the session and the entries of
  the walk in the step of the integration tests, under `timeout 1500`. The walk
  left that step with SPEC-0012, and the sessions of a view have steps of their
  own since SPEC-0008, so this one has its own, in the full scope alone, right
  after that of the Machines and on its apply, under `timeout 600` (TESTING.md,
  "What the steps take"). The job of the full scope has 217 minutes, its twelve
  steps with 185 of limits.
- **The session of the ClusterClasses has 600 seconds**, no longer the 900 of
  SPEC-0012. It is the last on that apply, and its limit has to end inside the
  25 minutes of the marks. The apply and the sessions of the Machines and of the
  MachinePools took 447 seconds at most in CI, and this session and that of the
  control planes, which came between, should take 90 and 120, and took 66 to 118
  and 34 to 63 in the full runs of 2026-12-28: 900 seconds after them would end
  57 after the window, and 600 end 243 before its end. The step took 91 seconds
  at most in its first three runs in CI, and 31 in the full run of 2026-12-27.
- **The end of a place of the walk is at least 1.3 times what the entries up to
  it take**, and no longer one and a half times. On the cluster of the
  definitions the 33 entries of this pull request come beside those of SPEC-0011
  and of SPEC-0016, 218 in all, and one and a half times what they take at the
  slowest rate asks 1307 seconds for the places. The window of the marks leaves
  them 1166, after the 319 of the slowest apply in CI and the 15 before the
  first entry. So they keep the 1160 seconds that SPEC-0011 gave them, the last
  place still ends inside the window, and the unit case asks 1.3 times
  (SPEC-0007, "Notes and deviations"). The step, which keeps its `timeout 1500`,
  took 413 seconds in the full run of 2026-12-27, with 162 entries, and the 56
  after them should add 225 at most. By the same rule the window has room for
  about 27 seconds more of entries, so those of SPEC-0013, SPEC-0014 and
  SPEC-0015 should need another apply, or a walk in two steps. The fifth pull
  request of SPEC-0013 did both in one session, two laps with an apply between
  them, and the end of a place is one and a half times again (SPEC-0013, "Notes
  and deviations"). The places of the
  walk on the demo cluster share 1280 seconds, no longer 1080, by the rule of
  one and a half times.
- **The restricted cases, 34 to 38.** They hold the points of "In Freelens, on
  the definitions and the fixtures" with an access each: the MachineDeployments
  refused on their own page and on that of the MachineSets are one case, and so
  are the read of the providers refused and the lists read once and not
  followed. Among those of SPEC-0011, written at the same time, 34 to 36 run
  after case 33 and before cases 39 to 42, and 37 runs after case 43, which
  counts on the frame that case 18 loaded, and before case 11, since it loads
  the frame again. The step keeps its 1380 seconds: it took 467 with 34 cases in
  the full run of 2026-12-27, and these add about 75, with 25 for the filters
  and the panels under a refusal, cases 39 to 43 about 60 and cases 44 to 46
  less, estimates all, so that the limit is twice the sum.
- **The label and the deletion, on objects of the session.** The label that the
  scripts set, and the MachineDeployment that they delete, are in the namespace
  of its own that the session makes for P13, so that it writes on no fixture.
- **The tables of kubectl.** The definition of the MachineDeployments names two
  columns `Available`, the condition and the count
  (cluster-api-v1.15.1:api/core/v1beta2/machinedeployment_types.go:601, 605), so
  the session on the real project tells them by their place in the table that
  `kubectl get machinedeployments -o wide` prints.
- **The order and the limit of the real tier.** The session with the rollout
  runs after those that only read, and before the session of the MachinePools
  and that of the Machines, which write too. The limit of the step is 55 minutes
  in the place of 40: its 506 seconds of 2026-12-26, with the 20 minutes of the
  scale of SPEC-0010 and the 20 of the rollout at their worst, 48.4 minutes in
  all, passed it. The 6 minutes left are for the sessions of the control planes
  and of the providers, which that run did not have. "With the real project"
  asks for the measure of the rollout before the pull request: the two limits of
  ten minutes of its waits were estimates until its first run in CI, on
  2026-12-28, where the whole case took 84 seconds.
- **Freelens 2.2.** The session on the real project runs on the release of the
  workflow, 2.2.0, and not on `v2.1.0`, as the entry of the move below says.
- **A key repeated by the host for a MachineSet.** The definition of the
  MachineSets names no printer column twice
  (cluster-api-v1.15.1:api/core/v1beta2/machineset_types.go:453-461), so its
  details in the host should repeat no key, where those of a MachineDeployment
  do. The case of the panel logs the errors of the app with those details open,
  and fails on a key that the definition does not repeat; its first run says
  whether this holds.
- **The KubeadmConfigTemplates by windows of time.** "In Freelens, on the
  definitions and the fixtures" judges a request for them by the address of the
  frame when it was sent, and counts it on every page but the tree. The recorder
  that the sessions share keeps the time of a request and not that address, so
  the session counts those sent in windows of time that cover every page but the
  tree: the two pages, that of the Machines under the chip of an owner, that of
  the Clusters and the details of the host. A window closes right before the
  frame goes to the tree, and the next one opens once the frame has the address
  of the page that it goes back to, or, when a page is opened by its address,
  once the page of the Clusters shows and no tree is left. What differs from the
  text is the requests sent in that short passage, which count nowhere.
- **Why Machines are not up to date, in Freelens.** The entry "What the unit
  cases cannot show" of the page of the MachineDeployments left to this one how
  a session shows the message under "Current MachineSet" (P2). No set of the
  fixtures holds it, and the session does not write one: the unit cases alone
  prove it, on objects that they complete. The session reads the rest of P2 in
  the tooltip of the cell Up to date and in the Status of the details: the whole
  message under Rolling out for `rolling-out`, and, for the first two
  MachineDeployments of `rollout-states`, the note under `OnDelete` and the
  lines after the first under Rollout paused.
- **The restricted session on the filters and the panels.** The filter by the
  Cluster is in case 35 for the MachineDeployments and in case 36 for the
  MachineSets, the panels of both in case 38, and the filter by owner in case 17
  of the Machines, which already refuses the MachineSets and the
  MachineDeployments while it grants the Machines.
  `TEST_PLANT_MACHINE_DEPLOYMENTS_WALK` is their planted run, as
  `TEST_PLANT_MACHINES_WALK` is that of SPEC-0008.
- **The versions of the expectations.** The rows and the details that the session
  expects are written by hand, but for the versions of Kubernetes, which come
  from the files of the sets, so that a capture at another one changes none.
- **The details once the MachineDeployment is deleted.** The garbage collector
  takes its MachineSets and their Machines away after it, so the session
  compares what its own spec and status say, the place, the counters, the
  strategy and the version, and not the rows of its MachineSets or the count of
  its Machines.
- **The activity with the MachineSets and the Machines refused.** One load reads
  each of these kinds in the namespaces of the filter, and holds all of them
  back when one is refused (SPEC-0004, P25), so in case 35 the MachineDeployment
  of `paused` reads Unknown too, beside its Paused.
- **What the case of the rollout fails on.** Each read of the page has to agree
  with one of the two reads of kubectl around it. The case fails when none does
  for 60 seconds, and when none that agreed met Rolling out with both
  MachineSets, so that a page that stopped following is not taken for one whose
  states passed. The Machines of each MachineSet are compared once while the
  rollout runs and once at its end, since the page of the Machines takes the
  place of the details, which open again after it. The wait at the end asks that
  the MachineSets of before are gone, so that a check that fails right after the
  restart does not pass on the state before the controller began.
- **What is not measured.** The times of the session, of its restricted cases,
  of the entries of the walk and of the rollout are estimates: each is measured
  in its first run in CI, and TESTING.md then takes the measure. The sessions of
  a walk of the pass keep their 25 minutes (`SESSION_LIMITS` of
  `e2e/scripts/pre-review.mts`). By the measures of 2026-12-27 they take 915
  seconds, 413 for the walk, 467 for the restricted session and 35 for the
  session of the two extensions, and one and a half times that is within the
  limit. With the estimates of this pull request and of those of SPEC-0011 and
  of SPEC-0016, 225 seconds for the entries of the walk and 160 to 220 for cases
  34 to 46, they take 1300 to 1360, and the limit is about 1.1 times that: it
  stays as it is, and whoever reads the first full run decides on it with the
  measure. The planted runs of the two sessions and of the restricted cases need
  the app too, and are seen failing in their first runs.
- **What the first run in Freelens corrected**, on 2026-12-27, with Freelens
  2.2.0 on a cluster made for it. Two things, both of the sessions, and no view.
  The words expected under "Current MachineSet" of `scaling-up-held` left out the
  marks of the list of the message, which the details draw as the project writes
  them (SPEC-0003, P27), and so did those of the model that the unit case
  compares them with. And case 38 looked for the notice of a list read once over
  the table of the page of the Clusters, not over that of its own page.
- **What was run and what was not.** On that cluster the 13 cases of the session
  passed, in 81 seconds, and so did the 47 cases of the restricted identity, in
  691, one of each after that correction, and the entries of the four places of
  the walk on the cluster of the definitions, in 84. The session on the real
  project with its rollout, the entries of the walk on the demo cluster and the
  planted runs of the sessions were not run. What the full runs in CI measured
  then is in TESTING.md, "What the steps take".

For the review of M2, three points that this spec does not settle:

- The pause of a MachineDeployment or of a MachineSet, and of the rollouts of a
  MachineDeployment, is in no row of the roadmap: the row of SPEC-0019 names the
  pause of a Cluster alone, and that of SPEC-0020 the restart of a rollout
  (ROADMAP.md, M3). Which spec takes those actions is for that review.
- A rollout or a scale up that the preflight checks hold on the current
  MachineSet reads, on the row of its MachineDeployment, as one that moves,
  Progressing until its threshold: the checks are in the `ScalingUp` of the
  MachineSet alone, with its reason `ScalingUp` (fact 7), and the model reads no
  message (SPEC-0003, D4). This spec shows the message, in the tooltip of the
  cell Up to date under Rolling out (P2) and in the Rollout section (P9), and
  adds no mark. A mark at a glance would be the model's, a note or a state of
  the activity of the MachineDeployment while its current MachineSet has
  Scaling up, as the model already reads the Rolling out of a Cluster through
  its parts (`src/common/status/activity.ts:769-791`): whether SPEC-0003 gains
  it is for that review.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it does not. The message stays in the tooltip and in the Rollout
  section, since the model reads no message (SPEC-0003, D4).
- With these two pages the root entry has five children, and SPEC-0010 a sixth,
  and the specs that follow add more; the kit asks that, past a handful of
  resources, the root hold a few groups of the domain (kit, `docs/design.md`,
  "Navigation"). SPEC-0008, P10 stands until that review, or until the spec
  that passes the handful proposes the groups.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: the root holds groups since that day (SPEC-0008, P10).

Amended on 2026-12-23 (SPEC-0002, "Notes and deviations", which keeps the
decision of the maintainer apart from what was decided while implementing it): the
walk, the restricted session and the sessions of the real tier run at night on
`main` and when they are started by hand, no longer on a pull request. So a
pull request of this spec that reads the time of a place of the walk or of a
step of those sessions reads it in a run of the full scope of
`integration-tests.yaml` started by hand on its branch, and the session on the
real project in a run of `test-environment.yaml` started the same way. A new
session in Freelens goes to the short scope only if that scope stays within
about ten minutes with it, and inside the window of its one apply; else it goes
to the full scope (TESTING.md, "What a pull request runs"). The other sentences
of this spec stay as approved.

Decided while implementing the move to Freelens 2.2 on 2026-12-25, under the
delegation for M2, for the views that this spec still has to build: at `v2.2.0`
a reload of a watch that fails keeps what the store holds, and the store tries
it again until one succeeds (freelens:kube-object.store.ts:749-756, 813-847;
SPEC-0004, "Notes and deviations"). So a list keeps its rows, under the words of
a refresh that failed, where "Stale" has a list that the reload emptied, and the
details read through stores of their own (P13) are expected to say it in their
Status, as those of a Machine do (SPEC-0008, "Notes and deviations"). The error
boundary of a section is the one of the host, with the version of the object of
the details as its key, a string (SPEC-0001, "Notes and deviations"), and the
session with the real project runs on 2.2.0, the one release of its workflow
(SPEC-0002, "Notes and deviations"). The other sentences of this spec stay as
approved.

Amended on 2026-12-26, decided while implementing, under the delegation for M2,
for the review of the milestone: fact 11 left the two reasons that `v1.15` adds
to `RollingOut` to the maintenance of the status model, which read them as
Unknown. SPEC-0003 now holds them ("Notes and deviations" there), and fact 11
says so. No rule of this spec changes.

Amended by SPEC-0017, in its first pull request, as its "Changes to the approved
specs" says: the details of a MachineDeployment that its page opens end with the
section Events, after the sections of the kind, and start with a line that names
the newest Warning, when the events of the MachineDeployment hold one. Both stay
for one that is not there any more, the line above the one that says so and the
section still live, since the events outlive their object (SPEC-0017, P1, P4,
P6). The shell of the kinds whose whole details are not there yet
(`src/renderer/details/kind-details-drawer.tsx`) draws them, so the details of a
MachineSet had them from it, from the third pull request of this spec until the
fifth; the pull request that gives a kind a view of its own keeps `ObjectEvents`
of `src/renderer/details/events-section.tsx` around its sections, as the fourth
does for a MachineDeployment and the fifth for a MachineSet, and leaves it out
of the panel in the details of the host (SPEC-0017, P7).

Amended by SPEC-0012, as its "Changes to the approved specs" says, for P10: the
grammar of `data-capi-opens` has two words more, whose rows, in the form of the
table of P10, are in SPEC-0012, "Keyboard and focus", and which the walk judges:

- `cluster-class`, with `<namespace>/<name>`, on a reference to a ClusterClass
  from a page of a kind: the page `cluster-classes`, its parameter `details` at
  the value, no parameter of another page set, the title "ClusterClass: <name>";
- `class`, with the `<namespace>/<name>` of the class, on the count of its
  Clusters, in the list of the classes and in their details: the page of the
  Clusters, its parameter `class` at the value, no details over its list.

Amended by SPEC-0014, in its second pull request, for what proves a group in the
Custom Resources tree (above): the ClusterResourceSets leave that tree with
their page, and the group `addons.cluster.x-k8s.io` has a proof of its own, the
entry of the ClusterResourceSetBindings, a kind with no page (SPEC-0014, P2).

Amended by SPEC-0013, in its third pull request, as its "Changes to the approved
specs" says, for P10: the grammar of `data-capi-opens` has three words more,
whose buttons are in SPEC-0013, P12, and which the walk judges:

- `machine-health-check`, with `<namespace>/<name>`, on a reference to a
  MachineHealthCheck from a page of a kind: the page `machine-health-checks`,
  its parameter `details` at the value, no `cluster`, the title
  "MachineHealthCheck: <name>";
- `machine-health-checks`, with the `<namespace>/<name>` of the Cluster, on the
  door "n MachineHealthChecks" of the details of a Cluster: the page
  `machine-health-checks`, its parameter `cluster` at the value, no details over
  its list;
- `health-check`, with the `<namespace>/<name>` of the check, on the number of
  its targets and on "and <n> more" in its details: the page `machines`, its
  parameter `health-check` at the value, no `cluster`, no `owner` and no details
  over its list.

The word `owner` asks for no `health-check` in the same way. The view of one
object that the details of a MachineDeployment and of a MachineSet share, and
their drawer, serve the MachineHealthChecks too, for which a page names no
template (SPEC-0013, "Notes and deviations").

Amended by SPEC-0016, P14, with its third pull request, as its "Changes to the
approved specs" says, for P10: the grammar of `data-capi-opens` has two words
more, which the walk judges:

- `provider`, with the manifest label of a provider, on the link "Open the
  provider" beside the cause Controller not available: the page `providers`, its
  parameter `details` at the value, no other parameter, the label alone for the
  title;
- `page`, with the id of a page, on a kind of the details of a provider: that
  page, with no parameter. `page` with no value stays the page of the Clusters.

P10 lets no button of the tree say the word of another page. "Open the provider"
in the details of a node is the exception, since a provider is no node of a
tree.

Amended by SPEC-0015, in its third pull request, as its "Changes to the approved
specs" says, for P10: the grammar of `data-capi-opens` has two words more, whose
rows, in the form of the table of P10, are these, and which the walk judges:

- `ip-addresses`, with the `<namespace>/<name>` of a Cluster, on the door
  "IPAddressClaims" of the details of a Cluster: the page `ip-addresses`, its
  parameter `cluster` at the value, no details over its list;
- `ip-address`, with the value of the parameter `details` of that page, on a
  reference to an IPAddressClaim or to an IPAddress from a page of a kind or
  from a panel: the page `ip-addresses`, `details` at the value, no parameter
  `cluster` set, the title "IPAddressClaim: <name>" for a value of two parts and
  "IPAddress: <name>" for one of three, the first of which is `address`. It is
  the one word of a page that stands for two kinds, since the addresses have no
  page.

The row "List" of P5 ends with that door, after those of the kinds of this spec
and of the MachinePools. It has no count and is never left out, since the view
of a Cluster reads no claim (SPEC-0015, P13), and it keeps the section Workers
of a Cluster with no worker.

Amended by SPEC-0013, in its fourth pull request, as its "Changes to the approved
specs" says, for P10: the grammar of `data-capi-opens` has three words more,
whose buttons are in SPEC-0013, P12, and which the walk judges:

- `machine-drain-rule`, with `<namespace>/<name>`, on a reference to a
  MachineDrainRule from a page of a kind or from a panel: the page
  `machine-drain-rules`, its parameter `details` at the value, no `cluster`, the
  title "MachineDrainRule: <name>";
- `machine-drain-rules`, with the `<namespace>/<name>` of the Cluster, on the
  door "MachineDrainRules" of the details of a Cluster: the page
  `machine-drain-rules`, its parameter `cluster` at the value, no details over
  its list;
- `drain-rule`, with the `<namespace>/<name>` of the rule, on the number of its
  Machines in the list of the rules and in its details: the page `machines`, its
  parameter `drain-rule` at the value, no `cluster`, no `owner`, no
  `health-check` and no details over its list.

The words `owner` and `health-check` ask for no `drain-rule` in the same way. The
row "List" of P5 has the door "MachineDrainRules" between those of the
MachineHealthChecks and of the claims, with no count and never left out
(SPEC-0013, P12). With this page no kind of `cluster.x-k8s.io` is left without
one, so the session of the Clusters expects no entry of that group in the Custom
Resources tree, and the groups of the control planes, of the add-ons and of IPAM
prove that the tree is drawn.

Amended by SPEC-0015, in its fourth pull request, as its "Changes to the approved
specs" says, for P10: the grammar of `data-capi-opens` has one word more, which
the walk judges:

- `runtime-extension`, with the name of an ExtensionConfig, on "Upgrade plan
  from" of the details of a ClusterClass: the page `runtime-extensions`, its
  parameter `details` at the name, no other parameter, the title
  "ExtensionConfig: <name>". Its value has no namespace, since the kind has none,
  and what it opens may say that no ExtensionConfig has that name, since the link
  shows with no read (SPEC-0015, P13).

In the tree the button of this word opens another page too, as "Open the
provider" does, since an ExtensionConfig is no node of a tree.

Amended by SPEC-0014, in its third pull request, as its "Changes to the approved
specs" says, for P10: the grammar of `data-capi-opens` has one word more, whose
row, in the form of the table of P10, is this, and which the walk judges:

- `cluster-resource-sets`, with the `<namespace>/<name>` of a Cluster, on the
  door "n ClusterResourceSets" of the section Add-ons of the details of a
  Cluster: the page `cluster-resource-sets`, its parameter `cluster` at the
  value, no details over its list.

The door is not one of the row "List" of P5: at zero it is a text, and not left
out (SPEC-0014, P3). In the details of a ClusterResourceSet the name of a
Cluster says `cluster`, and "tree" says `node`, two words of P10.

Amended by SPEC-0014, in its fourth pull request, as its "Changes to the
approved specs" says, for P11, P12 and these notes: the words "until SPEC-0014"
go, since that spec gives the KubeadmConfigTemplate no page. The rules do not
change, and the node to which its button leads says what its kubeadm
configuration sets, and never its content (SPEC-0014, P10).

Amended by SPEC-0018, in its second pull request, for "Goal", P7 and P8: that the
views only read stays true of what this spec specifies. The row Desired of the
section Replicas, in the page, in the panel and in the tree, ends with the button
Scale (SPEC-0018, P2, P4). It is on for a MachineDeployment whose number no
topology sets and for a MachineSet that no MachineDeployment controls; it is off,
with its reason, for a MachineSet that one controls, and for either kind in the
other cases of SPEC-0018, as a deletion; it is not there for a
MachineDeployment whose number the topology of its Cluster sets. The words of the
row do not change. The scale subresource of the two kinds is still never
requested.

Amended by SPEC-0020, in its first pull request, for "Goal", "Scope" and P9: that
the views only read stays true of what this spec specifies. The row Rollout after
of a MachineDeployment is no longer hidden when unset: it reads "not set". Once
the date has passed it counts the Machines created since, and it ends with the
button Restart rollout where the topology of the Cluster does not set the date
(SPEC-0020, P1, P4, P7). The strategy is still shown as written: a percentage is
resolved in the confirmation of a restart alone.

Amended by SPEC-0018, with the scaling of the workers of a topology, for P7 and
P8: the button Scale is there also for a MachineDeployment whose number the
topology of its Cluster sets, and writes the number of its entry in the topology.
While the entry and the object hold two numbers, the row Desired goes on with
", which asks for 5", outside the button that opens the Cluster, and its tooltip
has one line more (SPEC-0018, P9). The words of the lists and of their searches do
not change, and the scale subresource is still never requested.

Amended by SPEC-0019, in its second pull request, for "Goal", "Scope" with its
"Excluded", P9 and the points for the review of M2: that the views only read stays
true of what this spec specifies. The row Rollouts of a MachineDeployment is
always there: it reads "not paused", or "paused by spec.paused" with the words of
P9, and ends with the button "Pause rollouts" or "Resume rollouts". While the
rollouts are paused and none of its MachineSets is the current one, it adds "No
unhealthy Machine is replaced until the resume." (SPEC-0019, F12, P7). The search
finds the same objects as before. The row of SPEC-0019 in the roadmap names the
pause of the rollouts now; the annotation that pauses one MachineDeployment or one MachineSet
whole is offered by no view. "The rollouts stop, and the object still scales." is
not said, in the row and beside the activity Rollout paused, while the
MachineDeployment is paused as a whole too: it does not scale then (SPEC-0019, F1).

Amended by SPEC-0020, in its second pull request, for P9: the row Rollout after of a
MachineDeployment ends with the button Restart rollout also where the topology of the
Cluster sets the date. The restart is then written in the entry of the topology, and
not on the MachineDeployment (SPEC-0020, P1, P2). The words of the row do not change.

Corrected on 2026-12-31, and not by the maintainer, for fact 9, "Scope" and P9:
under `OnDelete`, with Machines of more than one template, a number can wait until
the rollouts are resumed, and the row Rollouts says so in the place of "The
rollouts stop, and the object still scales." (SPEC-0018, F13; SPEC-0019, F12). The
words beside the activity Rollout paused stay, since the model reads it under
`RollingUpdate` alone (SPEC-0003, P4).

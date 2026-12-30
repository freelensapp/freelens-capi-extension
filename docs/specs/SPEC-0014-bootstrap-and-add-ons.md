# SPEC-0014: Bootstrap and add-ons

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.1`, commit `b56eefae9e83`
- **Freelens:** 2.2.0, tag `v2.2.0`, commit `29ebe74637d1`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  Verified, and [SPEC-0008](SPEC-0008-machines.md) to
  [SPEC-0012](SPEC-0012-cluster-classes.md), whose rules for a view of M2 this
  spec applies by pointer and never repeats; its code comes after the move of
  the test environment and of the extension to the latest `v1.15.x` of Cluster
  API, at which this spec is read again against that release
  ([ROADMAP.md](../development/ROADMAP.md), "Changes of scope", 2026-12-25)
- **Approval:** Approved on 2026-12-25 by the maintainer directly, and not
  under the delegation for M2, together with SPEC-0013 and SPEC-0015 to
  SPEC-0017, after two independent reviews applied in full and a last review of
  the five side by side; the spec as drafted at that date, P1 to P12 included,
  with the questions that it asked answered as it proposed ("Notes and
  deviations")

## Goal

An operator sees every ClusterResourceSet of the namespaces they chose, live:
which Clusters it reaches, what it applied to each one and when, and what
failed. Of a KubeadmConfig and of a KubeadmConfigTemplate they see, where the
tree of a Cluster already shows them, the state of the bootstrap data and the
shape of the kubeadm configuration, and nothing that can hold a secret. The
view only reads.

## User stories and acceptance criteria

| #   | As an operator I want to                                                  | Accepted when                                                                                                                                                                                   |
| --- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | notice the add-ons that did not reach a Cluster                           | the list shows each ClusterResourceSet with its health, and how many of the Clusters it reaches have every resource                                                                             |
| U2  | know what one set applied to one Cluster, and when                        | the details list each Cluster with each resource, its state and the time of its last try (P5)                                                                                                   |
| U3  | know why a set failed, beyond "check the controller logs"                 | the details name the last failure among the five that the project tells apart (P6), and what the binding tells of each resource not applied (P5)                                                |
| U4  | know why a Cluster got no add-on                                          | the details of the Cluster say that no set selects it, or open those that do (P3); a selected Cluster with nothing recorded says why, and a set names the Clusters that it does not select (P5) |
| U5  | see the add-ons of one Cluster                                            | the page takes the parameter `cluster`, and the details of a Cluster open it (P3)                                                                                                               |
| U6  | know whether the bootstrap data of a Machine exist, and why not           | the node of its KubeadmConfig says whether the data Secret was made, its name, and what it waits for or what failed (P11)                                                                       |
| U7  | know what a kubeadm configuration is made of without reading its content  | the node shows the summary of P10: counts, booleans and words of a closed set, nothing else                                                                                                     |
| U8  | never find a token, a password or the content of a file in this extension | the checks of "Safety" pass, each seen failing once                                                                                                                                             |
| U9  | know whether a change of a ConfigMap reaches the Clusters already served  | the row Strategy says what the strategy does with a change (P7)                                                                                                                                 |

## Scope

Included:

- The page of the ClusterResourceSets with its sidebar entry, its list and its
  details, the model of the kind in `customResources`, the filter by Cluster,
  and the door from the details of a Cluster (P1 to P8).
- The ClusterResourceSetBindings, as what the details of a set and the tree
  show of them: the kind has no status (SPEC-0003, P16), no page and no entry
  (P2).
- The KubeadmConfigs and the KubeadmConfigTemplates: no page and no entry; their
  view is their node in the tree of a Cluster, to which this spec adds two
  sections (P9 to P11), and what a message may quote of their files (P12).
- The changes of SPEC-0003 that P6 and P12 need, and the documents that the
  view changes, in the pull request that changes them: DESIGN.md
  ("Navigation", "Words", "What the details never show"), AGENTS.md ("CRD
  KubeObject Pattern"), ARCHITECTURE.md ("What it reads"), TESTING.md,
  TRY-IT.md, the README ("Supported APIs", what it reads and what it never
  shows), and the catalog of the pass of SPEC-0007.

Excluded, and where it goes:

- A list of the KubeadmConfigs or of their templates on any page: decided by
  the maintainer on 2026-12-08 for the first, SPEC-0009, P12 for the second;
  and a view of a template that only a ClusterClass names, as the maintainer
  decided on 2026-12-25 (P9).
- The kubeadm configuration of a KubeadmControlPlane and of its template:
  SPEC-0011, P4 stays, "not shown".
- The ConfigMaps and the Secrets that a set names, beyond their kind and their
  name: never read, never linked (P8). The bootstrap data Secret: never read.
- The objects that a set created in the workload cluster: nothing there is
  read (SPEC-0001, A2), and they carry no mark of the set (SPEC-0001, R3.17).
- The expiry of the certificates of a control plane Machine, which the
  annotation of its KubeadmConfig also holds: SPEC-0008, P5.
- The bootstrap config of another provider: SPEC-0008, P8 and SPEC-0010, P11.
- The events of these kinds: SPEC-0017. Every action: M3, and none is planned
  for these kinds.
- The AddonProvider of the operator: SPEC-0016. The add-ons that another
  project applies: out of scope, their kinds are not of Cluster API.

## The project, as read

A path with no prefix is in `kubernetes-sigs/cluster-api` at `v1.14.4`. `crs:`
is `core/reconcilers/clusterresourceset/clusterresourceset_controller.go`,
`scope:` is `clusterresourceset_scope.go` beside it, `hook:` is
`core/webhooks/admission/clusterresourceset.go`, `kc:` is
`bootstrap/kubeadm/reconcilers/kubeadmconfig/kubeadmconfig_controller.go`,
`kct:` is `api/bootstrap/kubeadm/v1beta2/kubeadmconfig_types.go`.

| #   | Fact                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                                                                                                                                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A set reaches the Clusters of its own namespace that its `spec.clusterSelector` selects and that are not deleting; an empty selector selects none. The webhook refuses an empty selector, and any change of the selector or of the strategy                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `crs:261-288`; `hook:86-106`                                                                                                                                                                                        |
| 2   | A paused set returns before it lists its Clusters: it writes `Paused` and nothing else                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `crs:146-148`                                                                                                                                                                                                       |
| 3   | For each Cluster in turn, every resource is read first. A Secret of another type than `addons.cluster.x-k8s.io/resource-set` sets `ResourcesApplied` `False` `WrongSecretType`, another failed read `False` `InternalError`, and either ends the call before the binding. A resource not found sets the second too, but is skipped: a call that meets no other failure ends `True` `Applied` (SPEC-0001, R2.84)                                                                                                                                                                                                                                                                                        | `crs:304-345`, `447-452`, `478-480`; `api/addons/v1beta2/clusterresourceset_types.go:48`                                                                                                                            |
| 4   | The binding of a Cluster has the name and the namespace of the Cluster and names it in `spec.clusterName`. The entry of the set is added before the workload cluster is reached; one not reached sets `False` `InternalError` and leaves the entry as it was, empty when new                                                                                                                                                                                                                                                                                                                                                                                                                           | `core/reconcilers/clusterresourceset/clusterresourceset_helpers.go:110-144`; `crs:348-384`                                                                                                                          |
| 5   | What a call did is written to the binding in one patch at its end. A resource that it tried to apply holds `applied` with the result, the time of the try and a hash, also when it failed. A failed apply sets `False` `NotApplied`, and may have applied a part of the objects                                                                                                                                                                                                                                                                                                                                                                                                                        | `crs:353-362`, `413-441`; `scope:178-187`                                                                                                                                                                           |
| 6   | Some failures write no condition. A content that cannot be read as objects gets `applied` false, a time and no hash; it is read before the strategy is asked, so it also resets what `ApplyOnce` had applied, which is applied again once the content reads. A failed owner reference on a resource, or a binding that cannot be read or made, leaves no entry either                                                                                                                                                                                                                                                                                                                                  | `crs:336-351`, `394-409`; `scope:46-63`                                                                                                                                                                             |
| 7   | `ResourcesApplied` `True` `Applied` is written with no message at the end of each Cluster where nothing failed: the last Cluster decides. With no Cluster selected the condition is neither written nor cleared                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `crs:188-216`, `447-452`                                                                                                                                                                                            |
| 8   | Every `InternalError` has the one message "Please check controller logs for errors". The deprecated `ResourcesApplied` of `status.deprecated.v1beta1.conditions`, written at the same lines, tells five causes apart by its reason; its message is the text of the error, and its time moves when either changes                                                                                                                                                                                                                                                                                                                                                                                       | `crs:172-179`, `309-324`, `375-382`, `426-432`; `util/conditions/deprecated/v1beta1/setter.go:39-61`                                                                                                                |
| 9   | `spec.strategy` is `ApplyOnce`, the default of the webhook, or `Reconcile`. `ApplyOnce` applies a resource while the binding of that Cluster does not hold it as applied, and counts as applied an object that is already there; `Reconcile` also applies it when its hash differs                                                                                                                                                                                                                                                                                                                                                                                                                     | `hook:51-56`; `scope:112-116`, `157-173`                                                                                                                                                                            |
| 10  | Nothing removes from a binding the entry of a set that no longer selects the Cluster, nor a resource that the set no longer names. The deletion of a set visits the Clusters selected then and stops at the first with no binding: elsewhere its entry stays while another set keeps the binding, and a new set of that name takes it as its own. The binding goes with its Cluster                                                                                                                                                                                                                                                                                                                    | `crs:183-186`, `220-258`; `api/addons/v1beta2/clusterresourcesetbinding_types.go:91-100`; `core/reconcilers/clusterresourcesetbinding/clusterresourcesetbinding_controller.go:90-109`                               |
| 11  | A resource of a binding holds `kind`, `name`, `hash`, `lastAppliedTime` and `applied`, and nothing of the content; `kind` is `Secret` or `ConfigMap`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `api/addons/v1beta2/clusterresourcesetbinding_types.go:26-44`; `clusterresourceset_types.go:85-97`                                                                                                                  |
| 12  | The spec of a KubeadmConfig has fourteen members; `spec.template.spec` of a KubeadmConfigTemplate is the same struct                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `kct:42-130`; `api/bootstrap/kubeadm/v1beta2/kubeadmconfigtemplate_types.go:29-42`                                                                                                                                  |
| 13  | Its leaves that are no free text: the closed words or patterns `format`, `encoding`, `contentFormat`, `tableType` and `partitionType`; the numbers `verbosity` and `percentage`; the booleans `append`, `inactive`, `lockPassword`, `layout`, `overwrite`, `ntp.enabled` and `strict`; and numbers and booleans inside the three kubeadm sections. The other strings are free text; `files[].contentFrom.secret` and `users[].passwdFrom.secret` name a Secret and its key                                                                                                                                                                                                                             | `kct:28-37`, `120-125`, `149-162`, `319-452`, `455-539`, `569-694`                                                                                                                                                  |
| 14  | The status of a KubeadmConfig holds its conditions, `initialization.dataSecretCreated`, which its controller writes only as true, and `dataSecretName` (SPEC-0001, R2.82, R2.83)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `kct:171-208`; `kc:302`, `1450-1451`                                                                                                                                                                                |
| 15  | `DataSecretAvailable` is `False` `NotAvailable` both while it waits and when its data cannot be built; the deprecated condition of that type tells them apart by its reason. A failure of the certificates goes to `CertificatesAvailable`, `Unknown` `InternalError`, while `DataSecretAvailable` still says that it waits, or is absent                                                                                                                                                                                                                                                                                                                                                              | `kc:289-298`, `466-478`, `551-560`, `574-596`, `660-679`, `867-886`                                                                                                                                                 |
| 16  | For a file, the message of `DataSecretAvailable` is "Failed to prepare spec.files: <error>". The error holds the path of the file, or the namespace, the name and the key of its Secret, or, for `contentFormat` `Template`, the error of the template engine, which can quote a word of the content. `Ready` repeats it, the Machine mirrors that `Ready` in `BootstrapConfigReady`, and what sums up the Machine repeats it in turn; a summary makes each line of a message of several lines a bullet of its own, all at one indentation. The deprecated condition of that type holds the error alone, with the reason `DataSecretGenerationFailed`, and so does the deprecated `Ready` that sums it | `kc:230-249`, `577-582`, `733-738`, `922-927`, `1018-1069`; `template.go:72-79` beside it; `core/reconcilers/machine/machine_controller_status.go:88-115`; `util/conditions/merge_strategies.go:374-379`, `559-596` |
| 17  | The owner of a KubeadmConfig is a Machine or a MachinePool. The pool mirrors it in its deprecated `BootstrapReady` alone, from its deprecated `Ready`, with the reason and the message                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `configowner.go:139-152` beside `kc:`; `core/reconcilers/machinepool/machinepool_controller_phases.go:214-218`; `util/conditions/deprecated/v1beta1/getter.go:225-247`                                              |

At `v1.15.1`: a file of a KubeadmConfig gains `defer`, a boolean
(`cluster-api-v1.15.1:api/bootstrap/kubeadm/v1beta2/kubeadmconfig_types.go:370-373`),
which P10 does not show; the controller of the sets and the types of the
add-ons do what they did, and the binding controller no longer takes a missing
`spec.clusterName` from an owner reference. No rule below changes.

## Design

### Which kind gets what

**P1.** Proposed: the ClusterResourceSets have a page, `cluster-resource-sets`,
a child of the root entry "Cluster API", titled "Cluster Resource Sets", text
only, with the order 110, after the two pages of SPEC-0013, at 90 and 100
(SPEC-0008, P10). The id of the list is `clusterApiClusterResourceSetsTable`,
the parameter `details` holds `<namespace>/<name>` (SPEC-0004, P5, P6), and the
page tells apart the four cases of SPEC-0004, P20 from the API of the
ClusterResourceSets at `v1beta2`. The words of `src/renderer/pages/kind-list.tsx`,
which name the group `cluster.x-k8s.io` alone today, take the group of the kind
with the first page of another group to merge, this one or one of SPEC-0015.
`customResources` gains the model of ClusterResourceSet alone.

**P2.** Proposed: a ClusterResourceSetBinding has no page, no entry and no
details on this page. What it records is shown where it is read: Cluster by
Cluster in the details of a set (P5), and as its node in the tree (SPEC-0005,
P7, P17), which does not change. It has no status and there is one for each
Cluster (fact 4): a list of it would repeat the list of the Clusters with no
column of state (as SPEC-0011, P13 for a kind with nothing to notice).

**P9.** Decided by the maintainer on 2026-12-25: a KubeadmConfig and a
KubeadmConfigTemplate have no page and no sidebar entry, and no page lists
either. Their view is their node in the tree of a Cluster, and the doors that
the approved specs give them stay: the button of the Bootstrap section of a
Machine and of a MachinePool (SPEC-0008, "Notes and deviations"; SPEC-0010, P11)
and the link of the Template section of a MachineDeployment and of a MachineSet
(SPEC-0009, P11, P12). Only the tree lists the KubeadmConfigs (the maintainer,
2026-12-08), SPEC-0009, P12 lists no template, and a page over the namespaces of
the filter would ask for the join tokens and the files of all of them
(SPEC-0001, R3.36). It leaves two gaps, the first of them named in that
decision:

- A KubeadmConfigTemplate that only a ClusterClass names is a node of no tree
  (SPEC-0005, P8), so it has no view. The class names it as text (SPEC-0012,
  P8), whose tooltip becomes "It has no view of its own: the tree of a Cluster
  shows the templates that the parts of that Cluster name."
- The page of the Machines shows a KubeadmConfig in trouble through
  `BootstrapConfigReady`. The page of the MachinePools does it through the
  deprecated `BootstrapReady` alone (fact 17; SPEC-0010, P15): once the project
  removes it (SPEC-0001, R1), only the node says why (P11).

### What the views read

| Kind                                                                       | Version               | Where                                                                                                                                                | For                                                                           |
| -------------------------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ClusterResourceSet                                                         | `v1beta2`             | The namespaces of the filter (SPEC-0004, P19); the namespace of a set opened outside (P4)                                                            | The rows and the details                                                      |
| ClusterResourceSetBinding                                                  | `v1beta2`             | The same                                                                                                                                             | `bindings` of the status model (SPEC-0003, P12), and P5                       |
| Cluster                                                                    | `v1beta2`             | The same                                                                                                                                             | The Clusters that a set reaches (P5), `bindings` and the tone (SPEC-0003, D2) |
| The Deployments of the providers, the operator                             | `apps/v1`; `v1alpha2` | As SPEC-0006, P20                                                                                                                                    | `controllers` of the status model                                             |
| ClusterResourceSet, ClusterResourceSetBinding, by the details of a Cluster | `v1beta2`             | The page of the Clusters: the namespaces of the filter. The panel, and the details outside the filter: the namespace of the Cluster (SPEC-0004, P31) | The section Add-ons (P3)                                                      |
| KubeadmConfig, KubeadmConfigTemplate                                       | `v1beta2`             | The namespace of one Cluster, by the tree alone, as today (SPEC-0005, "What the tree reads")                                                         | The node and its details (P10, P11)                                           |

A page reads every kind through the stores of the host, watched (SPEC-0004,
P19). On the page of the Clusters the two kinds are dependent stores for one
row of the details, as the tenants of SPEC-0028, P16: no cell of the list waits
for them, and a refusal of them holds back no row. The overview, which shares
the kinds of that page (SPEC-0006, P3), does not take them. No list that this
spec adds returns content (fact 11), and nothing here reads a Secret, a
ConfigMap, the workload cluster or `v1beta1`.

### The list of the ClusterResourceSets

The list layout of the host with the props of the list of the Machines
(SPEC-0008, "The list"), the columns of the domain first and the three of
state after them (SPEC-0004, P7). No cell is empty (DESIGN.md, "Words"), and
N/A comes last in the ascending order of a column.

| Column    | Shows                                                                                                                                                                                                                     | Sorts by                                                                     | When missing                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Name      | The name, a button that opens the details (SPEC-0004, P13)                                                                                                                                                                | The name                                                                     | Never missing                                                                                                                              |
| Namespace | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                                                          | The namespace and the name, as one value, as the Cluster column of SPEC-0008 | Never missing                                                                                                                              |
| Clusters  | `<complete> of <reached>`: of the Clusters that the set reaches now (P5), those with every resource applied. In the tooltip, the first three of the others by name, then how many more, and how many it no longer reaches | The number not complete, the highest first                                   | "0", with "It reaches no Cluster"; the spinner of the host while the Clusters or the bindings load; N/A when either was not read, with why |
| Resources | The number of `spec.resources`; in the tooltip the first three as `<Kind> <name>`, then how many more                                                                                                                     | The number                                                                   | "0", with "It names no resource"                                                                                                           |
| Strategy  | `spec.strategy`, when it is one of the two words of fact 9                                                                                                                                                                | The word                                                                     | N/A, with "not set", or "another value" for a word outside the set, which is not echoed                                                    |
| Activity  | As SPEC-0008, "The list": the activities of the model                                                                                                                                                                     | SPEC-0004, P28                                                               | Idle                                                                                                                                       |
| Condition | As SPEC-0008, "The list": the health, stale, Controller not available                                                                                                                                                     | SPEC-0004, P28                                                               | N/A for a deleting set, as SPEC-0010, P17                                                                                                  |
| Status    | The first that holds: "It reaches no Cluster", both kinds read (P5); the last failure of P6; the words of the first issue (`overview-reasons.ts`, "A resource missing"); the headline of `ResourcesApplied`               | Its text                                                                     | N/A, with the note of the model in the tooltip, "This ClusterResourceSet applied to no Cluster."                                           |
| Age       | The age component of the host                                                                                                                                                                                             | The creation time                                                            | Never missing                                                                                                                              |

The default sort is the Namespace column. The search matches the name, the
namespace, the names of the Clusters of P5, the names of the resources, the
strategy and the words of the three columns of state, which makes it the filter
by state (SPEC-0008, P3).

**P3.** Proposed: the page takes the parameter `cluster`, with the chip, the
history and the words for a value of another form and for a namespace not read
of SPEC-0009, P5 and P15. A set has no field that names a Cluster: it is of a
Cluster by P5, so that the rows under the chip are the sets of the node Add-ons
of the tree of that Cluster (SPEC-0005, P7). The cases that this adds, the last
three with the permission that the read takes:

| What the page read                       | The rows under the chip, and the words                                                                                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The three kinds                          | The sets of the Cluster by P5, or, when no Cluster has that name, those that a binding of that name still names; with none, "No ClusterResourceSets of <name> in <namespace>" |
| The Clusters or the bindings are loading | The spinner of the layout                                                                                                                                                     |
| The Clusters were refused or failed      | The sets that the binding names, under "The Clusters could not be read: a ClusterResourceSet that selects <name> and recorded nothing for it is not shown."                   |
| The bindings were refused or failed      | The sets whose selector selects it, under "The ClusterResourceSetBindings could not be read: a ClusterResourceSet that no longer selects <name> is not shown."                |
| Both were refused or failed              | None, with "Neither the Clusters nor the ClusterResourceSetBindings could be read: the page cannot tell the ClusterResourceSets of <name>."                                   |

The details of a Cluster, on its page and in its panel, gain the section
Add-ons, before Conditions, with one row, ClusterResourceSets: the door "1
ClusterResourceSet" or "<n> ClusterResourceSets", a button that opens the page
with the parameter and says `cluster-resource-sets:<namespace>/<name>` in
`data-capi-opens`, one more row of the table of SPEC-0009, P10. While a kind is
pending or was not read it is the name of the kind with no number (SPEC-0009,
P5). At 0 it is text, "None: no ClusterResourceSet of its namespace selects
it", or "None" for a Cluster that is deleting, where SPEC-0009, P5 leaves a door
out: here the zero is the answer (U4). The tree has no such row: its node
Add-ons holds the sets.

**P4.** Proposed: the details of a set opened outside the namespaces of the
filter, and its panel in the details of the host, read the sets, the bindings
and the Clusters of that one namespace through stores of their own, as
SPEC-0009, P13.

### The details of a ClusterResourceSet

The drawer of the host over the list, titled "ClusterResourceSet: <name>", the
panel in the details of the host without the metadata, and, for the sections 2
to 6, the details of its node in the tree: one module for the three (SPEC-0009,
P7). A section with nothing to show is left out, but Clusters.

1. **The metadata of the host**, as SPEC-0008, "The details", 1.
2. **Status**, as the details of a node show it (SPEC-0005, P17), with the
   issues counted, "3 resources missing or not applied in 2 Clusters", in the
   place of a line for each, and the row Last failure of P6.
3. **Selection**: Selector, in the form of SPEC-0013, P7, "Selector not valid"
   for one that Kubernetes refuses (SPEC-0013, P11), or "None: it selects no
   Cluster" (fact 1), the words of the tree; Strategy, the word with the
   sentence of P7.
4. **Clusters**: the table of P5.
5. **Resources**: each resource of `spec.resources` in its order, `<Kind>
   <name>`, text (P8), with "applied to 2 of 3 Clusters", of those that the set
   reaches now.
6. **Conditions**, as SPEC-0008, "The details", the last section.

In the tree, by SPEC-0012, P7: the table has the row of the Cluster of the tree
alone, its name a link that selects the root, with no link "tree" and no line of
the Clusters not selected; Resources gives no count; the line of the section
says "counted in this tree alone: the page Cluster Resource Sets shows every
Cluster"; and no button says a word of `data-capi-opens`. The sections take the
place of the facts Selector and "Applied to this Cluster" (SPEC-0005, P17).

**P5.** Proposed: one function, `reachOf` of
`src/common/views/add-on-reach.ts`, says two things of a set and a Cluster of
its namespace, or the name of one that a binding gives: whether the set reaches
it now, its selector selecting it (`selectorSelects` of
`src/common/views/label-selector.ts`) and the Cluster not deleting (fact 1); and
the entry that the binding of the Cluster holds for the set, if any. A set is of
a Cluster when either is so, the rule by which the tree places a set under
Add-ons (SPEC-0005, P7): the tree moves to this function, and the list, the chip
and the details call it.

The Clusters section is a table with one row for each such Cluster: those
reached now and not complete first, then those not reached now, then those
reached now with every resource applied, each group by name; more than five of
the last group are folded under a button, "<n> Clusters with every resource
applied". After the table, "Not selected in this namespace:", the first three
names, then how many more. With no row, "It reaches no Cluster" is in the place
of the table.

| Column   | Shows                                                                                                                                                                                                                                                                                                 |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cluster  | The name, a link to the details of the Cluster on the page of the Clusters (SPEC-0004, P6), and "tree", a link to the node of the set in the tree of that Cluster; text with why when the Cluster was not read or is gone (SPEC-0004, P18)                                                            |
| Reached  | "Selected"; "Being deleted" for a Cluster that is deleting, to which nothing more is applied; "No longer selected", with "Its binding keeps what was applied. Nothing removes it from the Cluster." (fact 10); "Not known" when the Clusters were not read, "Not found" when no Cluster has that name |
| Applied  | `<applied> of <resources>`; "Nothing recorded" for a Cluster reached now with no entry, with why                                                                                                                                                                                                      |
| Last try | The latest `lastAppliedTime` of the entry, as an age with the instant in the tooltip (DESIGN.md, "Time and duration"); N/A with no time                                                                                                                                                               |

Under each row, one line per resource, `<Kind> <name>`, with its state, which
is the model's (P6), and its time:

| The entry in the binding                    | Words                           | Tooltip                                                                                                                   |
| ------------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `applied` true                              | "applied <age>"                 | The instant                                                                                                               |
| `applied` false, with a hash                | "not applied, last tried <age>" | "The apply failed. A part of its objects may be in the Cluster." (fact 5)                                                 |
| `applied` false, with no hash               | "not applied, last tried <age>" | "Its content could not be read as Kubernetes objects. The project says so in the controller logs alone." (fact 6)         |
| None for this resource                      | "in no binding of this Cluster" | "The project skips a resource that it does not find, and applies nothing to a Cluster that it cannot reach." (facts 3, 4) |
| For a resource that the set no longer names | "no longer named by the set"    | "Nothing removes it from the Cluster." (fact 10)                                                                          |

A Cluster reached now with no entry says why, by the first that holds: the set
is being deleted; it is paused (fact 2); its last failure is
`ClusterMatchFailed`, `RetrievingResourceFailed` or `WrongSecretType`, in the
words of P6; else "The project has recorded nothing for this Cluster yet. If it
stays so, the controller logs say why." The other two failures come after the
entry (fact 4), so they are of another Cluster.

With the bindings not read, the table has the Clusters reached now, each "not
read"; with the Clusters not read, those that the bindings name, and no line of
the Clusters not selected; each with the permission that the read takes.

**P6.** Proposed, as a change of SPEC-0003, P12 and "What it takes and
returns":

1. The result of a ClusterResourceSet gives, for each binding, the state of
   each resource in the five cases of P5, with its time. It reads whether an
   entry has a hash, never the hash.
2. The view says of each binding whether the set reaches its Cluster now (P5).
   A resource missing or not applied in a Cluster that it does not reach now is
   no issue, since nothing will apply it (facts 1, 10) and the set would read
   Degraded for good; nor is a resource that the set no longer names. A binding
   of which the view does not say it counts, as today.
3. A note `deprecated-reason` gives the reason and the time, never the message,
   of a deprecated condition that is `False`: of a ClusterResourceSet whose
   `ResourcesApplied` is `False`, that of the same type; of a KubeadmConfig
   whose `Ready` is not `True`, `CertificatesAvailable`, else
   `DataSecretAvailable` (fact 15). A reason outside the table gives no note.

The note changes no health and no tone. The message is left out because it is
the text of an error, which can repeat a value of what was applied. The views
word the reason:

| Kind               | Reason                                                  | Words                                                              |
| ------------------ | ------------------------------------------------------- | ------------------------------------------------------------------ |
| ClusterResourceSet | `ClusterMatchFailed`                                    | "The Clusters that it selects could not be listed"                 |
| ClusterResourceSet | `RetrievingResourceFailed`                              | "A resource could not be read"                                     |
| ClusterResourceSet | `WrongSecretType`                                       | "A Secret is not of the type addons.cluster.x-k8s.io/resource-set" |
| ClusterResourceSet | `RemoteClusterClientFailed`                             | "A workload cluster could not be reached"                          |
| ClusterResourceSet | `ApplyFailed`                                           | "A resource could not be applied to a workload cluster"            |
| KubeadmConfig      | `WaitingForClusterInfrastructure`                       | "Waiting for the infrastructure of the Cluster"                    |
| KubeadmConfig      | `WaitingForControlPlaneAvailable`                       | "Waiting for the control plane to be initialized"                  |
| KubeadmConfig      | `DataSecretGenerationFailed`                            | "The data could not be built from this configuration"              |
| KubeadmConfig      | `CertificatesGenerationFailed`, `CertificatesCorrupted` | "The certificates of the Cluster could not be read or made"        |

For a set the row is Last failure, with the words, "reported <age>" and "The
controller logs hold the error.". It says last, and not the cause, since a
failure of fact 6, or a set that reaches no Cluster any more (fact 7), leaves
an older one in place. The field is deprecated (SPEC-0001, R1): once it goes,
there is no note and no row.

**P7.** Proposed: the row Strategy says, after the word, what it means for a
Cluster already served: for `ApplyOnce`, "a resource already applied is not
applied again when it changes", with the tooltip "An object that was already in
the Cluster counts as applied."; for `Reconcile`, "a resource is applied again
when its content changes" (fact 9). The tooltip of both adds "The strategy and
the selector of a ClusterResourceSet cannot be changed: another strategy takes
another set." (fact 1).

**P8.** Proposed: a resource is its kind and its name, as text, everywhere: no
link, no read, no count of its keys, and never the `hash` of its entry. A
ConfigMap is treated as a Secret is: both hold the manifests that the set
applies, which can hold credentials.

### The bootstrap kinds, in the tree

Today (SPEC-0005, P17, P20) the details of the node of a KubeadmConfig show the
metadata, with its owner as a link to its node and the annotations in a row of
their own, Place, Status and the conditions; those of a KubeadmConfigTemplate
the metadata, Place, "Its kind has no status." and Named by. Missing: whether
the data Secret was made, its name and why not, and anything at all of the
spec.

**P11.** Proposed: the details of the node of a KubeadmConfig gain the section
Bootstrap data, after Status. Data Secret created is
`status.initialization.dataSecretCreated` in the three words of SPEC-0004, P27:
Yes once true, No while it is unset on an object that has a status, Unknown
otherwise (fact 14); unless it is Yes, the words of P6 are nested under it.
Data Secret is `status.dataSecretName`, text, with the tooltip "The extension
never reads it.", left out when unset.

**P10.** Decided by the maintainer on 2026-12-25: the details of the node of a
KubeadmConfig and of a KubeadmConfigTemplate gain the section Kubeadm
configuration, the summary of `spec` of the first and of `spec.template.spec` of
the second. One function, `kubeadmConfigSummaryOf` of
`src/common/views/kubeadm-config-summary.ts`, reads the spec, and no other
module of a view does, as `variableNamesOf` reads the variables of a class
(DESIGN.md, "What the details never show"). It returns numbers, booleans and
words of a closed set, and no string that it read. A row is hidden when its
member is unset or empty, but Format.

| Member                                                           | Row              | Shows                                                                                                 |
| ---------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------- |
| `format`                                                         | Format           | "cloud-config" or "ignition"; "another value" for any other word; "cloud-config (default)" when unset |
| `verbosity`                                                      | Verbosity        | The number                                                                                            |
| `clusterConfiguration`, `initConfiguration`, `joinConfiguration` | Kubeadm sections | Those that are set, "cluster", "init" and "join"; nothing inside them                                 |
| `files`                                                          | Files            | The number, and how many take their content from a Secret, "3, 1 from a Secret"                       |
| `users`                                                          | Users            | The number, and how many take their password from a Secret                                            |
| `bootCommands`, `preKubeadmCommands`, `postKubeadmCommands`      | Commands         | The three numbers, "boot 0, before kubeadm 2, after kubeadm 1"                                        |
| `mounts`                                                         | Mounts           | The number                                                                                            |
| `diskSetup`                                                      | Disk setup       | The numbers of its partitions and of its filesystems                                                  |
| `ntp`                                                            | NTP              | Enabled or Disabled when `enabled` is set, and the number of its servers                              |
| `ignition`                                                       | Ignition         | "Additional configuration set", and Strict, Yes or No, when set                                       |

Under the table, one row that always shows: "Content: not shown", with the
tooltip "This extension never shows the content of a kubeadm configuration: it
can hold files, passwords and tokens. The object is in the Custom Resources of
Freelens, for who may read it." (as SPEC-0011, P4). Never shown: any string of
the spec but the two words of `format`, the names and the keys of the Secrets
included; any field inside the three kubeadm sections; and, left out by choice,
the closed words, the numbers and the booleans of fact 13 that the table does
not name, which say little without the text beside them. The models keep typing
no field of these specs (`context-models.ts`, `NoFields`): the function reads
an unknown value.

**P12.** Decided by the maintainer on 2026-12-25, one rule for four specs, this
one and SPEC-0015 to SPEC-0017: a message that can repeat a text that a user
wrote is shown, cut as the table says in one place of the code, the function
`shownMessage` of `src/common/status/shown-message.ts`. The model calls it where
it reads a condition (`src/common/status/conditions.ts:223`), before the parser,
and `src/common/views/events.ts` where it reads the message of an Event
(SPEC-0017, P3). So it holds in every view of the extension, the overview
included:

| The message                                                                                                                                                                                                                                                                                                                   | What shows                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Of any object, a line that holds "Failed to prepare spec.files:": the KubeadmConfig, the Machine or the MachinePool that mirrors it (SPEC-0010, P15), what sums up that Machine                                                                                                                                               | The line up to the colon, then "(the rest is not shown: it can quote a file)". The lines that follow go too while they are more indented, or, when those words open the line or its bullet, while they are no less indented: they are the same message (fact 16)                         |
| Of a deprecated condition with the reason `DataSecretGenerationFailed`                                                                                                                                                                                                                                                        | "(not shown: it can quote a file)" in the place of the whole                                                                                                                                                                                                                             |
| Of an ExtensionConfig (SPEC-0015, P14) or of a kind of the operator (SPEC-0016, P7)                                                                                                                                                                                                                                           | Each address as its scheme, its host and its port, or as its scheme alone when it does not parse or when an `@` follows its host, by the amendment under this table; the rest as written                                                                                                 |
| Of an Event with the reason `FailedInitialization` or `FailedScaleUp`, whoever writes it (SPEC-0017, P4)                                                                                                                                                                                                                      | "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it." in the place of the whole                                                                                                                                                    |
| Of any object, a condition that repeats the refusal of a kubeadm configuration, as the `TopologyReconciled` of a Cluster does: the value that follows the path of an entry of `files`, of `users` or of `bootstrapTokens`, or of a field of `joinConfiguration.discovery`, and a bootstrap token that the project cannot read | The path and why it was refused, as written, with "(not shown: it can hold a file, a password or a token)" in the place of the value. Where the end of the value is not found, "(the rest is not shown: it can hold a file, a password or a token)" in the place of the rest of its line |
| Of any object, a condition, a deprecated one included, that holds "failed to call extension handler", the words that the project puts before the error of a call to a runtime extension: the `VariablesReady` of a ClusterClass, the `TopologyReconciled` of a Cluster, the `Updating` of a Machine                           | Each address of the message as in the third row; the rest as written                                                                                                                                                                                                                     |

**Amended**, as the maintainer decided on 2026-12-26, with the second pull
request of SPEC-0016: the paragraph below, and, in the third row, the scheme
alone when an `@` follows the host. As decided on 2026-12-25, that row took each
address from its scheme to the next space or quote ("Notes and deviations", with
what the change costs and what can still show).

An address goes from its scheme to the quote that closes the one before it,
spaces included, and to the end of the line where none does; with no quote
before it, to the next space or quote. A quote that is escaped, or that an `@`
follows before the next space or quote, does not close it. An `@` after the
first `/`, `?` or `#`, but for that of a digest, as `@sha256:`, leaves the scheme
alone, since a user or a password with one of those signs not escaped would show
as the host. After "invalid port", "invalid URL escape" and "invalid character"
the text in quotes reads "(not shown)": there the library repeats a piece of the
address that it refused.

The function comes with the first pull request, of the four specs, that needs a
row, and the others add theirs. Every row is built: that of an Event with the
first pull request of SPEC-0017; of the third row, the kinds of the operator
with the second of SPEC-0016 and the ExtensionConfig with the fourth of
SPEC-0015; the first two with the fourth of this spec; and the fifth and the
sixth, which came after them, each with a pull request of its own, decided on
2026-12-28 under the delegation for M2 ("Notes and deviations", "A refusal that a
topology repeats" and "The address of an extension in other conditions").
It departs from SPEC-0003, P27, which shows a message as the project wrote it.

### The states that are not the happy one

As DESIGN.md, "The states that are not the happy one", and SPEC-0008, the
section of the same name, with these words of this view:

| State                                  | The page of the ClusterResourceSets                                                                                                                               |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                                | The spinner of the layout; a cell that waits for the bindings or the Clusters shows the spinner of the host, never "0"                                            |
| Empty                                  | "No ClusterResourceSets in the selected namespaces"; under the chip, P3                                                                                           |
| Refused, the sets                      | The refusal of the layout with the permission, `get`, `list` and `watch` on `clusterresourcesets` of `addons.cluster.x-k8s.io`                                    |
| Refused, the bindings or the Clusters  | The rows stay; Clusters is N/A with the permission that it takes; the health carries the note of the model (SPEC-0003, P12); under the chip P3, in the details P5 |
| Failed                                 | The message of the answer, as SPEC-0004, S2                                                                                                                       |
| Definition missing, or `v1beta1` alone | The cases of SPEC-0004, P20                                                                                                                                       |
| Bootstrap kinds refused in the tree    | As today (SPEC-0005, P12): the node says why; the sections of P10 and P11 are not shown for an object that was not read                                           |

### Words

DESIGN.md, "Words" gains: "Cluster Resource Sets" (the entry), the columns
Clusters, Resources and Strategy, "None: no ClusterResourceSet of its namespace
selects it", the words of the tables of P3, P5 and P6, the sentences of P7, the
rows of P10 and P11, "Content: not shown", and the words of P12.

### Safety

- **What it reads:** the table of "What the views read". **What it writes:**
  nothing.
- **What it never reads:** a Secret, a ConfigMap, the workload cluster,
  `v1beta1`, and a list of KubeadmConfigs or of KubeadmConfigTemplates from any
  page but the tree.
- **What it never shows:** what P10 leaves out, the `hash` of a binding, the
  message of the deprecated conditions of P6, what P12 drops, and the annotation
  of `kubectl apply` on the bootstrap kinds (DESIGN.md, "What the details never
  show", which gains the function of P10 and the text of P12).
- **How the tests prove it**, each check seen failing once on a line planted
  for it (kit, `docs/testing.md`, "Checks worth trusting"):
  1. The check of the reads (SPEC-0008, "Safety"; SPEC-0010, "Safety") gains
     the modules of this page and the reads of P3: none names a KubeadmConfig
     or a KubeadmConfigTemplate kind for a list, nor a Secret or a ConfigMap.
  2. The check of R3.36 (SPEC-0004, "Safety"; `src/renderer/read-only.test.ts`),
     which today fails on any module that names `files`, `users`,
     `initConfiguration` or `joinConfiguration`, lets
     `kubeadm-config-summary.ts` alone name them, and gains
     `clusterConfiguration`, `bootCommands`, `preKubeadmCommands`,
     `postKubeadmCommands` and `ignition`; `kubeadmConfigSpec` stays denied
     everywhere. In the code of that one module a denylist, as that of
     `variable-names.ts`, fails on `content`, `path`, `owner`, `permissions`,
     `passwd`, `name`, `key`, `secret`, `sudo`, `shell`, `sshAuthorizedKeys`,
     `device`, `token` and `discovery`: of `contentFrom` and `passwdFrom` it
     reads the presence.
  3. The canary: the fixture set `bootstrap-content` writes a marked string,
     different in each, in the free text of fact 13, that is the strings of
     `files`, `users`, the three commands, `mounts`, `diskSetup`,
     `ntp.servers`, `additionalConfig` and the three kubeadm sections, and in
     the messages that P12 cuts. The JSON of the result of
     `kubeadmConfigSummaryOf` and the text of the rendered details of the
     nodes, those of the Machine and of the MachinePool that mirror such a
     message among them, tooltips included, hold no mark.
  4. In Freelens, the session of the tree on `bootstrap-content` reads the text
     of the frame with the details of each of those nodes open and finds no
     mark, and the walk of the requests finds no request for a Secret or a
     ConfigMap and none for the two bootstrap kinds while the page of the sets
     shows.

## Tests

### Unit

- The model (`src/common/status/`): P6, each of the five states with its time,
  a Cluster not reached now, a binding of which the view says nothing, each
  reason, a reason outside the table, an older failure under a content that
  could not be read, a deprecated condition `True` under a `False`, no
  deprecated field; and the existing cases, with neither the health nor the tone
  of any changed. The captured set `provisioning` holds the reason
  `RemoteClusterClientFailed`
  (`integration/fixtures/provisioning/clusterresourceset.yaml:31-39`). P12: a
  message of one line and one of three, each alone, in the summary of a Machine
  and in that of its MachineSet, with another condition after it that stays; one
  of a deprecated condition; and a message without the words.
- `src/common/views/`: `reachOf` on every Cluster of `add-on-states` and on a
  Cluster that is deleting, and the existing cases of the tree unchanged with
  it; the cells of the list, each column with its missing value and its sort;
  the search; the cases of P3; `kubeadmConfigSummaryOf`, each row of P10 set,
  unset and empty, a `format` outside the set, and a member of another type
  than its schema, which reads as unset and is never echoed.
- The components: the page in its states, the details section by section, with
  six complete Clusters folded, the section Add-ons of a Cluster in its five
  forms, the node of a set in the tree, and the nodes of the bootstrap kinds
  with P10 and P11, in a dark and in a light theme as the tests of the other
  pages do.
- The checks 1 to 3 of "Safety".

### The fixtures

Written by hand as the sets of SPEC-0009, P14 are, synthetic, on the definitions
with no controller, each status as the controller writes it (the facts above);
neither holds a Secret. `bootstrap-content` is a fixture set. `add-on-states` is
none: it needs three Clusters in one namespace, and a set holds one, on which
the expectations of the sessions rest (SPEC-0011, P16;
`integration/__tests__/tree-expectations.ts:32`). Its objects are of the
session, as those of SPEC-0006, P21: `integration/__tests__/add-on-objects.ts`,
which the unit tests read too, applied by `applyObjects` in a namespace of their
own and removed at the end.

| Name                | Objects and the state of each                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `add-on-states`     | Three Clusters, `a` and `b` labelled for the sets, `c` not; and the sets: **complete**, two resources applied to `a` and `b`; **missing**, `True` with one resource in no binding (Degraded); **apply-failed**, `False` `NotApplied`, deprecated `ApplyFailed`, `applied` false with a time and a hash on `b`; **unreadable**, no `ResourcesApplied`, `applied` false with a time and no hash on `a` and `b` (Unknown); **wrong-type**, `False` `WrongSecretType`, no entry; **read-failed**, `False` `InternalError`, deprecated `RetrievingResourceFailed`, no entry; **unreachable**, `False` `InternalError`, deprecated `RemoteClusterClientFailed`, an entry with no resource on `b`; **left-behind**, the same condition, selecting no Cluster and in no binding; **stale**, `True`, an entry on `c`, which it no longer selects, with a resource that it no longer names and without one that it does (Healthy); **no-selector**, an empty selector, no condition (Unknown); **paused**, by its annotation, selecting `a` with no entry; **reconcile**, strategy `Reconcile`; **deleting**, with a deletion timestamp |
| `bootstrap-content` | One Cluster with a control plane Machine and two workers, and the KubeadmConfig of each: the first with `DataSecretAvailable` `True` and its data Secret named; the second `False` `NotAvailable` with "Failed to prepare spec.files:" and two lines, a mark in each, deprecated `DataSecretGenerationFailed`, its `Ready` and its Machine repeating them as the project composes them; the third still waiting, with `CertificatesAvailable` `Unknown` `InternalError`, deprecated `CertificatesCorrupted`. A MachinePool whose deprecated `BootstrapReady` is `False` `DataSecretGenerationFailed` with a mark. One KubeadmConfigTemplate named by a MachineDeployment and owned by a ClusterClass, `format` `ignition`. The members of fact 12 set across them, with the marks of Safety 3                                                                                                                                                                                                                                                                                                                                 |

### In Freelens

One session, on the cluster of the definitions, in the full scope alone
(TESTING.md, "The scopes of the integration tests"), in a step of its own with
no new apply of the fixtures, since nothing that it checks changes with time:

1. The page on `add-on-states`: the rows with their cells, the sort by Clusters,
   the search by "Degraded" and by the name of a Cluster; the details of
   **missing**, **apply-failed**, **unreadable** and **stale**, section by
   section.
2. The filter: from the details of Cluster `a`, the section Add-ons opens the
   page with the chip; its removal; an address that names no Cluster.
3. In the restricted session: the bindings refused, then the Clusters, then the
   sets, with and without the chip; and a set outside the filter (P4).
4. The tree on `bootstrap-content`: the nodes of the three KubeadmConfigs and
   of the template, with the sections of P10 and P11; Safety 4.
5. The pass of SPEC-0007 gains the page and its details in a dark and in a
   light theme, and the nodes of case 4.

With the real project, the session of the real tier gains one step: the page
shows the set of the tier, its network add-on applied to its Cluster, with its
time.

### Manual verification

None beyond the review of the milestone: the widths of the list at 1280 and
1024 px are looked at there with those of the other lists.

## Pull requests

Each can be merged alone, in this order, with the documents that it changes,
after the move to `v1.15.x` ("Dependencies"). Then 1, 2 and 4 wait for nothing
else, and 3 for the first of SPEC-0013, which brings the form of a selector.

1. **The model and the fixtures.** P6 with its change of SPEC-0003; the set
   `bootstrap-content`, with what the sessions of every state expect of it
   (SPEC-0011, "Pull requests"), and the objects of `add-on-states`; `reachOf`,
   the tree moved to it, which changes there only the health of a set short of a
   resource in a Cluster that it no longer reaches.
2. **The page and the list.** The model of ClusterResourceSet in
   `customResources`, the page, its entry, the list, the chip of P3, the states,
   and a drawer with the metadata, Status and Conditions, so that the Name opens
   something; the page and its entry among `PENDING_VIEWS`
   (`e2e/scripts/pre-review-catalog.mts`); cases 1 and 3 for the list.
3. **The details of a set.** The other sections, P4, P5, P7, P8, the panel, the
   node of the tree; the section Add-ons of a Cluster with its reads, and its
   word taught to the walk (`e2e/scripts/pre-review-checks.mts`) in the same
   pull request; cases 1 to 3 whole, the step of the real tier, and the pass
   of the page, which takes its rows off `PENDING_VIEWS`.
4. **The bootstrap kinds in the tree.** P10, P11 and P12 with the checks 2 to 4
   of "Safety", the corrections of the words "until SPEC-0014"; case 4 and the
   pass of its nodes. The roadmap row turns Done with it.

One sum belongs to no spec alone. The limits of the steps of the full scope add
up to 90 of the 120 minutes of its job, which also holds the setup and the
applies of the fixtures (TESTING.md, "The workflows"), and each session of
SPEC-0011 to SPEC-0017 adds a step with a limit of its own. So the pull request
of each of them raises the limit of the job by those of the steps that it adds,
and TESTING.md records the sum.

## Changes to the approved specs

- **SPEC-0003**: P12 and "What it takes and returns", the three points of P6;
  P27, the cuts of P12, which SPEC-0010, P15 then follows for `BootstrapReady`.
- **SPEC-0004**: "What the view reads" and P31, the two kinds of P3; "The
  details", the section Add-ons; "Safety", the check 2.
- **SPEC-0005**, P17: the node of a ClusterResourceSet shows the shared
  sections in place of its facts Selector and "Applied to this Cluster"; the
  bootstrap nodes the sections of P10 and P11. P7: the rule that places a set is
  `reachOf`. "Safety": the specs of the bootstrap kinds are read by the function
  of P10 alone.
- **SPEC-0006**, P3: the page of the Clusters reads two kinds that the overview
  does not.
- **SPEC-0008**: P10 and DESIGN.md, "Navigation", the entry at 110; "Safety",
  the checks 1 and 2.
- **SPEC-0008** ("Notes and deviations"), **SPEC-0009** (P11, P12),
  **SPEC-0010** (P11) and DESIGN.md: "until SPEC-0014 gives the kind a page of
  its own" and "SPEC-0014 gives the kind its view and its own rule" become
  "SPEC-0014 gives the kind no page (SPEC-0014, P9)". Their rules do not change.
- **SPEC-0009**, P10 and **SPEC-0007**, P10: the word `cluster-resource-sets`.
- **SPEC-0011**, P4: answered by P10 for the two bootstrap kinds; the kubeadm
  configuration of a KubeadmControlPlane and of its template stays not shown.
- **SPEC-0012**, P8: the tooltip of a KubeadmConfigTemplate (P9).

## Notes and deviations

Decided by the maintainer on 2026-12-25, on the three questions that the draft
of this spec asked:

- **The bootstrap kinds get no page** (P9). Their view is their node in the tree
  of a Cluster, with P10 and P11, and the row of the roadmap says so; a
  KubeadmConfigTemplate that only a ClusterClass names stays with no view. Not
  taken: its details opened from the class, by one `get` of its name with no
  list, as SPEC-0011, P13 and P15 do, which would show the counts of P10 and
  nothing else.
- **What of a kubeadm configuration shows** (P10): numbers, booleans and two
  closed words, through one function, for the two bootstrap kinds in the tree
  alone. The path of a file, the name of a user and the name of a Secret stay
  out. Not taken: nothing at all, with the row "Content: not shown" alone, or
  the names too. Whether the same summary may later show for a
  KubeadmControlPlane was not decided: SPEC-0011, P4 stays, "not shown".
- **A message that can repeat a text that a user wrote** (P12) is shown, cut in
  one place of the code, by one answer for the four specs that asked. Here the
  reason stays in P11 and the error in the controller logs. Not taken: the
  messages whole, since whoever reads the object reads them too.

The rules above marked "Proposed" were decided while drafting, under the
delegation for M2, and approved with the spec. Beside them:

- P9 and P10 keep the numbers under which they were first proposed, so the
  series is not in the order of the page.
- An entry that a deleted set left (fact 10) shows in the tree of its Cluster as
  a set that is not found (SPEC-0005, P12), and on this page under a new set of
  that name.
- The sidebar past a handful of children, and a door from the overview to this
  page, are left to the review of M2.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: the root holds groups since that day (SPEC-0008, P10), and the
  overview has no door to this page, since it counts no ClusterResourceSet.
- Not checked for this draft: the host at `v2.2.0` beyond the sort of its table
  and what SPEC-0004 and SPEC-0008 read at `v2.1.0`; the definitions (`crd`)
  line by line, the types being read instead. That a binding goes when the last
  set that owns it goes (fact 10) is inferred from its owner references. The
  Cluster API Operator has nothing of these kinds.

Amended on 2026-12-26, with the second pull request of SPEC-0016. The first two
points change the third row of the table of P12, as the maintainer decided on
2026-12-26; the third says what the rule leaves:

- **Where an address ends, and when its host does not show** (P12): the rule was
  "from its scheme to the next space or quote, as its scheme, its host and its
  port". The operator writes in quotes the address that it could not parse
  (operator:util/util.go:141-145), the case in which a user or a password holds a
  space, a `/`, a `?` or a `#` that is not escaped, and that rule left a part of
  it on screen. The amendment errs on the safe side: an address with
  an `@` in its path, as that of a list of a Go proxy, loses its host.
- **The piece of an address after its error** (P12): `clusterctl` repeats the
  error of the library that parses the address
  (`cluster-api-v1.15.1:cmd/clusterctl/client/config/providers_client.go:611`),
  which can quote the start of a password as a port.
- **What can still show** (P12), each case run through the function, none seen in
  a message of a cluster:
  - an address with no quotes around it ends at the next space: what follows a
    space in its user or in its password stays, and what stands before a space
    in its user reads as the host;
  - a quote that is not escaped in a user or in a password ends the address when
    a space comes between it and the `@`, or another quote where quotes stand
    around the address: what follows it stays;
  - an error can name on its own, outside any address, the host that it looked
    for, as `lookup <host>: no such host`: that is the start of a user, or the
    whole of it, where a `/`, a `?` or a `#` is not escaped in the user or in
    the password.

Decided while implementing the first pull request, under the delegation for M2:

- **An issue keeps its two states** (P6). A resource whose content could not be
  read is one of the five states of the result, and in the list of the issues it
  is "not applied", as before: no reader of an issue changes.
- **The first deprecated condition that is `False` decides** (P6). Of a
  KubeadmConfig, when `CertificatesAvailable` is `False` with a reason outside
  the table, there is no note, and `DataSecretAvailable` is not tried: it would
  name a later step as the one that failed. Each type has reasons of its own,
  and a reason of another type gives no note either.
- **What the view cannot say stays unsaid** (P5, P6). A Cluster that a binding
  names and that is not there is not reached when the Clusters of the namespace
  were read; when they were not, the model is told nothing and the binding
  counts.
- **The tone does not look at the reach.** The tone of a set still takes the
  first provisioning of the Clusters of its bindings (SPEC-0003, D2), those that
  it no longer reaches among them, since P6 speaks of the issues alone.
- **`bootstrap-content` has four KubeadmConfigs**, where the table of "The
  fixtures" counts the three of the Machines: a MachinePool mirrors the `Ready`
  of a configuration of its own, so without the fourth its words would come from
  nothing. The second and the third have different owners, one the Machine of a
  MachineSet and the other a Machine alone, since the configurations of one
  MachineSet are copies of one template and these two differ.
- **The marked texts stay in the files of the set.** The scripts remove from a
  fixture the content of a file, a password and the token of a discovery, and
  Safety, 3 asks for a mark in each: a value that starts with `never-shown-` is
  kept, any other goes (SPEC-0002, "Notes and deviations").
- **The set is written as `v1.15.1` writes it**, the release of the pins: the
  `MachinesUpToDate` of its MachinePool and the `Paused` of its DevMachinePool
  are conditions that `v1.14.4` does not write there, and the `status.version`
  and the `status.nodeInfo.runningInUserNamespace` of its one Machine with a
  Node are fields that `v1.14.4` does not have. It sets no `defer`, a field of a
  file that only `v1.15.1` has too, and that P10 does not show. The user gives
  the whole discovery by a token of the second configuration and of the fourth,
  so the controller adds nothing to their `spec`.
- **The agreement of the objects of a set needs no rule more** (SPEC-0012, P15;
  `test/fixture-coherence.ts`): the counters of a Cluster count the worker
  Machines that it owns itself, each one replica that it wants, since the set of
  SPEC-0013, and a MachinePool whose provider reports no replicas yet misses
  none since that of SPEC-0010. This set gives each of the two a case of its
  own.
- **The sessions that read every state** gain the set: the Machines are 103, of
  37 sets, the MachinePools 13, of six, the ClusterClasses 29, of 25, and the
  entries of the pass on the cluster of the definitions 162. The seconds by
  which its twelve places share their 1100 (SPEC-0012, "Notes and deviations")
  hold as they are: each place ends at 1.7 times or more what the entries up to
  it take, where the unit case asks one and a half.
- **The three Clusters of `add-on-states` are `add-on-a`, `add-on-b` and
  `add-on-c`**, where the table says `a`, `b` and `c`, so that a search by the
  name of one finds that one alone. The set **no-selector** carries `Paused`
  `False`, which its controller writes on every set that it reads: "no
  condition" in the table is no `ResourcesApplied`. The sets of `add-on-a` or of
  `add-on-b` alone select the label of the name of that Cluster; those of the
  two select one label that both carry.
- **Until the later pull requests.** The nodes of the resources of a set keep
  their three words in the tree (SPEC-0005, P17), and no view shows the note
  `deprecated-reason`: its words, the table of P6, come with the rows that show
  it, in the third and in the fourth. Of P12, `shownMessage` came with SPEC-0017
  and its row of the Events; the two rows of the messages of the bootstrap data
  come with the fourth: until then the views show the messages of the set
  `bootstrap-content` whole, marks included.

Decided while implementing the second pull request, under the delegation for M2:

- **The model of a set is a module of its own**,
  `src/renderer/api/cluster-resource-set/cluster-resource-set-v1beta2.ts`, as
  that of every kind with a page. It stays among the models that the tree reads,
  which `context-models.ts` lists, and the binding keeps its model there.
- **The five words of the last failure of a set come now.** The entry "Until the
  later pull requests", above, left them to the third, with the row Last
  failure; the Status column of the list says them, so they are in `words.ts`
  from this pull request on. The row, with its age, stays of the third, and the
  words of a KubeadmConfig of the fourth.
- **The status model gives what a set applied apart from its health.** A set
  that is deleting has no health, and its Clusters are still counted: the model
  exports `appliedToClustersOf`, which its own rule calls too (SPEC-0003, "Notes
  and deviations").
- **When a Cluster is complete.** A Cluster that a set reaches is complete when
  its binding has an entry for the set and every resource of `spec.resources` is
  applied there. One with no entry is not, also for a set that names no
  resource, since nothing says that the controller served it.
- **What cannot be read of one object** leaves the others counted: a binding
  whose entries are not what the definition says makes its own Cluster not
  complete, and a set whose resources cannot be read has none complete.
- **The columns of state wait for the Clusters and for the bindings**, as the
  column Clusters does, with the spinner of the host: whether a set reaches a
  Cluster now decides whether a resource missing there is an issue (P6), so a
  health drawn before would change.
- **A set that is deleting** has the Status of the others, in the order of P2,
  since its conditions stay; its Condition alone reads N/A.
- **The tooltip of the Status** has the words of the cell, then the line of
  `ResourcesApplied` with its reason and its whole message, also when the words
  come from elsewhere. A `ResourcesApplied` with neither a message nor a reason,
  which the project does not write, gives N/A with its status in the tooltip,
  since "not written yet" would be false.
- **An entry of `spec.resources` with no kind or no name**, which the definition
  refuses, reads N/A for that part, and the search does not match it.
- **The section Conditions** is left out for a set that has no condition, or
  whose conditions could not be read, as for the other kinds.
- **Two notices, each with the permission.** Under the chip, the sentence of P3
  is a notice of its own over the list. The notice of the kind that could not be
  read, which has the message of the cluster, shows with it, as it does with no
  chip.
- **What counts as not read under the chip** is every read that did not give the
  objects: refused, failed, held back, a kind that the cluster does not serve
  and a namespace that is not selected. P3 speaks of a refusal and of a failure.
  The page says so only when it read the sets of the namespace of the chip: when
  it did not, the words for that say all.
- **An empty list under the chip is not counted while a read is missing.** When
  the Clusters, the bindings or both were not read and the list has no row, the
  header reads "not counted" in the place of "0 items", as it does for a failed
  read of the sets (SPEC-0004, P25): a set that the page cannot tell may be of
  that Cluster. With a row, the header counts those that show, under the
  sentence of P3.
- **The chip finds a binding by its `spec.clusterName`**, never by its own name.
  With the bindings not read and no Cluster of that name, no set can be told to
  be of it, and the list has no row.
- **The words of a kind that was not read are one module**,
  `src/common/views/joined-kinds.ts`, which the list of the IP addresses uses
  too, with the texts that it had (SPEC-0015, P2).
- **The issues of the Status section have one line each**, as in the tree, until
  the third pull request counts them (P5), and the details have no Selection, no
  Clusters and no Resources before it.
- **The group in the Custom Resources tree.** The ClusterResourceSets leave that
  tree with their page; the entry of the ClusterResourceSetBindings, which have
  none (P2), proves to the session of the Clusters that the group is there.
- **Where the sessions read.** The session of the page applies the objects of
  `add-on-states` itself and removes them at its end, one of them held by a
  finalizer, since they are no set of the fixtures. The cases of the restricted
  session read the sets of `healthy` and of `paused`, which are there already.
  The case of a set outside the filter is of the third pull request, with P4.
- **The events of a set** are read by two sessions: that of the page finds the
  section Events last in the drawer, and that of the events reads it for the set
  of `healthy`, which it makes with the other objects, over its list and over
  the tree, with the words of a kind about which the project writes none
  (SPEC-0017, "Notes and deviations").
- **The refusals of the bindings and of the Clusters** (case 3) leave N/A in the
  Clusters column of both sets, the one of the namespace that may be read too,
  since one load of a kind reads both namespaces (SPEC-0004, P25).
- **TRY-IT.md changes with the third pull request**, not with this one
  ("Scope"): its steps on the page come with the whole details, and with the
  page in the pass of SPEC-0007, which walks them.
- **The limit of the step of the session** was an estimate; the step took 26 to
  44 seconds of its 300 in the full runs of 2026-12-28. The restricted session
  has a longer one for its new cases (TESTING.md, "The workflows").
- **The widths of the list** are worked out by the method of the list of the
  control planes, for its nine columns. Measured on 2026-12-30 in Freelens
  2.2.0, on the fixtures: in a window 1280 px wide each column has its basis,
  and what is cut is the title of the Namespace, the longest name and the
  longest Status; in one 1024 px wide nothing scrolls sideways, and a name such
  as `cni-kindnet`, `ApplyOnce`, "Unknown" in the Activity and the titles of the
  Clusters, of the Resources and of the Strategy are cut too. What changed in
  wider windows on that day is in SPEC-0004, "Notes and deviations".

Decided while implementing the third pull request, under the delegation for M2:

- **The section Add-ons over the overview** (P3). The overview does not read the
  two kinds, and the details of a Cluster open over it too: when they take its
  reads the door is there with no number, as while a kind is pending. Those of a
  Cluster outside the filter, or over an overview that does not follow all that
  it reads, read the namespace of the Cluster by themselves (SPEC-0004, P19,
  P31), the two kinds among the others, and the door has its number.
- **The two kinds are the last that the page of the Clusters reads** (P3), so
  past the budget of the watches they are the first read once and not followed
  (SPEC-0004, P19), and no other kind of that page comes after them.
- **A cluster that does not serve the ClusterResourceSets** has no section
  Add-ons: their page would have no list to open (SPEC-0009, P5).
- **An entry that is there and cannot be read** (P5) reads N/A under Applied,
  with "Its entry in the binding could not be read." and no line of a resource:
  "Nothing recorded" would be false. `reachOf` stays as it was, and the list of
  the Clusters of a set says which entry could not be read.
- **Why nothing is recorded, for two cases that P5 names and does not word**:
  "The ClusterResourceSet is being deleted: it applies nothing more." and "The
  ClusterResourceSet is paused: it applies nothing until it is resumed.".
- **A Cluster whose reach is not known, or that is not there** (P5) stands in
  the second group, with those not reached now.
- **A Cluster that is deleting, that the selector selects and for which nothing
  is recorded** (P5) is in no row, since the set does not reach it, and neither
  among those "Not selected in this namespace", which would not be true.
- **A state with no time** (P5), which the project does not write, says its word
  alone: "applied" or "not applied".
- **The issues counted** (the Status section) are those of the model, so a
  Cluster that the set does not reach now does not count (P6). In the tree the
  count is that of the health of the node, which is of every Cluster that the
  set reaches, while the table has one. An issue of another form keeps its line.
- **The name of a Cluster is a link whenever the view read it** (P5), also of one
  that is deleting.
- **In the tree, bindings that were not read** say the permission, and not that
  the namespace is not selected, which means nothing there.
- **A Cluster with "Nothing recorded", or whose bindings were not read** (P5),
  has no line of a resource under its row: with no entry there is no state to
  say, and the row says why.
- **The resources of a set that reaches no Cluster** have no count: "applied to
  0 of 0 Clusters" would say nothing.
- **One function says which sets are of a Cluster** (P3, P5), `setsOfCluster` of
  `src/common/views/add-on-reach.ts`, over `reachOf`: the chip of the page and
  the number of the button both take it, so they agree.
- **Why a resource is in no binding of a Cluster** (P5): the tooltip of the table
  of P5 gives two reasons of the project, and neither is the true one for a
  Cluster that the set no longer reaches, nor while the set is being deleted, is
  paused, or stopped before any entry. There the tooltip says "The
  ClusterResourceSet no longer reaches this Cluster, so nothing applies it.", or
  the reason that a Cluster with nothing recorded has in the same case.
- **The names in a message of a set** are text, but for a provider, whose
  details open: a message names no other object that the view reads (SPEC-0004,
  P18).
- **With no row and a kind that was not read** (P5), the section says what was
  not read, and never "It reaches no Cluster".
- **The row of a Cluster and the lines of its resources** (P5) are rows of the
  table of the host, the lines in one cell over its width, since that table
  draws no other child (AGENTS.md, "Rules That Fail Silently").
- **The three words of a resource in the outline of the tree** (SPEC-0005, P17)
  stay: the third pull request gives the five states to the table of the
  details, and changes no node.
- **`kind-details-drawer.tsx` stays**, though no page takes it from this pull
  request on: a kind whose page comes before its whole details takes it.
- **The widths of the table** of the Clusters are worked out for the drawer and
  not measured yet, as those of the list.
- **The dark and the light theme** ("Unit") have no case of a component: jsdom
  computes no color of the stylesheets. `src/renderer/styles.test.ts` finds no
  color written out in them, and the pass reads the page and the details in both.
- **Where the sessions read.** The session of the page reads the four sets that
  "In Freelens", 1 names, then the filter from the details of `add-on-c` and of
  `add-on-a`, on the objects that it applies itself. The restricted session has
  three cases more, 48 to 50, on the sets of `healthy` and of `paused`. No step,
  no apply of the fixtures and no limit of the workflow is added; what the steps
  take with the new cases is in TESTING.md, "What the steps take".
- **The step of the real tier** is a case of the session of the ClusterClasses on
  the real project, `integration/__tests__/cluster-classes-real.tests.ts`, which
  writes nothing and starts Freelens for a page of a kind already.
- **The seconds of the two places of the pass** are those of the ClusterClasses,
  whose page has a column more and whose details have more sections, until a run
  in CI measures them. The table of the Clusters has no rule of the overlap in
  the pass: the session of the page reads it row by row.
- **The end of a place of the walk is at least 1.25 times what the entries up to
  it take**, and no longer 1.3 times (SPEC-0009, "Notes and deviations"). On the
  cluster of the definitions the 11 entries of this pull request add 46 seconds
  at the slowest rate to those of the specs before it, 229 entries in all, and
  1.3 times what they take asks 1189 seconds for the places, one and a half
  times 1376. The window of the marks leaves them 1166. So they share 1165, no
  longer 1160, the last place still ends inside the window, and the unit case
  asks 1.25 times (SPEC-0007, "Notes and deviations"). By that rule the window
  has room for 3 seconds more of entries: those of SPEC-0013 and of SPEC-0015
  should need another apply, or a walk in two steps, unless a full run measures
  less than these estimates. The full run of the evening of 2026-12-27 measured
  604 seconds for the 229 entries, and the fifth pull request of SPEC-0013 gave
  the walk two laps, each on an apply of its own (SPEC-0013, "Notes and
  deviations").
- **The places on the demo cluster** share 1360 seconds, no longer 1280, by the
  rule of one and a half times: the page and the details of this spec, which no
  run has measured yet, count there with the most that a place took, 31 seconds
  each.
- **The minutes of a walk of the pass** stay 25 for its sessions on the cluster
  of the definitions, which should take 1406 to 1466 seconds with the entries
  and the cases of this pull request, 46 and 60 seconds more than SPEC-0009
  counts: the limit is 1.02 to 1.07 times that, and whoever reads the first full
  run decides on it with the measure (SPEC-0009, "What is not measured"). That
  run gave 1283 seconds, and the limit is 50 minutes since the fifth pull request
  of SPEC-0013.
- **The numbers of the restricted cases** leave out 47 alone, which the unit
  case that reads them allows until a case takes it.
- **The objects of `add-on-states` are not in the pass**, which reads the
  fixture sets alone: its entries are the details of the sets of `healthy`, of
  `paused` and of `provisioning`, and the states of the others are in the
  session of the page.
- **What the first run in Freelens corrected**, on 2026-12-27, with Freelens
  2.2.0 on a cluster made for it. In the table of the Clusters the state and the
  age of a resource stood 3 px above its name: each is a box of the line that
  cuts what overflows, which stands on the baseline by its bottom edge, and the
  rule that levels the values of the details did not reach the cell of a table;
  it does since the small corrections at the end of M2 (SPEC-0004, "Notes and
  deviations").
  And case 50 counted the lists of the kinds of the operator, which the read of
  the providers takes over the whole cluster.
- **What was run and what was not.** On that cluster the 9 cases of the session
  passed, in 23 seconds, and so did cases 48 to 50 of the restricted identity and
  the 9 entries of the two places of the walk on the cluster of the definitions,
  in 15. The details of eleven sets and the section Add-ons of three Clusters
  were looked at in photographs, in the dark and in the light theme. The step on
  the real project and the entries of the walk on the demo cluster were not run.

Decided while implementing the fourth pull request, under the delegation for M2:

- **Which conditions the second row of P12 is about.** The conditions of
  `status.deprecated.v1beta1.conditions`, whatever their object, and not every
  condition with the reason `DataSecretGenerationFailed`: another provider can
  write a reason of that name in its own `status.conditions`, which the row does
  not name. The first row is about the message of every condition of every
  object, a deprecated one with another reason and those of the operator and of
  an ExtensionConfig included; there the file is cut first, then the addresses.
- **The lines that go leave nothing in their place** (P12): the words stand
  once, at the end of the line that is cut.
- **A line of the error that holds an asterisk and a space** (P12), as a path
  can, gets no bullet from the project, which indents it two spaces more than
  the others (`cluster-api:util/conditions/merge_strategies.go:571-590`), and it
  can be the line that has the words, with the rest of its error less indented
  than it. So, when the words open their line, the lines that go are those
  deeper than the line above it, where the table says no less indented than
  their own. A line with nothing in it ends no error.
- **The check of the status model** (`src/common/status/purity.test.ts`), which
  lets no module there name `files`, leaves out the words that the cut looks for,
  "Failed to prepare spec.files:", and lets `shown-message.ts` alone hold them
  (P12, "Safety").
- **A refusal that a topology repeats** (P12) was shown as written when this pull
  request landed, and the choice was left to the maintainer. The topology
  controller writes the text of its error in the `TopologyReconciled` of the
  Cluster, with the reason `ReconcileFailed`
  (`core/reconcilers/topology/cluster/status.go:124-130` at both releases). When
  the patches of a ClusterClass make a KubeadmConfigTemplate that the webhook
  refuses, that error holds the causes of the refusal
  (`cluster-api-v1.15.1:core/reconcilers/topology/cluster/reconcile_state.go:1167-1170,
  1321-1343`), and the webhook gives as the value refused the whole file, for
  two files with one path or for one with both `content` and `contentFrom`, or
  the whole user, for one with both `passwd` and `passwdFrom`, or that of the
  file of a discovery, for one with both `authProvider` and `exec`
  (`cluster-api-v1.15.1:bootstrap/kubeadm/webhooks/admission/kubeadmconfig.go:98-104,
  147-157, 181-190, 202-212`), as in the events of SPEC-0017, E10. So the content
  of a file or the password hash of a user could show in the row Reconciled, in
  the conditions of that Cluster and in its `Available`, which sums that
  condition up. The fifth row of P12 closes it since 2026-12-28, in a pull
  request of its own, decided under the delegation for M2 and not by the
  maintainer:
  - **The value alone goes.** The library of Kubernetes writes a refusal as the
    path of the field, the kind of the error, the value and why, an object as
    JSON on one line and a text in quotes (`ErrorBody` of
    `pkg/util/validation/field/errors.go`, the same in k8s.io/apimachinery
    `v0.36.3` and `v0.37.3`, those of the two releases). The path and why say
    what to correct in the class, and hold nothing that a user wrote.
  - **Which fields**: those of R3.36, which no view shows. A token that the
    project cannot read comes with no path, in words of its own
    (`cluster-api-v1.15.1:api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:1026`).
  - **Which messages**: those of every condition, as with the first row, since
    others repeat the same refusal, as the deprecated `MachinesCreated` of a
    MachineSet and of a KubeadmControlPlane
    (`cluster-api-v1.15.1:core/reconcilers/machineset/machineset_controller.go:1097`,
    `cluster-api-v1.15.1:controlplane/kubeadm/reconcilers/kubeadmcontrolplane/helpers.go:181`).
    The events keep the fourth row alone.
  - Read in the sources, and held by unit cases whose messages are composed from
    them: not seen on a cluster.
- **The deprecated `failureMessage` of a KubeadmConfig is not a condition**
  (P12), and stays as it is, with its label. No controller of the bootstrap
  provider writes it, in `v1.14.4` or in `v1.15.1`: outside the tests and the
  generated code, the type alone names it
  (`cluster-api-v1.15.1:api/bootstrap/kubeadm/v1beta2/kubeadmconfig_types.go:244`).
- **Data Secret created** (P11) reads No for `false` too, which the controller
  does not write, as the other fields of a contract do in the tree, and Unknown
  with no status or with a value that is no boolean. Its tooltip is of its own,
  since that of the other rows of the kind speaks of a Cluster.
- **The words of P6 under it** say "reported <age>", as the row Last failure of
  a set does, and send to no log. A reason outside the table gives no line,
  since the model gives no note.
- **The order in the drawer** (P10, P11): Metadata, Place, Status, Bootstrap
  data, the facts of the kind, Kubeadm configuration, Conditions, Events. So a
  template keeps "Its kind has no status." and Named by before its
  configuration.
- **What counts as empty** (P10). A kubeadm section that is an empty object is
  not listed; a list with no entry, and three empty lists of commands, hide
  their row; so do an `ntp` with neither `enabled` nor a server, and an
  `ignition` with neither an additional configuration nor `strict`. A file or a
  user takes from a Secret when `contentFrom` or `passwdFrom` is there: nothing
  inside them is read.
- **The tooltip of P9** takes the place of "This kind has no view yet." in the
  details of a class, on its page, in the panel and in the tree.
- **Case 4 is a step of the session of the ClusterResourceSets**, before its
  last one, "Safety". It reads the set `bootstrap-content` that an apply before
  it left, so it needs no apply of its own and no moment of the window of the
  marks. It reads the node of the KubeadmConfig of the MachinePool too, the
  fourth of the set, and those of the Machine and of the MachinePool that repeat
  an error. The numbers and the words that it expects are worked out from the
  files of the set, never from the views; of the age after "reported" it checks
  the form alone, since it does not know when the fixtures were applied.
- **One case of the restricted session**, 56, in the frame and with the access
  of case 6, which refuses the KubeadmConfigs in one namespace: the node of a
  KubeadmConfig that was not read has neither section, and that of the
  KubeadmConfigTemplate, which the identity may read, has its own. It does not
  wait for a refusal of its own: the frame need not ask again for the list whose
  refusal case 6 checks.
- **The pass gains four entries**, on the cluster of the definitions: the nodes
  that case 4 names, those of the three KubeadmConfigs of the Machines and that
  of the template, at the 2.2 seconds of the details of a node. With them the
  233 entries of the walk take 896.7 seconds at the slowest rate, and 1.25 times
  that is 1121 of the 1135 at which the last place ends. The room of 3 seconds
  that the entry of the third pull request found came from a rounding: the end
  of a place was rounded down to a second, and the first place lost the one that
  it needs. It is rounded to the nearest now, still inside the window. Less than
  6 seconds of entries are left before the first place falls short again, and 11
  in all: the sessions of SPEC-0013 and of SPEC-0015 need a walk in two steps or
  one more apply of the fixtures.
- **The seconds of the walk stay as they are written**, though the full run of
  the evening of 2026-12-27 measured the places that were estimates. That run
  was quick, 0.68 of the seconds written for the places measured before it, and
  at the pace of a slow one those ten ask about 200 seconds in all, where 201
  are written. One by one, the details of a MachineDeployment ask about 37
  where 17 are written and the page of the MachineSets 39 where 28: the end of a
  place counts from the start of the walk, so the two still have about 155
  seconds to spare at that pace, and to raise them alone would pass the window.
  The slowest of several runs gives the seconds of all ten together.
- **The sessions of a walk of the pass on the cluster of the definitions have 40
  minutes**, no longer 25 (SPEC-0007, P2). In the full run of the integration
  tests of the evening of 2026-12-27 the walk took 611 seconds and the
  restricted session 637, 1283 in all with about 35 for the session of the two
  extensions: the 25 minutes were 1.17 times that, where the limit asks one and
  a half, and case 56 adds about 13. In the workflow of the pass the step of a
  walk on that cluster has 45 minutes, no longer 30, and that of the first form
  140, no longer 110, above the 137 of the limits of the command, with 115 and
  180 for their jobs.
- **What was measured later.** The session with its case on the nodes took 26 to
  44 seconds, of the 300 of its step, in the full runs of 2026-12-28, where 23
  were without it. On a real KubeadmConfig the webhook of the project writes
  defaults, so its node can show rows that no fixture has.
- **The address of an extension in other conditions** (P12, the sixth row).
  Decided on 2026-12-28, under the delegation for M2. When a call to a runtime
  extension fails, the project writes the error, with the whole address that it
  called, also on the object that needed the answer: `VariablesReady` of a
  ClusterClass
  (cluster-api-v1.15.1:core/reconcilers/clusterclass/clusterclass_controller_status.go:98-99),
  `TopologyReconciled` of a Cluster
  (cluster-api-v1.15.1:core/reconcilers/topology/cluster/status.go:124-130) and
  `Updating` of a Machine
  (cluster-api-v1.15.1:core/reconcilers/machine/machine_controller_inplace_update.go:221-224).
  The cut was that of an ExtensionConfig alone, so the user, the path and the
  query of that address showed there; the library that writes the error hides the
  password by itself. The words "failed to call extension handler" decide, and not
  "http call failed", since the client puts them before every error of a call, also
  that of an address that it could not compute
  (cluster-api-v1.15.1:pkg/runtimesdk/client/client.go:480, 505). They decide
  whatever the kind, since the project repeats the message of a condition in those
  of its owners. An address in a condition without those words shows as written, as
  before, and what the cut lets through is what the third row lets through.

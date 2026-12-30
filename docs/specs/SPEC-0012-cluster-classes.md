# SPEC-0012: ClusterClasses and managed topologies

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.0-beta.1`, commit `7c5d60c`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md),
  all Verified on `main`, and [SPEC-0008](SPEC-0008-machines.md),
  [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md) and
  [SPEC-0010](SPEC-0010-machine-pools.md), Approved, whose rules for a view of
  M2 this spec applies: the grammar of a list, its search and its default sort
  (SPEC-0008, P3), the chip of a filter of a page, which the parameter `class`
  of the page of the Clusters takes (SPEC-0008, P2; P4), while the list of the
  classes has no parameter `cluster` and no chip of a Cluster, its search being
  its filter by Cluster (P5), the
  shared sections of the details (SPEC-0008, P1), the stores of a view outside
  the namespaces of the filter (SPEC-0008, P7), the objects of the providers as
  dependent stores (SPEC-0008, P8; SPEC-0009, P12), the order of the children of
  the root entry (SPEC-0008, P10), a filter whose namespace the page did not
  read (SPEC-0009, P15), where a reference to a kind with a page goes
  (SPEC-0009, P11), who sets the replicas (SPEC-0009, P8), and the module of the
  sections of a kind with replicas (SPEC-0010, P2). The model that SPEC-0004
  gave a ClusterClass as context (SPEC-0004, P1), the Topology section of the
  details of a Cluster (SPEC-0004, "The details", 5), the node of a
  ClusterClass in the tree and its details (SPEC-0005, P17, P20), the read of
  the providers that every view holds (SPEC-0006, P20), and the pass of
  SPEC-0007, which this view joins.
  [SPEC-0011](SPEC-0011-control-planes.md), the view of the control planes,
  lands with this spec in one pull request, and the two are approved
  together: where the two views meet, one of them owns the rule and the other
  cites it ("Notes and deviations", "Settled with SPEC-0011"), and the pull
  requests of the two follow one order, with those of SPEC-0009 and of
  SPEC-0010 ("Pull requests").
- **Approval:** Approved on 2026-12-08 under the maintainer's delegation for
  the work inside M2, together with SPEC-0011, after three independent reviews
  applied in full, a pass over the two specs side by side and a last review of
  each read whole; the spec as drafted at that date, P1 to P16 included; what
  the view reads and shows of a variable and of a patch beside its name (P1,
  P16) as the maintainer decided on 2026-12-08, with the two readings that
  they confirmed the same day ("Notes and deviations")

## Goal

An operator sees every ClusterClass of the namespaces they chose, live, with
its health in the words of the project, how many Clusters use it, and the
kinds of infrastructure, of control plane and of workers that it names. One
click opens the details of a class, which explain it part by part: the
Clusters that use it and the versions that they ask, the templates that it
names, what it sets for the control plane and for each class of workers, the
versions that it allows, its variables and its patches by name, each with
what of it is a boolean, a word of a closed set or a name, and its
conditions with their weight. The details of a Cluster with a managed topology
say whether the topology is reconciled and what holds it, the version asked
and the versions that each part asks and reports, and how far an upgrade has
gone, the control plane first and then each part of the workers. The view only
reads, and of a variable and of a patch it reads the name and the members
that are a boolean, a word of a closed set or a name alone, never what they
hold (P1).

## Upstream reference

The sources were read at the tag and commit of each. They are a reference for
behavior and for the domain: no code, text or style is copied from them. The
facts come from SPEC-0001, R2.14, R2.23, R2.33 to R2.36, R2.96, R2.102, R3.12
to R3.14 and the rules it cites, and the rules of status from SPEC-0003, which
every rule below cites; where a rule needs a fact that neither holds, it cites
the source.

| Source                        | At                          | Read for                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `kubernetes-sigs/cluster-api` | `v1.14.4`, `4356c154f4a7`   | The types and the definition of ClusterClass at `v1beta2` and the topology of a Cluster; the ClusterClass controller and its status; the topology controller, `TopologyReconciled` and the order of an upgrade; the webhooks of ClusterClass and of Cluster; the book, "Writing a ClusterClass", "Changing a ClusterClass" and "Operating a managed Cluster"; the commands of `clusterctl alpha` |
| `kubernetes-sigs/cluster-api` | `v1.15.0-beta.1`, `7c5d60c` | What the next minor changes: an inline `template` beside the `templateRef` of a class, and a `version` of its own for a MachineDeployment and a MachinePool of a topology, each behind a gate that is off (SPEC-0001, R1.29)                                                                                                                                                                     |
| `freelensapp/freelens`        | `v2.1.0`, `c4700f9`         | The list layout, the drawer, the details of the host, the stores and their subscriptions, the navigation, the themes, as SPEC-0004 read them                                                                                                                                                                                                                                                     |

As in SPEC-0008, a path with no prefix is in `kubernetes-sigs/cluster-api` at
`v1.14.4`, and any other path is prefixed with the name of its source and a
colon; `kit` is the Freelens extension kit at `v0.1.9`, `types` is
`api/core/v1beta2/clusterclass_types.go`, `cluster-types` is
`api/core/v1beta2/cluster_types.go`, `crd` is
`core/config/crd/bases/cluster.x-k8s.io_clusterclasses.yaml`, `class-status` is
`core/reconcilers/clusterclass/clusterclass_controller_status.go`,
`class-controller` is
`core/reconcilers/clusterclass/clusterclass_controller.go`, `topology-status`
is `core/reconcilers/topology/cluster/status.go` and `desired` is
`exp/topology/desiredstate/desired_state.go`. A path that starts with `src/`,
`integration/` or `docs/` is of this repository. The documents of this
repository are cited by their name and a section. A statement that SPEC-0001
marks as an inference keeps that mark here. A rule that the approved specs and
the kit do not settle is marked "Proposed:" with its reason and the facts it
rests on, and numbered from P1 in the order in which it was first proposed. A
rule of another spec is always cited with its spec, as "SPEC-0008, P2", so
that the series never mix. Every rule proposed here is listed again under
"Notes and deviations", and every rule of an approved spec that it changes
under "Changes to the approved specs".

## Scope

Included:

- The model of ClusterClass at `v1beta2`, with the types of its spec and of
  its status written from the schema of the release, all but those of its
  variables and of its patches (P1), listed in `customResources` (SPEC-0001,
  A7), in place of the model that SPEC-0004 gave the status model as context
  (SPEC-0004, P1).
- The page of the ClusterClasses and its sidebar entry, a child of the root
  entry of the extension (P2, P3).
- The list, in the grammar of the kit and of SPEC-0004, with the status of
  SPEC-0003.
- The details: the extension's own, which the list opens (SPEC-0001, A7), the
  same content in the details of the host (SPEC-0004, S5), and the sections of
  a class shared with the details of the node of a class in the tree of a
  Cluster (SPEC-0005, P17), so that a class reads the same everywhere (P7).
- The Clusters that use a class, counted and opened: the parameter `class` of
  the page of the Clusters, with its chip (P4).
- The Topology section of the details of a Cluster, made fuller (P11): the
  class with its health, whether the topology is reconciled, the versions, the
  parts of the topology with what each asks and reports, the variables that
  the Cluster sets, by name, and the upgrade as its stages (P12).
- The reads of the page, through the subscription of the list layout of the
  host (SPEC-0004, P19), with the Clusters and the templates of the providers
  that its classes name (P13), and those of the details of a class outside the
  namespaces of the page, through stores of its own (P14).
- The states that are not the happy one.
- The documents that this view changes, in the same pull request (kit,
  `docs/process.md`, "The loop"): DESIGN.md ("Navigation", "Words", "What the
  details never show"), ARCHITECTURE.md ("The models", "What no model types",
  the model of ClusterClass and what it does not type), ARCHITECTURE.md ("What
  it reads"), TESTING.md (the fixture sets that this view adds) and TRY-IT.md
  (the walk through this view on the demo), the README ("Supported APIs", the
  row of ClusterClass, and "Permissions"), and the pass of SPEC-0007 (its
  catalog, with the entries of this view).

Excluded, and where it goes:

- What a variable is set to, the default, the example, the entries of an
  enum, the rules of validation and the metadata blocks of the schema of a
  variable, the description of a patch, the text of its `enabledIf`, its
  JSON patches, and the handlers and the settings of an external patch:
  never read into a typed field and never shown (P1). The row of this view
  in the roadmap names the variables and the patches, and the maintainer
  decided on 2026-12-08 what the view shows of them beside their names: the
  members that are a boolean, a word of a closed set or a name alone. The
  description of a patch and every member that can hold any JSON stay out of
  M2, which the roadmap records with why (ROADMAP.md, "Changes of scope",
  2026-12-08; "Notes and deviations"), and no spec of the roadmap takes
  them. What SPEC-0024, the form that creates a Cluster from a class, needs
  of the schemas stays the rule of that spec.
- Every action on a class or on a topology: scaling a part through the
  topology (SPEC-0018), creating a Cluster from a class (SPEC-0024), and
  upgrading the version of a managed topology, with its plan and a preview
  (SPEC-0025). Changing a variable of a topology and a rebase of a Cluster
  onto another class are in no row of M3 (ROADMAP.md, M3): today the editor
  of the host does them (ROADMAP.md, "Out of scope"), and whether M3 gains an
  action for either is a point for the review of M2, on which nothing here
  rests ("Notes and deviations").
- A preview of what a change of a class or of a topology would do: no command
  of the release computes one (SPEC-0001, R4.105), and the view computes
  nothing of what the topology controller would do (P12): SPEC-0025.
- The control plane of a Cluster beyond its row among the parts of the
  topology, and the KubeadmControlPlaneTemplates as a kind: SPEC-0011.
- The KubeadmConfigTemplates as a kind: SPEC-0014.
- The health checks that a class sets, beyond naming that a part has one, and
  what a topology enables, disables or overrides of them for its control plane
  and for a MachineDeployment (cluster-types:639-642, 917-920), of which this
  view shows nothing: SPEC-0013.
- The ExtensionConfigs, and the handlers that a class names in its external
  patches and for its upgrade plan, beyond the name of the handler of the plan
  as text: SPEC-0015.
- The templates of a class as nodes of the tree of a Cluster, which SPEC-0005
  left to M2 (SPEC-0005, P8, the templates of a ClusterClass that only the
  class names): the details of the class show them (P8), and the tree gains no
  node.
- The events of a class and of a Cluster: SPEC-0017.
- A filter of the list by its state with buttons, as the overview has: the
  search on the words of the state columns is the filter by state of this list
  (P5), and the buttons of the overview stay (SPEC-0006, P7).

## The host and the project, as read

What a ClusterClass and a managed topology carry, as the facts of SPEC-0001
record it, with the lines of the sources where this spec needs more than
SPEC-0001 holds:

1. **The kind.** ClusterClass is in `cluster.x-k8s.io`, namespaced, served at
   `v1beta1`, deprecated, and `v1beta2`, the storage version; its short name is
   `cc`; it has the `status` subresource (crd:9-19, 26-27, 2731-2734, 2749,
   5517-5520; types:69-71). Its printer columns at `v1beta2` are Paused, at
   priority 10, Variables Ready and Age (crd:2735-2748; types:72-74). The
   webhooks refuse creating or updating a class with the gate `ClusterTopology`
   off, and its controller does not run (SPEC-0001, R1.23); the gate is off by
   default at `v1.14.4` (feature/feature.go:107) and on by default at
   `v1.15.0-beta.1` (SPEC-0001, R1.29); the view reads no gate, and follows the
   objects that exist (SPEC-0001, A10).
2. **The templates it names.** `spec.infrastructure.templateRef`,
   `spec.controlPlane.templateRef`,
   `spec.controlPlane.machineInfrastructure.templateRef`, which is optional,
   and, for each class of workers, `bootstrap.templateRef` and
   `infrastructure.templateRef` (types:157-160, 181, 190, 455, 460, 787, 792,
   1524-1555). Each is a `ClusterClassTemplateReference`, `kind`, `name` and
   `apiVersion`, all three required, with no namespace: the template is in the
   namespace of the class (types:1559-1582; SPEC-0001, R1.18, R3.13). The
   controller adds to each template a non-controller owner reference to the
   class (SPEC-0001, R3.13). A health check of a class names a remediation
   template by a reference of a type of its own, which carries a version too
   (types:328, 634; SPEC-0001, R1.18). The objects that a topology makes
   from these templates are named after the Cluster and owned by it, so the
   templates of the class itself belong to no Cluster (SPEC-0001, R3.10, R3.13).
3. **What it sets for each part.** For the control plane: the metadata of the
   control plane and of its Machines, a health check, `naming.template`, the
   template of the name of the control plane object, the three limits of a
   deletion, taints and readiness gates (types:168-237, 357-379, 384-395). For
   each MachineDeployment class, named by `class`: the same, its
   `naming.template` being the template of the name of the MachineDeployment
   (types:693-707), and a failure domain, `minReadySeconds`, the order of a
   deletion and the strategy of a rollout (types:438-525, 663-690, 712-765).
   For each MachinePool class: failure domains, `naming.template`, the
   template of the name of the MachinePool, the three limits, taints and
   `minReadySeconds`, and no health check and no readiness gates, which its
   type lacks (types:770-836, 841-880). A class has no field for the names of
   the Machines: those follow `spec.machineNaming.template` of a
   MachineDeployment and of a MachineSet
   (api/core/v1beta2/machinedeployment_types.go:279-282), which a class does
   not set and a MachinePool lacks (SPEC-0010, P2). For the infrastructure
   cluster: the template of the name of its object (types:162-164, 400-411).
   For the Cluster:
   `spec.availabilityGates`, which the list of a Cluster overrides when it has
   one of its own (types:95-104; SPEC-0001, R2.21).
4. **The versions it allows.** `spec.kubernetesVersions`, the versions that a
   Cluster of the class may ask, ordered from the older to the newer, with at
   least one version for each minor between the first and the last
   (types:143-153); with the list set, the webhook of the Cluster refuses a
   version of the topology that is not one of them
   (core/webhooks/admission/cluster.go:925-941), and checks no ceiling on the
   step of an upgrade, as it does not when the class names an extension for its
   upgrade plan, `spec.upgrade.external.generateUpgradePlanExtension`
   (core/webhooks/admission/cluster.go:400-401; types:1332-1345; SPEC-0001,
   R3.14).
5. **The variables and the patches, and what they can hold.** A variable of a
   class is `name`, `required`, a deprecated metadata block and a `schema`
   (types:885-910), whose `openAPIV3Schema` holds, among its members, a
   `description`, an `example`, a `type` of six words, an `enum`, a `default`,
   validation rules with their messages and a metadata block (types:947-962,
   1089-1107); the example, the entries of the enum and the default are any
   JSON (types:956, 1089, 1094). A patch is `name`, a `description`, an
   `enabledIf`, which is a Go template, and either `definitions` or `external`
   (types:1293-1327). A definition is a selector of templates, by `apiVersion`,
   `kind` and the parts that it matches, and a list of JSON patches, each `op`,
   `path` and a `value`, any JSON, or a `valueFrom`, a variable or a Go
   template (types:1349-1361, 1369-1438, 1442-1492); an external patch names up
   to three handlers and carries `settings`, a map of strings
   (types:1497-1520). The patches apply in the order of the list
   (types:130-137). The class of the fixtures writes, through a patch, a file
   with its content into its KubeadmControlPlaneTemplate
   (`integration/fixtures/upgrading/clusterclass.yaml:140-163`): a patch carries
   the fields that SPEC-0001, A3 never shows, and whatever a user writes.
6. **The status of a class.** `status.conditions`, `status.variables`,
   `status.observedGeneration` and a deprecated block (types:1613-1635).
   `status.variables` holds one entry for each variable name, with
   `definitionsConflict` and its `definitions`, each with `from`, `inline` or
   the name of a patch, `required` and the whole schema again (types:1658-1705;
   api/core/v1beta2/common_types.go:207-209; SPEC-0001, R2.35). The controller
   takes the variables of the spec as `inline` and, with the gate `RuntimeSDK`,
   those that the handler of each external patch returns, under the name of
   the patch (class-controller:283-334), sorts the entries by name
   (class-controller:342-352), and marks a name whose definitions differ, in
   `required`, in the schema or in the metadata (class-controller:394-400). A
   call that fails returns before the entries are written again, so the status
   keeps the old ones (class-controller:335-340; SPEC-0001, R2.35); a conflict
   is found after they are written, and fails the discovery with the names of
   the variables in conflict in its error (class-controller:354-365). Both
   failures end in the one `False` of `VariablesReady` (fact 7), and a
   reconcile that returns an error does not write `status.observedGeneration`
   (class-controller:134-135, 149-153): the status of a class whose discovery
   failed holds the entries of that discovery after a conflict, and those of
   an earlier one after a call that failed.
7. **Its conditions.** A closed set of three (SPEC-0001, R2.33; types:33-61):
   `VariablesReady`, positive, `True` `VariablesReady` or `False`
   `VariableDiscoveryFailed` with the error of the discovery as its message,
   the names of the variables in conflict among it (class-status:87-110; fact
   6); `RefVersionsUpToDate`, positive, `True`, `False`
   `RefVersionsNotUpToDate` with a line for each template reference that is not
   at the latest version of its kind, or `Unknown` `InternalError`
   (class-status:36-85); and `Paused`, negative. At `v1beta1` the first was
   named `VariablesReconciled`, which the deprecated block of the status still
   holds (class-status:89-91, 104;
   `integration/fixtures/upgrading/clusterclass.yaml:282-290`): the view reads
   the conditions of `v1beta2` alone. A class has no summary: it counts as
   reconciled when `status.observedGeneration` equals `metadata.generation` and
   `VariablesReady` exists and is not `False` (SPEC-0001, R2.34), and it has no
   finalizer (SPEC-0001, R2.36).
8. **The Clusters of a class.** A Cluster names its class in
   `spec.topology.classRef.name` and `classRef.namespace`, the namespace of the
   Cluster when empty, so a class can be used from another namespace
   (cluster-types:561, 595-615; SPEC-0001, R3.12). Nothing on the class points
   back: the project finds them through an index in memory, keyed
   `<namespace>/<name>` (util/index/cluster.go:30-36, 51-66), with which the
   webhook of the class refuses its deletion while a Cluster uses it
   (core/webhooks/admission/clusterclass.go:74-88, 355-367; SPEC-0001, R2.36).
   Inference, of SPEC-0001, R3.12: a view finds the Clusters of a class only by
   listing Clusters and matching the name and the effective namespace.
9. **The topology of a Cluster.** `spec.topology` holds `classRef`, `version`,
   `controlPlane`, `workers` and `variables` (cluster-types:561-586). The
   control plane of a topology sets, among its fields, `replicas` and
   `variables.overrides` (cluster-types:620-683); each entry of
   `workers.machineDeployments` and of `workers.machinePools` has a `name`, a
   `class`, `replicas` and `variables.overrides`, and its own metadata
   (cluster-types:859-874, 879-972, 1226-1298). A variable of a topology, and
   an override, is `name` and `value`, any JSON (cluster-types:1327-1342,
   1347-1378). The webhook of the Cluster adds the `v` to the version and
   fills the variables and their overrides from the definitions of the status
   of the class (SPEC-0001, R2.96), and a `replicas` that the topology leaves
   unset is not
   written on the object (SPEC-0001, R2.102, R4.51). The objects that a
   topology makes carry `topology.cluster.x-k8s.io/owned`, and a
   MachineDeployment and a MachinePool the name of their entry, in
   `topology.cluster.x-k8s.io/deployment-name` and
   `topology.cluster.x-k8s.io/pool-name` (SPEC-0001, R3.9).
10. **`TopologyReconciled`.** Written by the topology controller on a Cluster
    with a topology alone, also while the Cluster is paused (SPEC-0001, R2.4,
    R2.19). Its reasons are a closed set, checked in this order (SPEC-0001,
    R2.23; topology-status:85-337): `False` `Paused` (topology-status:86-110);
    `False` `ReconcileFailed`, with the error as its message
    (topology-status:114-132); `False` `Deleting` (topology-status:134-155);
    `False` `ClusterClassNotReconciled` (topology-status:157-178), which
    SPEC-0001, R2.24 infers is not reached in practice, since the reconcile
    fails before it with a message about the class; `False` `ClusterCreating`,
    while a hook holds the creation (topology-status:180-198); `False`
    `ClusterUpgrading`, `MachineDeploymentsUpgradeDeferred` or
    `MachinePoolsUpgradeDeferred` (topology-status:212-321); else `True`
    `ReconcileSucceeded` (topology-status:326-337).
11. **What the message of an upgrade says.** Its first line names the version
    asked (topology-status:228); then, each on a line of its own: the hooks
    that block (topology-status:241-243); the control plane, upgrading to a
    version, with the versions that follow, or pending an upgrade to the
    versions of its plan (topology-status:246-250); the MachineDeployments
    upgrading, those pending, those deferred by an annotation, and those whose
    creation waits for the control plane (topology-status:254-278); and the
    MachinePools the same (topology-status:281-307). Each list of names holds
    three names at most, and then how many more (topology-status:380-389), and
    the names are those of the objects, but for a creation that waits, which
    names the entries of the topology (desired:1106, 1121-1125, 1167). So the
    message does not say the state of every part of a topology of more than
    three. The two deferred reasons are set only when no hook blocks, the
    control plane neither starts nor runs an upgrade, and no part of that kind
    is upgrading or pending (topology-status:267-271, 295-300).
12. **The order of an upgrade.** The control plane first. The controller keeps
    the version of the control plane while it is provisioning (desired:569-572)
    or upgrading (desired:583-596), until the hooks after the upgrade of the
    control plane and before that of the workers have answered
    (desired:600-622), while the workers must first reach its version
    (desired:629-636) or are upgrading (desired:641-643), and until the hook
    after the upgrade of the workers has answered (desired:650-662); then, if
    its version is not the one asked (desired:668-670), after the hook before
    the upgrade of the Cluster (desired:673-690), it takes the first version of
    its plan
    (desired:696-699), once the hook before the upgrade of the control plane
    has answered (desired:701-709). A MachineDeployment of the topology that
    is not at the version asked keeps its version in six cases, tested in this
    order: its entry is deferred by an annotation (desired:1121-1125); the hook
    after the upgrade of the control plane blocks (desired:1128-1131); the hook
    before the upgrade of the workers blocks (desired:1134-1137); as many
    MachineDeployments are upgrading as the Cluster allows at once
    (desired:1140-1143); the control plane is neither stable nor waiting for
    the workers to upgrade (desired:1148-1151);
    or it is already at the first version of the plan of the workers, and
    waits for the control plane (desired:1162-1165). Otherwise it takes the
    first version of that plan (desired:1167-1169). An entry whose object is
    at the version asked returns before every one of these tests, the one of
    the deferral among them (desired:1116-1118). A MachinePool follows the
    same tests, each on the state of its own kind alone (desired:1446-1499):
    none of them reads whether a MachineDeployment is upgrading or pending, so
    the two kinds of workers advance side by side, each over its entries in
    the order of the topology (desired:820, 1217) and under its own count, and
    a MachinePool does not wait for the MachineDeployments. The one sentence
    of the release that puts the MachinePools after the MachineDeployments is
    a comment on the plan that the status keeps (topology-status:63-64), which
    no test of the version of a part bears out. A new part is not created
    while the control plane is not stable or one of those two hooks blocks
    (desired:1105, 1106, 1435, 1436). An entry is deferred when its metadata,
    in the topology of the Cluster, carries `topology.cluster.x-k8s.io/defer-upgrade`, or
    `topology.cluster.x-k8s.io/hold-upgrade-sequence`, or when an entry before
    it in the list carries the second (desired:1185-1212;
    api/core/v1beta2/common_types.go:43-61): the test of each kind goes over
    the entries of its own kind alone, `workers.machineDeployments` for a
    MachineDeployment and `workers.machinePools` for a MachinePool
    (desired:1196-1208, 1526-1538), so an entry that carries the second holds
    itself and the entries after it of its kind, and no entry of the other
    kind by this test. The Cluster sets how many MachineDeployments, and how
    many MachinePools, upgrade at once, each kind counted apart, with
    `topology.cluster.x-k8s.io/upgrade-concurrency`, an annotation of its own
    metadata, whose value both kinds take, one of each kind at once without it
    (exp/topology/scope/scope.go:47-54); the comment of the annotation names
    the MachineDeployments alone (api/core/v1beta2/common_types.go:63-65). How
    the project
    tells that a part is upgrading, which the tests above read: a control
    plane, by its contract, when `spec.version` is above an entry of
    `status.versions` (internal/contract/controlplane.go:303-330), or above
    `status.version` when the list is absent or empty (SPEC-0003, "Activity",
    the row Upgrading of a KubeadmControlPlane and of a control plane through
    the contract); a MachineDeployment, when one of its Machines has another
    `spec.version`, or a kubelet that reports another, read from the Machines
    and not from `status.versions` of the MachineDeployment, so as not to
    depend on a status that is not up to date
    (internal/topology/check/upgrade.go:34-66); and a MachinePool, when the
    kubelet of one of the Nodes that its `status.nodeRefs` name reports a
    version other than its `spec.template.spec.version`: the function gets
    each of those Nodes and lists no Machine, though its comment says Machines
    (internal/topology/check/upgrade.go:68-88).
13. **What the status keeps of an upgrade.** `status.controlPlane.upgradePlan`
    and `status.workers.upgradePlan`, the versions still to apply to the
    control plane and to the workers, written again by every reconcile that
    computes the plan and kept as they were by one that does not; the plan of
    the workers is that of the MachinePools when both kinds have one
    (cluster-types:1563-1574, 1607-1618; topology-status:46-72; SPEC-0001,
    R2.14, R4.106). The plan comes from the extension that the class names
    for its upgrade plan, else from the versions that the class lists, else it
    is one minor at most (desired:126-131). The last two leave the plan of
    the workers empty (exp/topology/desiredstate/upgrade_plan.go:331, 358),
    and an empty one is defaulted to the version asked alone, with a version
    before it only at each third minor of the way, so only in an upgrade of
    more than three minors (exp/topology/desiredstate/upgrade_plan.go:216-232);
    an extension may return a plan of the workers of its own
    (exp/topology/desiredstate/upgrade_plan.go:449, 486-495), and both kinds
    of workers take the one plan
    (exp/topology/desiredstate/upgrade_plan.go:129-134). So the workers of an
    upgrade of two or three minors take no version before the one asked,
    unless an extension plans one for them, and the control plane waits for
    the workers only when the first version of their plan is the one that it
    is at (desired:629-636). The annotation
    `topology.internal.cluster.x-k8s.io/upgrade-step` on the Cluster, the
    version of the control plane of the step in progress, set only during an
    upgrade: the controller copies into it the version that the control plane
    asks, and removes it when no upgrade is on
    (api/core/v1beta2/common_types.go:39-41; desired:775-783). The
    lifecycle hooks still to call, in the annotation
    `runtime.cluster.x-k8s.io/pending-hooks`
    (api/runtime/v1beta2/extensionconfig_types.go:314-317; SPEC-0001, R3.22),
    which the details of a Cluster show today (SPEC-0004, "The details", 5).
14. **A change of class.** The webhook of the Cluster, when the class of a
    topology changes, reads the old class and refuses the change when the two
    are not compatible (core/webhooks/admission/cluster.go:406-425); the
    webhook of the class refuses a change that is not compatible with the class
    as it was, and one that removes a class of workers that a Cluster uses
    (core/webhooks/admission/clusterclass.go:141-142, 265, 289). The book calls
    the first a rebase ("Changing a ClusterClass", "Rebase"; "Operating a
    managed Cluster", "Rebase a Cluster"). Both are writes, and none is in this
    view.
15. **`clusterctl`.** No command of the release plans or previews a change of
    topology: `alpha` holds `rollout` alone (cmd/clusterctl/cmd/alpha.go:30-35;
    SPEC-0001, R4.105). `clusterctl describe cluster` reads no ClusterClass, and
    shows of a topology the version on the row of its Cluster (SPEC-0001,
    R4.25, R4.31).
16. **What the next minor changes.** At `v1.15.0-beta.1` a class may give, in
    the place of a `templateRef`, a `template` of `apiVersion` and `kind`
    alone, behind the gate `ClusterClassInlineTemplates`
    (cluster-api-v1.15.0-beta.1:api/core/v1beta2/clusterclass_types.go:156-165,
    1671-1687), and an entry of the workers of a topology may set a `version`
    of its own, behind the gate `ClusterTopologyWorkerVersionPinning`
    (cluster-api-v1.15.0-beta.1:api/core/v1beta2/cluster_types.go:930, 1307);
    both gates are off by default (SPEC-0001, R1.29).
17. **What the extension holds today.** The model of the context types, of a
    class, `spec.availabilityGates`, `status.conditions` and
    `status.observedGeneration` (`src/common/status/types.ts:146-156`;
    `src/renderer/api/context/context-models.ts:221-244`). The status model
    sums a class up from `VariablesReady`, Degraded from `RefVersionsUpToDate`,
    with the mark Older generation of SPEC-0003, P8
    (`src/common/status/cluster-class.ts:26-46`). One function reads the names
    of the variables of a Cluster and of the variables and the patches of a
    class (`src/common/views/variable-names.ts:37-49`), and the check of Safety
    finds the names `variables`, `overrides` and `patches` in no other module,
    read or declared, and, in that module, no `value`, `description`,
    `enabledIf`, `definitions` or `external`
    (`src/renderer/read-only.test.ts:73-86`; SPEC-0005, "Notes and deviations",
    the names of the variables and of the patches). The details of a Cluster
    show, of its topology, the class, the version, the replicas that it sets,
    its parts with their class, the names of its variables and the pending
    hooks (`src/common/views/cluster-details.ts:710-730, 881-908`). The tree of
    a Cluster shows its class as one node, whose details name its variables and
    its patches (SPEC-0005, P17, P20). The page of the Clusters reads the
    ClusterClasses of the namespaces of the filter already, as the context of
    its Clusters (`src/renderer/reads/page-stores.ts:59`; SPEC-0004, P19), and
    the overview counts them by health (SPEC-0006, "The numbers").
18. **What the host shows of a class.** The details of the host show the
    metadata, the printer columns of the definition, the conditions painted by
    their status, and the events (SPEC-0001, R7.3 to R7.6); their menu holds
    the actions of the host, which the views of the extension never open for
    an object of Cluster API (SPEC-0001, A7).

## Design

### A list with its details, and a section made fuller, and why

The task comes first (kit, `docs/design.md`, "Start from the tasks"). An
operator who runs clusters with managed topologies comes to the classes and to
the topologies with these questions, in this order:

1. **Which classes exist, and which Clusters use each**: across the namespaces
   they chose, and for a class that they are about to change, how many
   Clusters the change reaches.
2. **Is a class reconciled, and are its variables consistent**: the health of
   the class, and, when its discovery fails, why, in the words of the project,
   which name the variables in conflict (fact 6, fact 7).
3. **What a class is made of**: the templates that it names, what it sets for
   the control plane and for each class of workers, the versions that it
   allows, which variables it defines and which patches it has, by name,
   with whether a variable is required, of which type and where it is
   defined, and what a patch applies to.
4. **For a Cluster with a managed topology, is the topology reconciled, and if
   not what holds it**: the reason and the message of `TopologyReconciled`
   (fact 10, fact 11).
5. **Which version it asks, how far an upgrade has gone, and what is next**:
   the control plane, then each part of the workers, with the versions still to
   apply (fact 12, fact 13).
6. **Which variables the Cluster sets**, by name, and for which part it
   overrides one.

A list is the shape of the first two, across classes, and its details the
shape of the third. The last three are questions about one Cluster: their
place is the details of that Cluster, where its Topology section already
answers a part of them (fact 17), and not a list of topologies, which would
show the Clusters a second time (P2). Both the list and the details are the
components of the host (kit, `docs/design.md`, "Lists", "Details"), so the
view is standard.

What the view shows, point by point, with what the host shows of any custom
resource (SPEC-0001, R7.3 to R7.6) and what `clusterctl` shows (fact 15):

1. **The health of a class in the words of the project**: `VariablesReady`
   sums it up, `RefVersionsUpToDate` degrades it, and an older generation is a
   mark that says what it means for its Clusters (SPEC-0003, the rule of
   ClusterClass, P8). The host shows the status of `VariablesReady` as a
   column (fact 1); `clusterctl` shows nothing of a class (fact 15).
2. **The Clusters of a class**, counted by their health, with the versions
   that they ask, how many of their topologies are reconciled and why the
   others are not, and one door to their list (fact 8, fact 10). Neither the
   host nor `clusterctl` shows them.
3. **The templates of a class as references**, each by the rule of its kind
   (P8), and what the class sets for each part, in the words that the details
   of the objects made from it use (SPEC-0010, P2).
4. **The versions that a class allows** (fact 4).
5. **The variables and the patches, by name**, each with the members that
   are a boolean, a word of a closed set or a name, and nothing of what they
   hold (P1, P16).
6. **The topology of a Cluster as its state**: reconciled or not and why, the
   class with its health, the version asked, each part with the version that it
   asks and those that it reports, and the upgrade as its stages (P11, P12).
   The host paints `TopologyReconciled` `False` as an error whatever its reason
   (SPEC-0001, R7.6); `clusterctl describe cluster` shows the version on the
   row of the Cluster (fact 15).
7. **The conditions with their weight** (SPEC-0003, H3), and **every refusal
   said as one** (kit, `docs/design.md`, "States that are not the happy one").

A sketch of the details of a class that two Clusters use, with the names of a
fixture and with the messages left out:

```text
ClusterClass: quick-start                                         [copy] [x]
  (the metadata of the host)
Status
  Health          [Healthy] on VariablesReady
  Activities      Idle
  VariablesReady  True  VariablesReady  since 10:04, 3h
Clusters
  Use it          2 Clusters: 1 Degraded, 1 Healthy          (the Clusters)
                  counted in the namespaces default, team-a
  Versions asked  v1.37.0: 1, v1.36.4: 1
  Topology        1 reconciled; 1 not: ClusterUpgrading 1
Kubernetes versions
  Allowed         v1.35.2, v1.36.4, v1.37.0
Infrastructure
  Template        DevClusterTemplate quick-start-cluster           (the host)
Control plane
  Template        KubeadmControlPlaneTemplate quick-start-control-plane
                                                         (the control planes)
  Machines        DevMachineTemplate quick-start-control-plane     (the host)
  Health check    2 Node conditions, 2 Machine conditions
Workers
  MachineDeployment class default-worker
    Bootstrap     KubeadmConfigTemplate quick-start-default-worker-...
    Machines      DevMachineTemplate quick-start-default-worker-machinetemplate
    Used by       2 MachineDeployments of 2 Clusters
  MachinePool class default-worker
    ...
Variables
  Name                 Required  Type    Defined by  Conflict
  imageRepository      Yes       string  inline      No
  etcdImageTag         Yes       string  inline      No
  (one row for each name; the cells of this sketch are made up)
  Their descriptions, their defaults and what a Cluster sets them to are not
  read.
Patches           in the order in which they apply
  Name                 Form    Enabled      Applies to
  imageRepository      inline  always       KubeadmControlPlaneTemplate (...):
                                            control plane
  customImage          inline  conditional  DevMachineTemplate (...):
                                            MachineDeployment classes
                                            default-worker
  (one row for each patch; the cells of this sketch are made up)
  What a patch writes, its description and the text of its condition are not
  read.
Conditions        [Ok] VariablesReady ... [Ok] RefVersionsUpToDate ...
                  [At rest] Paused ...
```

The Topology section of the details of a Cluster, while its control plane
upgrades, with the names of the set `upgrading`:

```text
Topology
  Class           quick-start  [Healthy]                             (the tree)
  Reconciled      No, ClusterUpgrading, since 23:59, 2m
                  (the lines of the condition, nested)
  Version asked   v1.37.0
  Upgrade         Upgrading, 2m
    Still to apply  control plane: none; workers: v1.37.0
    Step            control plane at v1.37.0
    Pending hooks   none
  Parts
    KubeadmControlPlane ...-52g8b   N/A   replicas 1   in progress
                              wanted v1.37.0, reported v1.36.4: 1, v1.37.0: 1
    MachineDeployment md-0          default-worker   replicas 1   not yet
                                    v1.36.4
  Variables       imageRepository, etcdImageTag, coreDNSImageTag
                  Not set: podSecurityStandard
```

### The rule of the variables and of the patches

This rule comes before the others, since it shapes the model, the reads and
every section that names a variable or a patch.

**P1.** Proposed, with what the maintainer decided on 2026-12-08 of the
members beside the names, and the two readings of that decision that the
maintainer confirmed the same day ("Notes and deviations"): the view reads
and shows,
of a variable and of a patch, its name and, beside it, the members that are
a boolean, a word of a closed set or a name alone, and never free text or
any JSON. In full:

- Of a class: the names of `spec.variables`, the names of `status.variables`,
  and the names of `spec.patches`, in the order of the list (fact 5, fact 6).
  A name that the status holds and the spec does not is shown apart, under
  one of two headings. "Discovered", only while the status is the one that the
  last discovery wrote: `conditionsOf` gives `VariablesReady` as `True` and the
  model gives the class no mark Older generation (SPEC-0003, P8). Inference:
  such a name then comes from an external patch, the one other source of the
  entries of the controller (fact 6). Otherwise "In the status alone", with
  words that say what the view knows and no cause: "VariablesReady is not
  True, or the status is older than the spec: a name here comes from an
  external patch, or is one that the spec no longer defines." Both failures
  of a discovery land here, and the view cannot tell them apart: after a call
  that failed, the controller returns before it writes the entries, so the
  status keeps those of an earlier discovery, and a name may be one that the
  spec no longer defines (class-controller:335-340; SPEC-0001, R2.35); after
  a conflict, the controller has written the entries of the discovery that
  just ran and only then fails, so a name is one that an external patch
  defines now, among them the names in conflict that only patches define,
  which the message of `VariablesReady` names (class-controller:342-352,
  354-365; class-status:87-101). So the words never say that the controller
  has not written the status again, which is false after a conflict. The view
  tells the names from the two lists alone, and which heading holds from the
  model; it reads no text of the message to decide either.
- Of a Cluster: the names of `spec.topology.variables`, and, for the control
  plane and for each entry of the workers of its topology, the names of
  `variables.overrides` (fact 9); and, once the view read its class, which
  names of the class the Cluster does not set, against the union of the names
  of the spec and of the status of the class, since the webhook of the Cluster
  fills the variables from the status (SPEC-0001, R2.96), which the row says.
- Beside the names, as the maintainer decided on 2026-12-08, the members
  that are booleans, enumerations or names alone. Of a variable of a class:
  `required`, a boolean (types:892-897); the `type` of its schema,
  `schema.openAPIV3Schema.type`, one of six words, `object`, `array`,
  `string`, `integer`, `number` and `boolean` (types:958-962), shown only
  when it is one of the six; and, from its entry of the status,
  `definitionsConflict`, a boolean, and, of each of its definitions there,
  `from`, which is `inline` or the name of a patch, with the `required` and
  the `type` of that definition, the same two members (types:1658-1705). For
  a variable that the status of the class alone holds, the `required` and
  the `type` that the view shows are read from its definitions in the
  status, as the maintainer confirmed on 2026-12-08, the second of the two
  readings (P16). Of a patch: whether it has an `enabledIf`, a boolean that the view makes of
  its presence, never its text (types:1306-1314); whether it is inline or
  external, from which of `definitions` and `external` it has, of the second
  its presence alone (types:1316-1327); and, of the selector of each
  definition of an inline patch, its `apiVersion`, its `kind` and the parts
  that it matches, `matchResources` with the booleans `controlPlane` and
  `infrastructureCluster` and the names of the worker classes that it
  writes in `machineDeploymentClass.names` and in `machinePoolClass.names`,
  patterns among them, as the maintainer confirmed on 2026-12-08, the first
  of the two readings (types:1349-1438). An entry of those names is the name
  of a class, or a pattern with one `*` at most, at its start or at its end:
  `*` matches every class of its kind, `<prefix>*` every class whose name
  begins with the prefix and `*<suffix>` every class whose name ends with
  the suffix
  (core/reconcilers/topology/cluster/patches/inline/json_patch_generator.go:178-189,
  210; core/webhooks/admission/patch_validation.go:208-220, 254, 284-309).
  The view shows each entry as it is written, and says what a pattern
  matches in its tooltip (P16).
- Never read into a typed field, never shown, logged or searched, under that
  decision: the `value` of a variable of a Cluster and of an override
  (cluster-types:1342); of a variable of a class, in the spec and in the
  status alike, the deprecated metadata block and every member of its
  `schema` but that `type`, the `description`, the `default`, the `example`,
  the entries of the `enum`, the rules of validation and the metadata block
  among them (types:897-910, 947-962, 1089-1107, 1692-1705); of a patch, its
  `description`, which is free text, the text of its `enabledIf`, the JSON
  patches of its definitions, and, of its `external`, the handlers and the
  `settings` (types:1300-1304, 1349-1361, 1442-1492, 1497-1520). None of
  the members that show is searched: the search of the list keeps to the
  words of P5.

The view has no fact that would let it tell a harmless text from one that
holds a credential: the value, the default, the example and the entries of an
enum are any JSON, a JSON patch carries a value or a Go template that can hold
the content of a file, as the class of the fixtures shows, the description of
a patch and the text of an `enabledIf` are what a user writes, and the
settings of an external patch are a map of strings (fact 5). A boolean, a
word of a closed set and a name cannot hold one, which is the line that the
decision draws. So the rule that the tree follows since M1, a name and
nothing else (SPEC-0005, P20, and its note on the names of the variables and
of the patches; DESIGN.md, "What the details never show"; ARCHITECTURE.md, "What
no model types"), is extended to the two lists of names that the tree does not
read,
the status of a class and the overrides of a topology, and to those members,
and to nothing else ("Changes to the approved specs"). The questions of the
task that ask more than these are answered by what the project writes
elsewhere: whether the variables
of a class are consistent, by `VariablesReady` and its message, which names the
variables in conflict (fact 7); whether what a Cluster sets is valid, by the
webhook of the Cluster, which defaults and validates the variables of a
topology against the definitions of the class when it admits the Cluster
(SPEC-0001, R2.96; core/webhooks/admission/cluster.go:771-775), and by
`TopologyReconciled` (fact 10).

How the rule is held, in the code and in its check:

- No model types these fields. The model of a ClusterClass leaves out
  `variables` and `patches` of its spec and `variables` of its status, and
  declares no interface for the structs that only they reach ("The model of a
  ClusterClass"); the model of a Cluster keeps leaving out the variables of its
  topology and of its parts (SPEC-0005, "Notes and deviations"). The model
  types none of the members that the decision lets the view show either. A
  type of them would declare `variables` or `patches` in the model, the two
  names that the check finds in one module alone, and it would be an
  interface with some fields of its Go struct and not the others, which
  nothing would then keep from growing: the one module returns them as plain
  data of a shape of its own.
- One module reads them, `src/common/views/variable-names.ts`, which keeps
  its name and stays the one module that names these fields. It gains the
  names of the status of a class, those of the overrides of a topology and
  the members of the decision, and returns booleans and names alone, under
  keys that the check does not take for a read (fact 17). For each variable
  of a class: its name; whether the spec defines it; `required`, a boolean
  or nothing; `type`, one of the six words or nothing; `conflict`, a
  boolean, or nothing when the status has no entry of the name; and its
  definitions of the status, each with `from`, `required` and `type`. For
  each patch: its name; `conditional`, a boolean, true when the patch has an
  `enabledIf`; `form`, `inline`, `external` or nothing; and, for an inline
  patch, its selectors, each with the `apiVersion`, the `kind`, the booleans
  `controlPlane` and `infrastructureCluster` and the two lists of the names
  of classes. It returns no text of a member that it reads for its presence:
  `enabledIf` and `external` become a boolean in the expression that reads
  them.
- The check of Safety, `src/renderer/read-only.test.ts`, keeps its first
  half and changes its second. It still finds `variables`, `overrides` and
  `patches` in no other module of the view, read or declared; the model of
  this spec is a new module of the folders that it reads, so a type that
  declared `variables` or `patches` there fails it. In `variable-names.ts` it
  fails today on five words alone, `value`, `description`, `enabledIf`,
  `definitions` and `external` (`src/renderer/read-only.test.ts:86`; fact 17),
  which is not P1 as written: a read of any member of a `schema`, its
  `default` among them, and of a deprecated metadata block passes it, and
  three of the five words, `enabledIf`, `definitions` and `external`, are
  now on the way to what the view shows. So the check of that module
  turns from the words that it may not name into a closed list of the names
  that it may read. The check is a set of regular expressions over the code
  of the whole module, its comments left out
  (`src/renderer/read-only.test.ts:73-86, 255-257, 298-302`), and cannot tell
  a member of an entry from a member of anything else. Of the four forms in
  which it matches a name today (`src/renderer/read-only.test.ts:76-79`), two
  are a read of a member, a name after a `.` or a `?.` and a name inside an
  index by a text. The other two, a name before a `:` and a name between a
  brace or a comma and a comma, a brace or an equals sign, also match what is
  no read: in the module as it is, the type annotations `NONE: VariableNames`,
  `list: unknown` and `object: KubeObjectData`, the label `default:` of its
  switch, the imports `fieldsOf`, `groupOf`, `listOf`, `textOf` and
  `KubeObjectData`, and the keys `variableNames` and `patchNames` of what it
  returns (`src/common/views/variable-names.ts:14, 16, 20-21, 24, 27, 37,
  43-46`). A closed list over the four forms would fail on the module of
  today, or would hold `default` and let a read of the `default` of a schema
  through, the member that this rule forbids first. So the closed list holds
  for three things alone: a name after a `.` or a `?.`; a name inside an
  index by a text; and a key of a destructuring pattern of an object, a
  pattern between braces on the left of a declaration or in the place of a
  parameter, of which the module has none today. It holds, and this is the
  whole list: the fields on the way to the lists, `apiVersion`, `kind`,
  `spec`, `status`, `topology`, `controlPlane`, `workers`,
  `machineDeployments`, `machinePools`, `variables`, `overrides` and
  `patches`; `name`, of an entry; the members of a variable that the
  decision names, `required`, `schema`, `openAPIV3Schema`, `type`,
  `definitionsConflict`, `definitions` and `from`; the members of a patch
  that it names, `enabledIf`, `definitions`, `external`, `selector`,
  `matchResources`, `infrastructureCluster`, `machineDeploymentClass`,
  `machinePoolClass` and `names`, with `apiVersion`, `kind` and
  `controlPlane`, which the list holds already; and the methods of the
  language that its code calls on a value, which the test lists as the
  module names them, `flatMap` today
  (`src/common/views/variable-names.ts:28-29`). The list gains those members
  and no other. The two readings that the maintainer confirmed read nothing
  beyond it: the names of the worker classes, patterns among them, are the
  values of `names`, and the `required` and the `type` of a definition of
  the status are read through `definitions`, `required`, `schema`,
  `openAPIV3Schema` and `type`. Any name in one of those three places that is not in the
  list fails the check: a read of `default`, of `description`, of `example`,
  of `enum`, of `value`, of `jsonPatches`, of `valueFrom`, of `settings` or
  of a handler of an external patch fails it without being listed, and so
  does a member that a later release adds; none of them is in any list. A
  list of names cannot tell a member read for its presence from one read for
  its text, so `enabledIf` and `external`, which the list holds, are held by
  the second proof of "Safety" too: their texts are among the marked texts
  of the fixture, and what the module returns holds none of them. Every other
  match of the last two forms is one of four
  constructs, which the check tells by the construct and never by a name of
  a list: the type annotation of a parameter or of a constant; a label of a
  switch, `case` or `default`; an import; and a key of the object that the
  module returns, or of the interface that types it. The check leaves those
  four out of what it reads for names, each by an expression of its own for
  the construct; whatever is then left of the last two forms fails the
  check, unless it is a key of a destructuring pattern that the list holds,
  so that no form of a read goes unchecked. The new
  reads are `status.variables[].name`, `variables.overrides[].name` and the
  members above, whose names the list holds.

What the view shows beside a name is the decision of the maintainer of
2026-12-08, recorded under "Notes and deviations" with what stays out of
M2; the tables that show it are P16. What SPEC-0024 needs of the schemas for
its form stays the rule of that spec.

### What the view reads

| Kind                                                            | Version                              | Where                                                                                             | For                                                                                                                                                                                         | Facts                            |
| --------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| ClusterClass                                                    | `v1beta2`                            | The namespaces of the filter (SPEC-0004, P19); the namespace of a class opened outside them (P14) | The rows and the details                                                                                                                                                                    | SPEC-0001, R2.33 to R2.36        |
| Cluster                                                         | `v1beta2`                            | The same                                                                                          | The Clusters that use a class, their health and the version that each asks; which worker classes and which variables they use, by name (P1, P4)                                             | fact 8, fact 9                   |
| The templates of the providers that the classes name            | The version that the reference names | The namespaces of the filter, or the namespace of the class of P14                                | The targets of the links of the details, so that a link opens an object that is there (SPEC-0004, P18; P13); a KubeadmControlPlaneTemplate and a KubeadmConfigTemplate are never read (P8)  | fact 2                           |
| The Deployments of the providers, and the kinds of the operator | `apps/v1`; `v1alpha2`                | The whole cluster, then the namespaces of the filter (SPEC-0006, P3)                              | `controllers` of the status model, through the one read of the frame, which the page holds as the page of the Clusters does (SPEC-0006, P20; DESIGN.md, "The controllers of the providers") | SPEC-0003, P24                   |
| What the details of a Cluster read today                        | As SPEC-0004 and SPEC-0005 read them | As they read them (SPEC-0004, P31; SPEC-0005, P6)                                                 | The Topology section of P11 and P12: the Cluster, its control plane, its MachineDeployments and its MachinePools, and its class where the view reads it; no new kind and no new place       | SPEC-0004, "What the view reads" |

Every kind is read through the stores of the host, watched, as SPEC-0004, P19
says, and through no client of the extension's own (kit, `docs/safety.md`,
"Reading"). The view reads no Secret, nothing in the workload cluster, no
definition, since a template reference of a class names its version (fact 2),
and no field of a KubeadmControlPlaneTemplate or of a KubeadmConfigTemplate,
whose kinds it does not list (P8): the details of a
KubeadmControlPlaneTemplate, which a reference of a class opens on the page
of the control planes, read that one template there (SPEC-0011, P15). It never
requests `v1beta1` (SPEC-0001, A2,
A3).

### The model of a ClusterClass

`src/renderer/api/cluster-class/cluster-class-v1beta2.ts` holds the model, as
AGENTS.md asks ("CRD KubeObject Pattern", "Adding an API"), with the `static`
metadata of the ClusterClass of `context-models.ts`, which it replaces
(SPEC-0004, P1), listed in `customResources` of the registration, since the
kind now has a page (SPEC-0001, A7). Its types are the `spec` and the `status`
of the schema of the release (SPEC-0001, A4), all but what P1 forbids:

- `ClusterClassSpec` with `availabilityGates`, `infrastructure`,
  `controlPlane`, `workers`, `upgrade` and `kubernetesVersions`, and no
  `variables` and no `patches` (types:94-154).
- `InfrastructureClass` and `InfrastructureClassNamingSpec`;
  `ControlPlaneClass` with `ControlPlaneClassHealthCheck`, its checks, its
  remediation and its trigger, `ControlPlaneClassMachineDeletionSpec`,
  `ControlPlaneClassNamingSpec` and
  `ControlPlaneClassMachineInfrastructureTemplate` (types:157-411, 1524-1528).
- `WorkersClass`; `MachineDeploymentClass` with its health check, its
  deletion, its naming, its rollout, its strategy and its rolling update, and
  the two wrappers of its templates; `MachinePoolClass` with its deletion, its
  naming and the two wrappers of its templates (types:416-880, 1531-1556).
- `ClusterClassUpgrade` and `ClusterClassUpgradeExternal` (types:1332-1345),
  and `ClusterClassTemplateReference` (types:1559-1582). The inline template
  of `v1.15.0-beta.1` is another field, `template`, beside `templateRef`, of a
  type of its own with `apiVersion` and `kind` (fact 16): the model types it
  when the extension moves to that release, and until then one function of
  `src/common/views/cluster-class-details.ts` reads `template.kind` and
  `template.apiVersion` of a part of a class as plain data, each a text or
  nothing, with the functions with which the details of a Cluster read the
  fields of a topology that no model types
  (`src/common/views/cluster-details.ts:903-904`; P8).
- `ClusterClassStatus` with `conditions`, `observedGeneration` and the
  deprecated block, and no `variables` (types:1613-1654).

The interfaces that the model does not declare, since only the fields that P1
forbids reach them: `ClusterClassVariable`, `ClusterClassVariableMetadata`,
`VariableSchema`, `JSONSchemaProps`, `VariableSchemaMetadata`,
`ValidationRule`, `ClusterClassPatch`, `PatchDefinition`, `PatchSelector`,
`PatchSelectorMatch` and its two lists of names, `JSONPatch`,
`JSONPatchValue`, `ExternalPatchDefinition`, `ClusterClassStatusVariable` and
`ClusterClassStatusVariableDefinition` (types:885-1292, 1293-1327, 1349-1521,
1658-1706). It is the exception that AGENTS.md states to "every Go struct has
a TypeScript interface" ("Adding an API", step 1), which ARCHITECTURE.md, "What
no model types", then names for this model. The types that a class shares with
the kinds made from it,
`MachineTaint`, `MachineReadinessGate`, `ObjectMeta` of a template, the
conditions of a health check and the strategy of a rollout, are those of
`src/renderer/api/types.ts`, added there where a model of M2 has not added
them yet. The `deprecated` block is typed and never shown (fact 7). The status
model keeps the plain-data type that it reads of a class
(`src/common/status/types.ts:146-156`); the model of this view extends it, as
the model of a Machine extends its own (SPEC-0008, "The model of a Machine").

### The page and its sidebar entry

**P2.** Proposed: the view is one page, of the ClusterClasses, and the managed
topologies are no page: they are the Topology section of the details of a
Cluster, made fuller (P11, P12), wherever those details open, over the list of
the Clusters, in the panel in the details of the host and on the node of the
Cluster in the tree. A topology is a part of the spec of a Cluster and has no
object of its own (fact 9): a page of topologies would list the Clusters again,
those with a topology, in the columns that the page of the Clusters has
already, its version, its class and its three columns of state (SPEC-0004, "The
list"), and an operator would have two lists to keep in mind for one object.
The questions about a topology are about one Cluster, and the details of a
Cluster are where the operator already is when they ask them. The page of the
Clusters is the list of the topologies, by its ClusterClass column and its
search (SPEC-0004, P14), and, filtered by a class, by the parameter of P4.

The page, `cluster-classes`, is a child of the root entry of the extension,
"Cluster Classes" (P3); the root keeps its target. Its id of the list is
`clusterApiClusterClassesTable` (SPEC-0004, P5), and its one parameter is
`details`, `<namespace>/<name>` of the class whose details are open (SPEC-0004,
P6). The details are titled `ClusterClass: <name>`, as the host writes the
kind (DESIGN.md, "Words"). The page tells apart, before its list, the four
cases of SPEC-0004, P20 from the API of ClusterClasses at `v1beta2` that the
host registers and from its store of definitions: the host still checking,
Cluster API not installed, ClusterClasses served at an older version alone,
and the kind served. It reads no feature gate (SPEC-0001, A10): the empty
state of the page with no class at all, with no search, says, after its words,
that Cluster API takes ClusterClasses only while its feature gate
`ClusterTopology` is on, as the page of the MachinePools says of its gate
(SPEC-0010, "The page and its sidebar entry"). The sentence names no default,
so it holds at `v1.14.4`, where the gate is off unless set, and at
`v1.15.0-beta.1`, where it is on unless set (fact 1; SPEC-0001, R1.23,
R1.29).

**P3.** Proposed: the entry of the page is a child of the root entry "Cluster
API", titled "Cluster Classes", text only, with the order 80. SPEC-0008, P10
gives each kind that M2 gives a page the next child, by tens, in the order of
the rows of its roadmap: the MachinePools have 60 (SPEC-0010, P10), the row of
the control planes comes next and this row follows it (ROADMAP.md, M2). The
row of the control planes takes one child, "Control Planes", at 70: its page
lists the control planes of every provider, and the
KubeadmControlPlaneTemplates have no entry (SPEC-0011, P6, P13). So this
entry is at 80. Of this page, `customResources` gains the model of
ClusterClass ("The model of a ClusterClass"), as it gains that of
KubeadmControlPlane with the page of the control planes. The title
is the kind in two words, in Title Case (kit, `docs/design.md`,
"Navigation"), as "Machine Pools" is; it collides with no title of the host.

### The list

The list is the list layout of the host with the props of the list of the
Clusters (SPEC-0004, "The list"): no selection, no menu, no remove button, an
empty cell of the menu in the header, `onDetails` to the details of the
extension, the adapters of the stores as `store` and `dependentStores`, `items`
and `isReady` as SPEC-0004, P19 reads them, `searchFilters` of P5, the sorting
below, `customizeHeader` of SPEC-0004, P25, and `sortByDefault` set to the Name
column. The columns, left to right, in the grammar of SPEC-0004, P7 and of
SPEC-0008, "The list", the columns of the domain first and the three of state
after them, with what each shows, what it sorts by, and what it shows when its
value is missing:

| Column         | Shows                                                                                                                                                                                                                                                                       | Sorts by                                       | When missing                                                                                                                                                                                                                                                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name           | The name, a button that opens the details (SPEC-0004, P13), truncated, whole in its tooltip                                                                                                                                                                                 | The name, then the namespace                   | Never missing                                                                                                                                                                                                                                                                                                                                          |
| Namespace      | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                                                                                                            | The namespace                                  | Never missing                                                                                                                                                                                                                                                                                                                                          |
| Clusters       | How many Clusters that the page read use the class, a button that opens the page of the Clusters filtered by the class (P4); in the tooltip, the count by health, worst first, the names of the first three Clusters, by name, then how many more, and where it was counted | The number, a class not counted last           | 0, as text with no button, with "No Cluster of the namespaces read uses this class" in the tooltip; the spinner of the host while the Clusters load; Not counted, with why, when they were not read (P4)                                                                                                                                               |
| Infrastructure | The kind of `spec.infrastructure.templateRef`, with its name and its version in the tooltip                                                                                                                                                                                 | The kind                                       | At `v1.15`, the kind of the inline template, `template.kind`, with "inline" in the tooltip (fact 16); N/A, with "the class names no infrastructure template" in the tooltip, for an object with neither, which the schema of `v1.14.4` refuses, both references being required there (types:105-114, 158-160, 179-181): a case of the unit layer alone |
| Control plane  | The kind of `spec.controlPlane.templateRef`, with its name and its version in the tooltip, and the kind and the name of the template of its Machines when the class names one                                                                                               | The kind                                       | N/A, as Infrastructure                                                                                                                                                                                                                                                                                                                                 |
| Workers        | How many classes of workers the class defines, by kind, as "2 MachineDeployment classes, 1 MachinePool class", a kind with none left out; in the tooltip the names of the classes of each kind                                                                              | The number of classes                          | 0, with "the class defines no class of workers" in the tooltip                                                                                                                                                                                                                                                                                         |
| Activity       | Each activity in a mark of its tone, with its state when it is not Progressing and its duration, in the order of the closed set of SPEC-0003 (SPEC-0004, P7)                                                                                                                | The order of SPEC-0004, P28                    | Idle, as the Clusters show it                                                                                                                                                                                                                                                                                                                          |
| Condition      | The word of the health in its tone, then the word stale when the health has a mark of freshness (SPEC-0004, P12), the mark Older generation among its causes (SPEC-0003, P8), and the mark Controller not available (SPEC-0003, P24)                                        | The order of the healths (SPEC-0004, P28)      | N/A for a deleting class, to which the model gives no health (DESIGN.md, "Words")                                                                                                                                                                                                                                                                      |
| Status         | The headline of P6, truncated, the whole message nested in its tooltip; for a class that the view could not read, the reason (DESIGN.md, "Words")                                                                                                                           | Its text, as SPEC-0004, P28 sorts the Clusters | N/A, with "not written yet" in the tooltip                                                                                                                                                                                                                                                                                                             |
| Age            | The age component of the host                                                                                                                                                                                                                                               | The creation time                              | Never missing                                                                                                                                                                                                                                                                                                                                          |

A class has no phase, so the list has no column for one (fact 6; SPEC-0004,
P10). No cell is empty: a missing value says N/A with the reason in its
tooltip, and a count of none says 0 (kit, `docs/design.md`, "Lists";
DESIGN.md, "Words"). The versions that a class allows are no column: they are
a list of up to a hundred entries (types:143-153), which the details show
whole.

**P4.** Proposed: the Clusters of a class are those, among the Clusters that
the view read, whose `spec.topology.classRef.name` is the name of the class
and whose effective class namespace, `classRef.namespace` or their own when it
is empty, is the namespace of the class (fact 8), for the number of the cell,
for the section Clusters of the details and for the rows of the filter alike,
so that the three never differ. The page reads the Clusters of the namespaces
of the filter, as a dependent store (SPEC-0004, P19), and no other: so the
count is of those namespaces, and the tooltip of the cell and a line of the
section say where it was counted, since a Cluster of a namespace that the
page did not read can use the class too (SPEC-0001, R3.12). The line reads
"counted in every namespace" only when the context of the frame says that
the load of the namespaces of the filter reads them over the whole cluster,
`isLoadingAll(namespaces)`, and never from the filter selecting every
namespace: for a user with a list of accessible namespaces, or with no right
to list the namespaces, every namespace of the filter is those alone, and
the host reads those (`src/renderer/reads/frame-context.ts:6-10`; SPEC-0004,
P34; TESTING.md, "What each session checks", the restricted session, case 14).
Otherwise the line names the namespaces that the page read, "counted in the
namespaces <a>, <b>, <c> and <n> more", the first three by name in the line and
every one in its tooltip. A second read of every Cluster of the cluster, for the
count alone, would double the read of the largest kind of a management cluster
and need a permission over the whole cluster that the page of the Clusters does
not ask (SPEC-0004, P19); the count says its bounds instead (kit,
`docs/design.md`, "States that are not the happy one", Partial).

The door is a second parameter of the page of the Clusters, `class`,
`<namespace>/<name>` of a ClusterClass. The page then lists the Clusters of
that class alone, by the rule above, with a chip in the header of its list
that reads "ClusterClass <name>", with the label "Remove the filter by
ClusterClass <name>", in the words of the chip of the page of the Machines
(SPEC-0008, "Notes and deviations", the chip of the filter), and that a click,
or Enter or Space on it, removes, which also removes the parameter; the filter
adds an entry to the history of the frame, and a view that opens the page
passes no parameter with an empty value, as SPEC-0008, P2 says of `cluster`. A
value of another form than `<namespace>/<name>` shows the chip with the value
as written, no row, and the words that the address names no ClusterClass, as
SPEC-0009, P5 words a value that names no Cluster. A value of that form shows
the Clusters that name it, whether or not the page read the class itself,
since a Cluster is of a class by its own reference; with none, the words of
the Empty state under the filter ("The states that are not the happy one"),
which say the namespaces that were read. The state of SPEC-0009, P15, a filter
that names an object of a namespace that the page did not read, has its case
here, with one difference. The details of a class read outside the filter
count the Clusters of the namespace of the class alone (P14), and their count
opens this page, which reads the namespaces of the filter alone (SPEC-0004,
P19): without a rule, the door "3 Clusters" would open the words that no
Cluster of the class is in the selected namespaces. So, when the namespace of
the value of `class` is not among the namespaces that the page read, the page
keeps the chip and says, in the words of SPEC-0009, P15, "The namespace
<namespace> of the ClusterClass <name> is not selected in the namespace
filter, so the page has not read the Clusters of that namespace." Those
words hold only for a namespace that the filter does not select. A namespace
that the filter selects and that the page holds back after a read that
failed is not read either, and is selected: for it the page says, in the
words of SPEC-0004, P25 and as SPEC-0009, P15 says of its own filters, that
the Clusters of the namespace are held back until a load of them ends well,
and never that the namespace is not selected. The
difference is that this page may still have rows: a Cluster of a namespace
that it did read can name the class by `classRef.namespace` (fact 8). With no
row, the words stand in the place of the rows and of the Empty words; with
rows, they are a notice over the list, where the page says a read that is not
whole (SPEC-0004, P25). The door stays a button, since a count is a way in,
and the page that it opens is where the namespace filter of the host is
(SPEC-0009, P15); the page decides the state from the address and from the
namespaces of the filter, which it reads already for its stores (SPEC-0004,
P19). The page of the Clusters had one parameter
(SPEC-0004, P6): this is a change of SPEC-0004 ("Changes to the approved
specs"). The overview keeps its own list and its own filter (SPEC-0006, P7).

The search of the page of the Clusters gains one word beside those of
SPEC-0004, P14: the reason of `TopologyReconciled` of each Cluster, as
written. An operator who has just changed a class opens its Clusters by the
door above and, under the chip, types `ReconcileFailed`: the rows left are the
Clusters whose topology failed, which the health of a Cluster does not tell
from a Machine that is not ready, and which the section Clusters of the
details of the class counts and, for the first three of a reason that weighs
as an issue, names, each a button to the details of its Cluster ("The details
of a ClusterClass", 3): the search is the way to all of them. It is a word
that the project wrote, read from `conditionsOf`, and no rule of status; the
page gains no column for it. It is a second change of SPEC-0004 ("Changes to
the approved specs").

**P5.** Proposed: the search of the layout matches the name, the namespace,
the kinds and the names of the templates that the class names, the names of
its classes of workers, the names of the Clusters that use it, and the words
that the columns of state show, the health, the activities and the text of
the Status cell, beside the fields that `getSearchFields()` of the host gives
(SPEC-0004, P14); and the default sort is the Name column, by the name and
then the namespace. It never matches the name of a variable or of a patch,
which the list does not read (P1). The names of the Clusters are a search
field that no column shows whole, as the labels are (SPEC-0004, P14), and of
which the tooltip of the Clusters cell names the first three ("The list"), so
that a row that a search left shows why at a hover: typing
the name of a Cluster leaves its class, which is the filter by Cluster that
the exit of M2 asks of every list (ROADMAP.md, M2), in the one shape that
fits a kind that is not of a Cluster: a class belongs to none, several use it,
and a chip that named one Cluster would leave one row. The words of the state
columns make the search the filter by state, as SPEC-0008, P3 settled:
typing "Degraded" or "Paused" leaves those classes.

**P6.** Proposed: the Status cell shows the first line of the message of
`VariablesReady`; when that message is empty, as it is while the condition is
`True` (class-status:104-109), the first line of the message of the first
issue of the health, which for a class is `RefVersionsUpToDate` or a condition
of a third party (SPEC-0003, the rule of ClusterClass); and, with no message
there either, the reason of `VariablesReady` as written. It is SPEC-0004, P11
applied to a kind whose summary carries no message while healthy: a class that
is Degraded for a template reference that is not at the latest version of its
kind then says so in the list, in the words of the project (fact 7), and a
healthy class reads `VariablesReady`.

### The details of a ClusterClass

The details open in the `Drawer` of the host over the list, with the title,
the copy of the name, the width, the closing and the focus of the details of a
Cluster (DESIGN.md, "Navigation"; SPEC-0004, P15). Their content, in order,
each section left out when it has nothing to show (SPEC-0005, P17), and each
inside an error boundary of its own:

1. **The metadata of the host**, with the namespace badge, and with the
   annotations in a row of their own, every one but the annotation that
   `kubectl apply` writes, whose presence alone the row says (SPEC-0005, P20;
   DESIGN.md, "What the details never show"): that annotation copies the spec
   of the class, its patches among it.
2. **Status**, as the details of a Cluster and of a node of the tree show it:
   the health, what it rests on and the source of its tone; the activities,
   Paused and Deleting; the marks of freshness, the mark Older generation with
   the words of SPEC-0003, P8, that the topology of its Clusters is not
   reconciled until the class is; `VariablesReady` with its message nested; the
   issues; and the notes of the model (SPEC-0004, "The details"; SPEC-0005,
   P17). A class has no phase and no deprecated failure fields (fact 6).
3. **Clusters**: "Use it", how many Clusters use the class, counted by the
   results of the model, worst first, as `3 Clusters: 1 Degraded, 2 Healthy`,
   the spinner of the host in the place of the counts while one of them waits
   for an input (DESIGN.md, "The status model in lists and details", the counts
   of a row; SPEC-0009, P10), and one button, the count, which opens the page
   of the Clusters filtered by the class (P4); at 0, the words that no Cluster
   read uses the class, with no button; then the line that says where it was
   counted (P4). "Versions asked": each
   `spec.topology.version` that those Clusters ask, with how many ask it, as
   `v1.37.0: 2, v1.36.4: 1`, the highest first by the parser of versions of
   SPEC-0003, one that does not parse last (SPEC-0003, P28). "Topology": those
   Clusters counted by `TopologyReconciled`, as `conditionsOf` gives it, first
   how many are reconciled, the condition `True`, then how many are not, with
   each reason as written and its count, the reasons that weigh as an issue
   first, in the tone that the model gives the weight (SPEC-0003, "The weight
   of a condition"), then how many have not written it or have it `Unknown`,
   among which counts a Cluster whose condition is `False` with a reason that
   the release does not define, which weighs Unknown and reads Unknown in the
   row Reconciled of that Cluster (SPEC-0003, P22; P11), so that one Cluster
   never reads Unknown in one row and not reconciled in the other. A reason
   that weighs as an issue, of which the release has two, `ReconcileFailed`
   and `ClusterClassNotReconciled` (`src/common/status/conditions.ts:49`),
   names its Clusters after its count: the first three by name, then how many
   more, as the tooltip of the Clusters cell names them ("The list"), each
   name a button that opens the details of that Cluster on the page of the
   Clusters, through its parameter `details` (SPEC-0004, P6; DESIGN.md,
   "Navigation", "An address for the details"), as
   `2 reconciled; 1 not: ReconcileFailed 1 (team-a-prod)`. A reason that
   weighs as an activity stays a count. The row ties the class to its
   topologies: a class that was just changed and that a Cluster fails on shows
   it here, where the counts by health do not tell that Cluster from one with
   a Machine that is not ready (fact 10; SPEC-0001, R2.24; SPEC-0003, P8),
   and the question that follows a change of a class, why the topology of a
   Cluster is not reconciled, is one click from the row, with no word to
   remember. The weight and the tone are the
   model's, and the row is no rule of status; the count of "Use it" stays the
   door to every Cluster of the class, and the reason a search word of the
   page that it opens (P4), which is the way to the Clusters beyond the first
   three. With the Clusters not read, "Not read." with why (DESIGN.md,
   "Words").
4. **Kubernetes versions**: "Allowed", `spec.kubernetesVersions` as written,
   in the order of the list, which the class keeps from the older to the newer
   (fact 4). With no list, the row says which of two holds, and never the
   first for a class of the second (fact 4;
   core/webhooks/admission/cluster.go:400-401): the class lists no version and
   names no extension for its upgrade plan, so the webhook of the Cluster
   checks the ceiling of the step of an upgrade; or the class lists no version
   and names an extension for its upgrade plan, so the extension plans the
   steps and the webhook checks no ceiling. "Upgrade plan from", the handler
   of `spec.upgrade.external.generateUpgradePlanExtension`, as text, when the
   class names one (fact 4): its ExtensionConfig has no view until SPEC-0015,
   whose fourth pull request makes the text a link ("Notes and deviations").
5. **Infrastructure**: the template of the infrastructure cluster, a reference
   by the rule of its kind (P8), and "Name template",
   `spec.infrastructure.naming.template`, as written, with the tooltip that it
   is the template of the name of the infrastructure cluster object.
6. **Control plane**: the template of the control plane and, where the class
   names one, the template of its Machines, each a reference by the rule of its
   kind (P8); then the rows of what the class sets for the control plane, in
   the format of the module of SPEC-0010, P2, with the kind of P10: "Name
   template", `naming.template`, as written, with the tooltip that it is the
   template of the name of the control plane object, not of its Machines
   (fact 3); the three limits of the deletion; Readiness gates; Taints; Labels
   and Annotations of `metadata`; and "Health check", with the Node startup
   timeout as a duration, how many Node conditions and how many Machine
   conditions it checks, its trigger as written, and its remediation template
   as a reference (P8). The rest of a health check is of SPEC-0013.
7. **Workers**: one group of rows for each MachineDeployment class and then
   for each MachinePool class, in the order of the spec, titled by the kind and
   the name of the class: its bootstrap template and its infrastructure
   template, each a reference (P8), and then the rows that the type of its
   kind can have, in the format of the module of SPEC-0010, P2 with the kind
   of P10 (fact 3). For a MachineDeployment class: Failure domain, Min ready,
   the three limits, Readiness gates, Taints, Labels and Annotations; "Name
   template", `naming.template`, as written, the template of the name of the
   MachineDeployment; Deletion order and Strategy, in the words that SPEC-0009,
   P9 and its details give those rows; and Health check as above, with
   `maxInFlight` as written. For a MachinePool class: Failure domains, Min
   ready, the three limits, Taints, Labels and Annotations, and "Name
   template", `naming.template`, as written, the template of the name of the
   MachinePool; no Readiness gates and no Health check, which its type lacks.
   No class has the row Machine names, which the approved specs give
   `spec.machineNaming.template` of a MachineDeployment and of a MachineSet
   (SPEC-0010, P2): a class has no such field (fact 3). And, for a class of
   either kind, "Used by", how many entries of the topologies of the Clusters
   of P4 name the class, and of how many Clusters, as "3 MachineDeployments of
   2 Clusters", from `class` of those entries (fact 9), or "no Cluster read"
   at 0.
8. **Availability gates**: each `conditionType` with its polarity, as
   SPEC-0008 words the readiness gates of a Machine with no state (SPEC-0008,
   "The details", 9), and the words that a Cluster with a list of its own does
   not take these (fact 3).
9. **Variables**: a table, one row for each variable name, with what the
   maintainer decided on 2026-12-08 that the view shows beside a name, in
   the columns of P16 (P1): first the names that the class defines, in the
   order of the spec, then the names that the status holds and the spec does
   not, under "Discovered" while the status is the one that the last
   discovery wrote, and otherwise under "In the status alone", with the
   words of P1, which say that `VariablesReady` is not `True` or the status
   is older than the spec, and name no cause, since a conflict and a call
   that failed both land there (P1), and, after the table, the line "Their
   descriptions, their defaults and what a Cluster sets them to are not
   read." With no name at all, the section is left out.
10. **Patches**: a table, one row for each patch, in the order of the spec,
    with the words that it is the order in which they apply (fact 5), with
    what the same decision shows beside a name, in the columns of P16 (P1),
    and, after the table, the line "What a patch writes, its description and
    the text of its condition are not read."
11. **Conditions**, each with its weight, as every view shows them (SPEC-0004,
    "The details"): `VariablesReady` and `RefVersionsUpToDate` positive,
    `Paused` negative (fact 7; SPEC-0003, "The weight of a condition"), the
    message of `RefVersionsUpToDate` nested line by line as the parser gives
    it (SPEC-0003, P27).

In the host, the same content is the panel of the extension at priority 250,
without the metadata that the host shows above it (SPEC-0004, P16). In the
tree, the metadata are those of the node (SPEC-0005, P17), and the sections 2
to 11 are this content (P7).

**P7.** Proposed: the sections of the details that are the class's, Status,
Clusters, Kubernetes versions, Infrastructure, Control plane, Workers,
Availability gates, Variables, Patches and Conditions, are one content
wherever the details of a class open: the details of the extension over the
list of this page, the panel of the extension in the details of the host
(SPEC-0004, S5, P16), and the details of the node of the class in the tree of
a Cluster (SPEC-0005, P17), where they take the place of the two rows of names
that the node shows today (SPEC-0005, P20). It is SPEC-0008, P1 applied: the
pure functions go to `src/common/views/cluster-class-details.ts`, as data with
the identities of what a section names and never the target of a link, and the
component to `src/renderer/details/cluster-class-details.tsx`, which
`object-details.tsx` renders in the place of the facts of a node when the node
is a ClusterClass. What is not shared is what the caller gives: the metadata;
the targets of the links, which go to the views of the extension from the
page and from the panel, and to nodes of the tree from the tree (SPEC-0005,
P5); and what counts Clusters, the Clusters section, with its rows Use it,
Versions asked and Topology, and the row Used by of each class of workers,
which in the tree count the Cluster of the tree alone, one Cluster, whatever
other Clusters of its namespace the read of the tree holds (SPEC-0004, P31),
the row Topology naming no Cluster there, since the one that it counts is the
Cluster of the tree,
and say so in the line of the section, "counted in this tree alone", with
the words that the page "Cluster Classes" counts the Clusters of the
namespaces that it read, and no button: no button of the tree says a word
of `data-capi-opens` and its links select their nodes (SPEC-0009, P10;
SPEC-0005, P5), the rule by which the row Made from of a control plane is
text in the tree (SPEC-0011, P5). Every other section and row is equal in
the three places.

**P8.** Proposed: a template that a class names is shown by the rule of its
kind, which the view tells from the group and the kind of the reference
(`src/common/views/references.ts:151`):

- A template of a provider, an infrastructure cluster template, an
  infrastructure machine template or machine pool template, a bootstrap
  template or a control plane template of a provider other than kubeadm, and a
  remediation template: a link to the details of the host, at the version that
  the reference names, over the details of the extension, when the view read
  it (P13), and text with why otherwise (SPEC-0001, A6; SPEC-0004, P18;
  SPEC-0008, P8).
- A KubeadmConfigTemplate: text, the kind and the name, with the tooltip "It has
  no view of its own: the tree of a Cluster shows the templates that the parts
  of that Cluster name." (SPEC-0014, P9). It is a kind of
  Cluster API, so it never gets the link to the details of the host, which
  hold its edit, its delete and its whole content (SPEC-0001, A7, R3.36), and
  no page lists it, by the rule that the maintainer decided on 2026-12-08 for
  the KubeadmConfig and that SPEC-0009, P12 follows for this kind. SPEC-0009,
  P11 sends a KubeadmConfigTemplate that a MachineDeployment names to its node
  in the tree of its Cluster; a template of a class has no such node: it
  belongs to the class and to no Cluster (fact 2), and the tree shows the
  class as one node and leaves its templates out (SPEC-0005, P8). So, from
  the page and from the panel, it is text; in the tree of a Cluster it is a
  link only where the tree holds a node of that template, which it does for
  one case alone: a MachineDeployment of that Cluster made outside its
  topology, by hand, that names the template of the class itself. The objects
  that a topology makes never name it, since they name templates made for the
  Cluster (fact 2), so on a Cluster whose parts are all of its topology the
  template is text in the tree too. In that one case it is a link to that
  node (SPEC-0005, P5, P7).
- A KubeadmControlPlaneTemplate: a button, the kind and the name, in the
  place of the text and not beside it, which opens the details of that
  template on the page of the control planes, at the address that SPEC-0011,
  P7 gives the kind,
  `controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate/<namespace>/<name>`,
  with the namespace of the class, where a class names its templates (fact
  2), and which says `control-plane:` and that value in its attribute
  `data-capi-opens` (SPEC-0011, P7). SPEC-0011, P13 gives the kind those
  details, and the maintainer decided on 2026-12-08 how they read their
  template: one `get` of its name while they are open, with no list, no
  watch and no store of the kind (SPEC-0011, P15, "Safety"). So this view
  reads nothing of the template, before the click or after it: the button
  departs from SPEC-0004, P18, as the reference to a class of P9 does, and
  the details that it opens say when the template is not there (SPEC-0011,
  P7). The version that the reference names is not in the address: those
  details read the kind at `v1beta2` (SPEC-0011, P13), and the tooltip of
  the button says the `apiVersion` of the reference, as written. It is a
  kind of Cluster API, so it never gets the link to the details of the host,
  which hold its edit, its delete and the fields of SPEC-0001, R3.36
  (SPEC-0001, A7). In the tree of a Cluster it is text, the kind and the
  name, with the tooltip that the template is no node of this tree and opens
  from the details of the class on its page: no button of the tree says a
  word of `data-capi-opens` (SPEC-0009, P10), as SPEC-0011, P5 says of the
  row Made from, which names the same template from the control plane made
  from it. The rule is of this spec, and SPEC-0011 cites it. The button
  comes with the eighth pull request of SPEC-0011, which follows the third
  of this spec: until it is merged the reference is text, the kind and the
  name, which is what the third pull request of this spec builds and tests
  ("Pull requests").
- An inline template of `v1.15`, the field `template` of a part of a class in
  the place of its `templateRef`, which has an `apiVersion` and a `kind` and
  no name (fact 16): the kind, with "inline", and no link, read as "The model
  of a ClusterClass" says.

A link to a template opens something only when the view read its target
(SPEC-0004, P18), and nothing here opens the details of the host for an
object of Cluster API (SPEC-0001, A7). The two references of this view that
are buttons with no read of their target are the reference to a class of P9
and the reference to a KubeadmControlPlaneTemplate above, each of which
departs from SPEC-0004, P18 and says so.

**P9.** Proposed: now that the kind has a page, a reference to a
ClusterClass opens, from a page of a kind, the details of that class on the
page of the ClusterClasses, through its parameter `details` (SPEC-0004, P6;
DESIGN.md, "Navigation", "An address for the details"), as SPEC-0009, P11
settled for a kind with a page: the ClusterClass column of the list of the
Clusters, which is text today (SPEC-0004, "The list"), becomes a button of the
page, in the form of the Cluster column of the list of the Machines, a button
of the page in the color of the links of the host that stops the click at it
(SPEC-0008, "Notes and deviations", the link of the Cluster column), whenever
the topology of the Cluster names a class, whether or not the page of the
Clusters read that class. In that it departs from SPEC-0004, P18, which shows
a link only when its target is in the store that the view read, for this one
reference, the reference to a class from a page of a kind, as SPEC-0009, P12
departs from it for its kind; DESIGN.md records the departure under
"Navigation", and "Changes to the approved specs" lists it. It does not
follow the Cluster column of SPEC-0008 in what that column does when the view
did not read its target, which is text with why. The reason is where the
target can be. The Cluster of a Machine is in the namespace of the Machine,
which names it by `spec.clusterName` alone, so a list that holds the Machine
reads the namespace of its Cluster too, and the text with why is the
exception there. A Cluster may name a class of another
namespace (fact 8), and the page of the Clusters reads the classes of the
namespaces of the filter alone (`src/renderer/reads/page-stores.ts:59`;
SPEC-0004, P19): for a class shared from a namespace that the filter does not
select, the case that a class used from several namespaces makes common, the
rule of P18 would leave text that says "not read" and no way from a Cluster to
its class. The reference gives the name and the effective namespace, the
details that the button opens read the class through the page of the
ClusterClasses or through the stores of P14, and they say when the class is
not there or could not be read ("The states that are not the happy one"), as
the decision of the maintainer of 2026-12-08 lets a KubeadmConfig open with no
read of it (SPEC-0008, "Notes and deviations"). The column is text only for a
Cluster with no topology, where it reads as today. The same rule gives the
details of a KubeadmControlPlaneTemplate their reference to a class: the
ClusterClass among the owners of the template, which the ClusterClass
controller writes on every template that a class names
(class-controller:457-469), is a button to the details of that class, with
the namespace of the template and no read of the class (SPEC-0011, P13).
Inside a view of one Cluster nothing changes: in the details of a Cluster, the
class keeps opening the tree at its node, as the maintainer decided on
2026-11-26 (SPEC-0005, P5), and the details of that node now hold the shared
sections (P7), with the line that names the page of the class, and no
button; inside the tree a link selects its node. The overview is none of these
places (SPEC-0006,
P9).

**P10.** Proposed: the module of the sections of a kind with replicas,
`src/common/views/replica-sections.ts` (SPEC-0010, P2), takes one kind more,
the part of a class, for the rows of the template that a class sets: the same
rows in the same format, each hidden while its field is unset, the limit of
the Node deletion included, since for a class an unset field decides nothing:
the topology of a Cluster, and then the webhook of the object, set what holds
(fact 3; SPEC-0001, R2.97). The words that SPEC-0010, P2 gives the taints of a
MachineDeployment show on a class of MachineDeployments and on the control
plane class, and none on a class of MachinePools. A class and the objects
made from it then read in one format, written once. SPEC-0011 gives the same
module the kind KubeadmControlPlane, and neither kind changes the rows of
the other (SPEC-0011, "The details of a KubeadmControlPlane", 10).

**P16.** Proposed, on the decision of the maintainer of 2026-12-08 (P1): the
sections Variables and Patches of the details of a class are each a nested
table of the host (kit, `docs/design.md`, "Details"), built from what
`variable-names.ts` returns and from nothing else (P1), in the three places
of P7.

The table of the Variables, one row for each name, in the order and under
the headings of "The details of a ClusterClass", 9:

| Column     | Shows                                                                                                                                                                                                                                                                                                | When missing                                                                  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Name       | The name, as written                                                                                                                                                                                                                                                                                 | Never missing                                                                 |
| Required   | Yes or No, from `required`: of the entry of the spec, or, for a name that the status alone holds, of its definitions there, each value once, with the `from` of its definition between parentheses when they differ                                                                                  | N/A, with "not written"                                                       |
| Type       | The `type` of the schema, one of `object`, `array`, `string`, `integer`, `number` and `boolean`, as written: of the entry of the spec, or, for a name that the status alone holds, of its definitions there, each value once, with the `from` of its definition between parentheses when they differ | N/A, with "the schema names no type", also for a word that is none of the six |
| Defined by | The `from` of each definition of the entry of the status, in its order: `inline`, as written, or "patch <name>"                                                                                                                                                                                      | N/A, with "no entry in the status"                                            |
| Conflict   | "Conflict" when `definitionsConflict` of the entry of the status is true, with the tooltip that the definitions of this name differ and that the message of `VariablesReady` names it (fact 7), and No otherwise                                                                                     | N/A, with "no entry in the status"                                            |

The table of the Patches, one row for each patch, in the order of the spec:

| Column     | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | When missing                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Name       | The name, as written                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Never missing                                                                                               |
| Form       | "inline" for a patch with `definitions`, "external" for one with `external`                                                                                                                                                                                                                                                                                                                                                                                                          | N/A, with "neither inline nor external", of which the type asks for exactly one (types:1316-1326)           |
| Enabled    | "always" for a patch with no `enabledIf`; "conditional" for one that has it, with the tooltip that the patch applies only when its condition holds and that this extension never shows the text of a condition                                                                                                                                                                                                                                                                       | Never missing                                                                                               |
| Applies to | For an inline patch, one line for each definition, in the order of the spec: the `kind` of its selector, its `apiVersion` between parentheses, and the parts that it matches, "control plane", "infrastructure cluster", "MachineDeployment classes <names>" and "MachinePool classes <names>", each name as written, a pattern among them, with the tooltip of a pattern that says what it matches (P1); the first five definitions, then "and <n> more", every line in the tooltip | For an external patch, N/A, with "an external patch has no selector: its extension decides what it changes" |

No cell holds a text that a user writes but a name: the description of a
patch, the text of its condition and what it writes are in no column (P1).
Every cell is one line but Applies to, which holds one line for each
definition, since a row for each would repeat the three cells before it. The
words of Required, Type, Conflict, Form and Enabled are never cut. When the
drawer is narrow, which the user may make it down to 300 px
(freelens:packages/core/src/renderer/components/drawer/drawer.tsx:244-246),
what gives way is, in this order: in the table of the Variables, the text of
Defined by, cut with an ellipsis and whole in its tooltip, then the name,
cut the same way; in the table of the Patches, the `apiVersion` of each line
of Applies to, which leaves the line for its tooltip, then the names of the
classes, cut with an ellipsis, then the name of the patch. Down to the floor
at which the last of these steps is taken and every other column still holds
its word, a table does not scroll sideways; under it the table keeps the
widths of the floor and scrolls sideways inside its own box, alone, which
Tab reaches and the arrow keys scroll, the rule that SPEC-0011, P10 states
for the table of the Members, a point for the review of M2 there and here,
answered on 2026-12-28 ("Notes and deviations"): they stay so.
The pull request that brings the tables measures, in Freelens 2.1.0 on the
fixtures, the widths of their columns at 725 px, the width at which the
drawer opens, and the floor of each, and records them in "Notes and
deviations"; a floor wider than 725 px stops that pull request and brings
the question back to this spec. The unit cases prove the cells, the classes
of the tables and the order of what gives way, as data; the widths and the
floor are proven by the session in Freelens, which reads the boxes, since
jsdom has no layout (SPEC-0011, "Tests").

### The topology of a Cluster

**P11.** Proposed: the Topology section of the details of a Cluster
(SPEC-0004, "The details", 5) keeps its rows, but for the two changes that
"Parts" names below, and gains those below, in this
order, wherever the details of a Cluster show: over the list of the Clusters,
in the panel in the details of the host, and on the node of the Cluster in the
tree (SPEC-0005, P17).

- **Class**: the name of the class, with its namespace when it is not that of
  the Cluster, the link that it has today, to its node in the tree of the
  Cluster, as the maintainer decided on 2026-11-26 (SPEC-0005, P5; DESIGN.md,
  "Navigation"), and, new, the health of the class in its mark, with the mark
  Older generation when it has it (SPEC-0003, P8), from the class that the
  view read; "Not read." with why when it did not, as for a class in a
  namespace that the details do not read (SPEC-0004, P31, "Its limits").
- **Reconciled**: Yes, No or Unknown, from `TopologyReconciled` as
  `conditionsOf` gives it, with its weight (SPEC-0004, P27; SPEC-0003, "The
  weight of a condition"): Yes when it is `True`; No when it is `False`, with
  its reason as written, the instant of its transition and its message nested;
  Unknown when it is `Unknown`, when it is `False` with a reason that the
  release does not define (SPEC-0003, P22), or not written yet. The six
  reasons that the release deprecates and never sets are reasons that it
  defines, and weigh Activity (cluster-types:87-131; SPEC-0003, "Notes and
  deviations"). A `False` that weighs Activity, every reason but
  `ReconcileFailed` and `ClusterClassNotReconciled`, shows in the tone of an
  activity, and the two failures in the tone of an issue (SPEC-0003, "The
  weight of a condition"), so that an upgrade in flight does not read as a
  failure (fact 10).
- **Version asked**: `spec.topology.version` (SPEC-0001, R2.96), and, when
  the view read the class and the class lists its versions, the line "allowed
  by the class:" with the list as written, the version asked marked in it by
  a word after it, "(asked)", as `v1.35.2, v1.36.4, v1.37.0 (asked)`, and by
  no weight or color alone, which a screen reader does not read (fact 4).
- **Upgrade**: P12, while an upgrade is on.
- **Parts**: the rows of today, one for each MachineDeployment and MachinePool
  of the topology, and, new, a row for the control plane before them, which
  takes the replicas of the control plane that stand in a row of their own
  today (`src/common/views/cluster-details.ts:712-717, 904`), in the order of
  the topology. The row of an entry of the workers shows: its kind and the
  name of its entry, a link to its object by the rule of its kind in the
  details of a Cluster (SPEC-0009, P11; SPEC-0005, P5); its class; the
  replicas that the topology sets, and, when it sets none, "not set by the
  topology", in the words of SPEC-0009, P8, in the place of the N/A with a
  tooltip of today (SPEC-0004, "The details", 5); its versions, as below; the
  marks `defer-upgrade` and `hold-upgrade-sequence`, each as written, on an
  entry whose metadata in the topology carries the annotation, with what it
  asks of the controller in its tooltip, which for the second says that it
  holds this entry and the entries after it of its own kind alone (fact 12);
  on an entry after one that carries `hold-upgrade-sequence`, in the list of
  its own kind, whose object is there and does not ask the version asked of
  it (P12), "held by <entry>", the name of the nearest such entry before it,
  from the annotations that a user wrote in the topology and the order of the
  list, with no answer of the controller read; and, when the entry overrides
  variables, "overrides:" with their names (P1). The words "held by" show on
  no entry whose object asks the version asked of it, which reads done: the
  project tests the deferral only for a part that is not at that version
  (desired:1116-1125, 1446-1455; fact 12). An entry whose object the view did
  not find among those that it read, by the label of its entry (fact 9),
  reads "no object yet"; with the kind not read, "Not read." with why.

  The row of the control plane differs where the topology does. The control
  plane of a topology has no name and no class (cluster-types:620-683), and
  its object is the one that `spec.controlPlaneRef` of the Cluster names
  (cluster-types:494-497): the view finds it by that reference, among the
  control planes that the details read (SPEC-0004, P3), and by no label. So
  the row shows the kind and the name of that object, with the link that the
  control plane of the details has today, to its node in the tree (SPEC-0005,
  P5), which SPEC-0011, P11 keeps for a reference to a control plane inside
  a view of one Cluster, and where the details of the node hold the shared
  sections of a control plane (SPEC-0011, P5); N/A in the place of the
  class, with the tooltip that the control plane
  of a topology names no class, since a class defines one control plane; the
  replicas of `spec.topology.controlPlane.replicas`, or "not set by the
  topology"; its versions, as below; its overrides; and neither of the two
  marks nor "held by", which the project reads on the entries of the workers
  alone (fact 12). It reads "no object yet" while `spec.controlPlaneRef` is
  not set, or names an object that the view did not find where it read its
  kind, and "Not read." with why when its kind or its definition could not be
  read (SPEC-0004, P3, P18).

  The versions of a row: the version that the object asks, `spec.version` of
  the control plane and `spec.template.spec.version` of a MachineDeployment
  and of a MachinePool, and, only when `status.versions` of the object holds
  a version other than it, or, for a control plane with no such list, its
  `status.version` is another (SPEC-0028, P11), both, "wanted <a>, reported
  <b>", the versions reported in the order of the status, as SPEC-0009, P3
  and SPEC-0010, P5 word them, and as the Version cell of the list of the
  control planes words them for a control plane, from the same fields
  (SPEC-0011, P8): SPEC-0010, P5 owns the order and the comparison for all
  of them, and no view compares the versions another way. Here, each with the
  number that the
  project wrote for it, `replicas` of its entry of `status.versions`
  (api/core/v1beta2/common_types.go:270-281), beside it and not in a tooltip,
  as "wanted v1.37.0, reported v1.36.4: 2, v1.37.0: 1", with the word of what
  the number counts for the kind in the tooltip, as those cells word it; a
  `status.version` with no list has no number. Neither has an entry of
  `status.versions` with no `replicas`: the field is optional and at least 1
  when written (api/core/v1beta2/common_types.go:277-280), and the contract
  of a control plane expects providers that report no replicas
  (internal/contract/controlplane.go:319-320), so such an entry shows its
  version alone, with no number and never a 0, as "reported v1.36.4,
  v1.37.0". A MachineDeployment of many
  replicas reads in progress from its first Machine to its last (P12), and a
  row of the details has the room that a cell of a list lacks: an operator
  who follows an upgrade then reads how far each part has gone with no hover.
  The Version cells of the lists stay as approved.
- **Variables**: the names that the Cluster sets, as today, and, when the view
  read the class, "Not set:" with the names of the spec and of the status of
  the class that the Cluster does not set, with the tooltip that the names of
  both lists count (P1).
- **Pending hooks**, as today (SPEC-0004, "The details", 5).

At `v1.15.0-beta.1` an entry of the workers may set a `version` of its own
(fact 16): the view reads that field as plain data when an entry has it, shows
it in the row of the entry as "pinned at <version>", and takes it, in the
place of the version of the topology, as the version asked of that part in
P12, so that both releases read right.

**P12.** Proposed: the upgrade of a topology is shown as its stages, in the
order of the rows of Parts (P11): the control plane, then each
MachineDeployment, then each MachinePool of the topology, in the order of
their entries. Of that order, only the first place is an order of the
upgrade: the topology controller takes the control plane first, and the
workers follow it (fact 12). The two kinds of workers advance side by side,
each over its entries in the order of the topology and under its own count
of how many upgrade at once (fact 12; desired:1140-1143, 1470-1473;
exp/topology/scope/scope.go:47-54): a MachinePool does not wait for the
MachineDeployments, and the rows of the MachinePools stand after those of
the MachineDeployments as the topology lists them, which no word of the
section says is the order of the upgrade. The rows show while an upgrade is
on: the model
gives the Cluster the activity Upgrading (SPEC-0003, "Activity"), or one of
the two plans of the status holds a version (fact 13), or the object of a
part of the topology asks a version other than the one asked of it. The
version asked of a part is `spec.topology.version`, or, at `v1.15`, the
`version` of its entry when it sets one (P11); the version that its object
asks is `spec.version` of a control plane and `spec.template.spec.version` of
a MachineDeployment and of a MachinePool.

- **The headline**: the activity Upgrading as the model gives it, with its
  state, Blocked when the model says so, and its duration (SPEC-0003,
  "Activity", P34); with no such activity, "Not reported as upgrading", since
  the view derives none. When the model leaves the Upgrading of the Cluster
  unread, its activity Unknown, as it does for a `TopologyReconciled` that is
  missing, `Unknown` or of a reason that the release does not define
  (`src/common/status/activity.ts:1255-1263`; SPEC-0003, P22), the headline is
  the Unknown of the model with its note: the rows can still show then, by
  the plans or by the versions, and "Not reported as upgrading" would say
  more than the view knows.
- **Still to apply**: the versions of `status.controlPlane.upgradePlan` and of
  `status.workers.upgradePlan`, each list as written, "none" for an empty one,
  with the tooltip that the topology controller writes them again at each
  reconcile that computes its plan, keeps them as they were at one that does
  not, and writes for the workers one list, which is the plan of the
  MachinePools when both kinds have one (fact 13).
- **Step**: the value of the annotation
  `topology.internal.cluster.x-k8s.io/upgrade-step`, when the Cluster carries
  it, as "control plane at <version>" (fact 13).
- **Concurrency**: the value of the annotation
  `topology.cluster.x-k8s.io/upgrade-concurrency` of the Cluster, as written,
  when the Cluster carries it, with the tooltip that it is how many
  MachineDeployments, and how many MachinePools, the Cluster lets upgrade at
  once, each kind counted apart (fact 12); with no annotation the row is left
  out, since the Cluster carries no value to show. The rule of the count is
  said where an operator looks for why a part waits, in the tooltip
  of "not yet" on an entry of the workers, with the annotation and without
  it: that the controller upgrades as many MachineDeployments, and as many
  MachinePools, at once as the annotation `upgrade-concurrency` of the
  Cluster says, and one of each kind where the Cluster does not set it, at
  the release that this view was written against
  (exp/topology/scope/scope.go:47-54; the next minor reads the same,
  cluster-api-v1.15.0-beta.1:exp/topology/scope/scope.go:47-54). The tooltip
  states the rule and never that the count is why this part waits, which the
  view does not know (the six tests of fact 12): an operator who sees one
  MachineDeployment in progress and nine not yet then reads a rule that
  can explain it.
- **Pending hooks**: the items of the annotation, as the section shows them
  today, moved here while an upgrade is on.
- **The stages**: the table Parts of P11 gains a column, Stage, with one of
  five states for each part, three of them in the words of the stages of a
  deletion (SPEC-0008, P6), tested in this order. A part whose kind the view
  did not read has no stage: its cell Stage reads "Not read." with why, as
  its row does (P11), and never "no object yet", which is said only of a kind
  that was read (kit, `docs/design.md`, "Status": a failed read is not zero).
  - **no object yet**, for an entry whose object the view did not find among
    the objects of its kind, which it read.
  - **in progress**. For the control plane: the model gives its object the
    activity Upgrading, and nothing else decides it (SPEC-0003, "Activity",
    the row Upgrading of a KubeadmControlPlane and of a control plane through
    the contract, which is the rule of the project, fact 12); the view
    compares no version of a control plane for its stage, so the word and the
    mark of the model on one row never disagree, and a downgrade, a version
    that does not parse and a difference of build metadata read as the model
    reads them. It is the activity that the Activity cell of the list of the
    control planes shows for the same object, and how far its members have
    gone is in the Rollout and in the Members of its details, which the row
    opens at its node (SPEC-0011, P10, P12): this section repeats none of
    it. For a MachineDeployment and for a MachinePool, to which the
    model gives no activity Upgrading: `status.versions` of the object holds a
    version other than `spec.template.spec.version`, by their text, the
    comparison of the Version cells of SPEC-0009, P3 and of SPEC-0010, P5,
    with a tooltip that says where the project decides it, which is not this
    list: on the row of a MachineDeployment, from its Machines, behind which
    the list can lag; on the row of a MachinePool, from the Nodes that its
    status names, and from no Machine (fact 12).
  - **done**, when the part is not in progress and the version that its
    object asks is the one asked of it, by their text.
  - **at a step**, shown as "at the step <version>", when the part is not in
    progress, the version that its object asks is not the one asked of it,
    and it is the value of the annotation of the step of the Cluster (fact
    13): the part is at the version of the step that the controller is on,
    and the row Still to apply holds what follows. It is the state of a part
    between two steps of a plan of several. Inference, from fact 13: the
    annotation copies the version that the control plane asks, so a control
    plane that is not in progress reads at a step whenever the Cluster
    carries the annotation, also in the moment before its first step, after
    the hook before the upgrade of the Cluster has answered and before the
    control plane takes its first version; the word says where the part is,
    never that a step ended.
  - **not yet**, otherwise: the version that its object asks is neither the
    one asked of it nor that of the step, or the Cluster carries no
    annotation of the step: the controller has not given it its next version.

  A MachineDeployment or a MachinePool that reports no version reads by the
  version that it asks alone. Beside the state, each row keeps the health and
  the activities of its object as the model gives them, in the marks of every
  view, as the rows of the parts of a Cluster show them today (SPEC-0004, P17,
  and "The details", 2 and 3).

The state of a stage is no status and no activity: for a control plane it is
the activity of the model, said again in the word of a stage; for the workers
it is the comparison of versions that the project wrote, by their text, as
the Version cells of SPEC-0009, P3 and SPEC-0010, P5 compare them; in both it
is a word with no tone of its own, and the health, the activity and the tone
of each row are those of the model. The view
never says why a part waits beyond what the project says: the six tests that
keep the version of a part (fact 12) read the answers of the hooks and the
state of the controller, which no object holds, so the reason and the message
of `TopologyReconciled` are shown as written, in the row Reconciled, but for a
refused value of a kubeadm configuration (SPEC-0014, P12), and the
message is not read for the state of a part, since its lists of names stop at
three (fact 11). The tooltip of "not yet" on an entry of the workers states
a rule of the controller, how many parts of a kind upgrade at once, and
never that the rule is why that part waits. The one cause that the view does
say is the one that a user wrote in the topology: the marks of the annotations of an entry, shown as
written, and "held by <entry>" on the entries after one that holds the
sequence of its kind (P11), which the message, with its three names, does not
say of every entry. And the view computes no plan: which versions
an upgrade would go through, and what a change of the version would do, are
the plan and the preview of SPEC-0025, an action of M3 (ROADMAP.md, M3). This
is "the upgrade plan" of the row of the roadmap, as far as a view that only
reads can tell it: the versions that the project says are still to apply, and
how far each part has gone.

### The reads

The page reads through the subscription of the list layout of the host, the
kinds of "What the view reads" as its dependent stores, in the namespaces of
the filter (SPEC-0004, P19): the ClusterClasses as the store of the layout,
and the Clusters and the templates of P13 as dependent stores. The page of the
Clusters reads both kinds already (fact 17), so a cluster frame that shows the
two pages loads each once. The page holds the read of the providers as the
page of the Clusters does (SPEC-0006, P20), for the mark Controller not
available of its rows, whose provider is `cluster-api` (SPEC-0003, P24).

**P13.** Proposed: the page reads the templates of the providers that its
classes name, each kind at the version that its reference names (fact 2),
through a store built on the API that the host registered for the kind at
that version, as SPEC-0004, P3 builds the store of a kind of a provider, as
dependent stores of the layout, so that the links of the details open an
object that is there and a reference to one that is not stays text with why
(SPEC-0004, P18): SPEC-0008, P8 and SPEC-0009, P12 applied to the references
of a class. A store is keyed by the group, the kind and the version of the
reference, one for each version that a class of the page names of a kind,
and not by the group and the kind alone, as the page keys the kinds of a
contract reference today, where it skips a second reference to a kind that
it holds (`src/renderer/reads/page-stores.ts:184-187`): that key is right
for a contract reference, whose version is one for the kind, and here it
would read a kind at the version of the first class alone. A link takes its
object from the store of the version of its own reference, so two classes
of one page that name one kind at two versions each open their template at
the version that they name. The cost is that the objects of such a kind are
listed and watched once for each version named (SPEC-0001, R7.17, one API
for each served version, each with a store of its own), which the inference
below on how few kinds a page names bounds. Two things differ from those
rules, and both follow from fact 2. The version comes
from the reference, so the view asks for no definition. And the API is the
one that the host registered: for each definition that it listed, the host
registers one API for each served version, and the listed one (SPEC-0001,
R7.17), and the view takes the API of the kind at the version of the
reference from the API manager of the host, as the page resolves a kind of a
provider today (`src/renderer/reads/page-stores.ts:193`). Where the host has
none, the reference is text, in the words of what the view knows, "the host
has no API for <apiVersion>", and never that the cluster does not serve the
version, which the view does not know: resolving an API does not prove that a
version is served (SPEC-0001, R7.17, its inference), and its absence does not
prove the opposite. The `RefVersionsUpToDate` of the class says when a
reference is not at the latest version of its kind (fact 7).

With the list of the definitions refused, the host still registers the APIs
of the custom resources, from the discovery of the cluster, one for every
version that the cluster serves of each (SPEC-0004, P20;
freelens:packages/core/src/renderer/before-frame-starts/runnables/setup-auto-crd-api-creations.injectable.ts:43-54,
78-85;
freelens:packages/core/src/renderer/components/custom-resources/discovered-custom-resources.injectable.ts:41-61),
and the views of the Clusters find the API of a kind of a provider among
them by the lookup of this rule (`src/renderer/reads/page-stores.ts:193`;
`src/renderer/reads/cluster-namespace-read.ts:464`), which the restricted
session proves for the infrastructure cluster in the details of a Cluster
(SPEC-0004, S2; TESTING.md, "What each session checks", the restricted session,
S2). Inference, which the restricted case of "Tests" proves, expecting one
outcome and failing on the other: for a user who may not list
the definitions, a template of a provider at a served version is a link, as
with the definitions listed, provided that the user may list its kind; the
view gets no definition by its name for it. One thing then differs from the
pages of the Clusters, of the Machines and of the MachineDeployments, which
resolve the version of a contract reference through the definition read by
its name (SPEC-0004, P3; SPEC-0008, P8; SPEC-0009, P12): a user who may
neither list the definitions nor get that of a kind reads the reference to
an infrastructure cluster as text there, with the reason and the permission
(SPEC-0004, S2), and the template of the same provider as a link here. The
reason is fact 2: a template reference of a class carries its version, and a
contract reference does not. If the session proves the inference wrong, the
pull request of the sessions corrects this rule and records it under "Notes
and deviations".

A template at a served version that is not the listed one opens as one at
the listed version does, the host registering one API for each served version
(SPEC-0001, R7.17): a case of the unit layer alone. On the cluster of the
definitions nothing converts an object, so a request at a version other than
the stored one fails there (TESTING.md, "The test environment", "The
definitions alone"; SPEC-0001, R4.115), and the session of the real tier
writes nothing, so it makes no class whose reference names an older version.
Inference: a page of many classes names few such kinds, those of the
infrastructure providers in use, each a store with one list and one watch in
the namespaces of the filter; the view reads nothing of these objects but
their names and their presence. No store is built for a
KubeadmControlPlaneTemplate or a KubeadmConfigTemplate (P8), whose lists
return the fields of SPEC-0001, R3.36 in clear.

**P14.** Proposed: the details of a class opened outside the namespaces of
the filter, by their address from another view (SPEC-0004, P6) or from the
details of the host (SPEC-0004, P16), read through stores of their own, as
SPEC-0008, P7 settled for a Machine and as a view of one Cluster does
(SPEC-0004, P31): in the namespace of the class alone, the ClusterClasses, the
Clusters and the templates of the providers that the class names (P13); they
hold the read of the providers, and read nothing else. Their section Clusters
then counts the Clusters of that namespace, and says so, "counted in the
namespace <namespace> alone". Its count stays a button: the page of the
Clusters that it opens reads the namespaces of the filter alone, which do not
hold that namespace, and says so, in the words and in the place that P4
gives them, with the rows that it has, so that the door never opens the
words that no Cluster uses the class (P4; SPEC-0009, P15). The same rule,
for the same reason: the host hands the panel an object that it follows only
while a subscription of the host covers its namespace.

### The states that are not the happy one

- **Loading**: the layout of the host shows its spinner over the list; the
  Clusters cell and the section Clusters show the spinner of the host in the
  place of a count while the Clusters load (DESIGN.md, "The status model in
  lists and details").
- **Empty**: "No ClusterClasses in the selected namespaces", with the words on
  the feature gate when no class and no search is there ("The page and its
  sidebar entry"); on the page of the Clusters under the filter of P4, "No
  Clusters of the ClusterClass <name> in the selected namespaces", only when
  the page read the namespace of the class; when it did not, "The namespace
  <namespace> of the ClusterClass <name> is not selected in the namespace
  filter, so the page has not read the Clusters of that namespace.", in the
  place of the rows when the page has none and as a notice over them when it
  has some (P4), and, for a namespace that the filter selects and that is
  held back after a read that failed, the words of SPEC-0004, P25 that its
  Clusters are held back until a load of them ends well, in the same two
  places, never the words that it is not selected (P4; SPEC-0009, P15); a
  cluster that does not serve the kind says so, in the four cases of
  SPEC-0004, P20.
- **Restricted**: a refusal of the list is said once, with the permission it
  takes, `get`, `list` and `watch` on `clusterclasses` of `cluster.x-k8s.io`
  in those namespaces or over the whole cluster (kit, `docs/design.md`, "States
  that are not the happy one"). With the Clusters refused, the rows keep what
  they can show, and the Clusters cell reads Not counted, with the message of
  the answer and the permission in its tooltip and in the section Clusters,
  never 0 (kit, `docs/design.md`, "Status": a failed read is not zero). With a
  kind of the templates refused, its references are text with why (SPEC-0005,
  P12). With the read of the providers refused, the mark Controller not
  available reads Not known (SPEC-0006, P20). In the Topology section of a
  Cluster, a part whose kind was refused reads "Not read." in its row, and the
  rows of the other parts show.
- **Failed**: the error of the client of the host, as SPEC-0004 shows it, with
  the reload after a 410 (SPEC-0004, P19, P25).
- **Partial**: a count made while a namespace of the Clusters is held back
  after a read that failed says so, in the words of SPEC-0004, P25, and is
  never shown as whole; a section whose kind could not be read says so in its
  place, while the others show.
- **Stale**: the marks of freshness of the health, as every view shows them
  (SPEC-0004, P12, P26), the mark Older generation among them, and the list
  that a failed reload emptied, said as SPEC-0004, P25 says it.
- **A class that is not there any more** while its details are open: the
  details say so and keep what they showed, as the details of a Cluster do
  (SPEC-0004, "The states that are not the happy one").
- **Details opened for a class that is not there**, or whose namespace could
  not be read, from the ClusterClass column of the page of the Clusters,
  which is a button whether or not that page read the class (P9): the details
  say, in the place of their sections, "Not found in <namespace>, which the
  view read", or "Not read." with the message of the answer and the
  permission (DESIGN.md, "Words").
- **A Cluster that names a class that the view did not find**: the row Class
  of its Topology section says "Not found in <namespace>, which the view
  read", and its row Reconciled shows what the project says of it (fact 10).

### The theme

The marks of health, activity, tone and freshness are those of DESIGN.md
("Tones and their tokens"), in a dark and in a light theme. The state of a
stage of P12, the marks of the annotations of an entry, "held by <entry>" and
the word "(asked)" after the version asked in the list of the class carry no
tone: they are words in the color of the text, so the view authors no color,
and none of them is told by a weight or a color alone (kit, `docs/design.md`,
"Theme"; P11).

### Keyboard and focus

As the page of the Clusters: the name a button, the details reachable and
closable from the keyboard, the focus given back to the name that opened them
(SPEC-0004, P13, P15); the count of the Clusters cell and of the section
Clusters a button with its label, "Open the <n> Clusters of the ClusterClass
<name>"; each Cluster that the row Topology names a button, its name, in the
order of the row, which opens the details of that Cluster on the page of the
Clusters, with the word `cluster` of `data-capi-opens`, which the grammar has
for those details already, and no new one (SPEC-0009, P10); the chip of P4 a
button
that Enter and Space remove; a click on a
button or on a link of a row stops at it (kit, `docs/design.md`, "Lists").
Each button that this spec adds says what it opens in its attribute
`data-capi-opens`, in the grammar of SPEC-0009, P10, whose table gains two
rows, in its form, beside the row of `control-plane` that SPEC-0011, P7 adds
to it: `cluster-class`, the id of the page in the singular, as that rule
words the details of one object over the list of its page, and `class`, for
the page of the Clusters with its filter by class, as `owner` is the word of
the page of the Machines with its filter by owner. The walk of the pass
judges each by the page that the frame shows after the click:

| Word            | Value                             | The buttons that say it                                                                                                                                                                                                   | What the walk expects after the click                                                                                                  |
| --------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `cluster-class` | `<namespace>/<name>`              | A reference to a ClusterClass from a page of a kind and from its panel: the ClusterClass column of the page of the Clusters (P9), and the ClusterClass among the owners of a KubeadmControlPlaneTemplate (SPEC-0011, P13) | The page `cluster-classes`, its parameter `details` at the value, no other parameter of the page set, the title "ClusterClass: <name>" |
| `class`         | `<namespace>/<name>` of the class | The count of the Clusters cell of the list of the classes, and the count of the section Clusters of the details of a class, on the page and in the panel (P4, P14)                                                        | The page of the Clusters, its parameter `class` at the value, no details over its list                                                 |

The pull request that brings a button teaches the walk its word, with its
unit cases, before the walk can meet the button (SPEC-0009, P10). The
parameter `owner` of the page of the Machines gains no kind from this spec:
a class and a topology own no Machine, by any owner reference, and the
Machines of a Cluster of a class open by their Cluster, through the doors
that the details of a Cluster have (SPEC-0008, P2). Its kinds stay those of
SPEC-0009, P10, of SPEC-0010, P3 and of SPEC-0011, P11, which cites this
statement. A KubeadmConfigTemplate is text, and carries no such attribute;
a KubeadmControlPlaneTemplate says `control-plane`, the word of SPEC-0011,
once the eighth pull request of that spec makes it a button (P8).

### Words

The words that this view adds to DESIGN.md, "Words":

- In the section Clusters: "Use it", "Versions asked" and "Topology", with
  "reconciled" and "not" of its counts, and, after the count of a reason that
  weighs as an issue, the names of its first three Clusters between
  parentheses, with "and <n> more"; the four lines of where a count was
  made, "counted in every namespace", "counted in the namespaces <names>",
  with "and <n> more", "counted in the namespace <namespace> alone" and
  "counted in this tree alone"; "No Cluster of the namespaces read uses this
  class", of the Clusters cell and of the section at 0; and, on the page of
  the Clusters under the chip of a class, "The namespace <namespace> of the
  ClusterClass <name> is not selected in the namespace filter, so the page
  has not read the Clusters of that namespace." (P4); a namespace that is
  selected and held back takes the words of SPEC-0004, P25, and adds none.
- In the other sections of a class: "Allowed" and "Upgrade plan from" of the
  Kubernetes versions, with the two sentences of a class that lists no
  version; "Template", "Machines" and "Bootstrap", the labels of the rows of
  the template references, of the control plane or of the infrastructure
  cluster, of the Machines of a part, and of the bootstrap of a class of
  workers; "Name template", in four places, with the tooltip that says whose
  name; "Health check"; "Used by", with "no Cluster read"; "Discovered" and
  "In the status alone", for the variables that the status alone holds, the
  second with "VariablesReady is not True, or the status is older than the
  spec: a name here comes from an external patch, or is one that the spec no
  longer defines." (P1); the heads "Required", "Type", "Defined by" and
  "Conflict" of the table of the variables, with "Conflict", "patch <name>",
  "not written", "the schema names no type" and "no entry in the status" in
  its cells and their tooltips; the heads "Form", "Enabled" and "Applies to"
  of the table of the patches, with "inline", "external", "always",
  "conditional", "control plane", "infrastructure cluster",
  "MachineDeployment classes <names>", "MachinePool classes <names>" and
  "and <n> more", the tooltip of a pattern among the names of the classes,
  that `*` matches every class of its kind and that a name that begins or
  ends with `*` matches every class whose name ends or begins with the rest
  of it, and the words of an external patch, which has no selector (P16); the two lines "Their descriptions, their defaults and what a
  Cluster sets them to are not read." and "What a patch writes, its
  description and the text of its condition are not read."; and "inline",
  of a template of `v1.15`.
- In the Topology section of a Cluster: "Class", with "Not found in
  <namespace>, which the view read"; "Reconciled"; "Version asked", with
  "allowed by the class:" and "(asked)", the word after the version asked in
  that list; "Upgrade", with "Not reported as upgrading";
  "Still to apply", with "none" for an empty plan and for no pending hook;
  "Step", with "control plane at <version>"; "Concurrency"; "Parts" and its
  column "Stage"; "overrides:", "Not set:", "pinned at", "held by <entry>" and
  "no object yet"; the number beside a version reported, as "reported
  v1.36.4: 2, v1.37.0: 1", and none beside one whose entry has no replicas;
  the tooltip of "not yet" on an entry of the workers, that the controller
  upgrades as many MachineDeployments, and as many MachinePools, at once as
  the annotation `upgrade-concurrency` of the Cluster says, and one of each
  kind where the Cluster does not set it (P12); and the tooltip of the class
  of the row of the control plane, that the control plane of a topology names
  no class.
- The states of a stage of an upgrade: done, in progress and not yet, which
  are those of a stage of a deletion (SPEC-0008, "Words"), and "at the step
  <version>".
- A count of a kind is the number and the noun, in the plural but at one, as
  "3 Clusters", "2 MachineDeployments of 2 Clusters" and "2 MachineDeployment
  classes, 1 MachinePool class": one form, which DESIGN.md, "Words" states
  with this view.

The reasons of `TopologyReconciled`, the names of the two annotations of an
entry and the value of the annotation of the concurrency show as written.
Every other word is one of SPEC-0003, of SPEC-0004, of SPEC-0008, of SPEC-0009
or of SPEC-0010.

### Safety

The view reads: the kinds of "What the view reads", through the stores of the
host and, for the templates of the providers, through stores built on the
APIs that the host registers for their kinds (SPEC-0004, P3, P31), and the
read of the providers that every view holds (SPEC-0006, P20). It never reads a
Secret, nothing in the workload cluster, no definition and no `v1beta1`; it
lists no KubeadmControlPlaneTemplate and no KubeadmConfigTemplate, and opens
neither at the details of the host (P8; SPEC-0001, A7, R3.36). It reads no
KubeadmControlPlaneTemplate at all: its button to one opens the page of the
control planes, where one `get` reads that template while its details are
open, as the maintainer decided on 2026-12-08 (SPEC-0011, P15, "Safety"). Of
a variable and of a patch it reads the name and the members of the closed
list of P1, each a boolean, a word of a closed set or a name, as the
maintainer decided on 2026-12-08, and nothing else. It writes nothing: no
action, no annotation, no patch, and it registers no menu item (SPEC-0001,
A7).

The list of the ClusterClasses hands the frame each class whole, its patches
and the schemas of its variables among it, as the read of the page of the
Clusters and of the tree does since M1 (fact 17): what P1 holds is that no
code of the view reads them, types them, shows them, searches them or logs
them. The tests prove it in three ways:

- The check of Safety of the repository, `src/renderer/read-only.test.ts`: it
  reads the model of this spec, its page, its details and its functions among
  the modules of the view, and fails, as today, on `variables`, `overrides` or
  `patches` read or declared anywhere but in `variable-names.ts`; in that
  module it fails, new, on any name that its code reads as a member, after a
  `.` or a `?.` or inside an index by a text, or names as a key of a
  destructuring pattern of an object, and that the closed list of P1 does not
  hold, in the place of the five words of today; a type annotation, a label
  of a switch, an import and a key of what the module returns are told by
  their construct and by no name of a list, and `default`, `description`,
  `example`, `enum`, `value`, `jsonPatches` and `settings` are in no list
  (P1; fact 17); it keeps failing on the names of SPEC-0001, R3.36
  anywhere. The list holds `enabledIf` and `external`, which the module
  reads for their presence alone, and a list of names cannot tell a presence
  from a text: the marked texts of the next proof hold those two. The two
  readings that the maintainer confirmed on 2026-12-08 need no name more
  (P1).
- A unit case renders the details of the class of a fixture whose patches and
  schemas hold marked texts, in the description of a schema and of a patch,
  a default, an example, an entry of an enum, a rule of validation with its
  message, a metadata block of a variable, the text of an `enabledIf` of an
  inline patch, a value and a template of a JSON patch, a handler and a
  setting of an external patch, and the value of a variable and of an
  override of its Cluster, the marked texts that P15 lists, and
  asserts that none of the marked texts is in the rendered page, in its
  tooltips, in its search fields or in what the functions return.
- The session on the definitions records every request of the frame while it
  walks the view, and asserts that none is a write and none names a Secret, a
  definition of a template or `v1beta1`, and that none, while the frame shows
  the page of the ClusterClasses, names a KubeadmControlPlaneTemplate or a
  KubeadmConfigTemplate (SPEC-0004, "Tests", "Safety"); the
  restricted identity of SPEC-0004, P23 holds no permission on Secrets, so a
  read of one would fail the session; and the same marked texts, which the set
  `topology-states` of P15 carries, are in no text that the views of the
  extension draw, read by their test ids, since the metadata of the host in
  its own details are not the extension's (DESIGN.md, "What the details never
  show").

## Tests

### Unit

- `src/common/views/variable-names.test.ts`: the names of the variables of a
  class from its spec and from its status, a name of the status alone, which
  the caller heads "Discovered" with `VariablesReady` `True` and no mark Older
  generation, and "In the status alone" with `VariablesReady` `False`, with
  the condition missing and with an older generation, with a case for each
  failure of a discovery: a call that failed, the status holding a variable
  removed from the spec, and a conflict, the status holding the entries of
  the discovery that found it, a variable that an external patch defines
  among them, both under the one heading and the one sentence of P1, which
  names no cause; a name with no entry left
  out; the names of the patches in their order; the names of the variables of
  a Cluster, of the overrides of its control plane and of each entry of its
  workers; the names of a class that a Cluster does not set, against the
  union of the spec and of the status, with a name that the status alone
  holds; the members of the decision of 2026-12-08, as booleans and names:
  `required` true, false and absent, the `type` of a schema in each of its
  six words, absent, and a word that is none of the six, which reads as
  absent; the conflict of an entry of the status, true, false and with no
  entry; the definitions of an entry, `inline` and the name of a patch, two
  definitions that differ in `required` and two that differ in `type`; for a
  name that the status alone holds, the `required` and the `type` of its
  definitions there, the second reading that the maintainer confirmed; of a
  patch, conditional with an `enabledIf` and not without one, inline,
  external and neither, and the selectors of an inline patch, with each part
  that a selector matches and the names of its classes, the first reading,
  a name, `*`, a prefix pattern as `default-*` and a suffix pattern as
  `*-workers` among them, each returned as written; and, on objects whose every other member holds a
  marked text, the text of an `enabledIf` and the handlers and the settings
  of an external patch among them, that what the function returns holds none
  of them (P1).
- `src/common/views/cluster-class-cells.test.ts`: each column of the list from
  the classes of every fixture set that holds one and from the sets of P15; the
  Clusters cell at 0, at one, at several with their healths worst first, with
  the first three names of five in its tooltip, while the Clusters load and
  not counted, with the words of where it was counted, in every namespace when
  the load reads the whole cluster, and by the names of the namespaces read
  otherwise, three and five of them, and with every namespace selected by a
  user whose load does not read the whole cluster, and a Cluster of another
  namespace that names the class by `classRef.namespace` (P4); the kinds of
  the templates, an inline template of `v1.15`, a class with neither a
  reference nor an inline template, which this layer alone holds, and a class
  with no template of the Machines of its control plane; the Workers cell with
  both
  kinds, one kind and none; the Status cell in its three cases (P6); the
  Condition of a class of an older generation and of a deleting class; the
  sort orders; and the search words of P5, the names of the Clusters and the
  words of the state columns among them, and no name of a variable or of a
  patch.
- `src/common/views/cluster-class-details.test.ts`: each section from the
  fixtures and from made-up classes: the Clusters counted by health and the
  versions that they ask, in the order of the parser, with a version that does
  not parse; the row Topology, with Clusters reconciled, not reconciled for a
  reason that weighs as an issue and for one that weighs as an activity, and
  with the condition `Unknown` and not written, and a Cluster whose condition
  is `False` with a reason that the release does not define, counted with the
  Unknown ones and never as not reconciled; the Clusters that the row names
  for a reason that weighs as an issue, one, three, and the first three of
  five with how many more, each with the identity that its button opens, and
  none named for a reason that weighs as an activity; the versions allowed, in three
  cases, each with its words: a list, no list and no extension for the upgrade
  plan, and no list and such an extension, with its handler; each template
  reference by the rule of its kind, a template of a provider read and not
  read, at a version for which the host has no API, a KubeadmConfigTemplate
  as text, a KubeadmControlPlaneTemplate as text in the third pull request
  and, from the eighth of SPEC-0011, as a button with the address of that
  template, the namespace of the class and the `apiVersion` of the reference
  in its tooltip, and as text in the tree, a KubeadmConfigTemplate of the
  class that a MachineDeployment made outside the topology names, which the
  tree holds as a node and which is a link there, the same template as text
  in the tree of a Cluster whose parts are all of its topology, and an inline
  template (P8); the rows of the control
  plane class and of each class of workers, set and unset, Name template in
  each of its four places with its tooltip, no row Machine names on any class,
  no Readiness gates and no Health check on a MachinePool class, "Used by" at
  none, one and several; the availability gates with their polarity; the
  variables defined, discovered and in the status alone, each row of their
  table with its five cells and the N/A of each with its words, Required and
  Type of a name that the status alone holds from its definitions there,
  with two definitions that differ in `required` and two that differ in
  `type`, each value once with its `from`; the patches in their order, each
  row of their table with its four cells, the lines of Applies to for one
  definition, for five and for seven, with "and 2 more", the names of the
  classes `*` and `default-*` shown as written, each with the tooltip of a
  pattern, and a name with none, and the N/A of an external patch; the order of what gives way in each
  table, as data (P16); the conditions with their weight, each status of
  `RefVersionsUpToDate` with its message nested; and, for the tree, the
  Clusters section and the rows Used by counted on the Cluster of the tree
  alone, with a second Cluster of the same class in the read, and the row
  Topology naming no Cluster there (P7).
- `src/common/views/replica-sections.test.ts`: the rows of the template for
  the part of a class, every row hidden while unset, the limit of the Node
  deletion included, and the words of the taints by the kind of the class
  (P10).
- `src/common/views/cluster-details.test.ts`: the Topology section of P11 from
  `healthy`, `upgrading`, `paused`, `deleting`, `without-topology`, where it
  is left out, and the sets of P15: the class with its health, with the mark
  Older generation, not read and not found; Reconciled for each reason of the
  closed set of fact 10, for one of the six reasons that the release
  deprecates, which weighs Activity, for a reason that the release does not
  define, for `Unknown` and for a Cluster that has not written it, with the
  tone of an activity and of an issue; the version asked against the versions
  that the class allows, with the word "(asked)" after it in the list, and
  with a version asked that the list does not hold, where no entry carries the
  word; the parts, the control plane first, its row with the
  kind and the name of the object of `spec.controlPlaneRef`, N/A for its
  class with its tooltip, no mark of an annotation, "no object yet" with the
  reference unset and with its object not found, and "Not read." with its
  kind not read; the entries of the workers with their class,
  their replicas set and not set by the topology, their versions, with the
  number beside each version reported, none for a `status.version` with no
  list, and none, and no 0, for an entry of `status.versions` with no
  `replicas`, on a control plane read through the contract, the two
  marks of the annotations, "held by <entry>" on the MachineDeployment entries
  after one that holds the sequence, on none before it, on none after it
  whose object asks the version asked of it or is not there, and on no
  MachinePool
  entry, and the same among MachinePool entries, their overrides, an entry
  with no object and a kind not read; the variables set and not set, against
  the union of the names of the class. The stages of P12: each state of each
  part from the fixtures and from made-up statuses; a control plane in
  progress when the model gives it Upgrading and only then, with a version
  reported above the one asked, a downgrade and a version that does not
  parse, where the stage follows the model; a MachineDeployment and a
  MachinePool in progress toward the version asked and toward a step before
  it, with the tooltip of each kind, the Machines for a MachineDeployment and
  the Nodes of its status for a MachinePool; done; at a step, for a control
  plane and for a MachineDeployment at the
  version of the annotation of the step; not yet, with the annotation at
  another version and with none, with its tooltip on an entry of the workers,
  which names both kinds and the one of each kind without the annotation, and
  none on the control plane; no object yet, for a part whose kind was read;
  a part whose kind was not read, whose cell Stage reads "Not read." and
  never "no object yet"; and a part of the workers
  that reports no version; the Cluster of two steps of P15, each part as P15
  says, its MachinePool in progress beside its first MachineDeployment, with
  no MachinePool held for a MachineDeployment that is in progress or not yet;
  a plan of several versions for the control plane and for the workers,
  and an empty one; the annotation of the step; the row Concurrency with the
  annotation, its tooltip naming both kinds, and left out without it; the
  headline with the activity Upgrading, with its state Blocked, with none,
  and with the activity Unknown of the model, for a `TopologyReconciled` that
  is missing and for one of a reason that the release does not define, while
  a plan holds a version, where it reads the Unknown of the model and never
  "Not reported as upgrading"; when the rows show and
  when they do not; an entry that sets the
  `version` of `v1.15`; and a topology of five MachineDeployments whose message
  names three, where the state of each of the five is still the one that its
  versions give.
- `src/renderer/api/cluster-class/cluster-class-v1beta2.test.ts`: the model
  against the schema of the release, every field of the fixtures read back as
  typed, and the fields that P1 leaves out read in the fixtures as left out on
  purpose, as the test of the model of a Cluster reads the variables of its
  topology (SPEC-0004, "Notes and deviations").
- `src/renderer/pages/cluster-classes-page-v1beta2.test.tsx`: the page renders
  the rows of the fixtures in the layout of the host, in the default order of
  P5, opens the details from the name, says the four cases of SPEC-0004, P20,
  the empty states with the words on the feature gate, the refusal, the error
  of a load that failed and the reload after a 410 as the page of the Clusters
  tests them (SPEC-0004, P19, P25), holds the read of the providers, and gives
  the focus back (SPEC-0004, P13, P15); the Clusters cell opens the page of the
  Clusters with the parameter of P4; the links of the templates to the details
  of the host when the object is in a store of P13, and the text with why when
  it is not, a template at a served version that is not the listed one a
  link at the version of its reference, two classes that name one kind at two
  versions, each a link to the object in the store of the version of its own
  reference, with one store for each version, and, with the list of the definitions
  failed and the APIs registered as the host registers them from the
  discovery, a template a link and no definition asked for (P13); no store of
  KubeadmControlPlaneTemplates or of
  KubeadmConfigTemplates and no definition read among the reads of the page
  and of P14; the details of a class whose namespace the page does not read,
  by their address, through the stores of P14, and their end when the class is
  deleted.
- `src/renderer/pages/clusters-page-v1beta2.test.tsx`: the parameter `class`
  of P4, its chip, removed with the mouse and with the keyboard, a value of
  another form, a class that no Cluster names, a class that the page did not
  read whose Clusters it lists all the same, and the entry of the history; a
  value whose namespace the filter does not select, with the words that the
  namespace is not selected in the place of the rows when no Cluster read
  names the class, and over the rows when a Cluster of a selected namespace
  names it by `classRef.namespace`, and never the Empty words (P4); a value
  whose namespace the filter selects and the page holds back after a read
  that failed, with the words of SPEC-0004, P25 that its Clusters are held
  back, and never the words that the namespace is not selected (P4); the
  search by a reason of `TopologyReconciled`, under the chip and without it
  (P4); the ClusterClass column as a button to the details of the class, for a
  class that the page read and for one of a namespace that it did not, and as
  text for a Cluster with no topology (P9).
- `src/renderer/details/cluster-class-details.test.tsx`: the sections from the
  fixtures, each left out when empty, each inside its error boundary; for the
  same class, the sections Status, Kubernetes versions, Infrastructure,
  Control plane, Availability gates, Variables, Patches and Conditions, and
  the rows of Workers but Used by, equal between the page, the panel and the
  tree, and the targets of the links, the Clusters section and the rows Used
  by different as P7 says, each counted where its caller read (P4, P7, P14),
  the count of the details of P14 a button to the page of the Clusters with
  the parameter of P4;
  and, on the class of P15 that carries the marked texts, that none of a
  schema, of a patch or of a value is in the rendered details, in a tooltip or
  in a search field ("Safety").
- `src/renderer/details/cluster-details-v1beta2.test.tsx`: the Topology
  section of P11 and P12 in the details over the list and in the panel, its
  links, and the rows of an upgrade that come and go with the upgrade.
- `src/renderer/reads/page-stores.test.ts` and
  `src/renderer/reads/cluster-namespace-read.test.tsx`: the kinds of the page
  and of the read of one class, the templates of the providers at the version
  of their reference, keyed by the group, the kind and the version, with two
  stores for a kind that two classes name at two versions, and no kubeadm
  template among them (P13).
- `src/renderer/read-only.test.ts`, the check of Safety, with the closed list
  of the names that the code of `variable-names.ts` may read as a member or
  name as a key of a destructuring pattern, in the place of its five words
  (P1): its cases read the modules of this view among the others, and pass on
  `variable-names.ts` as it is today, with its imports, its type annotations,
  the `default` of its switch and the keys of what it returns, none of which
  is in the list, and on lines that read `required`, the `type` of a schema,
  `definitionsConflict` and `from`, which the list holds. The cases of this
  spec give it a line that declares `variables` in a model and, in
  `variable-names.ts`, lines that read a member outside the list: `.default`
  of a schema, a member that the check of today does not name and lets
  through, and that a list that held the label of the switch would let
  through; `description`, of a patch and of a schema; `example`, `enum`,
  `jsonPatches`, `settings` and `value`; and a line that takes `default` by
  a destructuring pattern. Each is seen failing the check, the line of
  `.default` first seen passing the check as it is today.
- `src/renderer/index.test.tsx`: the page `cluster-classes` registered with
  its parameter `details` and given the extension from its registration, its
  sidebar entry "Cluster Classes" at the order 80 (P2, P3), the model of
  ClusterClass in `customResources`, the panel of a ClusterClass in the
  details of the host at priority 250 ("The details of a ClusterClass"), and
  the parameter `class` of the page of the Clusters (P4); and the keys of
  `PENDING_VIEWS` that it expects, the page, its entry and its panel listed
  there from the pull request that registers each until the fifth brings
  their entries, as SPEC-0009 has that test check them (SPEC-0009,
  "Tests").
- `test/pre-review-checks.test.ts`: the two words of `data-capi-opens` of this
  view, each judged right on what it opens, by its row of the table of
  "Keyboard and focus", and wrong on another page, another parameter or
  other details (SPEC-0009, P10).

### In Freelens, on the definitions and the fixtures

A session of its own, `cluster-classes.tests.ts`, walks the page on the
cluster of the definitions (TESTING.md, "The fixtures"), with the namespaces
of every state selected, in a step of its own of the integration workflow,
after an apply of the fixtures of its own, as the session of the Machines
runs ("Pull requests"): the
rows of the classes of every set that holds one, with their Clusters, their
kinds, their Workers, their Activity, Condition and Status as the model and
the cells say, in the default order; the search by the name of a Cluster, by
"Degraded" and by the kind of a template; the details of the class of
`healthy`, of `no-status`, of `paused`, and of each class of P15;
the Clusters cell of a class and the page of the Clusters that it opens, with
its chip, removed by the mouse and by the keyboard, and back; the templates
of the class of `healthy`, the DevClusterTemplate, which opens the details of
the host, and the KubeadmConfigTemplate, which is text (P8), the reference
to the KubeadmControlPlaneTemplate being asserted by the session of the
control planes, which follows the pull request that makes it a button
(SPEC-0011, "Tests"); the tables of the Variables and of the Patches of the
class `topology-full`, cell by cell, and their widths, read from the boxes
of the tables, of their cells and of their parts, with the drawer at 725 px,
at the floor that the third pull request records and at 300 px: no scroll
sideways down to the floor, each step of P16 in its order, and under the
floor the table scrolling inside its own box alone (P16); the panel in the
details of the host; the same class
from the tree of its Cluster, with the sections that P7 names equal and its
Clusters section and its rows Used by counted in the tree alone (P7); the
ClusterClass column of the page of the Clusters, a button that opens the
details of the class (P9), and the search of that page by `ClusterUpgrading`
under the chip of the class of `upgrading` (P4); the details of a class of a
namespace that the filter does not select,
opened by their address, through the stores of P14, whose count opens the
page of the Clusters, which says that the namespace of the class is not
selected, and never that no Cluster uses the class (P4, P14).
The Topology section of
the Clusters of `healthy`, of `upgrading`, with its stages, the control plane
in progress, with the number beside each version that it reports, and the
MachineDeployment not yet, of `paused`, Reconciled No
`Paused`, and of the Cluster of each set of P15, the MachinePool of the
Cluster of two steps in progress beside its first MachineDeployment; and the
details of the Cluster of `without-topology`, with no such section. The row
Topology of the class of `topology-failed`, which names its Cluster, a button
that opens the details of that Cluster on the page of the Clusters. The
Cluster of the set `topology-shared-class`, which names a class of
`freelens-capi-topology-states` by `classRef.namespace`, counted in the
Clusters cell of that class while its namespace is selected, and not counted,
with the line that names the namespaces read, once the filter leaves it out
(P4): the session writes nothing for it. The restricted identity, in cases
of `clusters-restricted.tests.ts`, the session that makes that identity and
runs in a step of its own (SPEC-0004, P23; "Pull requests"): the
ClusterClasses refused in the namespace of `healthy`, the list said
once with the permission; the Clusters refused, the Clusters cell Not counted
with the message of the answer, never 0; the DevClusterTemplates refused, the
reference as text with why; the read of the providers refused, the mark Not
known; the case S2 for this page, in its frame, with the list of the
definitions refused and the DevClusterTemplates given: the reference to the
DevClusterTemplate of the class of `healthy` is a link, which opens the
details of the host at the version that the reference names, and the frame
asks for no definition by its name while it shows this page; the case fails
on the text of P13 in the place of the link (P13); and, with no right to list
the namespaces and
every namespace selected, as in case 14 of the restricted session, the line
of the Clusters section, which names the namespace that the page read and
never says every namespace (P4). A template at a served version that is not
the listed one has no case in a session: the definitions of the development
provider serve the DevClusterTemplates at `v1beta1` and at `v1beta2`, the
stored one
(test/infrastructure/docker/config/crd/bases/infrastructure.cluster.x-k8s.io_devclustertemplates.yaml:25,
181-182, 189, 364-365), and a request at `v1beta1` fails on the cluster of
the definitions, where nothing converts (TESTING.md, "The definitions
alone"), so the unit layer holds that case (P13). And the requests of the
frame: none a write,
none a Secret, none
`v1beta1`, none a definition of a template, none a list or a get of a
KubeadmControlPlaneTemplate or of a KubeadmConfigTemplate from this page; and
no marked text of the sets of P15 in a text that the views of the extension
draw ("Safety").

**P15.** Proposed: six fixture sets of their own, written by hand from the
types and the controllers of the release, as `machine-states` is (SPEC-0008,
P9), for the states of a class and of a topology that the sets of SPEC-0002
do not hold, which the development provider and a capture cannot reach
without a runtime extension, an old template version and an upgrade of
several steps. Each set holds one Cluster, in a namespace of its own, as
every set until now does, since the expectations and the sessions rest on
one Cluster for each state (`integration/__tests__/tree-expectations.ts:32`;
`integration/__tests__/overview-expectations.ts:710, 755`;
`integration/__tests__/clusters.tests.ts:114`), and each comes with its
expectations as `machine-states` did. Each of the first five holds the class
of its Cluster with its templates, in its own namespace, as every set with a
topology until now does. Three modules rest on that, and the five sets leave
them as they are: the session of the overview adds up the expectations of
each state, while the overview counts a class once however many Clusters
name it (`integration/__tests__/overview-expectations.ts:621-622, 664`;
SPEC-0006, "The numbers"); the unit support of the model finds the class of a
Cluster by its name among the classes of its own set
(`test/status-views.ts:200-212`); and the session of the Clusters builds the
objects of a state from its own folder
(`integration/__tests__/clusters.tests.ts:84-91`). The case of a class used
from another namespace (fact 8) is one Cluster more, in a sixth set made for
it, `topology-shared-class`, below, which gives the Clusters cell and the
section Clusters that case with no write of a session.

The Clusters of the six sets, each with the class that it names, on which
the Clusters cell, the rows Use it and Used by and the tree of each rest:

| Set                     | Namespace                             | Its Cluster                                    | The class that it names | Where that class is                                            |
| ----------------------- | ------------------------------------- | ---------------------------------------------- | ----------------------- | -------------------------------------------------------------- |
| `topology-states`       | `freelens-capi-topology-states`       | In an upgrade of two steps                     | `topology-full`         | Its own set                                                    |
| `topology-failed`       | `freelens-capi-topology-failed`       | `TopologyReconciled` `False` `ReconcileFailed` | `topology-failed`       | Its own set                                                    |
| `topology-hook-blocked` | `freelens-capi-topology-hook-blocked` | An upgrade that a hook blocks                  | `topology-hook-blocked` | Its own set                                                    |
| `topology-deferred`     | `freelens-capi-topology-deferred`     | `MachineDeploymentsUpgradeDeferred`            | `topology-deferred`     | Its own set                                                    |
| `topology-pending`      | `freelens-capi-topology-pending`      | Five MachineDeployments pending an upgrade     | `topology-pending`      | Its own set                                                    |
| `topology-shared-class` | `freelens-capi-topology-shared-class` | Reconciled, with availability gates of its own | `topology-full`         | `freelens-capi-topology-states`, named by `classRef.namespace` |

So `topology-full` is used by two Clusters, of two namespaces, each other
class of a Cluster by one, and the four other classes of `topology-states`,
below, by none: the Clusters cell of each reads 0, and the overview counts
them in no panel, since it counts the classes that a Cluster read names
(SPEC-0006, "The numbers"), so the expectation of the overview for
`topology-states` holds one class, `topology-full`.

No namespace and no name of an object is shared with another set: the names
of these sets start with `topology-`, and those of the three sets of
SPEC-0011, P16 with `control-plane-`. Each set adds one Cluster to what
every session that reads every state expects, six in all, as each of the
three of SPEC-0011, P16 adds one. The pull request that brings the sets
touches for each what the pull request of `machine-states` touched for its
own (the commit "Add the fixture set machine-states, the first part of the
third pull request of SPEC-0008"): the scripts that register a state,
`e2e/scripts/states.mts`, with `HAND_WRITTEN_STATES`, `e2e/scripts/sets.mts`
and `e2e/scripts/fixtures.mts`, with their cases in
`test/environment.test.ts`; the expectations of the sessions that are on
`main`, `integration/__tests__/tree-expectations.ts`,
`integration/__tests__/overview-expectations.ts`, from whose expectations of
each state the session of the overview adds its numbers up, so that a set
gives its own and no sum is written by hand,
`integration/__tests__/machine-expectations.ts` with
`test/machine-expectations.test.ts`, and the row of its Cluster in
`integration/__tests__/clusters.tests.ts`; the unit cases that read every
set, `src/common/status/fixtures.test.ts` with the rows of the table of
SPEC-0003, `src/common/views/machine-cells.test.ts`,
`src/common/views/overview-changes.test.ts` and
`src/renderer/pages/machines-page-v1beta2.test.tsx`; and TESTING.md, "The
fixtures", with the table of the states of SPEC-0002. The sets come in a
pull request of their own, the first of this spec, which holds nothing of a
view and is merged before every module whose cases read them and before the
sessions that read them ("Pull requests").

The set `topology-states`, in `freelens-capi-topology-states`, holds five
classes and one Cluster:

- `topology-full`, a class with every part that the details show: versions
  allowed, the handler of an upgrade plan, which is the extension that plans
  the upgrade of the Cluster of this set, since the extension takes
  precedence over the versions that the class lists (desired:126-131),
  availability gates, a control plane class and two
  MachineDeployment classes and one MachinePool class with their rows set,
  two inline patches, one with an `enabledIf` and one without, whose
  selectors match between them each part, the control plane, the
  infrastructure cluster, the MachineDeployment classes by their names and
  by a pattern, `*` or a prefix with `*`, and the MachinePool class, an
  external patch, and a status, current and with `VariablesReady` `True`,
  that holds a variable that the spec does not, which reads Discovered.
  Its patches, the schemas of its variables and the variables of its Clusters
  carry the marked texts of "Safety", each a text that says where it is: the
  description of a schema and of a patch, a default, an example, an entry of
  an enum, a rule of validation with its message, a metadata block of a
  variable, the text of the `enabledIf` of the inline patch that has one, a
  value and a template of a JSON patch, a handler and a setting of the
  external patch, and the value of a variable and of an override of the
  Cluster of the set.
- `topology-conflict`, a class whose `VariablesReady` is `False`
  `VariableDiscoveryFailed` for a conflict, with the message of two variables
  in conflict, and whose status
  holds the entries of the discovery that found it (fact 6): the two
  variables, and a variable that an external patch defines and the spec does
  not. That name reads In the status alone, under the sentence of P1, though
  the discovery that wrote it is the last one: the words name no cause.
- `topology-call-failed`, a class whose `VariablesReady` is `False`
  `VariableDiscoveryFailed` for a call that failed, with the message of the
  call of a patch
  (class-controller:304-308, 335-339), and whose status keeps the entries of
  an earlier discovery, a variable that the spec no longer defines among
  them: In the status alone too, under the same sentence.
- `topology-old-reference`, a class whose `RefVersionsUpToDate` is `False`
  `RefVersionsNotUpToDate`, with a line for one template, its
  KubeadmControlPlaneTemplate, which its
  reference names at `controlplane.cluster.x-k8s.io/v1beta1`, a version that
  the definition of the kind serves beside `v1beta2`, the stored one
  (controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanetemplates.yaml:24-25,
  2519-2520, 2531, 5321-5322). The view never lists that kind (P8), and the
  details of that template, which its reference opens on the page of the
  control planes, read it at `v1beta2` whatever version the reference names
  (SPEC-0011, P13), so the
  set brings the frame no request at a version other than the stored one,
  which fails on the cluster of the definitions (TESTING.md, "The definitions
  alone"); the template of a provider of every class of the set is named at
  its stored version.
- `topology-older-generation`, a class whose `status.observedGeneration` is
  below its generation.
- The Cluster of the set, which names `topology-full`, in an upgrade of two
  steps, from `v1.35.2` through `v1.36.4` to `v1.37.0`, the version asked, at
  the moment at which the control plane has taken the first step and waits
  for the workers to take it. The controller reaches this state only
  because the extension of the class plans the step for the workers:
  with the versions of a class alone, or with neither, the plan of the
  workers of an upgrade of two minors is the version asked alone, and no
  part of the workers asks `v1.36.4` (fact 13). Here the plan of the workers
  that the extension returned is `v1.36.4`, `v1.37.0`, its first version is
  the one that the control plane is at, so the control plane waits for the
  workers (desired:629-636), and each kind of workers takes `v1.36.4` under
  its own tests (fact 12). What each part reads by P12:
  - The control plane: `spec.version` `v1.36.4`, `status.versions` `v1.36.4`
    alone, so the model gives it no Upgrading; the annotation of the step of
    the Cluster is `v1.36.4`: **at the step v1.36.4**.
  - A first MachineDeployment: `spec.template.spec.version` `v1.36.4`,
    `status.versions` `v1.35.2` and `v1.36.4`: **in progress**.
  - A second MachineDeployment: `v1.35.2` asked and reported, with the
    annotation `defer-upgrade` on its entry: **not yet**, with its mark.
  - A MachinePool: `spec.template.spec.version` `v1.36.4`, `status.versions`
    `v1.35.2` and `v1.36.4`: **in progress**, beside the first
    MachineDeployment. The controller gives it `v1.36.4` in the reconcile in
    which it gives it to the first MachineDeployment, since no test of the
    version of a MachinePool reads the MachineDeployments (fact 12): a
    MachinePool at `v1.35.2` with no annotation on its entry, "not yet", is
    a state that the controller does not reach here, and the set does not
    hold it. The MachinePool not yet for an annotation is a made-up case of
    the unit layer.

  Its status and its annotations, as the controller writes them in that
  state: `status.controlPlane.upgradePlan` holds `v1.37.0`, and
  `status.workers.upgradePlan` holds `v1.36.4` and `v1.37.0`, the one plan of
  both kinds of workers (fact 13); `TopologyReconciled` is `False`
  `ClusterUpgrading`, the reason staying that one while a MachineDeployment
  is upgrading (topology-status:267-271), with a message of four lines after
  the one of the version asked: the control plane pending its upgrade to
  `v1.37.0`, the first MachineDeployment upgrading, the second deferred,
  which the message then leaves out of those pending
  (topology-status:356-364), and the MachinePool upgrading (fact 11); the
  annotation of the step is `v1.36.4`, and
  the pending hooks hold the hook after the upgrade of the Cluster, whose
  pending is what keeps that annotation where the gate `RuntimeSDK` is on
  (desired:775-783); the Cluster carries the annotation `upgrade-concurrency`
  with the value `2`, and one entry of its workers has overrides.

The four sets of a topology in one state, each one Cluster with the objects
of its topology and a class of its own with its templates, named as the set,
in a namespace of its own, `freelens-capi-` and the name of the set; the
class is Healthy but for that of `topology-failed`:

- `topology-failed`: a Cluster whose `TopologyReconciled` is `False`
  `ReconcileFailed`, with a message about its class, and a class whose
  `status.observedGeneration` is below its generation, one of the states of
  a class on which SPEC-0001, R2.24 infers that the reconcile of its Clusters
  fails with such a message. The row Class of the Cluster shows the mark
  Older generation, and the row Topology of the class names the Cluster.
- `topology-hook-blocked`: a Cluster whose upgrade a hook blocks, with the
  line of the hook in its message.
- `topology-deferred`: a Cluster whose reason is
  `MachineDeploymentsUpgradeDeferred`, with three MachineDeployment entries,
  the second of which carries `hold-upgrade-sequence`, and no MachinePool: the
  first, at the version asked, reads done, with no mark and no "held by", the
  second its mark, and the third, which does not ask the version asked,
  "held by" the second.
- `topology-pending`: a Cluster of five MachineDeployments pending an
  upgrade, whose message names three and counts two more (fact 11).

The sixth set, `topology-shared-class`, in
`freelens-capi-topology-shared-class`, holds one Cluster with the objects of
its topology and no class: its topology names `topology-full` with
`classRef.namespace` set to `freelens-capi-topology-states` (fact 8). Its
`TopologyReconciled` is `True`, at `v1.37.0`, and it sets
`spec.availabilityGates` of its own. That field is what lets the three
modules above read the set as any other. The model reads the class of a
Cluster for its availability gates alone, and only when the Cluster has none
of its own (`src/common/status/conditions.ts:288-296`), and the unit support
looks for the class under the same condition (`test/status-views.ts:211`):
so the model gives this Cluster one result with its class read and with its
class not given, with no note of an input not given, in the unit support, in
the session of the Clusters, which builds its objects from its own folder,
and on the page, which reads the class when both namespaces are selected. The
expectation of the overview for the set holds no class, and the class that
its Cluster names counts once, in the expectation of `topology-states`,
whose Cluster names it too, so the sum of the two states is what the
overview counts with both namespaces selected, as the session selects them.
The tree of its Cluster reads the class in the namespace that the reference
names (SPEC-0005, P6), for which the support of the tree takes the namespace
of the classes already (`test/tree-sources.ts:96`). Inference, from those
lines: no module changes its shape for this set. The first pull request,
which brings the sets, proves the inference or corrects it: it writes the
expectations of the set and runs with it the unit cases and the sessions
that read every state. If a module of the support of the tests has to
change its shape for a Cluster with no class in its own set, the pull
request changes that module, with its cases, and names it under "Notes and
deviations". If a session of M1 or of SPEC-0008 would have to change its
shape, it does not: the pull request leaves the sixth set out, the case of
a class used from another namespace stays on the made-up objects of the
unit layer, which hold it already, and moves to the session of this view,
which then makes such a Cluster through the scripts and deletes it at its
end, as the session of the tree makes its large Cluster, and "Notes and
deviations" records it.

The sets follow the rules of the fixtures of SPEC-0002, with their times as
offsets from the time of each set, as those of every set, so the windows of
the sessions after the apply of the fixtures stay as they are. Two things in
them are new to the fixtures, and the pull request that brings the sets, the
first, writes their expectations for both: a set of several classes,
`topology-states`, where every set until now holds one class or none, which
the expectation of the overview for the classes of a state, a list of counts
by health, can hold (`integration/__tests__/overview-expectations.ts:383`),
and which the unit support reads by the name of the class
(`test/status-views.ts:211`), the names of the five being distinct; and one
Cluster whose class is in another namespace, that of
`topology-shared-class`, which the tree reads in the namespace that the
reference names (SPEC-0005, P6) and the details of a Cluster where their
view read that namespace (SPEC-0004, P31, "Its limits"; P11).

TESTING.md lists the sets and says so. The Cluster whose reason is
`MachineDeploymentsUpgradeDeferred` is written by hand under the condition of
fact 11: no hook blocks, the control plane neither starts nor runs an
upgrade, and no MachineDeployment is upgrading or pending, its first being at
the version asked. Without the sets, the health of a class other than
Healthy, the stages
beyond those of `upgrading`, the marks of the annotations, the reasons of
`TopologyReconciled` that no set holds, a class used from another namespace,
and the proof of P1 on real markup are shown by no fixture and proven by no
session.

### With the real project

On the demo cluster of SPEC-0002, with Freelens dev at `v2.1.0` (SPEC-0004,
P33), whose two workload clusters use one class, `quick-start`
(`docs/development/TRY-IT.md:71`): the row of the class against
`kubectl get clusterclasses`, its `Variables Ready` column and its age, read
by the scripts; the Clusters cell, 2, against the class references that the
scripts read of every Cluster with a jsonpath of `spec.topology.classRef`
alone; the names of the variables and of the patches of the details against
the names that the scripts read with a jsonpath of `name` alone, never the
object whole; the version asked of each Cluster against the version on its
row of `clusterctl describe cluster` (SPEC-0001, R4.25); and each part of the
Topology section, its version and its state, against `spec.version` and
`status.versions` of its object, read by the scripts, each side read again
until they agree, five minutes at most. It writes nothing.

### Manual verification

At the review of M2, in the app, on the demo cluster: the questions of the
design, each from the sidebar and from the details of a Cluster; and an
upgrade, followed in the Topology section. No write of it is made by hand:
development and tests write through the scripts of the repository alone
(AGENTS.md, "Safety rules"). Its first stages are those of the one command
that makes a workload cluster at `workloadKubernetesUpgradeFrom` of the pins
and asks the upgrade to `workloadKubernetesVersion` today,
`pnpm e2e:fixtures:capture upgrading`, on the real project, in the namespace
of the state (TESTING.md, "The fixtures", "Capturing them again"): while it
runs, Reconciled No `ClusterUpgrading`, the control plane in progress and the
MachineDeployment not yet, until the capture takes its objects and deletes
its cluster. An upgrade followed to its last stage, the control plane done,
the MachineDeployment in progress and then done, Reconciled turning to Yes,
and one held by the annotation `defer-upgrade` on the entry of the
MachineDeployment, with what the section says while it waits and once the
annotation is removed, need a command that the scripts do not have: the pull
request of the sessions adds it to the scripts of the test environment, a
command that, on the real project alone, after the check of the target that
every command of the scripts makes (TESTING.md, "Safety"), makes that
workload cluster as the capture does, asks the upgrade, sets and removes the
annotation when asked to, and removes its cluster at its end, with its row in
"Commands" of TESTING.md. Later, the recorded result:
date, role, outcome.

### The pass of SPEC-0007

The catalog of the walk (SPEC-0007, P5) gains, on the cluster of the
definitions: the sidebar entry "Cluster Classes"; the page with the namespaces
of every state; the details of the class of `healthy` and of each class of
P15; the panel in the details of the host of one class; the node of
a class in the tree with its shared sections; the page of the Clusters under
the chip of a class, and under it with the namespace of the class not
selected; and the details of the Clusters of `upgrading` and of the sets of
P15, for their Topology section. On the demo cluster: the page in
`default` and the details of its class. Each in a dark and in a light theme,
with the rules of the walk that a list and the details of a kind take
(SPEC-0007, P5 to P11). The buttons that this view adds say two words more of
the grammar of SPEC-0009, P10, `cluster-class` and `class` ("Keyboard and
focus"): the pull request that brings each button teaches the walk its word,
with its unit cases, and the words grow the list of SPEC-0007, P10; the
reference to a KubeadmControlPlaneTemplate says `control-plane`, the word
of SPEC-0011, once it is a button (P8). Until the last pull request brings
their entries, the page, its sidebar entry and the panel are listed as
pending in the catalog, in `PENDING_VIEWS`, which the third pull request of
SPEC-0008 leaves empty (`e2e/scripts/pre-review-catalog.mts:1416`), as
SPEC-0008 listed those of the Machines (SPEC-0008, "Notes and
deviations").

## Pull requests

Five, each a slice that its own tests cover, in an order in which no test
reads what a later pull request brings.

The order with the pull requests of the other specs of M2, in the same words
in both specs (SPEC-0011, "Pull requests"; SPEC-0012, "Pull requests"), with
the third pull request of SPEC-0008 on `main` before all of them:

- SPEC-0009 and SPEC-0010 state the order of their ten (SPEC-0009, "Pull
  requests"; SPEC-0010, "Pull requests"), which the two specs do not change.
  No pull request of SPEC-0011 or of SPEC-0012 follows one of SPEC-0009, and
  none of SPEC-0009 or of SPEC-0010 follows one of theirs.
- The fixture sets first: the second of SPEC-0011, its three sets, and the
  first of SPEC-0012, its six, in either order, before the first view of
  either spec. A pull request that brings a fixture set brings its
  expectations for every view and every session that is on `main` when it is
  merged, and a pull request that brings a view or a session brings its rows
  for every set that is on `main` when it is merged: with the sets of both
  specs merged first, no pull request of a set writes a row of a view of the
  other spec, and each view writes its rows for every set on `main` at
  once, those of both specs among them. Two sets of the other specs of M2,
  which are not on `main` and hold a control plane, may land after the
  first view of either spec: `rollout-states`, with the first pull request
  of SPEC-0009 (SPEC-0009, P14), and `machine-pool-states`, which holds a
  class too, with the third of SPEC-0010 (SPEC-0010, P12). The same rule
  holds for them: a view on `main` before such a set gets the rows of that
  set from the pull request that brings it, in its unit cases and in its
  session, and a view merged after it writes those rows itself ("Changes to
  the approved specs").
- The third and the fourth of SPEC-0011 and the third of SPEC-0012 follow
  the second of SPEC-0010, which brings the module of SPEC-0010, P2 and the
  parameter `owner` of the page of the Machines.
- The eighth of SPEC-0011 follows the fourth of SPEC-0011, which teaches the
  walk the word `control-plane`, and the third of SPEC-0012, which brings
  the details of a class and teaches the walk the word `cluster-class`. It
  brings the two buttons between the two views: the reference of a class to
  its KubeadmControlPlaneTemplate, which is text until then, and the class
  among the owners of a template (SPEC-0011, P13; SPEC-0012, P8, P9).
- The ninth of SPEC-0011 and the fifth of SPEC-0012, the sessions, each
  follow the others of their own spec, in either order; the ninth, which
  follows the eighth, holds the cases of the two buttons.
- What both views need comes once: the address with the kind in the
  parameter `details`, with the first of SPEC-0011 (SPEC-0011, P7); the
  function `isExpectedNotFound`, with the ninth of SPEC-0011, for the one
  404 that a session of the two specs expects, SPEC-0012 expecting none; the
  word of `data-capi-opens` of a button, with the pull request that brings
  the button (SPEC-0009, P10); and the registrations of `PENDING_VIEWS`,
  which each pull request adds and takes out for its own page, entry and
  panel alone (`e2e/scripts/pre-review-catalog.mts:1416`, empty once the
  third pull request of SPEC-0008 is merged).
- The limits of the steps are those that the third pull request of SPEC-0008
  leaves (TESTING.md, "Continuous integration", "The session of the
  Machines"): the step of the tests has `timeout 1500`, which is the window
  of the marks of the fixtures and cannot grow, its places of the walk
  sharing 900 seconds; the session of the Machines and the restricted
  session each run in a step of their own, under `timeout 900`. So no pull
  request of the two specs raises the limit of the step of the tests. The
  session of each view runs as the session of the Machines does, in a step
  of its own after an apply of the fixtures of its own, with a limit set
  from an estimate until a run in CI measures the step. The cases that each
  spec adds to the restricted session are held against the limit of the
  step of that session, which their pull request raises when they no longer
  fit. A pull request that adds a set or entries of the walk to the step of
  the tests reads the time of the step in the run of its integration tests
  and, when what it adds no longer fits the window, moves a session of that
  step to a step of its own, as the restricted session was moved, and never
  the limit. TESTING.md, "Continuous integration" records each measure, with
  its duration and its limit, in the pull request that takes it.

1. The fixture sets of P15, a part of their own and the first, as the set
   `machine-states` came as a part of its own (the commit "Add the fixture set
   machine-states, the first part of the third pull request of SPEC-0008"),
   since the unit tests of every later pull request read them: their files,
   the expectations of each, one Cluster for each state as the sessions
   expect, each of five sets with the class of its Cluster, one of them with
   five classes, and a sixth whose one Cluster names a class of another
   namespace (P15), their rows in the table of SPEC-0003, and TESTING.md.
   The five change the shape of no expectation and of no session; for the
   sixth the same is an inference of P15, which this pull request proves with
   the expectations of that set, or corrects as P15 says: by changing a
   module of the support of the tests, with its cases, or, if a session
   would have to change its shape, by leaving the sixth set out, either
   recorded under "Notes and deviations". It holds nothing of a view, is
   merged before the first view of this spec and of SPEC-0011, before or
   after the second of SPEC-0011, which brings the three sets of that spec,
   and reads the time of the step of the tests in its run, as the order
   above says.
2. The model of ClusterClass, the page, its sidebar entry (P3), the list with
   its columns, sorts and search (P5, P6), the Clusters of a class with the
   parameter `class` of the page of the Clusters, its chip and its search
   word (P4), with what that page says of a namespace that the filter does not
   select, the reads of the page, its ClusterClasses and its Clusters, and the
   read of the providers, the states that are not the happy one, with the row
   of the README, AGENTS.md, ARCHITECTURE.md and DESIGN.md, "Navigation", and
   the cases of `src/renderer/index.test.tsx` for the page, its entry, its
   model in `customResources`, the parameter `class` and the keys of
   `PENDING_VIEWS` ("Tests"). What
   the name of a row opens after this pull request: a minimal drawer of the
   extension, the `Drawer` of the host titled "ClusterClass: <name>", with the
   metadata of the host and the Status section from the row of the page, as
   the first pull request of SPEC-0008 opened one for a Machine (SPEC-0008,
   "Notes and deviations", what the name of a row opens), so that the button
   of the name, the parameter `details` and the focus given back come with
   the page. The list passes `onDetails` from this pull request on: without
   it the layout of the host opens the details of the host, with their edit
   and their delete
   (freelens:packages/core/src/renderer/components/kube-object-list-layout/kube-object-list-layout.tsx:300;
   SPEC-0001, A7).
3. The details of a class, in the place of the body of that drawer: the
   shared sections in the three places (P7), the references of its templates
   (P8), with the stores of the templates of P13 as dependent stores of the
   page, which the targets of those links alone read and which therefore come
   here and not with the page, where a reference to a class goes (P9), the
   kind of a class in the module of SPEC-0010, P2 (P10), the names of the
   status of a class and the members of the decision of 2026-12-08 in
   `variable-names.ts`, the tables of the sections Variables and Patches
   with their measures (P16), the check of Safety as P1 changes it, with its
   closed list and the cases that fail on a member outside it, and the
   stores of P14, with DESIGN.md, "Words", "An address for the details" and
   "What the details never show", the README, "Permissions", for the reads
   of P13 and P14, the cases of `src/renderer/index.test.tsx` for the panel
   in the details of the host and its key of `PENDING_VIEWS` ("Tests"), and
   the sentence of ARCHITECTURE.md, "What no model types", on what the one
   module reads ("Changes to the approved specs"). Its
   reference to a KubeadmControlPlaneTemplate is text, which the eighth pull
   request of SPEC-0011 turns into the button of P8, and it teaches the walk
   the word `cluster-class`, as the second teaches it `class`. The module of
   SPEC-0010, P2 comes with the second pull request of SPEC-0010: this pull
   request follows it.
4. The Topology section of the details of a Cluster with its stages (P11,
   P12), and the names of the overrides of a topology in `variable-names.ts`
   (P1), with the words of the section in DESIGN.md, "Words". It follows the
   third, whose names of the status of a class its row "Not set:" reads, and
   touches the details of a Cluster and no file of the details of a class.
5. The sessions in Freelens, the walk on the real project, the command of the
   scripts that "Manual verification" asks, the pass of SPEC-0007 with the
   new entries, TESTING.md and TRY-IT.md, and the roadmap row Done. Its
   session runs in a step of its own of the integration workflow, after an
   apply of the fixtures of its own, with its limit and its measure in
   TESTING.md, "Continuous integration", and its cases of the restricted
   session are held against the limit of the step of that session (the
   order above). It follows the others.

## Changes to the approved specs

- SPEC-0004, P1: the model of ClusterClass of `context-models.ts` is replaced
  by the model of this view; the status model reads the same fields through
  it. ARCHITECTURE.md, "What no model types", names the model among those that
  leave out
  the variables and the patches, with the interfaces that it does not declare
  ("The model of a ClusterClass"). Its sentence "No model types a field that
  holds what a variable is set to", which goes on to say that one function
  of `src/common/views/` reads the names of the variables and of the patches
  and that the check of Safety finds those names nowhere else, stays true of
  every model, and changes in what that function reads: beside the names,
  the members of the closed list of P1, each a boolean, a word of a closed
  set or a name, as the maintainer decided on 2026-12-08, and no member
  outside that list.
- SPEC-0004, P6 and "The list": the page of the Clusters gains a second
  parameter, `class`, with its chip (P4), and, among its states that are not
  the happy one, the words of a value of `class` whose namespace the filter
  does not select, in the place of its rows or as a notice over them (P4;
  SPEC-0004, P25), or, for a namespace that is selected and held back, the
  words of SPEC-0004, P25 as they are; its ClusterClass column becomes a
  button to the details of the class on the page of the ClusterClasses,
  whenever the topology of the Cluster names a class, whether or not the page
  read it (P9).
- SPEC-0004, P18: a link is shown there only when its target is in the store
  that the view read. The reference to a class from a page of a kind, the
  ClusterClass column of the page of the Clusters, departs from it: it is a
  button with no read of its target, and the details that it opens say when
  the class is not there or could not be read (P9), as SPEC-0009, P12 departs
  from the same rule for its kind. The reference of a class to its
  KubeadmControlPlaneTemplate departs from it the same way, since no view
  may list that kind (P8; SPEC-0011, "Safety"). Every other reference of
  this view keeps P18 (P8, P13). DESIGN.md, "Navigation", records the
  departure, beside the
  one of SPEC-0009.
- SPEC-0004, P14: the search of the page of the Clusters gains one word, the
  reason of `TopologyReconciled` of each Cluster, as written (P4).
- SPEC-0004, "The details", 5: the Topology section gains the rows of P11 and,
  while an upgrade is on, those of P12, under which the pending hooks then
  show; the class keeps its link to the tree, and gains its health. Two things
  of the section of today change: the control plane becomes a row among the
  parts, the first, where its replicas stand in a row of their own today; and
  a number of replicas that the topology leaves unset reads "not set by the
  topology", in the words of SPEC-0009, P8, where it reads N/A with a tooltip
  today (P11).
- SPEC-0005, P17 and P20: the details of the node of a ClusterClass render the
  shared sections of P7 in the place of the two rows of names; the links from
  them keep the rules of the tree, and no button there opens a page
  (SPEC-0005, P5; SPEC-0009, P10: not changed). SPEC-0005, P8: the templates
  of a class
  that only the class names, left to M2 there, stay out of the tree, and the
  details of the class show them (P8). SPEC-0005, "Notes
  and deviations", the names of the variables and of the patches:
  `variable-names.ts` reads two lists of names more, those of the status of a
  class and those of the overrides of a topology; by the decision of the
  maintainer of 2026-12-08 it reads, beside the names, the members of a
  variable and of a patch that are a boolean, a word of a closed set or a
  name alone, which the sections Variables and Patches show as tables (P1,
  P16), where that note kept the view to the names; and the check of Safety
  changes in that module, from the five words that its code may not name to
  the closed list of the names that it may read as a member or name as a key
  of a destructuring pattern, the fields on the way to the lists, `name` of
  an entry, those members and the methods that it calls, with the type
  annotations, the
  labels of a switch, the imports and the keys of what the module returns
  told by their construct and held by no list (P1).
- SPEC-0006, P7: the filter by state of this list is its search on the words
  of the state columns (P5); the buttons of the overview stay. Nothing else
  changes in the overview: the door of its panel of the ClusterClasses keeps
  opening the Clusters that hold them (SPEC-0006, "The numbers"), as
  SPEC-0009, P11 left the overview as it was.
- SPEC-0007: the pass gains the entries of "The pass of SPEC-0007", and the
  list of the words of SPEC-0007, P10 the two of this view, beside the one of
  SPEC-0011.
- SPEC-0009, P10: the table of the words of `data-capi-opens` gains the rows
  of `cluster-class` and of `class`, in its form ("Keyboard and focus"),
  beside the row of `control-plane` that SPEC-0011 adds to it; the parameter
  `owner` of the page of the Machines gains no kind from this spec.
  SPEC-0009, P15: the rule applies to the parameter `class` of the
  page of the Clusters, with the difference that the page may still have rows
  (P4). SPEC-0009, P3 and SPEC-0010, P5: the Version cells of the lists stay
  as they are; the rows of the parts of a topology word the versions as they
  do and show the number of each version reported beside it, where those
  cells keep it in a tooltip (P11). SPEC-0009, P11: a reference to a class
  from a page of a kind opens
  its details on its page (P9); the rule that sends a KubeadmConfigTemplate
  to its node in the tree does not reach a template of a class, which is text
  (P8).
- SPEC-0010, P2: the module of the sections of a kind with replicas takes the
  kind of the part of a class (P10).
- SPEC-0003: no rule changes. Its table "The fixtures of SPEC-0002 give these
  results" gains the rows of the sets of P15.
- SPEC-0002 and TESTING.md, "The fixtures": the six sets of P15 are sets
  written by hand, which a capture of every state leaves out, each of one
  Cluster as every set is; they are the first with a set of several classes
  and with a set whose Cluster names a class of another namespace and that
  holds no class of its own (P15). The
  scripts of the test environment gain the command that "Manual verification"
  asks, which follows an upgrade to its end on the real project.
- DESIGN.md, "Navigation", "The sidebar": the root entry gains the child
  "Cluster Classes" (P3); "An address for the details": the ClusterClasses
  have the page of their kind, and a reference to a class from a page of a
  kind is a button with no read of its target, the departure from SPEC-0004,
  P18 that P9 states. DESIGN.md, "What the details never show": the
  one function reads the names of the status of a class and of the overrides
  of a topology too, and the members of the closed list of P1, none of which
  is free text. DESIGN.md, "Words": the words of this view, and the one form
  of a count of a kind.
- SPEC-0009 and SPEC-0010, "Pull requests", where a pull request raises the
  limit of the step of the tests that it finds: not changed there. The pull
  requests of this spec apply TESTING.md, "Continuous integration" as the
  third pull request of SPEC-0008 leaves it, where that limit is the window
  of the marks and cannot grow: the session of this view runs in a step of
  its own ("Pull requests").
- SPEC-0009, the first pull request, which brings the fixture set
  `rollout-states` (P14), and SPEC-0010, the third, which brings
  `machine-pool-states` (P12), each with its expectations in the views and
  the sessions that are on `main` when it is merged: merged after a view of
  SPEC-0011 or of SPEC-0012, each also writes the rows of its set for that
  view, in its unit cases, those that read every set with no list among
  them, and in its session, so that `main` stays green ("Pull
  requests"). Their order is not changed.
- ROADMAP.md: the row of this spec, linked, and, under "Changes of scope",
  the entry of 2026-12-08 for what stays out of M2 of a variable and of a
  patch (P1).

## Notes and deviations

Filled during implementation. The rules proposed here:

- **P1**: of a variable and of a patch, the name and, as the maintainer
  decided on 2026-12-08, the members that are a boolean, a word of a closed
  set or a name alone, never free text or any JSON; no model types them, one
  module reads them, and the check of Safety holds the closed list of the
  names that the code of that module may read as a member or name as a key
  of a destructuring pattern, every other construct told by what it is and
  `default` and `description` in no list;
  a name of the status alone reads Discovered only while the status is
  current, and In the status alone otherwise, in words that say what the view
  knows and no cause, since a conflict and a call that failed both land
  there.
- **P2**: one page, of the ClusterClasses; the managed topologies are the
  Topology section of the details of a Cluster.
- **P3**: the sidebar entry "Cluster Classes", with the order 80, after the
  one child of the row of the control planes, at 70.
- **P4**: the Clusters of a class, where they are counted and how the line
  says it, the parameter `class` of the page of the Clusters with its chip,
  what that page says when the filter does not select the namespace of the
  class, or selects it and holds it back, the reason of `TopologyReconciled`
  among the search words of that page, and the Clusters that the row
  Topology of the details of a class names, as buttons, for a reason that
  weighs as an issue.
- **P5**: the search words, the names of the Clusters among them as the
  filter by Cluster of this list, and the default sort by the name.
- **P6**: the Status cell, from `VariablesReady`, then the first issue.
- **P7**: the shared sections of the details of a class in the page, the host
  and the tree, where what counts Clusters counts the Cluster of the tree
  alone.
- **P8**: a template of a class by the rule of its kind: a template of a
  provider a link to the details of the host, a KubeadmConfigTemplate text,
  a KubeadmControlPlaneTemplate a button to its details on the page of the
  control planes, with no read of it, and text in the tree, an inline
  template its kind.
- **P9**: where a reference to a class goes: a button whenever a topology
  names a class, read or not, which departs from SPEC-0004, P18 for this one
  reference, and the class among the owners of a
  KubeadmControlPlaneTemplate by the same rule.
- **P10**: the kind of the part of a class in the module of SPEC-0010, P2.
- **P11**: the rows that the Topology section of a Cluster gains, the control
  plane among its parts, by the reference of the Cluster and with no class,
  the word "(asked)" after the version asked in the list of the class, the
  number beside each version that a part reports, none where the entry has
  no replicas, and "held by" on the entries that another holds and that are
  not at the version asked.
- **P12**: the upgrade of a topology as its stages, in the order of the rows,
  the control plane first and the two kinds of workers side by side: for the
  control plane from the activity Upgrading of the model, for the workers
  from the versions that the project wrote, with the state at a step between
  two steps of a plan, no stage for a part whose kind was not read, the
  Unknown of the model as the headline when the model leaves the upgrade
  unread, no reason per part but what a user wrote in the topology and, in
  the tooltip of "not yet", the rule of how many of a kind upgrade at once,
  and no plan of the view's own.
- **P13**: the templates of the providers as dependent stores, at the version
  of their reference, one store for each group, kind and version named,
  through the APIs that the host registered, from the
  definitions or, when their list is refused, from the discovery, with no
  definition asked for.
- **P14**: the stores of the details of a class outside the namespaces of the
  filter, whose count stays a door to the page of the Clusters.
- **P15**: six fixture sets, each of one Cluster: `topology-states` with five
  classes and the Cluster of two steps, with what each of its parts reads,
  its MachinePool in progress beside its first MachineDeployment; four with
  a class of their own; and `topology-shared-class`, whose Cluster names a
  class of the first set from another namespace and sets availability gates
  of its own, so that no session changes its shape, an inference that the
  first pull request proves or corrects, leaving that set out if a session
  would have to change.
- **P16**: the tables of the sections Variables and Patches of the details
  of a class, their columns, the words of each cell, and what gives way in
  a narrow drawer, down to a floor under which a table scrolls sideways
  inside its own box.

Departures from the kit: none. From AGENTS.md: the model of this spec does
not give every Go struct an interface, by the exception that AGENTS.md states
for what a variable and a patch hold (P1); and the `KubeApi` and
`KubeObjectStore` subclasses of the model are never instantiated there, while
the stores of P14, as those of SPEC-0004, P31 and of SPEC-0008, P7,
instantiate the `KubeObjectStore` of the model with the API that the host
registered, under the same rules.

Decided while writing, under the delegation for M2:

- The exit of M2, "every list filters by Cluster and by state" (ROADMAP.md,
  M2), is met on the list of the classes by a search on the names of the
  Clusters that use a class, with no parameter `cluster` and no chip, where
  the other lists of M2 have both (SPEC-0008, P2). A Cluster names one class
  and several Clusters use it, so a chip of one Cluster would leave one row
  (P5). A point for the review of M2, below, answered on 2026-12-28.
- The model types none of the members that the decision of 2026-12-08 lets
  the view show, and `variable-names.ts` keeps its name (P1).
- The tables of the Variables and of the Patches, their columns and their
  words, and, under their floor, the rule of the table of the Members of a
  control plane (P16; SPEC-0011, P10).
- The details of the node of a class in the tree hold no button that opens
  the page of the class, where the draft of this spec had one: no button of
  the tree says a word of `data-capi-opens` (P7; SPEC-0009, P10).
- The session of this view is a file of its own, in a step of its own of
  the integration workflow, and no pull request of this spec raises the
  limit of the step of the tests ("Pull requests").

The inference of P13 on the user of S2, a link with the list of the
definitions refused, is proven by the restricted session, or corrected here
by the pull request of the sessions.

Decided by the maintainer on 2026-12-08, on the first question that the
draft of this spec asked, what the view shows of the variables and of the
patches of a ClusterClass beside their names: the names and, beside them,
the members that are booleans, enumerations or names alone, never free text.
Of a variable of a class, `required`, the `type` of its schema, and, from
the status, `definitionsConflict` and `from`; of a patch, whether it has an
`enabledIf`, never its text, whether it is inline or external, and the
`apiVersion`, the `kind` and the parts that the selector of each definition
matches. The `description` of a patch is free text and stays out, with every
value, default, example, entry of an enum, rule of validation, metadata
block, JSON patch, text of an `enabledIf` and setting. P1 states it with its
sources, P16 the tables that show it, "Safety" the checks that hold it, and
ROADMAP.md, under "Changes of scope", what stays out of M2 and why, as the
kit asks of what moves out of the scope (kit, `docs/specs.md`, "The
roadmap"). What SPEC-0024, the form that creates a Cluster from a class,
needs of the schemas stays that spec's own rule.

Confirmed by the maintainer on 2026-12-08, on two readings of that decision
that the joint pass of SPEC-0011 and SPEC-0012 asked:

- **What a selector matches.** The parts that the selector of a definition
  of a patch matches include the names of the worker classes that it
  writes, in `machineDeploymentClass.names` and in `machinePoolClass.names`,
  patterns among them, beside the two booleans `controlPlane` and
  `infrastructureCluster`. The view shows each name as written, a pattern
  with a tooltip that says what it matches (P1, P16).
- **A variable of the status alone.** For a variable that the status of a
  class alone holds, `required` and the `type` of its schema are read from
  its definitions in the status too, each value once, with the `from` of
  its definition when they differ (P1, P16).

Both read members that the decision already names, so the closed list of
the check of Safety holds them with no name more ("Safety"), and the unit
cases of `variable-names.ts` and of the details cover them ("Tests").

Settled with SPEC-0011, which lands with this spec in one pull request. Each
point is stated once, in the spec that owns it, and cited by the other:

- The sidebar: "Control Planes" at 70, the one child of its row (SPEC-0011,
  P6), and "Cluster Classes" at 80 (P3). `customResources` gains the model
  of KubeadmControlPlane there and that of ClusterClass here.
- The KubeadmControlPlaneTemplate: its details, its address and its read are
  of SPEC-0011 (SPEC-0011, P7, P13, P15). The reference of a class to it, a
  button in the place of the text, is P8 here, and its class, from its owner
  reference, is a button by P9 here. The eighth pull request of SPEC-0011
  brings both buttons, after the third of this spec. The text stays for the
  KubeadmConfigTemplate, which SPEC-0014 gives no page (SPEC-0014, P9). The
  templates that only a class names stay out of the tree (SPEC-0005, P8; P8).
- The words of `data-capi-opens`: `cluster-class` and `class` here
  ("Keyboard and focus"), `control-plane` there (SPEC-0011, P7), each a row
  of the table of SPEC-0009, P10, in its form.
- The parameter `owner` of the page of the Machines: SPEC-0011 gives it the
  kinds of the control planes (SPEC-0011, P11), and this spec gives it none
  ("Keyboard and focus").
- The versions of a control plane: the words of the Version cell are of
  SPEC-0011 (SPEC-0011, P8), the row of the control plane of a topology says
  the same words (P11), and SPEC-0010, P5 owns the order and the comparison.
  The stage of the control plane in the upgrade of a topology is the
  activity Upgrading of the model, which the list of the control planes
  shows (P12), and the Rollout section of the details of a control plane
  says how far its members have gone (SPEC-0011, P12). Its row here opens
  the tree at its node, as SPEC-0011, P11 keeps it inside a view of one
  Cluster.
- The module of SPEC-0010, P2: this spec gives it the part of a class (P10),
  and SPEC-0011 the kind KubeadmControlPlane; neither changes the rows of
  the other.
- The fixture sets: six here (P15) and three there (SPEC-0011, P16), no
  namespace and no name in common, one Cluster each, the sets of each spec
  in a pull request of their own, merged before the first view of either.
- The pull requests of the two specs: one order, in the same words in both
  ("Pull requests").

Decided while implementing the first pull request, the fixture sets of P15,
under the delegation for M2:

- The sixth set: the inference of P15 holds for what the sessions expect and
  not for the unit support. No expectation changes its shape for
  `topology-shared-class`, and the sessions change for it only in how they
  search a list by a name, the last point of this list; its tree, the first of
  a set whose class is in another namespace, is first opened in Freelens by the
  run of the integration tests of the pull request. The unit support gains one
  helper, `fixtureSetWithClass` of `test/fixture-sets.ts`: the objects of a set
  with the class that its Cluster names in another namespace, taken from the set
  of that namespace. What expects the class of a Cluster reads a set through it:
  `test/tree-read-rows.ts`, `test/tree-expectations.test.ts`,
  `test/pre-review-catalog.test.ts`, `test/fixture-coherence.test.ts`,
  `src/common/views/cluster-tree.test.ts`, `src/common/views/context.test.ts`,
  `src/renderer/details/object-details.test.tsx` and, for this set alone,
  `src/common/status/fixtures.test.ts`. `test/status-views.ts` and
  `test/tree-sources.ts` stay as they were.
- The first set of several classes changes a case that P15 does not list, of
  `src/common/views/overview-counts.test.ts`. It gave a class in the place of
  the Cluster that uses it, which no set showed, every class being Healthy and
  current or, in `no-status`, of the same name as its Cluster. It now counts a
  class for the Cluster that names it, and leaves out the four that no Cluster
  names (SPEC-0006, P4, P5).
- `topology-failed`: its class was changed to name a template that is not
  there, which keeps `status.observedGeneration` behind until someone acts
  (SPEC-0001, R2.35). The model reads the class Healthy with the mark Older
  generation, since its `RefVersionsUpToDate` is `Unknown`, and a condition
  other than the summary that is `Unknown` is no issue: what P15 excepts in
  "the class is Healthy but for that of `topology-failed`" is the mark.
- `topology-hook-blocked`: the hook is blocked by an annotation that a user sets
  on the Cluster, `before-upgrade.hook.cluster.cluster.x-k8s.io/` and a name,
  whose line in the message the release writes from the annotation alone, where
  the answer of an extension would have put a made-up text.
- `topology-states`: the pending hooks of its Cluster are two,
  `AfterClusterUpgrade`, which P15 names, and `AfterWorkersUpgrade`, which the
  release marks as the control plane takes a step. Its MachinePool asks for one
  replica and has two Machines, the new one ready and the old one draining, so
  `upToDateReplicas` is 1 and the pool scales down: a Machine of a pool takes
  its version from the kubelet of its Node, and the development provider deletes
  the old one once the new one is provisioned, so `status.versions` holds the
  two versions that P15 asks only while the old one is deleting. The health
  checks of its class leave a Machine 600 seconds to get its Node, as those of
  every set (SPEC-0003). The remediation template that the class `batch-worker`
  names, and the MachineHealthCheck of its MachineDeployment with it, is of a
  made-up group, `remediation.example.com`, whose kind no definition of the test
  environment has, so the set does not hold it. The rule of validation of its
  class says its `reason`, `FieldValueInvalid`, which the definition gives as
  the default, since the check of the fixtures compares what reads back with the
  file.
- An apply gives a ClusterClass its generation by a change of
  `spec.kubernetesVersions`, set and unset, as it does by one field of each
  other kind that needs it (`e2e/scripts/fixtures.mts`; TESTING.md, "On the
  first tier"). Three classes need it: `topology-older-generation` and the class
  of `topology-failed`, by P15, and `topology-call-failed`, whose spec no longer
  defines a variable that its status keeps.
- What the sets start from: `topology-pending` from `upgrading`, four others
  from `healthy`, and `topology-states` in the shape of the objects of five
  sets. None holds the ClusterResourceSet of those sets, its binding or the
  label `cni` that it selects, so that no name of an object is shared (P15).
  Where the state of a set rests on a feature gate, its README says it:
  `RuntimeSDK` is on in `topology-states`, `topology-shared-class` and
  `topology-hook-blocked`, and off, its default, in `topology-deferred` and
  `topology-pending`; `MachineTaintPropagation` is on in the first two, for the
  taints of `topology-full`. The conditions of the availability gates, and those
  of the readiness gates that the release does not write, are made up, of types
  that start with `example.com/`.
- The marked texts are fifteen, each `never-shown-` and the name of its place,
  held there by a case of `test/environment.test.ts`. What a patch of
  `topology-full` writes, a value and a template, is in the
  `preKubeadmCommands` of the objects of the topology too, a field that no view
  of the extension reads.
- `test/fixture-coherence.ts`, which P15 does not ask, checks what the objects
  of a set say of each other: their counters and versions, the messages and the
  conditions that they repeat, their owners, names, generations and times, the
  weight that the development provider writes on the DevMachine of a control
  plane Machine, and an upgrade: the plans of the Cluster, the versions that the
  lines of its message name, and the annotation of its step. A plan is held
  against the versions of the control plane and of the workers, since a plan
  with a step less can give the same message, whose lines leave out the version
  that their objects are taking. The annotation follows the hook after the
  upgrade where the feature gate `RuntimeSDK` is on, which a set shows by a hook
  that waits or that blocks, and the plans where it is off. Each of its fourteen
  rules has a case that breaks it. It finds nothing in the six. In the sets
  before them it finds something in two, which stay as they are: in
  `machine-states`, the `status.versions` of the MachineSet leaves out
  `v1.36.4`, the version of the kubelet of one of its Machines; in
  `scaling-down`, a capture, `currentHealthy` and `remediationsAllowed` of a
  MachineHealthCheck still count a Machine being deleted. Its tests also hold the
  words of the messages of the six: with the names, the versions, the numbers and
  the times left aside, each line is a line of a set captured from the real
  project, but for those that a case writes out from the sources of the release,
  and for the messages of the classes, which the cases of the sets write out.
- The Upgrading of `topology-hook-blocked` and the one of `topology-deferred`
  are Blocked, in the tone of a warning at any time (SPEC-0003, P18, P31), which
  the expected marks of the tree and the rows of the session of the Clusters say
  by `blocked`, the field that the sets of SPEC-0011 brought (SPEC-0011, "Notes
  and deviations"). With the Remediating of `control-plane-single` the two are
  the first rows of "What is changing" in the overview, as its session expects
  (`integration/__tests__/overview.tests.ts`).
- The walk of SPEC-0007 opens the details and the tree of the Cluster of each
  set, twelve entries more, 115 on the cluster of the definitions. The limits of
  its places become 70, 195, 78, 213, 92, 74, 74 and 100 seconds, 896 of the 900
  that they share, each more than one and a half times the slower of the two
  runs that measured 103 entries (SPEC-0011, "Notes and deviations"), until a
  run with the 115 is measured (`integration/__tests__/pre-review.tests.ts`).
  The pull request reads in its run the time of the walk, of the step of the
  tests and of the apply of the fixtures, 35 sets where there were 29, for which
  the short scope has 180 seconds.
- The Clusters that need a look are 23 with these sets, 24 since that of
  SPEC-0010, P12, 25 since that of SPEC-0013, P14 and 26 since that of
  SPEC-0014, more than the twenty rows of the list of the overview, so the
  case of its session that reads the lines of the cells, their marks and the
  order scrolls the list and reads every row, as SPEC-0011, "Notes and
  deviations" asks of the set that brings one more
  (`integration/__tests__/overview.tests.ts`).
- The files that differ from the list of P15, beside those above. Left as they
  are: `e2e/scripts/sets.mts`, which takes the states from `states.mts`;
  `src/common/views/machine-cells.test.ts`, whose case over the sets that hold
  Machines finds them by itself; and
  `src/renderer/pages/machines-page-v1beta2.test.tsx`, which reads the sets that
  it names. Changed: `test/tree-checks.test.ts`, for an Upgrading that is
  Blocked; `test/machines-checks.test.ts`, for the count of the Machines, 85 of
  33 sets; `integration/__tests__/pre-review.tests.ts`, for the limits;
  `src/common/status/cluster.test.ts`,
  `src/common/views/machine-details.test.ts`,
  `src/renderer/api/machine-pool/machine-pool-v1beta2.test.ts` and
  `test/status-objects.ts`, for their comments; and AGENTS.md and SPEC-0009, for
  their counts.
- Two sessions were red at the same place in three runs in CI out of three. Each
  held an assumption of its own that these sets are the first to break; the
  views were right, and none changes:
  - the session of the Clusters found the row of a Cluster by a search of its
    name and waited until every row listed had that name. The search also
    matches the class, with its namespace when it is another (SPEC-0004, P7,
    P14), so the name of the Cluster of `topology-states` keeps the row of
    `topology-shared-class` too, and the wait never ended. The wait is now
    `waitForRow` of `integration/__tests__/list-search.ts`: the row asked, by
    its name or its address, is there once, and every other row holds the name
    in one of its cells. The sessions of the Machines and of the overview, which
    had the same wait, take it too. The list of the overview searches the class
    and has no column for it, so that session names the class of the one Cluster
    that takes it from the namespace of another;
  - the session of the overview expected the three rows that are Blocked in the
    order of the times of their conditions. The start of an activity is never
    before the creation of its object (SPEC-0003, P34), the API server writes
    the creation at the apply, and the conditions of a set are older than its
    apply, so on the cluster of the session the order is that of the apply,
    which creates the sets one after the other: `control-plane-single`,
    `topology-hook-blocked`, `topology-deferred`, the reverse of what the unit
    case reads at the capture. The session now reads the creation and the
    condition of each of the three on the cluster, expects the later of the two
    as the start that the row shows, and the rows in the order of those starts,
    two of the same second by the namespace and then by the name of their
    Cluster, as the page orders them (SPEC-0006, P9). A unit case holds that
    expectation against the rows of the page, with every set applied two seconds
    after the one before, and all in the same second.

For the review of M2:

- The filter by Cluster of the list of the classes, which is its search on
  the names of the Clusters that use a class, with no parameter `cluster`
  and no chip (P5).
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it stays its search, since a Cluster names one class and a chip
  would leave one row.
- Whether M3 gains an action for two changes of a topology that are in no
  row of it: changing what a Cluster sets for a variable, and a rebase of a
  Cluster onto another class, which the webhooks check for compatibility
  (fact 14). This view shows what both act on and does neither; today the
  editor of the host does them (ROADMAP.md, "Out of scope"). It is a matter
  of scope and of the roadmap, for the maintainer at that review: the
  approval of this spec does not wait for it, and nothing here rests on it.
- The tables of the Variables and of the Patches under their floor, which
  scroll sideways inside their own box (P16), with the table of the Members
  of a control plane (SPEC-0011, P10).
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: they stay so, as that table does.
- The names of the classes in the column Applies to, which wrap where P16 cuts
  them (the notes of the third pull request, below).
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: they wrap, since a name that is cut before its first letter tells
  nothing without the tooltip.
- Whether the tree gains a door from the node of a class to the page of the
  class, which no approved rule gives it (P7).
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it does not. The details of the node have the sections of the
  class that its page shows, with the Cluster of the tree alone among those that
  use it.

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
delegation for M2, as in SPEC-0009: at `v2.2.0` a reload of a watch that fails
keeps what the store holds, so the list keeps its rows, under the words of a
refresh that failed, where "Stale" has a list that the reload emptied, and the
details read through stores of their own (P14) are expected to say it in their
Status, as those of a Machine do (SPEC-0004 and SPEC-0008, "Notes and
deviations"). The error boundary of a section is the one of the host, with a
string as its key, and the session with the real project runs on 2.2.0
(SPEC-0001 and SPEC-0002, "Notes and deviations"). The other sentences of this
spec stay as approved.

The fourth pull request brings the Topology section of the details of a Cluster
with its stages (P11, P12), the names of the overrides of a topology (P1) and
the words of the section in DESIGN.md. Decided while implementing, and not by
the maintainer, under the delegation for M2, each for the review of the
milestone:

- **The section is a module of its own.** `src/common/views/cluster-topology.ts`
  makes it from the details of the Cluster, its parts and the reads of the view,
  and its cases, which "Tests" lists under `cluster-details.test.ts`, are in
  `src/common/views/cluster-topology.test.ts`: one file for both would be too
  long to follow. The class of the Cluster is a part of `ClusterParts`, by the
  function that the overview reads it with.
- **The health and the activities of a part show while an upgrade is on.** P11
  lists the cells of a row without them, and P12 adds them "beside the state" of
  the stage: they are one column, State, which comes and goes with the column
  Stage. The sections of the control plane and of the workers show them always.
- **The marks of an entry are the names of the annotations without their
  prefix**, `defer-upgrade` and `hold-upgrade-sequence`, as P11 writes them; the
  tooltip has the whole key.
- **An object that asks no version** turns no upgrade on, since it asks no other
  version than the one asked of it; while an upgrade is on for another reason,
  its stage is "not yet", by the last of the five tests of P12, but for a
  control plane to which the model gives the activity Upgrading, which is in
  progress. Its version reads N/A.
- **A kind that the cluster does not serve** reads "Not read." with why, and not
  "no object yet", which P12 keeps for a kind that was read.
- **The number beside a version of a MachinePool counts "replicas"** in its
  tooltip: whether they are Machines is known from the infrastructure pool
  (SPEC-0010, P4), a kind that the details of a Cluster do not read, and this
  spec adds no read to them.
- **The headline is the Unknown of the model only when `TopologyReconciled` is
  what the model could not read.** An Unknown among the activities of the
  Cluster that has another cause, as a MachineDeployment whose activities could
  not be read, says nothing of the upgrade, which then reads "Not reported as
  upgrading". P12 gives the headline "the Unknown of the model with its note",
  and the model has no note for that condition: the one that its mark can hold
  is of another cause, a control plane read through its contract that writes
  none of the conditions of its activities. So the view writes the tooltip,
  that whether a Cluster is upgrading is read from `TopologyReconciled`, which
  does not say it here, and that the row Reconciled shows what is there.
- **A Cluster that is being deleted reads "Not reported as upgrading"** while a
  plan or a version keeps the rows of an upgrade, also with
  `TopologyReconciled` missing: the model reads no upgrade of it and gives no
  Unknown (SPEC-0003, D3), and the view makes no mark of its own.
- **The `version` of an entry turns no upgrade on by itself.** P11 takes it as
  the version asked of the part "so that both releases read right", which does
  not hold at `v1.15.1`: the field is in the API and in the webhook, behind the
  gate `ClusterTopologyWorkerVersionPinning`, off unless set, and the topology
  controller still computes the version of each part of the workers from
  `spec.topology.version`
  (cluster-api-v1.15.1:exp/topology/desiredstate/desired_state.go:1118, 1456;
  docs/book/src/reference/releases/migrations/v1.14-to-v1.15.md:29, "not yet
  completed"). An object that stays at the version of the topology, over the one
  that its entry pins, would read as an upgrade that never ends. The row says
  "pinned at <version>" beside the version that the object asks, and, while an
  upgrade is on for another reason, its stage compares the two. To read again
  with the release whose controller takes the field.
- **An entry that pins its version is never "held by" another, and its "not
  yet" has no tooltip**: the project puts such an entry outside the upgrade
  sequence of the Cluster (cluster-api-v1.15.1:core/webhooks/admission/cluster.go,
  `validateWorkerVersion`), so neither the entry before it nor the count of the
  parts that upgrade at once is why its object does not ask the version that it
  pins.
- **The name of a control plane of a provider opens the details of the host**,
  the link that its reference has in the section of the control plane of the same
  details (SPEC-0004, P13). P11 describes the link of today as the one to the
  node in the tree, which is that of a KubeadmControlPlane alone.
- **A class outside the namespaces that the view reads** says "Not read." with
  "This view does not read the ClusterClasses of the namespace <namespace>.",
  since the words that the other references have for it name the namespace of
  the Cluster. The health of a class that was read waits for the read of the
  controllers.
- **Why a part was not read is text in its cell**, after "Not read.", in the
  columns Versions and Stage; the message of each answer that refused it is in
  the tooltip.
- **The tooltip of the versions says why none is reported**, in the words of the
  Version cells of the lists (SPEC-0010, P5), which P11 does not name.
- **The table has its name, "Parts", on a line over it**, in the color of the
  name of a row, and not as a title of the drawer, which names a section. No
  text of the table is cut: a row takes the lines that it needs.
- **"none" for no pending hook**, as "Words" has it, where the row read "None",
  with an upgrade on or not.
- **The names of the status of a class** are read by a function of
  `variable-names.ts` that this pull request brings, `definedVariableNamesOf`,
  for the row "Not set:", since it does not rest on the third pull request: with
  both merged, one reading of those names stays.

Decided while implementing the second pull request on 2026-12-26, under the
delegation for M2:

- **The health of the Clusters in the count.** The count by health of the
  tooltip gives the model each Cluster with its class and the controllers of the
  providers, and nothing else, since the page reads the ClusterClasses and the
  Clusters alone ("The reads"). The model then leaves the MachinePools of a
  Cluster out of its health and notes it, and the tooltip says "Their health
  leaves out their MachinePools, which this page does not read." So a Cluster
  with a failing MachinePool can count as Healthy here and read Degraded on the
  page that the count opens. A Cluster is never given the context that the
  page of the Clusters builds, where a kind that this page does not read would
  stand as read and empty, with no note. The other way, to read the
  MachinePools, their Machines and the health checks on this page too, stays
  open to the maintainer for the review of M2.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: the count leaves them out. Three more kinds read and watched would
  serve one tooltip, which says what it leaves out.
- **The count by health is words, with no tone**, since the tone of a health
  comes from activities whose inputs this page does not read.
- **A namespace of the Clusters held back.** A load that fails for one namespace
  holds back every namespace of that load, since the store of the host names
  none in a failure (SPEC-0004, P25). The cell reads "at least <n>" from the
  namespaces that are not held back, and "Not counted" where they hold no
  Cluster of the class or where every one is held back, never 0. The label of
  the button, which a reader of the screen says in the place of the number, is
  then "Open the Clusters of the ClusterClass <name>, at least <n>". Where the
  cluster serves no Clusters at `v1beta2`, the cell reads "Not
  counted" too, with "This cluster serves no Clusters at
  cluster.x-k8s.io/v1beta2."
- **Where it was counted**, in the words that P4 leaves open: "counted in the
  namespace <a> alone", "counted in the namespaces <a> and <b>", "<a>, <b> and
  <c>", and, past three, "<a>, <b>, <c> and <n> more". The tooltip of the cell
  names three, since a tooltip holds no other tooltip: every one by name comes
  with the section Clusters of the third pull request. The label of the button
  is "Open the 1 Cluster of the ClusterClass <name>" at one. "Counted in every
  namespace" asks, beside a load over the whole cluster, that the filter still
  selects every namespace of that load and that none is held back or still to
  load: a filter narrowed after it would otherwise claim too much; nor is it
  said past the budget of the watches of the page (below). In the
  tooltip, a Cluster of another namespace than the class has its namespace
  before its name.
- **A class with no `VariablesReady`.** Its Status shows the message of the
  first issue of its health when one has a message, and otherwise N/A, "not
  written yet" (P6).
- **The reason of `TopologyReconciled`** is a word of the search of the page of
  the Clusters alone. The list of the overview, which draws the same cells,
  keeps its search as it was (P4).
- **The namespace of the class held back**, under the filter by class. The page
  says that its Clusters are held back only while no Cluster of that namespace
  is a row. With one there, which the store kept from before, the notice of
  SPEC-0004, P25 over the list says the failure alone: the words of the filter
  would say of the rows under them that they were not read. When the store keeps
  Clusters of that namespace and none is of the class, the page says that they
  are held back, never the words of the Empty state, which hold only for a
  namespace that was read. So the count of the page of the ClusterClasses and
  this list share the rule by which a Cluster is of a class, and can differ in
  number while a namespace is held back: the count leaves its Clusters out and
  says so, and this list keeps the rows that the store has of it, under the
  notice of the read. The notice stays over the list in every case, but where the page read no Cluster
  at all, when it stands in the place of the rows, without the words of the
  filter.
- **One chip.** The chips of the filters by Cluster, by owner and by class are
  drawn by one component with one stylesheet, `FilterChip` of
  `src/renderer/pages/kind-list.tsx`, with `KindChip` over it for a kind and a
  name, and `filter-chip.module.scss`, in the place of a copy of the rules for
  each page. What a panel of the overview tells of
  its reads, counted, in part or not counted, became `countReadOf` of
  `src/common/views/read-state.ts`, which the overview and this page share. The
  number of the Clusters opens their page through `openClustersOfClass`, a
  member of `ViewHost` that `viewDoors` of `src/renderer/pages/view-doors.ts`
  makes as the others, so that the panel in the details of the host gets it too
  (P14).
- **The words of an older generation** (SPEC-0003, P8), "The topology of its
  Clusters is not reconciled until the class is.", follow the cause of stale in
  the Status section of a class, in the tooltip of the Condition of the list, in
  that of the class in the tree and in the Topology section of a Cluster
  (below), for the mark Older generation and for the mark Paused of a class
  whose generation is not observed.
- **A class that names no template** of its infrastructure or of its control
  plane sorts after every kind in that column.
- **The details of a class outside the filter** say that its namespace is not
  selected in the namespace filter, until the third pull request reads it
  through stores of its own (P14).
- **The widths of the list** are taken from the list of the MachineDeployments
  by the same method, then measured on 2026-12-26 in Freelens 2.2.0 on the 27
  ClusterClasses of the fixtures: in both themes at windows 1280 and 1024 px
  wide, and in the dark one at 1600 px. The measure changed no width, and
  nothing scrolls sideways in the three windows. At 1280 px every title is
  whole but Namespace, and so are the counts, the ages, and the words Idle,
  Healthy, Unhealthy and Unknown. At 1024 px the titles Namespace, Clusters,
  Infrastructure, Control plane and Workers are cut too; Idle, Healthy and the
  counts are still whole, and Unknown is cut in the Activity. The names of the
  templates, the workers and the Status are cut at both, whole in their
  tooltip.

Decided while joining this pull request on 2026-12-26, under the delegation for
M2 and not by the maintainer, with those that landed before it, the budget of
the watches of a page (SPEC-0004, "Notes and deviations"), the events of an
object (SPEC-0017), the page of the control planes (SPEC-0011) and the fourth
pull request of this spec:

- **The budget of the watches of the page.** The page keeps to the 200 watches
  as every page whose stores `PageReads` reads, with two kinds, the
  ClusterClasses first, which are its rows, then the Clusters: both are
  followed in 100 namespaces chosen one by one. Past them, over the whole
  cluster, the rows, the count of the Clusters and the details come from the
  namespaces of the filter alone, though the stores hold those of every other.
  Where the page reads the namespaces one by one, it follows the ClusterClasses
  in up to 200 of them and names the Clusters as read once; with more it says of
  the list that it was read once, and of the Clusters in a line of the same
  notice.
  The filter by class of the page of the Clusters keeps to the namespaces of
  the filter the same way: a class in another one reads as one whose namespace
  is not selected, also where the store holds its Clusters.
- **"Counted in every namespace"** is never said past the budget: a load that
  read the whole cluster in the place of the namespaces of the filter counts
  those alone. `countReadOf` of `src/common/views/read-state.ts` tells such a
  load from one of a filter that selects every namespace.
- **The events of a class.** SPEC-0017 gives the section Events to every drawer
  of the extension that shows one object. The minimal details of a class take
  it, with the line of the newest Warning, from the shell that they share with
  those of a MachineDeployment, `KindDetailsDrawer` of
  `src/renderer/details/kind-details-drawer.tsx`, also for a class that is not
  there any more. With no event the section says that Cluster API writes none
  about this kind (SPEC-0017, E9, P6). The third pull request, which gives the
  class a view of its own, puts `ObjectEvents` around its sections, and the
  panel in the details of the host has neither the line nor the section
  (SPEC-0017, P7).
- **The words of an older generation** follow the cause of stale in the row
  Class of the Topology section of a Cluster too, which the fourth pull request
  brought (P11): the details of a Cluster are where a user looks for why its
  topology does not move.
- **The cell Status of the list** is the view that the pages of the Machines,
  of the MachineDeployments and of the control planes share, `HeadlineCellView`
  of `src/renderer/pages/kind-list.tsx`, in the place of a copy of it.

Decided while implementing the third pull request on 2026-12-26, under the
delegation for M2:

- **Where the rule of a template stands.** What a reference of a class shows by
  its group and its kind (P8) is `classTemplateRuleOf` of
  `src/common/views/references.ts`, and not of the modules of the details, where
  the check of Safety forbids the names of the kinds of kubeadm.
- **A template of a provider in the tree** is a button to its node when the tree
  holds a node of that kind and name in the namespace of the class, and
  otherwise text, with the tooltip that it is no node of the tree and opens from
  the details of the class on its page. P8 gives the rule of the page and of the
  panel, and the tree reads no template for being named by a class.
- **The tooltip of a KubeadmConfigTemplate** says that the kind has no view yet,
  and names no spec, which P8 does: the number of a spec means nothing to a
  user.
- **Versions asked** counts a Cluster that names no version under "names no
  version", the last of the row.
- **The permission of a template** that could not be read names the resource by
  the plural of the API that the host registered for the kind, since the view
  asks for no definition. Where the host has no such API the view reads nothing,
  and says that instead. The page and the reads of P14 find the APIs by one
  function, `classTemplateKindsOf` of `src/renderer/reads/page-stores.ts`.
- **The stores of the templates** are dependent stores of the page, so a class
  that names a kind, or a version of one, that no other class names loads the
  list again, as on the pages of the other kinds.
- **Deletion order and Strategy** read in the words that SPEC-0009, P9 gives
  them. The details of a MachineDeployment, the fourth pull request of SPEC-0009,
  are written at the same time: whichever lands second leaves one function for
  the two.
- **The class of a tree** counts the Cluster of the tree only when that Cluster
  names the class, with the status that the tree gave its root. While that
  status waits for an input, the counts by health show the spinner; when the
  caller gives none, the node shows its status and its conditions as any node,
  never that no Cluster uses the class.
- **The Status in the tree** is that of the shared sections, once, in the place
  of the one of the node, whose metadata and place stay (P7).
- **Every namespace counted** is in the tooltip of the line that says where, when
  the line names the first three alone (P4).
- **Used by** in a read in part, one with a namespace of the Clusters held back,
  begins with "at least", as the count of the section Clusters does, and says
  "Not read." where the Clusters read name the class of workers nowhere, with
  "no Cluster read" and what was not read in its tooltip: "no Cluster read" alone
  would be a 0 made on such a read ("The states that are not the happy one",
  Partial).
- **The tooltip of Strategy**, how the controller resolves a percentage
  (SPEC-0009, P9), stands where a limit is written: a class that writes none has
  no percentage to resolve.
- **A member that one definition alone writes.** For a name of the status alone,
  Required and Type say N/A for the definition that does not write it, beside
  the value of the others, as "Yes (inline), N/A (patch <name>)", with why in
  the tooltip (P16).
- **A Required or a Type of definitions that differ** can take more than one
  line, as "Yes (inline), No (patch <name>)" does in its column: P16 asks that
  every cell but Applies to is one line and that these words are never cut, and
  the two cannot both hold there.
- **The parts of a line of Applies to** are joined by "; ", since the names of
  the classes of one part are joined by commas.
- **The `apiVersion` of a line of Applies to** is in the tooltip alone while the
  box of the table is narrower than 64em, 896 px at 14 px to the em, so also in
  a drawer of 725 px, the width at which it opens. It is the first step of P16.
  Measured there, the box has 661 px and the column 325 px, which does not hold
  on one line a kind with its version and one part, as `DevMachineTemplate
  (infrastructure.cluster.x-k8s.io/v1beta2): control plane`, 75 characters: the
  threshold stays.
- **An error of the model of the sections**, which one function makes for all of
  them, is caught by the boundary of the whole view, or of the drawer in the
  tree: the boundary of each section holds what fails while it is drawn.
- **The template of a class that is gone** stays as it was last read, its link
  among it, as the other rows keep what they showed.
- **The tooltip of a template shown as text** begins with its `apiVersion`, then
  says why it opens nothing, when there is more to say.
- **The check of Safety** tells a destructuring pattern by its place, before `=`,
  `:` or `of`, by itself or inside an array that stands there, or in a list of
  parameters, where P1 tells it as what is left once four constructs are taken
  out: a ternary, the arguments of a call and an array have the same form. It
  also fails on the rest of a pattern, `...rest`, and on an index or a computed
  key by anything but a text, which can hold any name. The methods that the
  module calls have a list of their own, which holds no other. `metadata` and
  `class` are not in the closed list, since the module reads neither.
- **The word `cluster-class` of the walk** also fails when the button leaves the
  parameter `class`, `cluster` or `owner` set, since the page that it opens takes
  `details` alone.
- **The details of a class outside the filter** read its namespace (P14), so the
  page no longer says of them that the namespace is not selected, as it did with
  the second pull request.
- **The widths of the tables** of the Variables and of the Patches were
  measured on 2026-12-26 in Freelens 2.2.0, where P16 names 2.1.0, in the dark
  theme and at 14 px to the em, on two classes of `topology-states` and on that
  of `healthy`. The measure changed no width. As the drawer opens, at 725 px,
  the box of a table has 661 px and neither table scrolls: in the order of their
  columns, the Variables have 190.5, 84, 84, 218.5 and 84 px, and the Patches
  154, 84, 98 and 325 px. At 300 px, the narrowest drawer, the box has 236 px,
  and every column its smallest width, 84, 84, 84, 77 and 84 px, and 84, 84, 98
  and 308 px: each table keeps its floor, 413 px and 574 px, and scrolls
  sideways inside its own box, alone. Both floors are narrower than 725 px, as
  P16 asks. At 300 px the title Defined by is cut, as the longer texts under it
  are.
- **The names of the classes wrap**, where P16 cuts them with an ellipsis once
  the `apiVersion` is off the line. As the drawer opened, every line that names
  classes, in the classes measured, was cut before the first letter of the first
  name, as "KubeadmConfigTemplate: MachineDeployment ...", and no name could be
  read without the tooltip. So a line of Applies to is never cut: it takes as
  many lines as its words need, those after the first set in by 1em, which tells
  one definition from the next, and a name longer than the column breaks. The
  order of what gives way stays, the `apiVersion`, then these lines, then the
  name of the patch, which is cut; and so do the tooltip, with every line whole,
  and the first five definitions with "and <n> more". Decided on 2026-12-26,
  under the delegation for M2 and not by the maintainer: a point for the review
  of M2, answered on 2026-12-28, above.

Decided while joining the third pull request on 2026-12-26, under the delegation
for M2 and not by the maintainer, with those that landed before it, the budget
of the watches of a page (SPEC-0004, "Notes and deviations"), the events of an
object (SPEC-0017), the second pull request as its review left it, the fourth of
this spec, the sections of a KubeadmControlPlane (SPEC-0011), the sessions of
the MachinePools (SPEC-0010) and the page of the MachineSets (SPEC-0009):

- **The budget of the watches of the page.** The templates that the classes name
  come last in the order of the page, after the ClusterClasses and the Clusters,
  since its rows and its counts take none of them: they are the first that it
  stops following. With one kind of template the page has three kinds, which it
  follows in 66 namespaces chosen one by one, where the two of the second pull
  request were followed in 100, and in fewer for each kind more, or each version
  more of one, that the classes name.
- **Whose reads the details take.** Those of the page only while they hold the
  namespace of the class and the page and the host follow every kind of them,
  the templates included, as the details of a MachinePool do (SPEC-0004, P19,
  P34). Otherwise the details read that namespace through stores of their own
  (P14), count its Clusters alone and say so, also for a class of the filter:
  P14 was written before a page had a budget.
- **The events of a class** are the last section of the drawer, after the
  conditions, with the line of the newest Warning first, also for a class that
  is not there any more, and they stand the same way around the sections of its
  node in the tree. The panel in the details of the host has neither, and reads
  no event (SPEC-0017, P1, P4, P7). The drawer is no longer the shell that it
  had with the second pull request, which the MachineDeployments and the
  MachineSets keep until their details have their sections, and the Status of
  the class is one of its own sections, not the one that the shell draws from
  the row of a page.
- **One text for a class that is not there.** "Not found in <namespace>, which
  the view read" is one constant, for the row Class of the Topology section of a
  Cluster, for the details of a class and for a template that a class names. A
  class whose namespace could not be read says "Not read." before why, the
  message of the answer and the permission. As written on its own, this pull
  request said both in the sentences of a view of one Cluster (DESIGN.md,
  "Words"), which are not those of "The states that are not the happy one".
- **One reading of the names of a class.** `definedVariableNamesOf`, which the
  row "Not set:" of the Topology section takes, gives the names that
  `classVariableNamesOf` reads. The closed list of P1 holds for all that
  `variable-names.ts` reads, the overrides of a topology included.
- **The count of the Clusters of a class** and the label of its button, also in
  a read in part, "Open the Clusters of the ClusterClass <name>, at least <n>",
  come from one function for the list and for the details,
  `classClustersCountOf` of `src/common/views/class-clusters.ts`, and the button
  opens the page of the Clusters through one door, `openClustersOfClass` of
  `ViewHost`.
- **The walk of the pass** (SPEC-0007) waits, on the node of a class in the tree,
  for the section Clusters, which every class has, as on that of a
  KubeadmControlPlane it waits for the Template (SPEC-0011). The entries of "The
  pass of SPEC-0007" come with the fifth pull request.
- **Sentences of other specs that this pull request makes false**, which stay as
  they were approved. `variableNamesOf` reads the variables of a Cluster alone,
  and returns no `patchNames`: the names of a class and of its patches come from
  `classVariableNamesOf` and `classPatchNamesOf`, with what P1 lets the details
  show beside them. SPEC-0005, P20 and its "Notes and deviations", and
  SPEC-0014, P10, still say that the one function reads the class too. What they
  ask holds: `variable-names.ts` alone reads them, and the check of Safety
  asserts it.

Decided while implementing the fifth pull request, the sessions, under the
delegation for M2 and not by the maintainer, each for the review of the
milestone:

- **The session shares an apply.** "In Freelens, on the definitions and the
  fixtures" and "Pull requests", 5, give it a step of its own after an apply of
  its own. It has the step, in the full scope of the integration workflow alone,
  and runs on the apply made for the session of the Machines, after that session
  and that of the MachinePools: the marks of an apply hold for 25 minutes, the
  session writes nothing, and it fails at its start when they are older. It has
  a configuration, `vitest.integration-cluster-classes.config.ts`, and a script,
  `pnpm test:integration:cluster-classes`. Its limit of 900 seconds, that of the
  session of the Machines, ends inside those 25 minutes: the apply and the two
  sessions before took 447 seconds at most in CI. Its step took 59, 29 and 91
  seconds there in its first three runs, in which cases failed, 60 of the 91 a
  wait.
- **The walk has a step of its own.** With the entries of this spec beside those
  of the MachinePools (SPEC-0010, "The pass of SPEC-0007"), one and a half times
  what the entries take, by the seconds that runs in CI measured for each place,
  is more than the 900 seconds that its places shared in the step of the tests,
  and that step cannot grow. So the walk left it, in the full scope, for a step
  of its own after an apply of its own, under a limit of 1500 seconds, the
  window of the marks: a session moves and the limit of the step of the tests
  stays, as "Pull requests" asks. Its twelve places share 1100 of them, each
  after the shares of those before it (SPEC-0007, "Notes and deviations"): the
  window counts from the start of the apply, 319 seconds at most in CI, and the
  walk opens its first entry about 15 after its own start. The places took 597,
  362 and 359 seconds in the first three runs with these entries, and in the
  slowest an entry of the page of the ClusterClasses took 6.9 and one of the
  details 1.3.
- **The walk on the demo cluster** keeps its 17 minutes, which its thirteen
  places share by the number of their entries, and the step of the sessions of
  the real tier its 40: with the three entries of this spec the end of each
  place is still one and a half times what the entries up to it took at most, or
  later, which a unit case holds.
- **The entry of the sidebar in the walk.** "The pass of SPEC-0007" names it on
  the cluster of the definitions. The walk opens the sidebar on the demo cluster
  alone (SPEC-0007, P7), so the entry is there, as those of the views before it.
- **The Clusters of `upgrading` and of the sets of P15 in the walk.** The walk
  opens the details of the Cluster of every state already, so none of them gets
  a second entry: theirs gain the section Topology among the parts that they
  wait for (`TOPOLOGY_STATES` of the catalog).
- **The numbers of the cases of the restricted identity** are 25 to 29, since
  those of SPEC-0010 are 20 to 24. The line of the section Clusters with no
  right to list the namespaces (P4) is no case of its own: case 14, the one with
  that identity, checks it. The step of that session keeps its 1200 seconds: it
  took 842, 474 and 470 in the first three runs with these five, 60 of them in
  each a wait of a case that failed, and one and a half times the rest of the
  slowest is 1173. Amended by SPEC-0017, with its third pull request: it has
  1260, with the time of case 30.
- **The reference to a KubeadmControlPlaneTemplate** is asserted by no session
  of this pull request, neither as text nor as a button: the session of
  SPEC-0011 asserts the button ("In Freelens, on the definitions and the
  fixtures").
- **The upgrade to follow by hand** is one command of five steps,
  `pnpm e2e:upgrade <start|defer|ask|resume|end>`, and not one that waits
  between them, so that the reviewer looks at the view for as long as it takes.
  Its workload cluster and its namespace are `freelens-capi-upgrade`, none of a
  capture, which `end` deletes and `pnpm e2e:cluster:down` too. `defer` is a
  step before `ask`: an annotation set once the control plane is done could come
  after the MachineDeployment has started.
- **One module for what the sessions read of a list.** The readers of the page
  of the ClusterClasses call `integration/__tests__/list-page.ts`, which takes
  the kind of the list, with one member more, `drawerTestId`: the test ids of
  the cells and of the sections of a class start with `capi-class`, and its
  drawer has the name that the drawers of the other kinds have,
  `capi-cluster-class-details`.
- **The floor of the two tables** is read from the page, from the `min-width`
  that the browser computed, and must be the one measured in Freelens above, 413
  px for the Variables and 574 px for the Patches, which `TABLE_FLOORS` of
  `cluster-class-expectations.ts` holds: a change of a column that moves a floor
  fails the session, and a unit case on the styles, until this section and that
  constant record another.
- **The search by the kind of a template** is by DevMachinePoolTemplate, which
  five classes of the fixtures do not name. A kind that every class names would
  keep the whole list, which the page also shows before the search applies.
- **The lists and the marked texts.** Beside the details, the session reads for
  the marked texts of "Safety" the list of the ClusterClasses with the namespace
  of `topology-states` alone, so that it draws every row of it, and the page of
  the Clusters under the class `topology-full`. What a tooltip and a search hold
  is left to the unit cases.
- **The planted runs of the session** are six, one for each of its checks of
  "Safety": `TEST_PLANT_WRITE`, `TEST_PLANT_SECRET_READ`,
  `TEST_PLANT_V1BETA1_READ`, `TEST_PLANT_DEFINITION_READ`,
  `TEST_PLANT_TEMPLATE_READ` and `TEST_PLANT_MARKED_TEXT`; and
  `TEST_PLANT_CLUSTER_CLASSES_GRANTED` is that of the five cases of the
  restricted identity: it grants what cases 25 to 27 and 29 refuse, and refuses
  what case 28 grants, since that case checks what a grant shows.
- **What each step of the command refuses.** `start` refuses a namespace that is
  there, `ask` a topology that is not at the version of `start`, and `defer` and
  `resume` a topology with another number of entries of MachineDeployments than
  one, and an entry that has the annotation, or lacks it, already. Every step
  makes first the checks that a capture makes.
- **How the session finds a class.** Most sets name their class `quick-start`,
  and the search reads names of templates that no cell shows, so the session
  searches the namespace of a class and takes the row by its address.
- **The two kubeadm templates in the check of "Safety".** The tree lists the
  KubeadmConfigTemplates, and the details of a KubeadmControlPlaneTemplate,
  which the button of a class opens on the page of the control planes, get the
  one that they show (SPEC-0011, P15). So the session looks for the requests of
  the two kinds only in the windows in which the frame shows the page of the
  ClusterClasses or the details of the host of a class. The Secrets, `v1beta1`
  and the definitions of the templates are looked for from the moment at which
  the frame first showed the page.
- **The steps of P16 between the floors.** The session reads the two tables at
  three widths more, between 725 px and the wider of the two floors, and checks
  the order of the steps by the width of the column that gives way first,
  Defined by or Applies to: a Name may be cut only once that column has the
  least width that the session read of it. A line of Applies to, whose names
  wrap (above), may be cut at no width.
- **The class of the panel and of the tree** is `topology-full`, the one with
  every section; and `ClusterUpgrading` is searched also under the chip of that
  class, which two Clusters use, where the search has one to leave out.
- **The restricted identity reads two templates more**, the DevClusterTemplates
  and the DevMachinePoolTemplates, since the classes of the fixtures name both.
  Cases 25 and 26 select the namespace of `paused` too: its class stays listed
  while that of `healthy` is refused. With the Clusters of `healthy` refused it
  reads Not counted as well, since a load that failed in one of its namespaces
  holds the kind back in every one of them (SPEC-0004, P25), and it counts its
  Cluster once the filter selects its namespace alone.
- **What the session on the real project compares.** An age is compared as the
  interval that its text stands for, since kubectl and the list each cut it at a
  unit. A True of Variables Ready agrees with Healthy and with Degraded, which
  another condition of the class may give. The stage of a part is compared while
  an upgrade is on alone, which the two Clusters of the project do not reach by
  themselves, so the unit cases hold that rule.
- **What the first runs showed.** The sessions, the cases of the restricted
  identity, the entries of the walk, the command and every planted run were
  written with no run in Freelens and none on a real project. The first three
  full runs of `integration-tests.yaml` and the first two of
  `test-environment.yaml` with them, on 2026-12-26, gave the durations that
  TESTING.md records, which asked for no other limit, and what the last list of
  this section corrects. No run has made the planted runs of the sessions, nor
  the command on a real project.

Decided while joining the fifth pull request on 2026-12-26, under the delegation
for M2 and not by the maintainer, with those that landed before it, the sessions
of the MachinePools (SPEC-0010), the page of the MachineSets (SPEC-0009) and the
third pull request of this spec:

- **The class of `machine-pool-states`.** The set that came with the sessions of
  the MachinePools holds a class, `quick-start` in `freelens-capi-pool-states`,
  so the list with every state has one row more than when this pull request was
  written. Its expectation is that of the other classes of that name.
- **The limit of the job of the full scope** is 176 minutes: the limits of its
  seven steps, 145, three applies of the fixtures of 319 seconds, the slowest in
  CI, and 15 minutes for its setup and the start of Freelens dev. A unit case
  adds them up from the workflow. Amended by SPEC-0017, with its third pull
  request: the session of the events is the eighth step, with a limit of 10
  minutes, the restricted session has one minute more, and the job has 188.
- **The order on the real project.** The session of the ClusterClasses writes
  nothing there, and runs before the two that write a state of the project, that
  of the MachinePools and that of the Machines, the last.

Decided while correcting what the first runs of the sessions found, on
2026-12-26, under the delegation for M2 and not by the maintainer:

- **The lines that say where the Clusters were counted, or why they were not
  read,** in the details of a class are blocks, no longer paragraphs, with the
  margins of one: the host draws a text with a tooltip as a block, which HTML
  allows in no paragraph, and the line that names more than three namespaces has
  one (P4). React says it in the console of Freelens dev, which fails a session,
  and a unit case that draws an element where HTML does not allow it now fails
  too.
- **The lines of a tooltip.** That of a name in the details holds each line as a
  block of its own, where that of a cell of a list holds them all in one block.
  The sessions read only the second so, and took the two lines of the reference
  to a KubeadmConfigTemplate (P8) for one.
- **The drawer at the widths of P16.** The session drags the handle of the host,
  which follows the pointer only when two reads of it in a row go away from the
  handle, so each turn of the drag starts from the handle again.
- **What makes the drawer scroll sideways.** Under its floor a table scrolls in
  its own box alone, but the drawer of a class scrolled too, at 350 px and at
  300 px on the fixtures, for the metadata of the host: the names of the managed
  fields of an object do not wrap. The session leaves those metadata out, and
  fails when anything else makes the drawer scroll.

Decided while implementing the move to Cluster API `v1.15.1` on 2026-12-26,
under the delegation for M2.

The model types what `v1.15` adds to a class, as "The model of a ClusterClass"
has it for the move to that release: the inline template of a part, `template`,
with its `apiVersion` and its `kind`, beside a `templateRef` that is no longer
required, since a part has the one or the other
(cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:156-171, 1554-1620,
1670-1687), and the `unhealthyExpressions` of the checks of the control plane
and of a class of MachineDeployments, each an `expression` and a `message`
(cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:322-330, 620-628),
which the class of the quick start sets. The list and the details still read the
template of a part as plain data, through `classTemplateOf`, which gives nothing
for a value that is not of either shape.

- **The health check of a class** ("The details of a ClusterClass", 6 and 7) has
  one line more, "Expressions: <n>", after its Node conditions and its Machine
  conditions, when it has any. That section was written for the two lists of
  `v1.14.4`, and the quick start of `v1.15.1` gives its control plane expressions
  alone, so the row said 0 and 0, as of a check that looks at nothing. It counts
  them, as it does the conditions, and shows neither an expression nor its
  message, which are free text: they are of SPEC-0013.

On what `test/fixture-coherence.ts` checks:

- In a set whose README names `v1.15` or a later release, a MachineHealthCheck
  counts as healthy each Machine whose `HealthCheckSucceeded` is `True` and that
  is not being deleted, one on its way to unhealthy included, as the controller
  of that release does, whatever its checks
  (cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:412-449).
  The one of `v1.14.4` leaves that one out
  (core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:385-418),
  and so does the check of a set of that release. The rule goes by the release
  of the set and not by the fields of the check: the quick start of `v1.15.1`
  gives a check with `unhealthyExpressions` to a control plane
  (cluster-api-v1.15.1:test/infrastructure/docker/templates/clusterclass-quick-start.yaml:18),
  and one with the lists of conditions to a MachineDeployment
  (cluster-api-v1.15.1:test/infrastructure/docker/templates/clusterclass-quick-start.yaml:43-52),
  and the controller counts both in the same way. The expressions are not
  evaluated.
- Only a MachinePool whose provider keeps Machines has the condition
  `MachinesUpToDate`, and it is `True` when that of each Machine is, and while
  there is none.

The DevMachinePool of `topology-states` (P15) has the status that the
development provider of `v1.15.1` writes, since the definition of that release
refuses `status.ready`; the rest of the set stays as `v1.14.4` writes it
(SPEC-0002, "Notes and deviations").

Amended by SPEC-0013, in its third pull request, as its "Changes to the approved
specs" says, for "The details of a ClusterClass", 6 and 7: the trigger and the
conditions of the health check of a part take the forms of SPEC-0013, P7, in the
place of the trigger as written and of the number of the conditions alone. Each
condition is a line, "<type> <status> for more than <duration>", with the number
of them kept, and a value of another form is "not shown: not <what it should
be>". The trigger reads as in the details of a MachineHealthCheck, without the
count that a percentage gives there, since a class has no targets, and an unset
one still has no row. `maxInFlight` stays as written, and the expressions stay a
count.

Amended by SPEC-0015, in its fourth pull request, as its "Changes to the approved
specs" says, for "The details of a ClusterClass", 4: "Upgrade plan from" is a
button that opens the details of the ExtensionConfig that the handler names, the
part after the dot, when the text is two DNS labels joined by one dot; else it is
text, as before (SPEC-0015, P13). The words stay those that the class writes. The
button shows with no read of the ExtensionConfig, on the page, in the panel and
in the tree. The page of the runtime extensions reads the same field of the
classes for its section "Used by", and its button opens the details of a class
with the word `cluster-class` of P9. P1 does not change: the handlers of an
external patch are still not read.

Amended by SPEC-0011, with its ninth pull request, whose "Notes and deviations"
say why: the session of the control planes runs between that of the MachinePools
and that of the ClusterClasses, on the same apply, so the 900 seconds of the
last end inside the 25 minutes of the marks when the session before it takes 120
at most: it took 34 to 63 in the full runs of 2026-12-28. The session of the
control planes asserts the button that opens a KubeadmControlPlaneTemplate from
the details of a class, which that of the ClusterClasses leaves to it, and the
places of the walk, sixteen now, share 1160 seconds, those of the demo 1080.

Amended by SPEC-0009, with its seventh pull request, whose "Notes and
deviations" say why: the session of the MachineDeployments and of the
MachineSets runs right after that of the Machines, on the same apply, so the
step of the session of the ClusterClasses has 600 seconds, no longer 900, and
its limit still ends inside the 25 minutes of the marks. The places of the walk,
twenty now, keep their 1160 seconds, and the end of each is at least 1.3 times
what the entries up to it take, no longer one and a half times; those of the
demo share 1280.

Amended by SPEC-0014, in its fourth pull request, as its "Changes to the
approved specs" says, for P8: the tooltip of a KubeadmConfigTemplate that a
class names, on the page, in the panel and in the tree, says that it has no view
of its own and that the tree of a Cluster shows the templates that the parts of
that Cluster name, in the place of "This kind has no view yet.". A template that
only a class names is a node of no tree, and so has no view (SPEC-0014, P9).

Decided while implementing the small corrections at the end of M2, under the
delegation for M2: the table of the parts of a topology (P11, P12) stands in the
box of P16, by the name Parts, since the drawer itself scrolled sideways for it,
556 px in a drawer of 500 px while an upgrade was on. Its floor is what its
columns take at their smallest: 322 px, and 532 px with the two of an upgrade.
The box is one component for every details that has one, `TableBox` of
`src/renderer/details/table-box.tsx`. When the drawer does scroll sideways
around the tables of a class, the session of the ClusterClasses names what is
wider than it, three elements at most, each with its box.

Amended by SPEC-0025, for P11 and P12. The row Version asked ends with the button
Upgrade, in the three places of the section (SPEC-0025, P1). That the view
computes no plan stays true of the section, which shows the versions that the
project says are still to apply. The confirmation of an upgrade alone computes
one, before the write, when the project has none yet, and its title says that it
is computed (SPEC-0025, P5).

Amended by SPEC-0024 on 2026-12-28, as its "Changes to the approved specs" says.
P1, "Scope" and the decision of 2026-12-08 stand for the details of a class, on
the page, in the panel and in the tree. The form that creates a Cluster from a
class shows, there alone, the default, the example, the enum, the description,
the limits and the messages of a variable (SPEC-0024, P13): a second module,
`src/common/views/variable-schemas.ts`, reads them, with a closed list of members
of its own in the check of Safety, which so finds the variables in two modules
and in no other. What a patch writes, and what a Cluster that exists sets, stay
never shown. The drawer of the page has the button "Create Cluster" in its
toolbar, off with its reason while the class is being deleted or is not ready, by
`acceptsClusters` of the status model (SPEC-0003, P8); the panel and the node of
the tree have none.

Amended by SPEC-0018, with the scaling of the workers of a topology and of the
control planes, for P11: the cell Replicas of each row of the table Parts ends with
the button Scale, in the three places of the section. The column takes the room for
it from the others, and the smallest widths of the columns of the parts, summed, go
from 322 px to 343, and with the two of an upgrade from 532 px to 553. In a narrow
drawer the class and the versions give their room before the part, so that its kind
stays on one line in a drawer of 500 px.
It is the button of the object of the part, with the confirmation of the details of
that object, but that a MachinePool counts replicas here. It is off, with the reason, for a part with no object yet,
or whose object is loading or was not read (SPEC-0018, P2, P4).

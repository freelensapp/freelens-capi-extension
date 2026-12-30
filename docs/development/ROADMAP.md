# Roadmap

Goal for v1.0.0: an operator who runs clusters with Cluster API opens the
management cluster in Freelens and sees, live, every cluster, its health and
the reason behind it, down to each machine and each object of a provider.
From the same views they do the everyday operations, each behind a
confirmation that says what it changes. No other interface for Cluster API
shows more, or shows it more clearly.

Approved by the maintainer on 2026-11-22, together with SPEC-0001.

This file is the single source of truth for scope and progress. Update it in
every pull request that starts, completes or re-scopes a feature. Nothing
moves out of the agreed scope without a decision recorded here.

The extension is built for Freelens 2.2.0. It follows Cluster API `v1.15.1`;
[SPEC-0001](../specs/SPEC-0001-reconnaissance.md) reviewed `v1.14.4`.

## Releases

- **`1.0.0-1`** and the prereleases after it: M1 to M3, without an announcement,
  only to try the release workflows and the installation from npm in the official
  package. `1.0.0-0` is the version of the development, which the workflows do not
  publish (SPEC-0027).
- **`1.0.0`**: M1 to M4, the first release.

## Feature inventory and milestones

Derived from the reconnaissance: the kinds of Cluster API at `v1.14.4`, its
own tool `clusterctl`, and what its users do with them, checked against the
features of the other interfaces for Cluster API, each of which is here or
out of scope with a reason.

Status values: `Planned`, `Draft` (the spec is written, not approved),
`Approved`, `In PR`, `Done`.

### M1 - The fleet (read-only)

| Feature                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Spec                                                   | Status |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------ |
| Reconnaissance, and how the extension reaches a cluster                                                                                                                                                                                                                                                                                                                                                                                                                               | [SPEC-0001](../specs/SPEC-0001-reconnaissance.md)      | Done   |
| Test environment: the definitions with fixtures for the views, and the real project with its development provider for the actions and the demo, in two pull requests: the scripts and the pins first, then the fixtures and the jobs of CI                                                                                                                                                                                                                                            | [SPEC-0002](../specs/SPEC-0002-test-environment.md)    | Done   |
| The status model: health, activity and the weight of a condition, with the parsers of SPEC-0001, in three pull requests: the parsers first, then the model, then its cases on the fixtures and the trial on the real project                                                                                                                                                                                                                                                          | [SPEC-0003](../specs/SPEC-0003-status-model.md)        | Done   |
| Clusters: list and details, with health, activity, control plane and workers, conditions and topology, in three pull requests: the models, the reads and the list first, then the details, then the sessions with restricted identities and with the real project, with the documents that the whole view completes                                                                                                                                                                   | [SPEC-0004](../specs/SPEC-0004-clusters.md)            | Done   |
| The tree of a Cluster: every object that makes it, those of the providers included, live, with the state and the reason of each, in three pull requests: the models, the reads and the building of the tree first, then the page, then the sessions in Freelens and the jobs of CI, with the documents that the whole view completes                                                                                                                                                  | [SPEC-0005](../specs/SPEC-0005-cluster-tree.md)        | Done   |
| Clusters with the control plane of another provider, proven with Kamaji: its objects, captured once from the provider on kind, in the list, the details and the tree of M1; the corrections that its facts call for, the activity of a control plane that writes no condition of activity, the counters of a control plane with no Machines, and its version; and the link to its tenant through the Kamaji extension of the organization, with a test of the two extensions together | [SPEC-0028](../specs/SPEC-0028-other-control-plane.md) | Done   |
| The overview of a management cluster: what is wrong and where, what is changing, the providers, and what it shows where Cluster API is not installed, in four pull requests: the read of the providers for the controllers of every view first, then the model of the `Provider` of `clusterctl` and the functions of the overview, then the page, then the sessions in Freelens and the jobs of CI, each with the documents that it changes                                          | [SPEC-0006](../specs/SPEC-0006-overview.md)            | Done   |
| The pass before a milestone review: every view in a dark and in a light theme, checked and photographed, with its report, and the walkthrough of the demo, in three pull requests: the walk on the cluster of the definitions first, then the walk on the demo cluster, the command and the report, then the full pass in CI, each with the documents that it completes                                                                                                               | [SPEC-0007](../specs/SPEC-0007-pre-review.md)          | Done   |

Exit of M1: on a management cluster, a user sees every Cluster live, its
health with the reason, and the tree of each one, in a dark and in a light
theme.

Review of M1: the maintainer approved the milestone on 2026-12-08, by their
word and with no session in the application. The specs approved under the
delegation for M1, SPEC-0002 to SPEC-0007 and SPEC-0028, stand as they were
approved, with the decisions that their "Notes and deviations" list. What the
pass before the review left to a person was not walked together: those points
stay proposals for later, none of them blocking, and M2 started on that
approval.

### M2 - Every kind (read-only)

| Feature                                                                                                                                                                                                                                                                                                                                                        | Spec                                                                    | Status |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------ |
| Machines: list and details, with the Node, addresses, versions, certificate expiry, drain and deletion progress, in three pull requests: the model, the page and the list first, then the details, then the sessions in Freelens, each with the documents that it changes                                                                                      | [SPEC-0008](../specs/SPEC-0008-machines.md)                             | Done   |
| MachineDeployments and MachineSets: replicas, rollouts, the Machines of each                                                                                                                                                                                                                                                                                   | [SPEC-0009](../specs/SPEC-0009-machine-deployments-and-machine-sets.md) | Done   |
| MachinePools: list and details, with the replicas and who sets them, the Nodes, the versions, and the Machines of each pool or why it has none, in three pull requests: the model, the page and the list first, then the details, then the sessions in Freelens, each with the documents that it changes                                                       | [SPEC-0010](../specs/SPEC-0010-machine-pools.md)                        | Done   |
| Control planes: KubeadmControlPlanes and their templates, with the members, the health of etcd and of the components, rollouts; any other control plane through the contract, in nine pull requests, the last the sessions in Freelens, each with the documents that it changes                                                                                | [SPEC-0011](../specs/SPEC-0011-control-planes.md)                       | Done   |
| ClusterClasses and managed topologies: variables, patches, the Clusters of a class, versions and the upgrade plan, in five pull requests: the fixture sets of its states first, then the model, the page and the list, then the details, then the topology of a Cluster in its details, then the sessions in Freelens, each with the documents that it changes | [SPEC-0012](../specs/SPEC-0012-cluster-classes.md)                      | Done   |
| Health checks and drain rules: MachineHealthChecks with their targets and remediations, MachineDrainRules                                                                                                                                                                                                                                                      | [SPEC-0013](../specs/SPEC-0013-health-checks-and-drain-rules.md)        | Done   |
| Bootstrap and add-ons: KubeadmConfigs and their templates, in the tree of a Cluster alone, never showing the secrets they hold; ClusterResourceSets and what each applied to which Cluster                                                                                                                                                                     | [SPEC-0014](../specs/SPEC-0014-bootstrap-and-add-ons.md)                | Done   |
| IP addresses and runtime extensions: IPAddressClaims, IPAddresses, ExtensionConfigs                                                                                                                                                                                                                                                                            | [SPEC-0015](../specs/SPEC-0015-ip-addresses-and-runtime-extensions.md)  | Done   |
| The providers installed, from the inventory of `clusterctl` or from the Cluster API Operator, with versions and health                                                                                                                                                                                                                                         | [SPEC-0016](../specs/SPEC-0016-providers.md)                            | Done   |
| Events of the objects, in their details and in the tree, in three pull requests: the section and the line of the newest Warning in the details first, then the column in the tree, then the session in Freelens, each with the documents that it changes                                                                                                       | [SPEC-0017](../specs/SPEC-0017-events.md)                               | Done   |

Exit of M2: every kind that a management cluster holds has a view, every
list filters by Cluster and by state, and every feature of the inventory
that only reads is in.

Review of M2: the maintainer approved the milestone on 2026-12-28, by their word
and with no session in the application. The specs of the milestone stand as they
were approved, SPEC-0008 to SPEC-0012 under the delegation for M2 and SPEC-0013
to SPEC-0017 by the maintainer directly, with the decisions that their "Notes
and deviations" list. The minor choices still open that day were left to the
recommendation of who implements, and each spec says the answer where it had the
question. Three points stay open: the pause of a MachineDeployment or of a
MachineSet (SPEC-0009) and two changes of a topology (SPEC-0012), which are of
the scope of M3 and for the maintainer, and the read of the MachineDeployments
by a view of a Machine, which feeds no section of its details (SPEC-0008). The
checks by hand that the specs leave to the review were not walked together, and
stay proposals for later, none of them blocking.

### M3 - Actions (behind explicit confirmation)

| Feature                                                                                                                                                                              | Spec                                                        | Status |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | ------ |
| Ground rules of the write actions, and the first action: scaling a control plane, a MachineDeployment, a MachineSet or a MachinePool, through the topology when it owns the replicas | [SPEC-0018](../specs/SPEC-0018-ground-rules-and-scaling.md) | Done   |
| Pausing and resuming a Cluster, saying what each form reaches, and pausing and resuming the rollouts of a MachineDeployment                                                          | [SPEC-0019](../specs/SPEC-0019-pause-and-resume.md)         | Done   |
| Restarting the rollout of a control plane or of a MachineDeployment                                                                                                                  | [SPEC-0020](../specs/SPEC-0020-restarting-a-rollout.md)     | Done   |
| Machines: deleting one, marking one to go first, forcing or skipping a remediation                                                                                                   | [SPEC-0021](../specs/SPEC-0021-actions-on-machines.md)      | Done   |
| The kubeconfig of a workload cluster: adding the cluster to Freelens, and downloading the file                                                                                       | [SPEC-0022](../specs/SPEC-0022-workload-kubeconfig.md)      | Done   |
| From a Machine to its Node in the workload cluster, and back, once that cluster is in Freelens                                                                                       | [SPEC-0023](../specs/SPEC-0023-machine-and-node.md)         | Done   |
| Creating a Cluster from a ClusterClass, with a form built from its variables                                                                                                         | [SPEC-0024](../specs/SPEC-0024-creating-a-cluster.md)       | Done   |
| Upgrading the Kubernetes version of a managed topology, with its plan and a preview                                                                                                  | [SPEC-0025](../specs/SPEC-0025-upgrading-a-cluster.md)      | Done   |
| Deleting a Cluster, saying what goes with it                                                                                                                                         | [SPEC-0026](../specs/SPEC-0026-deleting-a-cluster.md)       | Done   |

The first write spec sets the ground rules of every action of the milestone.
Nothing in it ships without a test that reads the result back from the
cluster.

Exit of M3: every action in scope, each with its confirmation and its test
against the real project.

### M4 - The release

| Feature                                                                      | Spec                                           | Status |
| ---------------------------------------------------------------------------- | ---------------------------------------------- | ------ |
| README with screenshots and a demo video, the walkthrough, release readiness | [SPEC-0027](../specs/SPEC-0027-the-release.md) | In PR  |

Exit of M4: `1.0.0` published by the release workflow, installed from the
official package and tried there.

## Out of scope

- Installing, upgrading and deleting providers, and moving clusters to
  another management cluster: `clusterctl` and the Cluster API Operator do
  it, fetching components from the network. The extension shows the
  providers installed and their versions.
- A form to edit any field of a Cluster: the editor of the host edits any
  object, and the actions of M3 cover the everyday changes with their
  confirmations.
- Several management clusters in one view: each one is opened as a cluster
  of Freelens. Considered after `1.0.0`.
- The next versions of the providers, which `clusterctl upgrade plan`
  fetches from the network: the extension shows the versions installed.
- Importing a workload cluster into another platform: the extension adds it
  to Freelens.
- Links to the consoles of cloud providers: the provider ID of a Machine is
  shown and copied in one click.
- Searching inside one object: the editor of the host searches the YAML of
  any object.
- The metrics of the controllers: they need a port forward and a token of
  the user's own; considered after `1.0.0`.
- The logs of the controllers, filtered by object: the logs of their Pods
  are in the host.
- A catalog of known failures with advice: the views show the reason and the
  message that the project writes, which stay current with the project.

## Changes of scope

- 2026-11-26: added to M1, as an item of its own after the tree of a
  Cluster: a Cluster with the control plane of another provider, proven with
  Kamaji (SPEC-0028). The views of M1 read such a control plane through the
  generic contract of Cluster API, and none of the fixtures holds one, so
  nothing proves it. The own view of a KamajiControlPlane, and a control
  plane in another cluster, stay with SPEC-0011. Approved by the maintainer.
- 2026-12-08: moved out of M2, from the row of the control planes: the
  fields of a KamajiControlPlane of its own, its datastore, its network, its
  addons and its deployment, which the entry of 2026-11-26 left with
  SPEC-0011. The view of a KamajiControlPlane is what the contract of Cluster
  API gives of it, with the row Tenant of SPEC-0028 (SPEC-0011, P14). Why:
  the row Tenant opens the TenantControlPlane in the details that the Kamaji
  extension gives it, which show those fields, and this extension reads
  nothing of the spec of a provider. A control plane whose tenant is in
  another cluster stays what SPEC-0028, P17 says of it. Decided by the
  maintainer.
- 2026-12-08: moved out of M2, from the row of the ClusterClasses: of a
  patch of a ClusterClass its description, and of a variable and of a patch
  every member that can hold any JSON or free text: what a variable is set
  to, the default, the example, the entries of an enum, the rules of
  validation and the metadata blocks of a schema, the JSON patches, the text
  of an `enabledIf` and the settings of an external patch. The view shows
  the names of the variables and of the patches and, beside them, the
  members that are a boolean, a word of a closed set or a name alone
  (SPEC-0012, P1). Why: a text that a user writes and a member of any JSON
  can hold a credential, as a patch of the fixtures writes the content of a
  file, and the view cannot tell a harmless one. What SPEC-0024, the form
  that creates a Cluster from a class, needs of the schemas stays the rule
  of that spec, which shows them in that form alone (SPEC-0024, P13). Decided
  by the maintainer.
- 2026-12-25: added to M2, where SPEC-0003 left it to the start of a
  milestone: the move to the next minor of Cluster API. The test environment
  and the extension move to the latest `v1.15.x` after the last pull request
  of SPEC-0012 and before the first code of SPEC-0013. SPEC-0013 to
  SPEC-0017, approved the same day, are read again against that release at
  the move, before their code; the first pull request of SPEC-0017 alone may
  come before it, since nothing in it depends on what that release changes.
  Each fixture set names the release of Cluster API that wrote it, so that a
  move captures again only the sets that the new definitions refuse, two
  that day: `machine-pools`, and `machine-pool-without-machines`, which is
  written by hand from it. The third pull request of SPEC-0010 added a third,
  `machine-pool-states`, written by hand too, whose infrastructure pools had
  the same field. The others stay, as proof that the extension
  still reads what the release before wrote (SPEC-0002, "Notes and
  deviations", which has a fourth, `topology-states`, that the count of that
  day did not hold). Why: SPEC-0009 to SPEC-0012 are built on the release that
  they were written against, while health checks and drain rules, the
  subjects of SPEC-0013, are among what `v1.15` changes; at the end of M2
  the move would find five more specs built on a release about to be left;
  and a capture of every set would give new names to the objects that the
  tests name. The long suites ran green on `v1.15.1` that day, on a branch
  made for it, with six kinds out of a list of the scripts and two files of
  the fixtures changed. Decided by the maintainer.
- 2026-12-28: M3 reaches two things that the reconnaissance kept out (SPEC-0001,
  A2 and A3), each on a click of the user. The kubeconfig of a workload cluster
  that the user adds to Freelens stays on the disk of that user, readable by them
  alone, until they remove it (SPEC-0022). One Node of a workload cluster is read
  when the user goes to it from its Machine (SPEC-0023); nothing else there is
  ever read. And M3 has no write mode to turn on, against the recommendation of
  the kit: each action shows what it writes and asks for a confirmation
  (SPEC-0018, G5). Decided by the maintainer.
- 2026-12-30: the second criterion of the release says where its tests run. It
  asked for every test green in CI, and the maintainer decided that day that the
  long suites run on a workstation and no longer there (SPEC-0002, "Notes and
  deviations"). It asks for the same tests as before.

## Release criteria for v1.0.0

- Every milestone implemented, each feature behind an approved spec.
- Every feature covered by non-regression tests, all green: those of a pull
  request in CI, and the two long suites, with the real project, on a
  workstation, on the commit that the version is made from (SPEC-0027, C2).
- The documents (specs, architecture, roadmap) aligned with what ships.

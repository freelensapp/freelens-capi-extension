# SPEC-0011: Control planes, list and details

- **Status:** Approved
- **Milestone:** `M2` (see [ROADMAP.md](../development/ROADMAP.md))
- **Reviewed project:** Cluster API `v1.14.4`, commit
  `4356c154f4a76b8939748ef7ebc2d0793ffe47e8`, and, for what the next minor
  changes, `v1.15.0-beta.1`, commit `7c5d60c`
- **Freelens:** 2.1.0, tag `v2.1.0`
- **Dependencies:** [SPEC-0001](SPEC-0001-reconnaissance.md),
  [SPEC-0003](SPEC-0003-status-model.md), [SPEC-0004](SPEC-0004-clusters.md),
  [SPEC-0005](SPEC-0005-cluster-tree.md), [SPEC-0006](SPEC-0006-overview.md)
  and [SPEC-0028](SPEC-0028-other-control-plane.md), Verified on `main`;
  [SPEC-0008](SPEC-0008-machines.md), Approved, the model of a view of M2: the
  grammar of its list, its filter by Cluster (SPEC-0008, P2), its shared
  sections (SPEC-0008, P1), its stores outside the filter (SPEC-0008, P7), the
  kinds of the providers as dependent stores (SPEC-0008, P8), the field of a
  KubeadmControlPlane that it reads (SPEC-0008, P5) and the order of the
  sidebar (SPEC-0008, P10);
  [SPEC-0009](SPEC-0009-machine-deployments-and-machine-sets.md) and
  [SPEC-0010](SPEC-0010-machine-pools.md), Approved, for the rules that they
  settled for every view of M2 that follows: the parameter `owner` of the page
  of the Machines and the words of `data-capi-opens` (SPEC-0009, P10), a
  filter whose namespace the page did not read (SPEC-0009, P15), where a
  reference to a kind with a page goes (SPEC-0009, P11), who sets the replicas
  (SPEC-0009, P8), the module of the sections of a kind with replicas and the
  order of the versions reported (SPEC-0010, P2, P5). The model that SPEC-0004
  gave a KubeadmControlPlane as context (SPEC-0004, P1), the details of a node
  of the tree that SPEC-0005 gives a control plane (SPEC-0005, P17), the read
  of the providers that every view holds (SPEC-0006, P20), and the pass of
  SPEC-0007, which this view joins.
  [SPEC-0012](SPEC-0012-cluster-classes.md), the view of the ClusterClasses,
  lands with this spec in one pull request, and the two are approved
  together: where the two views meet, one of them owns the rule and the other
  cites it ("Notes and deviations", "Settled with SPEC-0012"), and the pull
  requests of the two follow one order, with those of SPEC-0009 and of
  SPEC-0010 ("Pull requests").
- **Approval:** Approved on 2026-12-08 under the maintainer's delegation for
  the work inside M2, together with SPEC-0012, after three independent reviews
  applied in full, a pass over the two specs side by side and a last review of
  each read whole; the spec as drafted at that date, P1 to P16 included; the
  view of a KamajiControlPlane (P14) and the read of one
  KubeadmControlPlaneTemplate by its name (P13, P15) as the maintainer decided
  on 2026-12-08 ("Notes and deviations")

## Goal

An operator sees every control plane of the namespaces they chose, live, the
KubeadmControlPlanes and the control planes of any other provider alike, each
with its health and its activity in the words of the project, the Cluster it
serves, the replicas it has against those asked of it, the version it wants
and the versions it reports, and whether it is initialized. One click opens
the details of a KubeadmControlPlane, which explain it part by part: who sets
its replicas, its members one by one with what the control plane says of the
API server, the controller manager, the scheduler and etcd on each, how its
rollout is set, what started the one that runs and how far it has gone, how
it remediates and what the last remediation was, when the certificates of
each member expire and when the control plane rolls them, and the template of
its Machines. The details of a control plane of another provider show what
the contract of Cluster API gives of it, and nothing of its own spec. The
view only reads.

## Upstream reference

The sources were read at the tag and commit of each. They are a reference for
behavior and for the domain: no code, text or style is copied from them. The
facts come from SPEC-0001, R2.73 to R2.81, R2.99, R2.102, R3.7, R3.9, R3.36,
R4.47, R4.48, R4.63 to R4.66, R4.75 and R4.91 to R4.93, and the rules of
status from SPEC-0003, which every rule below cites; where a rule needs a
fact that neither holds, it cites the source.

| Source                                   | At                          | Read for                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kubernetes-sigs/cluster-api`            | `v1.14.4`, `4356c154f4a7`   | The types and the definitions of KubeadmControlPlane and of KubeadmControlPlaneTemplate at `v1beta2`; the controller of the KubeadmControlPlane, its status, its conditions and those that it writes on its Machines, its rollout, its scale with the preflight checks, its remediation; its webhook; the book, the contract of a control plane and "Kubeadm control plane" |
| `kubernetes-sigs/cluster-api`            | `v1.15.0-beta.1`, `7c5d60c` | What the next minor changes in a KubeadmControlPlane: three reasons of `RollingOut`, and what two fields of its spec are said to count                                                                                                                                                                                                                                      |
| `freelensapp/freelens`                   | `v2.1.0`, `c4700f9`         | The list layout, the drawer and its width, the details of the host, the stores and their subscriptions, the navigation, the themes, as SPEC-0004 and SPEC-0005 read them                                                                                                                                                                                                    |
| `freelensapp/freelens-example-extension` | `5c75d60`                   | The template, which the kit pins                                                                                                                                                                                                                                                                                                                                            |

As in SPEC-0004, a path with no prefix is in `kubernetes-sigs/cluster-api` at
`v1.14.4`, and any other path is prefixed with the name of its source and a
colon; `kit` is the Freelens extension kit at `v0.1.9`. Six prefixes shorten
the paths of this spec: `types` is
`api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go`, `ttypes` is
`api/controlplane/kubeadm/v1beta2/kubeadmcontrolplanetemplate_types.go`,
`crd-kcp` is
`controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanes.yaml`,
`crd-kcpt` is
`controlplane/kubeadm/config/crd/bases/controlplane.cluster.x-k8s.io_kubeadmcontrolplanetemplates.yaml`,
`kcp/` stands for `controlplane/kubeadm/reconcilers/kubeadmcontrolplane/`, and
`contract` is `docs/book/src/developer/providers/contracts/control-plane.md`.
The documents of this repository are cited by their name and a section. A
statement that SPEC-0001 marks as an inference keeps that mark here, and an
inference of this spec is marked as one. A rule that SPEC-0001, SPEC-0003 to
SPEC-0006, SPEC-0008 to SPEC-0010, SPEC-0028 and the kit do not settle is
marked "Proposed:" with its reason and the facts it rests on, and numbered
from P1 in the order in which it was first proposed. A rule of another spec
is always cited with its spec, as "SPEC-0009, P10", so that the series never
mix. Every rule proposed here is listed again under "Notes and deviations",
and every rule of an approved spec that it changes under "Changes to the
approved specs".

## Scope

Included:

- The model of KubeadmControlPlane at `v1beta2`, with the types of its spec
  and of its status written from the schema of the release (SPEC-0001, A4),
  but the one field of its spec that holds the kubeadm configuration, which no
  model types (P4), listed in `customResources` (SPEC-0001, A7), in place of
  the model that SPEC-0004 gave the status model as context (SPEC-0004, P1);
  and the model of KubeadmControlPlaneTemplate at `v1beta2`, typed the same
  way, which no view of M1 reads.
- One page, "Control Planes", for the control planes of every provider, with
  its sidebar entry, the seventh child of the root entry of the extension
  (P1, P6).
- The list, in the grammar of the kit, of SPEC-0004 and of SPEC-0008, with the
  status of SPEC-0003, its filter by Cluster (SPEC-0008, P2) and its filter by
  state (P9).
- The details of a KubeadmControlPlane: the extension's own, which the list
  opens (SPEC-0001, A7), the same content in the details of the host
  (SPEC-0004, S5), and the sections shared with the details of its node in the
  tree of its Cluster (SPEC-0005, P17), so that a control plane reads the same
  everywhere (P5).
- The details of a control plane of another provider, through the contract
  alone (P14), in the drawer of this page and in the details of its node in
  the tree; its details of the host get no panel (P5).
- The details of a KubeadmControlPlaneTemplate, which have no list: the
  drawer of this page, opened by their address (P13).
- The members of a control plane: its Machines in a table of its details,
  each with the conditions that the control plane writes on it, and the way to
  the page of the Machines filtered by that control plane, the parameter
  `owner` of SPEC-0009, P10 with the kinds of the control planes (P11).
- The reads of the page, through the subscription of the list layout of the
  host (SPEC-0004, P19), with the kinds of the providers that its control
  planes name (SPEC-0008, P8), and those of the details opened outside the
  namespaces of the page, through stores of their own (SPEC-0008, P7; P15).
- The states that are not the happy one.
- Three fixture sets, each of one Cluster, for the states of a control plane
  that no set holds (P16).
- The documents that this view changes, in the same pull request (kit,
  `docs/process.md`, "The loop"): DESIGN.md ("Navigation", "Words", "What the
  details never show", "Departures from the kit"), ARCHITECTURE.md ("The
  models", "What no model types", the sentence on the fields of a
  KubeadmControlPlane),
  ARCHITECTURE.md ("What it reads"), TESTING.md and TRY-IT.md, the README
  ("Supported APIs" and "Permissions"), and the pass of SPEC-0007 (its
  catalog, with the entries of this view).

Excluded, and where it goes:

- The Machines of a control plane beyond the table of P10 and their list:
  SPEC-0008, whose page this view opens.
- Every field of the kubeadm configuration of a KubeadmControlPlane and of its
  template, `spec.kubeadmConfigSpec`: never typed, read or shown here (P4).
  Which fields of a kubeadm configuration may show, in a KubeadmConfig, in its
  template and here, is for SPEC-0014, which owns the kind that holds the same
  struct (ROADMAP.md, M2).
- The ClusterClass that names a KubeadmControlPlaneTemplate, the other
  templates of a class, the variables and the patches that write into a
  template, and the upgrade plan of a topology: SPEC-0012. This spec gives the
  template its details and its address (P13); the reference of a class to
  its KubeadmControlPlaneTemplate, a button to those details, is the rule of
  SPEC-0012, P8, and the class of a template, a button to the details of the
  class, that of SPEC-0012, P9 (P13).
- The fields of the spec of a control plane of another provider that the
  contract does not name, as the datastore, the network, the addons and the
  deployment of a KamajiControlPlane, and the TenantControlPlane beyond the
  row Tenant of SPEC-0028, P17: not shown (P14). The roadmap left "the own
  view of a KamajiControlPlane, and a control plane in another cluster" with
  this spec (ROADMAP.md, "Changes of scope", 2026-11-26; SPEC-0028,
  "Scope"). The maintainer decided on 2026-12-08 that the contract with the
  row Tenant is the view of a KamajiControlPlane, and that the fields of its
  own leave the scope of M2, which the roadmap records (ROADMAP.md, "Changes
  of scope", 2026-12-08; "Notes and deviations").
- The control plane Machines of a Cluster that names no control plane
  (SPEC-0001, R3.7): they are rows of the page of the Machines, with the role
  Control plane, and a part of the details of their Cluster (SPEC-0004, "The
  details"); this page lists objects, and such a Cluster has none.
- MachineHealthChecks, beyond the conditions that a health check writes on a
  member and the settings by which the control plane remediates: SPEC-0013.
- The health of etcd and of the components read in the workload cluster: the
  view reads nothing there (SPEC-0001, A13), and shows what the control plane
  wrote of them in the management cluster. The roadmap has no feature that
  reads them there; from a Machine to its Node, once that cluster is in
  Freelens, is SPEC-0023.
- The events of a control plane: SPEC-0017.
- Every action (ROADMAP.md, M3): scaling a control plane, SPEC-0018; pausing
  and resuming, which the roadmap gives a Cluster, SPEC-0019; restarting the
  rollout of a control plane, SPEC-0020; forcing or skipping the remediation
  of a member, SPEC-0021.
- The Secrets of a control plane, its certificates and the kubeconfig of its
  Cluster: never read, as no Secret is (SPEC-0001, A3; kit, `docs/safety.md`).
- A filter of the list by its state with buttons, as the overview has: the
  search on the words of the state columns is the filter by state of this
  list (P9), and the buttons of the overview stay (SPEC-0006, P7).

## The host and the project, as read

What a control plane carries, as the facts of SPEC-0001 record it, with the
lines of the sources where this spec needs more than SPEC-0001 holds:

1. **Two kinds of the project, and the kinds of the providers.**
   KubeadmControlPlane is in `controlplane.cluster.x-k8s.io`, namespaced,
   served at `v1beta1`, deprecated, and `v1beta2`, the storage version; its
   short name is `kcp`; it has the `status` subresource and `scale`
   (crd-kcp:6-18, 66-67, 2917, 5998-6005; types:869-872). Its printer columns
   at `v1beta2` are Cluster, from the label of the name of its Cluster,
   Available, the condition, Desired, Current, Ready, Available, the counter,
   Up-to-date, Paused, at priority 10, Initialized, Age and Version, two of
   them titled alike (crd-kcp:2871-2917; types:873-883; SPEC-0001, R1.10).
   KubeadmControlPlaneTemplate is in the same group, namespaced, served at the
   same two versions, with no short name, no subresource and no status; its
   columns are ClusterClass, the name of the ClusterClass among its owner
   references, and Age, and its type says that the kind is used only with the
   feature gate `ClusterTopology` (crd-kcpt:9-17, 24-25, 2522-2531,
   5321-5323; ttypes:33-41; SPEC-0001, R2.73). A control plane of another
   provider is a kind of that provider, known only at run time, found by the
   reference of a Cluster and read at the version that the contract label of
   its definition gives (SPEC-0001, R1.15, R1.16, A2; SPEC-0004, P3).
2. **Its Cluster.** A control plane has no `spec.clusterName`: its Cluster
   names it in `spec.controlPlaneRef`, in its own namespace, and the Cluster
   controller gives it the label `cluster.x-k8s.io/cluster-name` and an owner
   reference to the Cluster, a controller one on a Cluster with a topology
   (SPEC-0001, R3.1, R3.3, A13). A KubeadmControlPlane writes no status while
   it has no owner Cluster (SPEC-0001, R2.74). The views find the control
   plane of a Cluster by that reference, never by the label
   (`src/common/views/context.ts:670-690`).
3. **Its replicas and who sets them.** `spec.replicas` of a
   KubeadmControlPlane is the number of Machines wanted, 1 when unset, and
   its webhook refuses zero and, with stacked etcd, an even number
   (types:444-448; SPEC-0001, R2.99, R4.47). `status.replicas` counts the
   Machines that it controls, the deleting ones included, and
   `status.readyReplicas`, `status.availableReplicas` and
   `status.upToDateReplicas` those whose `Ready`, `Available` and `UpToDate`
   is `True`; until the infrastructure of its Cluster is provisioned and its
   endpoint is valid it sees no Machine, and the four are 0 (types:723-738;
   kcp/status.go:212-230; SPEC-0001, R2.75). Under a managed topology the
   topology controller writes the replicas of the control plane from
   `spec.topology.controlPlane.replicas` of the Cluster, and an unset value
   there leaves the field to someone else (SPEC-0001, R2.102;
   api/core/v1beta2/cluster_types.go:620-633;
   exp/topology/desiredstate/desired_state.go:428-435). The object that a
   topology makes carries the label `topology.cluster.x-k8s.io/owned` and the
   annotations `cluster.x-k8s.io/cloned-from-groupkind` and
   `cluster.x-k8s.io/cloned-from-name`, which name the template that it was
   made from (SPEC-0001, R3.9;
   `integration/fixtures/healthy/kubeadmcontrolplane.yaml:5-6, 12`).
   Inference: nothing read here says whether those annotations follow a later
   change of the template that the class names.
4. **Its version.** `spec.version` is required, and the webhook prefixes it
   with `v` (types:450-454; SPEC-0001, R2.99). `status.versions` counts each
   Machine at the version that its kubelet reports, and at that of its spec
   while it reports none, the lowest version first; `status.version`, which
   the type deprecates, copies the first entry (types:740-756;
   kcp/status.go:147-154; internal/util/version/version.go:63-97, 117-125;
   SPEC-0001, R2.75; SPEC-0010, P5).
5. **Initialized.** `status.initialization.controlPlaneInitialized` turns
   true once the control plane finds the ConfigMap `kubeadm-config` in the
   workload cluster, which its type words as a control plane that can accept
   requests, and is never reset; the condition `Initialized` mirrors it
   (types:772-781; SPEC-0001, R2.76, R2.78).
6. **Its conditions.** A closed set of thirteen types: `Available`, the
   summary, `Initialized`, `CertificatesAvailable`, `EtcdClusterHealthy`,
   `ControlPlaneComponentsHealthy`, `MachinesReady`, `MachinesUpToDate`,
   `RollingOut`, `ScalingUp`, `ScalingDown`, `Remediating`, `Deleting` and
   `Paused`; it has no `Ready` (SPEC-0001, R2.78, R2.79). `Available` is
   `False` before the initialization, and then `True` when the control plane
   is not deleting, `CertificatesAvailable` is `True`, one Machine at least
   has healthy components and, with stacked etcd, etcd has its quorum
   (SPEC-0001, R2.78). After the initialization, and only when the control
   plane manages etcd, it is also `False` while the members of etcd cannot be
   listed, for the first 2 minutes after `Initialized` turned `True`,
   `Unknown` `InspectionFailed` when they cannot be listed after those, and
   `False` when the list of the etcd members does not match the Machines and
   the Nodes (kcp/status.go:562-595). While it is `True`, its message still names what is
   partly down: a line that counts the healthy etcd members against the
   quorum, only when the control plane manages etcd, and a line that counts
   the Machines whose components are healthy, each written only once a
   condition of a Machine that it counts has been other than `True` for more
   than 10 seconds; with neither, the message is empty (types:86-87;
   kcp/status.go:726-767, 838-865). `EtcdClusterHealthy` and
   `ControlPlaneComponentsHealthy` sum what the control plane reads in the
   workload cluster, of each Machine and of the cluster as a whole, with the
   reasons `Healthy`, `NotHealthy`, `HealthUnknown`, `InspectionFailed` and
   `ConnectionDown` (types:140-189; SPEC-0001, R2.80). With an external etcd
   the control plane does not compute `EtcdClusterHealthy`: its type says that
   the condition is not set then, and the function that sums the members up
   runs only when the control plane manages etcd, and otherwise writes the
   deprecated condition alone (types:139;
   controlplane/kubeadm/pkg/workload_cluster_conditions.go:48-64). The
   controller still writes it `Unknown`, with no test of who manages etcd,
   while the infrastructure of the Cluster is not provisioned or its endpoint
   is not valid, before the initialization, and while the workload cluster
   cannot be reached (kcp/kubeadmcontrolplane_controller.go:413-446,
   1020-1058, 1183-1200). Inference, from those lines: with an external etcd
   the object holds no `EtcdClusterHealthy`, or an `Unknown` that nothing of
   the control plane sets back afterwards: the one from before the
   initialization, or, once an outage of the workload cluster has lasted
   longer than the grace period, `ConnectionDown`, which the controller
   writes again with no test of who manages etcd
   (kcp/kubeadmcontrolplane_controller.go:1055-1068, 1190-1196).
7. **What it writes on its members.** On each Machine that it controls, the
   control plane writes six conditions: `APIServerPodHealthy`,
   `ControllerManagerPodHealthy`, `SchedulerPodHealthy` and `EtcdPodHealthy`,
   the state of the static Pod of each component on the Node of that
   Machine, with the reasons `Running`, `Provisioning`, `DoesNotExist`,
   `Failed`, `InspectionFailed`, `ConnectionDown` and `Deleting`;
   `EtcdMemberHealthy`, the state of the etcd member on that Node, with the
   reasons `Healthy`, `NotHealthy`, `InspectionFailed`, `ConnectionDown` and
   `Deleting`; and `NodeKubeadmLabelsAndTaintsSet`, with the reasons `Set`,
   `NotSet`, `InspectionFailed`, `ConnectionDown` and `Deleting`
   (types:351-440). It makes them readiness gates of every Machine that it
   creates, so that they feed the `Ready` of the Machine: the four that are
   not of etcd always, and the two of etcd only when it manages etcd, that
   is, when its kubeadm configuration names no external etcd
   (controlplane/kubeadm/pkg/desiredstate/desired_state.go:63-75, 180-197;
   controlplane/kubeadm/pkg/control_plane.go:330-332; SPEC-0001, R2.55).
   Inference, from those lines: the readiness gates of its Machines tell
   whether a KubeadmControlPlane manages etcd, with no read of its kubeadm
   configuration, but in one case: the gates of
   `spec.machineTemplate.spec.readinessGates` are appended to the same list,
   each type once, and may name the same two types, so that a Machine of a
   control plane with an external etcd then carries a gate of etcd too
   (controlplane/kubeadm/pkg/desiredstate/desired_state.go:187-197). Before the
   initialization the six are `Unknown` `InspectionFailed`; while the
   workload cluster cannot be reached they keep their last value for a grace
   period, 5 minutes by default, and then turn `Unknown` `ConnectionDown`;
   those of a deleting Machine are `False` `Deleting` (SPEC-0001, R2.80).
   Inference, of SPEC-0001, R2.80: the two conditions of the control plane go
   `False` during every scale down and every rollout. All of it comes from
   the workload cluster through the controller: the view reads none of it
   there (SPEC-0001, A13).
8. **What makes a member not up to date.** The control plane writes
   `UpToDate` on its Machines from five tests, each of which adds a line to
   its message: the certificates of the Machine expire within
   `spec.rollout.before.certificatesExpiryDays`; `spec.rollout.after` has
   passed and the Machine was created before it; the version of the Machine
   differs from `spec.version`; its KubeadmConfig differs from the kubeadm
   configuration of the control plane; its infrastructure machine was not
   made from the template that the control plane names
   (controlplane/kubeadm/pkg/filters.go:53-112, 135-175;
   util/collections/machine_filters.go:217-245; SPEC-0001, R2.52).
   `RollingOut` is `True` `RollingOut` while a Machine has `UpToDate`
   `False`, with a first line that counts those Machines and, after it, the
   lines of their `UpToDate`, a change of version first; and `False`
   `NotRollingOut` otherwise (kcp/status.go:249-301; types:242-248).
9. **How it rolls.** The one strategy is `RollingUpdate`, with
   `spec.rollout.strategy.rollingUpdate.maxSurge`, 1 by default, which the
   webhook holds to 0 or 1, and to 1 for a control plane of fewer than three
   replicas (types:28-36, 600-627;
   controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:77-79,
   354-372; SPEC-0001, R2.99). While Machines need a rollout, the controller
   creates a Machine as long as it has fewer than the replicas wanted plus
   the surge, and otherwise deletes one of those that are not up to date, or,
   with the feature gate `InPlaceUpdates`, updates it in place when that is
   possible (kcp/update.go:104-172; SPEC-0001, R1.27). In each reconcile it
   remediates first, then waits for an update in place, then rolls out, and
   only with every Machine up to date does it scale up or down
   (kcp/kubeadmcontrolplane_controller.go:513-581; SPEC-0001, R4.48).
   `clusterctl alpha rollout restart` writes `spec.rollout.after` (SPEC-0001,
   R4.66).
10. **What holds a scale or a rollout.** Before it creates or deletes a
    Machine, the control plane runs its preflight checks, which hold the
    operation, in this order, while the version of the topology of its
    Cluster is not yet the version of the control plane, while the
    certificates are missing, for a scale up alone, while a Machine is
    deleting, and while the components or etcd are not healthy on its
    Machines; a control plane with no Machine passes them
    (kcp/preflight.go:61-161; controlplane/kubeadm/pkg/control_plane.go:107-119).
    What holds is written in the message of `ScalingUp` and of `ScalingDown`
    alone, after their first line, with a template of the infrastructure
    machines that does not exist in that of `ScalingUp`, and the Machines
    that have been deleting for more than 15 minutes in that of `ScalingDown`
    (kcp/status.go:303-398, 487-492, 874-911). `ScalingUp` is `True` only
    while the control plane has fewer Machines than asked, and `ScalingDown`
    only while it has more (kcp/status.go:314-333, 366-378). While the
    control plane has as many Machines as asked, or more, `ScalingUp` is
    `False` `NotScalingUp`, and its message is empty but in one case: when
    the template of the infrastructure machines does not exist, it says that
    a scale up would be blocked, with the kind of that template; a `False`
    `ScalingDown` has no message (kcp/status.go:322-334, 372-379, 487-492).
    Inference, from those two functions and from that of `RollingOut` (fact
    8): while a control plane has exactly the Machines asked, as before the
    first step of a rollout, no condition of it says what the preflight
    checks wait for, beside that one message of a missing template; the
    conditions of its members and its two conditions of fact 6 show what
    those checks test. The status model never reads those lines to decide a
    state (SPEC-0003, D4).
11. **How it remediates.** A control plane remediates the Machines that a
    MachineHealthCheck marked, one at a time, by deleting the Machine and
    creating another (SPEC-0001, R4.91; kcp/remediation.go:118-125,
    338-366). Four tests come before the checks of an initialized control
    plane, at any time. Two of them write nothing on the Machine: the
    controller returns when the Machine to remediate is already deleting,
    and when another remediation is in progress, of which it writes a line
    of its log and no condition, so that the `OwnerRemediated` of that
    Machine stays what the health check wrote as it marked the Machine,
    `False` `WaitingForRemediation` (kcp/remediation.go:138-141, 149-155;
    core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:539-555).
    The other two write why: the remediation does not start while the
    version of the topology is not propagated, nor, for a Machine that
    replaced a remediated one and failed in turn, within
    `spec.remediation.retryPeriodSeconds` of that remediation, both of which
    the controller writes on the Machine as `OwnerRemediated` `False`
    `RemediationDeferred`, nor once the retries reached
    `spec.remediation.maxRetry`, which it writes as `CannotBeRemediated`
    (kcp/remediation.go:179-224, 543-571; types:303-322). The other checks
    hold only once `status.initialization.controlPlaneInitialized` is true:
    it then does not start, with `RemediationDeferred`, while another Machine
    provisions or deletes or while it cannot read the members of etcd, and,
    with `CannotBeRemediated`, on a control plane of one Machine or when the
    deletion would lose the components or the quorum of etcd
    (kcp/remediation.go:226-313). Before the initialization none of these
    holds it: past the four tests the controller goes to the deletion, so
    the first Machine of a control plane that is not initialized is
    remediated (kcp/remediation.go:226, 338-366).
    `maxRetry` unset means no bound, an unset retry period none, and
    `minHealthyPeriodSeconds`, 1 hour when unset, is the time after which a
    new failure starts a new count (types:629-674, 68-70;
    kcp/remediation.go:506-511). `status.lastRemediation` holds the name of
    the Machine last remediated, which the remediation deletes, the time and
    the count of the retries, always written, 0 for a first remediation and
    one more for each remediation of a replacement that failed in turn, from
    an annotation of the control plane while a remediation runs and else from
    the newest annotation `controlplane.cluster.x-k8s.io/remediation-for` of
    its Machines (types:60, 847-866; kcp/status.go:809-836;
    kcp/remediation.go:495-499, 574, 919-925; SPEC-0001, R2.77, R4.93).
    Inference, of SPEC-0001, R2.77: it stays empty until the first
    remediation and is never cleared.
    `Remediating` is `True` while a Machine waits for its remediation
    (kcp/status.go:494-531), and the status model reads the reasons on the
    Machines (SPEC-0003, P21).
12. **The certificates.** `CertificatesAvailable` says that the certificate
    Secrets of the Cluster exist (SPEC-0001, R2.78, R3.31).
    `status.certificatesExpiryDate` of each control plane Machine comes from
    an annotation that the control plane writes on the KubeadmConfig of the
    Machine once the Machine has a Node, and the control plane rolls a Machine
    whose certificates expire within
    `spec.rollout.before.certificatesExpiryDays`, a field whose minimum is 7
    and which has no default (SPEC-0008, fact 8; types:589-598).
13. **Pause and deletion.** A KubeadmControlPlane is paused by `spec.paused`
    of its Cluster or by the annotation `cluster.x-k8s.io/paused` on itself,
    and then reconciles nothing, its scale and its remediation included
    (kcp/kubeadmcontrolplane_controller.go:234-236; SPEC-0001, R2.1, R2.2,
    R4.63, and R4.65, an inference there). Deleting, it waits for every
    worker Machine and MachinePool of the Cluster to be gone, then deletes
    its Machines, and says which in the reason of `Deleting`,
    `WaitingForWorkersDeletion` or `WaitingForMachineDeletion` (types:327-348;
    SPEC-0001, R2.81, R4.75).
14. **What its spec holds beside these.** `spec.machineTemplate`, the
    template of its Machines: its `metadata`, the labels and the annotations
    that the Machines take, and, under `spec`, `infrastructureRef`, the
    reference to the template of the infrastructure machines, `readinessGates`
    beside those of fact 7, `deletion`, with the three limits of the deletion
    of a Machine, and `taints`; `spec.machineNaming.template`; and
    `spec.kubeadmConfigSpec`, the kubeadm configuration, the struct that a
    KubeadmConfig has as its spec (types:456-480, 482-563, 676-694). That
    struct has fourteen fields, `clusterConfiguration`, `initConfiguration`,
    `joinConfiguration`, `files`, `diskSetup`, `mounts`, `bootCommands`,
    `preKubeadmCommands`, `postKubeadmCommands`, `users`, `ntp`, `format`,
    `verbosity` and `ignition`
    (api/bootstrap/kubeadm/v1beta2/kubeadmconfig_types.go:42-130), and holds
    the content of files, tokens and the credentials of a discovery by
    kubeconfig file in clear, and password hashes (SPEC-0001, R3.36). The
    spec of the template of a KubeadmControlPlaneTemplate holds the same
    fields but the replicas and the version, and of the template of the
    Machines its `metadata`, `deletion` and `taints` alone (ttypes:84-114,
    116-183). The comment of that struct says that it leaves the metadata
    out, with the reference to the infrastructure, and the struct holds
    `metadata` (ttypes:118-121, 123-128): this spec follows the struct.
    Beside that spec, `spec.template` of a KubeadmControlPlaneTemplate holds
    a `metadata` of its own, labels and annotations (ttypes:72-76): an object
    made from a template starts from `spec.template`, so it starts with
    those labels and annotations, to which the topology adds its own
    (controllers/external/util.go:193-236;
    exp/topology/desiredstate/desired_state.go:347, 1559-1581).
15. **The contract of a control plane of any provider.** The contract asks
    every control plane to report
    `status.initialization.controlPlaneInitialized`. The rest is asked only of
    a provider that has the notion: `spec.controlPlaneEndpoint`, the host and
    the port, when it provides the endpoint; `spec.replicas` with
    `status.selector`, `status.replicas`, `status.readyReplicas`,
    `status.availableReplicas` and `status.upToDateReplicas`, when it counts
    instances; `spec.version` with `status.versions`, or `status.version`,
    which the contract deprecates, when it manages the version;
    `spec.machineTemplate`, when its instances are Machines, which then carry
    the label `cluster.x-k8s.io/control-plane`; and
    `status.externalManagedControlPlane`, true when its instances are no
    Nodes of the workload cluster (contract:62-83, 237-251, 309-359, 389-446,
    459-472, 596-615, 658-694). It should write `status.conditions`, of which
    the Cluster mirrors `Available`, and may write `RollingOut`, `ScalingUp`
    and `ScalingDown`, which the Cluster then reads (contract:740-770). A
    provider that works with ClusterClasses has a template kind named after
    its kind (contract:819-822). A provider may serve the contract `v1beta1`
    instead, which the contract label of its definition tells (SPEC-0003,
    "The parsers", the contract label). The project then reads
    `status.initialized` in the place of
    `status.initialization.controlPlaneInitialized`, `status.updatedReplicas`
    in the place of `status.upToDateReplicas`, no available replicas but
    `status.unavailableReplicas`, from which the Cluster counts the available
    ones as the desired less the unavailable, none below 0, and the template
    of the infrastructure machines at `spec.machineTemplate.infrastructureRef`,
    an object reference; `spec.replicas`, `status.replicas`,
    `status.readyReplicas`, `spec.version`, `status.version`,
    `status.versions` and `spec.controlPlaneEndpoint` have one path for both
    contracts, and `status.externalManagedControlPlane` is read with no test
    of the contract (internal/contract/controlplane.go:161-199, 212-261,
    466-477; core/reconcilers/cluster/cluster_controller_status.go:150-159;
    util/util.go:102-110). The views of M1 read such a control plane by
    those fields (SPEC-0003, P17; SPEC-0005, "Notes and deviations", a
    control plane at the contract `v1beta1`;
    `src/common/views/node-details.ts:579-587`;
    `src/common/views/tree-cells.ts:218-243`;
    `src/common/views/references.ts:256-273`), and no capture holds one
    (SPEC-0005, "Notes and deviations", the captures still missing).
    SPEC-0028 proved the views of M1 on a
    KamajiControlPlane, which counts replicas that are no Machines, reports
    one version in `status.version`, has `spec.controlPlaneEndpoint`, no
    `spec.machineTemplate` and no field of a rollout, and writes
    `status.externalManagedControlPlane` as `true` (SPEC-0028, K3, K4, K15,
    K17).
16. **What the next minor changes.** At `v1.15.0-beta.1` the types add three
    reasons of `RollingOut`, `WaitingForRolloutDecision`, `RolloutBlocked`
    and `InternalError`; the messages of `ScalingUp`, of `ScalingDown` and
    of `Deleting` are reworded; the type says of
    `nodeDeletionTimeoutSeconds` that it counts from the start of the
    deletion of the Node, as SPEC-0008, fact 9 records of a Machine, and of
    the retries of a remediation that their count is reset when the Machine
    no longer matches the configuration of the control plane
    (cluster-api-v1.15.0-beta.1:api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:250-259,
    569, 653-665; SPEC-0001, R1.31, R1.32). No field of the spec or of the
    status is added or removed. Inference, from that of SPEC-0001, R1.32: a
    view that shows reasons and messages as written, and decides nothing from
    their text, reads both releases.
17. **What the host and the extension show today.** The details of the host
    show the metadata, the printer columns of the definition, the conditions
    painted by their status and the events (SPEC-0001, R7.3 to R7.6); their
    list of the KubeadmControlPlanes repeats the key of the two columns
    titled Available (TESTING.md, "The keys that the host repeats").
    `clusterctl describe cluster`
    shows the control plane as one row, with its `Available`, else its
    `Ready`, its replicas and its counters, and its Machines under it, each
    with its `Ready` (SPEC-0001, R4.22). In the extension, the page of the
    Clusters shows the counters and the version of the control plane of each
    Cluster, and the details of a Cluster its object, its counters, its
    versions, whether it is initialized and its endpoint (SPEC-0004, "The
    details"; SPEC-0028, P10 to P12); the tree shows the control plane as a
    node, its Machines under it, and in its details every counter, the
    version, the deprecated `status.version` and its templates (SPEC-0005,
    P17; `src/common/views/node-details.ts:643-671`); the details of a
    control plane Machine show the readiness gates of fact 7, each with the
    weight of its condition, and the threshold of its certificates
    (SPEC-0008, "The details", 6, 9, P5). The model of the KubeadmControlPlane
    types, of its spec, the replicas, the version, the reference to the
    template of its infrastructure machines and
    `spec.rollout.before.certificatesExpiryDays`
    (`src/renderer/api/context/context-models.ts:134-181`;
    `src/common/status/types.ts:318-338`), and the check of Safety of the
    repository fails on any module that reads or declares the name
    `kubeadmConfigSpec`, or one of `files`, `users`, `initConfiguration` and
    `joinConfiguration` (`src/renderer/read-only.test.ts:55-66`). No view
    reads a KubeadmControlPlaneTemplate: the tree leaves the templates that
    only a class names to M2 (SPEC-0005, P8).
18. **The drawer of the host.** It is 725 px wide until the user resizes it,
    between 300 px and nine tenths of the window
    (freelens:packages/core/src/renderer/components/drawer/drawer-storage/drawer-storage.injectable.ts:10;
    freelens:packages/core/src/renderer/components/drawer/drawer.tsx:244-246).

## Design

### A list with its details, and why

The task comes first (kit, `docs/design.md`, "Start from the tasks"). An
operator who runs clusters with Cluster API comes to the control planes for
three things:

1. **Notice**, across every Cluster of the namespaces they chose, the control
   planes that are not healthy, that have fewer members than asked, that are
   not initialized, that run a version other than the one wanted, or that a
   rollout, a scale or a remediation has kept busy for too long: among many,
   at a glance, whatever the provider of each.
2. **Understand** one of them: whether etcd is healthy, member by member, and
   the components of each member; whether a rollout runs, what started it and
   how far it has gone; what the project says holds it; whether a remediation
   runs, or cannot; when the certificates of each member expire and when the
   control plane rolls them; whether it is paused, or externally managed.
3. **Find** what carries it: its Cluster, the topology that owns it and the
   template that it was made from, its Machines, and the template of their
   infrastructure, and go to it.

A list is the shape of the first, as it is for the Clusters (SPEC-0004, "A
list with its details, and why"), and the details are the shape of the second
and the third. The details of a Cluster and the tree already show a control
plane (fact 17), but one Cluster at a time: the question of the first task
crosses the Clusters. Both the list and the details are the components of the
host (kit, `docs/design.md`, "Lists", "Details"), so the view is standard.

**P1.** Proposed: one page lists the control planes of every provider, and no
kind has a page of its own. Its rows are every KubeadmControlPlane of the
namespaces of the filter, from the store of its kind when the cluster serves
it at `v1beta2`, and every control plane of another provider that a Cluster
of those namespaces names in `spec.controlPlaneRef`, each kind read at the
version of its contract through its definition, as the page of the Clusters
reads it already (SPEC-0004, P3). The first task crosses the providers, since
a fleet can run several; the kinds of the providers are known only at run
time, so that no page could be registered for each (SPEC-0001, R1.15); and
the contract gives every control plane the fields of the same columns (fact
15), as SPEC-0028 settled for the views of M1. The list is one list layout of
the host, whose `items` the page gives from those stores, with the adapter of
the store of the Clusters as its `store`, the one store that the page always
has, and the stores of the control planes among its `dependentStores`; the
adapter counts the rows that the page gives, whatever store they come from
(`src/renderer/reads/store-adapter.ts:23, 113`). A KubeadmControlPlane that no
Cluster names is a row, since its kind says what it is; an object of a
provider that no Cluster names is not, since the role of an object of a
provider comes from the reference that names it (SPEC-0003, P15). A Cluster
that names no control plane adds no row ("Scope").

**P2.** Proposed: the Cluster of a control plane is the Cluster of its
namespace that names it in `spec.controlPlaneRef`, by its group, its kind and
its name, which is how the views of M1 find the control plane of a Cluster
(fact 2). It is the rule for the Cluster column, for the filter by Cluster,
for the row Cluster of the details and for the topology that sets the
replicas, so that the four never differ. When no Cluster that the view read
names the control plane, the column shows the value of the label
`cluster.x-k8s.io/cluster-name` as text, with the tooltip that no Cluster
that the view read in its namespace names this control plane and that the
name is that of its label, and N/A, with the same first words, when it has no
such label; such a control plane is under no filter by Cluster. When two
Clusters of its namespace or more name it, which nothing read here excludes,
its Cluster is the first of them by name, so that the four still agree, and
the tooltip of the Cluster column and of the row Cluster says that other
Clusters name this control plane too, with their names. A control plane has
no field that names its Cluster (fact 2), so the view takes the one link that
the project follows, and says so where it falls back on a label.

What the view shows, point by point, with what the host shows of any custom
resource (SPEC-0001, R7.3 to R7.6) and what `clusterctl describe cluster`
shows of a control plane (SPEC-0001, R4.22):

1. **The health in the words of the project**: `Available` sums a
   KubeadmControlPlane up, and `Available`, else `Ready`, a control plane of
   another provider (SPEC-0003, "The rule of each kind"). The host shows the
   status of `Available` as a column (fact 1).
2. **What the control plane is doing**: its activities and for how long,
   Provisioning, Upgrading, Rolling out, Scaling up, Scaling down,
   Remediating, Replacing, Deleting and Paused (SPEC-0003, "Activity").
3. **The tone and the freshness of the health**, as every view shows them
   (SPEC-0003, D2, "Freshness"), the marks Controller not available and
   Workload cluster unreachable among them (SPEC-0003, P24, P25).
4. **The replicas**: those available of those asked, every counter, and who
   sets the number (fact 3). The host shows the five numbers as columns.
5. **The versions**: the one wanted and those that the members report (fact
   4). The host shows `spec.version` alone.
6. **The members, one by one**: each Machine with its version, whether it is
   up to date, what it is doing, and the state of its API server, its controller manager, its
   scheduler, its etcd Pod and its etcd member, as the control plane wrote
   them (facts 7, 8). The host shows them only
   as conditions of each Machine, one Machine at a time; `clusterctl describe
   cluster` shows the Machines with their `Ready`.
7. **The rollout**: how it is set, what started the one that runs, how many
   members are up to date, and what the project says holds it (facts 8 to
   10). Neither the host nor `clusterctl describe cluster` puts these
   together.
8. **The remediation**: its settings, the last one, and why one does not
   start (fact 11).
9. **The certificates**: when those of each member expire, and the threshold
   at which the control plane rolls them (fact 12).
10. **The references as links**: the Cluster and the members to the views of
    the extension, the template of the infrastructure machines to the details
    of the host at the version of its contract, when the view read it
    (SPEC-0001, A2, A6; SPEC-0004, P18), and the template that a topology made
    the control plane from to its own details (P13).
11. **The conditions with their weight** (SPEC-0003, H3), and **every refusal
    said as one** (kit, `docs/design.md`, "States that are not the happy
    one").

A sketch of the details of a KubeadmControlPlane of three members that rolls
out to a new version, with made-up names, on the pattern of those of the
fixtures, and with the messages left out:

```text
KubeadmControlPlane: freelens-capi-upgrading-x7k2p                  [copy] [x]
  (the metadata of the host)
Status
  Health          [Healthy] on Available
  Activities      [Upgrading] [Rolling out 2m10s] [Scaling down 40s]
  Summary         Available  True  Available  since 10:04, 3h
Place
  Cluster         freelens-capi-upgrading                       (the Clusters)
  Topology        managed by the topology of its Cluster
  Made from       KubeadmControlPlaneTemplate quick-start-control-plane
Replicas
  Desired         3 Machines, set by the topology of its Cluster
  Current         4 Machines
  Ready           4 Machines
  Available       4 Machines
  Up to date      2 Machines
Members
  etcd            [Ok] Healthy
  Components      [Ok] Healthy
  Machines        4 Machines: 4 Healthy                         (the Machines)
  Machine    Version                   State      API server  Controller manager  Scheduler  etcd Pod  etcd member
  ...-kq8zn  v1.36.4 [Not up to date]  [Healthy]  Ok Running  Ok Running          Ok ...     Ok ...    Ok Healthy
  ...-9s4bd  v1.37.0                   [Healthy]  Ok Running  Ok Running          Ok ...     Ok ...    Ok Healthy
  (one row for each Machine; a member that provisions or is being deleted
   shows that activity, with its duration, before its health)
Rollout
  Strategy        RollingUpdate, max surge 1
  Up to date      2 of 3 Machines
  Not up to date  ...-kq8zn  [Not up to date]
                  (the lines of its UpToDate, nested; one row for each)
Remediation
  Max retries         no bound
  Retry period        none
  Min healthy period  1h, the default of the controller
  Last                none yet
Versions
  Wanted          v1.37.0
  Reported        v1.36.4 (2 Machines), v1.37.0 (2 Machines)
Certificates
  Threshold       no threshold: this control plane rolls nothing for the
                  certificates
  ...-9s4bd       Dec 7, 2027, 10:04, in 11 months
Template
  Infrastructure  DevMachineTemplate ...-control-plane-h8xw2        (the host)
  (the limits of the deletion, the gates, the taints, labels, annotations)
  Kubeadm configuration  not shown
Conditions        [Ok] Available ... [Activity] RollingOut ...
```

### What the view reads

| Kind                                                                      | Version                                   | Where                                                                                                                    | For                                                                                                                                                                                         | Facts                |
| ------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| KubeadmControlPlane                                                       | `v1beta2`                                 | The namespaces of the filter (SPEC-0004, P19); the namespace of a control plane opened outside them (SPEC-0008, P7; P15) | The rows and the details                                                                                                                                                                    | facts 1 to 14        |
| Cluster                                                                   | `v1beta2`                                 | The same                                                                                                                 | The Cluster of a control plane (P2), its link, its pause and its first provisioning, as the status model reads them, and the replicas that its topology sets (P8)                           | facts 2, 3, 13       |
| A control plane of another provider                                       | The version that its contract label gives | The same                                                                                                                 | The rows and the details of P14, from the fields of the contract                                                                                                                            | fact 15              |
| Machine                                                                   | `v1beta2`                                 | The same                                                                                                                 | The members of a control plane, which the status model reads for its Provisioning, its Replacing and its Remediating (SPEC-0003, D3, P21), and their conditions, versions and certificates  | facts 7, 8, 11, 12   |
| MachineHealthCheck                                                        | `v1beta2`                                 | The same                                                                                                                 | The threshold of the tone of the members, as the status model reads it (SPEC-0003, D2)                                                                                                      | SPEC-0003, D2        |
| The templates of the infrastructure machines that the control planes name | The version that its contract label gives | The same                                                                                                                 | The target of the link of the Template section, so that it opens an object that is there (SPEC-0004, P18; SPEC-0008, P8)                                                                    | SPEC-0001, A2, A6    |
| KubeadmControlPlaneTemplate                                               | `v1beta2`                                 | One by its name, in its namespace, as its details open (P13, P15)                                                        | The details of a template, and no row                                                                                                                                                       | facts 1, 14          |
| TenantControlPlane                                                        | `kamaji.clastix.io/v1alpha1`              | As the page of the Clusters reads it, only while the Kamaji extension is enabled (SPEC-0028, P15, P16)                   | The row Tenant of a KamajiControlPlane (SPEC-0028, P17)                                                                                                                                     | SPEC-0028, K8, K10   |
| The Deployments of the providers, and the kinds of the operator           | `apps/v1`; `v1alpha2`                     | The whole cluster, then the namespaces of the filter (SPEC-0006, P3)                                                     | `controllers` of the status model, through the one read of the frame, which the page holds as the page of the Clusters does (SPEC-0006, P20; DESIGN.md, "The controllers of the providers") | SPEC-0003, P24       |
| CustomResourceDefinition                                                  | `apiextensions.k8s.io/v1`                 | One by its name                                                                                                          | The contract label of the kind of a control plane of another provider and of a template of infrastructure machines (SPEC-0004, P3)                                                          | SPEC-0001, R1.16, A2 |

Every kind is read through the stores of the host, watched, as SPEC-0004, P19
says, and through no client of the extension's own (kit, `docs/safety.md`,
"Reading"). The view reads no Secret, nothing in the workload cluster, no
KubeadmConfig and no KubeadmConfigTemplate, and no field of the kubeadm
configuration of a KubeadmControlPlane or of its template (P4). It never
requests `v1beta1` (SPEC-0001, A2, A3).

### The models

`src/renderer/api/kubeadm-control-plane/kubeadm-control-plane-v1beta2.ts` holds
the model of the KubeadmControlPlane, as AGENTS.md asks ("CRD KubeObject
Pattern", "Adding an API"), with the `static` metadata of the
KubeadmControlPlane of `context-models.ts`, which it replaces (SPEC-0004, P1),
listed in `customResources` of the registration, since the kind now has a
page (SPEC-0001, A7). The status model keeps the plain-data types that it
reads of a KubeadmControlPlane (SPEC-0003, "Where it lives";
`src/common/status/types.ts:318-338`); the model of this view extends them, as
the model of a Machine extends those of a Machine (SPEC-0008, "The model of a
Machine"). `kubeadm-control-plane-template-v1beta2.ts`, beside it, holds the
model of the KubeadmControlPlaneTemplate, which is new and in no
`customResources`, since the kind has no page (P13).

**P3.** Proposed: the model of the KubeadmControlPlane types its whole status
and every field of its spec but one, each interface named as its Go struct
(AGENTS.md, "Adding an API", step 1). Of the spec, `KubeadmControlPlaneSpec`
with `replicas`, `version`, `machineTemplate`, `rollout`, `remediation` and
`machineNaming`, and never `kubeadmConfigSpec` (P4);
`KubeadmControlPlaneMachineTemplate`, with `metadata` and `spec`;
`KubeadmControlPlaneMachineTemplateSpec`, with `infrastructureRef`,
`readinessGates`, `deletion` and `taints`;
`KubeadmControlPlaneMachineTemplateDeletionSpec`, with the three limits;
`KubeadmControlPlaneRolloutSpec`, with `before`, `after` and `strategy`;
`KubeadmControlPlaneRolloutBeforeSpec`, with `certificatesExpiryDays`, which
SPEC-0008, P5 typed first; `KubeadmControlPlaneRolloutStrategy`, with `type`
and `rollingUpdate`; `KubeadmControlPlaneRolloutStrategyType`, the one value
`RollingUpdate`; `KubeadmControlPlaneRolloutStrategyRollingUpdate`, with
`maxSurge`, a number or a string; `KubeadmControlPlaneRemediationSpec`, with
`maxRetry`, `retryPeriodSeconds` and `minHealthyPeriodSeconds`; and
`MachineNamingSpec`, with `template`, in the module of the model, since the
struct is that of the control plane provider (types:443-480, 482-563,
565-627, 629-674, 676-694). Of the status, `KubeadmControlPlaneStatus` with
`conditions`, `initialization`, `selector`, `replicas`, `readyReplicas`,
`availableReplicas`, `upToDateReplicas`, `versions`, `version`,
`observedGeneration`, `lastRemediation` and `deprecated`, with
`KubeadmControlPlaneInitializationStatus`, `LastRemediationStatus`, and the
deprecated block, its conditions, its failure reason and message and its
three counters (types:696-770, 772-781, 783-845, 847-866). The `deprecated`
block is typed and never shown but where SPEC-0003 reads its failure fields
(SPEC-0003, P6), and `status.version` shows with the label "deprecated"
(SPEC-0028, P11; SPEC-0001, A5). The model of the KubeadmControlPlaneTemplate
types `KubeadmControlPlaneTemplateSpec`, with `template`;
`KubeadmControlPlaneTemplateResource`, with `metadata` and `spec`;
`KubeadmControlPlaneTemplateResourceSpec`, with `machineTemplate`, `rollout`,
`remediation` and `machineNaming`, and never `kubeadmConfigSpec`;
`KubeadmControlPlaneTemplateMachineTemplate`, with `metadata` and `spec`;
`KubeadmControlPlaneTemplateMachineTemplateSpec`, with `deletion` and
`taints`; and `KubeadmControlPlaneTemplateMachineTemplateDeletionSpec`
(ttypes:27-31, 72-81, 89-114, 123-183). The types that the two kinds share,
those of the rollout, of the remediation and of the naming, are declared once,
in the model of the KubeadmControlPlane, and `MachineReadinessGate`,
`MachineTaint` and `ObjectMeta` are those of `src/renderer/api/types.ts`. The
sentence of ARCHITECTURE.md, "What no model types", that keeps the spec of a
KubeadmControlPlane out of the models but for named fields, names from now on
the one field that stays out, in both kinds ("Changes to the approved specs").
The view shows these fields, so it types them; none of them is a field of
SPEC-0001, R3.36.

**P4.** Proposed: no model types, and no view reads or shows, any field of the
kubeadm configuration of a KubeadmControlPlane or of its template,
`spec.kubeadmConfigSpec` and `spec.template.spec.kubeadmConfigSpec`: none of
its fourteen fields (fact 14), and so not `files`, `users`,
`initConfiguration` and `joinConfiguration`, which hold the fields of
SPEC-0001, R3.36, nor the ten others, `clusterConfiguration`, `diskSetup`,
`mounts`, `bootCommands`, `preKubeadmCommands`, `postKubeadmCommands`, `ntp`,
`format`, `verbosity` and `ignition`. The check of Safety of the repository
fails on a module that reads or declares the name `kubeadmConfigSpec` (fact
17), and this spec leaves it as it is: the denylist is the whole struct, not
a list of the fields inside it. The reason is the kind of the ten others: the
commands are shell lines that a user writes, the extra arguments and the
extra environment of the components under `clusterConfiguration` are free
text, and `ignition` holds a configuration as one string
(api/bootstrap/kubeadm/v1beta2/kubeadmconfig_types.go:82-104, 137-157;
api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:248, 264); an
inference of this spec, which no source states, is that such fields can carry
a credential as well as the fields of R3.36 do, and an allowlist of the
fields that cannot is a decision of safety on the type itself, which belongs
to the spec of the kind that has it as its spec, SPEC-0014, for every place
where the struct shows. What an operator needs of it for the tasks of this
view, the view says without it: whether the control plane manages etcd, as
far as the readiness gates of its Machines tell it (fact 7, an inference
there; P10), and that a member's kubeadm
configuration is not up to date, in the line of its `UpToDate` (fact 8). The
Template section says, in one row, "Kubeadm configuration: not shown", with
the tooltip that this extension never shows it, since it can hold the content
of files, passwords and tokens (SPEC-0001, A3): a part of the object left out
on purpose is said, not passed over (kit, `docs/design.md`, "States that are
not the happy one", a refusal is never shown as an absence).

**P5.** Proposed: the sections of the details that are the control plane's,
Status, Replicas, Members, Rollout, Remediation, Versions, Certificates,
Template and Conditions, and the rows of Place that are the object's own,
Topology and Made from, are one content wherever the details of a
KubeadmControlPlane open, as SPEC-0008, P1 settled for a Machine and
SPEC-0009, P7 for a MachineDeployment: the details of the extension over the
list of this page, the panel of the extension in the details of the host
(SPEC-0004, S5, P16), and the details of its node in the tree of its Cluster
(SPEC-0005, P17). The pure functions go to
`src/common/views/control-plane-details.ts`, as data with the identities of
what a section names and never the target of a link, which the caller gives
(SPEC-0008, "Notes and deviations", data, and the targets from the caller),
and the component to `src/renderer/details/control-plane-details.tsx`, which
`object-details.tsx` renders in the place of the facts of a node when the
node is a control plane (`src/common/views/node-details.ts:643-671`), and
which the drawer of this page and the panel render after the metadata. The
Status section is the one that a node of the tree and a Machine share
(`src/renderer/details/node-status.tsx`), from the status that the caller
computed, so that the marks of the details are those of the row that opened
them. The same module gives the sections of a control plane of another
provider (P14) and of a KubeadmControlPlaneTemplate (P13), which hold fewer
rows of the same kinds. What is not shared is what the tree builds for every
node: the metadata of the host, the rows of Place that say where the object
stands, and the targets of the links, which go to nodes of the tree there
(SPEC-0005, P5) and to the pages of the kinds here (P11). The doors to the
page of the Machines are of the page and of the panel alone: in the details
of a node of the tree, the count of the Members is the same words with no
button, and the name of a member selects its node, since the tree shows the
Machines of its Cluster already (SPEC-0009, P7; SPEC-0005, P7). The row Made
from is a door of the page and of the panel too: in the details of a node of
the tree it is the kind and the name of the template as text, with the
tooltip that the template is no node of this tree and opens from the details
of the control plane on the page "Control Planes". The template that only a
class names is no node of the tree (SPEC-0005, P8), a link of the tree
selects a node (SPEC-0005, P5), and in the tree no button says a word of
`data-capi-opens` (SPEC-0009, P10): a button there would leave the tree for
another page, which no approved rule gives the tree, and this spec asks for
none. A control
plane of another provider has no panel in the details of the host: a panel
is registered for a kind and its versions that a model of the extension
names (AGENTS.md, "CRD KubeObject Pattern"), and the kinds of the providers
are known only at run time (fact 1); its details of the host are where the
link of SPEC-0001, A6 leads, and show its own spec.

### The page and its sidebar entry

The page, `control-planes`, is a child of the root entry of the extension,
"Control Planes" (P6); the root keeps its target. Its id of the list is
`clusterApiControlPlanesTable` (SPEC-0004, P5). It takes two parameters:
`details`, the control plane, or the template, whose details are open (P7),
and `cluster`, `<namespace>/<name>` of a Cluster, which shows the control
plane of that Cluster alone, as a chip in the header of the list that a
click, or Enter or Space on it, removes, with an entry in the history of the
frame (SPEC-0008, P2), with the words of the chip, the states of a value that
names no Cluster and of a namespace that the page did not read that
SPEC-0009, P5 and P15 give the same parameter of its pages; a control plane
is of a Cluster by P2. This is the filter by Cluster that the exit of M2 asks
of every list (ROADMAP.md, M2). No view of this spec opens the page with
`cluster`: a Cluster names one control plane, whose reference in the details
of the Cluster opens its node in the tree, with the shared sections of P5
(P11), and a door that counted one would open a list of one row; the
parameter is the shape of the address, as on the other pages of M2, and the
search matches the Cluster column too (P9).

The page tells apart, before its list, the four cases of SPEC-0004, P20 from
the API of Clusters at `v1beta2` that the host registers and from its store
of definitions, as the page of the Clusters does: the host still checking,
Cluster API not installed, Clusters served at an older version alone, and the
kind served. It is told from the Clusters, and not from the
KubeadmControlPlanes, since every control plane of another provider is found
through a Cluster (P1) and a management cluster may run no kubeadm control
plane provider at all. With the Clusters served, a cluster that serves no
KubeadmControlPlane at `v1beta2` lists the control planes of the other
providers, and says in a notice over the list, only when it serves the kind
at `v1beta1` alone, that its KubeadmControlPlanes are served at an older
version, which this page does not read (SPEC-0001, A2, A3).

**P6.** Proposed: the entry of the page is a child of the root entry "Cluster
API", titled "Control Planes", text only, with the order 70. SPEC-0008, P10
gives each kind that M2 gives a page the next child, by tens, in the order of
the rows of its roadmap: the MachinePools have 60 (SPEC-0010, P10), and the
row of this spec is the next (ROADMAP.md, M2). The row takes one child: the
KubeadmControlPlaneTemplates have no entry (P13), so the entry of the row
after it, "Cluster Classes", is at 80 (SPEC-0012, P3). The title is the role
in two words, in Title Case (kit, `docs/design.md`, "Navigation"), and not a
kind, since the page lists more than one (P1); it collides with no title of
the host. Of this page, `customResources` gains the model of
KubeadmControlPlane alone ("The models"): the kinds of the providers are
known only at run time and the KubeadmControlPlaneTemplate has no page, so
both stay in the Custom Resources tree of the host (ARCHITECTURE.md, "The kinds
of the Custom Resources tree"), as the ClusterClass leaves it with its own page
(SPEC-0012, "The model of a ClusterClass"). The details keep the kind of their
object, as the host writes it,
"KubeadmControlPlane: <name>" (DESIGN.md, "Words").

**P7.** Proposed: the parameter `details` of this page holds
`<group>/<Kind>/<namespace>/<name>`, the form that SPEC-0005, P2 gives the
address of a node named with its namespace and that SPEC-0009, P10 gives the
parameter `owner`, as
`controlplane.cluster.x-k8s.io/KubeadmControlPlane/<namespace>/<name>`. The
page lists objects of several kinds, and two of them in one namespace can
share a name, so `<namespace>/<name>`, the form of SPEC-0004, P6, would not
name one row; and the same parameter opens the details of a
KubeadmControlPlaneTemplate (P13), whose kind the value says. The states of a
value that opens no details are four, each with its words, in the form of
those that SPEC-0009, P10 gives the parameter `owner`:

- **A value of another form** reads nothing, the one case that does: "The
  address names no control plane: the value of details is "<value>", which
  is not <group>/<Kind>/<namespace>/<name>." (SPEC-0004, P6).
- **A well-formed value whose kind is neither KubeadmControlPlane nor
  KubeadmControlPlaneTemplate of `controlplane.cluster.x-k8s.io`** is first
  looked for among the Clusters of its namespace, those of
  the page when the filter selects that namespace and those of the stores of
  P15 otherwise: the view knows the kind of a provider as that of a control
  plane only from the reference of a Cluster (P1), so it cannot refuse the
  value before it has read them. When no Cluster of that namespace names
  that group, kind and name in `spec.controlPlaneRef`: "The address names no
  control plane: no Cluster of the namespace <namespace>, which was read,
  names <Kind> <name> as its control plane."
- **A well-formed value whose object is not there**, a KubeadmControlPlane,
  or a control plane of another provider that a Cluster does name, in a
  namespace that the view read: "The address names no control plane that
  the view read: no <Kind> <name> in the namespace <namespace>, which it
  read." (DESIGN.md, "Words", an object that is not found when its
  namespace, which was read, does not hold it).
- **A template that is not there**, when the `get` of P15 answers that it
  is not found, two sentences, always both: "No KubeadmControlPlaneTemplate
  <name> in the namespace <namespace>.", and that what named it, as the
  annotations of a control plane made from it, may name a template that is
  gone since (fact 3, an inference there). The second is said whatever
  opened the address: the address holds the parameter `details` alone, and
  nothing of the page knows where the click was, least of all after the
  navigation by which the panel in the details of the host opens these
  details; a parameter more would be one that the walk refuses (SPEC-0009,
  P10), and a state of the page one that a reload loses.

A read that is refused is none of these: it is said as a refusal ("The
states that are not the happy one"). The fourth state comes with the read of
a template, in the eighth pull request, which adds the kind
KubeadmControlPlaneTemplate to those of this parameter. Until it is merged,
the kind is to the page any kind that is not a KubeadmControlPlane, so its
address is in the second state, with the words of that state, which are
true of it: no Cluster names a template as its control plane. No button of
the extension gives that address before the eighth pull request, which
brings the first ("Pull requests").

In the grammar of SPEC-0009, P10, a button that opens these details says
`control-plane:<group>/<Kind>/<namespace>/<name>` in its attribute
`data-capi-opens`, the id of the page in the singular, as that rule words the
details of one object over the list of its page. Its row of the table of
that rule, which the pull request that teaches the walk the word follows:

| Word            | Value                               | The buttons that say it                                                                                                                                                                                                                                                                                                                                                                     | What the walk expects after the click                                                                                           |
| --------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `control-plane` | `<group>/<Kind>/<namespace>/<name>` | A reference to a control plane from a page of a kind and from its panel: the owner of a control plane Machine and a name of a control plane in a message (P11); the row Made from of a KubeadmControlPlane, on this page and in its panel (P5, P13); the reference of a ClusterClass to its KubeadmControlPlaneTemplate, on the page of the ClusterClasses and in its panel (SPEC-0012, P8) | The page `control-planes`, its parameter `details` at the value, no other parameter of the page set, the title "<Kind>: <name>" |

The page with its filter by Cluster, which no button of this spec opens,
would say `control-planes:<namespace>/<name>`; it has no row, since a word
is taught to the walk by the pull request that adds its first button ("The
pass of SPEC-0007").

### The list

The list is the list layout of the host with the props of the list of the
Machines (SPEC-0008, "The list"; SPEC-0004, "The list"): no selection, no
menu, no remove button, an empty cell of the menu in the header, `onDetails`
to the details of the extension, the adapters of the stores as `store` and
`dependentStores` (P1), `items` and `isReady` as SPEC-0004, P19 reads them,
`searchFilters` and the sorting of P9, `customizeHeader` of SPEC-0004, P25,
and `sortByDefault` set to the Cluster column. The columns, left to right, in
the grammar of SPEC-0004, P7, the columns of the domain first and the three
of state after them, with what each shows, what it sorts by, and what it
shows when its value is missing:

| Column      | Shows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Sorts by                                                                                                                                                                                                      | When missing                                                                                                                                                                                                           |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name        | The name, a button that opens the details (SPEC-0004, P13), truncated, whole in its tooltip                                                                                                                                                                                                                                                                                                                                                                                                              | The name                                                                                                                                                                                                      | Never missing                                                                                                                                                                                                          |
| Namespace   | The namespace badge of the host (SPEC-0004, P32)                                                                                                                                                                                                                                                                                                                                                                                                                                                         | The namespace                                                                                                                                                                                                 | Never missing                                                                                                                                                                                                          |
| Cluster     | The Cluster that names the control plane (P2), a link to the details of the Cluster on the page of the Clusters (SPEC-0004, P6), or text when the view did not read the Cluster, with why in its tooltip (SPEC-0004, P18)                                                                                                                                                                                                                                                                                | The pair of the Cluster and the name, which the callback returns as the counters of SPEC-0004, P28 return arrays, so that one column gives the default order, a control plane that no Cluster read names last | The value of the label of the name of its Cluster, as text, or N/A, each with the tooltip of P2                                                                                                                        |
| Kind        | The kind of the object as written, `KubeadmControlPlane` or the kind of its provider, with its group in the tooltip and, there, the words "externally managed" when it reports so (P8)                                                                                                                                                                                                                                                                                                                   | The kind, then the name                                                                                                                                                                                       | Never missing                                                                                                                                                                                                          |
| Replicas    | The available of the desired, `status.availableReplicas` of `spec.replicas`, as `2/3` (SPEC-0004, P8), counted by the fields of its contract for a control plane read at the contract `v1beta1` (P8); in its tooltip every counter with the word of what it counts, Machines or replicas (SPEC-0028, P10), and who sets the desired (P8)                                                                                                                                                                 | The available, then the desired (SPEC-0004, P28)                                                                                                                                                              | N/A in the place of a number that is not written, with "not written yet" in the tooltip; N/A alone, with "a kind that keeps no replicas", for a control plane that has neither `spec.replicas` nor a counter (fact 15) |
| Version     | `spec.version`, and the versions that the control plane reports when one differs, "wanted <a>, reported <b>" (P8)                                                                                                                                                                                                                                                                                                                                                                                        | The version wanted, as versions sort (SPEC-0003, the parser of versions)                                                                                                                                      | N/A, with "not set" in the tooltip                                                                                                                                                                                     |
| Initialized | Yes, No or Unknown, from `status.initialization.controlPlaneInitialized`, or from `status.initialized` at the contract `v1beta1` (SPEC-0004, P27; P8)                                                                                                                                                                                                                                                                                                                                                    | No, then Unknown, then Yes                                                                                                                                                                                    | Never missing: Unknown is the value of an object with no status yet, and says so in its tooltip                                                                                                                        |
| Activity    | Each activity in a mark of its tone, with its state when it is not Progressing and its duration when the project wrote a start, in the order of the closed set of SPEC-0003 (SPEC-0004, P7)                                                                                                                                                                                                                                                                                                              | The order of SPEC-0004, P28                                                                                                                                                                                   | Idle, as the Clusters show it; Unknown, alone or after the others, with its note in the tooltip, for a control plane of a provider that writes none of `RollingOut`, `ScalingUp` and `ScalingDown` (SPEC-0028, P9)     |
| Condition   | The word of the health in its tone, then the word stale when the health has a mark of freshness (SPEC-0004, P12), and the mark Controller not available (SPEC-0003, P24); in its tooltip, the issues of the result, the types of the conditions that weigh on the health, as written (P9)                                                                                                                                                                                                                | The order of the healths (SPEC-0004, P28)                                                                                                                                                                     | N/A for a deleting control plane, to which the model gives no health (DESIGN.md, "Words"), with, where it writes a `Deleting`, its reason as written and the first line of its message in the tooltip (fact 13)        |
| Status      | The headline of the message of the condition that sums the control plane up, `Available` of a KubeadmControlPlane and `Available`, else `Ready`, of another, its reason when the message is empty (SPEC-0004, P11), truncated, the whole message nested in its tooltip; for another that writes neither and is ready by the field of its contract, "Ready by its contract", the field in its tooltip (SPEC-0003, P15); for a control plane that the view could not read, the reason (DESIGN.md, "Words") | Its text, as SPEC-0004, P28 sorts the Clusters                                                                                                                                                                | N/A, with "not written yet" in the tooltip                                                                                                                                                                             |
| Age         | The age component of the host                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | The creation time                                                                                                                                                                                             | Never missing                                                                                                                                                                                                          |

The eleven columns start from the widths that SPEC-0008 measured for the ten
of the list of the Machines, where every column but the Age shrinks, the
columns of state less than those of the domain, so that nothing scrolls
sideways down to about 1010 px (SPEC-0008, "Notes and deviations", the widths
of the list); the pull request that brings the list measures its own in
Freelens 2.1.0 on the fixtures and records them there. A KubeadmControlPlane
has no phase (crd-kcp:2871-2917; `src/common/status/control-plane.ts:41`), so
the rule of SPEC-0004, P10 has nothing to hide here; a phase that a control
plane of a provider writes is no field of the contract, and is not read. No
cell is empty: a missing value says N/A with the reason in its tooltip (kit,
`docs/design.md`, "Lists"; DESIGN.md, "Words"). The list has no column for
how far a rollout has gone, which the list of the MachineDeployments has
(SPEC-0009, P2): a KubeadmControlPlane has one strategy, which rolls whenever
a member is not up to date (facts 8, 9), so the activity Rolling out, with
its duration, shows on every row where Machines wait for a rollout, the
Version cell shows an upgrade, and the counter of the up-to-date Machines is
in the tooltip of Replicas and in the details. A rollout that changes no
version, by `spec.rollout.after`, by the certificates or by a change of the
kubeadm configuration or of the infrastructure template (fact 8;
controlplane/kubeadm/pkg/filters.go:79-92), shows in its row as the activity
and its duration alone: how far it has gone is then one hover away, in the
tooltip of Replicas, or one click away, in the Members.

**P8.** Proposed: the cells of the domain say what the contract gives, in the
words that the approved specs have for each, for every control plane alike.
Kind is the kind of the object as written (DESIGN.md, "Words", the words of
the project are shown as it writes them), the one column that tells a
KubeadmControlPlane from a control plane of another provider; its tooltip
adds the group, and "externally managed: its instances are no Nodes of the
workload cluster" when `status.externalManagedControlPlane` is true (fact
15). Replicas takes the word of SPEC-0028, P10, Machines for a
KubeadmControlPlane, and for another Machines or replicas as that rule says,
with its spinner while the word is pending; after the desired, its tooltip
says who sets it, in the words of SPEC-0009, P8 applied to a control plane:
"set by the topology of its Cluster" when the object carries
`topology.cluster.x-k8s.io/owned` and `spec.topology.controlPlane.replicas`
of its Cluster (P2) is set; "not set by the topology" when that field is
unset, which leaves the number to someone else; "no topology found" when it
carries the label and its Cluster has no `spec.topology`; "Not read." and
why when the view did not read its Cluster; and nothing otherwise (fact 3).
In the row Desired of the details, "set by the topology of its Cluster" is
the link to the details of the Cluster that SPEC-0009, P8 makes of those
words, on the page of the Clusters from this page and from the panel, and to
the node of the Cluster in the tree (SPEC-0005, P5); in the tooltip of the
Replicas cell they are words alone, since a tooltip holds no link.
It shows no bounds of an autoscaler: SPEC-0009, P8 shows those that the
annotations of an object give, and this spec read no source that gives a
control plane such annotations. Version follows SPEC-0010, P5 and SPEC-0028,
P11: the version wanted, `spec.version`, and, only when the versions that
the control plane reports hold another, both, the versions reported in the
order of `status.versions`, as written, compared by their text, with the
count of each in the tooltip in the word of the counters; a control plane
that reports `status.version` alone shows that one, with the label
"deprecated" in the tooltip; and it carries no mark of `UpToDate`, which is
of a Machine. The row of the control plane among the parts of a topology, in
the details of a Cluster, says the same fact in the same words, "wanted <a>,
reported <b>", from the same fields, with the number of each version beside
it where this cell keeps it in its tooltip (SPEC-0012, P11); SPEC-0010, P5
owns the order and the comparison of the versions for both, and neither view
compares them another way. Initialized reads Yes when the field is true, No on
an object
with a status where it is unset or false, and Unknown on an object with no
status yet (SPEC-0004, P27; DESIGN.md, "Words"): it is the one fact that the
contract asks of every control plane (fact 15), so it is the one sign of
readiness of a control plane of a provider while it writes no condition that
sums it up, and the model reads its health from it: Unknown until the field is
true, and also after while something else in its status says that it is not
ready, as fewer replicas available than it asks for; else Healthy, or Degraded
when another condition of positive polarity is `False` (SPEC-0003, P15); and for
a KubeadmControlPlane it repeats in one word what the Status cell says in a
sentence.

A control plane of another provider that the view reads at the contract
`v1beta1` (P1) is read by the fields of that contract, as the approved specs
and the views of M1 read it (fact 15; SPEC-0003, P17; SPEC-0005, "Notes and
deviations"), in every cell and every section that this spec words with a
field of `v1beta2`: Initialized from `status.initialized`, in the same three
words, never No on an object where the field of its contract is true
(SPEC-0004, P27); the counters from `spec.replicas`, `status.replicas`,
`status.readyReplicas` and `status.updatedReplicas`, its up to date, with
the available as the desired less `status.unavailableReplicas`, none below 0
and N/A while either is not written, and the tooltip of SPEC-0005 that says
so, from the function that gives the tree its counters (`replicaCounters`
of `src/common/views/tree-cells.ts`); the versions from the same three
fields as at `v1beta2`; and the template of its infrastructure machines
from `spec.machineTemplate.infrastructureRef`, by the function with which
the tree follows it (`controlPlaneTemplateOf` of
`src/common/views/references.ts`). So the node of such a control plane in
the tree loses nothing of what it reads today when P5 and P14 put these
sections in the place of its facts. A KubeadmControlPlane is read at
`v1beta2` alone ("What the view reads").

**P9.** Proposed: the search of the layout matches the name, the namespace,
the Cluster, the kind and its group, the version wanted and the versions
reported, the words "Initialized: Yes", "Initialized: No" or "Initialized:
Unknown", the words "externally managed" while the control plane reports so,
the words that the columns of state show, the health, the activities and the
text of the Status cell, the types of the issues of the result, as
`EtcdClusterHealthy` and `ControlPlaneComponentsHealthy`, which the tooltip of
the Condition cell lists as written, and the words of who sets the replicas
(P8), beside
the fields that `getSearchFields()` of the host gives (SPEC-0004, P14), the
labels among them, so that `topology.cluster.x-k8s.io/owned` finds the
control planes that a topology manages; and the default sort is the Cluster
column, whose order is the Cluster, then the name. The words of the state
columns make the search the filter by state of this list, which the exit of
M2 asks (ROADMAP.md, M2), as SPEC-0008, P3 settled for the Machines: typing
"Rolling out", "Degraded" or "Initialized: No" leaves those rows. The issues
make that search exact, across many Clusters. `Available` stays `True` while
one Machine has healthy components and etcd has its quorum, and its message
then names what is partly down in the words of the controller, a count of
the healthy etcd members and a count of the Machines with healthy
components, only after 10 seconds and only for what `Available` counts (fact
6). The Status cell shows the first of those lines (SPEC-0004, P11), so a
search of its text finds such a control plane only by a sentence that the
controller words and a release may reword, not in those first 10 seconds,
and not for what the two conditions sum beyond those counts, as a control
plane Node with no Machine (P10). The types of the issues are the same
whatever those words are: typing `EtcdClusterHealthy` leaves the control
planes on whose health that condition weighs. The view derives no state for it: the issues
are those that the model returns for the row, and the details list the same
(SPEC-0003, "The rule of each kind"). The words
of the state columns, the issues and who sets the replicas come at each call
of the
search from the result of the row, which changes while the object keeps its
version, as SPEC-0010, P13 says of the same words of a pool.

### The details of a KubeadmControlPlane

The details open in the `Drawer` of the host over the list, with the title,
the copy of the name, the width, the closing and the focus of the details of
a Cluster (DESIGN.md, "Navigation"; SPEC-0004, P15). Their content, in the
order in which an operator reads it, each section left out when it has
nothing to show (SPEC-0005, P17), and each inside an error boundary of its
own:

1. **The metadata of the host**, with the namespace badge and the owners: the
   Cluster as a link to its details, and any other owner as text (SPEC-0004,
   P32). The annotations are left out of the metadata and show in a row of
   their own, every one but the annotation that `kubectl apply` writes, whose
   presence alone is said, since it copies the spec, the kubeadm
   configuration included (DESIGN.md, "What the details never show";
   SPEC-0005, P20).
2. **Status**, as the details of a Cluster, of a Machine and of a node of the
   tree show it (SPEC-0004, "The details"; SPEC-0005, P17): the health, what
   it rests on, `Available`, and the source of its tone; the activities, each
   with its state, its start, its duration and what the project writes of it,
   the message of its condition nested, which for Rolling out counts the
   members that are not up to date and lists why, for Scaling up and Scaling
   down says what the preflight checks wait for and whether the template of
   the infrastructure machines exists, for Remediating what the members in
   remediation report, and for Deleting what the control plane waits for
   (facts 8, 10, 11, 13); for Paused, the form that pauses the object, in the
   message of `Paused` as written, with the words that nothing of the control
   plane is reconciled meanwhile, its scale and its remediation included (fact
   13); the marks of freshness, Workload cluster unreachable among them, with
   the words that the checks of etcd and of the components keep their last
   value for the grace period of the controller (SPEC-0003, P25; fact 7);
   `Available` with its message nested; the issues, `EtcdClusterHealthy`,
   `ControlPlaneComponentsHealthy`, `MachinesReady`, `Initialized` and
   `CertificatesAvailable` when they weigh as one (SPEC-0003, "The rule of
   each kind"); the notes of the model; and the deprecated failure fields
   with their label (SPEC-0003, P6). A KubeadmControlPlane has no phase.
3. **Place**: the Cluster, a link to its details, by P2, which says where the
   object stands, as the tree says it its own way (P5); then the rows that
   are the object's own, which every place shows: Topology, "managed by the
   topology of its Cluster" when the object carries
   `topology.cluster.x-k8s.io/owned` and "Not managed by a topology"
   otherwise, the words of SPEC-0009 for the same row; and Made from, the
   kind and the name that its annotations
   `cluster.x-k8s.io/cloned-from-groupkind` and
   `cluster.x-k8s.io/cloned-from-name` give, hidden when it carries neither
   (fact 3), a button that opens the details of that template when it is a
   KubeadmControlPlaneTemplate (P13), on this page and in the panel, and
   text otherwise, as it always is in the details of a node of the tree
   (P5). The value of the
   first annotation holds the kind and the group as one word, as
   `KubeadmControlPlaneTemplate.controlplane.cluster.x-k8s.io`
   (`integration/fixtures/healthy/kubeadmcontrolplane.yaml:5-6`): the view
   splits it at its first dot, the kind before it and the group after it,
   and a value with no dot shows whole, as text, and is no button.
4. **Replicas**, the section of the module of SPEC-0010, P2: Desired,
   `spec.replicas`, with who sets it, the topology of its Cluster as a link
   (P8), then Current, Ready, Available and
   Up to date, the four counters of the status, each in Machines, N/A for one
   not written (fact 3).
5. **Members** (P10): the two conditions by which the control plane sums up
   etcd and the components, its Machines counted by their health with the way
   to their list (P11), and one row for each Machine with what the control
   plane wrote on it.
6. **Rollout** (P12): the strategy with its surge, `spec.rollout.after`, how
   many members are up to date, and each member that is not, with why.
7. **Remediation** (P12): the three settings, the last remediation, and each
   member whose remediation is pending, with what the control plane says of
   it.
8. **Versions**, the section of the same module: Wanted, `spec.version`, and
   Reported, each version of `status.versions` with its number of Machines,
   in the order of SPEC-0010, P5, and `status.version` after them, with the
   label "deprecated", only when `status.versions` is absent or empty
   (SPEC-0028, P11).
9. **Certificates** (P12): the threshold at which the control plane rolls a
   member, and the expiry of the certificates of each member with the time
   left.
10. **Template**, the rows of the template of the module of SPEC-0010, P2,
    which this spec gives the kind KubeadmControlPlane ("Changes to the
    approved specs"): of `spec.machineTemplate`, the three limits of the
    deletion of a Machine, in the formats of that rule, an unset limit of the
    Node deletion reading as it does on a MachineDeployment, since the type
    says that the default of the Machine holds then (types:557-562); the
    readiness gates, each type with its polarity, with the words that the
    control plane adds its own to every Machine, four, and six when it
    manages etcd (fact 7); the taints, with the words of SPEC-0008 on the
    gate `MachineTaintPropagation`; and its labels and annotations. It has
    no row Failure domain and no row Min ready, which the template of a
    control plane has no field for (types:482-539). After them, the rows of
    the object's own spec, which the module leaves to its caller:
    Infrastructure, the reference to the template of the infrastructure
    machines, its kind and its name, a link to the details of the host at the
    version of its contract when the view read it, and text with why
    otherwise (SPEC-0001, A6; SPEC-0004, P18; SPEC-0008, P8), and, nested
    under it, the message of `ScalingUp` as written while that condition is
    `False` and has one, which is where the control plane says that the
    template does not exist while it has the Machines asked (fact 10): a
    `False` condition is no activity, so the Status section does not show
    it; Machine names, `spec.machineNaming.template` as written, hidden when
    unset, with the tooltip that it names the Machines created from now on;
    and Kubeadm configuration, "not shown", with its tooltip (P4). The
    section says once that a change of the version, of the infrastructure
    template or of the kubeadm configuration rolls the Machines out, and
    that a change of the labels, of the annotations or of the three limits
    of the deletion reaches the Machines in place, the fields that the book
    of the project names
    (docs/book/src/tasks/control-plane/kubeadm-control-plane.md:40-46; fact
    8). It says nothing of the readiness gates and of the taints. Inference,
    from the comment of the function that compares a Machine with its
    control plane, which says of every field of the spec of a Machine but
    those three that it is changed in place, not set by the control plane or
    of no weight for a rollout (controlplane/kubeadm/pkg/filters.go:114-121):
    a change of them rolls no Machine out; that it reaches the Machines in
    place no source read here says, so the section does not say it. Machine
    names is no field of a Machine: its type says that the template is used
    when Machines are created (types:676-694), and none of the five tests of
    fact 8 reads it, so, an inference, a change of it neither rolls a
    Machine out nor renames one, which is what its tooltip says.
11. **Conditions**, each with its weight, as every view shows them (SPEC-0004,
    "The details").

In the host, the same content is the panel of the extension at priority 250,
without the metadata that the host shows above it (SPEC-0004, P16). In the
tree, the metadata and the first rows of Place are those of the node
(SPEC-0005, P17), the rows of Place that are the object's own follow them,
and the other sections are this content (P5).

**P10.** Proposed: the Members section shows, in this order:

- **etcd** and **Components**, two rows: the condition `EtcdClusterHealthy`
  and the condition `ControlPlaneComponentsHealthy` of the control plane,
  each with its weight as a mark, its reason as written and its message
  nested, N/A with "not written yet" for one that the control plane does not
  report. The row etcd has one case more: when the control plane has
  Machines and none carries a readiness gate of etcd, it says "not managed
  by this control plane" in the place of N/A, with the tooltip that its
  Machines carry no readiness gate of etcd, which a KubeadmControlPlane sets
  only when it manages etcd, and, after those words, the condition as
  written when the object still holds one: with an external etcd the control
  plane computes none, so a row that said "not written yet" would say it for
  ever, and what the object holds then is an `Unknown` from before the
  initialization, the `Unknown` `ConnectionDown` that an outage of the
  workload cluster left, or the word of another writer (facts 6 and 7, an
  inference in each). They carry what no row of a member can: an etcd member with no
  Machine, a control plane Node with no Machine, and what the control plane
  could not inspect (SPEC-0003, "The rule of each kind"; fact 6;
  controlplane/kubeadm/pkg/workload_cluster_conditions.go:438-447, 689).
- **Machines**, how many Machines the control plane has, counted by the
  results of the model, worst first, as `3 Machines: 1 Unhealthy, 2 Healthy`,
  the spinner of the host in the place of the counts while one of them waits
  for an input, and one button, the count, which opens the page of the
  Machines filtered by this control plane (P11; SPEC-0009, P10). The Machines
  of a control plane are those that it controls, found by the owner
  references, never by a label, as the status model finds them (SPEC-0003,
  "What it takes and returns").
- **A nested table of the host**, one row for each of those Machines, the
  oldest first, by its creation and then its name, with eight columns:
  Machine, the name, a button that opens the details of that Machine on the
  page of the Machines (SPEC-0008), with the Node of the member in its
  tooltip, after the whole name, as said under this list; Version, the cell Version of that
  Machine as the list of the Machines shows it, with its tooltip: its
  version, both versions when its kubelet reports another, and the mark of
  `UpToDate`, Updating or Not up to date, with the first line of its message
  in the tooltip, when the control plane wrote it `False` (SPEC-0008, P4;
  fact 8), so that a row says whether its member is old or new while a
  rollout runs, with no name to match between two sections; State, what
  that Machine is doing and how it is, in one cell: its activities first,
  each in a mark of its tone with its state when it is not Progressing and
  its duration, as the cell Activity of the list of the Machines shows
  them, and none for a Machine that is Idle, a word that this cell leaves
  out; then its health, as the cell Condition of that list shows it, with
  the tooltips of both cells, one after the other (SPEC-0008, "The list").
  A rollout goes one Machine at a time, one created or one deleted at each
  step (fact 9; kcp/update.go:117-173), so the operator who follows it looks on each member for whether
  it still provisions or is being deleted and drained: the activities of a
  Machine are what the model returns for it, and the row shows them where
  the question is asked, not one click away; and API server, Controller manager, Scheduler, etcd Pod and
  etcd member, the conditions `APIServerPodHealthy`,
  `ControllerManagerPodHealthy`, `SchedulerPodHealthy`, `EtcdPodHealthy` and
  `EtcdMemberHealthy` of that Machine (fact 7). A cell of a condition shows
  the weight that the status model gives the condition on that Machine, as a
  mark with its word, then its reason as written, as `Ok Running` or `Unknown
  ConnectionDown`, and N/A, with "not written yet", for a condition that the
  Machine does not report; its tooltip gives the type, the status, the
  reason, the message, nested, and the instant of its last transition. The
  weight is the one that the Readiness gates of the details of a Machine show
  for the same condition (SPEC-0008, "The details", 9;
  `src/common/views/machine-details.ts:1196-1225`): the view takes it from
  `conditionsOf`, and derives no health of a member from a reason or from a
  message (SPEC-0003, H3, D4).

The two columns of etcd show only when one Machine at least carries a
readiness gate of etcd; when the control plane has Machines and none carries
one, the row etcd says why, above the table, and nothing under the table
repeats it. With no Machine the table is left out, and the row etcd shows
its condition or N/A, since nothing then tells who manages etcd. When
`spec.machineTemplate.spec.readinessGates` of the control plane itself names
`EtcdPodHealthy` or `EtcdMemberHealthy`, the gates of its Machines no longer
tell who manages etcd (fact 7): the view then concludes nothing from them,
the two columns show what the Machines report, and the row etcd shows its
condition or N/A. The sixth condition that
the control plane writes on a member, `NodeKubeadmLabelsAndTaintsSet`, has no
column: it is a readiness gate of the Machine, so it weighs in the `Ready` of
the Machine and shows in the health of its State cell, in the tooltip of
that cell, and among the gates of its details (fact 7; SPEC-0008, "The
details", 9).

The tooltip of the Machine cell names, after the whole name, the Node of
the member, `status.nodeRef.name` of the Machine, as "Node: <name>", or "no
Node yet" for a member that has none. The control plane matches an etcd
member to a Machine by the name of its Node, and the messages that the rows
etcd and Components show name the member, or the Node, that has no Machine
(controlplane/kubeadm/pkg/workload_cluster_conditions.go:430-447, 689;
kcp/status.go:667-676). Where the Nodes of a provider are not named as its
Machines, a name read in one of those messages is found in the table by
that tooltip, with no click on each member, and with no column more.

The table is the nested table that the kit gives the repeated parts of an
object (kit, `docs/design.md`, "Details"), and not a second list of the
Machines, which SPEC-0009, P10 refuses inside the details: a control plane
has a handful of members, an odd number with stacked etcd (fact 3), where a
MachineDeployment has Machines by the hundred, and its columns are not those
of the list of the Machines but what the control plane says of each. Every
cell is one line: in a cell of a condition the reason is cut first, with an
ellipsis, and whole in the tooltip, and the mark never; a title of the head
that its column does not hold is cut the same way (SPEC-0008, "Notes and
deviations", the marks before the text of their cell). The drawer is 725 px
wide at first, and the user may narrow it to 300 px (fact 18), so eight
columns have about 90 px each at first, where a mark with its word leaves
little room for a reason, and under 40 px each at the narrow end, where the
marks and the activities, which are never cut, do not fit. So the table has
a floor, as the list has one ("The list"). Down to its floor it does not
scroll sideways, and what gives way is said here, in this order: first the reasons
of the five cells of the conditions, all five columns at once, so that no
row mixes cells with a reason and cells without, each cell keeping its mark
with its word and the reason in its tooltip, where it already is; then the
text of the Version cell, its mark kept; then the name of the Machine, cut
from its middle, with an ellipsis in the place of what comes before its last
hyphen, since the Machines of one control plane differ in what follows it
alone, and whole in its tooltip; and last the health of the State
cell, whose activities are never cut. The floor is the width of the drawer
at which the last of these steps is taken and every column still holds what
is never cut. Under it the table keeps the widths of the floor and scrolls
sideways inside its own box, alone: the drawer and the other sections do
not, so that at no width a mark or an activity is cut or hidden, and the
five columns of the conditions are not folded into one. That is decided
here, under the delegation for M2, and was a point for the review of M2:
both stay (answered on 2026-12-28, "Notes and deviations"); the two tables of the details of a class follow
the same rule (SPEC-0012, "The details of a ClusterClass", 9 and 10). The pull
request that brings the table measures, in Freelens 2.1.0 on the fixtures,
the widths of its eight columns at 725 px, with which of these steps the
table has taken at that width, and the floor, and records them in "Notes
and deviations". The floor is no wider than 725 px, the width at which the
drawer opens: if the measure gives a wider one, that pull request stops and
the question comes back to this spec, since a table that scrolls as its
details first open is another design. Nothing is read in the workload
cluster for it: each cell is a condition of a Machine of the management
cluster (SPEC-0001, A13).

**P11.** Proposed: the page of the Machines lists the Machines of a control
plane through the parameter `owner` that SPEC-0009, P10 gives it, whose value
`<group>/<Kind>/<namespace>/<name>` gains the kinds of the control planes, as
that rule leaves to this spec: `controlplane.cluster.x-k8s.io` with
`KubeadmControlPlane`, and the group and the kind of a control plane of
another provider that a Cluster read by that page names. The page then lists
the Machines that the control plane controls, by their owner references, with
the chip, its label, the entry of the history and the states of a value that
names no owner, of one of another form and of a namespace that the page did
not read that SPEC-0009, P10 and P15 give the parameter; the chip reads the
kind and the name, as `KubeadmControlPlane <name>`. The page of the Machines
reads the control planes that its Clusters name among its dependent stores
already (SPEC-0008, "Notes and deviations", the owners and the control planes
of the page), so it reads nothing more for it. After this spec the kinds of
the parameter are the MachineDeployment and the MachineSet (SPEC-0009, P10),
the MachinePool (SPEC-0010, P3) and the control planes; SPEC-0012 gives it
none, since a class and a topology own no Machine, and says so (SPEC-0012,
"Keyboard and focus"). The count of the Members
section says `owner:<group>/<Kind>/<namespace>/<name>` in its attribute
`data-capi-opens`, and the name of a member `machine:<namespace>/<name>`, two
words that the walk of the pass knows already (SPEC-0009, P10; SPEC-0008,
"Notes and deviations").

Now that the control planes have a page, a reference to one opens, from a
page of a kind, its details on this page, through the parameter of P7, as
SPEC-0009, P11 settled for the kinds with a page: the owner of a control
plane Machine, in the metadata and in the section Place of the details of a
Machine on the page of the Machines and in its panel, which SPEC-0008 sent to
the tree until this spec gave the kind a page (SPEC-0008, "The details", 1
and 3); and a name in a message on those pages, when the view read its
target (SPEC-0004, P18). It holds for a control plane of another provider
too: the extension now has a view of it, whose details carry the link to the
details of the host (P14; DESIGN.md, "Navigation", "Between the objects of a
Cluster"). Inside a view of one Cluster nothing changes: in the details of a
Cluster, the reference to its KubeadmControlPlane keeps opening the tree at
its node, as the maintainer decided on 2026-11-26, and a control plane of a
provider keeps the link to the details of the host (SPEC-0005, P5); inside
the tree a link selects its node; and the overview keeps its doors
(SPEC-0006, P9). The details of those nodes now hold the shared sections
(P5). The row of the control plane among the parts of a topology, which
SPEC-0012, P11 adds to the details of a Cluster, is inside such a view and
opens the tree at that node by the same rule, and the stage of an upgrade
that it shows there is the activity Upgrading that the model gives the
control plane, the one that the Activity cell of this list and the Status
section of these details show (SPEC-0012, P12). A name of a Machine in a
message of a control plane opens the details
of that Machine on the page of the Machines when the view read it, and is
text otherwise (SPEC-0004, P18).

**P12.** Proposed: the sections Rollout, Remediation and Certificates show
what the object holds, in the words of the project, and nothing that the
view computes from a message.

Rollout:

- **Strategy**: `spec.rollout.strategy.type` as written, then "max surge
  <n>", `spec.rollout.strategy.rollingUpdate.maxSurge` as written, with the
  tooltip that with 1 the control plane creates a Machine before it deletes
  one, up to one above the desired, and with 0 deletes one first (fact 9).
- **Rollout after**: the instant of `spec.rollout.after` in the time of the
  host, with the word "passed" once it is in the past, hidden when unset,
  with the tooltip that the Machines created before that instant are rolled
  once it has passed (fact 8), the words of SPEC-0009, P9 for the same field
  of a MachineDeployment.
- **Up to date**: "<n> of <m> Machines", `status.upToDateReplicas` of
  `spec.replicas`, N/A in the place of a number that is not written. It
  repeats the counter Up to date of the Replicas section, on purpose: that
  section is the one of every kind with replicas (SPEC-0010, P2), and this
  row puts the number beside the members that it leaves out, so that the
  Rollout reads alone.
- **Not up to date**: one row for each member whose `UpToDate` is `False`:
  its name, a button as in the table of P10, the mark of `UpToDate` of
  SPEC-0008, P4, Updating or Not up to date, and the message of its
  `UpToDate`, nested, where the control plane writes why, one line for each
  of the five tests of fact 8. Hidden when no member has one.

What holds a rollout is not in this section: the control plane writes it in
the messages of `ScalingUp` and of `ScalingDown` (fact 10), which the Status
section shows under the activities Scaling up and Scaling down as the model
returns them, and the row Up to date says so in its tooltip. While the
control plane has exactly the Machines asked, neither activity holds and the
object says nothing of what its preflight checks wait for (fact 10, an
inference there): the view then adds no sentence of its own, and the rows
etcd and Components and the rows of the members, in the section above, show
what those checks test. The one thing that the object says then, in the
message of a `False` `ScalingUp`, is that the template of the infrastructure
machines does not exist: the row Infrastructure of the Template section
shows that message, as written, and so do the Conditions (fact 10; "The
details of a KubeadmControlPlane", 10). The view never reads the text
` is blocked because` to call a rollout held (SPEC-0003, D4): the tone of
the activity tells a wait that lasts (SPEC-0003, D2).

Remediation:

- **Max retries**: `spec.remediation.maxRetry` as written, or "no bound"
  when unset.
- **Retry period**: `spec.remediation.retryPeriodSeconds`, the seconds of
  the object as a duration, or "none" when unset, with the tooltip that a
  retry then starts at once.
- **Min healthy period**: `spec.remediation.minHealthyPeriodSeconds` as a
  duration, or "1h, the default of the controller" when unset, with the
  tooltip that a Machine that fails after that time starts a new count of
  the retries (fact 11).
- **Last**: `status.lastRemediation`, the name of the Machine as text, the
  instant of its time with its duration, and its count of the retries:
  "retry <n>" for 1 or more, "no retry" for 0, which is what a first
  remediation writes, and nothing for a count that is not written, with the
  tooltip that a retry is the remediation of a Machine that replaced a
  remediated one (fact 11); "none yet" when the status holds none. The name
  is that of the Machine that was remediated, which the remediation deletes,
  so it is text, and a button only while a Machine of that name is among the
  members.
- **Pending**: one row for each member whose `OwnerRemediated` is present,
  which the control plane removes once the Machine passes its health check
  again: its name, a button, the reason as written, and the state that the
  status model gives the remediation of that Machine, Progressing, Blocked
  or Unknown, or none where it says that no remediation is pending
  (SPEC-0003, P21), with the message nested. The message is of whoever wrote the
  condition last: the control plane, where it says why it waits or cannot
  remediate, or the health check that marked the Machine, whose
  `WaitingForRemediation` stays on a Machine of which the control plane has
  written nothing yet, as while another remediation is in progress (fact
  11); the row shows it as written and names no writer. Hidden when no
  member has one.

The health checks behind a remediation belong to SPEC-0013.

Certificates:

- **Threshold**: "rolled <n> days before", from
  `spec.rollout.before.certificatesExpiryDays`, the words of SPEC-0008, P5,
  or "no threshold: this control plane rolls nothing for the certificates"
  when unset (fact 12).
- One row for each member, the earliest expiry first: its name, a button,
  the instant of its `status.certificatesExpiryDate` in the time of the host
  and the time left, with the tone of SPEC-0008, P5, from the function that
  gives the details of a Machine their Certificates section, so that a member
  reads the same in both places; N/A, with why, for a member that reports no
  date (SPEC-0008, "The details", 6).

The view shows no instant at which a member will be rolled: the project
writes none, and a time that the project did not write is not made up (kit,
`docs/design.md`, "Status"). The threshold beside the time left, and the
tone of a warning inside it, say it; a member inside its threshold is in
the rows Not up to date, with the line that its certificates expire soon,
once the control plane has reconciled: while it is paused it writes nothing
on its Machines (fact 13).

### The details of a KubeadmControlPlaneTemplate

**P13.** Proposed: the KubeadmControlPlaneTemplates have no list and no
sidebar entry. Their view is their details, which open in the drawer of this
page by the address of P7, with the kind `KubeadmControlPlaneTemplate`,
titled "KubeadmControlPlaneTemplate: <name>". The reasons: a template has no
status (fact 1), so the first task, to notice among many, has nothing to
notice, and its columns in the project are the name of a class and an age; it
is used only by the ClusterClass that names it (fact 1), whose view is
SPEC-0012; and a list of the kind over every namespace of the filter would
ask for the kubeadm configuration of every template to draw those two
columns, the cost that SPEC-0009, P12 refused for the KubeadmConfigTemplates.
The exit of M2 asks a view of every kind, not a page (ROADMAP.md, M2). Their
content, each section left out when it has nothing to show:

1. **The metadata of the host**, with the annotations in a row of their own,
   as those of a KubeadmControlPlane are shown and for the same reason, which
   adds this kind to the kinds of DESIGN.md, "What the details never show"
   ("Changes to the approved specs"). The ClusterClass among its owners is
   a button, the name of the class, which opens the details of that class on
   the page of the ClusterClasses, with the word `cluster-class` of
   `data-capi-opens` and the namespace of the template, since an owner is in
   the namespace of what it owns: it is SPEC-0012, P9, the rule of where a
   reference to a class goes from a page of a kind, a button with no read of
   its target. The class comes from the template itself and from no read:
   the ClusterClass controller writes an owner reference to the class on
   every template that the class names
   (core/reconcilers/clusterclass/clusterclass_controller.go:457-469), which
   is the column ClusterClass of the kind in the project (fact 1;
   crd-kcpt:2522-2531). The details list no ClusterClass to find one that
   names the template: with no such owner reference, as on a template that
   no class names yet, the metadata show no class, and any other owner is
   text.
2. **Status**: the words that the kind has no status, and, for a template
   with a deletion timestamp, Deleting, the one activity that the model
   gives the kind, shown as the state of an object that is deleting
   (SPEC-0003, P16).
3. **Rollout**: Strategy and Rollout after, as P12 words them, and the
   threshold of the certificates, the first row of the Certificates of P12,
   from `spec.template.spec.rollout`.
4. **Remediation**: the three settings of P12, from
   `spec.template.spec.remediation`.

   A template may set none of these: `rollout` and `remediation` are
   optional in it, and its webhook no longer sets a strategy, which the
   project dropped for the kind and keeps for a KubeadmControlPlane alone
   (ttypes:100-108;
   controlplane/kubeadm/webhooks/admission/kubeadmcontrolplanetemplate.go:85-93;
   controlplane/kubeadm/webhooks/admission/kubeadmcontrolplane.go:77-79).
   Of the fifteen fixture sets with a template that `main` holds as this
   spec is written, fourteen hold one whose `spec.template.spec` is the
   kubeadm configuration alone, and `machine-states` alone sets a row, a
   threshold of 30 days
   (`integration/fixtures/healthy/kubeadmcontrolplanetemplate.yaml:11-14`;
   `integration/fixtures/machine-states/kubeadmcontrolplanetemplate.yaml:32-34`).
   So the two sections always show, and a row whose field the template does
   not set reads "not set", never the words that P12 gives an unset field of
   a control plane, which say what a control plane does, and a template is
   none: Strategy, "not set", with the tooltip that the webhook of a
   KubeadmControlPlane then sets `RollingUpdate` with a max surge of 1 on a
   control plane whose spec leaves it unset, and "max surge not set" after
   a type that is set alone; the threshold of the certificates, "not set",
   in the place of "this control plane rolls nothing"; Max retries, Retry
   period and Min healthy period, "not set", each with the tooltip of what
   a control plane whose spec leaves the field unset does, the words of
   P12, no bound, a retry at once and 1 hour. Rollout after stays hidden
   when unset, as in P12.
5. **Template**: first Control plane labels and Control plane annotations,
   those of `spec.template.metadata`, which a control plane made from the
   template starts with (fact 14), each hidden when the template sets none,
   the annotations by the rule of the row of the annotations of an object
   (DESIGN.md, "What the details never show"): P3 types that `metadata`,
   and what the model types of a spec the view shows; then, of
   `spec.template.spec.machineTemplate`, the three limits of
   the deletion, the taints, the labels and the annotations, in the formats
   of the module of SPEC-0010, P2; Machine names; and Kubeadm configuration,
   "not shown" (P4). It has no Infrastructure row and no readiness gates,
   which the template of a template has no field for (fact 14), and the
   section says that the topology of a Cluster writes the replicas, the
   version and the infrastructure template of the control planes made from it
   (ttypes:84-88, 116-122).

The details read their one template by its name, and no list of the kind
(P15). Two places open them. The first is the row Made from of a
KubeadmControlPlane that a topology made, on this page and in the panel and
never in the tree, where the row is text (P5), which gives the kind and the
name, as "The details of a KubeadmControlPlane", 3 splits them, with the
namespace of the class that its Cluster names,
`spec.topology.classRef.namespace` or that of the Cluster (SPEC-0001, R3.12,
R3.13), and is text, with why, while the view does not know that Cluster.
The second is the reference of a ClusterClass to its control plane template,
in the section Control plane of the details of the class, on the page of the
ClusterClasses and in its panel: a button in the place of the text, by
SPEC-0012, P8, which owns that rule, with the namespace of the class. Both
are the same template by two ways, and both say its kind and its name, as
written. Each button says `control-plane:<group>/<Kind>/<namespace>/<name>`
(P7), and neither reads the template before the click: the page of the
ClusterClasses and the list of this page build no store of the kind (P15;
SPEC-0012, P13). The version that a reference of a class names is not in
the address: the details read the template at `v1beta2`, the one version
that the extension requests of a kind of Cluster API (SPEC-0001, A2, A3),
whatever version the reference names. The tree keeps leaving the templates
that only a class names out of its nodes (SPEC-0005, P8; SPEC-0012, P8).
The template has no panel in the details of the host, which no view of the
extension opens for an object of Cluster API (SPEC-0001, A7).

### The details of a control plane of another provider

**P14.** Proposed: a control plane of another provider is a row of the list
and has details of the extension that show what the contract gives, as
SPEC-0028 settled for the views of M1, and no field of its own spec. In the
drawer of this page and in the details of its node in the tree:

1. **The metadata of the host**, with its annotations in a row of their own,
   as for every object of a provider (DESIGN.md, "What the details never
   show").
2. **Status**, as the model reads an object of a provider in the role of a
   control plane: its health from `Available`, else `Ready`, else the field of
   its contract, its activities from the conditions that the contract names, and
   the note of SPEC-0028, P9 for one that writes none of them (SPEC-0003, P15;
   SPEC-0028, P9).
3. **Place**: the Cluster (P2); Topology, as for a KubeadmControlPlane; Kind,
   its kind and its group as written; for a KamajiControlPlane the row Tenant
   of SPEC-0028, P17, with its states; and In Freelens, the link to the
   details of the host of the object at the version of its contract
   (SPEC-0001, A6), where its own spec shows.
4. **Replicas**: the counters of its contract, `v1beta2` or `v1beta1` (P8),
   in the word of SPEC-0028, P10,
   with who sets the desired (P8); N/A, with "a kind that keeps no replicas",
   for a control plane that has neither `spec.replicas` nor a counter.
5. **Versions**: Wanted and Reported, as SPEC-0028, P11 gives them.
6. **Contract**, three rows: Initialized, Yes, No or Unknown, from the field
   of its contract (SPEC-0004, P27; P8); Endpoint, `spec.controlPlaneEndpoint` of the object, its host and
   its port, hidden when the object has none; and Externally managed, shown
   only when `status.externalManagedControlPlane` is true, with the words
   that its instances are no Nodes of the workload cluster (fact 15).
7. **Machines**, only for a control plane whose object has
   `spec.machineTemplate` (SPEC-0028, P10): how many Machines it controls,
   counted by their health, with the door of P11, and Infrastructure, the
   template that `spec.machineTemplate.spec.infrastructureRef` names, or
   `spec.machineTemplate.infrastructureRef` at the contract `v1beta1` (P8),
   as a link or as text (SPEC-0005, P6; SPEC-0008, P8). It has no table of
   members: the conditions of fact 7 are those that a KubeadmControlPlane
   writes, and the page of the Machines shows the Machines of any owner.
8. **Conditions**, each with its weight, as the model weighs those of an
   object of a provider (SPEC-0003, P15).

Of such an object the view reads the fields of its contract, `v1beta2` or
`v1beta1` (fact 15; P8), the
presence of `spec.machineTemplate` and the reference under it, as the views
of M1 do (SPEC-0028, P10; SPEC-0005, P6), `status.externalManagedControlPlane`,
which SPEC-0008 reads already, and one field more, `spec.controlPlaneEndpoint`
of the contract; and nothing else. It has no Rollout, Remediation,
Certificates or Template section: `spec.rollout.after` is a field of the
contract (contract:630-656), but the control plane that SPEC-0028 read has
no field of a rollout (fact 15), and a row read from a provider that no
fixture holds would be proven by nothing; it joins with the first provider
that has it. The contract names more under `spec.machineTemplate` than the
reference to the infrastructure: the metadata that the Machines take, the
three limits of their deletion, the readiness gates and the taints
(contract:478-599). They wait for that provider too, for the same reason:
the control plane that SPEC-0028 read has no `spec.machineTemplate` at all
(fact 15), so no fixture would prove a row of them, and the rows of the
template of the module of SPEC-0010, P2 are there for them when one does. A
KamajiControlPlane shows this content and its row Tenant, and
nothing of its datastore, its network, its addons or its deployment, which
its details of the host show; and its tenant in another cluster stays what
SPEC-0028, P17 says of it. The roadmap left the own view of a
KamajiControlPlane, and a control plane in another cluster, with this spec
(ROADMAP.md, "Changes of scope", 2026-11-26). The maintainer decided on
2026-12-08 that the contract with the row Tenant is that view: the fields of
a KamajiControlPlane of its own, its datastore, its network, its addons and
its deployment, leave the scope of M2, since the row Tenant opens the
TenantControlPlane in the details that the Kamaji extension gives it
(SPEC-0028, K19), and this extension reads nothing of the
spec of a provider. The roadmap records the decision (ROADMAP.md, "Changes
of scope", 2026-12-08; "Notes and deviations"), and its row keeps its
words, "any other control plane through the contract" (ROADMAP.md, M2).

### The reads

The page reads through the subscription of the list layout of the host, the
kinds of "What the view reads" in the namespaces of the filter (SPEC-0004,
P19): the Clusters as the store of the layout, and, as dependent stores, the
KubeadmControlPlanes when the cluster serves them at `v1beta2`, the control
planes of the other providers that the Clusters read name, each through its
definition (SPEC-0004, P3), the Machines, the MachineHealthChecks, the
templates of the infrastructure machines that the control planes read name,
as SPEC-0009, P12 reads the templates of a provider that its objects name,
and, under the conditions of SPEC-0028, P15 and P16 alone, the
TenantControlPlanes. They are the stores that the page of the Clusters and
the page of the Machines read already (SPEC-0004, P19; SPEC-0008, "The
reads"), so a cluster frame that shows several of these pages loads each kind
once. A Machine in a namespace that the page has not loaded is not given to
the model, which notes it (SPEC-0003, "What it takes and returns"). The page
holds the read of the providers as the page of the Clusters does (SPEC-0006,
P20), for the mark Controller not available of its rows. It reads no
KubeadmControlPlaneTemplate: no row and no cell needs one.

**P15.** Proposed: the details opened outside the namespaces of the filter,
by their address from another view (P7) or, for a KubeadmControlPlane, from
the details of the host (SPEC-0004, P16), read through stores of their own,
as SPEC-0008, P7 settled for a Machine and as a view of one Cluster does
(SPEC-0004, P31). Those of a control plane read, in its namespace alone, the
Clusters, among which they find the Cluster that names it (P2), the
KubeadmControlPlanes, or the kind of a control plane of another provider
through the reference of that Cluster and its definition, the Machines, the
MachineHealthChecks, the template of the infrastructure machines that this
control plane names, and the TenantControlPlanes under the conditions of
SPEC-0028, P15 and P16; they hold the read of the providers, and read
nothing else. For an address whose kind is that of another provider they
read the Clusters of its namespace first, and nothing more when none of
them names that kind and name: such an object has no details, since the
view knows its kind as that of a control plane only from a reference (P1),
and the details say so in the words of P7. The same rule as SPEC-0008, P7, for the same reason: the host
hands the panel an object that it follows only while a subscription of the
host covers its namespace; and the page reads its rows through the layout
alone.

The details of a KubeadmControlPlaneTemplate read that one template, by its
name in its namespace, with one `get` through the API that the host registers
for the kind, as the extension reads one definition by its name
(`src/renderer/reads/definitions.ts:49`; SPEC-0004, P3), typed by the model
of P3, each time they open, and nothing else: its class comes from its own
owner references, with no read (P13). They build no store of the kind, and
list and watch none. A store of the
namespace, the shape of the other reads of this rule, would ask for every
template of that namespace, each with its kubeadm configuration in clear, to
show one: the cost that P13 refuses for a list, and SPEC-0009, P12 for the
KubeadmConfigTemplates. The price is that one `get` is not followed: the
details say that they show the template as it was read, with the time of
the read, and read it again when they open again. A `get` that answers that
the template is not found is a state of its own, with its words (P7), and
no failure of the view. The answer still holds
the kubeadm configuration of that one template, which the model does not
type and no view shows (P4). The maintainer decided this read on
2026-12-08, in this shape and no wider: one template by its name, with one
`get`, only while its details are open, with no list and no watch of the
kind and no store ("Safety"; "Notes and deviations").

### The states that are not the happy one

- **Loading**: the layout of the host shows its spinner over the list; the
  details show the spinner of the host in the place of a mark until their
  inputs answer, the counts of the Members among them, and in the place of
  the word of the counters of a control plane of another provider while its
  object loads (SPEC-0028, P10; SPEC-0004, "The states that are not the happy
  one").
- **Empty**: "No control planes in the selected namespaces", and with the
  filter by Cluster, "No control plane of <cluster> in <namespace>", when the
  page read that namespace, with the words of SPEC-0009, P5 and P15 for a
  value that names no Cluster and for a namespace that the page did not read;
  a search that matches no row keeps the words of the host, with the reset of
  its filters (SPEC-0008, "Notes and deviations", the words of the Empty
  state).
- **Not installed**, and the other cases of SPEC-0004, P20, told from the
  Clusters ("The page and its sidebar entry"), with the notice of the
  KubeadmControlPlanes served at an older version alone.
- **Restricted**: a refusal of the list of the Clusters is said once, with
  the permission it takes, `get`, `list` and `watch` on `clusters` of
  `cluster.x-k8s.io`, and with what follows of it here: the page cannot find
  the control planes of the other providers, and the KubeadmControlPlanes
  that it lists show their Cluster as the text of P2. A refusal of the
  KubeadmControlPlanes is said the same way, with the permission on
  `kubeadmcontrolplanes` of `controlplane.cluster.x-k8s.io`, and one of a
  kind of a provider with the kind, the permission on its resource, the
  plural from its definition, or, when the definition itself is refused,
  `get` on that definition (SPEC-0004, S2; SPEC-0005, P12). With the Machines
  refused, the rows keep what the control plane itself reports, the
  activities that the model reads from the Machines read Unknown with its
  note, never Idle (SPEC-0003, P1), and the Members, the rows Not up to date
  and Pending and the Certificates of the details say "Not read." with the
  message of the answer and the permission (DESIGN.md, "Words"). With the
  read of the providers refused, the mark Controller not available is Not
  known (SPEC-0006, P20). A refusal of the read of a
  KubeadmControlPlaneTemplate is said in its details, with the permission it
  takes, `get` on `kubeadmcontrolplanetemplates` of
  `controlplane.cluster.x-k8s.io`, and they then show nothing else.
- **Failed**: the error of the client of the host, as SPEC-0004 shows it,
  with the reload after a 410 (SPEC-0004, P19, P25).
- **Not followed**: a list that the host reads once over the whole cluster
  and does not follow says so, in the words of SPEC-0004, P34.
- **Partial**: the rows keep what they can show, as under Restricted, and a
  section of the details whose kind could not be read says so in its place,
  while the others show.
- **Stale**: the marks of freshness of the health, as every view shows them
  (SPEC-0004, P12, P26), Workload cluster unreachable among them, under which
  the cells of the Members keep the last value that the control plane wrote
  and, after its grace period, read `Unknown` `ConnectionDown` as written
  (fact 7); and the list that a failed reload emptied, said as SPEC-0004, P25
  says it.
- **A control plane that is not there any more** while its details are open:
  the details say so and keep what they showed, as the details of a Machine
  do (SPEC-0008, "Notes and deviations", a Machine that is not there any
  more).
- **An address that opens no details**, in the four states of P7, each with
  its words: a value of another form, which alone reads nothing; a kind of
  another provider that no Cluster of its namespace names, said once those
  Clusters are read; an object that its namespace, which was read, does not
  hold; and a template that is not found. In Freelens dev the answer of
  the last is a response that is not a success, which Chromium logs as a
  console error (AGENTS.md, "Reading the console"): the session expects
  that one error where it opens such an address, and leaves it out by its
  status, 404, and its address, never every such error. The helper of the
  sessions leaves out a refusal, a 403, with `isExpectedRefusal`, and,
  beside it, a throttled request, a refused load of a module and a watch
  that a change of the network aborted, each with a function of its own, the
  last `isExpectedNetworkChange`, and no response of another status
  (`integration/__tests__/expected-refusals.ts:54-55, 102, 132, 180`, as the
  third pull request of SPEC-0008 leaves the module), so the ninth pull
  request adds one function more beside them, `isExpectedNotFound`, with its
  expectation: the 404 of a GET of one object by its name, never a list and
  never a watch, at one path of the API of the cluster, sent by the frame
  of one cluster while that frame shows one page, which the expectation
  always names. Every other 404 counts, that of another address and that of
  this address on another page among them, and the session checks that the
  one it expects arrived ("Tests").

### The theme

The marks of health, activity, tone and freshness are those of DESIGN.md
("Tones and their tokens"), in a dark and in a light theme; the marks of the
weight of a condition in the table of the Members are those of the Conditions
section, and the time left of the certificates takes the tones of SPEC-0008,
P5; nothing has a color of its own. The view is checked in a dark and in a
light theme and in one that is not the default (kit, `docs/design.md`,
"Theme"), by the pass of SPEC-0007.

### Keyboard and focus

As the page of the Machines: the name a button, the details reachable and
closable from the keyboard, the focus given back to the name that opened
them (SPEC-0004, P13, P15; `src/renderer/details/drawer-focus.ts`); the chip
of the filter a button that Enter and Space remove (SPEC-0008, P2). In the
details, the count of the Members, the name of each member in the table and
in the rows of the Rollout, of the Remediation and of the Certificates, the
row Made from, where it is one (P5), and, in the details of a template, the
ClusterClass among its owners (P13), are buttons, each with a label that
says what it opens;
the table of the Members adds no key of its own, and Tab walks its buttons in
the order of its rows. Under its floor, where the table scrolls sideways
inside its own box (P10), that box is reachable with Tab and scrolls with
the arrow keys, so that no cell is out of reach of the keyboard. The view adds no global key binding (kit,
`docs/design.md`, "Interaction and performance").

### Words

The words that this view adds to DESIGN.md, "Words": "Control Planes", the
title of the page and of its sidebar entry; the columns Kind and Initialized,
and the search words "Initialized: Yes", "Initialized: No" and "Initialized:
Unknown"; "externally managed", with "its instances are no Nodes of the
workload cluster"; "no topology found", beside the words of who sets the
replicas that SPEC-0009, P8 has; "Made from"; the section Members, its rows
"etcd", "Components" and "Machines", the heads "API server", "Controller
manager", "Scheduler", "etcd Pod" and "etcd member" of its table, beside
"Version" and "State", the head of the cell that holds the activities and
the health of a member, "Node: <name>" and "no Node yet" in the tooltip of
the Machine cell, and, in the row etcd, "not managed by this control
plane"; the
words that other Clusters name a control plane too (P2); in the Rollout,
"Strategy", "max surge
<n>", "Rollout after" with "passed", "Up to date" and "Not up to date"; in
the Remediation, "Max retries" with "no bound", "Retry period" with "none",
"Min healthy period" with "1h, the default of the controller", "Last" with
"retry <n>", "no retry" and "none yet", and "Pending"; in the Certificates, "no
threshold: this control plane rolls nothing for the certificates", beside
"rolled <n> days before", which DESIGN.md has; in the Template, "Kubeadm
configuration" with "not shown"; the section Contract with "Endpoint" and
"Externally managed"; "No control planes in the selected namespaces", "No
control plane of <cluster> in <namespace>" and the sentences of an
address that opens no details, one for each of the first three states and
the two of the fourth (P7); "not set", for a row of a template
whose field the template does not set, and "max surge not set", and the
rows "Control plane labels" and "Control plane annotations" (P13); the
words that a template is no node of the tree, in the tooltip of the row
Made from there (P5); and the words that a KubeadmControlPlaneTemplate has
no status, and
that its details show it as it was read, with the time of the read. The
activity Deleting of a template is a word of SPEC-0003. The
reasons and the messages of the conditions show as written, a reason beside
the mark of its weight. Every other word is one of SPEC-0003, SPEC-0004,
SPEC-0008, SPEC-0009, SPEC-0010 or SPEC-0028.

### Safety

The view reads: the kinds of "What the view reads", through the stores of
the host and, for the objects of the providers and for the details outside
the filter, through stores built on the APIs that the host registers for
their kinds (SPEC-0004, P3, P31), the definitions of the kinds of the
providers by their names, and the read of the providers that every view
holds (SPEC-0006, P20). It never reads a Secret, nothing in the workload
cluster, and no `v1beta1`; no KubeadmConfig, which no page but the tree
lists, as the maintainer decided on 2026-12-08 (SPEC-0008, "Notes and
deviations"), and no KubeadmConfigTemplate, by SPEC-0009, P12, which follows
that decision: the table of the Members
names no bootstrap object. It writes nothing: no action, no annotation, no
patch, and it registers no menu item (SPEC-0001, A7); nothing of it opens
the details of the host of a KubeadmControlPlane or of its template, which
hold their edit, their delete and their whole content.

The kubeadm configuration is the one part of what the view lists that it
never touches. The list of the KubeadmControlPlanes that the API server
returns holds `spec.kubeadmConfigSpec`, as it has since the page of the
Clusters read the kind in M1 (SPEC-0004, "What the view reads"); the stores
of the host hold the objects whole, and no module of the extension reads,
declares or shows a field of it (P4). This spec adds one read of the same
kind of content, which the maintainer decided on 2026-12-08 ("Notes and
deviations"). What the decision allows: one KubeadmControlPlaneTemplate read
by its name, with one `get`, only while its details are open, each time
they open, whose answer holds the kubeadm configuration of that template
alone (P13, P15), and which `docs/permissions.md` declares with the permission
it takes, `get` on the kind. What it does not allow: a list of the kind, a
watch of it and a store of it, in any view, the page of the ClusterClasses
among them, whose reference to a template is a button that reads nothing
(SPEC-0012, P8, P13); a model that types a field of the kubeadm
configuration; and a view that shows one (P4). Three checks prove it, each
seen failing. The check of Safety of the repository gains a rule, proposed
here under the delegation for M2, in the form of the one that holds the
KubeadmConfigs to the tree (`src/renderer/read-only.test.ts:179-195, 390`):
no module of the pages, of the details and of the reads names the store of
the KubeadmControlPlaneTemplates, or the plural of the kind for a list; the
kind is named for a read in one module alone, the read of one template,
`src/renderer/reads/control-plane-template-read.ts`, where the check allows
the `get` of the API of the kind and fails on a list, a watch, a load and a
subscription; and its cases give it a line that builds a store of the kind,
one that lists it and one that watches it, each seen failing. The unit
cases of the reads give the details a template and expect one `get` of its
name, no list, no watch and no store ("Tests"). And the session asserts it
on the requests of the frame, with its planted run, below. The annotation
that `kubectl apply` writes, which copies the spec, is never shown, for both
kinds (SPEC-0005, P20).

The tests prove it as those of SPEC-0008 do. The session on the definitions
records every request of the frame while it walks the view, and asserts that
none is a write, none names a Secret or `v1beta1`, none lists the
KubeadmConfigs or their templates (SPEC-0004, "Tests", "Safety"), and every
request for `kubeadmcontrolplanetemplates` is a GET of one object by its
name, never a list or a watch of the kind, and none at all while the frame
shows the page of the ClusterClasses (SPEC-0012, "Safety"), which is the
read that the maintainer decided (P15); each assertion with the planted run
that shows it failing, six in all: `TEST_PLANT_WRITE` and
`TEST_PLANT_SECRET_READ` as the session of the Clusters has them;
`TEST_PLANT_KUBEADM_CONFIG_READ` and `TEST_PLANT_V1BETA1_READ`, as the
session of the Machines names them (TESTING.md, "The session of the
Machines", as the third pull request of SPEC-0008 leaves it), the first a
list of the KubeadmConfigs of a namespace from the frame and the second a
list of its KubeadmControlPlanes at `v1beta1`; and two of its own,
`TEST_PLANT_CONTROL_PLANE_TEMPLATE_LIST`, which lists the
KubeadmControlPlaneTemplates of a namespace, and
`TEST_PLANT_CONTROL_PLANE_TEMPLATE_ON_CLASSES`, which sends from the frame,
while it shows the page of the ClusterClasses, a GET by its name of the
KubeadmControlPlaneTemplate of `healthy`, a request that the assertion on
the shape of a read allows, so that the assertion on the page of the
ClusterClasses alone sees it. The restricted identity of SPEC-0004, P23
holds no permission on Secrets, so a read of one would fail the session. The
check of Safety of the repository, `src/renderer/read-only.test.ts`, which
fails on a module that reads or declares `kubeadmConfigSpec`, `files`,
`users`, `initConfiguration` or `joinConfiguration`, keeps that rule as it
is, beside the one that it gains for the read of a template, above, and
covers the modules that this spec adds; the lines that its cases must find, a
read of `kubeadmConfigSpec` among them (`src/renderer/read-only.test.ts:565`),
gain the declaration of that name in an interface, the mistake that a model of
this spec could make, so that the rule is seen failing on it. That rule and
the types of the models match names, and a section that rendered a spec
whole, by walking its keys or as JSON, would show the kubeadm configuration
of a KubeadmControlPlane, or of the template that the `get` returns whole,
without naming it. So a unit case of the details renders a
KubeadmControlPlane and a KubeadmControlPlaneTemplate whose
`kubeadmConfigSpec` holds marked texts, the content of a file, the hash of a
password and a command, and asserts that none of them is in what the details
render, their tooltips included, in the search fields of the row, or in what
the functions of the view return ("Tests"), as SPEC-0012, "Safety" does for
what a class holds.

## Tests

### Unit

- `src/common/views/control-plane-details.test.ts`: the sections of a
  KubeadmControlPlane from the fixtures of every state whose set holds one,
  with no list of them here, so that a new set is read too, the sets of P16
  among them, which the second pull request brings before every module that
  reads them, the first included ("Pull requests"), and from made-up statuses
  where no set holds the case, each
  citing the line of the controller that it imitates; each pull request
  brings the cases of the sections that it brings: Place, with the Cluster
  by P2, one that no Cluster names, with and without the label, and one
  that two Clusters name; the Topology and Made from, with a template of
  another kind, a value with no dot and, on `without-topology`, the one set
  whose control plane carries no topology label and no annotation of a
  template, "Not managed by a topology" and no row Made from; who sets the
  replicas in its five answers (P8), nothing on `without-topology`; the rows
  etcd and Components in each status and reason, and the row etcd of a
  control plane whose Machines carry no gate of etcd, with no condition and
  with one held, of one with no Machine, and of one whose own template names
  a gate of etcd; the table of the Members, each cell from each weight that
  the model gives, the Version cell with one version, with two and with each
  mark of `UpToDate`, the State cell with no activity, with one and with
  two before its health, and of a deleting member, to which the model gives
  no health, a condition not written, a deleting member, the Node of a
  member in the tooltip of its Machine cell, "Node: <name>", and "no Node
  yet" for a member with no Node, the order of the rows by the creation
  that the files keep, and the columns of etcd left out;
  the Rollout, with the surge 0 and 1, `rollout.after` unset, ahead and
  passed, the counter not written, and the rows Not up to date from each of
  the five lines of fact 8; the Remediation, each setting set and unset, the
  last remediation absent and present, with a count of 0, of 1 and not
  written, its name text and a button, and the rows Pending with each reason
  and each state of SPEC-0003, P21, the `WaitingForRemediation` of the
  health check with its message among them; the Certificates, with and without a
  threshold, a member inside it, one expired, one with no date, their order,
  and the same tone as the details of that Machine give; the Template, with
  each limit set and unset, gates, taints, labels, the infrastructure template
  read, not read and not found, the message of a `False` `ScalingUp` under
  it and none when that message is empty, and the row of the kubeadm
  configuration; the
  sections of a control plane of another provider from the Kamaji sets and
  from made-up objects, with and without `spec.machineTemplate`, replicas, an
  endpoint and `externalManagedControlPlane`, and, on a made-up object at
  the contract `v1beta1`, which no fixture holds (fact 15), Initialized from
  `status.initialized` in its three words, the counters with the up to date
  from `status.updatedReplicas` and the available as the desired less the
  unavailable, N/A while either is not written, its Versions, and the
  Infrastructure row from `spec.machineTemplate.infrastructureRef` (P8);
  and the sections of a template
  from the KubeadmControlPlaneTemplates of the fixtures, every row "not
  set" on a template that sets nothing, as that of `healthy`, the threshold
  of `machine-states`, and, from made-up templates, a strategy set whole, a
  type with no surge, each setting of the remediation set, the labels and
  the annotations of `spec.template.metadata` set and unset, and a template
  with a deletion timestamp, whose Status says Deleting (P13).
- `src/common/views/control-plane-cells.test.ts`: each column of the list
  from the same sets, the N/A of each column with its tooltip, the Cluster
  column in the four cases of P2, the Kind with its tooltip, the Replicas
  with the word of each case of SPEC-0028, P10, the Version in the cases of
  P8, Initialized in its three values, and Replicas and Initialized of a
  made-up control plane at the contract `v1beta1`, read by the fields of
  that contract, never No where `status.initialized` is true (P8), the
  Condition of a deleting control
  plane, the issues in the tooltip of the Condition, none for a healthy
  control plane, the Status cell of the Cluster of
  `control-plane-remediating` (P16), whose `Available` is `True` with a
  message, the first line of that
  message and both lines in its tooltip, beside that of a control plane
  whose `Available` is `True` with an empty message, its reason, the sort
  orders, and the search words of P9, the types of the issues among them.
- `src/renderer/api/kubeadm-control-plane/kubeadm-control-plane-v1beta2.test.ts`
  and its neighbour for the template: each model against the schema of the
  release, every field of the fixtures read back as typed but the kubeadm
  configuration, which neither types ("Safety").
- `src/common/views/replica-sections.test.ts`: the module of SPEC-0010, P2
  given a KubeadmControlPlane of the fixtures, its counters in Machines, its
  versions, and the rows of its template, with no Failure domain and no Min
  ready.
- `src/renderer/pages/control-planes-page.test.tsx`: the page renders the rows
  of both kinds in the layout of the host, in the default order of P9, with
  the Clusters as its store and the control planes as rows (P1); opens the
  details by the address of P7, of a KubeadmControlPlane, of a control plane
  of another provider and of a template; says each of the four states of an
  address that opens no details, with its words (P7): a value of another
  form, with no read, a kind of another provider that no Cluster of its
  namespace names, in a namespace of the filter and in one outside it,
  where the Clusters are read first, an object that its namespace does not
  hold, and a template whose `get` answers not found, with both its
  sentences, whatever opened the address; and, until the eighth pull request
  adds the kind, an address whose kind is KubeadmControlPlaneTemplate in the
  second state, as any kind that no Cluster names; filters by `cluster` and
  removes the
  chip with the mouse and with the keyboard; says the four cases of SPEC-0004,
  P20 from the Clusters, the notice of the older version, the empty states,
  the state Not followed, a list that the host reads once over the whole
  cluster, in the words of SPEC-0004, P34, each refusal with its permission, the error of a load that failed and the
  reload after a 410 (SPEC-0004, P19, P25); holds the read of the providers;
  gives the focus back (SPEC-0004, P13, P15); and names, among its stores and
  those of P15, no store of KubeadmConfigs, of their templates or of
  KubeadmControlPlaneTemplates.
- `src/renderer/details/control-plane-details.test.tsx`: the sections from the
  fixtures, each left out when empty, each inside its error boundary; the
  shared sections of P5 equal between the page, the panel and the tree for
  the same control plane, and the targets of the links different as P5 and
  P11 say, the count of the Members a button on the page and words in the
  tree, the row Made from a button on the page and in the panel and text
  with its tooltip in the tree, and the words of who sets the replicas a
  link to the details of the Cluster on the page and to its node in the
  tree (P8); the class among the owners of a template a button with the
  identity of the class, from its owner reference, and no class shown for a
  template with no such owner (P13); a control plane that is deleted while
  its details are open, whose details say that it is not there any more and
  keep what they showed; the details of a template, which say that they show
  it as it was read, with the time of the read, and no status; the marked
  texts of "Safety", the content of a file, the hash of a password and a
  command in the `kubeadmConfigSpec` of a KubeadmControlPlane and of a
  KubeadmControlPlaneTemplate, none of them in what the details render, in
  their tooltips, in the search fields of the row or in what the functions
  of the view return; and, of the table of the Members, what
  a unit case can prove with no layout, which jsdom does not have: the
  classes of its box and of its cells, that its box alone is the one that
  may scroll sideways and that Tab reaches, and the order of what gives way
  as data, the four steps of P10 in their order, from the function that
  gives the table its steps. The widths, the floor and that nothing scrolls
  sideways above it are the session's to prove, which reads the boxes ("In
  Freelens, on the definitions and the fixtures").
- `src/renderer/index.test.tsx`: the page `control-planes` registered with
  its parameter `details` and given the extension from its registration, its
  sidebar entry "Control Planes" at the order 70 (P6), the model of
  KubeadmControlPlane in `customResources`, the panel of a
  KubeadmControlPlane in the details of the host at priority 250, and no
  entry and no model of the KubeadmControlPlaneTemplates (P13); and the keys
  of `PENDING_VIEWS` that it expects, the page, its entry and its panel
  listed there from the pull request that registers each until the ninth
  brings their entries, as SPEC-0009 has that test check them (SPEC-0009,
  "Tests").
- `src/renderer/pages/machines-page-v1beta2.test.tsx`: the parameter `owner`
  with the kind of a KubeadmControlPlane and of a control plane of another
  provider, its rows, its chip and its states (P11), and the owner of a
  control plane Machine opening the details of P7.
- `src/renderer/reads/page-stores.test.ts` and
  `src/renderer/reads/cluster-namespace-read.test.tsx`: the kinds of the page
  and of the reads of P15, the template of the infrastructure machines among
  them, and one KubeadmControlPlaneTemplate read with one `get` of its name,
  with no list and no watch of its kind, and read again when its details
  open again.
- `test/pre-review-checks.test.ts`: the word `control-plane` of
  `data-capi-opens`, judged right on what it opens, by its row of the table
  of P7, and wrong on another page, another parameter or other details
  (SPEC-0009, P10).
- `test/expected-refusals.test.ts`: `isExpectedNotFound` of
  `integration/__tests__/expected-refusals.ts`, the function of the one 404
  that the session of this view expects ("The states that are not the happy
  one"). Left out: the 404 of the GET of the template of the address, from
  its frame, on the page `control-planes`. Counted, each in a case of its
  own, so that the function is seen to be narrow: a 404 at another path, as
  that of another template or of another kind; the 404 of that path on
  another page, or from another frame; a request that was not a GET alone,
  or that the renderer was not seen to send; a watch, and a list of the
  kind; an address outside the API of the cluster; and any other status at
  that path, a 403 among them, which stays a refusal that its own
  expectation alone leaves out. And the expected 404 that never arrived,
  given by its path, as the refusals that a step waited for are given.
- `src/renderer/read-only.test.ts`, the check of Safety: its rule on the
  names of the kubeadm configuration unchanged, over the new modules, with
  the one line more that its cases must find; and the rule that it gains,
  that no module names a store, a list or a watch of the
  KubeadmControlPlaneTemplates and that one module alone reads the kind,
  with one `get`, seen failing on a line that builds a store of the kind, on
  one that lists it and on one that watches it ("Safety").

### In Freelens, on the definitions and the fixtures

A session of its own, `control-planes.tests.ts`, walks the page on the
cluster of the definitions (TESTING.md, "The fixtures"), with the namespaces
of every state selected: the rows of every fixture set that holds a control
plane, the Kamaji sets among them, with their Cluster, Kind, Replicas,
Version, Initialized, Activity, Condition and Status as the model and the
cells say, in the default order, the Status cell of the Cluster of
`control-plane-remediating` among them (P16), the first line of the message
of its `Available`, with both lines in its tooltip; the control plane of `without-topology`,
the one set with no topology, with "Not managed by a topology", no row Made
from and nothing after its desired replicas; the details of the control
plane of `healthy`, of `provisioning`, of `upgrading`, of `machine-states`,
with its
threshold and its two members inside it, of `deleting`, of the Cluster of
each set of P16, and of `kamaji-healthy`, with its row Tenant as SPEC-0028,
P17 gives it with no Kamaji extension; the table of the Members read cell by
cell, every cell one line, with the boxes of its parts apart, its rows in
the order of the creation that the cluster gave each Machine, then their
names (P16); the widths of that table, which no unit case can prove (P10),
read from the boxes of the table, of its cells and of their parts, with the
drawer at the 725 px at which it opens, at the floor that the fourth pull
request records and at 300 px: no scroll sideways down to the floor, each
step of P10 taken in its order, and under the floor the table at the widths
of the floor, scrolling inside its own box alone, with every mark and every
activity whole; the State cell of each member as the model gives
its activities and its health, an activity before the health on every
member that has one, which the session finds in the sets from the model
and not from a list written here; the row etcd of the Cluster of
`control-plane-external-etcd` (P16), "not managed by this control plane"
with the condition that the object
holds, and its table with no column of etcd; the door to
the page of the Machines under the chip of the control plane, and back; a
member opened from the table; the row Made from of the control plane of
`healthy`, which opens the details of its template, where every row of the
Rollout and of the Remediation reads "not set", and that of
`machine-states`, the one template that sets a row, its threshold of 30
days; from those details, the ClusterClass among the owners of the template,
a button that opens the details of that class on the page of the
ClusterClasses, and, from the section Control plane of those details, the
reference to the template, a button that opens the details of the template
again, with no request for `kubeadmcontrolplanetemplates` while the frame
shows the page of the ClusterClasses (P13; SPEC-0012, P8, P9); the address
of a template that is not there, with its words and the
one error of its 404, which the session expects, leaves out by its status
and its address with `isExpectedNotFound`, and checks that it arrived ("The
states that are not the happy one"); the panel
in the details of the host; the
same control plane from the tree, with the shared sections equal and the
row Made from as text (P5); the
details of a control plane of a namespace that the filter does not select,
opened by their address, through the stores of P15; a status that it writes
on a member through the status subresource and undoes, which the table
follows with no load of the frame; and the requests of the frame, with the
assertions of "Safety" and their six planted runs. The cases of the
restricted identity are not in this file: they are cases of
`clusters-restricted.tests.ts`, the session that makes that identity, its
token and the kubeconfig of its folder and removes them at its end (TESTING.md,
"What each session checks"; SPEC-0004, P23), each in a frame loaded again as its
cases are: the Clusters refused, the KubeadmControlPlanes refused, the Machines
refused, the definition of a control plane of another provider refused and then
given, the read of a KubeadmControlPlaneTemplate refused, each said as "The
states that are not the happy one" says it. `control-planes.tests.ts` fails at
its start, saying so, when the fixtures were applied longer ago than the window
of its marks (SPEC-0028, "Notes and deviations"). It is no part of the step of
the tests of the integration workflow, whose limit is that window and cannot
grow: it runs as the session of the Machines does, in a step of its own, after
an apply of the fixtures of its own (TESTING.md, "The session of the Machines",
"Continuous integration", as the third pull request of SPEC-0008 leaves
them; "Pull requests").

**P16.** Proposed: three fixture sets of their own, written by hand as
`machine-states` is, for the states of a control plane that no set holds and
no capture can hold, since the scripts reach no workload cluster, where an
etcd member or a static Pod fails (SPEC-0008, "Notes and deviations",
written by hand). Each holds one Cluster, in a namespace of its own,
`freelens-capi-` and the name of the set, as every set does: the
expectations and the sessions rest on one Cluster for each state, the tree
by the one name that it keeps for a state and the session of the Clusters
by the one Cluster that it finds in the folder of a state
(`integration/__tests__/tree-expectations.ts:32-33`;
`integration/__tests__/clusters.tests.ts:84-91`), the lines on which
SPEC-0012, P15 rests its six sets. Each Cluster has a managed topology and a
class of its own, with its templates, in its namespace, as that of
`machine-states` has, so that the rows Topology and Made from read on it. No
namespace and no name of an object is shared with another set: the names of
these start with `control-plane-`, and those of SPEC-0012, P15 with
`topology-`. The three:

- `control-plane-remediating`: a Cluster whose KubeadmControlPlane is
  initialized, asks for three Machines and has three, with
  `spec.rollout.after` ten minutes before the time of the
  set, `spec.remediation.retryPeriodSeconds` 600 and a surge of 0: two
  members whose `creationTimestamp` in the files is before that instant,
  each `UpToDate` `False` with the line of the rollout after, and healthy;
  and a third, created after it in the files, the replacement of a
  remediated Machine, which carries the annotation
  `controlplane.cluster.x-k8s.io/remediation-for` with the name of the
  Machine that it replaced, which is no member of the set, a time inside
  the 600 seconds of the retry period before the time of the set, on which
  `RemediationDeferred` depends, and the retry count 0
  (kcp/remediation.go:495-499, 543-554); its `EtcdMemberHealthy` is `False`
  `NotHealthy` and its `APIServerPodHealthy` is `False` `Failed`, a
  MachineHealthCheck of the set marked it, and its `OwnerRemediated` is
  `False` `RemediationDeferred`, with the message of the retry period (fact
  11). Its control plane then reports `EtcdClusterHealthy` and
  `ControlPlaneComponentsHealthy` `False`, and `Available` `True` with the
  message that the controller writes while it is `True` and a part is down,
  its two lines in their order: two of three etcd members healthy against a
  quorum of two, then two of three Machines with healthy components
  (kcp/status.go:726-767), since the two conditions of the third member
  turned `False` more than 10 seconds before the time of the set, an offset
  that the files keep (kcp/status.go:838-865; fact 6). The Status cell of
  its row is then the first of those lines, which a set with an empty
  message would never show (P9). It reports `RollingOut`
  and `Remediating` `True`, and in `status.lastRemediation` what that
  annotation holds, the name of the Machine that the third member replaced,
  that time and the count 0 (kcp/status.go:809-836), so that the row Last
  reads a name as text and "no retry";
- `control-plane-single`: a Cluster whose KubeadmControlPlane has
  `status.initialization.controlPlaneInitialized` true and one Machine. That
  Machine carries the six conditions of fact 7 `True`, as the control plane
  Machine of `healthy` does; a MachineHealthCheck of the set marked it, for
  a condition of its Node that is none of the components; and its
  `OwnerRemediated` is `False` `CannotBeRemediated`, with the message that
  the control plane has one replica or fewer: an initialized control plane
  of one Machine is not remediated, and one that is not initialized is
  (fact 11; kcp/remediation.go:226-243). Its control plane reports
  `EtcdClusterHealthy`, `ControlPlaneComponentsHealthy` and `Available`
  `True`, as the sums of fact 6 give them from that member, `Remediating`
  `True` (kcp/status.go:494-531), and no `status.lastRemediation`. The
  member is not given a component that is down: the only API server of a
  control plane, once down, is not inspected, its conditions read `Unknown`
  after the grace period (fact 7), and the reconcile then ends before the
  checks of the remediation, so that no controller writes
  `CannotBeRemediated` beside them
  (kcp/kubeadmcontrolplane_controller.go:486-488, 515, 1055-1068);
- `control-plane-external-etcd`: a Cluster whose KubeadmControlPlane is
  initialized, has one Machine and names an external etcd in its kubeadm
  configuration, the endpoints and the
  paths of three files on the Node, no content of a file and no secret
  (api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:575-606), which no view
  reads (P4). Its Machine carries the four readiness gates that a control
  plane sets when it does not manage etcd, and the four conditions behind
  them `True`, with no `EtcdPodHealthy` and no `EtcdMemberHealthy`, which
  the control plane writes only when it manages etcd
  (controlplane/kubeadm/pkg/desiredstate/desired_state.go:63-69, 180-186;
  controlplane/kubeadm/pkg/workload_cluster_conditions.go:468-480, 669-671;
  kcp/kubeadmcontrolplane_controller.go:1197-1205). Its control plane
  reports `ControlPlaneComponentsHealthy` `True`, `Available` `True` with
  an empty message, since the checks of etcd are skipped for it
  (types:84; kcp/status.go:726-729), and `EtcdClusterHealthy` `Unknown`
  `InspectionFailed`, with the message of the wait for the initialization:
  the last that the controller wrote, before the initialization, and that
  nothing of it sets back (kcp/kubeadmcontrolplane_controller.go:1020-1034;
  fact 6, an inference there, which the README of the set says as one). The
  model reads that `Unknown` as changing nothing (SPEC-0003, "The rule of
  each kind"). It is the one case in which this view concludes something
  from what is absent, "not managed by this control plane" from gates that
  the Machines do not carry (P10), on the section that the row of the
  roadmap names, the health of etcd: without it no session, no theme of the
  pass and no step of the review would show that row in the app, and the
  demo cluster has no external etcd to show it on.

On the cluster of the definitions the creation of every object is the moment
of the apply (TESTING.md, "The fixtures"), so there the three Machines of
`control-plane-remediating` are all created after `spec.rollout.after`, which
the apply
leaves ten minutes before it: a controller would call none of them not up to
date for it (util/collections/machine_filters.go:217-229), and the Age of the
two rows contradicts the tooltip of the row Rollout after. The README of the
set says so under "The times", as that of `machine-states` says what its
times do not hold together. The files keep the `creationTimestamp` of each
object, so the unit cases prove the order of the Members by their creation
on the files, and the session asserts the order from the creation that the
cluster gave each Machine, then their names, never an order written by hand.

The sets follow the rules of the fixtures of SPEC-0002 and of the sets
written by hand: each status from the lines of the controllers at `v1.14.4`
that write it, which the README of each set names for each condition and
each counter, every time an offset from the time of the set. Each adds one
Cluster, with its control plane, its Machines and its class, to what every
session that reads every state expects, three in all, as each of the six
sets of SPEC-0012, P15 adds one. The pull request that brings the sets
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
fixtures", with the table of the states of SPEC-0002. A set changes the
shape of none of them, since it holds one Cluster. The unit cases of the
list and of the details of this view read the sets, so they come in a pull
request of their own, the second of this spec, which holds nothing of a
view and is merged before every module whose cases read them, the first
pull request included, and before the sessions that read them ("Pull
requests"), as the set of SPEC-0008, P9 came apart from its sessions
(SPEC-0008, "Notes and deviations"). Without
them, the rows etcd and Components in a state that is not `True`, the message
of an `Available` that is `True` with a part down, a member
that is not healthy, the rows Pending,
the last remediation, the rollout after and the row etcd of a control plane
that does not manage etcd are shown by no fixture and proven
by no session. A control plane of another provider that has Machines stays
on made-up objects of the unit cases: it needs a definition of a provider
that the test environment does not install. The unit cases keep, on made-up
objects, the forms of an external etcd that the sets do not hold: an
object with no `EtcdClusterHealthy`, one with `ConnectionDown`, and a
template of the Machines that names a gate of etcd itself (P10).

### With the real project

On the demo cluster of SPEC-0002, with Freelens dev at `v2.1.0` (SPEC-0004,
P33), in a session of the real tier that writes nothing: the rows of the
control planes of the two workload clusters against `kubectl get
kubeadmcontrolplanes`, read by the scripts with a jsonpath of the fields
compared alone, never the whole object, which holds the kubeadm configuration:
the counters, the version wanted, `status.versions`, the initialization and
the status and the reason of `Available`; the row of the control plane that
`clusterctl describe cluster` prints of each Cluster against the health and
the counters of the details, as the session of the tree compares them
(SPEC-0005, "Tests"); the table of the Members against the conditions of the
control plane Machines that `kubectl get machines` gives, type by type, status
and reason; and the expiry of the certificates of each member against the
`status.certificatesExpiryDate` of its Machine. Each side is read again until
they agree, five minutes at most, as the sessions of the real tier do.

### Manual verification

At the review of M2, in the app, on the demo cluster: the three tasks of the
design, each from the sidebar, the details and the page of the Machines under
the chip of a control plane; a rollout of the control plane of one workload
cluster, started with `clusterctl alpha rollout restart`, watched in the
Rollout and in the Members from the first step to the last, with what the
view says while the control plane has exactly the Machines asked (fact 10);
and the details of a KamajiControlPlane beside the details of the host of the
same object. A rollout of a control plane takes minutes and is no step of a
session: its time would not fit the step of the real tier (TESTING.md,
"Continuous integration"). Later, the recorded result: date, role, outcome.

### The pass of SPEC-0007

The catalog of the walk (SPEC-0007, P5) gains, on the cluster of the
definitions: the sidebar entry "Control Planes"; the page with the namespaces
of every state, and with the filter by Cluster; the details of the control
planes of `healthy`, `upgrading`, `deleting`, `machine-states`,
`kamaji-healthy` and of the Clusters of the three sets of P16; the details of
the KubeadmControlPlaneTemplate of `machine-states`, the one template of the
fixtures that sets a row, and of that of `healthy`, which sets none (P13);
the panel in the details of the host of one
KubeadmControlPlane; the node of a control plane in the tree with its shared
sections; and the page of the Machines under the chip of a control plane. On
the demo cluster: the page in `default` and the details of the control plane
of `freelens-capi-md`. Each in a dark and in a light theme, with the rules of
the walk that a list and the details of a kind take (SPEC-0007, P5 to P11).
Until the last pull request brings them, the page, its sidebar entry and the
panel are listed as pending in the catalog, in `PENDING_VIEWS`, which the
third pull request of SPEC-0008 leaves empty
(`e2e/scripts/pre-review-catalog.mts:1416`), as SPEC-0008 listed those of
the Machines. The buttons that this view adds say four words of the grammar
of SPEC-0009, P10: `control-plane`, which this spec adds and the pull
request that brings the first such button, the fourth, teaches the walk,
with its unit cases; `owner`, which the second pull request of SPEC-0010
teaches it; `machine`, which it knows (SPEC-0008, "Notes and deviations");
and `cluster-class`, of the class among the owners of a template, which the
third pull request of SPEC-0012 teaches it before the eighth of this spec
brings that button (SPEC-0012, "Keyboard and focus"). The walk
follows every reference of the details, on `healthy`, on `deleting` and on the
demo, and fails on a word that it does not know, so no button comes before its
word.

## Pull requests

Nine, each a small and testable slice with the documents that it changes
(AGENTS.md, "Development process"), as SPEC-0009 comes in seven. The numbers
name the slices, and one of them is merged out of its number: the second,
the fixture sets, is merged before the first. The cells test of the first
reads every set that holds a control plane, with no list of them, and the
second brings its sets with their expectations for the views that are on
`main` and none for this list, so that, merged in the other order, the
second would meet cases of the first that it did not write and turn `main`
red; merged first, its sets are there when the first writes the rows of
this list for them.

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

1. The model of the KubeadmControlPlane with its types (P3), in the place of
   the model of the context, the page with its parameter `details` (P7), its
   sidebar entry (P6), the list of the control planes of every provider with
   its columns, sorts and search (P1, P2, P8, P9), the reads of the page, the
   Clusters, the control planes, the Machines, the health checks and the read
   of the providers, the states that are not the happy one, with the row of
   the README, "Supported APIs", its "Permissions" for what this pull request
   reads, AGENTS.md, ARCHITECTURE.md and DESIGN.md, "Navigation", the words
   of the list and the departure of P1, and the page and its sidebar entry
   among the pending registrations of `PENDING_VIEWS`, with the cases of
   `src/renderer/index.test.tsx` for them ("Tests"). The name of a row
   opens the drawer that the first pull request of the Machines opened
   (SPEC-0008, "Notes and deviations", what the name of a row opens): the
   `Drawer` of the host titled with the kind and the name, the metadata of
   the host, the owners as text and the Status section from the row of the
   page alone, so that the parameter, the button of the name and the focus
   given back come with the page; the details of a control plane outside the
   namespaces of the filter say that its namespace is not selected, until the
   sixth brings their stores, and an address whose kind is
   KubeadmControlPlaneTemplate is in the second state of P7 until the eighth
   adds the kind. It follows the second, whose sets its cells test reads and
   for which it brings the rows of this list, with those of every other set
   that is on `main` when it is merged, the six of SPEC-0012, P15 among
   them, and `rollout-states` and `machine-pool-states` when they are there
   (the order above); everything else that it builds on is on `main`.
2. The three fixture sets of P16, alone, as the set of `machine-states`
   came (SPEC-0008, "Notes and deviations", the fixture set of P9): the
   folder of each with its README, their registration in the scripts,
   `HAND_WRITTEN_STATES` among them, the expectations of each where its
   Cluster appears, in the tree, in the overview and in the rows of the
   Clusters and of the Machines, the rows of the table of SPEC-0003 with
   their unit cases, and TESTING.md, "The fixtures": the modules that P16
   lists. It needs nothing of this view and waits for nothing: it is the
   first of the nine to be merged, before or after the first of SPEC-0012,
   which brings the six sets of that spec. The first and the third to the
   fifth read the sets in their unit cases, so it lands before them. It
   reads the time of the step of the tests in its run, as the order above
   says.
3. The shared sections of a KubeadmControlPlane (P5), in the drawer of the
   page and in the details of its node in the tree: Status, Place, with Made
   from as text, Replicas, Versions and Template through the module of
   SPEC-0010, P2, to which it gives the kind KubeadmControlPlane, the row of
   the kubeadm configuration (P4), Conditions, and the templates of the
   infrastructure machines among the dependent stores, with DESIGN.md,
   "Words", for these sections. The details of the node of a
   KubeadmControlPlane in the tree change with it, the shared sections in
   the place of the facts of the node, so it moves, in the same pull
   request, what the sessions of the tree read of those details, in
   `cluster-tree.tests.ts`, in `cluster-tree-real.tests.ts`, which reads the
   summary of the details of each node, and in the walk of the pass, which
   opens the details of a node of each kind (TESTING.md, "What each session
   checks"). It follows the first, and the second pull request of SPEC-0010.
4. The Members (P10), with the parameter `owner` of the page of the Machines
   for the kinds of the control planes, where a reference to a control plane
   goes (P11), the word `control-plane` and the walk that judges it, and
   DESIGN.md, "Words" and "An address for the details". It follows the second
   and the third, and the second pull request of SPEC-0010.
5. The Rollout, the Remediation and the Certificates (P12), with their
   words. It follows the second and the third.
6. The stores of the details outside the filter (P15), and the panel in the
   details of the host, which needs them, among the pending registrations,
   with its case of `src/renderer/index.test.tsx` ("Tests"). It follows the
   third.
7. The details of a control plane of another provider (P14), in the drawer
   of the page and in the tree, with the read of the TenantControlPlanes
   for their row Tenant, among the dependent stores of the page and the
   stores of P15, under the conditions of SPEC-0028, P15 and P16 alone, and
   the parameter `cluster` with its chip. The details of the node of a
   KamajiControlPlane in the tree change with it, so it moves, in the same
   pull request, what two sessions read there: the row Tenant as the text
   of an extension that is not enabled, in `cluster-tree.tests.ts`, and the
   same row as a link, in `clusters-kamaji.tests.ts` (TESTING.md, "What each
   session checks"), both now in the section Place of P14. It follows the sixth.
8. The model of the KubeadmControlPlaneTemplate (P3), its details in the
   drawer of the page, the read of one template, as the maintainer decided
   it on 2026-12-08, with the rule of the check of Safety that holds it to
   one `get` (P13, P15; "Safety"), the kind KubeadmControlPlaneTemplate
   among those of the parameter `details`, with the fourth state of an
   address (P7), the row Made from as a button, the two buttons between this
   view and that of the ClusterClasses, the reference of a class to its
   KubeadmControlPlaneTemplate in the place of its text, with its unit case
   in `src/common/views/cluster-class-details.test.ts`, and the class among
   the owners of a template (P13; SPEC-0012, P8, P9), the README,
   "Permissions", for that read, and DESIGN.md, "What the details never
   show" and "An address for the details". It follows the fourth, which
   teaches the walk the word `control-plane`, and the third of SPEC-0012,
   which brings the details of a class and teaches the walk the word
   `cluster-class`.
9. The session in Freelens, with the function of the 404 that it expects,
   `isExpectedNotFound` of `integration/__tests__/expected-refusals.ts`, its
   unit cases in `test/expected-refusals.test.ts`, how the error collector
   of the sessions takes its expectations, and the lines of ARCHITECTURE.md
   ("The files"), of AGENTS.md ("Workflows") and of TESTING.md that say what a
   session leaves out of its errors; the cases of this view in the restricted
   session, `clusters-restricted.tests.ts`, the session on the real project,
   the pass of
   SPEC-0007 with the new entries, which take the page, its sidebar entry and
   the panel out of `PENDING_VIEWS`, TESTING.md and TRY-IT.md, and the
   roadmap row Done. Its session runs in a step of its own of the
   integration workflow, after an apply of the fixtures of its own, with its
   limit and its measure in TESTING.md, "Continuous integration", and its
   cases of the restricted session are held against the limit of the step
   of that session (the order above). It follows the others.

## Changes to the approved specs

- SPEC-0004, P1: the model of KubeadmControlPlane of `context-models.ts` is
  replaced by the model of this view; the status model reads the same fields
  through it. SPEC-0004, "Safety" and "Tests", SPEC-0005, P6, SPEC-0008, P5
  and ARCHITECTURE.md, "What no model types", which name the fields of the spec
  of a KubeadmControlPlane that the extension types, the replicas, the version,
  the reference to the template of its infrastructure machines and
  `spec.rollout.before.certificatesExpiryDays`: the model types every field
  of that spec but `kubeadmConfigSpec`, and the same of the template of a
  KubeadmControlPlaneTemplate (P3, P4). The check of Safety, which matches
  the names of SPEC-0001, R3.36 and `kubeadmConfigSpec`, does not change.
- SPEC-0004, P6, and DESIGN.md, "Navigation", "An address for the details":
  the parameter `details` of this page holds
  `<group>/<Kind>/<namespace>/<name>`, since its rows are of several kinds
  (P7); every other page keeps `<namespace>/<name>`.
- SPEC-0004, P20: applied from the API of the Clusters, as on the page of the
  Clusters, with one notice more, for KubeadmControlPlanes served at an older
  version alone ("The page and its sidebar entry").
- SPEC-0004, P3, SPEC-0005, P6, and SPEC-0008, P8: the kinds of the providers
  that a page reads as dependent stores include, for this page, the templates
  of the infrastructure machines that its control planes name.
- SPEC-0005, P17, and SPEC-0028, P13: the details of the node of a control
  plane render the shared sections of P5, or those of P14 for a control plane
  of another provider, in the place of the facts of the node, so that they
  gain what those sections add; the fact "Version of its Machines", the
  deprecated `status.version` of a KubeadmControlPlane, shows in the Versions
  section, by the rule of SPEC-0028, P11. A control plane of another
  provider at the contract `v1beta1` keeps in those sections what the facts
  of its node read of it today, by the fields of that contract: SPEC-0003,
  P17, SPEC-0004, P27 and the decision of SPEC-0005 on its counters
  (SPEC-0005, "Notes and deviations") are applied there, not changed (P8).
  The links from them keep the rules
  of the tree (SPEC-0005, P5). SPEC-0005, P8 is not changed: the templates
  that only a class names stay out of the tree. SPEC-0005, P5 and SPEC-0009,
  P10, the links of the tree select their nodes and no button of the tree
  says a word of `data-capi-opens`: not changed; the row Made from is text
  in the details of a node (P5).
- SPEC-0005, P20, and DESIGN.md, "What the details never show": the kinds
  whose annotations show in a row of their own gain the
  KubeadmControlPlaneTemplate (P13).
- SPEC-0008, "The details", 1 and 3: the owner of a control plane Machine
  opens the details of its control plane on this page, from the page of the
  Machines and its panel; in the tree it keeps its node (P11). SPEC-0008, P5:
  not changed; the threshold that it reads shows on its owner too, in the
  same words (P12). SPEC-0008, P4: not changed; the Version cell of a Machine
  shows in the table of the Members too (P10). SPEC-0008, "The list": not
  changed; the cells Activity and Condition of a Machine show in that table
  too, in one cell headed State, with no word Idle (P10). SPEC-0008, P10: applied, with
  no change: the root entry gains the child at 70.
- SPEC-0009, P12, and the decision of 2026-12-08 that it follows (SPEC-0008,
  "Notes and deviations"): not changed for the KubeadmConfigs and the
  KubeadmConfigTemplates, which this view never reads, and no page lists a
  KubeadmControlPlaneTemplate either; one template is read by its name
  while its details are open (P13, P15), a read of a kind that holds a
  kubeadm configuration, which the maintainer decided on 2026-12-08, with no
  list, no watch and no store of the kind ("Safety"). SPEC-0004, P3: the
  read of one object by its name, which it gives the definitions, is used
  for that template too. SPEC-0004, "Tests", "Safety": the check of Safety
  of the repository gains the rule that holds that read to one `get`
  ("Safety"). SPEC-0004, P18, which shows a link only when the view read
  its target: the row Made from and the reference of a class to its
  KubeadmControlPlaneTemplate are buttons with no read of their target,
  since no view may list the kind, and the details that they open say when
  the template is not there (P7, P13), as SPEC-0009, P12 and SPEC-0012, P9
  depart from the same rule for their kinds.
- SPEC-0004, P7 and P12: the tooltip of the Condition cell of this list
  lists the issues of the result, and its search matches their types (P9).
- SPEC-0008, P2, as SPEC-0009, P10 and SPEC-0010, P3 changed it, and
  SPEC-0009, P10 itself: the parameter `owner` of the page of the Machines
  gains the kinds of the control planes, and the table of the words of
  `data-capi-opens` gains the row of `control-plane`, in the form of that
  table (P7, P11), beside the rows of `cluster-class` and of `class` that
  SPEC-0012 adds to it. SPEC-0007, P10: its list of those words grows by
  that one, and by the two of SPEC-0012.
- SPEC-0009, P8: applied to a control plane, with the answers of P8 here,
  "no topology found" among them, its link to the details of the Cluster in
  the row Desired, and no bounds of an autoscaler.
- SPEC-0010, P2: the module of the sections of a kind with replicas takes one
  kind more, KubeadmControlPlane, whose template has no failure domain and no
  `minReadySeconds`, and whose unset limit of the Node deletion reads as that
  of a MachineDeployment ("The details of a KubeadmControlPlane", 10).
- SPEC-0028, P12 and "Scope": the fields of the spec of a KamajiControlPlane
  outside the contract, and a tenant in another cluster beyond what SPEC-0028,
  P17 says of it, which SPEC-0028 left to this spec, are not shown (P14), as
  the maintainer decided on 2026-12-08; SPEC-0028, P10 to P13 and P17 are
  applied with no change.
- SPEC-0006, P7: the filter by state of this list is its search on the words
  of the state columns (P9); the buttons of the overview stay. SPEC-0006, P4:
  not changed; where the cards of the overview go, now that the lists of the
  kinds exist, was left to the review of M2: they stay, each with a second door
  to the list of its kind (answered on 2026-12-28, "Notes and deviations").
  The numbers of the overview and its expectations gain the three sets of
  P16.
- SPEC-0007: the pass gains the entries of "The pass of SPEC-0007".
  SPEC-0004, P23: the restricted session, `clusters-restricted.tests.ts`,
  gains the cases of this view, with its own setup of the identity ("In
  Freelens, on the definitions and the fixtures"); and the module of what a
  session expects and leaves out of its errors, which that rule brought for
  the refusals, gains one function, for the 404 of the `get` of a template
  that is not there, with `isExpectedRefusal` not changed ("The states that
  are not the happy one").
- SPEC-0007, R13 and P10: the state `capi-details-unread`, of a control plane or
  of a KubeadmControlPlaneTemplate that could not be read, counts among the
  states of an object that is not found or not read (`NOT_FOUND_STATES` of
  `e2e/scripts/pre-review-checks.mts`), and what a button to a template opened
  is the template itself or such a state, never the title alone, which shows
  before the answer to the one `get` (P15). Decided while implementing the
  eighth pull request, under the delegation for M2 ("Notes and deviations").
- SPEC-0003: no rule changes. The view reads the health, the activity, the
  tone and the freshness of a control plane and of its members from the
  model alone. Its table "The fixtures of SPEC-0002 give these results" gains
  the rows of the sets of P16, with `src/common/status/fixtures.test.ts`.
- SPEC-0002 and TESTING.md, "The fixtures": the three sets of P16, written
  by hand, each of one Cluster, with what they add to the sessions.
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
- DESIGN.md: "Navigation", "The sidebar", the child at 70, and "A page of a
  kind", a page whose rows are of several kinds (P1); "Words", the words of
  this view; "Departures from the kit", the row of P1. README.md: "Supported
  APIs", the rows of KubeadmControlPlane and of KubeadmControlPlaneTemplate,
  and "Permissions", what the page and the details read.
- ROADMAP.md: the row of this spec, linked, and, under "Changes of scope",
  the entry of 2026-12-08 for the decision of the maintainer on P14.

## Notes and deviations

Filled during implementation. The rules proposed here:

- **P1**: one page for the control planes of every provider, the
  KubeadmControlPlanes listed by their kind and the others through the
  Clusters that name them, with the Clusters as the store of the layout.
- **P2**: the Cluster of a control plane, the one that names it in
  `spec.controlPlaneRef`, the first by name when several do, and the label
  as text where none was read.
- **P3**: the models of KubeadmControlPlane and of
  KubeadmControlPlaneTemplate, every field of their spec but the kubeadm
  configuration, interface by interface.
- **P4**: nothing of the kubeadm configuration typed, read or shown, the
  check of Safety unchanged, the row that says so, and the allowlist of the
  struct left to SPEC-0014.
- **P5**: the shared sections of the details of a control plane in the page,
  the host and the tree, the doors of the page and of the panel alone, the
  row Made from among them, which is text in the tree, and no panel for a
  control plane of another provider.
- **P6**: the sidebar entry "Control Planes", a child of the root at 70.
- **P7**: the address of the details with the kind,
  `<group>/<Kind>/<namespace>/<name>`, the four states of a value that
  opens no details, of which a value of another form alone reads nothing
  and the fourth, a template that is not there, always says both its
  sentences; and the word `control-plane` of `data-capi-opens`, with its row
  of the table of SPEC-0009, P10.
- **P8**: the cells Kind, Replicas, Version and Initialized, with who sets
  the replicas of a control plane, a link to the Cluster in the row Desired,
  and "externally managed"; and a control plane of another provider at the
  contract `v1beta1` read by the fields of that contract, as the approved
  specs read it.
- **P9**: the search words, those of state among them and the types of the
  issues of the health, which the tooltip of the Condition cell lists and
  which make the search exact whatever the controller words in the message
  of `Available`, and the default sort by the Cluster column.
- **P10**: the Members section: the two conditions of the control plane,
  with what the row etcd says of a control plane that does not manage etcd,
  the count with its door, and the table of the Machines with the Version
  cell of each, with its Node in the tooltip of its name, its activities
  and its health in one cell, State, and the
  five conditions that the control plane writes on each, in the weight of
  the model; and what gives way, in its order, when the eight columns do
  not fit the drawer, down to a floor that its pull request measures, no
  wider than 725 px, under which the table alone scrolls sideways.
- **P11**: the parameter `owner` of the page of the Machines with the kinds
  of the control planes, and where a reference to a control plane goes.
- **P12**: the sections Rollout, Remediation and Certificates, and what the
  view does not say of a rollout that the object does not say.
- **P13**: no list of the KubeadmControlPlaneTemplates; their details in the
  drawer of this page, by their address, with "not set" for each row that
  the template does not set, the labels and the annotations that a control
  plane made from it starts with, Deleting as the one state of a template
  that is deleting, and its class, from its owner reference alone, a button
  to the details of the class.
- **P14**: a control plane of another provider through the contract alone,
  with one field more read, `spec.controlPlaneEndpoint`, and nothing of its
  own spec, a KamajiControlPlane included.
- **P15**: the stores of the details outside the namespaces of the filter,
  and the read of one template by its name, with one `get`, no store and no
  list of its kind.
- **P16**: three fixture sets written by hand, `control-plane-remediating`,
  `control-plane-single` and `control-plane-external-etcd`, each of one
  Cluster, all initialized, in a pull request of their own, the first to be
  merged, with the modules that it touches and what the times of the first
  do not hold together on the cluster of the definitions.

Departures from the kit: one, the entry of the sidebar and its page hold
objects of several kinds, the control planes of every provider, where the
kit gives one entry to each resource (kit, `docs/design.md`, "Navigation"),
since the kinds of the providers are known only at run time (P1); DESIGN.md,
"Departures from the kit" records it. From AGENTS.md: the `KubeApi` and
`KubeObjectStore` subclasses of the models are never instantiated there, and
the stores of P15, as those of SPEC-0004, P31 and of SPEC-0008, P7,
instantiate the `KubeObjectStore` of the model with the API that the host
registered, under the same rules; and the models leave one field of each Go
struct out, `kubeadmConfigSpec`, where "Adding an API" asks the same fields
(P3, P4).

Decided by the maintainer on 2026-12-08, on the two questions that the draft
of this spec asked:

- **The view of a KamajiControlPlane.** The contract with the row Tenant is
  the view of a KamajiControlPlane, as P14 proposes. The fields of its own,
  its datastore, its network, its addons and its deployment, leave the scope
  of M2: the row Tenant opens the TenantControlPlane in the details that the
  Kamaji extension gives it (SPEC-0028, K19), and this extension
  reads nothing of the spec of a provider. ROADMAP.md records it under
  "Changes of scope", with the date.
- **The read of a KubeadmControlPlaneTemplate.** One
  KubeadmControlPlaneTemplate is read by its name with one `get`, only while
  its details are open, with no list and no watch of the kind and no store;
  the model types nothing of the kubeadm configuration and no view shows it
  (P4, P13, P15). The eighth pull request brings it. "Safety" states what the
  decision allows, what it does not, and the checks that prove it.

Decided by the maintainer earlier that day, and applied here: a KubeadmConfig
opens its node in the tree of its Cluster from every view, and no page but
the tree lists the kind (SPEC-0008, "Notes and deviations"), so the table of
the Members names no bootstrap object ("Safety").

Decided while writing, under the delegation for M2:

- Under its floor the table of the Members scrolls sideways inside its own
  box, and its five columns of the conditions are not folded into one (P10).
  A point for the review of M2, below, answered on 2026-12-28.
- The labels and the annotations of `spec.template.metadata` of a template
  show, as "Control plane labels" and "Control plane annotations" (P13): the
  model types that `metadata`, and a control plane made from the template
  starts with them (fact 14).
- The widths of the table of the Members, its floor and that nothing scrolls
  sideways above it are proven by the session in Freelens, which reads the
  boxes: jsdom has no layout, so the unit case of
  `control-plane-details.test.tsx` proves the classes of the table and the
  order of what gives way, as data ("Tests").
- Three fixture sets of one Cluster each, where the draft of this spec had
  one set of three Clusters: the expectations and the sessions rest on one
  Cluster for each state (P16), as SPEC-0012, P15 says of its own sets.
- An address of a template has no sentence of its own before the eighth pull
  request: until then it is in the second state of P7.
- One rule more of the check of Safety of the repository, which holds the
  read of a template to one `get` in one module ("Safety").
- The session of this view runs in a step of its own of the integration
  workflow, and no pull request of this spec raises the limit of the step of
  the tests ("Pull requests").
- The sets of P16, while writing them in the second pull request: each object
  is named after the namespace of its set, `freelens-capi-` and the name of
  the set, the Cluster with the name of its namespace, as every set has it and
  as the expectations of the tree keep one name for both
  (`integration/__tests__/tree-expectations.ts:32-33`), its class and the
  templates of the class too, in the place of `quick-start`, so that no name is
  shared with another set. Each starts from the set of `healthy`, ten minutes
  earlier, twenty for `control-plane-remediating`, so that its three members
  were up before its rollout after, with no workers, its Cluster saying
  `NoWorkers` as the Clusters of the sets with no MachineDeployment do.
- `control-plane-remediating`: its retry period and its surge of 0 are in the
  KubeadmControlPlaneTemplate of its class, which the topology writes into the
  control plane, and `spec.rollout.after` is on the control plane alone, a
  field that neither the topology of this Cluster nor the template of its class
  sets, so that the topology leaves it as it is (SPEC-0001, R4.68). The health
  check of the class adds `APIServerPodHealthy` `False` for 300 seconds to the
  checks of the Machines of the control plane, the condition that marks the
  replacement
  (`core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:166-196`).
  The etcd member of the replacement is not healthy by an alarm,
  `Etcd reports alarms: NOSPACE`, the one message of `NotHealthy` that keeps
  the member a voter and the list of the members matching the Machines, which
  `Available` `True` needs
  (`controlplane/kubeadm/pkg/workload_cluster_conditions.go:133-188`;
  `kcp/status.go:563-596`), and its API server Pod is `Failed`
  `CrashLoopBackOff`, a container waiting after an exit with an error
  (`workload_cluster_conditions.go:866-891`). The alarm comes after the last
  write of the workload cluster that the set shows: etcd raises a `NOSPACE`
  alarm for the whole cluster, which then takes reads and deletes alone, so
  what the controllers read of the workload cluster, its Nodes and the status
  of its Pods, stays as it was last written. The remediated Machine, named in
  the annotation and in `status.lastRemediation`, is no object of the set; its
  name, the alarm, the reasons of the Pod and the seconds between the steps of
  the remediation, from the rollout after to the marking of the replacement,
  are made up within what the lines cited in the README of the set allow. The
  model reads its Remediating Progressing, since `RemediationDeferred` is no
  reason that blocks a remediation (SPEC-0003, P21), and the Cluster carries
  the two lines of its control plane in its `Available` `True`, under
  `ControlPlaneAvailable`, a summary keeping the message of a condition that is
  no issue while it is `True`
  (`core/reconcilers/cluster/cluster_controller_status.go:1167-1225`;
  `util/conditions/merge_strategies.go:357-387`).
- The health check of `control-plane-single` marks its Machine for
  `NetworkUnavailable` `True` on its Node, for 300 seconds, a condition that
  the class adds to the checks of its control plane and that no condition of
  the Machine summarizes, so that its six conditions of fact 7 and its
  `NodeHealthy` stay `True`; the reason of that condition of the Node, which is
  no object of the set, is made up.
- The expectations of the sessions say an activity that is Blocked, in the
  tone of a warning, by its word (`blocked` of the expected marks of the tree
  and of the rows of the session of the Clusters): the Remediating of
  `control-plane-single`, Blocked by `CannotBeRemediated` (SPEC-0003, P21), is
  the first activity of the fixtures that is not Progressing, which those
  checks took for the only state; the rows of the session of the Machines say
  it as well (`blocked` of `ExpectedMachine`).
- With the set `rollout-states` of SPEC-0009, P14, which came to `main` before
  these sets, the walk of SPEC-0007 opens the details and the tree of the
  Cluster of each set of P16, six entries more, 103 on the cluster of the
  definitions with the two of `rollout-states`: the limits of its places
  become 72, 186, 80, 206, 96, 76, 76 and 104 seconds, 896 of the 900 that
  they share. Two runs in CI of the pull request that brings the sets, in
  December 2026, measured the 103: the places took 15, 40, 17, 84, 11, 23, 36
  and 16 seconds in the faster, 242 together, and 23, 66, 29, 98, 17, 27, 47
  and 27 in the slower, 334 together. Each limit is more than one and a half
  times the slower, so the minutes that the places share and `timeout 1500`
  hold as they are, and the measures take the place of those of the run with 95
  entries on which the limits rested before
  (`integration/__tests__/pre-review.tests.ts`; `docs/development/TESTING.md`,
  "Continuous integration", which records the time of each step in the two
  runs). The session of the Machines expects 62 Machines of 27 sets, the five
  Machines of the sets of P16 and the six of `rollout-states` among them.
- The files that the pull request of the sets touches differ from the list of
  P16, decided while implementing under the delegation for M2. It leaves three
  of the list as they are: `e2e/scripts/sets.mts`, which reads the states from
  `states.mts`; `src/common/views/machine-cells.test.ts`, whose case over every
  set that holds Machines finds the sets in the folder of the fixtures and
  writes nothing by hand for one; and
  `src/renderer/pages/machines-page-v1beta2.test.tsx`, which reads only the
  sets that it names. Of the modules of the sessions it touches seven more:
  `integration/__tests__/tree-checks.ts` and `machines-checks.ts`, with their
  unit cases, for an activity that is Blocked, and `overview.tests.ts` for the
  same, the first row of the changes in progress; `machines.tests.ts` for what
  it says of the rows written by hand; `pre-review.tests.ts` for the limits
  above; and `clusters-restricted.tests.ts` with `machines-page.ts` for the
  point below.
- The list of the Clusters outgrew the window of the restricted session,
  decided while implementing under the delegation for M2: with the three sets
  the cluster of the definitions holds 29 Clusters, the virtual list of the host
  draws only the rows in view, 28 of them there, and case 4, which read the rows
  that are drawn, missed the last. The session now scrolls the list and reads
  every row, and holds what it read against the count of the header, so that a
  row that is missed or listed twice is said; a list that empties while it is
  read is read as empty, after about a second. The next session at that edge
  is the overview: a case of `overview.tests.ts` reads the cells and the order
  of the Clusters that need a look on the rows drawn alone, 20 Clusters today
  in the 20 rows that the list shows (`LOOKS` and `LIST_ROWS`), so the set that
  brings one more has that case scroll as well.

Settled with SPEC-0012, which lands with this spec in one pull request. Each
point is stated once, in the spec that owns it, and cited by the other:

- The sidebar: "Control Planes" at 70, the one child of this row (P6), and
  "Cluster Classes" at 80 (SPEC-0012, P3). `customResources` gains the model
  of KubeadmControlPlane here and that of ClusterClass there.
- The KubeadmControlPlaneTemplate: its details, its address and its read are
  of this spec (P7, P13, P15). The reference of a class to it, a button in
  the place of the text, is SPEC-0012, P8, and its class, from its owner
  reference, is a button by SPEC-0012, P9. The eighth pull request of this
  spec brings both buttons, after the third of SPEC-0012. The templates that
  only a class names stay out of the tree (SPEC-0005, P8; SPEC-0012, P8).
- The words of `data-capi-opens`: `control-plane` here (P7), `cluster-class`
  and `class` there (SPEC-0012, "Keyboard and focus"), each a row of the
  table of SPEC-0009, P10, in its form.
- The parameter `owner` of the page of the Machines: this spec gives it the
  kinds of the control planes (P11), and SPEC-0012 gives it none.
- The versions of a control plane: the words of the Version cell are of this
  spec (P8), the row of the control plane of a topology says the same words
  (SPEC-0012, P11), and SPEC-0010, P5 owns the order and the comparison. The
  stage of the control plane in the upgrade of a topology is the activity
  Upgrading of the model, which this list shows (SPEC-0012, P12), and the
  Rollout section of these details says how far its members have gone (P12).
- The module of SPEC-0010, P2: this spec gives it the kind
  KubeadmControlPlane, and SPEC-0012 the part of a class (SPEC-0012, P10);
  neither changes the rows of the other.
- The fixture sets: three here (P16) and six there (SPEC-0012, P15), no
  namespace and no name in common, one Cluster each, the sets of each spec
  in a pull request of their own, merged before the first view of either.
- The pull requests of the two specs: one order, in the same words in both
  ("Pull requests").

For a later spec or the review of M2:

- Answered by SPEC-0014, P10, with its fourth pull request, for the
  KubeadmConfig and its template: a summary of numbers, booleans and words of a
  closed set, in the tree alone. The kubeadm configuration of the two kinds of
  this spec stays "not shown" (P4): whether the same summary may show for them
  was not decided.
- Answered on 2026-12-26, before the move to `v1.15`, decided while
  implementing, under the delegation for M2, for the review of the milestone:
  of the reasons of `RollingOut` of fact 16, `RolloutBlocked` makes the activity
  Rolling out Blocked, `WaitingForRolloutDecision` leaves it Progressing, and
  `InternalError` gives Unknown (SPEC-0003, P1, P18 and "Notes and deviations").
- For the review of M2: the parameter `cluster` of this page, which no view
  opens ("The page and its sidebar entry"), and the doors of the cards
  of the overview.
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: the parameter stays, since the exit of M2 asks that every list
  filters by Cluster (ROADMAP.md, M2). The cards keep their door to the
  Clusters, and each gains under it a second one, "Open the list", to the page
  of its kind with no filter, which for this page can hold control planes that the
  panel does not count, those of no Cluster read (SPEC-0006, "Notes and
  deviations", "The doors of the cards"). The link "n Machines" of the control
  plane of a Cluster opens the page of the Machines by the owner of P11
  (SPEC-0008, "Notes and deviations").
- For the review of M2: the table of the Members under its floor, which
  scrolls sideways inside its own box, its five columns of the conditions
  not folded into one (P10), and its font, the small font of the host, under
  rows in that of the drawer (the notes of the fourth pull request, below).
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: both stay. Under its floor the table scrolls alone and cuts no
  mark, and in the small font none of those measured scrolls as the details
  open.
- For the first provider that has them: the fields of a rollout, the fields
  that the contract names under `spec.machineTemplate` beside the reference
  to the infrastructure, the metadata, the limits of the deletion, the
  readiness gates and the taints, and the Machines of a control plane of
  another provider, which no fixture holds (P14, P16).
- For the review of M2: how far a rollout that changes no version has gone,
  which the list shows in a tooltip alone ("The list").
  Answered on 2026-12-28, after the approval of the milestone, under the
  delegation: it stays in the tooltip of Replicas, and in the Members and the
  Rollout of the details. The row says that it rolls, and since when.

The first pull request: the model of KubeadmControlPlane (P3) in the place of
the model of the context, the page with its parameter `details` (P7), its
sidebar entry (P6), the list of the control planes of every provider with its
columns, sorts and search (P1, P2, P8, P9), the reads of the page and the read
of the providers, the states that are not the happy one and the drawer of "Pull
requests", 1, with the row of the README and its "Permissions", AGENTS.md,
ARCHITECTURE.md and DESIGN.md, and the page and its sidebar entry among the
pending registrations of `PENDING_VIEWS`. Decided while implementing, and not by
the maintainer, under the delegation for M2, each for the review of the
milestone:

- **A row is an object that the page read.** P1 gives a row to every control
  plane of another provider that a Cluster names. One that the page did not read
  has none: when its kind was refused or its load failed, the notice of that
  kind says so, and when no such object is there, nothing on this page does, and
  the details of that Cluster say it. So no Status cell shows the reason that
  "The list" gives to a control plane that the view could not read. A kind whose
  load failed in part gives the rows of the namespaces that could be read
  (SPEC-0004, P25), and so do the Clusters, which name those of the other
  providers. A load of them that failed in one namespace holds them back in
  every namespace of that load, and a refresh that failed in every namespace of
  the last one, while the load empties exactly the namespaces whose list failed
  and the refresh none, so a Cluster in the store proves that its namespace was
  read, and after a refresh that failed is as it was last read (SPEC-0004,
  "Notes and deviations", a view of one Cluster whose store holds it, and the
  move to Freelens 2.2). The rows, the kinds of the other providers and the
  details take the Clusters of every namespace that the page has loaded, as the
  page of the Clusters lists them, and only the namespaces whose list failed in
  a load go without those rows. The Clusters stay held back, as on the pages of
  the Machines and of the MachinePools, where a control plane needs the one that
  names it: the `cluster` of the status model, the cell Cluster and who sets the
  replicas.
- **The resolution of the KubeadmControlPlanes.** They stand among the control
  planes of the context with a fixed resolution, at `v1beta2`, with the plural
  of their model and the provider that serves the kind, and with no `get` of
  their definition, which the page of the Clusters reads as that of every other
  control plane. So the page lists them whether a Cluster names one or not, and
  before any definition is read.
- **The status of a control plane on its page.** One function of
  `src/common/views/context.ts`, `controlPlaneRowOf`, gives the status model
  what the row of its Cluster gives it for the same object as a part: its role,
  the contract and the provider of its kind, its Cluster, the Machines that it
  controls, the health checks of its namespace and the controllers. So a control
  plane reads on its page as it reads in the row of its Cluster whenever the
  page read that Cluster. One that no Cluster read names is evaluated with no
  Cluster given, which the model notes, as when the Clusters could not be read.
- **When the list is ready.** The rows come from several kinds, where SPEC-0004,
  P19 has one. The list shows nothing before the first load of the Clusters and,
  when the cluster serves them, of the KubeadmControlPlanes has ended. With a
  row it then shows, and the rows of the kinds that still load join it; with
  none, it says that it is empty only when nothing can still bring the first
  one: no load of the Clusters or of a kind of control plane is running or has
  yet to end for the first time, and no definition by which such a kind is found
  is still being read (`isListOfSourcesReady` of
  `src/common/views/read-state.ts`).
- **While the host registers the API of the KubeadmControlPlanes.** The page
  takes from the registry of the host and from its store of definitions whether
  the cluster serves them, in the cases of SPEC-0004, P20. While the case is
  "still checking", the definitions loading, or the definition there and its API
  not registered yet, a list with no row shows the spinner of the host and not
  the words of its Empty state, since the kind may still bring the first row,
  and the details of a KubeadmControlPlane show the spinner too.
- **The notices of a list whose rows come from several kinds.** They have a
  function of their own, `listNoticesOfSources`, beside `listNotices` in the
  same module, with the same words for the same failure and, after them, what
  the list goes without: for the Clusters, "Until they can be read, the page
  cannot find the control planes of other providers, which only a Cluster names,
  in the namespaces that could not be read, and the Cluster of a control plane
  is the text of its label.", and for a kind of control plane, "The list holds
  none of those that could not be read.". Neither is said of a refresh that
  failed, after which the list keeps its rows: the notice of a kind of control
  plane then says when and why, with the permission that a refused read takes,
  and no more, and that of the Clusters, which the page holds back, adds "Until
  they can be read again, the Cluster of a control plane is the text of its
  label.". With a row, every notice is over the list; with none, the first of
  them, in the order of the Clusters, the KubeadmControlPlanes and the kinds of
  the other providers, is in the place of the rows and the others are over the
  list. The id of each ends with the group and the kind that it is about, so
  that a test tells them apart. "The namespaces that could be read hold no
  control plane." is said in the notice of a kind that failed in part, the
  Clusters or a kind of control plane, when there is no row, no refresh of that
  kind has failed since, and every other of these kinds read those namespaces,
  since one that did not may hold a control plane there, or, for the Clusters,
  name one.
- **The budget of the watches of the page.** A page holds 200 watches open at
  most, one for each kind in each namespace of the filter (SPEC-0004, P19,
  "Notes and deviations", the entry of 2026-12-25), and this one keeps to it as
  every page whose stores `PageReads` reads. Its kinds, in the order in which
  they are followed: the Clusters, the store of the layout, which name the rows
  of the other providers; the KubeadmControlPlanes; each kind of another
  provider that the Clusters name; the Machines; the MachineHealthChecks; and,
  since the third pull request, each kind of template that the
  KubeadmControlPlanes name, which no cell of the list shows. So four kinds are
  followed in 50 namespaces chosen one by one, five in 40 and six in 33. A kind
  joins once the Clusters, or the KubeadmControlPlanes, that name it are read,
  and can take the page past the budget: the layout then mounts again with the
  new set of stores (SPEC-0004, P19), and every kind is read again by the rule
  of the new number. Past the budget, over the whole cluster, the rows, the
  kinds that the Clusters and the KubeadmControlPlanes name, the Cluster of a
  row and the details come from the namespaces of the filter alone, though the
  stores hold those of every other. Where the page reads the namespaces one by
  one, it names each kind that it read once, those that give the rows among
  them, and does not say it of the list, which can hold the rows of a kind that
  is followed beside those of one that is not: "The MachineHealthChecks were
  read once, at <time>, and are not followed". A list that the host read once
  over the whole cluster has one notice, as that of every page (SPEC-0004, P34),
  at the earliest time of the kinds of its rows that were read so, and the
  number of namespaces that it says counts every kind of the page. `listNotices`
  and `listNoticesOfSources` take these notices from one function,
  `notFollowedNotices` of `src/common/views/read-state.ts`, so that a page of
  one kind and this one follow the same rules. The details show the row of the
  page also where the page does not follow a kind, under its notice, as those of
  a MachineDeployment do, until the sixth pull request gives them a read of
  their own.
- **A kind of another provider that the cluster does not serve.** A Cluster can
  name a kind whose definition was read and which the cluster does not serve at
  the version that the contract label of that definition names. The notice of
  the kind and the details say so in the words that the details of a Cluster
  have for such a reference (SPEC-0004, P18; `UNREAD_WORDS` of
  `src/common/views/cluster-details.ts`), as they say why a definition could not
  be read. The notice stays for as long as a Cluster names the kind, since the
  page has no row to say it in.
- **The KubeadmControlPlanes served at an older version alone.** The notice over
  the list has the words of the "older" case of SPEC-0004, P20, for this kind
  and its group. With the kind not installed the page says nothing: a management
  cluster that runs another control plane provider alone lacks nothing.
- **The words of the search of the host.** The page gives the layout the name
  "Control Planes" for its resource (`resourceName`), without which the host
  words its search from the kind of the store of the layout, that of the
  Clusters (P1).
- **The Cluster of a row while the Clusters are not there.** P2 words the cell
  for a control plane that no Cluster read names. While the Clusters load, and
  when they could not be read, the cell shows the same label, and its tooltip
  says which of the two it is. Who sets the replicas of a control plane that a
  topology owns reads "Not read.", with the same reason, when the Clusters could
  not be read, and shows the spinner of the host while they load, as in the list
  of the MachinePools (SPEC-0010, "Notes and deviations", who sets the replicas,
  while the Clusters load). It reads "Not read." too, with the words of P2, when
  no Cluster that the view read names the control plane: P8 words the case of a
  Cluster that was not read, and here too the view has no topology to look at.
- **The tooltip of a link to a Cluster** (P2). When other Clusters name the
  control plane too, it starts with the name of the Cluster of the link, which
  the cell may cut, and then names the others. With no other Cluster the link
  has the tooltip that the host gives a cell, its own text.
- **The tooltips of Kind, of Initialized and of a deletion.** That of Kind
  starts with the kind, "<Kind> of <group>", so that a kind that its column cuts
  is whole there. That of Initialized is the word that the search matches, and a
  field that holds anything but true reads No on an object with a status. The
  reason and the message that the tooltip of the Condition gives a control plane
  that is deleting come from the activity Deleting of the model, which leaves
  out a condition `Deleting` that is still `False`, written before the deletion.
- **A control plane that writes no replicas.** "The list" gives N/A alone, with
  "a kind that keeps no replicas", to a control plane that has neither
  `spec.replicas` nor a counter. The view says it of a control plane of another
  provider alone: a KubeadmControlPlane keeps its replicas, so for one that has
  not written them each number is "not written yet".
- **The form of an address.** P7 tells a value of another form by the four parts
  of `<group>/<Kind>/<namespace>/<name>` and does not say what each may hold.
  The view takes what the API server takes: a DNS-1123 subdomain for the group,
  a DNS-1123 label for the namespace, for the kind a DNS-1035 label in mixed
  case, and for the name what SPEC-0004, P6 takes for that of a Cluster
  (`parseObjectAddress` of `src/common/views/details-address.ts`). The function
  names no control plane, so that the page of the ClusterClasses can take it
  ("Pull requests", what both views need comes once).
- **The minimal details.** The Status section of the drawer is the one that a
  node of the tree and a Machine share (`src/renderer/details/node-status.tsx`),
  from the row of the page, so that the third pull request adds sections and
  changes none. The drawer is titled "<Kind>: <name>" for every kind (P6), and
  "Control plane" for a value of another form, which names no kind.
- **A control plane of another provider that its Cluster stops naming** while
  its details are open leaves the list (P1), though its object is there. Its
  details keep what they showed, with a line that says so, as those of a control
  plane that is not there any more.
- **The events of a control plane.** SPEC-0017 gives the section Events to every
  drawer of the extension that shows one object, and to those of this spec with
  the pull request that draws them (SPEC-0017, "Changes to the approved specs").
  So the details of a KubeadmControlPlane and of a control plane of another
  provider start with the line of the newest Warning, when their events hold
  one, and end with that section, after the conditions of the first and after
  the Status of the second: `ObjectEvents` of
  `src/renderer/details/events-section.tsx` is around all their parts, and
  around the line that says that a control plane is not there any more, or that
  no Cluster names it any more. In those two cases the section stays live, since
  the events outlive their object (SPEC-0017, P1, P4, P6). With no event it says
  that Cluster API writes none about a kind of another provider, and that the
  events of a KubeadmControlPlane are kept for a limited time. The two reasons
  whose message is not shown, since it can repeat the kubeadm configuration that
  "Safety" keeps out of every view, are of the controller of the
  KubeadmControlPlanes (SPEC-0017, P4, E10): a case of this page holds that the
  details show none of it. The read of the events is one list and one watch of
  its own while the details are open, in the namespace of the control plane and
  by its `uid` (SPEC-0017, P2), and no part of the stores of the page. The pull
  requests that add sections to the details add them inside `ObjectEvents`, and
  the panel in the details of the host, which the sixth brings, has neither the
  line nor the section (SPEC-0017, P7).
- **The search by "Unknown".** The Unknown of the Activity column is a word of
  the search, as in the list of the Clusters. The list of the MachinePools
  leaves it out, since every pool that is not deleting reads so there
  (SPEC-0010, "Notes and deviations", the search by a word of state); here it
  tells rows apart, the control planes whose activities the view cannot know.
- **The module of the page**, `src/renderer/pages/control-planes-page.tsx`, has
  no version in its name, unlike those of the Clusters, of the Machines, of the
  MachineDeployments and of the MachinePools: the control planes of the other
  providers are each read at the version of their contract.
- **The parameter `cluster`** of the page came later, with its chip, in the pull
  request of the details of a control plane of another provider, as "Pull
  requests" says, where the page of the MachinePools brought its own with its
  first (SPEC-0010, "Notes and deviations"): no view opens the page with it.
- **The widths of the list**, measured on 2026-12-25 in Freelens 2.1.0 on the
  fixtures of every state, 29 control planes, at windows 1024, 1280 and 1600 px
  wide, as "The list" asks of this pull request. The numbers first computed
  from the measure of the list of the Machines (SPEC-0008, "Notes and
  deviations", the widths of the list), bases of 63.25em and minimums of
  43.75em, scrolled sideways at no size, but at 1280 px they cut "Unhealthy" to
  "Unhealt" in the 91 px of the Condition, the headline "Available" in the
  70 px of the Status, and the title "Initialized" in 64 px. By the widths
  measured of the words, with the padding of the cell and the badge of a mark,
  the three are whole from 93 px, 73 px and 75.5 px: "Unhealthy" was whole in
  the 101.5 px that it has in the list of the MachineDeployments (SPEC-0009),
  measured the same day, and the two others at 1600 px. At 1024 px a version
  such as `v1.37.0` was whole, in 63 px. So the three columns take wider bases,
  their room coming from the name, from the Cluster and from the Kind, which
  are cut at 1280 px either way. The eleven columns, `flex` and `min-width`:
  name `3 1 7.5em` and `4.25em`, namespace `1 2 4em` and `2.5em`, Cluster
  `2 1 7em` and `4.25em`, Kind `1 1 5.25em` and `3.25em`, Replicas
  `0.5 1.5 5.25em` and `3em`, Version `0.5 0.25 5em` and `4.75em`, Initialized
  `0.5 1.5 5.4em` and `3em`, Activity `1 0.5 6.5em` and `4.75em`, Condition
  `1 0.25 7.25em` and `6.5em`, Status `3 1 5.5em` and `4em`, Age `0 0 4.5em` and
  `4.5em`. The bases add up to 63.15em, 884 px, for the 886 px that a row of a
  list that scrolls has at 1280 px, and the minimums to 44.75em, 626.5 px,
  for the 630 px that it has at 1024 px. By the rules of a flex line, which gave
  for the first numbers the widths measured in the rows to the pixel, the
  columns have 105, 56, 98, 74, 74, 70, 76, 91, 102, 77 and 63 px at 1280 px,
  and 60, 35, 60, 46, 42, 67, 42, 70, 91, 56 and 63 px at 1024 px, where
  "Healthy", "Unknown" and "Degraded", which is whole from 90.5 px, are whole in
  the Condition, and "Unhealthy" loses its last two letters. With the `6em` that
  the minimum of the Condition had at first, the column had 90 px there, and
  "Degraded" was cut for half a pixel. Seen on 2026-12-26 in Freelens 2.2.0,
  with these widths and 35 control planes: "Unhealthy", "Available" and the
  title "Initialized" are whole at 1280 px, nothing scrolls sideways at 1024,
  1280 and 1600 px, and no column is more than 6 px from the widths above.
  `src/renderer/styles.test.ts` holds the two sums, which columns shrink, the
  room of the three words and that of "Degraded".
  Decided while implementing, under the delegation for M2; no rule of this spec
  changes (`src/renderer/pages/control-planes-page.module.scss`; DESIGN.md, "The
  status model in lists and details"). Amended on 2026-12-28, so that
  "Provisioning" is whole at 1280 px: the Activity is `1 0.5 8.5em`, the name
  `3 1 6.75em`, the namespace `1 2 3.25em`, the Cluster `2 1 6.75em` and the
  Status `3 1 5.25em`, which still holds "Available"; no minimum and neither sum
  changes, nor any width at 1024 px (SPEC-0004, "Notes and deviations").
- **What the lists and the drawers share.** The page takes from
  `src/renderer/pages/kind-list.tsx` what the lists of the kinds of a Cluster
  share: the cases before the list, the model of the reads of a page, and the
  views of the cells Cluster, Activity and Condition. The view of the Status
  cell, which it has in common with the pages of the Machines and of the
  MachineDeployments, moves there too, the Status of a pool being another cell
  (SPEC-0010, "The list"). The way to the details of a Cluster is that of
  `src/renderer/pages/view-doors.ts`, and when the page evaluates the model
  again comes from `src/common/views/next-change.ts`. The drawer is in the frame
  of the drawers of the kinds, `DetailsDrawer` of
  `src/renderer/details/details-drawer.tsx`, with the metadata of the host of
  `src/renderer/details/reference-sections.tsx`. The drawer does not take the
  shell over that frame, `KindDetailsDrawer` of
  `src/renderer/details/kind-details-drawer.tsx`, which the kinds of SPEC-0009
  use: the shell takes an address `<namespace>/<name>`, and its words for an
  object that it does not show know nothing of the Cluster that names a control
  plane. The pages keep their words and their test ids. The versions of a
  control plane come from the function of those of a pool and of a
  MachineDeployment, `versionCellOf` of `src/common/views/replica-cells.ts`,
  with its "not set". Three copies stay as they were, outside what this pull
  request changes: the views of the cells of the page of the Clusters; the
  metadata of the host in the details of a Cluster, `MetadataView` of
  `src/renderer/details/cluster-details-v1beta2.tsx`; and the test of a
  KubeadmControlPlane by its group and its kind in
  `src/common/views/machine-details.ts`, which `isKubeadmControlPlane` of
  `src/common/views/references.ts` now gives the other modules of the views.
- **Why no version is reported.** P8 takes the versions by the rule of
  SPEC-0010, P5, and does not word a control plane that reports none. The
  tooltip says why as that of a MachineDeployment and of a pool does (SPEC-0009,
  "Notes and deviations"), by `status.replicas`: "not written yet" while that
  count is not written; at 0, "no Machine reports a version", or "no replica
  reports a version", in the word of the counters; and past 0, "status.versions
  is not written".
- **The sentences that the spec describes and does not word.** They are in
  `CONTROL_PLANE_WORDS` of `src/common/views/words.ts`. In the tooltip of the
  Cluster cell (P2): "No Cluster that the view read in the namespace <namespace>
  names this control plane.", "The name <name> is that of its label
  cluster.x-k8s.io/cluster-name." and "Other Clusters name this control plane
  too: <names>.". In that of Initialized for an object with no status: "no
  status yet". In that of the Condition: "Issues", before the types of the
  issues (P9), and "No health: the <Kind> is deleting" for a control plane that
  is deleting.
- **The sentences of the minimal details**, beside the three of P7 on an address
  that names none, are in the module of the drawer,
  `src/renderer/details/control-plane-details-drawer.tsx`. For a namespace
  outside the filter: "The namespace <namespace> is not selected in the
  namespace filter, so the page has not read it.". For a load that failed: "The
  <kinds> of the namespace <namespace> could not be read, and are held back
  until a load of them ends well.", and for the Clusters ", which name the
  control planes of other providers," after the namespace. For a cluster that
  does not serve the KubeadmControlPlanes at `v1beta2`: "This cluster serves no
  KubeadmControlPlane at controlplane.cluster.x-k8s.io/v1beta2.". For a kind
  whose definition could not be read, or that is not served: "The <Kind> <name>
  of the namespace <namespace>, which a Cluster names as its control plane,
  could not be read.", then the message of the answer, where there is one, and
  why. For a control plane that leaves while its details are open: "This <Kind>
  is not there any more: what it showed is kept until the details close.", or,
  when its Cluster stops naming it, "No Cluster that the view read names this
  <Kind> any more: what it showed is kept until the details close.". The
  sentence on a load that failed is said unless the store of the kind holds an
  object of the namespace and the page counts the namespace as loaded, which
  together prove that it was read: the details then say which of the cases of P7
  the address is. The store of the host keeps the objects of a namespace that
  the filter drops, so the details of a control plane of such a namespace say
  that sentence while a hold over it lasts, until the next load of the kind
  ends, and then that the namespace is not selected. The sentence on a cluster
  that does not serve the KubeadmControlPlanes is said also when the definitions
  could not be read, as the page says of the Clusters then (SPEC-0004, P20): the
  host registers the kinds that the discovery of the cluster lists.
- **A Cluster whose reference names another kind of Cluster API.** The API
  server takes any kind in `spec.controlPlaneRef` of a Cluster: the definition
  asks for a kind, a name and a group of a valid form, and the webhook for this
  reference, that of the infrastructure or a topology to be set
  (cluster-api:api/core/v1beta2/common_types.go:391-417,
  core/webhooks/admission/cluster.go:183-192). So a Cluster can name a
  KubeadmControlPlaneTemplate or a KubeadmConfig there. This page takes no kind
  of Cluster API from a reference but the KubeadmControlPlane, and so lists
  neither: the list of the templates is the one that "Safety" allows in no view,
  and that of the KubeadmConfigs is the tree's alone. P7 says that no Cluster
  names a template as its control plane; of an object that one does name so, the
  details say: "The address names no control plane: a Cluster of the namespace
  <namespace> names <Kind> <name> as its control plane, but a <Kind> is none, so
  the page does not read it.". The views of M1 and the page of the Machines
  follow the reference whatever its kind: a point for the review of M2, whether
  they leave these kinds out too.
  Answered on 2026-12-27 by SPEC-0004, "Notes and deviations": they do, whoever
  names them.
- **The check of Safety.** The rule that keeps the KubeadmConfigs to the tree
  covers the module of this page, that of its drawer and `controlPlanePageKinds`
  of `src/renderer/reads/page-stores.ts`, as it covers those of the Machines and
  of the MachinePools. The rule on the KubeadmControlPlaneTemplates comes with
  the eighth pull request ("Pull requests"); until then the unit cases of the
  reads and of the page hold that the page builds no store of the kind, also
  when a Cluster names a template as its control plane.
- **Cases that "Tests" does not give this pull request.** The marked texts of
  "Safety", the content of a file, the hash of a password and a command, have
  their case here too, in `src/renderer/pages/control-planes-page.test.tsx`: the
  list, its tooltips, its search and the metadata of the minimal details already
  show an object that holds them, and the annotation of `kubectl apply` that
  copies them. The case over the sections comes with the sections. The same file
  holds that an error in the details leaves the list, and that the tone of a row
  turns at the time that its result names.
- **What was not run.** The two sessions that this pull request changes, the
  six children of the root entry and the Custom Resources tree with no entry for
  the KubeadmControlPlanes, were type-checked and not run in Freelens before the
  pull request: the integration workflow runs both in its short scope, on every
  pull request (TESTING.md, "What a pull request runs").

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
details read through stores of their own (P15) are expected to say it in their
Status, as those of a Machine do (SPEC-0004 and SPEC-0008, "Notes and
deviations"). The drawer of the first pull request shows a control plane as it
was last read and says nothing of the reload itself, as that of the first pull
request of SPEC-0010 did (SPEC-0010, "Notes and deviations"): it opens over the
page alone and shows none outside the namespaces of the filter, which the notice
of the page covers. The error boundary of a section is the one of the host, with
a string as its key, that of this drawer with the address of the control plane,
and the session with the real project runs on 2.2.0 (SPEC-0001 and SPEC-0002,
"Notes and deviations"). The other sentences of this spec stay as approved.

The third pull request, the shared sections of a KubeadmControlPlane. Decided
while implementing under the delegation for M2, on 2026-12-26:

- **The templates that the page reads.** They are those that the
  KubeadmControlPlanes name; those of the control planes of the other providers
  came with the pull request that shows them (P14). The notice of a kind of
  template that was refused says nothing more than the read, as that of the
  MachineDeployments, since no cell rests on it: the row Infrastructure says
  why it opens nothing.
- **The templates and the budget of the watches.** Their kinds are the last in
  the order in which the page follows its kinds, since no cell of the list shows
  a template, and each counts as one kind more: a page with one kind of template
  and no control plane of another provider follows its five kinds in 40
  namespaces chosen one by one, where it followed four in 50. They are the kinds
  that the KubeadmControlPlanes of the namespaces that the page loaded name, as
  those of the other providers are the ones that the Clusters of those
  namespaces name: past the budget a store holds the objects of every namespace,
  and a kind that one outside the filter alone names would be read for no row,
  and could keep the page past the budget by itself. One function gives a page
  the objects of a store that it loaded, `loadedOf` of
  `src/renderer/pages/kind-list.tsx`.
- **The events of a KubeadmControlPlane, in both places.** They stay around the
  sections of this pull request (SPEC-0017, P1): the line of the newest Warning
  first, above the metadata, and the section Events last, after the conditions.
  The drawer of the page and the details of a node of the tree each hold them,
  once, and `KubeadmControlPlaneSections`, which both share, draws neither.
- **Made from is text in every place until the eighth pull request.** Its
  tooltip gives the group of the template and, in the tree, says that the
  template is no node of this tree. That it opens from the details of the
  control plane on the page (P5) is not said yet, since no button there opens it
  before that pull request.
- **The names of Machines.** On the page, the Machines that a message names are
  text until the fourth pull request gives them their targets (P11); in the tree
  they select their nodes, as before.
- **The Cluster of the control plane, in the tree.** It is the root of the tree
  when the root names the control plane (P2). For a control plane that the tree
  holds by its label alone, as under Other objects, there is none, as on the
  page, and where the topology would say who sets the replicas the row Desired
  says "Not read." with why. The tree looks at its root alone: it does
  not say the other Clusters that name the control plane, and for one that
  another Cluster names it says that none does. The status of such a control
  plane stays the one that the tree computes for its node, with its root as the
  Cluster and without its Machines, while the page computes it with its Machines
  and with no Cluster, so the two can differ.
- **The other Clusters, in the details.** That other Clusters name the control
  plane too, with their names, is a line under the name of the Cluster, and not
  its tooltip (P2), as the other reasons in the details are.
- **The format of Reported.** Each version reads "v1.36.4: 2 Machines", as the
  module of SPEC-0010, P2 writes it for every kind. `status.version`, with the
  label "deprecated", is a row of that module too, which the details of the
  other providers show.
- **The readiness gates.** The module hides the row of a field that the template
  does not set (SPEC-0010, P2), so the words on the four or six gates that the
  control plane adds show only beside gates of the template.
- **The words on the grace period.** They stand under the mark "Workload cluster
  unreachable" of a KubeadmControlPlane alone: the details of a control plane of
  another provider keep their Status as it was.
- **The row Infrastructure.** In the tree, a template that could not be read,
  or that is not found, is still a button: the tree holds a node for the
  reference (SPEC-0005, P12), and the details of that node say why. On the page
  it is text with why. A control plane that names no template has no such row,
  or N/A in it while `ScalingUp` is `False` and has a message, which shows
  under it.
- **A control plane that is gone.** The drawer keeps the sections that it last
  computed, inside its error boundary.
- **The error boundaries of the drawer.** The metadata of a KubeadmControlPlane
  has one of its own, as each section has. The details are computed inside that
  of the drawer, whose key is the address: an error there shows the error view
  in the place of the whole content, until the details open on another address
  or open again. The metadata and the Status of a control plane of another
  provider stayed under that one alone in this pull request; since that of P14
  each section has its own there too.
- **The pass.** The walk waits, on the node of a KubeadmControlPlane, for the
  section Template, which every one has, with the row of its kubeadm
  configuration. The entries of the page and of its details come with the ninth
  pull request, so the views that the catalog lists as pending are the same.
- **What was not run.** The session of the tree, which reads the sections in the
  details of the node and follows the button of the infrastructure template, and
  the walk of the pass were not run in Freelens before the pull request. The
  session with the real project reads the summary of those details from the
  Status section, where it was, and did not change.

The fourth pull request, the Members of a KubeadmControlPlane and the references
to a control plane. Decided while implementing under the delegation for M2, on
2026-12-26:

- **No Machine.** "0 Machines" is text, with no button, since the page of the
  Machines would open with no row. It is no error, and the rows etcd and
  Components stay.
- **Machines that are not read.** The rows etcd and Components stay, since they
  are conditions of the control plane; the row Machines says why, with the
  permission after a refusal, and there is no table.
- **Not managed, with a condition.** When no Machine carries a readiness gate of
  etcd and the control plane still holds `EtcdClusterHealthy`, the row says "not
  managed by this control plane" first and the condition after it, and the two
  columns of etcd stay out.
- **The order.** The creations are compared as instants, and two Machines
  created in the same second go by a plain comparison of their names. A Machine
  with no `creationTimestamp` that can be read comes last.
- **The results of the tree.** In the details of a node, each member takes the
  result that the tree computed for the node of its Machine, so that the member
  and its row agree; on the page the model answers for the Machine, as on the
  page of the Machines. The view evaluates the model again at the earliest time
  that a result of a member names too. A Machine that has no node in the tree
  takes the answer of the model there as well. Where the host does not follow
  the controllers and reads them once, the time of that read in the health of a
  member is the one of the row of its control plane.
- **What the table gives up.** The steps of P10 are a pure function of the width
  of the box, of the members and of the columns that show, `member-columns.ts`,
  which a `ResizeObserver` on the box feeds: a container query would not give
  their order as data, which the unit cases read. Each column is as wide as the
  widest mark that it holds at that moment asks for, and the State column as the
  most activities that one member shows, so the floor changes with what the
  members say: it is a number of each table, and not one number. With a box that
  was not measured, as in the unit cases, no step is taken. The last step takes
  the health out of the State cells that show an activity alone: a cell with none
  keeps it, or it would be empty.
- **What the rows etcd and Components show more.** The time since the last
  transition of the condition and the mark "older generation", as the section
  Conditions shows them for the same condition: P10 names its weight, its reason
  and its message.
- **An error in a section that draws the Machines.** The error boundary of the
  Members is keyed by the version of the control plane and by those of the
  Machines of the table, in the place of the first alone (P5): the section draws
  a row for each Machine, and a Machine changes, or goes, while its control
  plane does not. Those of the Rollout, of the Remediation and of the
  Certificates, which draw some of the Machines too, have the same key.
- **The box and the keyboard.** The box of the table is a stop of Tab only under
  the floor, when it can scroll.
- **The names.** On the page, a Machine named in a message is a button once the
  page has read the Machines of the namespace and holds it; while they load, or
  when they were not read, the name is text, also when some of them are there
  already. No issue of a KubeadmControlPlane names a Machine as its subject, so
  the issues gain no door. No panel of the control planes is registered yet, so
  the count and the names have the doors of the page and of the tree alone. In
  the tree the count is text, as the other counts of a node are (SPEC-0009, P7).
- **A control plane that is gone.** The Members are part of the details that the
  drawer keeps, so they stay as they were last shown.
- **A kind of another provider in `owner`.** It is taken when a Cluster of any
  namespace that the page read names it, and refused only when the page read the
  Clusters of the namespace of the value and no Cluster read names it: until
  then the value is an owner, so that a page that opens on such an address does
  not say, while the Clusters load, that it names none. A kind of the group
  `cluster.x-k8s.io` is of no provider, so it is refused at once. The words of a
  refusal list the kinds of the table and then "and the control planes that the
  Clusters read name".
- **The owner that is a control plane.** It is one that the view read and whose
  group is not `cluster.x-k8s.io`. An owner that was not read stays text, with
  why.
- **One count.** The count of the Machines of a MachinePool (SPEC-0010, P9) and
  that of a control plane are one function and one component, and so are the
  words for a namespace that is not selected. What a pool says of its provider
  stays in the details of the pool.
- **One lookup of the members.** The Members, the Rollout, the Remediation and
  the Certificates take the Machines of the control plane, in the order of the
  table, and the result of the model for each, from one function,
  `memberResultsOf` of `src/common/views/control-plane-members.ts`, called once
  for the details. How Machines that were not read are said is one function too,
  `unreadMachines` of `src/common/views/machine-counts.ts`, for the count, for
  the rows of those sections and for a MachinePool.
- **The name of a Machine.** It gives way from its middle, and not from its end,
  as P10 said first: the names of the Machines of one control plane differ in
  their last part alone, so each row of a table that cut them at the end read
  the same. What follows the last hyphen is never cut, and an ellipsis stands
  for what comes before it, for the whole of it at the step of the name. An end
  of more than ten letters, or a name with no hyphen, keeps its last ten, so
  that no name makes the floor wide. The button and the tooltip say the whole
  name.
- **The widths and the floor.** Measured in Freelens 2.2.0 on the 25 control
  planes of the fixtures that had the table then, with the drawer as it opens,
  725 px, where the box of the table is 661 px wide: the drawer less its padding
  and its scrollbar. In the font of the drawer, 14 px, seven of the tables
  scrolled sideways as the details opened, those of a first provisioning, of a
  scale up and of an upgrade among them, which P10 excludes. The widest would
  still ask for about 717 px of the box with every column as wide as its
  letters: a member that provisions has five conditions `Unknown` and an
  activity with its time, beside one that is Not up to date. So the table is in
  the small font of the host, 12 px, with its marks, while the rows etcd,
  Components and Machines above it keep the font of the drawer. Measured again
  in that font, on the 26 control planes that have the table now, none scrolls
  as the details open.
- **The numbers of the widths.** They come from the measure in the small font
  and from the font that the host bundles, Roboto: a word is as wide as its
  letters, never less than it was measured and at most half a pixel more. A mark
  adds 14.8 px to its word in any font, since the padding that the host gives a
  badge does not follow the font of its text. A time has the room of `7h59m`,
  the longest that the host writes in its compact form, so that a column stands
  still as time passes. With them no table of the fixtures scrolls in the drawer
  as it opens, which a unit case holds for every one of them, over the 660 px of
  the box, and these are the steps that each has taken there, the same in
  Freelens:

  | Control planes of the sets                                                                          | Steps taken at 725 px                 | Floor of the box |
  | --------------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------- |
  | The 13 whose one member is healthy and does nothing                                                 | None: the reasons show too            | 323 to 338 px    |
  | `control-plane-external-etcd`, with no column of etcd                                               | None                                  | 261 px           |
  | `paused`, `machine-states`, `machine-pools`, `machine-pool-states`, `machine-pool-without-machines` | The reasons                           | 367 to 398 px    |
  | `control-plane-single`, `scaling-up`                                                                | The reasons, the version and the name | 567 and 573 px   |
  | `provisioning`, `control-plane-remediating`, `scaling-up-held`, `upgrading`, `topology-pending`     | All four                              | 573 to 636 px    |

  The three sets of the MachinePools asked for 404 px until they were captured,
  or written, again at `v1.15.1` of Cluster API (SPEC-0002, "Notes and
  deviations"), which gave their Machine a name with a narrower end; the steps
  are the same.

  The widest floor, that of `topology-pending`, is 701 px of the drawer, under
  the 725 px of P10. At 725 px its columns ask for 49 px for the Machine, 98 px
  for the Version, 129 px for the State and 72 px for each condition, and those
  of `healthy`, with nothing given up, for 104 px, 54 px, 63 px and 83 px; what
  the box has left goes to the columns.
- **What a cell leaves to its text.** Each table was looked at in the narrowest
  box of each set of steps too, where the columns have nothing over: every mark,
  every activity and the end of every name are whole there, and so is a reason
  no longer than `Running`, while a longer one gives way with an ellipsis. It
  was not so at first. The host puts an empty element after the parts of a badge
  that has a tooltip, as each cell of marks is, and the gap that parted the
  parts of the cell stood before that one too: with no room for it, `Running`
  lost its last letters in the 13 tables of the first row. The text has a margin
  of its own in the place of the gap. A unit test has no layout to show it, so
  one holds the rule of the stylesheet.
- **The floor in the session.** Since each table has its own floor, the session
  of the ninth pull request reads it from the attribute `data-floor` of the box,
  in pixels of the box, and gives the drawer that width and 65 px more. The
  steps taken are in `data-steps`.
- **The pass.** The walk judges the word `control-plane` and waits, on the node
  of a KubeadmControlPlane, for the section Members too. The entries of the page
  and of its details come with the ninth pull request, so the views that the
  catalog lists as pending are the same.
- **What was not run.** The session of the Machines, which reads the button of
  the owner of a control plane Machine, that of the tree, which waits for the
  section Members, and the walk of the pass were not run in Freelens before the
  pull request. What was looked at there, in a session made for it and not kept,
  is the table in the widths above, the tooltips of its cells, what the name of
  a Machine and the count open on the page, the way back from that Machine to
  its control plane, and the section in the tree.

The fifth pull request, the Rollout, the Remediation and the Certificates.
Decided while implementing under the delegation for M2, on 2026-12-26:

- **The names of the members.** Each opens what a Machine that a message names
  opens in the same place: its details from the page (P11), and its node in the
  tree. The label of each says what it opens, "Open Machine <name>" ("Keyboard
  and focus").
- **The Machines that are not read.** The rows Not up to date and Pending are
  hidden when no member has one, which only a read can tell. While the Machines
  load, each shows the spinner, and where they are not read, it says why, with
  the message of the cluster and the permission. The settings, the counter Up to
  date and the last remediation rest on the control plane alone, and stay.
- **A member that is deleting.** Every remediation under way looks so: the
  control plane deletes the Machine and then writes its `OwnerRemediated`
  `False` with `MachineDeleting` and "Machine is deleting"
  (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/remediation.go:340-366).
  The model gives an object that is deleting its deletion alone, and no activity
  Remediating, so the Progressing that SPEC-0003, P21 has for that reason is not
  reached by such a Machine. The row under Pending shows the reason and the
  message, with no mark of state: the view makes none of its own (SPEC-0003,
  "How a view uses it").
- **A strategy that is not written.** Without a type the row Strategy reads N/A
  with "not set", and a surge that is not set reads "max surge N/A" beside its
  type, with "not set" too. The webhook of the project writes the type, and a
  surge of 1 where none is set: the view does not make them up for an object
  that has neither.
- **A number that is missing in Up to date.** The tooltip says why before what
  the row means: "not written yet" for the counter, of the status, and "not set"
  for the desired Machines, of the spec.
- **The time of the last remediation.** The row reads "<machine>, <instant>,
  <duration>", with no "since": a remediation is one event, and no state that
  lasts. The duration is the one of the host, which runs on after the control
  plane is gone, as those of the section Status do: how long ago the event was
  stays true.
- **A retry period of 0.** It has the tooltip of one that is unset, since a
  retry starts at once with both.
- **The format of a period.** One that is written shows as the host writes a
  duration, so 3600 seconds read "60m", while the default, which P12 words,
  reads "1h, the default of the controller".
- **Up to date with one Machine.** The row reads "1 of 1 Machines": P12 gives
  one form, and the view adds no singular.
- **The Certificates with no member.** The section shows the threshold alone. A
  member that reports no date, or a date that is no time, comes after the
  others, and two of one instant are in the order of their names. While the
  Machines load, or when they are not read, one row stands in the place of the
  members, "Expiry", the label of that row in the details of a Machine.
- **The name of a member in the Certificates.** It is the label of its row, in
  the column of the labels, and wraps there: a style of its own lets a long name
  break and keeps the lines of its button at the start. In the three sections
  the name of a Machine, a button or text, has a chance to break between its
  words, from the component that gives it to the label of a condition
  (SPEC-0004, "Notes and deviations"), `Breakable`; the label of the button says
  it whole.
- **The certificates in one place.** The threshold of a KubeadmControlPlane and
  the expiry with its tone and its reasons left the module of the details of a
  Machine for one that the two details share (SPEC-0008, P5). The sections of a
  Machine did not change.
- **The Machines of a namespace outside the filter.** The words that the details
  of a MachinePool had for them are now those of every kind with replicas
  (SPEC-0010, P2), and these sections say them too.
- **The members and the budget of the watches.** Past the budget the stores of
  the page hold the Machines and the MachineHealthChecks of every namespace
  (SPEC-0004, P19). The sections take both from the index of the context of the
  model, as the rows of the list do, which holds the objects of the namespaces
  that the page loaded and no other. So a Machine of another namespace is no
  member, whatever its name and that of its control plane. Until the page loaded
  the Machines, the rows of the members wait with the spinner, and until it
  loaded the MachineHealthChecks so does the state of a pending remediation,
  though the stores hold the objects from an earlier load.
- **The instant of the rollout in one place.** Whether `spec.rollout.after` has
  passed, with the instant while it is still to come, for the clock, is a
  function of the module of the kinds with replicas, `rolloutAfterOf` of
  `src/common/views/replica-sections.ts`, since a MachineDeployment has the same
  row (SPEC-0009, P9). The words of the row stay with each kind.
- **A value of a wrong type.** A period, a count or a strategy whose type is not
  that of the definition reads as one that is not set, and a counter as N/A. A
  max retry or a max surge shows as written when it is a number or a text.
- **The clock.** The details are drawn again at the earliest instant at which
  the model says that the result of the control plane or of a member changes, or
  at `spec.rollout.after`. The time left of the certificates and its tone follow
  the tick of half a minute, as in the details of a Machine. A control plane
  that is gone has no clock: its time left stays at the instant at which the
  sections were computed last.
- **The unit cases of these sections.** They are beside their modules, in files
  that "Tests" does not name: `control-plane-rollout.test.ts` and
  `certificates.test.ts` for the data, `control-plane-rollout.test.tsx` and
  `certificates.test.tsx` for the components.
- **What was not run.** The session of the tree, which now also waits for the
  three sections and selects the node of a member from the Certificates, and
  the walk of the pass were not run in Freelens before the pull request. Nor
  were the sections looked at there: how a long name of a member wraps in the
  column of the labels was not seen.

The eighth pull request, the details of a KubeadmControlPlaneTemplate. It comes
before the sixth and the seventh, of which it needs nothing. Decided while
implementing under the delegation for M2, on 2026-12-26:

- **No class of an API or of a store.** The model of the kind has neither,
  unlike those of its neighbours: nothing could then build a store of it. The
  read takes the API that the host registers for the kind, and of it the `get`
  alone.
- **The label of the threshold.** P13 puts the threshold of the certificates in
  the Rollout and gives it no label. The row reads "Certificates threshold",
  since "Threshold", the label of P12, stands in a section Certificates that a
  template does not have.
- **An answer with no object** is a read that failed, "The answer of the cluster
  holds no object.", and not a template that is not found: the two sentences of
  P7 are for an answer 404 alone, told by its code and never by its text.
- **The message of a read that failed** ends where it begins to quote an object
  as JSON. The client of the host puts the whole answer in the error of a GET of
  one object that is answered with a list
  (`packages/utility-features/kube-api/src/kube-api.ts:778-780` of Freelens
  2.2.0), and the answer can hold the kubeadm configuration in clear (P4).
- **A template that a Cluster names as its control plane** opens its own
  details. The address of a template is told by its group and its kind before
  the Clusters are looked at, so the sentence of the second pull request on a
  kind of Cluster API that is no control plane stays for the others, as a
  KubeadmConfig.
- **The filter of namespaces** does not hold these details back: the template is
  read by its name in the namespace of its address, whatever the filter selects.
- **A cluster that does not serve the kubeadm control planes at `v1beta2`** has
  the words of a KubeadmControlPlane there, with the kind of the address, and no
  request leaves.
- **Why Made from is text on the page** is one of two things. The template is in
  the namespace of the class of the Cluster, which the view does not know while
  it does not know the Cluster; or the Cluster names no class. The namespace of
  the control plane is never taken in its place. A template of another kind, or
  of another group, is text with its group alone.
- **Made from in the tree** says where the template opens, in its tooltip, when
  the page would open it: "It opens from the details of the control plane on the
  page "Control Planes".". It is text there, as P5 asks.
- **The limits of the deletion that are not set** have no row, as in the details
  of a class: what holds then is decided by a control plane, and a template is
  none.
- **A setting of 0** is one that the template sets: Max retries, Retry period
  and Min healthy period show it, and read "not set" only while the field is
  missing.
- **The owner that is a class** is one of the kind ClusterClass in the group
  `cluster.x-k8s.io`, at any version. The label of its button is "Open
  ClusterClass <name>".
- **The focus.** Closing these details gives it to no row: a template is none of
  the list.
- **An answer that comes after the details closed** changes no view and is kept
  nowhere. The `get` is not aborted: the API of the host gives the extension no
  way to end one that is under way.
- **The button of a template in one place.** The row Made from and the reference
  of a class draw the same component, `TemplateButton` of
  `src/renderer/details/template-door.tsx`, with the label "Open
  KubeadmControlPlaneTemplate <name>". The reference of a class keeps its
  `apiVersion` in the tooltip, as written.
- **The check of Safety** tells the kind by the names of its store, of its API
  and of its plural, and by the import of its model and what asks the host for
  its API, which the module of the read alone may have. That the one `get`
  leaves only while the details are open is for the unit cases of the read and
  of the drawer, since the code does not tell it. In the module of the read no
  code names a list, a watch, a subscription or a load, called after a dot or
  not. A kind that another module would put together from pieces of text passes
  the check.
- **The notes of the settings that are set.** P13 gives a tooltip to a field that
  is not set alone. Beside a type, the max surge keeps the note of P12, also
  when it reads "max surge not set"; a retry period of 0, a min healthy period
  that is set, Rollout after and Machine names keep theirs. The type, Max
  retries, another retry period and a threshold that are set have none.
- **The Status of a template that is deleting** shows the activity first, then
  the words that the kind has no status.
- **While the host has no API of the kind yet**, the details show the spinner,
  and the one `get` leaves as the host registers it. Closed before that, they
  send nothing.
- **The words of a refusal and of a failure** share their sentence and their test
  id, `capi-details-unread`. The permission is under a refusal alone.
- **The fixtures.** `control-plane-remediating`, which came after P13 was
  written, sets a strategy and a retry period on its template, so
  `machine-states` is no longer the one set whose template sets a row. The unit
  case over the sets compares each field with what the file holds, with no
  list of sets that set one.
- **Where the unit cases are.** The button of the reference of a class is drawn by
  a component, so its cases are in
  `src/renderer/details/cluster-class-details.test.tsx`, and not in the test of
  the functions of the view that "Pull requests" names. Those of the details of
  a template, its owner, the time of the read and the marked texts among them,
  are in `src/renderer/details/control-plane-template-details.test.tsx` and
  `control-plane-template-details-drawer.test.tsx`, and not in
  `control-plane-details.test.tsx`; those of its one `get` are in
  `src/renderer/reads/control-plane-template-read.test.ts`, and not in
  `cluster-namespace-read.test.tsx`: the details and the read of a template have
  modules of their own.
- **The managed fields.** The metadata of the host open each entry of the managed
  fields to the names of its fields
  (`packages/core/src/renderer/components/kube-object-meta/kube-object-meta.tsx`
  of Freelens 2.2.0), and the API server names an entry of a list by the keys of
  that list. The extra arguments of kubeadm are keyed by their name and their
  value (api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:242-244, 411-413,
  534-536), so those names hold free text of the kubeadm configuration, which P4
  shows nowhere. The details of the four kinds that hold it, the KubeadmConfig
  and its template in the tree and the KubeadmControlPlane and its template in
  every view of the extension, show who wrote the object and never the fields,
  and say so. It departs from SPEC-0004, P32 for these kinds, as SPEC-0005, P20
  does for the annotations. One row draws the managed fields for every view,
  which the check of Safety asserts: one module names the component of the host
  that opens them, `KubeObjectMeta`, and asks it for them once. In the
  definitions of Cluster API v1.14 and v1.15 no other kind has a list keyed by a
  value. An object of another provider keeps the managed fields of the host.
- **The walk of the pass** already meets the button of a class: it follows the
  references of the class of `healthy`, in its details and in its panel in the
  details of the host, and those of the class of the demo. The title of the
  details of a template comes from their address, before the answer to their
  `get`, so the walk waits until they show the template or say why not, and
  fails when they do neither (`readsAsItOpens` of
  `e2e/scripts/pre-review-checks.mts`). A template that could not be read fails
  it as one that is not found does.
- **What was looked at, and what was not run.** The details were looked at in
  Freelens v2.2.0 on the definitions, dark and light, 1280 and 1024 px wide: a
  template that sets its rollout and its remediation, one that sets neither, one
  that is not found, and the row that opens a template in the details of a class
  and in those of a control plane. The sessions in Freelens, whose cases of this
  view come with the ninth pull request, were not run. An answer 404 is an error
  of the console of Chromium, which a session that opens the address of a
  template that is gone must expect, as "Tests" says.

The sixth pull request, the details of a KubeadmControlPlane outside the
namespaces of the filter and its panel in the details of the host. Decided while
implementing under the delegation for M2, on 2026-12-26:

- **A KubeadmControlPlane that the page reads and does not follow.** P15 names
  the namespaces that the filter does not select. The details have stores of
  their own also when the page reads the namespace with a kind that the host
  read once and does not follow, as those of a MachineDeployment do (SPEC-0009,
  P13; SPEC-0004, P19, P34). Past the budget of the watches, with every kind of
  the page followed, they stay with the reads of the page.
- **An address of another provider.** Outside the namespaces of the filter it
  kept, in this pull request, the words of the first, for a namespace that is
  not selected, and nothing was read for it. The pull request of P14 gave it
  stores of its own and took those words away. Which kinds each address reads is
  one function, `controlPlaneViewKindsOf` of
  `src/renderer/reads/cluster-namespace-read.ts`.
- **The Cluster of such a view.** The stores hold every Cluster of the
  namespace, and the view finds among them the one whose reference names the
  control plane (P2). It takes none from a name: a Cluster that has the name of
  the control plane and names another gives it nothing, and nothing that this
  Cluster names is read.
- **The template that it was made from.** The row Made from has the button of
  P13 over stores of their own and in the panel too. The Cluster that names the
  control plane, which these stores hold, tells the namespace of its class,
  which is that of the template; while the Clusters of the namespace cannot be
  read, the row is text and says why. The button opens the template on the page
  of the control planes, from the panel too, and its address is told before the
  page asks whether it reads that namespace, so the details of a template never
  have the stores of a control plane.
- **A read that failed.** Over stores of its own, and in the panel, a
  KubeadmControlPlane that could not be read says so with the message and the
  permission, in the words of the views of one object, since no list above says
  it; over the reads of the page the words stay those of the drawer, whose list
  has the permission in its notice. A refresh that failed while the store keeps
  the control plane is said in the Status of the view with stores of its own and
  of the panel, and not in the drawer over the reads of the page, whose list
  says it.
- **A filter that drops the namespace while the details are open.** They load
  again through stores of their own: the spinner, then the control plane.
  Nothing passes from one read to the other, as for the other kinds, and the
  details never say in between that the control plane is gone.
- **The first render of the page.** The page knows its filter there already,
  since its reads take the namespaces of the frame as they are made: the drawer
  builds no stores of its own for a namespace that the page is about to read.
- **The panel shows its own object.** It takes the namespace and the name from
  the object that the host hands it, and shows the control plane of its reads:
  those of the page of the control planes while that page is mounted, reads the
  namespace and follows every kind, and stores of its own otherwise. When its
  namespace, which was read, does not hold the object, and the panel showed
  nothing before, it says "No KubeadmControlPlane <namespace>/<name> is in the
  namespace <namespace>, which was read.", as the panels of the other kinds do:
  the sentence of P7 is on the address of the page, and the panel has none. It
  is registered between that of the MachinePools and that of the
  ClusterClasses, the order of the sidebar.
- **An error in the panel.** The panel has one error boundary around its whole
  content, inside the one that the host puts around the registration, and its
  key is the address of the control plane, so that the error of one is gone when
  the panel shows the next. Each section keeps its own inside it (P5).
- **The clock of the row.** The view with stores of its own, and the panel,
  compute the row of the control plane above the body that draws the sections.
  So they follow the time at which the row changes themselves, beside the clock
  of the details, or the tone of the row would stay as it was until another
  read.
- **The page publishes its reads.** A view of one Cluster knows the reads of a
  list of Clusters by the members that they do not have, so it now leaves out
  those of the page of the control planes too, which hold no MachineDeployment
  and no infrastructure cluster (`isSourceOfClusters` of
  `src/renderer/details/cluster-details-v1beta2.tsx`).
- **One module for the drawer, the view and the panel.** All three are in
  `src/renderer/details/control-plane-details-drawer.tsx`: the drawer mounts the
  view with stores of its own, and that view draws the body of the drawer, so
  two modules would import each other.
- **The watches of such a view.** They are not counted in the budget of the
  watches of the page (SPEC-0004, P19), as for the other kinds: while the
  details are open there is one for each kind that they read, five with that of
  the infrastructure template, beside that of the events in the drawer.
- **The check of Safety.** The case of `src/renderer/read-only.test.ts` for the
  control planes covers the kinds and the references of the new read, and now
  refuses, in every module that it covers, a list of the KubeadmConfigTemplates
  beside one of the KubeadmConfigs (P13).
- **What was looked at, and what waits for the sessions.** The details of a
  control plane outside the filter, one that is not found and one of another
  provider there, the row that opens the details from those of its Cluster, and
  the panel, alone and over the page of the control planes, were looked at in
  Freelens v2.2.0 on the definitions, dark and light, 1280 and 1024 px wide. The
  table of the Members is as wide in the drawer of the host as in that of the
  extension, 661 px, and nothing scrolls sideways. The panel is among the
  pending registrations until the ninth pull request, which brings the sessions.
  The refusals that the stores of these details meet for a user with few
  permissions wait for the restricted session of the ninth.

The seventh pull request, the details of a control plane of another provider,
its reads outside the namespaces of the filter, the TenantControlPlanes of the
page and the parameter `cluster`. It landed after the eighth. Decided while
implementing under the delegation for M2, on 2026-12-26:

- **Two modules beside the shared ones.** The sections are
  `other-control-plane-details` of `src/common/views/` and of
  `src/renderer/details/`, as those of a KubeadmControlPlaneTemplate have
  theirs. What a KubeadmControlPlane says of the same fact, its Cluster, its
  topology, its counters, its versions, its conditions, is one function, which
  both call.
- **Kind** reads the kind and its group in one text, "KamajiControlPlane of
  controlplane.cluster.x-k8s.io".
- **The tooltips of the counters.** A counter has none: the contract says no
  more than its label, and the words of a KubeadmControlPlane speak of Machines,
  which such a control plane may not have. Available at the contract `v1beta1`
  alone says that it is computed, from the desired and the unavailable.
- **The node in the tree.** The sections take the place of the facts of the
  node, as for a KubeadmControlPlane, with the rows of the Place that are its
  own first. The fact "Ready by its contract" goes: Initialized says the field
  of the contract. The version of the contract is that of the kind read,
  `v1beta2` when it is not known.
- **The version that is deprecated.** It alone names its field,
  "(status.version)", after it (SPEC-0028, P11).
- **Outside the filter, the Clusters first.** P15 asks nothing more than the
  Clusters when none names the object. The Machines and the health checks wait
  too, and no definition is asked for, until one names it; a kind of Cluster API
  that a Cluster names there is never read. When the last Cluster that names it
  stops, every store but that of the Clusters ends, and the details keep what
  they showed.
- **The tenants of such a view** are read last, once the stores that follow the
  Clusters are there and loaded, as in the details of a Cluster, so that no
  section waits for them.
- **A kind that the page reads once and does not follow.** A control plane of
  another provider has stores of its own there too, as a KubeadmControlPlane
  has. So the state of the first pull request, a namespace that is not selected,
  has no way in, and its words are gone.
- **Whether the cluster serves the kind** is, for a view with stores of its own
  as for the page, whether its store is there. The read builds the store in the
  same change that resolves the kind, when the host has its API, and nothing
  renders between the two, so the details never say in between that the kind
  could not be read.
- **The Clusters that could not be read, outside the filter.** The details say
  that these, which name the control planes of other providers, could not be
  read, with the message and the permission: P7 has the words of the four
  addresses that open nothing, and none for a read that failed.
- **The Cluster of the filter.** The parameter `cluster` takes the Cluster of
  the row, the first by name of those that name the control plane (P2). Under
  the filter by a second Cluster that names it the list is empty, and a control
  plane that no Cluster read names is under no filter, whatever its label says.
- **The words under the filter.** While the Clusters of its namespace are held
  back, the words in the place of the rows name the Clusters, since they alone
  tell the control plane of one. With no row they are in the singular, "No
  control plane of <cluster> in <namespace>". When the kind that the Cluster
  names has no store, since the cluster does not serve it or its definition
  could not be read, they are the sentences that the details of that control
  plane have, and never that its objects are held back until a load ends well:
  no load of them is made.
- **The filter changes no store.** The page reads what it read without it, and
  the details of a control plane that it hides stay open. The notices over the
  list, whether the list is ready and the notice in the place of the rows follow
  every control plane that the page read; the count of the header alone follows
  the rows that the filter leaves.
- **No door.** The details of a Cluster have no button that opens the page with
  `cluster`, as "The page and its sidebar entry" says, so the parameter has no
  line among the doors of the other kinds. That section says that the reference
  of the control plane there opens its node in the tree: so it does for a
  KubeadmControlPlane, while that of another provider keeps its link to the
  details of the host (SPEC-0001, A6).
- **A template of a kind of Cluster API.** One that `spec.machineTemplate` of
  another provider names has no row Infrastructure and no read ("Safety").
- **The order of the kinds of the page.** The TenantControlPlanes are the last
  in the budget of the watches, after the templates, since no cell of the list
  shows either. With them the page has one kind more to follow, and meets its
  budget with fewer namespaces.
- **The sessions and the walk.** The row Tenant that `cluster-tree.tests.ts` and
  `clusters-kamaji.tests.ts` read at the node of the KamajiControlPlane is read
  in the Place of its new sections, and the walk of the pass waits there for the
  section Contract.
- **What no fixture proves.** No fixture holds a control plane of another
  provider with `spec.machineTemplate`, with `spec.replicas` and every counter
  missing, or at the contract `v1beta1`: made-up objects alone prove what the
  details show of those.
- **What was not run.** No session and no walk of the pass was run in Freelens
  before this pull request, and the new sections were not looked at there, in
  the two themes. The refusals that the stores of these details meet for a user
  with few permissions, those of the Clusters and of the tenants among them,
  wait for the restricted session of the ninth, with the walk of the page with
  `cluster`.

Decided while implementing the ninth pull request, the sessions, under the
delegation for M2 and not by the maintainer, each for the review of the
milestone:

- **The session shares an apply.** "In Freelens, on the definitions and the
  fixtures" and "Pull requests", 9, give it a step of its own after an apply of
  its own. It has the step, in the full scope of the integration workflow alone,
  and runs on the apply made for the session of the Machines, after that session
  and that of the MachinePools, as the session of the ClusterClasses does
  (SPEC-0012, "Notes and deviations"): the marks of an apply hold for 25
  minutes, and the session fails at its start when they are older. An apply took
  288 seconds in the full run of 2026-12-27, more than the cases of any of these
  sessions, and none of its cases needs a state as it is in its first minutes:
  `provisioning` and `deleting` are read inside those 25. It has a
  configuration, `vitest.integration-control-planes.config.ts`, and a script,
  `pnpm test:integration:control-planes`.
- **Its limit and that of the job.** The step has 600 seconds, as that of the
  session of the MachinePools, and took 34 to 63 in the full runs of 2026-12-28.
  The session of the ClusterClasses, which starts after it on the same apply,
  ends inside the 25 minutes by its limit when this one takes 120 seconds at
  most. The job of the full scope has 212 minutes, its eleven steps, that of the
  session of the providers of SPEC-0016 among them, with 180 of limits. The job
  took 37 of its 195 in that run.
- **The places of the walk** share 1160 seconds of its step, no longer 1100. The
  seconds of an entry of the two new places are estimates: the page at those of
  the page of the ClusterClasses, the details at those of the details of a
  Machine. With them, and with the two places of the providers, one and a half
  times what the entries take is more than the 1100 less the last 30. The last
  place still ends inside the 25 minutes of the apply: 319 seconds for the apply
  at most, 15 for the start and 1160 are 1494. That holds because three places
  are counted again, from what the same runs in CI measured and not from the
  largest rate of any: the page of the Clusters at 6.6 seconds for each of its
  five entries, the 28 that three of them took and a second and a half for each
  of the two under a chip, where 9.4 counted all five at the rate of those
  three; the page of the Machines at 13.1, the 73.5 of its five and 5 for the
  one under the chip of a control plane; and the panel in the details of the
  host at 9, the 61.4 of its seven and 10 for that of a KubeadmControlPlane,
  what each adds to what was measured being an estimate. With the seconds as
  they were, the places of the providers and of the control planes together
  asked for 1185, 19 more than the window leaves. Since the fifth pull request
  of SPEC-0013 the walk has two laps, each with a window of its own (SPEC-0013,
  "Notes and deviations"). Those of the demo share 1080
  seconds, no longer 1020, for the same reason: with the three entries of this
  spec and the three of SPEC-0016 a place ended before one and a half times what
  the entries up to it took at most. The step of the sessions of the real tier
  keeps its 40 minutes, of which the walk leaves 240 seconds at worst to the
  others.
- **A template in the walk** is under the place of the details of a control
  plane, since it opens in the same drawer. A template that is not there has no
  entry: its 404 is an error of the console, which an entry of the catalog has
  no way to expect, and the session proves it.
- **The control plane of the demo** is found by its Cluster, since its name has
  a new suffix in every demo.
- **The expected 404** is left out of the errors in a list of its own
  (`expectNotFound` and `notFoundLeftOut` of the session of the app), never
  among the refusals, so that a check of the refusals keeps its meaning. It must
  come from GETs alone, with no query, at the address of one object by its name,
  from the frame and on the page that the expectation names. The session checks
  that the frame sent the `get` once and that one 404 was left out for it: the
  read sends one for each opening (P15), also in `React.StrictMode`, which runs
  the effect that sends it twice. What the collector of the errors takes of the
  steps of a session, and which list each answer goes to, is a class of
  `expected-refusals.ts`, `ExpectedAnswers`, with unit cases.
- **The order of the sections** is read from the document, by the readers of
  `control-planes-page.ts`. The reader that the sessions share, `sectionTexts`
  of `list-page.ts`, gives the sections in the order in which it is asked for
  them, so the sessions before this one see a section that is missing and not
  one out of its place. It is left as it is here: a change of it changes what
  those sessions check, and needs a run of each. The place of the section
  Machines in the details of a control plane of another provider has no fixture,
  since the one KamajiControlPlane of the sets controls no Machine, so no case
  of the session holds it.
- **The templates of the KubeadmConfigs in the check of "Safety".** That section
  asks that no request lists the KubeadmConfigs or their templates: the tree
  lists both, so the check is on every request outside it
  (`kubeadmConfigurationRequests`), and `TEST_PLANT_KUBEADM_CONFIG_READ` lists
  both.
- **The entry of the sidebar in the walk.** "The pass of SPEC-0007" names it on
  the cluster of the definitions. The walk opens the sidebar on the demo cluster
  alone (SPEC-0007, P7), so the entry is there, as those of the views before it.
- **The numbers of the cases of the restricted identity** are 39 to 43: 34 to 38
  are left to the sessions of SPEC-0009, written at the same time, and the unit
  case that lets no number be left out names them until they come. Cases 39
  to 42, the Clusters, the KubeadmControlPlanes, the Machines and the `get` of
  the template refused, run after case 33 and before case 10. Case 43, the
  definition of the KamajiControlPlanes refused and then given, runs between
  cases 28 and 11, in the frame that may not list the definitions, and leaves
  the access that case 11 finds. They have one planted run,
  `TEST_PLANT_CONTROL_PLANES_GRANTED`. Their step keeps its 1380 seconds: it
  took 467 with 34 cases in the run of 2026-12-27, and five cases more add about
  60.
- **The versions in the check of "Safety".** The session writes the reason of
  one condition of the Machine of `control-plane-single` through the status
  subresource, and puts back the whole list of its conditions, since a merge
  patch replaces a list. So that Machine has another version at the end, which
  the check takes from the last write of the session; every other object keeps
  the one that it had.
- **The planted runs of the session** are six: `TEST_PLANT_WRITE`,
  `TEST_PLANT_SECRET_READ`, `TEST_PLANT_KUBEADM_CONFIG_READ`,
  `TEST_PLANT_V1BETA1_READ`, `TEST_PLANT_CONTROL_PLANE_TEMPLATE_LIST` and
  `TEST_PLANT_CONTROL_PLANE_TEMPLATE_ON_CLASSES`. The tree lists the
  KubeadmConfigs, so its window is left out of the check of these.
- **The Restricted case of the Machines**, 41, selects the namespace of `healthy`
  alone, so that the Activity of its one row is Unknown and nothing else is read
  beside it.
- **The one mark that may be cut** in the table of the Members is `stale`, once
  the last step, that of the health, is taken: the widths of the table leave its
  room out there (`src/common/views/member-columns.ts`). The session fails on
  any other mark, activity or end of a name that is cut.
- **What the session on the real project compares of a Status** in the list is
  the reason of `Available` when it is `True`, which has no message; of any other
  the cell must hold some word. The Health of the details may be Healthy or
  Degraded when `clusterctl` prints `True`, is Unhealthy for `False` and Unknown
  for any other.
- **The entries of a template in the walk** take no rule of the colors and none
  of the contrast: a template has no status, so its details draw no mark.
- **The rollout of the manual verification** is a step of TRY-IT.md, "Walk
  through the control planes", with `clusterctl alpha rollout restart` on the
  control plane of `freelens-capi-md`. No test runs it.
- **What the first run in Freelens corrected**, on 2026-12-27, with Freelens
  2.2.0 on a cluster made for it. In the narrowest drawer, 300 px, the row
  Components was 6 px wider than the drawer, which scrolled sideways: "since"
  and its instant were kept on one line. In every details the instant alone
  stays whole now (`.instant` of `cluster-details.module.scss`), and the words
  around it wrap. The other three were of the session: a door asked for by the
  test id of the table, which the host drops; the empty element that the host
  puts after the text of a badge with a tooltip, counted as a part of the cell;
  and a reader of the rows that waited for a first row where cases 40 and 43
  expect none.
- **What was run and what was not.** On that cluster the 11 cases of the session
  passed, in 45 seconds, and so did the 42 cases of the restricted identity,
  two of them, 40 and 43, after that correction, and the entries of the two
  places of the walk on the cluster of the definitions. The session on the real
  project, the entries of the walk on the demo cluster, the rollout by hand and
  the planted runs of the sessions were not run. What the full runs in CI
  measured then is in TESTING.md, "What the steps take".
- **A member that passes its health check again** (P12). Corrected on 2026-12-28:
  P12 said that a Machine carries `OwnerRemediated` only while a remediation is
  pending. The control plane removes it when it next reconciles, and until then
  the row of that member shows the reason and the message as written, with no
  state, since the status model reads no remediation there (SPEC-0003, P21).

Amended by SPEC-0018, in its second pull request, for P4: one function more of
`src/common/views/managed-fields.ts` reads `managedFields`. It follows the keys
of a closed list of fields, `MANAGED_FIELDS`, and only names of managers leave the
module. The first field is `spec.replicas`, for the name of its last manager,
which the confirmation of a scaling says; it is asked for no kind of this spec.
The section Replicas of a control plane, which the kinds of workers share, has no
button, and its scale subresource is still never requested.

Amended by SPEC-0019, in its first pull request, for P4: that list holds two
fields more, `spec.paused` and the annotation `cluster.x-k8s.io/paused`, for the
names of the managers that hold one, which the confirmation of a pause says. They
are asked of a Cluster alone, never of a kind of this spec.

Amended by SPEC-0020, in its first pull request, for "Goal", "Scope", P4 and P12:
that the view only reads stays true of what this spec specifies.

- P12: the row Rollout after of a KubeadmControlPlane is no longer hidden when
  unset: it reads "not set". Once the date has passed it counts the Machines
  created since, and it ends with the button Restart rollout where the topology of
  the Cluster does not set the date (SPEC-0020, P1, P4, P7). Its tooltip says
  "replaced" where it said "rolled". That of a KubeadmControlPlaneTemplate stays
  as P13 has it, hidden when unset and with no button.
- P4: that list holds one field more, `spec.rollout.after`, for the name of its
  last manager, which the confirmation says, and for whether the topology holds
  it.

Amended by SPEC-0021, in its first pull request, for P10: whether a control
plane manages its etcd is told by `managesEtcd` of the status model,
`src/common/status/control-plane.ts`, with the same rule, since what a control
plane loses with a member rests on it too. The Members show what they showed. P4
does not change: a deletion reads no `managedFields`.

Amended by SPEC-0021, in its second pull request, for the marks, for P4: the list
`MANAGED_FIELDS` holds three annotations more, those of the marks,
`cluster.x-k8s.io/delete-machine`, `cluster.x-k8s.io/remediate-machine` and
`cluster.x-k8s.io/skip-remediation`. They are asked of a Machine alone, never of a
kind of this spec, by `writerOfMark`, for the name of the last manager, or for
whether it is one of the project, which the confirmation that takes a mark off
says. No other key and no value leaves the module.

Amended by SPEC-0018, with the scaling of the control planes, for "Goal", "Scope",
P4, P8 and P14: that the view only reads stays true of what this spec specifies.

- P8: the row Desired of the section Replicas of a control plane, in the page, in
  the panel and in the tree, ends with the button Scale (SPEC-0018, P1, P2). It
  writes the number in the topology of the Cluster when that sets it, else on the
  control plane. A control plane of another provider has it when it holds a number
  in `spec.replicas`, or when the definition that the view read gives its version a
  scale on that field, and a Cluster names it. With that scale it is no kind "that
  keeps no replicas", here, in the list and in P14, 4: a number that it has not
  written is "not written yet", as for a KubeadmControlPlane. While the topology and the control plane hold two numbers,
  the row goes on with ", which asks for 5" (SPEC-0018, P9). The scale subresource
  is still never requested.
- P4: the closed list of `managed-fields.ts` holds one field more, the number of the
  control plane in the topology, and a second function, `lastManagerOfEntry`,
  follows the number of an entry of the workers, by the name that keys the entry in
  its list. Both are asked of a Cluster. `spec.replicas` is asked now of a control
  plane too. Only names of managers leave the module.

Amended by SPEC-0020, in its second pull request, for P4 and P12:

- P12: the row Rollout after of a KubeadmControlPlane ends with the button Restart
  rollout also where the topology of the Cluster sets the date. The restart is then
  written in the topology, and not on the control plane (SPEC-0020, P1, P2). That of a
  KubeadmControlPlaneTemplate stays with no button.
- P4: the closed list of `managed-fields.ts` holds one field more, the date of the
  control plane in the topology, and `lastManagerOfEntry` follows the date of an entry
  of the workers as it follows its number. Both are asked of a Cluster. Only names of
  managers leave the module.

Corrected on 2026-12-31 with SPEC-0003, P15, for P8 and P14: a control plane of
another provider that writes neither `Available` nor `Ready` read Unknown for good,
also with its Initialized at Yes. Its health rests now on the field of its contract:
the Status of the list and the row "Rests on" of the details say "Ready by its
contract", with the field in the tooltip.

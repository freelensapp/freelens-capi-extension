# @freelensapp/capi-extension

[![Home](https://img.shields.io/badge/%F0%9F%8F%A0-freelens.app-02a7a0)](https://freelens.app)
[![GitHub](https://img.shields.io/github/stars/freelensapp/freelens?style=flat&label=GitHub%20%E2%AD%90)](https://github.com/freelensapp/freelens)
[![DeepWiki](https://img.shields.io/badge/Ask-DeepWiki-blue)](https://deepwiki.com/freelensapp/freelens-capi-extension)
[![Release](https://img.shields.io/github/v/release/freelensapp/freelens-capi-extension?display_name=tag&sort=semver)](https://github.com/freelensapp/freelens-capi-extension)
[![npm](https://img.shields.io/npm/v/@freelensapp/capi-extension.svg)](https://www.npmjs.com/package/@freelensapp/capi-extension)
[![Integration tests](https://github.com/freelensapp/freelens-capi-extension/actions/workflows/integration-tests.yaml/badge.svg?branch=main)](https://github.com/freelensapp/freelens-capi-extension/actions/workflows/integration-tests.yaml)

## Overview

The Freelens extension for [Cluster API](https://cluster-api.sigs.k8s.io/):
the clusters that a management cluster manages, with their machines, control
planes and providers, in [Freelens](https://freelens.app).

It is in development and has no release yet. It changes an object only when the
user confirms an action. Its actions are creating a Cluster from a ClusterClass,
scaling a control plane, a
MachineDeployment, a MachineSet or a MachinePool, in the topology of its Cluster
where that sets the number, restarting the rollout of a MachineDeployment or of a KubeadmControlPlane, in the
topology of its Cluster where that sets the date of the rollout, upgrading the Kubernetes version of a Cluster
that has a topology, pausing and resuming a Cluster, pausing and resuming the
rollouts of a MachineDeployment, deleting a Cluster or
one Machine, and marking a Machine to go first, to be remediated or to be left
out by its health checks ([Permissions](#permissions)).

It can also add a workload cluster to Freelens, which then opens it as any other
cluster, or save the kubeconfig of that cluster to a file. Both read one Secret,
after a confirmation, and change nothing in the cluster
([The kubeconfig of a workload cluster](#the-kubeconfig-of-a-workload-cluster)).

In the sidebar of a cluster, the entry "Cluster API" holds the pages: first
"Management Cluster", "Workload Clusters", "Machines" and "Control Planes",
then three groups, which a click expands. "Workers" holds "Machine
Deployments", "Machine Sets" and "Machine Pools"; "Machine Rules" holds
"Machine Health Checks" and "Machine Drain Rules"; "Platform" holds "Cluster
Classes", "Cluster Resource Sets", "IP Addresses", "Runtime Extensions" and
"Providers".

"Management Cluster" is the overview of the management cluster, live, on one
page. Under the namespace filter of its header it counts the Clusters, their
control planes, MachineDeployments, MachinePools and Machines, and their
ClusterClasses, by health, as cards or as charts, by the overview style that the
user chose in the preferences of Freelens; "Why" groups the objects that need a
look by their kind, their health and the condition, the status and the reason
that their health rests on; "What is changing" lists the activities of the
Clusters with their start and their threshold; "Providers" lists each provider
with its type, its version, its namespace, its kinds and their contracts,
whether its controller runs, and the Clusters that it serves; and the list of
the Clusters shows those that need a look, with where, kind by kind, or those
that a button of its filter keeps. Each card or ring, each count of Clusters in
"Why" and in "Providers", and each button of the filter shows the Clusters that
it counts in that list, and every name of a Cluster opens its details over the
page. The title "Providers" opens the page of the providers, and the name of a
provider its details there. On a cluster without Cluster API the page says so,
and what it found.

"Workload Clusters" lists the Clusters of the namespaces that the namespace
filter selects, live. Each row shows the available Machines of the desired ones
of its control plane and of its workers, its version and its ClusterClass, then
its state in three columns: what the Cluster is doing and for how long, its
health in the words of the project with a mark when that health is stale, and
the headline of the message of its `Available` condition, whole in the tooltip.
A click on a row, or Enter on its name, opens the details of the Cluster: its
health, the condition it rests on and what sets its tone, its activities, its
control plane and its workers part by part, its infrastructure, its topology,
with how far each part has gone while an upgrade is on, its network, how many
ClusterResourceSets are of it, a button that opens their list, its
conditions, each with its weight, and the events about it. The same details, but
for the events, which Freelens lists there itself, show in the details that
Freelens opens for a Cluster, after its metadata. A read that the cluster
refuses or that fails is said as such, with the permission it takes, never as an
empty list.

The toolbar of these details, and that of the details of the Cluster at the root
of its tree, pauses the Cluster and resumes it, after a confirmation that says
what stops, or what waited and starts again. While the Cluster is paused by its
field, its details count the objects that say that they are paused, and name
those that do not yet.

In these details, the row "Version asked" of the topology of a Cluster ends with
the button "Upgrade". Its confirmation takes one of the versions that the
ClusterClass lists, or a version that is typed when the class lists none or
could not be read, and shows the versions that the control plane and the workers
go through, computed by the extension, what happens to the Machines of each
part, and what could hold the upgrade halfway.

The row Tree of the details opens the tree of the Cluster, "Cluster Tree": every
object that makes the Cluster, those of its providers included, one row each,
under the object or the group that holds it, as `clusterctl describe cluster`
places them, live. Each row shows its replicas, its version, its activities, its
health with how many objects of each health it holds, its status, and whether a
Warning event is kept about its object, with its age, and about how many of the
objects under it; the tree opens on the objects that need a look. A click on a
row, or Enter, opens the details of its object over the tree; the keys of a tree
move through it; the search keeps the rows that match and those above them; and
the refresh in the header reads the whole tree again. A node that cannot be read
says why, with the permission it takes. The details of a KubeadmConfig there say
whether its bootstrap data were made and, when they were not, which step failed
or is awaited; those of a KubeadmConfig and of a KubeadmConfigTemplate say what
their kubeadm configuration sets, in numbers, and never its content.

In the details of a Machine the name of its Node is a button, and so is each
name in the section Nodes of a MachinePool. When the workload cluster is in
Freelens and connected, one click shows it with the details of that Node open.
The way back is in the details that Freelens opens for a Node: when Cluster API
made it, a section "Cluster API" names its Cluster and its Machine, or its
MachinePool, whose name opens it in the management cluster. A Node of the same
name in another cluster never opens: the extension first compares the two, by
their provider ID, their machine ID, their system UUID and what Cluster API
wrote on the Node, or by the UID that the MachinePool holds. When nothing opens,
a line under the name says why. What a click asks, and of which clusters, is in
[Permissions](#permissions).

"Cluster Classes" lists the ClusterClasses of the namespaces that the namespace
filter selects, live. Each row shows how many Clusters use the class, the kinds
of the templates of its infrastructure and of its control plane, how many
classes of workers it defines, and its state in the three columns of the other
lists. The count is of the Clusters of the namespaces that the filter selects:
its tooltip says where they were counted, how many are of each health and the
first of their names, and a click on it opens "Workload Clusters" with the
Clusters of that class alone, under a chip in the header that takes the filter
away. A count that could not be made says so, never 0. The list reads neither
the variables nor the patches of a class: a name of one shows there only where a
message of a condition of the class holds it.

A click on a row, or Enter on its name, opens the details of the class: its
state; the Clusters that use it, with the versions that they ask for and how
many of them have their topology reconciled; the Kubernetes versions that it
allows; the templates of its infrastructure, of its control plane and of each
class of workers, with what the class sets for each part and how many
MachineDeployments or MachinePools use it; its variables and its patches, each a
table; its conditions; and the events about it. Of a variable the table shows
the name, whether it is required, its type, who defines it and whether its
definitions conflict; of a patch the name, whether it is inline or external,
whether a condition enables it and the parts that it applies to. The details
read no value, default or description of a variable, nor what a patch writes or
the text of its condition; the message of a condition of the class shows as it was
written. The same details, but for the events, which Freelens lists there
itself, show in the details that Freelens opens for a ClusterClass, after its
metadata. The node of the class in the tree of a Cluster has them too, with the
events, and counts that Cluster alone. The class of a row of "Workload Clusters"
opens them as well, whether or not the filter selects the namespace of the
class.

"Create Cluster" makes a Cluster from a ClusterClass, with a form: the round
button of "Workload Clusters" opens it, and so does a button at the top of the
details of a class, over the list of the classes, which is off, with the reason,
while the class is being deleted or is not ready. At the left are the fields: the
name, the namespace, the class, the Kubernetes version, the replicas of the
control plane, the workers, the variables of the class, the labels that its
add-ons look for, and the network. The form fills what it can, and draws each
variable by its schema, with its description, its limits and what the class does
when it is left empty; one whose schema no field can draw is written as JSON. At
the right is the exact object that is sent, as YAML, to read and to copy. Once
nothing is missing, the form asks the cluster to check that object without
storing it, and shows each refusal under its field, in the words of Cluster API.
The button sends it once, and never writes over a Cluster that exists; the
details of the new Cluster then show how far it is. What such a form shows of a
variable, and what the user writes there, is in no notification and in no log of
the extension. A Cluster with no class, and the variables of one part of a
topology, are not offered: the object can be copied and completed by hand.

"Machine Health Checks" lists the MachineHealthChecks of the namespaces that the
namespace filter selects, live. Each row shows the Cluster of the check, how
many of its targets, the Machines that it watches, are healthy, how many are
unhealthy, with the names of ten of them at most in the tooltip, whether its
limit allows a remediation, with how many more when a limit can stop it, what
the check is doing and its health.
Where remediation is not allowed, the tooltip says why: too many targets are not
healthy, or fewer than its range asks. The search also matches the names of the
targets, so that the name of a Machine finds the checks that watch it.

A click on a row, or Enter on its name, opens the details of the check: its
state; its Cluster, with the part of its topology that the check is for, when
the topology created it, and whether its values are set in the Cluster or in the
ClusterClass; how many Machines it watches, how many of them are healthy, how
many are not and how many wait, which can be the next to turn unhealthy and
when, and the Machines that it skips or has not counted yet; each unhealthy
target, with the reason, the message, its remediation and the other checks that
watch it; whether a remediation is allowed, by which limit, who carries it out
and what holds it back; the timeout and the conditions that it looks for; its
own conditions; and the events about it. The number of the Machines that it
watches opens "Machines" with those alone, under a chip in the header that takes
the filter away. A condition or a limit that is not of the form that Cluster API
gives it reads "not shown", with what it should be. While its limit is not
valid, no pass of the check writes a verdict, and the list and the details say
so, instead of a count of 0, when a target is not healthy. The same details, but
for the events, which Freelens lists there itself, show in the details that
Freelens opens for a MachineHealthCheck, after its metadata. The node of the
check in the tree of a Cluster has them too, with the metadata and the place of
that node, and its links select the nodes of the tree. The details of a Machine
name the health checks that watch it and the marks that are set on it, and those
of a Cluster open the list of its own.

"Machine Drain Rules" lists the MachineDrainRules of the namespaces that the
namespace filter selects, live: what Cluster API does with the Pods of a Node
when it drains the Node of a Machine that it deletes. Each row shows the
behavior of the rule, `Drain`, `Skip` or `WaitCompleted`, the order of its Pods
in the drain, how many Machines of its namespace it applies to and how many
selectors of Pods it has. The list is in the order in which the rules of a
namespace are tried, by name. The number of the Machines opens "Machines" with
those alone, under a chip in the header that takes the filter away.

A click on a row, or Enter on its name, opens the details of the rule: what its
behavior means; which Machines of which Clusters, and which Pods of which
Namespaces, its selectors ask for; the Machines and the Clusters that it applies
to now; what is decided before any rule, and the rules that are tried before
this one; and the events about it. A selector that is not valid is said first,
since it fails the drain of the Machines of the namespace while it stays. The
same details, but for the events, show in the details that Freelens opens for a
MachineDrainRule, after its metadata. The details of a Machine name the drain
rules that apply to it, and those of a Cluster open the list of the rules that
can apply to its Machines. The Pods themselves are in the workload clusters,
and the extension reads none of them.

"Cluster Resource Sets" lists the ClusterResourceSets of the namespaces that the
namespace filter selects, live: the sets of resources, such as a network add-on,
that Cluster API applies to the Clusters that each set selects. Each row shows
in how many of the Clusters that the set reaches now every resource is applied,
how many resources it names, its strategy, and its state in the three columns of
the other lists; its Status says, among others, that it reaches no Cluster, its
last failure or that a resource is missing. The search also matches the
names of the Clusters and of the resources of a set. A click on a row, or Enter
on its name, opens the details of the set.

They show its state, with the number of the resources that are missing or not
applied and its last failure; the Clusters that it selects, and what its
strategy means for one already served; a row for each Cluster that it reaches,
or whose binding still records something of it, with how many of its resources
are applied there, when the last was tried, and a line for each: applied, not
applied, in no binding of that Cluster, or no longer named by the set; the
Clusters of the namespace that it does not select; its resources, each with how
many of the Clusters that it reaches have it applied; its conditions; and the
events about it. A Cluster opens its own details, and "tree" the set in the tree
of that Cluster. Where nothing is recorded for a Cluster, the row says why, when
the project says it. The same details, but for the events, which Freelens lists
there itself, show in the details that Freelens opens for a ClusterResourceSet,
after its metadata. The node of the set in the tree of a Cluster has them too,
with the row of that Cluster alone.

"Providers" lists the providers installed in the management cluster, whatever
the namespace filter selects, live. Each row shows the version and the namespace
of a provider, what records it, the inventory of `clusterctl`, the Cluster API
Operator, both or neither, how many Clusters of the namespaces selected it
serves, whether its controller runs, and, for a provider that an object of the
operator names, what that object is doing, its health and the headline of its
message. The search also matches the names of the Clusters that a provider
serves. A click on a row, or Enter on its name, opens the details of the
provider: its type, its version, its namespace, what records it, its contract,
its controller and the status of each of its objects of the operator; the
Deployments of its controller; for each object of the operator, how far its
install or its upgrade went, with the four conditions of that work, and its
settings; its entries in the inventory; its kinds, with the versions that each
serves; and the Clusters that it serves. The mark "Controller not available" in
the details of an object has a link to the details of the provider. A read that
the cluster refuses or that fails is said over the list, with the permission it
takes, and what rests on it reads Not known or N/A.

## Requirements

- Freelens >= 2.2.0
- Cluster API that serves `cluster.x-k8s.io/v1beta2`, from v1.11; the
  extension follows the release v1.15.1, on which it is tested, and also reads
  the words of v1.14

## Supported APIs

### cluster.x-k8s.io

| API Version | Kind                 | Scope      | Description                                                                                    |
| ----------- | -------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| v1beta2     | `Cluster`            | Namespaced | The workload clusters: a page with their list and details                                      |
| v1beta2     | `Machine`            | Namespaced | The Machines of the workload clusters: a page with their list and details                      |
| v1beta2     | `MachineDeployment`  | Namespaced | The MachineDeployments of the workload clusters: a page with their list and details            |
| v1beta2     | `MachineSet`         | Namespaced | The MachineSets of the workload clusters: a page with their list and details                   |
| v1beta2     | `MachinePool`        | Namespaced | The MachinePools of the workload clusters: a page with their list and details                  |
| v1beta2     | `ClusterClass`       | Namespaced | The classes of the workload clusters: a page with their list and details                       |
| v1beta2     | `MachineHealthCheck` | Namespaced | The health checks of the Machines of the workload clusters: a page with their list and details |
| v1beta2     | `MachineDrainRule`   | Namespaced | The rules of the drain of those Machines: a page with their list and details                   |

### controlplane.cluster.x-k8s.io

| API Version | Kind                          | Scope      | Description                                                                                                                                                                        |
| ----------- | ----------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1beta2     | `KubeadmControlPlane`         | Namespaced | The kubeadm control planes of the workload clusters: a page with their list and details, the members of each among them, which lists the control planes of the other providers too |
| v1beta2     | `KubeadmControlPlaneTemplate` | Namespaced | The templates of those control planes, which the ClusterClasses name: their details, on the page of the control planes, with no list                                               |

### bootstrap.cluster.x-k8s.io

| API Version | Kind                    | Scope      | Description                                                                                   |
| ----------- | ----------------------- | ---------- | --------------------------------------------------------------------------------------------- |
| v1beta2     | `KubeadmConfig`         | Namespaced | The kubeadm configuration of a Machine or of a MachinePool, in the tree of a Cluster; no page |
| v1beta2     | `KubeadmConfigTemplate` | Namespaced | The templates of those configurations, in the tree of a Cluster; no page                      |

### addons.cluster.x-k8s.io

| API Version | Kind                        | Scope      | Description                                                                                                          |
| ----------- | --------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------- |
| v1beta2     | `ClusterResourceSet`        | Namespaced | The sets of resources that are applied to the workload clusters: a page with their list and details                  |
| v1beta2     | `ClusterResourceSetBinding` | Namespaced | What each set applied to each Cluster, in the list and the details of the sets and in the tree of a Cluster; no page |

### ipam.cluster.x-k8s.io

| API Version | Kind             | Scope      | Description                                                                                                     |
| ----------- | ---------------- | ---------- | --------------------------------------------------------------------------------------------------------------- |
| v1beta2     | `IPAddressClaim` | Namespaced | The claims of an IP address: a page with their list, each with its address, and their details                   |
| v1beta2     | `IPAddress`      | Namespaced | The addresses that the claims got, in the list of the claims or in a notice over it, and their details; no page |

### runtime.cluster.x-k8s.io

| API Version | Kind              | Scope   | Description                                                                                                        |
| ----------- | ----------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| v1beta2     | `ExtensionConfig` | Cluster | The runtime extensions, whose hooks the controllers of Cluster API call: a page with their list, and their details |

### operator.cluster.x-k8s.io

| API Version | Kind                       | Scope      | Description                                                                                                              |
| ----------- | -------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| v1alpha2    | `CoreProvider`             | Namespaced | The core provider that the Cluster API Operator installs, in the overview and on the page of the providers               |
| v1alpha2    | `BootstrapProvider`        | Namespaced | The bootstrap providers that the Cluster API Operator installs, in the overview and on the page of the providers         |
| v1alpha2    | `ControlPlaneProvider`     | Namespaced | The control plane providers that the Cluster API Operator installs, in the overview and on the page of the providers     |
| v1alpha2    | `InfrastructureProvider`   | Namespaced | The infrastructure providers that the Cluster API Operator installs, in the overview and on the page of the providers    |
| v1alpha2    | `AddonProvider`            | Namespaced | The add-on providers that the Cluster API Operator installs, in the overview and on the page of the providers            |
| v1alpha2    | `IPAMProvider`             | Namespaced | The IPAM providers that the Cluster API Operator installs, in the overview and on the page of the providers              |
| v1alpha2    | `RuntimeExtensionProvider` | Namespaced | The runtime extension providers that the Cluster API Operator installs, in the overview and on the page of the providers |

### clusterctl.cluster.x-k8s.io

| API Version | Kind       | Scope      | Description                                                                                                           |
| ----------- | ---------- | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| v1alpha3    | `Provider` | Namespaced | The inventory that `clusterctl` writes of the providers it installs, in the overview and on the page of the providers |

The definitions of the groups before the last two are those of the release of
Cluster API, which `clusterctl init` or the Cluster API Operator installs; those
of `operator.cluster.x-k8s.io` come with the Cluster API Operator, and that of
`clusterctl.cluster.x-k8s.io` with `clusterctl`. To try the extension, the demo
cluster of the test environment runs Cluster API with two workload clusters on
kind ([TRY-IT.md](docs/development/TRY-IT.md)), and the cluster of the
definitions holds the objects of every state that the views tell apart
(`pnpm e2e:cluster:up:definitions` and `pnpm e2e:fixtures:up all`,
[TESTING.md](docs/development/TESTING.md)).

## Permissions

The extension makes or changes an object of the cluster only when the user
confirms an action, and only as the table "Write" says. It deletes two kinds of object, one
object at a time and after its name was typed: a Machine, and a Cluster, after
which Cluster API deletes everything that belongs to it. Cluster API deletes
Machines too, or the infrastructure provider removes them, when the number that
the extension writes is lower; after a restart or an upgrade it replaces
Machines with new ones, and deletes the old ones, which under the strategy `OnDelete` it leaves
until somebody deletes them; it deletes a Machine whose remediation the user
forced, when its owner can do without it; and a resume starts again what the pause held, the
deletions included. The pages of the extension offer none of the actions of
Freelens that would write, such as the removal of the selected rows. It reads
and writes through the connection of Freelens, with the permissions of the user
of the cluster, and grants none.

| Write                                        | Group                                                        | Resource                                                | Verb     | Field                                                                                        | When it is sent                                                                            |
| -------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Scale a MachineDeployment                    | `cluster.x-k8s.io`                                           | `machinedeployments`                                    | `patch`  | `spec.replicas`                                                                              | At the click, or the Enter, that confirms "Scale"                                          |
| Scale a MachineSet                           | `cluster.x-k8s.io`                                           | `machinesets`                                           | `patch`  | `spec.replicas`                                                                              | The same                                                                                   |
| Scale a MachinePool                          | `cluster.x-k8s.io`                                           | `machinepools`                                          | `patch`  | `spec.replicas`                                                                              | The same                                                                                   |
| Scale a MachineDeployment of a topology      | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `replicas` of one entry of `spec.topology.workers.machineDeployments`                        | The same                                                                                   |
| Scale a MachinePool of a topology            | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `replicas` of one entry of `spec.topology.workers.machinePools`                              | The same                                                                                   |
| Scale the control plane of a topology        | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `spec.topology.controlPlane.replicas`                                                        | The same                                                                                   |
| Scale any other control plane                | `controlplane.cluster.x-k8s.io`, or that of another provider | `kubeadmcontrolplanes`, or the kind of another provider | `patch`  | `spec.replicas`                                                                              | The same                                                                                   |
| Check the number with the control plane      | `controlplane.cluster.x-k8s.io`, or that of another provider | `kubeadmcontrolplanes`, or the kind of another provider | `patch`  | `spec.replicas`, as a dry run alone, which stores nothing                                    | While its confirmation is open, half a second after the last change of the number          |
| Restart the rollout of a MachineDeployment   | `cluster.x-k8s.io`                                           | `machinedeployments`                                    | `patch`  | `spec.rollout.after`                                                                         | At the click, or the Enter, that confirms "Restart rollout"                                |
| Restart the rollout of a KubeadmControlPlane | `controlplane.cluster.x-k8s.io`                              | `kubeadmcontrolplanes`                                  | `patch`  | `spec.rollout.after`                                                                         | The same                                                                                   |
| Restart a MachineDeployment of a topology    | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `rollout.after` of one entry of `spec.topology.workers.machineDeployments`                   | The same                                                                                   |
| Restart the control plane of a topology      | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `spec.topology.controlPlane.rollout.after`                                                   | The same                                                                                   |
| Pause a Cluster                              | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `spec.paused`, set to `true`                                                                 | At the click, or the Enter, that confirms "Pause"                                          |
| Resume a Cluster                             | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `spec.paused` and the annotation `cluster.x-k8s.io/paused`, each taken away when it is there | At the click, or the Enter, that confirms "Resume"                                         |
| Pause the rollouts of a MachineDeployment    | `cluster.x-k8s.io`                                           | `machinedeployments`                                    | `patch`  | `spec.paused`, set to `true`                                                                 | At the click, or the Enter, that confirms "Pause rollouts"                                 |
| Resume the rollouts of a MachineDeployment   | `cluster.x-k8s.io`                                           | `machinedeployments`                                    | `patch`  | `spec.paused`, taken away                                                                    | At the click, or the Enter, that confirms "Resume rollouts"                                |
| Delete a Cluster                             | `cluster.x-k8s.io`                                           | `clusters`                                              | `delete` | The whole object, with what Cluster API deletes after it                                     | At the click, or the Enter, that confirms "Delete Cluster"                                 |
| Delete a Machine                             | `cluster.x-k8s.io`                                           | `machines`                                              | `delete` | The object                                                                                   | At the click, or the Enter, that confirms "Delete"                                         |
| Mark a Machine to go first, or unmark it     | `cluster.x-k8s.io`                                           | `machines`                                              | `patch`  | The annotation `cluster.x-k8s.io/delete-machine`                                             | At the click, or the Enter, that confirms "Mark to go first" or "Unmark as first to go"    |
| Force the remediation of a Machine, or not   | `cluster.x-k8s.io`                                           | `machines`                                              | `patch`  | The annotation `cluster.x-k8s.io/remediate-machine`                                          | The same, for "Force remediation" or "Withdraw the remediation"                            |
| Skip the remediation of a Machine, or not    | `cluster.x-k8s.io`                                           | `machines`                                              | `patch`  | The annotation `cluster.x-k8s.io/skip-remediation`                                           | The same, for "Skip remediation" or "Stop skipping remediation"                            |
| Upgrade a Cluster                            | `cluster.x-k8s.io`                                           | `clusters`                                              | `patch`  | `spec.topology.version`                                                                      | At the click, or the Enter, that confirms "Upgrade to v1.37.0"                             |
| Check the upgrade with the control plane     | `controlplane.cluster.x-k8s.io`, or that of another provider | `kubeadmcontrolplanes`, or the kind of another provider | `patch`  | `spec.version`, as a dry run alone, which stores nothing                                     | While its confirmation is open, half a second after the last change of the version         |
| Create a Cluster from a ClusterClass         | `cluster.x-k8s.io`                                           | `clusters`                                              | `create` | The whole object, as the form shows it                                                       | At the click that confirms "Create Cluster"                                                |
| Check a new Cluster                          | `cluster.x-k8s.io`                                           | `clusters`                                              | `create` | The same object, as a dry run alone, which stores nothing                                    | While its form is open, half a second after the last change of a form with nothing missing |

Each is needed in the namespace of the object, and by who does it alone:
without it every view works as before. The button "Scale" is in the section
Replicas of the details of the object, and in the cell Replicas of each part of
the topology in the details of a Cluster. Where the topology of the Cluster sets
the number, what is written is the topology, in the Cluster, since a number
written on the object is put back within seconds, and Machines can be deleted
meanwhile. The button is off, with the reason, when a MachineDeployment
sets the number of a MachineSet, when the object or its Cluster is being deleted,
when the object is gone, when the topology of its Cluster has no entry for it,
when that Cluster was not read, or when a part of the topology has no object yet
or one that was not read. It is not there for a control plane of another provider
whose kind keeps no number in `spec.replicas`, or whose definition was not read.
Its confirmation says what is written, with the
number before and after, what happens then and who else writes the number; going
down to 0, or to fewer members of a control plane, asks for the name of the object
too. The change is refused, and nothing
is written, when the number is no longer the one that the confirmation showed.
The `scale` subresource is never requested.

Before the number of a control plane is written in the topology, the confirmation
asks the control plane whether it would take it, with a dry run that stores
nothing: a number that it refuses would stop the whole topology, its workers
included. That needs `patch` on the control plane beside `patch` on the Cluster.
Without the first, the confirmation says that the number was not checked, and can
still be confirmed.

The button "Restart rollout" is in the section Rollout of the details of the
object, in the row "Rollout after". What it writes is the time of now, by the
clock of the API server when the cluster gave it, else by that of the computer,
and then the confirmation says so. When the topology of the Cluster sets the
date, the time is written there, in the Cluster, and the topology gives it to the
object; else it is written on the object. The button is off, with the reason,
when the object or its Cluster is being deleted, when the object is paused, by
itself or with its Cluster, when its rollouts are, when the topology that sets the
date is, when the topology has no entry for the object, when the
class of the Cluster sets the date, when a rollout is already
set to start later, when there is no Machine to replace, or when it is not known
who sets the date. Its confirmation says what is written, how many Machines are
replaced and how, what can hold the restart, and who else writes the date; it asks for the name of the
object too when for a while no Machine may be available, and for a control plane
of one member. The change is refused, and nothing is written, when the date is
no longer the one that the confirmation showed.

"Pause this Cluster" and "Resume this Cluster" are two icons in the toolbar of
the details of a Cluster, from its list and at the root of its tree. The line of
those details that says how the Cluster is paused ends with the button "Resume",
also in the details that Freelens opens for it, which have no Pause. Pause is
offered while `spec.paused` is not `true`, and Resume while the field is `true`
or the annotation is there: both under the annotation alone, which does not stop
the machines. Pause never writes the annotation. Resume takes away in one
request each of the two that is there, and writes no `false`. A Cluster
that is being deleted keeps both.

The confirmation of a Resume lists what waited, as far as the view reads it, and
never says that nothing waits. It asks for the name of the Cluster in two cases:
when `clusterctl` set `spec.paused`, as it does while it moves a Cluster to
another management cluster, and when the Cluster is being deleted, since its
deletion goes on at once and takes its machines. When the pause is no longer the
one that the confirmation showed, nothing is written, and the confirmation says
so. A Cluster with a topology whose ClusterClass is not there can be neither
paused nor resumed: Cluster API refuses every change of it, after a few seconds,
and the confirmation shows its message.

"Pause rollouts" and "Resume rollouts" are one button, which ends the row
"Rollouts" of the section Rollout of the details of a MachineDeployment, wherever
they show. While its rollouts are paused no Machine is replaced for a change of
its template; its scaling and its deletions go on, unless it is paused as a whole
too. An unhealthy Machine is replaced until the template is changed during the
pause, and then not before the resume, and one of the old kind in a rollout that
stopped halfway is not. What is written is the field of the MachineDeployment
itself, also when the topology of the Cluster owns it, since no topology sets that
field, and a resume leaves no `false` behind. The button is off, with the reason,
while the MachineDeployment or its Cluster is being deleted. The replacement of what waited starts at once after a
resume, whose confirmation says how many Machines are up to date, or that this is
not known. Under the strategy `OnDelete`, and while the MachineDeployment is
paused as a whole too, nothing starts by itself, and the confirmation says so.

"Delete this Cluster" is the icon of a bin in the toolbar of the details of a
Cluster, from its list and at the root of its tree. It is not in the details
that the overview opens, nor in those that Freelens opens for the Cluster, which
have the Delete of Freelens. It is off, with the reason, while the Cluster is
being deleted, while it is paused, since its deletion would wait and then start
by itself at the resume, and while its last refresh failed. Its confirmation
asks for the name of the Cluster. It lists what goes, by kind and number, what
stays, and what can hold the deletion or create the Cluster again, and says when
a kind could not be read. The request names the uid that the Cluster had as the
confirmation opened, so another Cluster of the same name is never deleted in its
place. Cluster API then deletes the workers, the control plane and the
infrastructure, and nothing takes the deletion back.

The management cluster itself, when it is one of its own Clusters, is not
deleted from here: the controllers would stop with their machines, halfway. To
know it, this confirmation, and nothing else of the extension, lists the Nodes
of the management cluster once, as it opens: a `list` on `nodes` of the core
group, over the whole cluster. It keeps of each Node its name, its provider ID
and the two annotations by which Cluster API marks the Cluster of a Node, and
compares them with the Cluster and with its machines. When both the annotations
and a provider ID agree, the deletion is refused; when one does, the
confirmation warns. Without that permission, or with no answer in 5 seconds, it
says that this was not checked, and the deletion can still be confirmed.

"Delete" is an icon in the toolbar of the details of a Machine, on the page of
the Machines and in the tree of a Cluster, and not in the details that Freelens
opens, whose own Delete knows nothing of what follows. Its confirmation says
what becomes of the Pods and of the Node, whether a new Machine takes its place
and what can hold the deletion, and asks for the name of the Machine. The
request carries the `uid` of the Machine that the confirmation showed, so
another one that took its name meanwhile is not deleted. The icon is off, with
the reason, when the Machine is being deleted already and, for a Machine of a
control plane:

- when it is the last one, since the workload cluster would be lost with it,
  unless the Cluster or the control plane is being deleted, or the control plane
  never started;
- while another Machine of the same kubeadm control plane is being deleted;
- when the conditions of the others prove that the kubeadm control plane would
  not let it go: etcd would lose its quorum, or no other member is healthy;
- when what would be left is not known, or is still loading.

A condition that is not known, of a member that stays, is a warning in the
confirmation and leaves the icon on. A deletion cannot be stopped once it has
begun.

"More actions", beside that icon, is the menu of three marks, annotations that
Cluster API reads on a Machine. Each item sets its mark and, once the mark is
there, whatever its value, takes it off. The confirmation says what follows. The
request changes that annotation and no other, and nothing is deleted at that
moment:

- "Mark to go first": when its MachineSet or its kubeadm control plane scales
  down, this Machine goes before the others. A rollout of the control plane takes
  it first too, so the name is typed while that control plane is removing
  Machines already, or when whether it is could not be read. The owner of a
  Machine of another kind may follow the mark, and need not.
- "Force remediation" ends in a deletion, and asks for the name. The health check
  that watches the Machine declares it unhealthy, up to half a minute later, and
  its owner deletes it, as with "Delete"; a health check with an external
  remediation asks another controller to repair it. Until then the Machine counts
  as not ready and not available, and "Withdraw the remediation" takes the
  request back until the deletion begins.
- "Skip remediation": the health checks leave the Machine out, so it is not
  replaced when it turns unhealthy. A scale down, a rollout or a deletion can
  still take it.

An item is off in the cases below, with the reason under it; in others the
confirmation says when a mark may do nothing. "Force remediation" is off when no
health check watches the Machine or the health checks were not read, while what
it rests on is loading, while its remediation is skipped, and, when its owner is
the one to act, when that owner does not remediate its Machines or is being
deleted, when it is the only Machine of its control plane, when its MachineSet
is being replaced, and when the conditions of the others prove that the control
plane would refuse. "Mark to go first" is off for a Machine that no controller
owns, for one whose owner is being deleted, and while what is read of its
kubeadm control plane is loading. All three are off for a Machine that is being
deleted, and for one that went or could not be read again.

Two more requests go with a confirmation, and change nothing. As it opens, it
asks the API server whether the user may do this: a `create` of a
`selfsubjectaccessreviews` of `authorization.k8s.io`, which the default roles of
Kubernetes let every user send, and which is not stored. After an answer that
does not say whether the change was written, a 422, which does not say whether
what the confirmation showed had changed, or a conflict of a deletion, it reads
the object once, with `get`.

The button "Upgrade" is there for a Cluster with a topology that is not being
deleted. It is off, with the reason, while the Cluster is paused, while its
control plane is being created, while an upgrade is not finished, when a part of
the topology has a version of its own, when the ClusterClass is not there or
lists no later version, when the version of now cannot be compared, and while
the parts are being read. A version cannot go back, so the confirmation asks for
a tick, "I know that this cannot be taken back.", and is refused, with nothing
written, when the version is no longer the one that it showed or when
`spec.paused` of the Cluster changed meanwhile. A pause by the annotation
`cluster.x-k8s.io/paused` is not among the proofs of the request: it turns the
confirmation off as soon as the view reads it, and not before.

The check of an upgrade asks the control plane, with a dry run, whether it would
take the first version of the plan: Cluster API accepts the version of a Cluster
before it asks. One more `selfsubjectaccessreviews` goes before it, on the
control plane. When the first version is not known, when the control plane was
not read, or without `patch` on it, the confirmation says that nothing was
checked, and the upgrade can still be confirmed. A ClusterClass that the view
did not read, as one in a namespace that the filter leaves out, is read once by
its name as the confirmation opens, which takes `get` on `clusterclasses` of
`cluster.x-k8s.io` in the namespace of the class; without it the steps are not
known, and the confirmation says so.

To create a Cluster, `create` on `clusters` is needed in the namespace of the
new one, and only by who creates one: without it every view works as before, and
the form says so, sends no dry run, and still gives the object to copy. Cluster
API then makes the Machines of that Cluster through its infrastructure provider,
which can cost money: the form says how many before the click.

The form asks the API server for that permission once it has a namespace, and
again when it changes. While it is open it also reads these, each with `list` and
`watch`:

| Read                                                                         | Group                     | Resources             | Where                                          |
| ---------------------------------------------------------------------------- | ------------------------- | --------------------- | ---------------------------------------------- |
| The ClusterClasses to choose from, with the schemas of their variables       | `cluster.x-k8s.io`        | `clusterclasses`      | The whole cluster, else namespace by namespace |
| The Clusters, for a name that is taken and for the newest version of a class | `cluster.x-k8s.io`        | `clusters`            | The whole cluster, else namespace by namespace |
| The ClusterResourceSets, for the labels that they look for                   | `addons.cluster.x-k8s.io` | `clusterresourcesets` | The namespace of the new Cluster               |

Where a kind cannot be listed over the whole cluster, the form reads it in
each namespace that Freelens knows, and follows it in ten of them at most, and in
that of the new Cluster for the Clusters. It names the namespaces whose
ClusterClasses it could not read, and offers those of the others; with none read
there is no form, but that line. Without the ClusterResourceSets the labels are
written by hand; without the Clusters a name that is taken shows at the check,
and the version is filled only from the versions that the class lists. The list
of the Clusters returns each one whole, with what its variables are set to: the
form shows none of that.

These are the requests that the page of the Clusters and the overview send, in
the namespaces that the namespace filter selects, or over the whole cluster when
it selects every namespace or more of them than a page watches one by one
(below), and the details of a Cluster in its namespace. Each needs `get`, `list`
and `watch` on its resources in those namespaces, or over the whole cluster:

| Read                                                                                            | Group                           | Resources                                                                                                |
| ----------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------- |
| The Clusters, the rows of the page                                                              | `cluster.x-k8s.io`              | `clusters`                                                                                               |
| What the status of a Cluster rests on: its Machines, its parts, its health checks and its class | `cluster.x-k8s.io`              | `machines`, `machinesets`, `machinedeployments`, `machinepools`, `machinehealthchecks`, `clusterclasses` |
| The kubeadm control plane                                                                       | `controlplane.cluster.x-k8s.io` | `kubeadmcontrolplanes`                                                                                   |
| The control plane and the infrastructure cluster that a Cluster names, of any provider          | the group of each provider      | the plural of each kind                                                                                  |
| The ClusterResourceSets of a Cluster, for their number in its details (below)                   | `addons.cluster.x-k8s.io`       | `clusterresourcesets`, `clusterresourcesetbindings`                                                      |

The page of the Clusters reads the ClusterResourceSets and their bindings, and
the overview does not. The details of a Cluster that read its namespace by
themselves read them too, wherever they open, also over the overview: those of a
Cluster outside the namespace filter, those over a page that does not follow all
that it reads (below), and those in the details of Freelens, when neither the
page of the Clusters nor the overview is under them with the namespace of the
Cluster read. Nothing waits for them but one button of the details: without them
every row stays as it is, the button has no number, and the page of the Clusters
says over its list which it could not read, with the message of the cluster and
the permission.

Every view, the overview, the page of the Clusters, the details of a Cluster,
the tree of a Cluster, the page of the Machines, the details of a Machine, the
pages of the MachineDeployments, of the MachineSets and of the MachinePools, the
details of a MachineDeployment, of a MachineSet and of a MachinePool, the pages
of the control planes, of the ClusterClasses, of the health checks, of the drain
rules, of the ClusterResourceSets, of the IP addresses, of the runtime extensions
and of the providers, and the details of a KubeadmControlPlane, of a
ClusterClass, of a MachineHealthCheck, of a MachineDrainRule, of a
ClusterResourceSet, of an IPAddressClaim, of an IPAddress and of an
ExtensionConfig, also reads, over the whole cluster and whatever namespaces the
filter
selects, what tells whether the controller of each provider runs: the
Deployments that carry the label `cluster.x-k8s.io/provider`, of which it reads
the label and the availability alone, and the objects of the Cluster API
Operator; and the overview and the page of the providers, for the versions, the
types and the namespaces of the providers, the `Provider` objects of
`clusterctl`, the inventory that `clusterctl` writes as it installs them, which
no other view reads. It reads them once for all the views of a cluster, and
keeps of a Deployment its name, its namespace, its `uid`, its `resourceVersion`,
its `selfLink`, its labels, and of its status its `Available` condition and the
counts of its replicas. Each needs `list` and `watch` over the whole cluster:

| Read                                                                          | Group                         | Resources                                                                                                                                                 |
| ----------------------------------------------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Deployments of the controllers, by the label of a provider                | `apps`                        | `deployments`                                                                                                                                             |
| The providers that the Cluster API Operator installed, and their `Ready`      | `operator.cluster.x-k8s.io`   | `coreproviders`, `bootstrapproviders`, `controlplaneproviders`, `infrastructureproviders`, `addonproviders`, `ipamproviders`, `runtimeextensionproviders` |
| The inventory of `clusterctl`, for the overview and the page of the providers | `clusterctl.cluster.x-k8s.io` | `providers`                                                                                                                                               |

Without them every view works and marks no object for a controller that does not
run: the overview, in its part of the providers, the page of the providers, over
its list, and the details of a Cluster, and those of a node of its tree, say
that the availability of the controllers is
not known, with the message of the cluster and the permission; without the
inventory, the overview and the page of the providers say so in the same places,
and show the versions that the objects of the operator give. A user whose rights
stop at some
namespaces may be granted them in the accessible namespaces of the cluster in
Freelens, in every one of them, the namespaces of the providers among them,
which Freelens then reads and follows namespace by namespace; or in the
namespaces that the user selects in the filter, which the views read and follow
after the read over the whole cluster is refused. For a user who may not list
the namespaces, the read covers the namespace of the kubeconfig alone, or none,
and the details say which. A read over the whole cluster is made once and not
followed, as a list is (below), for a user who may not watch every resource of
the core group there. A read namespace by namespace is followed as far as 25
watches go, one for each kind in each namespace, the Deployments first, and made
once past them: with the Deployments and the seven kinds of the operator, every
one is followed in 3 namespaces, and in 2 while the overview or the page of the
providers, which read the inventory too, is open. The views keep the marks of
what was read once,
say its time, and read it again when a view of the cluster opens, for a read in
the namespaces of the filter when the filter changes, and for one in the
accessible namespaces when those change.

The message of a condition of an object of the operator can repeat an address
that a user wrote in it, as that of the components to fetch, with a password or
a token inside: every view of the extension shows each address of such a message
as its scheme, its host and its port alone, or as its scheme alone when it does
not parse or when an `@` stands in its path, as after a password that holds a
`/` not escaped. A part of a user or of a password can still show: what follows
a space in it, with no quotes around the address; what follows a quote in it
that is not escaped, when a space or another quote comes before the `@`; and the
start of a user, where it reads as the host, before such a space, or where an
error names it on its own as the host that it looked for.

The message of a condition of any object can repeat the error of a file of a
kubeadm configuration, which can quote a word of its content: every view of the
extension shows such a line up to "Failed to prepare spec.files:", with words
that say that the rest is not shown, and of a deprecated condition that holds
that error alone those words in the place of its message. It can also repeat the
refusal of such a configuration: when a patch of a ClusterClass makes one that
Cluster API refuses, as with two files of the same path, the condition
`TopologyReconciled` of the Cluster can hold that whole file or a whole user, its
content or its password hash too. Every view of the extension shows which field
was refused and why, and says that its value is not shown, for a file, a user, a
bootstrap token and the credentials with which a Machine joins its cluster.

The tree of a Cluster reads the same kinds and these, in the namespace of its
Cluster alone, whatever namespaces the filter selects, and its ClusterClass in
the namespace that the class reference of the Cluster names, each needing
`get`, `list` and `watch` there:

| Read                                                                                                                                       | Group                        | Resources                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | --------------------------------------------------- |
| The bootstrap configs of the Machines and of the MachinePools, and their templates                                                         | `bootstrap.cluster.x-k8s.io` | `kubeadmconfigs`, `kubeadmconfigtemplates`          |
| The add-ons of the Cluster and what each applied to it                                                                                     | `addons.cluster.x-k8s.io`    | `clusterresourcesets`, `clusterresourcesetbindings` |
| The addresses that the objects of the Cluster claim                                                                                        | `ipam.cluster.x-k8s.io`      | `ipaddressclaims`, `ipaddresses`                    |
| The objects of the providers that the objects of the Cluster name: infrastructure machines and machine pools, templates, bootstrap configs | the group of each provider   | the plural of each kind                             |

The page of the Machines reads these, in the namespaces that the namespace
filter selects, or over the whole cluster when it selects every namespace or
more of them than a page watches one by one (below), and the details of a
Machine read them in the namespace of the Machine alone, whatever namespaces the
filter selects, each needing `get`, `list` and `watch` there:

| Read                                                                                               | Group                      | Resources                                                                              |
| -------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------------------------------------------- |
| The Machines, the rows of the page                                                                 | `cluster.x-k8s.io`         | `machines`                                                                             |
| What the status and the place of a Machine rest on: its Cluster, its owner and its health checks   | `cluster.x-k8s.io`         | `clusters`, `machinesets`, `machinedeployments`, `machinepools`, `machinehealthchecks` |
| The MachineDrainRules, for those that apply to a Machine                                           | `cluster.x-k8s.io`         | `machinedrainrules`                                                                    |
| The control plane that the Cluster of a Machine names, of any provider, the kubeadm one among them | the group of each provider | the plural of each kind                                                                |
| The bootstrap object and the infrastructure machine that a Machine names, for the links to them    | the group of each provider | the plural of each kind, but `kubeadmconfigs` of `bootstrap.cluster.x-k8s.io`          |

The page reads the kinds of the last row that its rows name, and the details of
a Machine those that this Machine names. Without the owners or the control
planes, the list keeps every row, and the details of a Machine say in their
section Place what they could not read, with the message of the cluster and
the permission. The page can list the Machines of one owner alone, a
MachineDeployment, a MachineSet, a MachinePool, a KubeadmControlPlane or a
control plane of another provider that a Cluster names, which the count of the
Machines in the details of such an object opens, on a control plane of another
provider only when it has `spec.machineTemplate`, and so does that of each
MachineSet in the details of a MachineDeployment; it reads nothing more for
that. The Machines of a MachineDeployment are those of its MachineSets: when
these could not be read, and the page holds none from an earlier read, it says
so in the place of its rows. The page can list the targets of one
MachineHealthCheck alone too, from the health checks that it reads already, with
the same words when these could not be read. It can list the Machines that one
MachineDrainRule applies to as well, from the rules, the labels of the Machines
and those of their Clusters, and says so when the rules or the Clusters could
not be read. From the page, the MachineSet, the
MachinePool or the control plane that owns a Machine opens its details on the
page of its kind, when it was read. Neither lists the KubeadmConfigs: the
KubeadmConfig of a Machine is a button that opens its node in the tree of its
Cluster, and the tree alone lists `kubeadmconfigs`, in the namespace of its
Cluster.

The page of the MachineDeployments reads these, in the namespaces that the
namespace filter selects, or over the whole cluster when it selects every
namespace or more of them than a page watches one by one (below), and the
details of a MachineDeployment read them in the namespace of the
MachineDeployment alone, whatever namespaces the filter selects, each needing
`get`, `list` and `watch` there:

| Read                                                                                                              | Group                      | Resources                                                                             |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------- |
| The MachineDeployments, the rows of the page                                                                      | `cluster.x-k8s.io`         | `machinedeployments`                                                                  |
| What the status of a MachineDeployment rests on: its Cluster, its MachineSets, its Machines and its health checks | `cluster.x-k8s.io`         | `clusters`, `machinesets`, `machines`, `machinehealthchecks`                          |
| The infrastructure machine template and the bootstrap template that a MachineDeployment names                     | the group of each provider | the plural of each kind, but `kubeadmconfigtemplates` of `bootstrap.cluster.x-k8s.io` |

The page reads the kinds of the last row that its MachineDeployments name, and
the details of a MachineDeployment those that this MachineDeployment names, for
the links to its two templates, of which they show the kind and the name alone.
Of the Cluster of a MachineDeployment both also read the item of its topology
that names the MachineDeployment, which says who sets its replicas. Without the
MachineSets or the Machines, the list keeps every row with its counters and its
health, which the MachineDeployment itself holds, and the activity of one that
is not deleting reads Unknown beside those that its conditions give, never Idle;
without the Clusters, the Cluster of a row is text, its pause is not read, and
who sets its replicas reads "Not read." where the topology would tell; and
without the templates every cell stays as it is. The page says each such read
over its list, with the message of the cluster and the permission, and the
details of a MachineDeployment say it in the sections that it leaves without an
answer: the MachineSets of the rollout and the Machines read "Not read.", and a
Cluster or a template that could not be read is text, with why. Neither lists
the KubeadmConfigTemplates: the list of that kind returns, in clear, the content
of the files that the spec of each holds. The KubeadmConfigTemplate of a
MachineDeployment is a button that opens its node in the tree of its Cluster, or
text without the Clusters, and the tree alone lists `kubeadmconfigtemplates`, in
the namespace of its Cluster.

The page of the MachineSets reads these, in the namespaces that the namespace
filter selects, or over the whole cluster when it selects every namespace or
more of them than a page watches one by one (below), and the details of a
MachineSet read them in the namespace of the MachineSet alone, whatever
namespaces the filter selects, each needing `get`, `list` and `watch` there:

| Read                                                                                                                          | Group                      | Resources                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------- |
| The MachineSets, the rows of the page                                                                                         | `cluster.x-k8s.io`         | `machinesets`                                                                         |
| What the status and the place of a MachineSet rest on: its Cluster, its MachineDeployment, its Machines and its health checks | `cluster.x-k8s.io`         | `clusters`, `machinedeployments`, `machines`, `machinehealthchecks`                   |
| The infrastructure machine template and the bootstrap template that a MachineSet names                                        | the group of each provider | the plural of each kind, but `kubeadmconfigtemplates` of `bootstrap.cluster.x-k8s.io` |

The page reads the kinds of the last row that its MachineSets name, and the
details of a MachineSet those that this MachineSet names, for the links to its
two templates, of which they show the kind and the name alone. Of the
MachineDeployment that controls a MachineSet it shows the name, a link to its
details, and compares the revision, which says whether the MachineSet is the
current one; the details also read of it the bound of its remediations. Without
the Machines, the list keeps every row with its counters and its health, which
the MachineSet itself holds, and the activity of one that is not deleting reads
Unknown beside those that its conditions give, never Idle; without the
MachineDeployments, their names, which the MachineSets hold, are text, and
nothing says which MachineSet is the current one; without the Clusters, the
Cluster of a row is text and its pause is not read; without the health checks,
the threshold past which the activity of its Machines is a warning is the
default of the project, 10 minutes; and without the templates every cell stays
as it is. The page says each such read over its list, with the message of the
cluster and the permission, and the details of a MachineSet say it in the
sections that it leaves without an answer: the Machines, and, for a MachineSet
whose label names a MachineDeployment, which Machines are remediated, read "Not
read.", and a MachineDeployment, a Cluster or a template that could not be read
is text, with why. Neither lists the KubeadmConfigTemplates either: that of a
MachineSet is a button that opens its node in the tree of its Cluster, or text
without the Clusters, as that of a MachineDeployment.

The page of the MachinePools reads these, in the namespaces that the namespace
filter selects, or over the whole cluster when it selects every namespace or
more of them than a page watches one by one (below), and the details of a
MachinePool read them in the namespace of the pool alone, whatever namespaces
the filter selects, each needing `get`, `list` and `watch` there:

| Read                                                                                       | Group                      | Resources                                                                     |
| ------------------------------------------------------------------------------------------ | -------------------------- | ----------------------------------------------------------------------------- |
| The MachinePools, the rows of the page                                                     | `cluster.x-k8s.io`         | `machinepools`                                                                |
| What the status of a MachinePool rests on: its Cluster, its Machines and its health checks | `cluster.x-k8s.io`         | `clusters`, `machines`, `machinehealthchecks`                                 |
| The infrastructure pool and the bootstrap config that a MachinePool names                  | the group of each provider | the plural of each kind, but `kubeadmconfigs` of `bootstrap.cluster.x-k8s.io` |

The page reads the kinds of the last row that its pools name, and the details of
a MachinePool those that this pool names. Of the Cluster of a pool both also
read the item of its topology that names the pool, which says who sets the
replicas of the pool. The list of a kind of the last row returns each object
whole. Of an infrastructure pool and of a bootstrap config the two read what the
status model reads of any object of a provider, such as its conditions, its
pause, its deletion and the field of its contract that says that it is ready,
for the mark and the issues of each in the details; and of an infrastructure
pool one field more, `status.infrastructureMachineKind`, the field of its
contract that says whether the provider keeps Machines for the pool, so that the
counters of a pool say what they count, Machines or replicas. Beyond the
namespace and the name by which they find each, and the `selfLink` that its link
opens, they read and show no other field of it.
Without the Machines, the list keeps every row, whose health and activity read
Unknown, with the note that the Machines were not read; without the Clusters,
the Cluster of a row is text, its pause is not read, and who sets its replicas
reads "Not read." where the topology would tell; and without the kind of an
infrastructure pool,
the counters of a pool read in replicas, and their tooltip says that the
infrastructure pool was not read. The page says each such read over its list,
with the message of the cluster and the permission, and the details of a pool
say it in the section that it leaves without an answer: the Machines of the pool
read "Not read.", and an infrastructure pool or a bootstrap config that could
not be read is text, with why. Neither lists the KubeadmConfigs: the
KubeadmConfig of a pool is a button that opens its node in the tree of its
Cluster, or text without the Clusters, and the tree alone lists
`kubeadmconfigs`, in the namespace of its Cluster.

The way from a Machine or a MachinePool to its Node, and back, is the one thing
that asks another cluster than the one of the page. It sends nothing before a
click on the name; then it reads one object by its name, with a `get`, and it
never lists, watches or writes there:

| Read                                                    | Group              | Resource       | Cluster                                    |
| ------------------------------------------------------- | ------------------ | -------------- | ------------------------------------------ |
| The Node of a Machine or of a MachinePool               | the core group     | `nodes`        | The one that may be the workload cluster   |
| The Machine of a Node                                   | `cluster.x-k8s.io` | `machines`     | The one that may be the management cluster |
| The MachinePool of a Node, when the Node has no Machine | `cluster.x-k8s.io` | `machinepools` | The same                                   |

When this extension added the workload cluster to Freelens, the entry in the
catalog says which cluster it is, and from a Machine or a MachinePool that one
alone is asked, when the page could read their Cluster, whose UID the entry
holds. In every other case the extension asks the cluster of the page first and
then, when the right object is not there, **every other cluster that is
connected in Freelens**, all at once, each with the kubeconfig that the user has
for it there: each of them receives the name that is looked for. The tooltip of
the name says before the click whether it opens in one cluster or looks in all.
From a Node, the management cluster that the entry names is asked first, and the
others only when the right object was not found there.

A cluster that is not connected is never asked. The extension connects one only
when it added that cluster itself, for that same Cluster, and only after the
button "Connect and open"; the Node is then read there, and compared, before it
opens. For any other cluster the line under the name says what to connect. Once
the window has moved, Freelens reads the Node and its Pods as it does for any
Node.

Without `get` on `nodes` in the workload cluster, or on `machines` and
`machinepools` in the management cluster, nothing opens and the line has the
words of that API server; the other clusters are asked all the same, unless the
entry already named the one, and every view works as before. An answer that does
not come in 10 seconds counts as none.

The page of the control planes reads these, in the namespaces that the
namespace filter selects, or over the whole cluster when it selects every
namespace or more of them than a page watches one by one (below), each needing
`get`, `list` and `watch` there:

| Read                                                                                                              | Group                           | Resources                         |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------- | --------------------------------- |
| The KubeadmControlPlanes, rows of the page                                                                        | `controlplane.cluster.x-k8s.io` | `kubeadmcontrolplanes`            |
| The control planes of the other providers that the Clusters name, rows of the page                                | the group of each provider      | the plural of each kind           |
| The Clusters, which name the control planes                                                                       | `cluster.x-k8s.io`              | `clusters`                        |
| What the status and the members of a control plane rest on beside its Cluster: its Machines and its health checks | `cluster.x-k8s.io`              | `machines`, `machinehealthchecks` |
| The templates of the infrastructure machines that the control planes name                                         | the group of each provider      | the plural of each kind           |

Only the reference of a Cluster tells that an object of another provider is a
control plane, so the page reads the kind of one when a Cluster that it read
names it, and lists the objects that the Clusters name. Of the Cluster that
names a control plane it also reads the replicas that its topology asks of the
control plane, which say who sets them. The page can list the control plane of
one Cluster alone, by its address, and reads nothing more for that. Without the
Clusters of a namespace, the page finds no control plane of another provider
there, and the other rows stay: the Cluster of each is the text of its label
`cluster.x-k8s.io/cluster-name`, when it has one, the pause of that Cluster is
not read, and who sets the replicas reads "Not read." where the topology would
tell. Without the KubeadmControlPlanes, or without the kind of another provider,
the list holds none of them. Without the Machines, the rows keep what the
control plane itself reports, and the activities that rest on the Machines read
Unknown; the details of a KubeadmControlPlane keep what it reports of etcd and
of its components, and say why its Machines were not read in the place of their
count, with no table of the members, and their sections Rollout, Remediation and
Certificates keep what the control plane itself holds, and say "Not read.", with
the message of the cluster and the permission, in the place of the rows of its
Machines; those of a control plane of another provider say why in the place of
the count, in the section Machines that they have only when the object has
`spec.machineTemplate`. Without the templates every cell stays as it is, and the
details of a control plane name its template as text, with why. The page says
each such read over its list, with the message of the cluster and the
permission; when no control plane could be listed, the first of the reads that
could have given one is said in the place of the rows.

The details of a KubeadmControlPlane, over the page and in the panel of the
extension in the details of Freelens, take these reads from that page while it
is open, reads the namespace of the control plane and follows every one of its
kinds. Otherwise they read in that namespace alone, whatever namespaces the
filter selects, the KubeadmControlPlanes, the Clusters, the Machines, the health
checks and the kind of the one template that this control plane names, with the
same permissions there; they read no control plane of another provider. When the
KubeadmControlPlanes of that namespace cannot be read, these details, and the
panel whatever its reads, say so with the message of the cluster and the
permission, in the place of the sections; the details that take the reads of the
page say it without them, since the notice over the list has both.

The details of a control plane of another provider show the fields of its
contract and no other field of its spec, over the page and in the tree. Over the
page they take its reads under the same conditions. Otherwise they read, in the
namespace of the control plane alone, whatever namespaces the filter selects,
the Clusters first, and nothing more until one of them names this control plane;
then its kind, the Machines, the health checks and the kind of the template that
its `spec.machineTemplate` names, when it has one, with the same permissions
there, and, for a KamajiControlPlane, its tenant, on the conditions below. When
the Clusters or the kind of the control plane cannot be read there, they say so
with the message of the cluster and the permission, in the place of the
sections.

The section Members of the details of a KubeadmControlPlane shows its health of
etcd and of the components, its Machines counted by their health, and a table
with one row for each: its version, what it is doing and how it is, and what the
control plane wrote of its API server, its controller manager, its scheduler
and, when the control plane manages etcd, its etcd Pod and its etcd member. All
of it comes from the objects of the management cluster above: nothing is read in
the workload cluster.

The list of the KubeadmControlPlanes returns each object whole, and with it, in
clear, the kubeadm configuration of its spec, which can hold the content of
files, join tokens and the hashes of passwords: the extension types no field of
that configuration, and no view reads or shows one. The page lists no
KubeadmControlPlaneTemplate and no KubeadmConfig, also when a Cluster names one
of them as its control plane.

The details of a KubeadmControlPlaneTemplate open on that page, from the
KubeadmControlPlane that was made from it and from the ClusterClass that names
it. Each time they open, and only then, the extension reads:

| Read                                    | Group                           | Resources                      |
| --------------------------------------- | ------------------------------- | ------------------------------ |
| The one template whose details are open | `controlplane.cluster.x-k8s.io` | `kubeadmcontrolplanetemplates` |

with one request, by its name in its namespace, whatever namespaces the filter
selects. It needs `get` there and nothing more: no view lists or watches the
kind, and the permission may be limited to the names of the templates. The
answer holds, in clear, the kubeadm configuration of that one template, which
can hold the content of files, join tokens and the hashes of passwords: the
extension types no field of it and never shows it, and a row of the details says
so. The details do not follow the template: they say when it was read, and read
it again when they open again. Without the permission they say that it could not
be read, with the message of the cluster and the permission; every other view
stays as it is, since none reads the template.

The page of the ClusterClasses reads these, in the namespaces that the namespace
filter selects, or over the whole cluster when it selects every namespace or
more of them than a page watches one by one (below). The details of a
ClusterClass take them from that page while it is open, reads the namespace of
the class and follows every one of these kinds, and otherwise read them in that
namespace alone, whatever namespaces the filter selects. Each needs `get`,
`list` and `watch` there:

| Read                                                                                    | Group                      | Resources                                                                                |
| --------------------------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------- |
| The ClusterClasses, the rows of the page                                                | `cluster.x-k8s.io`         | `clusterclasses`                                                                         |
| The Clusters that use each class, for their count, by its health                        | `cluster.x-k8s.io`         | `clusters`                                                                               |
| The templates of the providers that a class names, for the links to them in its details | the group of each provider | the plural of each kind, but `kubeadmconfigtemplates` and `kubeadmcontrolplanetemplates` |

The page counts the Clusters of the namespaces selected alone, and says where it
counted them, since a Cluster of another namespace can use a class too. Of the
health of a Cluster it reads what the Cluster itself holds and its class, and
not its MachinePools, which the tooltip of the count says. Without the Clusters,
the list keeps every row, and the count of each reads "Not counted", with the
message of the cluster and the permission; a load that failed for one namespace
counts none of its namespaces, and the count of the others then reads as "at
least 2". The page reads the kinds of the last row that its classes name, and
the details of a class those that this class names, each kind at the version
that the class writes, with no definition; every cell of the list stays as it is
without them, since a class holds the kinds and the names of its templates
itself, and the page says over its list which it could not read. In the details
such a template is text, with why. Of a template the two read whether it is
there, and what its link needs. Neither lists the KubeadmConfigTemplates or the
KubeadmControlPlaneTemplates, whose lists return, in clear, the content of the
files that the spec of each holds: the details show a KubeadmConfigTemplate as
text, and a KubeadmControlPlaneTemplate as a button that opens its details,
above, and reads nothing of it. The details of a class that do not take the
reads of the page, as those of a class in a namespace that the filter does not
select, count the Clusters of the namespace of the class alone, and say so. The
list of the ClusterClasses returns each class whole, the values of its variables
and its patches included: the views read none of those, and the form that creates
a Cluster, above, reads of a variable its schema, and of a patch nothing.

The page of the health checks reads these, in the namespaces that the namespace
filter selects, or over the whole cluster when it selects every namespace or
more of them than a page watches one by one (below), and the details of a
MachineHealthCheck read them in the namespace of the check alone, whatever
namespaces the filter selects, each needing `get`, `list` and `watch` there:

| Read                                                                           | Group              | Resources              |
| ------------------------------------------------------------------------------ | ------------------ | ---------------------- |
| The MachineHealthChecks, the rows of the page                                  | `cluster.x-k8s.io` | `machinehealthchecks`  |
| The Cluster of a check, with its pause, and the Machines that its targets name | `cluster.x-k8s.io` | `clusters`, `machines` |

Without the Machines, the list keeps every row with its Targets and its
Remediation, which the check itself holds, while Unhealthy reads N/A and the
health of a check whose targets are not all healthy reads Unknown, since the
count alone does not tell a target that starts from one that failed; without the
Clusters, the Cluster of a row is text, and its pause, its first provisioning
and its probe of the workload cluster are not read. The page says each such read
over its list, with the message of the cluster and the permission. The details
say it in the sections that it leaves without an answer: without the Machines
they name no unhealthy target, none that waits and none that the check skips,
and say "Not read." with why; without the Clusters they do not say where the
values of a check of a topology are set nor which target can be the next
unhealthy one, and say that what holds a remediation back is not all known. Neither reads a Node, a Pod, or the template or the
request of a remediation: the details show the kind and the name of these two as
text.

The page of the drain rules reads these, in the namespaces that the namespace
filter selects, or over the whole cluster when it selects every namespace or
more of them than a page watches one by one (below), and the details of a
MachineDrainRule read them in the namespace of the rule alone, whatever
namespaces the filter selects, each needing `get`, `list` and `watch` there:

| Read                                                                             | Group              | Resources              |
| -------------------------------------------------------------------------------- | ------------------ | ---------------------- |
| The MachineDrainRules, the rows of the page                                      | `cluster.x-k8s.io` | `machinedrainrules`    |
| The Machines and the Clusters, whose labels say which Machines a rule applies to | `cluster.x-k8s.io` | `clusters`, `machines` |

Without the Machines or without the Clusters, the list keeps every row, and a
rule that names its Machines by a selector shows no number of them; the page
says which could not be read over its list, with
the message of the cluster and the permission, and the details say "Not read."
with the permission in the place of the Machines that the rule applies to.
Neither reads a Node or a Pod.

The page of the ClusterResourceSets reads these, in the namespaces that the
namespace filter selects, or over the whole cluster when it selects every
namespace or more of them than a page watches one by one (below), and the
details of a ClusterResourceSet read them in the namespace of the set alone,
whatever namespaces the filter selects, each needing `get`, `list` and `watch`
there:

| Read                                                       | Group                     | Resources                    |
| ---------------------------------------------------------- | ------------------------- | ---------------------------- |
| The ClusterResourceSets, the rows of the page              | `addons.cluster.x-k8s.io` | `clusterresourcesets`        |
| What each set applied to each Cluster, and when            | `addons.cluster.x-k8s.io` | `clusterresourcesetbindings` |
| The Clusters, whose labels say which of them a set reaches | `cluster.x-k8s.io`        | `clusters`                   |

A resource of a set is a Secret or a ConfigMap, which holds the manifests that
the set applies and can hold credentials: the page and the details show its kind
and its name, which the set itself names, and read neither. Nor do they read the
workload clusters, so they say what the management cluster recorded there. A
binding holds a hash of each resource that was applied: the extension reads
whether there is one, and never shows it. Without the bindings or without the
Clusters, every row stays, its Clusters column reads N/A with the permission,
and the page says so over its list, with the message of the cluster and the
permission. Without the bindings, the health of a set rests on its condition
alone. The details say it in the section of the Clusters, with the permission:
without the bindings it has the Clusters that the set reaches now, each "not
read"; without the Clusters, those that the bindings name, and whether the set
reaches them reads "Not known". The resources then have no count.

The page of the IP addresses reads these, in the namespaces that the namespace
filter selects, or over the whole cluster when it selects every namespace or
more of them than a page watches one by one (below), each needing `get`, `list`
and `watch` there:

| Read                                                                        | Group                      | Resources               |
| --------------------------------------------------------------------------- | -------------------------- | ----------------------- |
| The IPAddressClaims, the rows of the page                                   | `ipam.cluster.x-k8s.io`    | `ipaddressclaims`       |
| The address of each claim, and the addresses with no claim                  | `ipam.cluster.x-k8s.io`    | `ipaddresses`           |
| The Cluster of a claim, with its pause, and the Machine that a claim is for | `cluster.x-k8s.io`         | `clusters`, `machines`  |
| The pools that claims and addresses name, of a kind with a namespace        | the group of each provider | the plural of each kind |

The page reads the kinds of the last row that its claims and the addresses name,
and no other; a kind of Cluster API, which is no pool, it does not read for
them.
The list of such a kind returns each object whole: of a pool the page reads its
name, its namespace, its deletion, its conditions, and the `selfLink` that its
link opens, and no field of its spec. A pool of a kind whose objects have no
namespace is a link that rests on its definition alone, and the page does not
read it. Without the IPAddresses, the Address of a claim reads N/A, with "Not
read.", and the page does not say which addresses have no claim; without the
Machines, the owner of a claim is text; without the Clusters, the Cluster of a
claim is text and its pause is not read; and without a kind of pool, its pools
are text, and nothing says whether one is ready. The page says each such read
over its list, with the message of the cluster and the permission.

The details of an IPAddressClaim and of an IPAddress, over the page and in the
panel of the extension in the details of Freelens, take these reads from that
page while it is open, when it reads the namespace of the object and follows
every one of its kinds. Otherwise they read the same kinds in that namespace
alone, whatever namespaces the filter selects, with the same permissions there.
The details of a Cluster open the page with the filter by that Cluster, and read
no claim for it.

The page of the runtime extensions reads these, each needing `get`, `list` and
`watch`:

| Read                                                                                             | Group                      | Resources          | Where                                              |
| ------------------------------------------------------------------------------------------------ | -------------------------- | ------------------ | -------------------------------------------------- |
| The ExtensionConfigs, the rows of the page                                                       | `runtime.cluster.x-k8s.io` | `extensionconfigs` | The whole cluster, since the kind has no namespace |
| The ClusterClasses, for those whose upgrade plan names a handler of an extension, in its details | `cluster.x-k8s.io`         | `clusterclasses`   | As the rows of the page of the ClusterClasses      |

The namespace filter leaves out no ExtensionConfig, and a permission on them in
one namespace alone gives none of them. Without it the page has nothing to list,
and says the message of the cluster and the permission. Without the
ClusterClasses, the list keeps every row, and the section Used by of the details
reads "Not read.", with the permission.

The list of the ExtensionConfigs returns each object whole. Of the address of an
extension the views show the service, or the host of its URL, and the port;
whether a path and a CA bundle are set; and of its settings the keys. They never
show the path, the query, the user or the password of that address, the bundle
or the value of a setting. The message of a discovery can repeat the address,
and so can a condition of any object, as a ClusterClass, a Cluster or a Machine,
that says that a call to the extension failed: the views cut it there as in the
messages of the operator, above, with the same parts that can still show. They
name the Secret that the CA is copied from, and read no Secret and no Service.
The namespaces that a selector matches are those that Freelens lists itself,
with their labels: where Freelens has no label of them, as for a user whose
namespaces are written in the settings of the cluster, the views say that they
cannot tell which match. The panel of the
extension in the details of Freelens takes these reads from the page while it is
open and follows the two kinds, and otherwise reads them itself, in the same
places. An ExtensionConfig that a ClusterClass names for its upgrade plan is a link in the
details of the class, which reads nothing of it.

The page of the providers reads these too, for the Clusters that each provider
serves, in the namespaces that the namespace filter selects, or over the whole
cluster when it selects every namespace or more of them than a page watches one
by one (below), each needing `list` and `watch` there:

| Read                                                                         | Group              | Resources  |
| ---------------------------------------------------------------------------- | ------------------ | ---------- |
| The Clusters, whose references name the kinds of their providers             | `cluster.x-k8s.io` | `clusters` |
| The Machines, which name the kind of the bootstrap provider of their Cluster | `cluster.x-k8s.io` | `machines` |

No row of the page comes from them, so the filter leaves out no provider. Where
the Clusters of a namespace selected could not be read, the column Clusters
reads N/A in every row, never a smaller number; without the Machines, it does in
the rows of the bootstrap providers alone. The kinds of a provider come from the
definitions, which Freelens lists: for a user who may not list them, the
contracts that they declare, and the Clusters of every provider but the core,
are not known. The page says each of these over its list, with the message of the
cluster and the permission.

The details of a Cluster whose control plane is a KamajiControlPlane, and the
details of that control plane, on the page of the control planes and in the
tree, link its tenant, the TenantControlPlane that the Kamaji control plane
provider makes for it: the link opens the details of Freelens for the tenant,
where the
[Kamaji extension](https://github.com/freelensapp/freelens-kamaji-extension)
shows its panel. Only while that extension, `@freelensapp/kamaji-extension`, is
enabled in Freelens, and the cluster serves the kind, the extension reads:

| Read                                                                                             | Group               | Resources             |
| ------------------------------------------------------------------------------------------------ | ------------------- | --------------------- |
| The tenant of a KamajiControlPlane, to link it: its name, its namespace and its owner references | `kamaji.clastix.io` | `tenantcontrolplanes` |

at `v1alpha1`, in the namespaces that the views read: those that the filter
selects, or the whole cluster when it selects every namespace or more of them
than a page watches one by one (below), and the namespace of a Cluster whose
details or whose tree, or of a control plane whose details, read it with stores
of their own. It needs `get`, `list` and `watch` there, and nothing more: no
other kind of Kamaji, and no definition of Kamaji by its name. The list returns
each TenantControlPlane whole: the extension uses its name, its namespace and
its owner references, types no other field of it and shows none. Without the
Kamaji extension, the row says that the tenant shows there, nothing of
`kamaji.clastix.io` is requested, and no permission on it is needed; without the
permission, the row says that the tenant was not read, with the message of the
cluster. A control plane that names a cluster of its own for its tenant is said
so, and no tenant is looked for. The details of Freelens for a tenant carry the
menu of Freelens and the action of the Kamaji extension that saves its
kubeconfig: those are theirs. This extension saves the kubeconfig of a Cluster
from the details of the Cluster, whatever its control plane
([The kubeconfig of a workload cluster](#the-kubeconfig-of-a-workload-cluster)).

The details that the extension opens for an object, a Cluster, a Machine, a
MachineDeployment, a MachineSet, a MachinePool, a control plane of any provider,
a KubeadmControlPlaneTemplate, a ClusterClass, a MachineHealthCheck, a
MachineDrainRule, a ClusterResourceSet, an IPAddressClaim, an IPAddress, an ExtensionConfig or a
node of the tree, end with the events about it, and the tree says which of its
objects have a Warning.
While they are open, the extension reads:

| Read                                                                  | Group          | Resources |
| --------------------------------------------------------------------- | -------------- | --------- |
| The events about the object whose details are open                    | the core group | `events`  |
| The Warning events of the namespace of the Cluster whose tree is open | the core group | `events`  |

at `v1`: the first by the `uid` of the object, in its namespace alone, whatever
namespaces the filter selects, or in `default` for an object with no namespace;
the second by their type, in the namespace of the Cluster alone, once the tree
is read. Each needs `list` and `watch` there, and the link of an event, which
opens its details in Freelens, needs `get`. Without `list` the section of the
events says that they could not be read, and without `watch` that they were read
once and are not followed, each with the message of the cluster and the
permission; every other part of the details stays. Without them the tree says
the same in a notice above it, and stays: without `list` its column Events reads
"Not read", and without `watch` it keeps what it read until the tree is
refreshed. No message of an event shows in the tree. In the details, the message
of an event shows as it was written, but for those of the reasons
`FailedInitialization` and `FailedScaleUp`, which can repeat the content of a
file or the password hash of a user from the configuration of a kubeadm control
plane: the section says so in their place, and the details of Freelens for that
event show them. The panels of the extension in the details of Freelens read no
event, since Freelens lists there the events of the object itself.

The version of the kind of a provider comes from the contract label of its
definition. Freelens lists the definitions itself; for a user who may not list
them, the extension reads the definition of each kind that a Cluster names by
its name, which needs `get` on `customresourcedefinitions` of
`apiextensions.k8s.io`, which may be limited to those names, such as
`devclusters.infrastructure.cluster.x-k8s.io`. Without it, a reference shows as
text and says why. The tree reads the definition of each kind of a provider
that its objects name the same way, such as
`devmachines.infrastructure.cluster.x-k8s.io` and
`devmachinetemplates.infrastructure.cluster.x-k8s.io`; without it, the nodes of
that kind say why. The page of the Machines and the details of a Machine read
the definition of each kind that the Machines name the same way, the
KubeadmConfig left out; without it, the bootstrap object or the infrastructure
machine shows as text and says why. The pages of the MachineDeployments and of
the MachineSets, and the details of a MachineDeployment and of a MachineSet,
read the definition of the kind of each template that the objects of the two
kinds name the same way, the KubeadmConfigTemplate left out; without it, every
cell of the lists stays as it is, since none shows a template, and the template
shows as text in the details of the object that names it and says why. The page
of the MachinePools and the details of a MachinePool read the definition of the
kind of each infrastructure pool and of each bootstrap config that the pools
name the same way, the KubeadmConfig left out; without it, the object shows as
text in the details and says why, and, without that of an infrastructure pool,
the counters of a pool read in replicas, and their tooltip says why. The page of
the control planes reads the definition of each kind of another provider that
the Clusters name as their control plane the same way; without it, the list
holds no control plane of that kind, and says why. The details of one that take
no read of the page read the definition of its kind alone, once a Cluster names
it, and say why without it. The page and the details of a control plane read the
same way the definition of the kind of each template of the infrastructure
machines that the control planes name; without it, every cell of the list stays
as it is, and those details show the template as text and say why. The page of
the IP addresses and the details of a claim and of an address read the
definition of each kind of pool that the claims and the addresses name the same
way; without it, the pool shows as text and says why. They read that of the kind
of the object that controls each claim too, for its link to the details of
Freelens; without it, that object is text and says why. The tree of a Cluster
reads the definition of each kind of pool that the claims of the Cluster and the
addresses of its namespace name, and no pool: a pool is a link there by that
definition alone, and without it text that says why. The definition of a kind of
pool may carry no contract label, which the contract of the IPAM providers does
not ask for: the version is then the one that the definition stores, when the
cluster serves it, else the served one of the highest priority.
The page of the ClusterClasses and the details of a ClusterClass read no
definition for the templates that a class names, since the class writes the
version of each. The page of the health checks, the details of a
MachineHealthCheck, the page of the drain rules, the details of a
MachineDrainRule, the page of the ClusterResourceSets and the details of a
ClusterResourceSet read none for a kind of a provider, since they follow no
reference to an object of one. Nor do the page of the runtime extensions and the
details of an ExtensionConfig.
A read refused in some namespaces leaves out what it could not read and says
so, with the message of the cluster and the permission it
takes; in the tree, the nodes of a kind that cannot be read say so, under a
node of their kind.

Freelens follows a list that it reads over the whole cluster only for a user
who may watch every resource of the core group over the whole cluster; for any
other user the page says that the list was read once and is not followed. A
selection that leaves out a namespace is read and watched namespace by
namespace, as far as the watches below go. Freelens itself reads the namespaces
for its filter.

A page keeps 200 watches open at most for its list, one for each kind in each
namespace selected, since the browser inside Freelens holds 256 streams open at
most for a cluster, and what is asked past them waits with no answer: a page of
ten kinds reaches the 200 with 20 namespaces. With more, for a user who may list
each kind and watch every resource of the core group over the whole cluster, the
page reads and watches each kind once over the whole cluster, and shows the
namespaces selected alone. For any other user, and where the cluster has
accessible namespaces set in Freelens, it follows its kinds in their order, the
rows first, as far as the 200 go, reads the others once, and says which, why,
and how many namespaces to select to have every kind followed. On the page of
the control planes the Clusters, which name some of its rows, come before the
rows; the page of the providers, whose rows are read apart, follows its
Clusters, then its Machines.

The extension reads one Secret alone, the one of the kubeconfig of a Cluster,
and only after a confirmation
([The kubeconfig of a workload cluster](#the-kubeconfig-of-a-workload-cluster)).
It never reads a Pod, never receives a
Deployment that carries no label of a provider, and keeps of a Deployment none
of its fields but those above, its spec, the template of its Pods and its
annotations included; it never reads a Cluster at a version other than
`v1beta2`, reads no field of the spec of a KubeadmControlPlane but its
replicas, its version, the template of the names of its Machines, of its machine
template the labels, the annotations, the reference to the template of the
infrastructure machines, the readiness gates, the taints and the three limits of
the deletion of a Machine, of its rollout the type of the strategy, the max
surge, the instant of `spec.rollout.after` and the number of days before the
expiry of their certificates at which it rolls them,
`spec.rollout.before.certificatesExpiryDays`, and of its remediation the number
of the retries, the retry period and the min healthy period, never its kubeadm
configuration. Of the kubeadm configuration of a KubeadmConfig and of a
KubeadmConfigTemplate it reads, in the tree of a Cluster alone, the format, the
verbosity, which of its three kubeadm sections are set, how many files, users,
commands, mounts, partitions, filesystems and time servers it has, how many
files and users take their content or their password from a Secret, whether the
time service is enabled, whether it has an additional Ignition configuration and
whether that is strict. Of the spec of a KubeadmControlPlaneTemplate it reads
the labels and the
annotations of the control planes made from it and, of what the template gives
them, the same fields but those that the kind does not have, the replicas, the
version, the reference to the template of the infrastructure machines and the
readiness gates, and never the kubeadm configuration. Of the spec of a
KamajiControlPlane it reads its replicas and its version, the host and the port
of its endpoint, whether it has a machine template, and the reference to the
template of its Machines under it, as it reads them of any control plane of
another provider, and whether it names a cluster of its own for its tenant,
never the fields under that reference, which name a Secret.
The list of `kubeadmconfigs` that the tree reads returns, in clear, the join
tokens and the content of the files that the spec of each KubeadmConfig holds:
of what that list returns the extension shows none of them, nor any other text
of that spec, only the counts and the settings above, and the tree is the one
view that lists the kind. The message of a condition can repeat a part of such a
configuration, as said above.
A Cluster that names a KubeadmConfig, a KubeadmConfigTemplate or a
KubeadmControlPlaneTemplate as its control plane or as its infrastructure
cluster, which Cluster API never writes, makes no view list the kind: the view
says why it did not read it. Every view opens a KubeadmConfig at its node in the
tree, never at the details of Freelens, which hold its edit, its delete and its
whole content.

The read of the providers holds the objects of the Cluster API Operator whole in
memory, the values of the environment variables that their spec sets on a
container included, while a view that needs it is open. The details of a
provider show of that spec a closed list of settings alone: the version; the
name of the Secret and that of the ConfigMap that it names, neither of which is
read; whether the components come from a URL, an OCI address or ConfigMaps by
selector, never which; the number of the patches; the feature gates with Enabled
or Disabled; the namespace watched, the concurrent reconciles, the verbosity of
the log and the replicas; the names of the arguments, of the containers and of
the environment variables, never a value; and the names of the image pull
Secrets and of the additional Deployments. The extension logs none of it. The
name of a Deployment of a controller, in the same details, is a link to the
details of Freelens, which read that Deployment themselves and show the values
of its environment variables.

### The kubeconfig of a workload cluster

The section Access of the details of a Cluster has "Add to Freelens" and, once
the cluster is there, "Open", "Update" and "Remove"; and "Download", which saves
the kubeconfig to a file. "Add to Freelens", "Update" and "Download" read one
Secret, each time after a confirmation that says what is read and what is
written:

| Read                        | Group          | Resource  | Verb  | Name                   | When it is sent                                                                                                            |
| --------------------------- | -------------- | --------- | ----- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| The kubeconfig of a Cluster | the core group | `secrets` | `get` | `<cluster>-kubeconfig` | Once, after the confirmation of "Add to Freelens", "Update" or "Download", and for "Download" after the file is chosen too |

It is needed in the namespace of the Cluster, by who adds or downloads alone,
and a role can limit it to that name with `resourceNames`. Without it every view
works as before, and the confirmation says which permission is missing and stays
off. As it opens, the confirmation asks the API server whether the user may do
this, as that of a scaling does. "Open" and "Remove" read no Secret and need no
permission. The Secret is read in the main process of Freelens: its content
never reaches a page, a notification or a log.

The kubeconfig holds an administrator credential, with full control of the
workload cluster, which Cluster API means for a first access: give it to nobody.
Nothing takes it back before it ends, and deleting a file revokes nothing.

**What "Add to Freelens" leaves on the disk.** Freelens opens a cluster only
from a kubeconfig in a file, so the extension writes one, with the credential in
it:

- it is `kubeconfigs/<id>.yaml` in the folder that Freelens gives the extension,
  under `extension_data` in its data folder, and beside it `<id>.json`, which
  says which Cluster it is of and holds no credential;
- the folder is readable by the user alone, mode 0700, and so is each file,
  0600. On Windows, where these modes do nothing, the permissions of the profile
  of the user protect them. A program that runs as the same user can read the
  file, as it can read `~/.kube/config`;
- it stays until the cluster is removed from Freelens, with "Remove" in the
  section Access or "Remove from Freelens" in the menu of the cluster in the
  catalog. When the file cannot be deleted, a notification says its path;
- it outlives the extension: turned off, the extension takes its clusters out of
  the catalog and leaves the files, and they come back with it. An uninstall
  leaves the files too, with nothing to remove them: **remove the clusters
  before you uninstall the extension**;
- it outlives the Cluster too: deleting a Cluster removes no entry of Freelens.

As it starts, the extension deletes from that folder every file that belongs to
no cluster of its own, and says so for each kubeconfig that it deletes this way,
or cannot delete, with its path. It leaves alone the files that a later release
of it wrote, and those of a cluster that the disk does not give at that moment,
which it says too.

The file has the current context of the kubeconfig alone. A kubeconfig that runs
a command, names other files, does not check the certificate of its server or
has a setting that the extension does not know is not added, and the
confirmation says why. Nothing is renewed by itself: the section Access says
when the client certificate ends, with a warning in its last 30 days, and
"Update" reads the Secret again. The catalog shows the address of the server and
that end among the labels of the cluster. The name and the icon of an added
cluster cannot be changed in Freelens; its other settings can.

"Download" saves the bytes of the kubeconfig as they are, unchecked, to the file
that the user chooses, with mode 0600, also over a file that was there. The
extension keeps no trace of that file, and never deletes it later.

## Install

Open Freelens and go to Extensions (`ctrl`+`shift`+`E` or
`cmd`+`shift`+`E`). The field at the top takes a package name, the URL of a
tarball, or the path to a tarball or a directory.

### From the registry

Enter `@freelensapp/capi-extension` and press Install.

Alternatively, open the following URL in the browser to install directly:

[freelens://app/extensions/install/%40freelensapp%2Fcapi-extension](freelens://app/extensions/install/%40freelensapp%2Fcapi-extension)

### From a release tarball

Each [release](https://github.com/freelensapp/freelens-capi-extension/releases)
has the extension as `freelensapp-capi-extension-<version>.tgz`, with its
checksum in `freelensapp-capi-extension-<version>.tgz.sha256`.

- Enter the URL of the `.tgz` asset and press Install. Freelens downloads the
  `.tgz.sha256` next to it and checks the tarball against it.
- Or download both files into one directory and enter the path to the `.tgz`,
  or drop the `.tgz` on the Freelens window. Freelens checks it against the
  `.tgz.sha256` next to it.

### From a directory

Build the extension (see below), then enter the path to your checkout, the
directory with `package.json`, and press Install. Freelens runs the extension
from that directory, from the files in `dist/`, and marks it on its card as a
development install. This is how you work on the extension: see
[Development loop](#development-loop).

## Build from the source

### Prerequisites

Use [NVM](https://github.com/nvm-sh/nvm),
[mise-en-place](https://mise.jdx.dev/), or
[windows-nvm](https://github.com/coreybutler/nvm-windows) to install the
Node.js version in `.nvmrc`.

From the root of this repository:

```sh
nvm install
# or
mise install
# or
winget install CoreyButler.NVMforWindows
nvm install "$(cat .nvmrc)"
nvm use "$(cat .nvmrc)"
```

Install pnpm. `mise install` above already did, otherwise use any other
installer:

```sh
curl -fsSL https://get.pnpm.io/install.sh | sh -
# or
brew install pnpm
# or
winget install pnpm.pnpm
# or
npm install -g pnpm
```

Any recent pnpm works: in this repository it switches itself to the version
of `packageManager` in `package.json`.

### Build extension

```sh
pnpm install
pnpm build
```

The extension is built into `dist/`. To pack it into a tarball:

```sh
pnpm pack
```

One script to bump the prerelease version, build and pack the extension for
testing:

```sh
pnpm pack:dev
```

The tarball is placed in the current directory. Install it as described in
[From a release tarball](#from-a-release-tarball).

### Development loop

Install the extension from your checkout once, as described in
[From a directory](#from-a-directory), then run:

```sh
pnpm dev
```

It rebuilds the extension whenever a source file changes, and Freelens
reloads the extension after each rebuild, without a restart and without
packing. Stop it with `ctrl`+`C`.

Neither `pnpm build` nor `pnpm dev` type-checks; run `pnpm type:check` for
that. A change to `main` or `renderer` in `package.json` needs Freelens
restarted once.

To check the extension in Freelens with an AI agent, see "Checking the
Extension in Freelens Dev" in [AGENTS.md](AGENTS.md).

### Check the code

```sh
pnpm type:check
pnpm test:unit
pnpm build && pnpm package:check
pnpm lint:check
pnpm knip:check
```

and, for the formats that Biome does not cover:

```sh
pnpm trunk:check
```

### Integration tests

The integration tests drive Freelens dev, started from a
[freelensapp/freelens](https://github.com/freelensapp/freelens) checkout,
against a [kind](https://kind.sigs.k8s.io/) cluster. In the Freelens checkout:

```sh
pnpm dev
```

Freelens dev lists no cluster until a kubeconfig is added in Preferences >
Kubernetes > Kubeconfig Syncs. Add one with the kind cluster, for example:

```sh
kubectl config view --minify --flatten --context kind-kind > ~/kind-kind.kubeconfig
```

Then, with the kind cluster running, in the extension repository:

```sh
pnpm build
pnpm test:integration
```

The tests install the checkout in place, replacing any other installation of
the extension in Freelens dev. Use a kind cluster with nothing worth keeping.
Without Freelens dev or the cluster the tests are skipped. The session of the
tree writes to the cluster of the definitions through the scripts of the test
environment: an annotation, a Machine and a condition of the objects of
`healthy`, which it undoes, and a Cluster of 300 Machines in a namespace of its
own, which it deletes. The session of the actions, `pnpm
test:integration:actions`, scales objects of its own, pauses, resumes, upgrades and
deletes Clusters of its own, and deletes Machines of its own, in namespaces that
it deletes at its end. It also makes the Secret of a kubeconfig, which leads
back to the same kind cluster, adds that cluster to Freelens dev and removes it.

Optional variables:

- `TEST_KIND_CLUSTER_NAME`: the kind cluster, `kind` by default, used
  through the context `kind-<name>`.
- `FREELENS_CDP_URL`: the CDP endpoint of Freelens dev,
  `http://127.0.0.1:9223` by default.
- `FREELENS_MAIN_LOG`: a log of the main process to check for errors, such
  as its `lens.log`. Without it only the renderer's errors are checked. The
  steps of the kubeconfig need the output of Freelens dev there, started with
  `LOG_LEVEL=debug`: they count the reads of the Secret in it, and find in it
  the way to stand in for the dialog that saves a file.
- `TEST_RESTRICTED_KUBECONFIG_FOLDER`: a folder outside the repository that
  Kubeconfig Syncs lists, where the restricted session writes the kubeconfig
  of a second identity and deletes it at its end. Without it that session is
  skipped.
  The session of the actions writes there the kubeconfig of an identity that may
  read no Node, and skips the cases that need it without the folder.
- `TEST_WORKLOAD_KUBECONFIG_FOLDER`: the same for the session of the actions on
  the real project, which writes there the kubeconfig of a workload cluster and
  deletes it at its end. Without it the cases of the way to a Node are skipped.
- `TEST_SCREENSHOTS_DIR`: a folder where the session of the tree and the
  restricted session take their screenshots of the themes. Without it they
  take none.
- `TEST_THEME` and `TEST_THEME_VARIANT`: the theme and the variant, `dark` or
  `light`, that the profile of Freelens dev names, which the session of the
  tree checks that Freelens applied.

The sessions that need the cluster of the real project run with
`pnpm test:integration:real-project`; one of them installs the Sveltos
extension next to this one, and uninstalls any installation of it that the
profile of Freelens dev has, leaving none. How the test environment brings
each cluster up, and what each session needs, is in
[TESTING.md](docs/development/TESTING.md).

## License

Copyright (c) 2026 Freelens Authors.

[MIT License](https://opensource.org/licenses/MIT)
